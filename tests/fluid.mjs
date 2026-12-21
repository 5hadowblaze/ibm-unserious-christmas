import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch()
try{
 const p=await b.newPage({viewport:{width:1920,height:1080}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(process.env.SITE||'http://127.0.0.1:5173')
 await p.locator('.treeTap').waitFor()
 await p.waitForTimeout(5100)
 await p.evaluate(()=>{
   window.samples=[]
   let last=0
   function measure(t){
     if(document.querySelector('.ascii-flight'))window.samples.push(t-last)
     last=t;requestAnimationFrame(measure)
   }
   requestAnimationFrame(measure)
 })
 for(const key of ['Left','Right','Right','Left','Left','Right','Right','Left']){
   await p.waitForTimeout(400)
   await p.evaluate(()=>window.samples=[])
   await p.keyboard.press('Arrow'+key)
   await p.locator('.ascii-flight').waitFor({timeout:4000})
   await p.locator('.ascii-flight').waitFor({state:'detached',timeout:4000})
   const times=await p.evaluate(()=>window.samples)
   assert(times.length>2)
   console.log(key,times.length,Math.round(times.reduce((a,b)=>a+b)/times.length*10)/10,Math.round(Math.max(...times)),times.filter(t=>t>25).length)
 }
 for(const k of ['Left','Right','Right','Left']){await p.keyboard.press('Arrow'+k);await p.waitForTimeout(185)}
 await p.locator('.treeTap').waitFor({timeout:4000})
 await p.locator('.ascii-flight').waitFor({state:'detached'})
 assert.deepEqual(errors,[])
}finally{await b.close()}
