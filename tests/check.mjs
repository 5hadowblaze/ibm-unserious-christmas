import{chromium,webkit,devices}from 'playwright'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import jsQR from 'jsqr'
import {PNG} from 'pngjs'
if(process.env.LIVE_REHEARSAL!=='yes')throw Error('Live rehearsal is opt-in. Set LIVE_REHEARSAL=yes to create a test room.')
const origin=new URL(process.env.SITE||'http://127.0.0.1:5173').origin
const redact=text=>String(text).replace(/#(join|remote|strip)=[^\s"']+/g,'#[private QR]')
const event='IBM Unserious Christmas'
const out='output/playwright/live/'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
let other
const mobile=devices['Pixel 7']
const delay=n=>new Promise(r=>setTimeout(r,n))
const errors=[]
const test=async(label,options={},engine=browser)=>{
 const p=await engine.newPage(options)
 p.on('pageerror',e=>{errors.push(e.message);console.error(label,redact(e.message).slice(0,140))})
 p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(label,redact(m.text()).split('https:')[0].slice(0,145))})
 p.setDefaultTimeout(22000)
 return p
}
const shot=(p,name)=>p.screenshot({path:out+name+'.png'})
const btn=(p,name)=>p.getByRole('button',{name,exact:true}).first()
const click=(p,name)=>btn(p,name).click()
const read=async(p,name)=>{
 const code=p.locator('img[alt="'+name+' QR"]');await code.waitFor();await code.evaluate(e=>e.decode())
 const png=PNG.sync.read(await code.screenshot()),result=jsQR(new Uint8ClampedArray(png.data),png.width,png.height)
 if(!result)throw Error('QR unreadable '+name)
 console.log('Decoded '+name);return result.data
}
function room(link,type){
 const prefix=origin+'/#'+type+'='
 assert(link.startsWith(prefix),'Wrong QR destination')
 const payload=link.slice(prefix.length)
 assert(/^[\w-]{12,128}~[\w-]{16,128}$/.test(payload),'QR must be scoped to a single room')
 return payload.split('~')[0]
}
// engine.newPage creates a fresh, isolated context. Never attach to the user's browser.
const tv=await test('TV',{viewport:{width:1920,height:1080}}),phone=await test('Remote',mobile)
let cleanup=false
try{
 await tv.goto(origin)
 assert.equal(await tv.title(),event)
 await tv.locator('.treeTap').waitFor()
 const invite=await read(tv,'Join the tree'),owner=room(invite,'join')
 assert.equal(await tv.locator('input[type=password]').count(),0)
 assert.equal(await btn(tv,'Host').count(),0)
 await tv.locator('.treeTap').click()
 await btn(tv,'Return to tree').waitFor()
 assert.equal(await tv.locator('.pb-invite h1 span').textContent(),event)
 const pairing=await read(tv,'Control the booth')
 assert(room(pairing,'remote')===owner,'Phone QR belongs to another screen')
 await delay(1600);await shot(tv,'booth')
 await phone.goto(pairing)
 await phone.locator('.desk').waitFor()
 assert.equal(await phone.locator('.desk header b').textContent(),event)
 await btn(phone,'Start the booth').waitFor()
 assert.equal(await phone.locator('input[type=password]').count(),0)
 assert.equal(phone.url(),origin+'/')
 await tv.getByAltText('Control the booth QR').waitFor({state:'hidden'})
 const conflict=await test('Replay',mobile)
 await conflict.goto(pairing)
 await conflict.getByText(/Scan a fresh QR/i).first().waitFor()
 assert.equal(await conflict.locator('.desk').count(),0)
 await conflict.close()
 console.log('Tree click, automatic QR pairing, QR dismissal and replay refusal passed')
 await tv.bringToFront();await tv.keyboard.press('ArrowLeft')
 await tv.locator('.treeTap').waitFor()
 await phone.getByText('The tree is live').waitFor()
 await phone.reload()
 await phone.getByText('The tree is live').waitFor()
 await shot(phone,'handset')
 await click(phone,'Album')
 await phone.getByText(/Each finished set of four/).waitFor()
 await click(phone,'Settings')
 await phone.getByText(/Baubles · 0/).waitFor()
 cleanup=true
 assert.equal(await phone.getByLabel('Event name').inputValue(),event)
 await click(phone,'Camera')
 console.log('Pairing and keyboard passed')
 async function guest(p,name,upload){
  await p.goto(invite)
  await p.getByPlaceholder('Name or nickname').fill(name)
  assert.equal(await p.locator('.stationery span').first().textContent(),event)
  assert.equal(p.url(),origin+'/')
  await p.getByPlaceholder('Write a message…').fill('Merry Christmas, everyone!')
  if(!upload)await shot(p,'wish')
  await click(p,'Next, your selfie')
  if(!upload){
    await click(p,'Open camera');await click(p,'Take selfie')
  }else{
    await click(p,'Open camera');await p.getByRole('alert').waitFor()
    const fixture=await p.evaluate(()=>{
      const c=document.createElement('canvas');c.width=c.height=400
      const k=c.getContext('2d')
      k.fillStyle='#154332';k.fillRect(0,0,400,400)
      k.fillStyle='#ffdb9a';k.font='160px serif';k.textAlign='center';k.fillText('✳',200,260)
      return c.toDataURL('image/jpeg').split(',')[1]
    })
    await p.locator('input[type=file]').setInputFiles({name:'synthetic.jpg',mimeType:'image/jpeg',buffer:Buffer.from(fixture,'base64')})
  }
  await p.locator('.crop').waitFor()
  await p.getByRole('slider').fill('1.26');await click(p,'Use this photo')
  if(upload)await shot(p,'portrait')
  await click(p,'Hang me on the tree')
  await p.getByText('You’re on the tree!').waitFor()
 }
 const a=await test('Android',mobile)
 other=await webkit.launch()
 const b=await test('WebKit',{...devices['iPhone 14'],permissions:[]},other)
 await b.addInitScript(()=>{Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{throw new DOMException('Permission denied','NotAllowedError')}}})})
 await Promise.all([guest(a,'Test Holly',false),guest(b,'Test Ivy',true)])
 await click(phone,'Settings')
 await btn(phone,'Remove Test Holly').waitFor()
 await btn(phone,'Remove Test Ivy').waitFor()
 console.log('Concurrent camera and denied/upload guest submissions passed')
 await click(phone,'Camera')
 await delay(4400);await shot(tv,'arrival');await delay(10300);await shot(tv,'tree')
 await tv.reload()
 await tv.locator('.treeTap').waitFor()
 assert(await read(tv,'Join the tree')===invite,'Invitation changed on reload')
 await tv.locator('.pine-wish').waitFor()
 console.log('Guests persist after reload')
 await phone.context().setOffline(true);await delay(1900);await phone.context().setOffline(false);await delay(2000)
 await btn(phone,'Open photo booth').waitFor({state:'visible'});await click(phone,'Open photo booth')
 await delay(1150);await shot(tv,'morph')
 await click(phone,'Start the booth')
 await btn(phone,'Take four').waitFor()
 assert.equal(await tv.locator('.pb-caption span').textContent(),event)
 await click(phone,'Mirror camera')
 await phone.getByLabel('Countdown').selectOption('1')
 await click(phone,'Take four');await click(phone,'Stop')
 await btn(phone,'Take four').waitFor()
 await click(phone,'Take four');await shot(tv,'camera')
 await delay(3700);await shot(phone,'shutter')
 await tv.locator('.pb-printing').waitFor()
 await delay(1900);await shot(tv,'printing')
 await btn(phone,'Edit strip').waitFor()
 await shot(tv,'review')
 await click(phone,'Retake photo 2')
 await tv.locator('.pb-shooting').waitFor()
 await btn(phone,'Edit strip').waitFor()
 console.log('Remote capture, cancellation, reconnect, printing, retake passed')
 await click(phone,'Edit strip');await click(phone,'Paper');await click(phone,'Snowfall')
 await tv.getByLabel('Snowfall photo strip').waitFor()
 await click(phone,'Press');await click(phone,'Border');await click(phone,'Undo');await click(phone,'Redo')
 await delay(800);await shot(phone,'edit')
 console.log('Mobile editor width',await phone.evaluate(()=>[document.body.scrollWidth,innerWidth]))
 assert(await phone.evaluate(()=>document.body.scrollWidth<=innerWidth+1))
 await btn(phone,'Show download QR on TV').evaluate(n=>n.scrollIntoView({block:'center'}))
 await delay(450)
 await click(phone,'Show download QR on TV')
 const share=await read(tv,'Save your strip')
 assert(room(share,'strip')===owner,'Download belongs to another display')
 const download=await test('Download',mobile)
 await download.goto(share)
 const proof=download.locator('img.proof');await proof.waitFor();assert.equal(download.url(),origin+'/');await proof.evaluate(e=>e.decode())
 assert.deepEqual(await proof.evaluate(e=>[e.naturalWidth,e.naturalHeight]),[1200,3600])
 assert.equal(await download.locator('h1').textContent(),event)
 const stripData=download.waitForEvent('download')
 await click(download,'Save photo')
 assert.equal((await stripData).suggestedFilename(),'IBM-Unserious-Christmas-strip.jpg')
 const contrast=await btn(download,'Save photo').evaluate(button=>{
   const style=getComputedStyle(button)
   const luminance=color=>color.match(/\d+/g).slice(0,3).map(Number).map(value=>{
     const s=value/255
     return s<=.04045?s/12.92:((s+.055)/1.055)**2.4
   }).reduce((total,v,i)=>total+v*[.2126,.7152,.0722][i],0)
   const fg=luminance(style.color),bg=luminance(style.backgroundColor)
   return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)
 })
 assert(contrast>=4.5,'Save photo contrast after tap')
 console.log('Save photo contrast after tap',contrast.toFixed(1))
 await shot(download,'download');console.log('Remote edit, download QR & public strip dimensions passed')
 await click(phone,'Album')
 assert((await phone.locator('button.line').first().textContent()).includes(event))
 await phone.locator('button.line').first().click()
 await phone.locator('.originals img').nth(3).waitFor()
 const dl=phone.waitForEvent('download');await phone.locator('.originals button').first().click();await dl
 console.log('Original download passed')
 await click(phone,'Revoke download link');await delay(400);await download.reload();await download.getByText(/unavailable/).waitFor()
 console.log('Revocation passed')
 await click(phone,'Camera')
 await click(phone,'New strip')
 await btn(phone,'Take four').waitFor()
 await click(phone,'Tree');await tv.locator('.pb-booth').waitFor({state:'hidden'})
 await click(phone,'Settings')
 await shot(phone,'moderation')
 const downloadEvent=phone.waitForEvent('download');await click(phone,'Export all photos & wishes');await downloadEvent
 console.log('Export and returning to tree passed')
}catch(e){
 console.error(redact(e.stack||e).slice(0,700))
 await Promise.allSettled([shot(tv,'failed-tv'),shot(phone,'failed-phone')])
 process.exitCode=1
}finally{
 try{
  if(cleanup){
   await phone.context().setOffline(false)
   await click(phone,'Settings')
   // Only clear the empty-at-start room paired from this test's new browser context.
   const names=await phone.locator('.config .line b').allTextContents()
   assert(names.every(name=>['Test Ivy','Test Holly'].includes(name)),'Unexpected guest, refusing cleanup')
   const confirm=async dialog=>{
    if(dialog.type()==='confirm'&&dialog.message().startsWith('Permanently delete all guests'))await dialog.accept()
    else if(dialog.type()==='prompt'&&dialog.message().startsWith('Type DELETE'))await dialog.accept('DELETE')
    else await dialog.dismiss()
   }
   phone.on('dialog',confirm)
   await click(phone,'Delete event data')
   await phone.getByText('Event photos and wishes deleted.').waitFor()
   phone.off('dialog',confirm)
   await phone.getByText(/Baubles · 0/).waitFor()
   await click(phone,'Album')
   await phone.getByText(/Each finished set of four/).waitFor()
   await tv.getByAltText('Join the tree QR').waitFor({state:'hidden'})
   console.log('Rehearsal room cleared, guest list and album empty')
  }
 }catch(e){
  console.error('Rehearsal cleanup failed',redact(e.stack||e).slice(0,450));process.exitCode=1
 }finally{await browser.close();await other?.close()}
}
assert.equal(errors.length,0)
if(!process.exitCode)console.log('PASS complete')

