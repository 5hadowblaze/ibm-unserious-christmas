import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const report={}
const site=process.env.SITE||'http://127.0.0.1:5173'
const event='IBM Unserious Christmas'
const proofDir='output/playwright/brand'
await mkdir(proofDir,{recursive:true})
for(const engine of [chromium,webkit]){
  const name=engine.name(), browser=await engine.launch()
  try {
    const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true})
    const log={errors:[]}
    report[name]=log
    p.on('pageerror',e=>{log.errors.push(e.message);console.error(e)})
    p.on('console',e=>{if(e.type()==='error'){console.error(e.text());log.errors.push(e.text())}})
    p.setDefaultTimeout(6500)
    const click=async name=>await p.locator('#editor').getByRole('button',{name,exact:true}).click()
    const state=()=>p.evaluate(()=>window.design)
    await p.goto(new URL('/strip-test.html',site).href)
    await p.locator('#proofs canvas').nth(8).waitFor()
    assert.equal((await state()).title,event)
    assert.equal((await state()).paper,'ASCII Christmas')
    assert.equal((await state()).font,'Mono')
    // Observe the actual print commands, including titles split across lines.
    // The editor and the strip renderer can paint different canvases at once.
    log.titles=await p.evaluate(async expected=>{
      const prototype=CanvasRenderingContext2D.prototype
      const original=prototype.fillText, footers=new WeakMap()
      const checked=[]
      prototype.fillText=function(text,x,y,...args){
        const result=original.call(this,text,x,y,...args)
        const m=this.getTransform()
        const baseline=(m.b*x+m.d*y+m.f)/this.canvas.height
        if(baseline>.87&&baseline<1&&this.globalAlpha>0&&(!args.length||args[0]>0)){
          if(!footers.has(this.canvas))footers.set(this.canvas,[])
          footers.get(this.canvas).push(String(text))
        }
        return result
      }
      try{
        for(const paper of papers)for(const font of ['Script','Serif','Mono']){
          const print=await renderStrip({...defaultDesign(),paper,font},photos,1200)
          const text=(footers.get(print)||[]).join(' ').replace(/\s+/g,' ')
          if(!text.includes(expected))throw Error('Missing full event title on '+paper+' / '+font)
          checked.push(paper+' / '+font)
          print.width=0
        }
      }finally{prototype.fillText=original}
      return checked
    },event)
    assert.equal(new Set(log.titles).size,27)
    await p.screenshot({path:name+'-look.png'})
    log.templates=await p.evaluate(async()=>{
      const result={}
      for(const [i,paper] of papers.entries()){
        const a=document.querySelectorAll('#proofs canvas')[i]
        const c=a.getContext('2d')
        const px=c.getImageData(2,65,5,5).data
        result[paper]=[...px.slice(0,3)]
        const probe=await renderStrip({...defaultDesign(),paper},photos)
        if(probe.width!==1200||probe.height!==3600)throw Error('Invalid print dimensions')
        if(probe.toDataURL('image/jpeg',.95).length<20000)throw Error('Empty print')
        probe.width=0
      }
      return result
    })
    for(const look of await p.evaluate(()=>looks)) {
      await click(look)
      assert.equal((await state()).look,look)
    }
    log.filters=await p.evaluate(async()=>{
      const signatures=[]
      for(const look of looks){
        const a=await renderStrip({...defaultDesign(),look},photos,260)
        const c=a.getContext('2d'), data=c.getImageData(50,80,45,45).data
        const rgb=[0,0,0]
        for(let i=0;i<data.length;i+=4)for(let k=0;k<3;k++)rgb[k]+=data[i+k]
        const sig=rgb.map(v=>Math.round(v/(45*45))).join('/')
        if(signatures.includes(sig))throw Error('Duplicate filter: '+look)
        signatures.push(sig)
      }
      return signatures
    })
    await click('Reset look')
    await click('Paper')
    for(const paper of await p.evaluate(()=>papers)) {
      await click(paper)
      assert.equal((await state()).paper,paper)
    }
    await click('Undo')
    assert.equal((await state()).paper,'North Pole')
    await click('Redo')
    assert.equal((await state()).paper,'Wrapped With Love')
    await click('Candy Cane')
    await p.screenshot({path:name+'-paper.png'})
    await click('Press')
    await click('Bow')
    assert.equal((await state()).items[0].type,'Bow')
    const grip=p.getByLabel('Resize and rotate')
    for(const el of [p.getByLabel('Select Bow'),grip]){
      await el.scrollIntoViewIfNeeded()
      const before=await state()
      const box=await el.boundingBox()
      const x=box.x+box.width/2,y=box.y+box.height/2
      console.log('anchor',x,y,await p.evaluate(([x,y])=>document.elementFromPoint(x,y).outerHTML.slice(0,160),[x,y]))
      await p.mouse.move(x,y);await p.mouse.down()
      await p.mouse.move(x+17,y+46,{steps:5});await p.mouse.up()
      const after=await state();console.log('moved',after.items)
      if(el===grip){
        assert.notEqual(after.items[0].size,before.items[0].size)
        assert.notEqual(after.items[0].rotation,before.items[0].rotation)
      }else assert.notEqual(after.items[0].y,before.items[0].y)
    }
    await click('Duplicate')
    const prevId=(await state()).items[1].id
    await click('Send backward')
    assert.equal((await state()).items[0].id,prevId)
    await click('Bring forward');await click('Remove')
    assert.equal((await state()).items.length,1)
    await click('Scattered'); await click('Fine line');await click('Border')
    assert.equal((await state()).items.length,31)
    await click('Clear stamps')
    assert.equal((await state()).items.length,0)
    for(const el of await p.locator('.se-stamps button').all())await el.click()
    assert.equal((await state()).items.length,24)
    await click('Clear stamps')
    await click('Ribbon')
    await click('Words')
    await p.getByLabel('Title',{exact:true}).fill('New Year at Home')
    await p.getByLabel('Date or names').fill('The family')
    await click('Serif');await click('Green ink')
    await click('+ Add a movable caption')
    await p.getByLabel('Caption',{exact:true}).fill('Happy Holidays!')
    await click('Mono')
    assert.equal((await state()).items.at(-1).font,'Mono')
    assert.equal((await state()).items.at(-1).text,'Happy Holidays!')
    assert.equal((await state()).title,'New Year at Home')
    const diff=await p.evaluate(async()=>{
      await new Promise(r=>setTimeout(r,200))
      const strip=document.querySelector('.se-preview canvas'), pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data
      const exported=await renderStrip(window.design,photos,strip.width)
      const a=pixels(strip), b=pixels(exported)
      let n=0, max=0,total=0,large=0
      for(let i=0;i<a.length;i++)if(a[i]!==b[i]){n++;let delta=Math.abs(a[i]-b[i]);max=Math.max(max,delta);total+=delta;if(delta>10)large++}
      return {pixels:a.length/4,changedChannels:n,max,large,avg:total/a.length}
    })
    log.export=diff
    console.log('diff',diff)
    await p.locator('.se-preview canvas').screenshot({path:name+'-final.png'})
    await p.evaluate(async()=>{const pv=await renderStrip(design,photos,600);pv.id='compare';pv.style.width='110px';document.body.prepend(pv)})
    await p.locator('#compare').screenshot({path:name+'-final2.png'})
    if(name==='chromium'){
      // The untouched template canvases already contain the four synthetic shots.
      await p.setViewportSize({width:1945,height:5410})
      await p.addStyleTag({content:`
        #editor,#compare{display:none}
        body{padding:0}
        #proofs{box-sizing:border-box;max-width:none;width:1945px;padding:70px;
          gap:44px 40px;grid-template-columns:repeat(3,1fr);
          background:linear-gradient(145deg,#f9f2e7,#e6d5be)}
        #proofs canvas{display:block;width:575px;height:1725px;
          box-shadow:0 3px 5px #47270f22,1px 16px 30px -8px #47270f42}
      `})
      assert.equal(await p.locator('#proofs canvas').count(),9)
      await p.locator('#proofs').screenshot({path:proofDir+'/strips.png'})
    }
    assert.equal(log.errors.length,0)
    console.log(name,JSON.stringify(log))
    await writeFile('checks.json',JSON.stringify(report,null,2))
  } finally {await browser.close()}
}
