// Fresh, isolated display and phone profiles. No camera, guest or album writes.
import {mkdirSync} from 'node:fs'
import {chromium,devices} from 'playwright'
import assert from 'node:assert/strict'
import jsQR from 'jsqr'
import {PNG} from 'pngjs'

const out='output/playwright/tree-qr/'
mkdirSync(out,{recursive:true})
const site=new URL(process.env.SITE||'http://127.0.0.1:5173').origin
const browser=await chromium.launch({args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
try{
  const tv=await browser.newPage({viewport:{width:1920,height:1080}})
  const phone=await browser.newPage(devices['Pixel 7'])
  const errors=[]
  for(const page of [tv,phone]){
    page.setDefaultTimeout(20000)
    page.on('pageerror',e=>errors.push(e.name))
  }
  const button=(page,name)=>page.getByRole('button',{name,exact:true})
  const checkbox=name=>phone.getByRole('checkbox',{name,exact:true})
  const show=checkbox('Show QR codes on tree'),accept=checkbox('Accept baubles')
  const editor=tv.locator('.pine-ide')
  const codeBox=checkbox('Show code box on tree')
  const guest=tv.getByAltText('Join the tree QR',{exact:true})
  const pair=tv.getByAltText('Control the booth QR',{exact:true})
  const showButton=button(tv,'Show tree QR codes'),hideButton=button(tv,'Hide tree QR codes')
  const settings=button(phone,'Settings')
  async function read(image){
    await image.waitFor()
    await image.evaluate(el=>el.decode())
    const {data,width,height}=PNG.sync.read(await image.screenshot())
    const url=jsQR(new Uint8ClampedArray(data),width,height)?.data
    assert(url,'QR image must decode')
    return url
  }
  function room(url,type){
    const prefix=site+'/#'+type+'='
    assert(url.startsWith(prefix),'Wrong QR destination')
    const payload=url.slice(prefix.length)
    assert(/^[\w-]{12,128}~[\w-]{16,128}$/.test(payload),'Invalid room or ticket')
    return payload.split('~')[0]
  }
  async function hidden(){
    await showButton.waitFor()
    await guest.waitFor({state:'hidden'})
  }
  async function synced(visible){
    await show.and(phone.locator(visible?':checked':':not(:checked)')).waitFor()
    assert(await accept.isChecked(),'Changing QR visibility closed submissions')
  }
  await tv.goto(site)
  await hideButton.waitFor()
  const invitation=await read(guest)
  const owner=room(invitation,'join')
  await editor.waitFor()
  await tv.keyboard.press('c')
  await editor.waitFor({state:'hidden'})
  await guest.waitFor()
  await tv.keyboard.press('q')
  await hidden()
  // Issuing a new pairing ticket also gives the display time to sync before reload.
  await tv.keyboard.press('p')
  await pair.waitFor()
  await tv.reload()
  await hidden()
  await button(tv,'Show code box').waitFor()
  await tv.keyboard.press('p')
  assert(!await editor.isVisible())
  const ticket=await read(pair)
  assert(room(ticket,'remote')===owner,'Pairing belongs to another tree')
  assert(!await guest.isVisible(),'Pairing exposed the guest QR')
  await phone.goto(ticket)
  await settings.click()
  await pair.waitFor({state:'hidden'})
  await synced(false)
  assert(!await codeBox.isChecked())
  await codeBox.check()
  await editor.waitFor()
  await hidden()
  await button(tv,'Hide code box').click()
  await editor.waitFor({state:'hidden'})
  await codeBox.and(phone.locator(':not(:checked)')).waitFor()
  console.log('Code box survives reload and can be changed independently from either device')
  await phone.screenshot({path:out+'settings.png'})
  await phone.getByText(/Baubles · 0/).waitFor()
  console.log('Q hides the invitation across reload and P pairs the same tree while hidden')

  try{
    await show.check()
    await hideButton.waitFor()
    assert(await read(guest)===invitation,'Showing the code changed the invitation')
    await hideButton.click()
    await hidden()
    await synced(false)
    await showButton.click()
    await synced(true)
    assert(await read(guest)===invitation,'The original invitation was lost')
    await show.uncheck()
    await hidden()
    await synced(false)
    console.log('TV and remote toggle the guest QR code without closing submissions')

    await tv.locator('.treeTap').click()
    await button(tv,'Start the booth').waitFor()
    await button(phone,'Camera').click()
    await button(phone,'Start the booth').waitFor()
    assert(!await pair.isVisible(),'The existing pairing was lost')
    await tv.waitForTimeout(1950)
    await tv.screenshot({path:out+'paired.png'})
    await button(phone,'Tree').click()
    await tv.locator('.treeTap').waitFor()
    await hidden()
    await tv.waitForTimeout(3500)
    await tv.screenshot({path:out+'hidden.png'})
    await tv.evaluate(()=>{
      const ctx=document.querySelector('.pine-scene canvas').getContext('2d')
      const original=ctx.drawImage
      window.near=0
      ctx.drawImage=function(img,...args){
        if(!args.length)return
        if(args.length===4 && img.width===this.canvas.width)window.near=0
        if(args.length===8){
          const [, , , ,x,y,w,h]=args
          if(Math.hypot(x+w/2,y+h/2-405)<30)window.near++
        }
        return original.call(this,img,...args)
      }
    })
    await tv.waitForFunction(()=>window.near>8)
    await tv.mouse.move(960,540)
    await tv.waitForTimeout(450)
    const count=await tv.evaluate(()=>window.near)
    assert(count<3,'Cursor did not move characters aside, count '+count)
    await tv.screenshot({path:out+'hover.png'})
    await tv.waitForFunction(()=>window.near>8,null,{timeout:5000})
    await editor.waitFor({state:'hidden'})
    console.log('ASCII moved away and returned while the mouse stayed still')
    await settings.click()
    await synced(false)
    assert.deepEqual(errors,[])
    console.log('Pairing and hidden codes survived a booth round trip')
  }finally{
    await settings.click()
    await codeBox.check()
    await editor.waitFor()
    await show.check()
    await hideButton.waitFor()
    await guest.waitFor()
    await synced(true)
  }
  console.log('PASS tree QR controls and restored defaults')
}finally{await browser.close()}
