import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {chromium,webkit,devices} from 'playwright'
import jsQR from 'jsqr'
import {PNG} from 'pngjs'

if(process.env.LIVE_REHEARSAL!=='yes')throw Error('Set LIVE_REHEARSAL=yes to create a fresh test room.')
const origin=new URL(process.env.SITE||'http://127.0.0.1:5173').origin
const safari=process.env.PHONE_WEBKIT==='yes'
const fallback=process.env.DISABLE_WEBRTC==='yes'
const out='output/playwright/phone'+(safari?'-webkit':'')+(fallback?'-fallback':'')+'/'
mkdirSync(out,{recursive:true})
const redact=s=>String(s).replace(/#(join|remote|strip)=[^\s"']+/g,'#[private QR]')
const browser=await chromium.launch({args:[
  '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'
]})
const handset=safari?await webkit.launch():browser
const errors=[]
const button=(p,name)=>p.getByRole('button',{name,exact:true}).first()
const shot=(p,name)=>p.screenshot({path:out+name+'.png',mask:[p.locator('img[alt$=" QR"]')]})
async function scan(p,name,type){
  const code=p.getByAltText(name+' QR',{exact:true})
  await code.waitFor()
  await code.evaluate(e=>e.decode())
  const png=PNG.sync.read(await code.screenshot())
  const link=jsQR(new Uint8ClampedArray(png.data),png.width,png.height)?.data
  const start=origin+'/#'+type+'='
  assert(link?.startsWith(start),'Unexpected or unreadable '+name+' QR')
  const payload=link.slice(start.length)
  assert(/^[\w-]{12,128}~[\w-]{16,128}$/.test(payload),'Expected single-room QR')
  return {link,room:payload.split('~')[0]}
}

async function screen(label,options){
  const context=await (label==='phone'?handset:browser).newContext(options)
  const page=await context.newPage()
  page.on('pageerror',error=>{errors.push(label+' '+redact(error.message));console.error('Browser error',errors.at(-1))})
  page.setDefaultTimeout(25000)
  await page.addInitScript(({label,offlinePreview})=>{
    if(offlinePreview)Object.defineProperty(window,'RTCPeerConnection',{value:undefined})
    const probe=window.cameraProbe={
      calls:[],tracks:[],deny:label==='phone',retake:false,
      live:()=>probe.tracks.filter(t=>t.readyState==='live').length,
      colour:source=>{
        const c=document.createElement('canvas')
        c.width=c.height=1
        const ctx=c.getContext('2d')
        const w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight
        ctx.drawImage(source,Math.floor(w/2),Math.floor(h/2),1,1,0,0,1,1)
        const [r,g,b]=ctx.getImageData(0,0,1,1).data
        if(r>g+80&&r>b+80)return 'red'
        if(b>r+80&&b>g+80)return 'blue'
        if(g>r+80&&g>b+80)return 'green'
        return 'unexpected rgb('+[r,g,b]+')'
      }
    }
    // Never touch a real camera. The TV has none and the phone denies its first request.
    Object.defineProperty(navigator,'mediaDevices',{value:{
      simulated:true,enumerateDevices:async()=>[],
      getUserMedia:async constraints=>{
      const facing=constraints.video?.facingMode
      const rear=(facing?.ideal??facing?.exact??facing)==='environment'
      probe.calls.push({rear,audio:Boolean(constraints.audio)})
      if(label==='tv')throw new DOMException('No laptop camera','NotFoundError')
      if(probe.deny){
        probe.deny=false
        throw new DOMException('Simulated denial','NotAllowedError')
      }
      const c=document.createElement('canvas')
      c.width=960
      c.height=540
      const ctx=c.getContext('2d')
      const stream=c.captureStream(20)
      const [track]=stream.getVideoTracks()
      probe.tracks.push(track)
      function paint(){
        if(track.readyState==='ended'){clearInterval(timer);return}
        ctx.fillStyle=probe.retake?'#18c44a':rear?'#1944d9':'#db2339'
        ctx.fillRect(0,0,c.width,c.height)
        ctx.fillStyle='white'
        ctx.font='bold 36px monospace'
        ctx.fillText(probe.retake?'RETAKE':rear?'REAR':'FRONT',90,100)
        ctx.fillRect(90+performance.now()/8%740,450,40,12)
      }
      const timer=setInterval(paint,50)
      paint()
      return stream
    }}})
  },{label,offlinePreview:process.env.DISABLE_WEBRTC==='yes'})
  return page
}
const tv=await screen('tv',{viewport:{width:1920,height:1080}})
const phone=await screen('phone',devices[safari?'iPhone 13':'Pixel 7'])
const click=name=>button(phone,name).click()
const calls=p=>p.evaluate(()=>window.cameraProbe.calls)
const released=()=>phone.waitForFunction(()=>window.cameraProbe.live()===0)
const preview=(page,colour,timeout=10000)=>page.waitForFunction(expected=>
  [...document.querySelectorAll('video')].some(v=>v.offsetWidth>0&&v.readyState>=2&&!v.paused&&
    v.srcObject?.getAudioTracks().length===0&&window.cameraProbe.colour(v)===expected),colour,{timeout})

const missingPreviews=[]
async function checkLens(name,colour){
  await button(phone,name+' camera').waitFor()
  const last=(await calls(phone)).at(-1)
  if(last.rear!==(name==='Rear'))await click(name+' camera')
  await preview(phone,colour)
  await phone.waitForFunction(()=>window.cameraProbe.live()===1)
  await button(phone,'Take four').waitFor()
  assert.equal((await calls(tv)).length,0,'TV opened the laptop camera during phone capture')
  await shot(phone,'phone-'+name)
  if(process.env.DISABLE_WEBRTC!=='yes'){
    try{
      await preview(tv,colour)
      console.log('TV received live '+name+' video')
    }catch(e){
      if(e.name!=='TimeoutError')throw e
      missingPreviews.push(name)
      console.warn('No live '+name+' preview on TV. Continuing to check phone-local capture.')
    }
    await shot(tv,'tv-'+name)
  }
}
async function review(expected,name){
  const frames=tv.locator('.pb-review .pb-proof .pb-thumb img')
  await frames.nth(3).waitFor()
  await button(phone,'Edit strip').waitFor()
  await released()
  await frames.evaluateAll(items=>Promise.all(items.map(img=>img.decode())))
  assert.deepEqual(await frames.evaluateAll(items=>items.map(img=>window.cameraProbe.colour(img))),expected)
  assert.equal((await calls(tv)).length,0,'TV requested a camera before laptop selection')
  await shot(tv,'tv-'+name)
  await shot(phone,'phone-'+name)
}

let cleanup=false
try{
  await tv.goto(origin)
  const invite=await scan(tv,'Join the tree','join')
  await tv.locator('.treeTap').click()
  const pairing=await scan(tv,'Control the booth','remote')
  assert(pairing.room===invite.room,'Controller QR belongs to a different room')
  await phone.goto(pairing.link)
  await button(phone,'Phone camera').waitFor()
  assert(phone.url()===origin+'/','Pairing token still visible')
  await tv.getByAltText('Control the booth QR').waitFor({state:'hidden'})
  await click('Album')
  await phone.getByText(/Each finished set of four/).waitFor()
  await click('Settings')
  await phone.getByText(/Baubles · 0/).waitFor()
  cleanup=true
  await click('Camera')
  assert.equal((await calls(phone)).length,0,'Pairing opened the camera without tapping')
  for(const p of [tv,phone])assert(await p.evaluate(()=>navigator.mediaDevices?.simulated===true),'A simulated media source is required')
  await click('Phone camera')
  await button(phone,'Try again').waitFor()
  await released()
  assert.equal((await calls(phone)).length,1)
  await shot(phone,'denied')
  await click('Try again')
  await checkLens('Front','red')
  await checkLens('Rear','blue')
  console.log('Pairing, denial, retry and both lens previews on phone passed')

  if(fallback)await tv.getByText('Frame the shot on your phone').waitFor()
  const size=phone.viewportSize()
  await phone.setViewportSize({width:844,height:390})
  await preview(phone,'blue')
  await shot(phone,'landscape')
  const shotButton=await button(phone,'Take four').boundingBox()
  const canvas=await phone.locator('.phoneFrame video').boundingBox()
  assert(shotButton.y+shotButton.height<=390&&canvas.y+canvas.height<=391,'Preview and shutter must fit together in landscape')
  assert(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow')
  await phone.setViewportSize(size)
  await phone.getByLabel('Countdown').selectOption('1')
  await phone.waitForFunction(()=>document.querySelector('select[aria-label="Countdown"]')?.value==='1')
  if(fallback)await button(tv,'Take four').click()
  else await click('Take four')
  await tv.locator('.pb-shooting').waitFor()
  await shot(phone,'shooting')
  await review(['blue','blue','blue','blue'],'review')
  await phone.evaluate(()=>{window.cameraProbe.retake=true})
  await click('Retake photo 2')
  await tv.locator('.pb-shooting').waitFor()
  await review(['blue','green','blue','blue'],'retake')
  console.log('Four rear-camera originals, single-frame retake and release after review passed')

  await phone.evaluate(()=>{window.cameraProbe.retake=false})
  await click('New strip')
  await phone.waitForFunction(()=>window.cameraProbe.live()===1)
  await button(phone,'Take four').waitFor()
  await click('Tree')
  await tv.locator('.treeTap').waitFor()
  await released()
  await click('Open photo booth')
  await button(phone,'Phone camera').waitFor()
  if(!await phone.evaluate(()=>window.cameraProbe.live()))await click('Phone camera')
  await button(phone,'Take four').waitFor()
  assert.equal(await phone.evaluate(()=>window.cameraProbe.live()),1)
  assert.equal((await calls(tv)).length,0,'TV requested camera before selecting Laptop camera')
  await click('Laptop camera')
  await released()
  await button(phone,'Try again').or(button(phone,'Start the booth')).first().waitFor()
  if(await button(phone,'Start the booth').isVisible())await click('Start the booth')
  await button(phone,'Try again').waitFor()
  assert((await calls(tv)).length>0,'Laptop source did not try the TV camera')
  assert([...(await calls(tv)),...(await calls(phone))].every(c=>!c.audio),'A camera requested audio')
  await click('Tree')
  await tv.locator('.treeTap').waitFor()
  await released()
  console.log('Tree and laptop transitions release phone camera, no microphone requested')
  if(process.env.REQUIRE_WEBRTC==='yes'){
    assert(process.env.DISABLE_WEBRTC!=='yes','Cannot require and disable WebRTC together')
    assert.deepEqual(missingPreviews,[],'Required TV WebRTC preview missing')
  }
}catch(error){
  console.error(redact(error.stack||error).slice(0,800))
  await Promise.allSettled([shot(tv,'failed-tv'),shot(phone,'failed-phone')])
  process.exitCode=1
}finally{
  try{
    if(cleanup){
      await click('Settings')
      await phone.getByText(/Baubles · 0/).waitFor()
      assert.equal(await phone.locator('.config .line b').count(),0,'Unexpected guest, refusing cleanup')
      // Only the empty-at-start room paired from this run's isolated, fresh contexts.
      const confirm=async dialog=>{
        if(dialog.type()==='confirm'&&dialog.message().startsWith('Permanently delete all guests'))await dialog.accept()
        else if(dialog.type()==='prompt'&&dialog.message().startsWith('Type DELETE'))await dialog.accept('DELETE')
        else await dialog.dismiss()
      }
      phone.on('dialog',confirm)
      await click('Delete event data')
      await phone.getByText('Event photos and wishes deleted.').waitFor()
      phone.off('dialog',confirm)
      await phone.getByText(/Baubles · 0/).waitFor()
      await click('Album')
      await phone.getByText(/Each finished set of four/).waitFor()
      await tv.getByAltText('Join the tree QR').waitFor({state:'hidden'})
      console.log('Rehearsal media cleared and empty album verified')
    }
  }catch(error){
    console.error('Rehearsal cleanup failed',redact(error.stack||error).slice(0,450))
    process.exitCode=1
  }finally{if(safari)await handset.close();await browser.close()}
}
assert.deepEqual(errors,[])
if(!process.exitCode)console.log('PASS phone camera',process.env.DISABLE_WEBRTC==='yes'?'(WebRTC disabled)':missingPreviews.length?'(TV preview unverified for '+missingPreviews.join(', ')+')':'including TV preview')
