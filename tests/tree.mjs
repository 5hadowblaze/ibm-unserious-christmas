import {chromium,webkit} from 'playwright'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'

const dir='output/playwright/tree/'
const base=process.env.SITE||'http://127.0.0.1:5173'
const hd={width:1920,height:1080}
const uhd={width:3840,height:2160}
const loop=26000
mkdirSync(dir,{recursive:true})
const log=[]

// Keep the component clock still between checkpoints, including during a
// screenshot or a resize. The renderer clamps long frames at 140 ms.
function instrument(period){
  let next=0,elapsed=0
  const callbacks=new Map()
  window.requestAnimationFrame=fn=>{callbacks.set(++next,fn);return next}
  window.cancelAnimationFrame=id=>callbacks.delete(id)
  function paint(){
    const frame=Array.from(callbacks.values())
    callbacks.clear()
    for(const draw of frame)draw(elapsed+1000)
  }
  window.advance=async end=>{
    if(end===0)paint()
    let steps=0
    while(elapsed<end){
      elapsed=Math.min(end,elapsed+125)
      paint()
      if(++steps%24===0)await new Promise(done=>setTimeout(done,0))
    }
    await new Promise(done=>setTimeout(done,0))
  }
  const labels=[new Set(),new Set()]
  const prepared=new Set()
  const seen=[new Set(),new Set()]
  const max=[0,0]
  const draw=CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage=function(source,...params){
    if(this.canvas.width===450&&this.canvas.height===510)prepared.add(this.canvas)
    const cycle=Math.floor(elapsed/period)
    if(source.width===790&&source.height===410&&this.globalAlpha>.9&&cycle<2)labels[cycle].add(source)
    if(source.width===450&&source.height===510&&this.globalAlpha>.9&&cycle<2){
      seen[cycle].add(source)
      const phase=elapsed%period
      if(phase>=12000&&phase<=18000){
        // The globe spans 400 of the sprite's 450 pixels. Undo the canvas
        // density to report diameter in the tree's 920-unit coordinate space.
        const matrix=this.getTransform()
        const width=params.length===2?source.width:params.at(-2)
        const diameter=width*400/450*Math.hypot(matrix.a,matrix.b)*920/this.canvas.height
        max[cycle]=Math.max(max[cycle],diameter)
      }
    }
    return draw.call(this,source,...params)
  }
  window.probe=()=>({
    elapsed,prepared:prepared.size,labels:labels.map(s=>s.size),counts:seen.map(set=>set.size),
    maxDiameter:max.map(d=>Math.round(d*10)/10)
  })
}

async function test(browser,engine,n){
  const page=await browser.newPage({viewport:hd})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.stack||e.message))
  const step=ms=>page.evaluate(end=>window.advance(end),ms)
  const shot=name=>page.screenshot({path:dir+name+'.png',animations:'disabled'})
  try{
    await page.addInitScript(instrument,loop)
    await page.goto(new URL('/tree-test.html?n='+n,base).href)
    await page.waitForFunction(()=>window.ready,null,{polling:30,timeout:10000})
    await page.evaluate(()=>document.fonts.ready.then(()=>true))
    await step(0)
    await page.waitForFunction(count=>window.probe().prepared===count,n,{polling:30,timeout:8000})
    await step(15000)
    await shot(engine+'-'+n)
    if(n===0){await step(20250);await shot("unfold")}
    await step(22500)
    if(n===0){
      await shot('chromium-title-1080p')
      await page.setViewportSize(uhd)
      await step(22625)
      const png=PNG.sync.read(await shot('chromium-title-4k'))
      assert.equal(png.width,uhd.width)
      assert.equal(png.height,uhd.height)
      await page.setViewportSize(hd)
    }else if(n===10)await shot(engine+'-title-guests')
    if(n===0){
      await step(24900)
      await shot('scatter')
      await step(26000)
      await step(27000)
      await shot('rebuild')
    }
    await step(loop*2)
    if(n===0){
      await step(loop*2+10500)
      const join=async name=>page.evaluate(name=>{window.rename(0,name);window.set(0,1);return window.advance(window.probe().elapsed+125)},name)
      await join('Charlie')
      await page.waitForFunction(()=>window.probe().prepared===1,null,{polling:25,timeout:5000})
      await step(loop*2+11750)
      await shot('name-arrival')
      await join('Alexandria Margaret Christopher')
      await page.waitForFunction(()=>window.probe().prepared===2,null,{polling:25,timeout:5000})
      await step(loop*2+14900)
      await shot('name-long')
      await step(loop*2+22000)
      for(const [i,m] of [.3,.52,.81,1,.47,0].entries()){
        await page.evaluate(v=>window.set(v),m)
        await step(loop*2+22125+i*125)
        if(i===1||i===5)await shot(i===1?'title-booth':'title-back')
      }
    }
    const item={engine,n,...await page.evaluate(()=>window.probe()),errors}
    log.push(item)
    console.log(item)
    writeFileSync(dir+'persistence.json',JSON.stringify(log,null,2))
    assert.deepEqual(errors,[])
    assert.deepEqual(item.counts,[n,n],'All portraits should appear in each complete loop')
    assert.deepEqual(item.labels,[n,n],'Every portrait should carry a name in each loop')
    if(n>0)assert(item.maxDiameter.every(size=>size>0),'Expected settled portraits in both loops')
    if(n===1)assert(Math.max(...item.maxDiameter)>52,'The single settled bauble should exceed the old maximum')
  }finally{await page.close()}
}

for(const engine of [chromium,webkit]){
  const browser=await engine.launch()
  try{
    for(const n of engine===chromium?[0,1,10,30,50]:[10])await test(browser,engine.name(),n)
  }finally{await browser.close()}
}
