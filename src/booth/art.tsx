import {memo,useLayoutEffect,useRef} from 'react'
import {Ink,letters,random,mix,ramp} from '../tree/ink'
import {setLine,sprigs,starline,type Target} from '../tree/greeting'

// Same glyph atlas, evergreen sprigs and stitched type as the tree's greeting.
const headline:Target[]=[]
const rng=random(2512)
setLine(headline,'PHOTO',1,85,rng)
setLine(headline,'BOOTH',2,270,rng)

const body=[
 '         #######         ',
 '   ##   @@#####@@        ',
 '  @@@@@@@       @@@@@@@  ',
 ' @@#######@@@@@#######@@ ',
 ' @#  ** @@     @@  ooo#@ ',
 ' @######@  ***  @######@ ',
 ' @+    @  *@    @+    +@ ',
 ' @+    @    *   @+    +@ ',
 ' @+     @      @ +    +@ ',
 ' @+      @@  @@  +    +@ ',
 ' @@#######@@@@########@@ ',
 '  #####################  '
]
const camera:Target[]=sprigs.map(v=>({...v,x:v.x*.83,y:82+(v.y-182)*.91}))
body.forEach((line,row)=>Array.from(line).forEach((mark,col)=>{
 if(mark===' ')return
 const lens=col>=7&&col<=16&&row>3&&row<10
 const tint=mark==='o'?31:mark==='*'?25:mark==='+'?20:mark==='#'?21:lens?37:23
 camera.push({x:(col-12)*11,y:84+(row-5.5)*12.8,ch:letters.indexOf(mark),
   tint,scale:1.32,flare:mark==='*'?.48:mark==='o'?.28:.04,hue:mark==='o'?1:0})
}))
const divider=starline.map(v=>({...v,y:v.y-724+55}))

// Rasterise off the animation path. A single atlas serves the sign and each
// countdown frame even when switching from the TV to the phone viewfinder.
let ink:Ink|undefined
function displayInk(){return ink??=new Ink(2.5)}
const signs=new Map<Target[],HTMLCanvasElement>()
function drawSign(canvas:HTMLCanvasElement,cells:Target[],width:number,height:number){
     const c=canvas.getContext('2d')!
     const pen=displayInk()
     c.setTransform(2.5,0,0,2.5,canvas.width/2,0)
     c.clearRect(-width/2,0,width,height)
     for(const v of cells){
       if(v.flare)pen.light(c,v.x,v.y,(v.flare>.45?52:28)*v.scale,v.hue,v.flare*.84)
       c.globalAlpha=1
       pen.stamp(c,v.x,v.y,v.ch,v.tint,v.scale)
     }
}
export function warmSigns(){
 const prepare=(cells:Target[],w:number,h:number)=>{
   if(signs.has(cells))return
   const sheet=document.createElement('canvas')
   sheet.width=w*2.5;sheet.height=h*2.5
   drawSign(sheet,cells,w,h)
   signs.set(cells,sheet)
 }
 prepare(camera,720,172)
 prepare(headline,540,358)
}
type ArtProps={cells:Target[],width:number,height:number,kind:string}
const Art=memo(function Art({cells,width,height,kind}:ArtProps){
 const ref=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
   const canvas=ref.current!
   const c=canvas.getContext('2d')!
   const draw=()=>{
     const cached=signs.get(cells)
     if(cached)c.drawImage(cached,0,0)
     else drawSign(canvas,cells,width,height)
   }
   draw()
   if(!document.fonts.check('500 14px "IBM Plex Mono"')){
     const old=ink
     void document.fonts.load('500 14px "IBM Plex Mono"').then(()=>{
       if(ink===old)ink=undefined
       if(ref.current)draw()
     }).catch(()=>{})
   }
 },[cells,width,height])
 return <canvas aria-hidden="true" className={kind} width={width*2.5} height={height*2.5} ref={ref}/>
})
export const CameraMark=()=> <Art cells={camera} width={720} height={172} kind="pb-camera-mark"/>
export const Headline=()=> <Art cells={headline} width={540} height={358} kind="pb-headline"/>
export const Flourish=()=> <Art cells={divider} width={360} height={110} kind="pb-flourish"/>

const digits=new Map<number,Target[]>()
function numeral(n:number){
 if(!digits.has(n)){
   const cells:Target[]=[]
   setLine(cells,String(n),0,94,random(n))
   digits.set(n,cells)
 }
 return digits.get(n)!
}

// Keep the actual lens live as the characters move between digit shapes.
// At exposure, send the last numeral towards that shot's position on the strip.
export function Countdown({seconds,index}:{seconds:number;index:number}){
 const ref=useRef<HTMLCanvasElement>(null)
 const previous=useRef(0)
 useLayoutEffect(()=>{
   const canvas=ref.current!,c=canvas.getContext('2d')!
   const last=previous.current
   previous.current=seconds
   if(!last&&!seconds)return
   const pen=displayInk()
   const from=numeral(last||seconds),to=numeral(seconds||last)
   const n=Math.max(from.length,to.length)
   const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
   const rng=random(seconds+125)
   const stars=Array.from({length:n},(_,i)=>{
     const a=from[Math.floor(i*from.length/n)],b=to[Math.floor(i*to.length/n)]
     const angle=rng()*Math.PI*2
     return {a,b,x:Math.cos(angle),y:Math.sin(angle),delay:rng()*.24}
   })
   const start=performance.now()
   let frame=0
   function draw(now:number){
     const t=reduce?1:Math.min(1,(now-start)/(seconds?290:455))
     c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height)
     if(t===1&&!seconds)return
     c.setTransform(2,0,0,2,0,0)
     for(const {a,b,x,y,delay} of stars){
       const u=ramp(delay,1,t),swirl=4*u*(1-u)
       const px=mix(last?a.x:x*385,seconds?b.x:(index-1.5)*115,u)+x*swirl*72
       const py=mix(last?a.y-94:y*300,seconds?b.y-94:324,u)+y*swirl*(seconds?70:136)
       const mark=u<.45?a:b
       pen.stamp(c,400+px,265+py,swirl>.64?6:mark.ch,swirl>.54?24:mark.tint,mark.scale)
     }
     if(t<1)frame=requestAnimationFrame(draw)
   }
   draw(start)
   return ()=>cancelAnimationFrame(frame)
 },[seconds,index])
 return <div className={'pb-number'+(seconds?'':' pb-exposed')} aria-live="assertive">
   <span className="pb-readable">{seconds||'Captured'}</span>
   <canvas aria-hidden="true" width={1600} height={1060} ref={ref} className="pb-digits"/>
 </div>
}
