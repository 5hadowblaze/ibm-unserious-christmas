import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch()
try{
 const p=await b.newPage({viewport:{width:1920,height:1080}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.text().startsWith('lag'))console.log(m.text())})
 await p.addInitScript(()=>{
   new PerformanceObserver(list=>{for(const e of list.getEntries())console.log('lag',e.duration,JSON.stringify(e.scripts.map(s=>[s.sourceFunctionName,s.invoker,s.duration]))) }).observe({type:'long-animation-frame',buffered:true})
   window.AudioContext=class extends AudioContext{constructor(){let t=performance.now();super();console.log('lag audio',performance.now()-t)}}
 })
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
 for(const key of ['Left','Right','Right','Left']){
   await p.waitForTimeout(400)
   await p.evaluate(()=>window.samples=[])
   await p.keyboard.press('Arrow'+key)
   await p.locator('.ascii-flight').waitFor({timeout:4000})
   await p.locator('.ascii-flight').waitFor({state:'detached',timeout:4000})
   const times=await p.evaluate(()=>window.samples)
   assert(times.length>2)
   console.log(times.slice(0,6).map(Math.round),key,times.length,Math.round(times.reduce((a,b)=>a+b)/times.length*10)/10,Math.round(Math.max(...times)),times.filter(t=>t>25).length)
 }
}finally{await b.close()}
