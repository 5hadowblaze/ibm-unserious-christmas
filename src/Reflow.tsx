import {Component} from 'react'
import {Ink,letters,random,ramp,mix} from './tree/ink'

type Cell={x:number,y:number,ch:number,tint:number}
type Scene={scene:string;duration?:number}
const quiet=()=>document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches
const night='#080b10'
let cancel:(()=>void)|undefined
let atlas:Ink|undefined
let current:(()=>Grid)|undefined
void document.fonts.ready.then(()=>{
 const warm=()=>{atlas??=new Ink(2)}
 if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:1200})
 else window.setTimeout(warm,180)
})

// Paint the visible screen onto a coarse terminal grid. Only sample pixels
// locally. Text boxes, camera frames and photographs never leave the page.
function layout(){
 const width=innerWidth,height=innerHeight
 const step=Math.max(6,Math.sqrt(width*height/18400))
 const cols=Math.ceil(width/step),rows=Math.ceil(height/(step*1.28))
 const sheet=document.createElement('canvas')
 sheet.width=cols*2;sheet.height=rows*2
 const ctx=sheet.getContext('2d',{willReadFrequently:true})!
 ctx.scale(sheet.width/width,sheet.height/height)
 ctx.fillStyle=night;ctx.fillRect(0,0,width,height)
 const root=document.querySelector('.editModal')??document.querySelector('main')??document.body
 const range=document.createRange()
 const deck=root.querySelector('.deck,.departures')
 const picture=(el:Element)=>el instanceof HTMLCanvasElement||el instanceof HTMLVideoElement||el instanceof HTMLImageElement
 for(const el of [root,...root.querySelectorAll('*')]){
   if(el.matches('.pb-readable,.turn,.turn *,.treeTap,.qr,.qr *,.tvKeys,.tvKeys *,option,svg *'))continue
   const b=el.getBoundingClientRect()
   if(!b.width||!b.height||b.right<=0||b.left>=width||b.bottom<=0||b.top>=height)continue
   const style=getComputedStyle(el)
   if(style.visibility==='hidden'||style.opacity==='0')continue
   const {left:x,top:y,width:w,height:h}=b
   if(el.matches('.recordTrack img')||(deck&&el.matches('.pine-scene canvas')))continue
   if(picture(el)){
     ctx.save()
     if(el.matches('.pb-mirror,.eye video')){ctx.translate(2*x+w,0);ctx.scale(-1,1)}
     let image=el
     if(el instanceof HTMLVideoElement&&el.readyState<2){
       image=Array.from(root.querySelectorAll<HTMLImageElement>('.pb-thumb img')).at(-1)??el
     }
     try{
       if(el.matches('.pb-welcome-strip canvas')){
         const angle=new DOMMatrix(getComputedStyle(el.parentElement!).transform)
         ctx.translate(x+w/2,y+h/2);ctx.rotate(Math.atan2(angle.b,angle.a))
         ctx.drawImage(image,-el.clientWidth/2,-el.clientHeight/2,el.clientWidth,el.clientHeight)
       }else ctx.drawImage(image,x,y,w,h)
     }catch{ /* The first video frame may still be pending. */ }
     ctx.restore()
     continue
   }
   if(el.matches('button,select,input,textarea,.pb-view,.pb-thumb,.pine-ide,.se-sheet,.card,.selector,.ornament,.pb-printer,.pb-print,.se-preview')){
     ctx.fillStyle=style.backgroundColor
     ctx.fillRect(x,y,w,h)
     ctx.strokeStyle=el.matches('.pb-view,.pb-print,.pb-printer')?'#ffe095':'#739791'
     ctx.lineWidth=step*.68
     ctx.strokeRect(x,y,w,h)
   }
   if(el.matches('svg')){
     ctx.fillStyle=style.color
     ctx.fillRect(x,y,w,h)
   }
   for(const node of el.childNodes){
     if(node.nodeType!==3||!node.textContent?.trim())continue
     range.selectNodeContents(node)
     const rect=range.getBoundingClientRect()
     if(!rect.width)continue
     ctx.fillStyle=style.color
     ctx.font='500 '+Math.max(step*1.8,parseFloat(style.fontSize))+'px monospace'
     ctx.fillText(node.textContent.trim(),rect.left,rect.top+rect.height*.81,rect.width)
   }
 }
 return {cells:readGrid(ctx,cols,rows),width,height,cols,rows}
}

