import {memo,useLayoutEffect,useRef} from 'react'
import {routes} from './data'
import {random} from '../tree/ink'

// Small character sprites are drawn once, then moved as a single train.
function carriage(i:number){
 const sheet=document.createElement('canvas')
 sheet.width=640;sheet.height=145
 const c=sheet.getContext('2d')!,hue=routes[i].color
 c.font='bold 15px "IBM Plex Mono", monospace'
 const stroke=(x:number,y:number,text:string,color:string)=>{
   c.fillStyle=color
   for(let k=0;k<text.length;k++)c.fillText(text[k],x+10*k,y)
 }
 const silver=i===2?'#9dbcd1':'#e0e8e9',gold='#ffdb87'
 for(let n=0;n<2;n++){
   const x=8+n*300
   const nose=n===1
   stroke(x,31,' __________________________'+(nose?'__':'_'),silver)
   stroke(x,44,'/'+(i===2?'~':'=').repeat(26)+(nose?'  \\':'|'),hue)
   stroke(x,58,'|                          '+(nose?'   \\':'|'),silver)
   stroke(x,72,'|                          '+(nose?'    )':'|'),silver)
   stroke(x,86,'|'+(i===1?'+':'=').repeat(26)+(nose?'===/':'|'),hue)
   stroke(x,99,'|__________________________'+(nose?'__/':'|'),silver)
   for(const j of (i===2?[2,6,10,17,21]:[2,9,13,17,24])){
     stroke(x+10*j,59,'[=]',gold)
     stroke(x+10*j,72,'[_]',i===1?'#ffc09c':'#c0dce9')
   }
   for(const j of (i===2?[13]:[5,20])){
     stroke(x+10*j,59,'|:|',hue);stroke(x+10*j,72,'|:|',hue);stroke(x+10*j,86,'|:|',hue)
   }
   for(const j of [2,19])stroke(x+10*j,113,'(O=o)',silver)
   if(nose){
     stroke(x+263,58,'###',i===2?gold:hue);stroke(x+265,72,' * *',gold)
   }else stroke(x+276,88,'><',hue)
 }
 if(i!==1){stroke(93,9,'______',silver);stroke(103,20,i?' /__':' \\__',silver)}
 return sheet
}
export const Train=memo(function Train({index:i}:{index:number}){
 const ref=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
   const scatter=repel(ref.current!)
   const c=ref.current!.getContext('2d')!,hue=routes[i].color,rng=random(823+i)
   const width=850
   const art=carriage(i)
   const points=Array.from({length:64},()=>[rng()*width,rng()*86,rng()])
   const reduced=matchMedia('(prefers-reduced-motion: reduce)')
   let frame=0,last=-100
   function draw(t:number){
     frame=requestAnimationFrame(draw)
     if(last>0&&(reduced.matches||document.hidden||document.documentElement.dataset.flight==='moving'||t-last<32))return
     last=t
     const seconds=t/1000
     c.clearRect(0,0,width,160)
     c.font='500 15px "IBM Plex Mono", monospace'
     for(const [x,y,w] of points){
       c.fillStyle=w>.92?'#ffe5a8':'#54697d'
       c.fillText(w>.92?'*':'.',(x+width-seconds*12%width)%width,(y+seconds*w*7)%90)
     }
     for(let k=0;k<6;k++){
       const x=(k*160+960+45*i-seconds*44%960)%960-40
       c.fillStyle='#385b58'
       for(let j=0;j<4;j++)c.fillText('v'.repeat(j*2+1),x-9*j,67+j*15)
     }
     c.fillStyle='#0c131c'
     const x=95+Math.sin(seconds*.58+i*2)*66
     c.fillRect(x+12,28,591,70)
     c.drawImage(art,x,2)
     c.fillStyle=hue;c.fillText('='.repeat(96),0,128)
     c.fillStyle='#627887';c.fillText('/  '.repeat(35),-seconds*116%27,143)
     c.fillStyle='#496073';c.fillText('-'.repeat(96),0,152)
     scatter(c,t)
   }
   draw(performance.now())
   return ()=>cancelAnimationFrame(frame)
 },[i])
 return <canvas ref={ref} width={850} height={160} aria-hidden="true"/>
})

