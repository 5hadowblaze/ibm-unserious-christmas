import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch()
try{
 const p=await browser.newPage({viewport:{width:1600,height:900}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 let n=0
 await p.route('**/490005332T/Arrivals',r=>{
   const stamp=Date.now()
   const next=++n>1
   return r.fulfill({json:[{timestamp:new Date(stamp).toISOString(),expectedArrival:new Date(stamp+(next?400000:330000)).toISOString(),naptanId:'490005332T',lineName:next?'170':'C3',destinationName:'Victoria'}]})
 })
 await p.goto(process.env.SITE||'http://127.0.0.1:5173')
 await p.locator('.trainMini').click()
 await p.locator('.busRow strong').first().waitFor()
 await p.waitForTimeout(1700)
 const row=p.locator('.busRow').first()
 assert.equal(await row.locator('strong').textContent(),'C3')
 const leave=row.locator('em')
 const before=await leave.textContent()
 assert.match(before,/Leave in 2m \d\ds/)
 await p.waitForTimeout(1100)
 assert.notEqual(await leave.textContent(),before)
 assert.equal(await p.locator('.mapPanel,.journeyMap').count(),0)
 await p.locator('h1').hover()
 assert(await p.locator('h1 i').evaluateAll(es=>es.some(e=>e.getAnimations().length)))
 await row.evaluate(el=>el.addEventListener('animationstart',ev=>el.dataset.motion=ev.animationName))
 await p.waitForFunction(()=>document.querySelector('.busRow strong')?.textContent==='170')
 await p.waitForFunction(()=>document.querySelector('.busRow')?.dataset.motion==='cljSwap')
 assert.match(await leave.textContent(),/Leave in 3m/)
 assert.deepEqual(errors,[])
 console.log('PASS pointer response, seconds, bus replacement and animation')
}finally{await browser.close()}