function readGrid(ctx:CanvasRenderingContext2D,cols:number,rows:number){
 const sheet=ctx.canvas
 const pixels=ctx.getImageData(0,0,sheet.width,sheet.height).data
 const cells:Cell[]=[]
 const rnd=random(248)
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const p=8*(j*sheet.width+i)
   let best=0,r=0,g=0,b=0
   for(const offset of [0,4,sheet.width*4,sheet.width*4+4]){
     const a=p+offset,v=pixels[a]+pixels[a+1]+pixels[a+2]
     if(v>best){best=v;r=pixels[a];g=pixels[a+1];b=pixels[a+2]}
   }
   if(best<101&&rnd()>.003)continue
   const lum=best/765
   const tint=g>r*1.24&&g>b*1.06?5+Math.round(lum*6):r>g*1.31?30:r>b*1.23?22:lum>.6?38:lum>.26?36:41
   const set=lum>.66?'@##W':lum>.36?'%X*V':lum>.16?'vx+o':'.:+'
   cells.push({x:(i+.5)/cols,y:(j+.5)/rows,tint,ch:letters.indexOf(set[Math.floor(rnd()*set.length)])})
 }
 return cells
}
type Grid=ReturnType<typeof layout>
// Pair similar neighbourhoods. Bands stay in reading order vertically and
// sort left to right inside each band, avoiding long crossings at row breaks.
function bands(cells:Cell[],count:number){
 const list=Array.from({length:count},(_,i)=>cells[Math.floor(i*cells.length/count)])
 const size=Math.ceil(count/Math.max(4,Math.round(Math.sqrt(count)/2.8)))
 const sorted:Cell[]=[]
 for(let i=0;i<count;i+=size)sorted.push(...list.slice(i,i+size).sort((a,b)=>a.x-b.x))
 return sorted
}
function animate(source:Grid,duration:number){
 cancel?.()
 const {width,height,cols,rows}=source
 const layer=document.createElement('canvas')
 const ratio=Math.min(1.6,devicePixelRatio,Math.sqrt(2304000/(width*height)))
 layer.width=Math.round(width*ratio);layer.height=Math.round(height*ratio)
 layer.setAttribute('aria-hidden','true')
 layer.className='ascii-flight'
 layer.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999'
 const pen=atlas??=new Ink(2)
 const ctx=layer.getContext('2d')!
 ctx.scale(ratio,ratio)
 const dx=width/cols,scale=dx/8.6
 const rnd=random(663)
 let frame=0,done=false
 const finish=()=>{
   if(done)return
   done=true
   cancelAnimationFrame(frame)
   clearTimeout(timeout)
   layer.remove()
   document.documentElement.removeAttribute('data-flight')
   cancel=undefined;current=undefined
 }
 const timeout=window.setTimeout(finish,duration+400)
 cancel=finish
 const targets=()=>{
   try{return layout().cells}catch{return []}
 }
 const from=source.cells
 if(!from.length){finish();return}
 document.documentElement.setAttribute('data-flight','')
 document.body.append(layer)
 function paintStart(){
   ctx.fillStyle=night;ctx.fillRect(0,0,width,height)
   for(const c of from)pen.stamp(ctx,c.x*width,c.y*height,c.ch,c.tint,scale)
 }
 paintStart()
 current=()=>source
 // Let the newly mounted strip and camera paint before measuring their glyphs.
 frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{
   const to=targets()
   if(!to.length||done){finish();return}
   const count=Math.max(from.length,to.length)
   const origin=bands(from,count),dest=bands(to,count)
   // One pixel per terminal cell, punched out exactly when the character
   // settles. Neighbouring cells arrive close together, without a screen wipe.
   const mask=document.createElement('canvas')
   mask.width=cols;mask.height=rows
   const back=mask.getContext('2d')!
   back.fillStyle=night;back.fillRect(0,0,cols,rows)
   const settle=new Float32Array(cols*rows)
   const groups:number[][]=Array.from({length:101},()=>[])
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
     const index=j*cols+i,x=i/cols,y=j/rows
     const t=Math.min(100,Math.round(79+8*x+5*y+3*Math.sin(8*x+5*y)+5*rnd()))
     groups[t].push(index)
     settle[index]=t/100
   }
   const flights=origin.map((a,i)=>{
     const b=dest[i],vx=b.x-a.x,vy=b.y-a.y
     const depth=Math.min(1,Math.hypot(vx,vy)*3.5)
     const curl=.16*Math.sin(4*a.y+3*b.x)+.05
     const end=settle[Math.floor(b.y*rows)*cols+Math.floor(b.x*cols)]
     return {a,b,end,change:.25+.5*rnd(),delay:.105*(.42*a.x+.38*a.y+.2*rnd()),
       ax:height*(curl*vy+.044*depth*(rnd()-.5)),
       ay:height*(-curl*vx+depth*(.052*rnd()-.06)),
       x:a.x,y:a.y,cell:a}
   })
   // Reversing direction starts at the current positions, not at the
   // unpainted destination beneath the animation.
   current=()=>({...source,cells:flights.map(f=>({...f.cell,x:f.x,y:f.y})).sort((a,b)=>a.y-b.y)})
   document.documentElement.dataset.flight='moving'
   let elapsed=0,last=performance.now(),opened=0
   function draw(now:number){
     // Absorb an occasional long frame rather than jumping across the screen.
     elapsed+=Math.min(32,Math.max(0,now-last));last=now
     const t=elapsed/duration
     if(t>=1||quiet()||width!==innerWidth||height!==innerHeight){finish();return}
     if(t<.75){
       ctx.fillStyle=night;ctx.fillRect(0,0,width,height)
     }else{
       if(document.documentElement.dataset.flight==='moving')document.documentElement.dataset.flight='landing'
       while(opened<=Math.floor(100*t)){
         for(const index of groups[opened++])back.clearRect(index%cols,Math.floor(index/cols),1,1)
       }
       ctx.clearRect(0,0,width,height)
       ctx.imageSmoothingEnabled=false
       ctx.drawImage(mask,0,0,width,height)
       ctx.imageSmoothingEnabled=true
     }
     for(const f of flights){
       const {a,b,delay,end}=f
       if(t>=end)continue
       const q=ramp(delay,end-.025,t),bend=4*q*(1-q)
       const x=mix(a.x,b.x,q)*width+bend*f.ax
       const y=mix(a.y,b.y,q)*height+bend*f.ay
       const cell=q<f.change?a:b
       f.x=x/width;f.y=y/height;f.cell=cell
       pen.stamp(ctx,x,y,cell.ch,cell.tint,scale*(1-.09*bend))
     }
     frame=requestAnimationFrame(draw)
   }
   draw(last)
 })})
}

