// Local development build, in a fresh display context, with no guest photos.
import {chromium,devices} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import jsQR from 'jsqr'
import {PNG} from 'pngjs'
const site=new URL(process.env.SITE||'http://127.0.0.1:5173').origin
if(!['127.0.0.1','localhost'].includes(new URL(site).hostname))throw Error('Use local Vite only')
const out='output/playwright/brand'
mkdirSync(out,{recursive:true})
const title='IBM Unserious Christmas'
const b=await chromium.launch()
try{
 const tv=await b.newPage({viewport:{width:1920,height:1080}})
 const errors=[]
 tv.on('pageerror',e=>errors.push(e.message))
 await tv.goto(site)
 await tv.locator('.treeTap').waitFor()
 assert.equal(await tv.title(),title)
 const oldTitle="Christmas at Alex's"
 const verify=await tv.evaluate(async({oldTitle,title})=>{
   const {restoreDesign}=await import('/src/strip/types.ts')
   const {fetchAt,write}=await import('/src/cloud.ts')
   const active=await fetchAt('settings')
   if(active.title!==title||await fetchAt('archive'))throw Error('Expected a new, empty room')
   const output=[oldTitle,oldTitle.replace("'",'’'),'A custom celebration',''].map(t=>restoreDesign({title:t,date:'My date',paper:'Forest'},title,'Default date'))
   await write('settings/title',oldTitle.replace("'",'’'))
   const sid=await fetchAt('sid')
   await write('designs/'+sid,{title:oldTitle,date:'My date',paper:'Forest'})
   return output.map(d=>[d.title,d.date,d.paper])
 },{oldTitle,title})
 assert.deepEqual(verify,[title,title,'A custom celebration',''].map(t=>[t,'My date','Forest']))
 await tv.reload()
 await tv.locator('.treeTap').waitFor()
 assert.equal(await tv.evaluate(async()=> (await import('/src/cloud.ts')).fetchAt('settings/title')),title)
 await tv.locator('.treeTap').click()
 await tv.getByRole('button',{name:'Return to tree'}).first().waitFor()
 const label=tv.locator('.pb-invite h1 span')
 assert.equal(await label.textContent(),title)
 const grab=async(width,height)=>{
   await tv.setViewportSize({width,height})
   await tv.waitForTimeout(1550)
   const heading=await label.boundingBox(),strip=await tv.locator('.pb-welcome-strip').boundingBox()
   console.log('Booth',width,'gap',Math.round(strip.x-heading.x-heading.width))
   assert(heading.x>0 && heading.x+heading.width<strip.x)
   await tv.screenshot({path:out+'/booth-'+width+'.png'})
 }
 await grab(1920,1080)
 const qr=tv.getByAltText('Control the booth QR')
 const png=PNG.sync.read(await qr.screenshot())
 const link=jsQR(new Uint8ClampedArray(png.data),png.width,png.height).data
 assert(link.startsWith(site+'/#remote='))
 const remote=await b.newPage(devices['Pixel 7'])
 await remote.goto(link)
 await remote.locator('.desk').waitFor()
 await remote.getByRole('button',{name:'Settings'}).click()
 assert.equal(await remote.getByLabel('Event name').inputValue(),title)
 await remote.getByRole('button',{name:'Edit',exact:true}).click()
 await remote.getByRole('button',{name:'Words',exact:true}).click()
 assert.equal(await remote.getByLabel('Title',{exact:true}).inputValue(),title)
 assert.equal(await remote.getByLabel('Date or names',{exact:true}).inputValue(),'My date')
 await remote.getByRole('button',{name:'Camera',exact:true}).click()
 for(const width of [320,375,430]){
    await remote.setViewportSize({width,height:812})
    await remote.screenshot({path:out+'/phone-'+width+'.png'})
    assert.equal(await remote.locator('.desk header b').textContent(),title)
    assert(await remote.evaluate(()=>document.body.scrollWidth<=innerWidth))
 }
 await remote.getByRole('button',{name:'Settings'}).click()
 await remote.getByRole('button',{name:'Disconnect phone'}).click()
 await remote.getByText('Scan a fresh QR').waitFor()
 await grab(3840,2160)
 await grab(390,844)
 await tv.evaluate(async()=>{
    const {fetchAt,write}=await import('/src/cloud.ts')
    await write('designs/'+await fetchAt('sid'),null)
    await write('settings/title','A custom celebration')
    await write('settings/scene','tree')
 })
 await tv.reload()
 await tv.locator('.treeTap').waitFor()
 assert.equal(await tv.evaluate(async()=> (await import('/src/cloud.ts')).fetchAt('settings/title')),'A custom celebration')
 assert.deepEqual(errors,[])
 console.log('PASS restored a previous room and strip, kept custom title and date, tested booth and remote')
}finally{await b.close()}
