import {chromium,webkit} from 'playwright'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import jsQR from 'jsqr'
import {PNG} from 'pngjs'

const live=new URL(process.env.SITE||'http://localhost:5192').origin
const dir='output/playwright/one'
mkdirSync(dir,{recursive:true})
const screen={width:1920,height:1080}
const qr=async (page,label,kind)=>{
 const image=page.getByAltText(label+' QR',{exact:true})
 await image.waitFor()
 await image.evaluate(el=>el.decode())
 const png=PNG.sync.read(await image.screenshot())
 const data=jsQR(new Uint8ClampedArray(png.data),png.width,png.height)?.data
 assert(data?.startsWith(live+'/#'+kind+'='),'Could not decode rendered '+label+' QR')
 const pair=data.split('=')[1].split('~')
 assert(pair.length===2&&pair[0].length>12&&pair[1].length>15,'Expected room and token')
 return {room:pair[0],token:pair[1]}
}
async function run(engine){
 const e=engine.name(),browser=await engine.launch(),issues=[]
 const page=async()=>{
  const p=await browser.newPage({viewport:screen})
  p.on('pageerror',x=>issues.push(x.message))
  p.setDefaultTimeout(22000)
  return p
 }
 try{
  const tv=await page()
  const capture=name=>tv.screenshot({path:dir+'/'+e+'-'+name+'.png'})
  await tv.goto(live)
  const tree=tv.locator('.treeTap')
  await tree.waitFor()
  const original=await tv.evaluateHandle(()=>document)
  assert.equal(await tv.locator('input[type=password]').count(),0)
  assert.equal(await tv.getByRole('button',{name:'Host',exact:true}).count(),0)
  const invite=await qr(tv,'Join the tree','join')
  const other=await page()
  await other.goto(live)
  const second=await qr(other,'Join the tree','join')
  assert(second.room!==invite.room&&second.token!==invite.token,'Separate displays must not share invitations')
  await other.close()
  await tv.bringToFront()
  await tv.setViewportSize({width:3840,height:2160})
  const large=await qr(tv,'Join the tree','join')
  assert(large.room===invite.room&&large.token===invite.token,'Resize changed the invitation')
  await tv.setViewportSize(screen)
  assert.match(await tv.locator('.pine-scene canvas').getAttribute('aria-label'),/IBM Unserious Christmas/)
  const cue=word=>tv.waitForFunction(value=>document.querySelector('.pine-ide-body')?.textContent.includes(value),word,{timeout:47000})
  await cue('tree.decorate')
  await capture('tree')
  await cue('glyphs=tree.letters')
  await tv.waitForTimeout(310)
  await capture('greeting')
  const titleCode=await qr(tv,'Join the tree','join')
  assert.equal(titleCode.room,invite.room)
  console.log(e,'passed ASCII greeting with active guest code')
  // A click exactly on the centre of the tree must work without finding an edge arrow.
  await tv.mouse.click(screen.width/2,screen.height/2)
  const back=tv.getByRole('button',{name:'Return to tree',exact:true}).first()
  await back.waitFor()
  await tv.getByRole('button',{name:'Start the booth',exact:true}).waitFor()
  const control=await qr(tv,'Control the booth','remote')
  assert(control.room===invite.room&&control.token!==invite.token,'Guest and control permissions must differ')
  await tv.waitForTimeout(1600)
  await capture('booth')
  await tv.setViewportSize({width:3840,height:2160})
  const largeControl=await qr(tv,'Control the booth','remote')
  assert(largeControl.room===invite.room,'4K control QR has the wrong room')
  await tv.setViewportSize(screen)
  await back.click()
  await tree.waitFor()
  await tv.keyboard.press('p')
  const treeControl=await qr(tv,'Control the booth','remote')
  assert(treeControl.room===invite.room,'Pairing shortcut has the wrong room')
  await capture('pair')
  assert.equal(await tv.evaluate(first=>document===first,original),true,'Scene changes should stay in the same document')
  assert.equal(tv.url(),live+'/')
  assert.deepEqual(issues,[])
  console.log(e,'passed centre click, edge navigation, one document, isolated displays, pairing shortcut, 1080p and 4K guest and phone QR')
 }finally{await browser.close()}
}
await Promise.all([run(chromium),run(webkit)])
