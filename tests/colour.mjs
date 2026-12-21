import jsQR from 'jsqr'
import {PNG} from 'pngjs'
import {chromium,webkit} from 'playwright'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
if(process.env.LIVE_REHEARSAL!=='yes')throw Error('Fresh test rooms only')
const site=process.env.SITE||'http://127.0.0.1:5173'
const mobile=process.env.PHONE_WEBKIT==='yes'
const browser=await chromium.launch({args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const phone=mobile?await webkit.launch():browser
const out='output/playwright/colour/'+(mobile?'phone':'laptop')
mkdirSync(out,{recursive:true})
const tv=await browser.newPage({viewport:{width:1920,height:1080}})
const remote=await phone.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
const btn=(p,name)=>p.getByRole('button',{name,exact:true}).first()
const errors=[]
for(const p of [tv,remote]){
 p.setDefaultTimeout(21000)
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
   Object.defineProperty(navigator,'mediaDevices',{value:{enumerateDevices:async()=>[],getUserMedia:async()=>{
     const c=document.createElement('canvas')
     c.width=1056;c.height=696
     const g=c.getContext('2d'),stream=c.captureStream(24)
     const ellipse=(x,y,w,h,color)=>{g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()}
     const loop=setInterval(()=>{
       if(stream.getTracks()[0].readyState==='ended')return clearInterval(loop)
       g.fillStyle='#153649';g.fillRect(0,0,c.width,c.height)
       for(let i=0;i<30;i++)ellipse(i*131%1056,i*67%696,16,17,['#ff7043','#ffdd73','#46be84'][i%3])
       g.save();g.translate(528+Math.sin(performance.now()/600)*72,344)
       ellipse(0,367,330,165,'#227e55')
       ellipse(0,-26,216,251,'#43222c')
       const skin=g.createRadialGradient(-86,-47,25,30,0,240)
       skin.addColorStop(0,'#ffe3bf');skin.addColorStop(1,'#b96e52')
       ellipse(0,0,187,221,skin)
       for(const sign of [-1,1]){
         ellipse(75*sign,-25,40,26,'#fff6dc');ellipse(75*sign,-25,20,24,'#2a1730')
         ellipse(75*sign,-78,48,10,'#441b22');ellipse(122*sign,50,32,18,'#e88068')
       }
       ellipse(0,39,15,23,'#b96852')
       g.lineWidth=23;g.strokeStyle='#9d2436';g.beginPath();g.arc(0,56,82,.35,Math.PI-.35);g.stroke()
       ellipse(0,-194,212,138,'#d32634');ellipse(0,-151,224,46,'#fff1ca')
       ellipse(-187,-277,52,52,'#fff1ca');ellipse(0,259,234,49,'#ce263b')
       g.restore()
     },42)
     return stream
   }}})
 })
}
let clean=false
async function qr(name){
 const img=tv.getByAltText(name+' QR')
 await img.waitFor()
 const png=PNG.sync.read(await img.screenshot())
 const link=jsQR(new Uint8ClampedArray(png.data),png.width,png.height)?.data
 assert(link?.startsWith(new URL(site).origin+'/#'))
 return link
}
async function verify(p){
 const view=p.locator('.ascii-camera')
 await view.waitFor()
 await p.locator('.ascii-flight').waitFor({state:'detached'})
 await p.waitForTimeout(400)
 const data=await view.evaluate(c=>{
   const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data
   let red=0,green=0,dark=0
   for(let i=0;i<d.length;i+=4){
     if(d[i]>180&&d[i+1]<115)red++
     if(d[i+1]>100&&d[i+1]>d[i]+40)green++
     if(d[i]<14&&d[i+1]<14)dark++
   }
   return {red,green,dark}
 })
 assert(data.red>900&&data.green>900&&data.dark>230000,JSON.stringify(data))
 const before=await view.evaluate(c=>c.toDataURL())
 await p.waitForTimeout(390)
 assert(before!==await view.evaluate(c=>c.toDataURL()),'Live ASCII froze')
 console.log('Moving, multicoloured characters',data)
}
try{
 await tv.goto(site)
 await tv.locator('.treeTap').click()
 await remote.goto(await qr('Control the booth'))
 await btn(remote,'Album').click()
 await remote.getByText(/Each finished set/).waitFor()
 await btn(remote,'Settings').click()
 await remote.getByText(/Baubles · 0/).waitFor()
 clean=true
 await btn(remote,'Camera').click()
 await btn(remote,mobile?'Phone camera':'Start the booth').click()
 await btn(remote,'Take four').waitFor()
 await btn(remote,'Colour ASCII').click()
 await verify(tv)
 if(mobile)await verify(remote)
 await tv.screenshot({path:out+'/live.png'})
 await remote.screenshot({path:out+'/remote.png'})
 await btn(tv,'Colour ASCII').click()
 await tv.locator('.ascii-camera').waitFor({state:'detached'})
 await remote.locator('[aria-label="Colour ASCII"][aria-pressed=false]').waitFor()
 await btn(tv,'Colour ASCII').click()
 await remote.locator('[aria-label="Colour ASCII"][aria-pressed=true]').waitFor()
 await remote.getByLabel('Countdown').selectOption('1')
 await remote.waitForTimeout(300)
 await btn(remote,'Take four').click()
 await tv.locator('.pb-review').waitFor()
 await tv.locator('.pb-review .pb-proof .pb-thumb canvas').nth(3).waitFor()
 await tv.locator('.ascii-flight').waitFor({state:'detached'})
 await tv.waitForTimeout(300)
 await tv.screenshot({path:out+'/review.png'})
 await btn(remote,'Show download QR on TV').click()
 const link=await qr('Save your strip')
 const guest=await browser.newPage()
 await guest.goto(link)
 const proof=guest.locator('img.proof')
 await proof.waitFor()
 const stats=await proof.evaluate(async img=>{
   await img.decode()
   const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight
   const g=c.getContext('2d');g.drawImage(img,0,0)
   const rows=[0,1,2,3].map(j=>{
     const px=g.getImageData(100,280+j*750,1000,534).data
     let dark=0,bright=0,red=0
     for(let i=0;i<px.length;i+=4){
       if(px[i]<25&&px[i+1]<25&&px[i+2]<30)dark++
       if(px[i]>168&&px[i+1]>120)bright++
       if(px[i]>120&&px[i]>px[i+1]+50)red++
     }
     return {dark,bright,red}
   })
   return {w:c.width,h:c.height,rows}
 })
 console.log('Shared strip',JSON.stringify(stats))
 assert(stats.w===1200&&stats.h===3600&&stats.rows.every(v=>v.dark>180000&&v.bright>13000&&v.red>3500))
 const download=guest.waitForEvent('download')
 await btn(guest,'Save photo').click()
 await (await download).saveAs(out+'/strip.jpg')
 await btn(remote,'Edit').click()
 assert.equal(await remote.locator('.se-film [aria-pressed=true]').textContent(),'Colour ASCII')
 await btn(remote,'Original').click()
 await tv.locator('.pb-review .pb-proof .pb-thumb canvas').first().waitFor({state:'detached'})
 assert.deepEqual(errors,[])
 console.log('PASS toggle, strip download and removal')
}finally{
 try{
   if(clean){
     await btn(remote,'Settings').click()
     await remote.getByText(/Baubles · 0/).waitFor()
     remote.on('dialog',d=>d.type()==='confirm'&&d.message().startsWith('Permanently delete')?d.accept():d.type()==='prompt'&&d.message().startsWith('Type DELETE')?d.accept('DELETE'):d.dismiss())
     await btn(remote,'Delete event data').click()
     await remote.getByText('Event photos and wishes deleted.').waitFor()
     console.log('Rehearsal cleared')
   }
 }finally{if(mobile)await phone.close();await browser.close()}
}