// Snapshot in React's pre-mutation phase, before the previous page disappears.
// No navigation, permission prompt or shutter timer waits for the visual layer.
export class Reflow extends Component<Scene,{},Grid|null>{
 render(){return null}
 getSnapshotBeforeUpdate(prev:Scene){
   if(prev.scene===this.props.scene||quiet())return null
   try{return current?.()??layout()}catch{return null}
 }
 componentDidUpdate(prev:Scene,_state:{},before?:Grid|null){
   if(!before)return
   animate(before,this.props.duration??(innerWidth<760?520:890))
 }
}


// Project a tiny local sample of each exposure straight into its thumbnail.
// This canvas is a visual effect only and never participates in the saved JPEG.
export function flyPhoto(image:HTMLImageElement){
 if(quiet()||!image.closest('.pb-current'))return
 const view=image.closest('.pb-capture,.capturePanel')?.querySelector('.pb-view')
 const a=view?.getBoundingClientRect(),b=image.getBoundingClientRect()
 if(!a?.width||!b.width)return
 const grid=document.createElement('canvas')
 grid.width=88;grid.height=46
 const sample=grid.getContext('2d')!
 sample.drawImage(image,0,0,88,46)
 const points=readGrid(sample,44,23)
 const layer=document.createElement('canvas')
 layer.width=innerWidth;layer.height=innerHeight
 layer.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:50'
 layer.setAttribute('aria-hidden','true')
 const c=layer.getContext('2d')!,pen=atlas??=new Ink(2)
 const start=performance.now()
 document.body.append(layer)
 function draw(t:number){
   if(!image.isConnected||quiet()||t-start>=540){layer.remove();return}
   c.clearRect(0,0,layer.width,layer.height)
   for(const p of points){
     const q=ramp(.18*p.y,.82+.18*p.y,(t-start)/540)
     const arc=4*q*(1-q)
     const x=mix(a!.x+a!.width*p.x,b.x+b.width*p.x,q)+arc*(p.y-.5)*a!.width*.28
     const y=mix(a!.y+a!.height*p.y,b.y+b.height*p.y,q)-arc*p.x*a!.height*.18
     pen.stamp(c,x,y,p.ch,arc>.73&&p.ch%4===0?22:p.tint,mix(a!.width/430,.32,q))
   }
   requestAnimationFrame(draw)
 }
 requestAnimationFrame(draw)
}