// Battersea's four chimneys and the night bus above the timetable.
export const Skyline=memo(function Skyline(){
 const ref=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
   const scatter=repel(ref.current!)
   const c=ref.current!.getContext('2d')!
   const base=document.createElement('canvas');base.width=740;base.height=160
   const g=base.getContext('2d')!,rng=random(41)
   const put=(x:number,y:number,str:string,color:string)=>{
     g.fillStyle=color;g.font='bold 14px monospace';g.fillText(str,x,y)
   }
   for(let k=0;k<75;k++)put(740*rng(),rng()*118,rng()>.89?'*':'.',rng()>.8?'#ffe095':'#58748c')
   for(let k=0;k<21;k++){
     const h=Math.round(1+4*rng()),x=10+k*34
     for(let j=0;j<h;j++)put(x,115-j*12,j===h-1?'___':rng()>.63?'|:|':'|.|',rng()>.8?'#bf9e6d':'#4e647a')
   }
   g.fillStyle='#101a25';g.fillRect(270,67,204,53)
   for(const x of [270,308,412,450]){
     put(x,21,'===','#ffe095')
     for(let j=0;j<4;j++)put(x,33+j*10,'| |','#acbeca')
     put(x-5,72,'[===]','#cb8f73')
   }
   for(let i=0;i<3;i++)put(270,86+i*14,'|#|::|#|::|#|::|#|::|#|',i===1?'#ffe095':'#b27c66')
   put(0,141,'='.repeat(86),'#68899e')
   put(0,154,'   |   '.repeat(13),'#425364')
   for(const x of [49,105,540,673]){
     put(x,68,'*','#ffe095')
     for(let j=0;j<4;j++)put(x-8*j,80+11*j,'v'.repeat(1+j*2),'#72b589')
   }
   const reduced=matchMedia('(prefers-reduced-motion: reduce)')
   let frame=0,last=-100
   function draw(t:number){
     frame=requestAnimationFrame(draw)
     if(last>=0&&(reduced.matches||t-last<32||document.hidden||document.documentElement.dataset.flight==='moving'))return
     last=t
     c.clearRect(0,0,740,160);c.drawImage(base,0,0)
     const x=reduced.matches?120:100+Math.sin(t/6100)*220+240
     c.fillStyle='#101822';c.fillRect(x,61,117,62)
     c.font='bold 15px monospace'
     ;[' ___________','|[][][] 170|','|===========|','|[][][] |[]|*','+-----------+',' (o)     (o)'].forEach((l,i)=>{
       c.fillStyle=i===5?'#c4d5e4':i===1?'#ffdf95':'#ff797b'
       c.fillText(l,x,63+13*i)
     })
     scatter(c,t)
   }
   draw(performance.now())
   return ()=>cancelAnimationFrame(frame)
 },[])
 return <canvas className="skyline" width="740" height="160" aria-hidden="true" ref={ref}/>
})

// Displace cells of the current moving artwork so the train keeps rolling underneath.
function repel(canvas:HTMLCanvasElement){
 const buffer=document.createElement('canvas')
 buffer.width=canvas.width;buffer.height=canvas.height
 const copy=buffer.getContext('2d')!
 let x=0,y=0,start=-Infinity
 canvas.onpointermove=e=>{
   if(e.pointerType==='touch')return
   const r=canvas.getBoundingClientRect()
   const scale=Math.min(r.width/canvas.width,r.height/canvas.height)
   x=canvas.width/2+(e.clientX-r.left-r.width/2)/scale
   y=canvas.height/2+(e.clientY-r.top-r.height/2)/scale
   start=performance.now()
 }
 return (ctx:CanvasRenderingContext2D,t:number)=>{
   const strength=Math.min(1,1-(t-start-100)/510)
   if(strength<=0)return
   copy.clearRect(0,0,canvas.width,canvas.height)
   copy.drawImage(canvas,0,0)
   const cells:number[][]=[]
   for(let i=0;i<canvas.width;i+=10)for(let j=0;j<canvas.height;j+=13){
     const dx=i+5-x,dy=j+6-y,d=Math.hypot(dx,dy)
     if(d>=112)continue
     ctx.clearRect(i,j,10,13)
     const k=52*strength*(1-d/112)**2/Math.max(1,d)
     cells.push([i,j,i+dx*k,j+dy*k])
   }
   for(const [i,j,u,v] of cells)ctx.drawImage(buffer,i,j,10,13,u,v,10,13)
 }
}
