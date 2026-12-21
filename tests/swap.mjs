// Two simulated phones and a new display. Never attach to a party in progress.
import {chromium,webkit,devices} from 'playwright'
import jsQR from 'jsqr'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
const origin=new URL(process.env.SITE||'http://127.0.0.1:5207').origin
const browser=await chromium.launch({channel:'chrome'})
let ios
try{
 ios=await webkit.launch()
 const tv=await browser.newPage({viewport:{width:1920,height:1080}})
 const phone=await ios.newPage(devices['iPhone 14'])
 const replacement=await browser.newPage(devices['Pixel 7'])
 const errors=[]
 for(const p of [tv,phone,replacement]){
   p.setDefaultTimeout(18000)
   p.on('pageerror',e=>errors.push(e.name))
 }
 const qr=tv.getByAltText('Control the booth QR')
 const button=(p,name)=>p.getByRole('button',{name,exact:true}).first()
 async function ticket(){
   await qr.waitFor()
   const png=PNG.sync.read(await qr.screenshot())
   const value=jsQR(new Uint8ClampedArray(png.data),png.width,png.height)?.data
   assert(value?.startsWith(origin+'/#remote='))
   return value
 }
 await tv.goto(origin)
 await tv.locator('.treeTap').waitFor()
 await tv.keyboard.press('p')
 const first=await ticket()
 await phone.goto(first)
 await button(phone,'Open photo booth').waitFor()
 await qr.waitFor({state:'hidden'})
 await button(phone,'Open photo booth').click()
 await button(tv,'Start the booth').waitFor()
 await button(phone,'Start the booth').waitFor()
 await phone.screenshot({path:'output/playwright/one/ios-camera.png'})
 await tv.reload()
 await button(tv,'Start the booth').waitFor()
 assert(!await qr.isVisible())
 console.log('iPhone WebKit pairing from tree, booth navigation and persistent pairing passed')
 tv.on('dialog',d=>d.message().startsWith('Disconnect the paired phone')?d.accept():d.dismiss())
 await button(tv,'Show pairing QR').click()
 const second=await ticket()
 assert(first!==second)
 await phone.getByText('Scan a fresh QR').waitFor()
 assert(!await phone.locator('.desk').isVisible())
 await replacement.goto(second)
 await button(replacement,'Start the booth').waitFor()
 await qr.waitFor({state:'hidden'})
 await button(replacement,'Tree').click()
 await tv.locator('.treeTap').waitFor()
 await button(replacement,'Settings').click()
 await button(replacement,'Disconnect phone').click()
 await replacement.getByText('Scan a fresh QR').waitFor()
 await tv.keyboard.press('p')
 assert((await ticket())!==second)
 assert.deepEqual(errors,[])
 console.log('Display-initiated replacement, old phone revocation, new phone control and self-disconnect passed')
}finally{await browser.close();await ios?.close()}
