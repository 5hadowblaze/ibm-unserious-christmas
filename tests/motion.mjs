import jsQR from 'jsqr'
import {PNG} from 'pngjs'
import {chromium,webkit} from 'playwright'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
if(process.env.LIVE_REHEARSAL!=='yes')throw Error('Set LIVE_REHEARSAL=yes for an isolated test room')
const site=process.env.SITE||'http://127.0.0.1:5173'
const engine=process.env.WEBKIT==='yes'?webkit:chromium
const browser=await engine.launch()
const out='output/playwright/motion/'+engine.name()
mkdirSync(out,{recursive:true})
let remote,clean=false
try{
 const p=await browser.newPage({viewport:{width:1440,height:810},...(process.env.RECORD==='yes'?{recordVideo:{dir:out,size:{width:1440,height:810}}}:{})})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 p.setDefaultTimeout(14000)
 await p.addInitScript(()=>{
   const c=document.createElement('canvas')
   c.width=720;c.height=480
   const g=c.getContext('2d')
   Object.defineProperty(navigator,'mediaDevices',{value:{enumerateDevices:async()=>[],getUserMedia:async()=>{
     const stream=c.captureStream(20)
     const loop=setInterval(()=>{
       if(stream.getTracks()[0].readyState==='ended')return clearInterval(loop)
       g.fillStyle='#164337';g.fillRect(0,0,720,480)
       g.fillStyle='#cc243c';g.beginPath();g.arc(360,230,160,0,7);g.fill()
       g.fillStyle='#ffe095';g.font='78px monospace';g.fillText('TEST',265,255)
     },48)
     return stream
   }}})
   const draw=CanvasRenderingContext2D.prototype.drawImage
   window.motion=0
   CanvasRenderingContext2D.prototype.drawImage=function(...args){
     if(this.canvas.className==='ascii-flight'&&args.length===9)window.motion++
     return draw.apply(this,args)
   }
 })
 const btn=name=>p.getByRole('button',{name,exact:true}).first()
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'})
 const pause=t=>p.waitForTimeout(t)
 const end=()=>p.locator('.ascii-flight').waitFor({state:'detached'})
 const move=async(name,action,long=false)=>{
   const before=await p.evaluate(()=>window.motion)
   await action()
   await p.locator('.ascii-flight').waitFor()
   await pause(long?235:225)
   await shot(name)
   if(long){await pause(180);await shot(name+'2')}
   await end()
   const stamps=await p.evaluate(()=>window.motion)-before
   console.log(name,stamps)
   assert(stamps>100)
 }
 await p.goto(site)
 await p.locator('.treeTap').waitFor()
 await pause(12000)
 await move('player',()=>btn('Open Spotify player').click())
 await pause(950)
 await move('backToTree',()=>p.keyboard.press('ArrowRight'))
 await pause(950)
 await move('tree',()=>p.locator('.treeTap').click(),true)
 const image=p.getByAltText('Control the booth QR')
 await image.waitFor()
 const png=PNG.sync.read(await image.screenshot())
 const code=jsQR(new Uint8ClampedArray(png.data),png.width,png.height)?.data
 assert(code?.startsWith(new URL(site).origin+'/#remote='))
 remote=await browser.newPage({viewport:{width:390,height:844}})
 await remote.goto(code)
 await remote.getByRole('button',{name:'Album',exact:true}).click()
 await remote.getByText(/Each finished set/).waitFor()
 await remote.getByRole('button',{name:'Settings',exact:true}).click()
 await remote.getByText(/Baubles · 0/).waitFor()
 clean=true
 await p.bringToFront()
 await pause(900)
 await move('open',()=>btn('Start the booth').click())
 await btn('Take four').waitFor()
 await p.getByLabel('Countdown').selectOption('2')
 await btn('Take four').click()
 await pause(350);await shot('digit')
 await pause(1850);await shot('exposure')
 await move('printing',()=>p.locator('.pb-printing').waitFor())
 await move('proof',()=>p.locator('.pb-review').waitFor())
 await move('edit',()=>btn('Edit strip').click())
 await move('paper',()=>btn('Paper').click())
 await move('done',()=>btn('Done').click())
 await move('back',()=>btn('Return to tree').click(),true)
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.locator('.treeTap').click()
 await btn('Return to tree').waitFor()
 assert.equal(await p.locator('.ascii-flight').count(),0)
 assert.deepEqual(errors,[])
 console.log('PASS motion, reduced motion, and camera')
}finally{
 try{
   if(clean){
     await remote.bringToFront()
     await remote.getByText(/Baubles · 0/).waitFor()
     remote.on('dialog',d=>d.type()==='confirm'&&d.message().startsWith('Permanently delete')?d.accept():d.type()==='prompt'&&d.message().startsWith('Type DELETE')?d.accept('DELETE'):d.dismiss())
     await remote.getByRole('button',{name:'Delete event data'}).click()
     await remote.getByText('Event photos and wishes deleted.').waitFor()
     console.log('Removed isolated rehearsal media')
   }
 }finally{await browser.close()}
}
