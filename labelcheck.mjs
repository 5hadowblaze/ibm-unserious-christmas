import{chromium,webkit,devices}from 'playwright'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import jsQR from 'jsqr'
import {PNG} from 'pngjs'
if(process.env.LIVE_REHEARSAL!=='yes')throw Error('Live rehearsal is opt-in. Set LIVE_REHEARSAL=yes to create a test room.')
const origin=new URL(process.env.SITE||'http://127.0.0.1:5173').origin
const redact=text=>String(text).replace(/#(join|remote|strip)=[^\s"']+/g,'#[private QR]')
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
 await tv.locator('.treeTap').waitFor()
 const invite=await read(tv,'Join the tree'),owner=room(invite,'join')
 assert.equal(await tv.locator('input[type=password]').count(),0)
 assert.equal(await btn(tv,'Host').count(),0)

 await tv.evaluate(()=>{
   const draw=CanvasRenderingContext2D.prototype.drawImage
   window.labelRecords=0
   CanvasRenderingContext2D.prototype.drawImage=function(source,...params){
    if(source.width===790&&source.height===410&&this.globalAlpha>.9){
     window.labelRecords++
     window.arrival=params.at(-2)>344
    }
    return draw.call(this,source,...params)
   }
 })
 await tv.keyboard.press('p')
 await phone.goto(await read(tv,'Control the booth'))
 await phone.locator('.desk').waitFor()
 await click(phone,'Settings')
 await phone.getByText(/Baubles · 0/).waitFor()
 cleanup=true
 async function guest(p,name,upload){
  await p.goto(invite)
  await p.getByPlaceholder('Name or nickname').fill(name)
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

 const a=await test('Guest',mobile)
 await guest(a,'Test Holly',false)
 await tv.waitForFunction(()=>window.arrival===true)
 await delay(300)
 await shot(tv,'namedGuest')
 await tv.waitForFunction(()=>window.arrival===false&&window.labelRecords>2)
 await delay(600)
 await shot(tv,'namedSettled')
 console.log('Deployed guest bauble label observed both arriving and settled.')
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

