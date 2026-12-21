import {Reflow} from './Reflow'
import {eventTitle} from './event'
import {splitCode} from './entry'
import { useEffect, useRef, useState } from 'react'
import {Camera,ImageUp,ArrowLeft,ArrowRight,RefreshCw} from 'lucide-react'
import { submitGuest } from './cloud'

export function Bow(){
 return <svg aria-hidden viewBox="0 0 158 72" className="bow">
  <g stroke="#86292e" strokeWidth="1.5" strokeLinejoin="round" fill="#b13738">
    <path d="M74 30Q61 60 29 50L33 62 24 68Q60 74 80 33L86 33Q99 68 132 69L125 60 136 54Q104 59 87 27Z"/>
    <path d="M76 26Q31 -13 22 13Q11 46 34 42Q54 38 77 32M82 25Q123 -11 134 9Q153 44 126 42L83 33Z"/>
    <path d="M22 33Q27 19 76 31Q31 55 22 33M136 35Q126 18 82 31Q125 51 136 35" fill="#79252a"/>
    <rect x="71" y="20" width="17" height="17" rx="5"/>
  </g><path stroke="#e49b80" strokeWidth="1.5" fill="none" d="M25 20Q31 -6 71 26M88 26Q125 -5 133 15M76 33L76 24 84 24M34 54Q57 59 71 39M90 38Q107 61 124 58"/>
 </svg>
}
export function Ornament({src='',small=false}:{src?:string;small?:boolean}){
 return <div className={'ornament '+(small?'mini':'')}><Bow/><div className="ornCap"/><div className="sphere">
  {src?<img src={src} alt="Your bauble"/>:<svg viewBox="0 0 140 140" aria-hidden><g fill="#f4d89c" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="11">{['✦','x','vVv','v+xVx','V*v&V+v','x&v*xx+vV','*VxV&x+vv*V','Vv+xvVx*vVx&v','+Vx*vV&xVv*xX+V','HH'].map((x,i)=><text key={i} x="70" y={25+i*10}>{x}</text>)}</g></svg>}</div></div>
}
function clean(s:string){return s.replace(/[<>\u0000-\u001f]/g,' ').trim()}
export function GuestPage({invite}:{invite:string}){
 const [phase,go]=useState(0), [name,setName]=useState(''),[message,setMessage]=useState('')
 const [err,error]=useState(''),[busy,wait]=useState(false)
 const [portrait,pic]=useState(''), [camera,show]=useState(false)
 const feed=useRef<HTMLVideoElement>(null),file=useRef<HTMLInputElement>(null),crop=useRef<HTMLCanvasElement>(null)
 const source=useRef<HTMLCanvasElement|null>(null),move=useRef({x:0,y:0,z:1}),start=useRef<number[]|null>(null)
 const [z,zoom]=useState(1)
 function stop(){
   const v=feed.current;if(v){(v.srcObject as MediaStream)?.getTracks().forEach(t=>t.stop());v.srcObject=null}
   show(false)
 }
 useEffect(()=>{window.addEventListener('pagehide',stop)
    return()=>{window.removeEventListener('pagehide',stop);stop()}},[])
 async function snap(){
   error('')
   if(camera){
     const v=feed.current!
     if(v.videoWidth>0){prepare(v,v.videoWidth,v.videoHeight,true);stop()}
     return
   }
   wait(true)
   try{
     const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1280}},audio:false})
     if(!feed.current){s.getTracks().forEach(t=>t.stop());return}
     feed.current.srcObject=s;show(true);await feed.current.play()
   }catch{stop();error('Camera unavailable. Choose a photo from your library or allow camera access and try again.')}
   finally{wait(false)}
 }
 function prepare(img:CanvasImageSource,w:number,h:number,mirror=false){
   const c=document.createElement('canvas'),k=Math.min(1,1800/Math.max(w,h))
   c.width=w*k;c.height=h*k;const p=c.getContext('2d')!
   if(mirror)p.setTransform(-1,0,0,1,c.width,0)
   p.drawImage(img,0,0,c.width,c.height);source.current=c
   move.current={x:0,y:0,z:1};zoom(1);go(2);error('')
 }
 async function upload(f?:File){
   if(!f)return
   stop()
   if(f.size>25000000||!/^image\/(jpeg|png|webp|heic|heif|avif)$/.test(f.type)){error('Choose a photo under 25 MB in a standard image format.');return}
   const i=new Image();i.src=URL.createObjectURL(f)
   try{await i.decode();prepare(i,i.naturalWidth,i.naturalHeight)}catch{error('Try a JPEG or PNG instead.')}finally{URL.revokeObjectURL(i.src)}
 }
 function draw(){
   const c=crop.current,i=source.current;if(!c||!i)return
   const m=move.current,k=400*m.z/Math.min(i.width,i.height)
   const w=i.width*k,h=i.height*k
   m.x=Math.min((w-400)/2,Math.max((400-w)/2,m.x));m.y=Math.min((h-400)/2,Math.max((400-h)/2,m.y))
   c.getContext('2d')!.drawImage(i,(400-w)/2+m.x,(400-h)/2+m.y,w,h)
 }
 useEffect(()=>{if(phase===2)draw()},[phase])
 async function send(){
   wait(true);error('')
   try{await submitGuest(invite,clean(name),clean(message),portrait);go(4)}
   catch(e){error((e as Error).message.startsWith('Scan')?(e as Error).message:'Couldn’t hang it yet. Check the invite and connection, or wait 30 seconds before replacing your bauble.')}
   finally{wait(false)}
 }
 if(!splitCode(invite))return <main className="station"><section className="card guest"><Ornament/><h1>Join the tree</h1><p>Scan the “Join the tree” QR on the TV to open your invitation.</p></section></main>
 return <main className="station"><article className="card guest">
 <Reflow scene={phase+String(camera)} duration={450}/>
 <div className="stationery"><span>{eventTitle}</span><i>✳</i><span>{phase===4?'Delivered':'0'+(phase+1)+' / 04'}</span></div>
 {phase===0&&<form onSubmit={e=>{e.preventDefault();if(clean(name))go(1)}}>
 <Ornament/><h1>Join the tree</h1><p className="script">A little wish for the evening</p>
 <label>Your name<input placeholder="Name or nickname" value={name} maxLength={32} required onChange={e=>setName(e.target.value)}/></label>
 <label>Christmas wish <small>{message.length}/120</small><textarea rows={2} maxLength={120} placeholder="Write a message…" value={message} onChange={e=>setMessage(e.target.value)}/></label>
 <button className="solid" disabled={!clean(name)}>Next, your selfie <ArrowRight/></button>
 </form>}
 {phase===1&&<><h1>Smile, {clean(name)}!</h1>
 <div className="eye">{!camera&&<Ornament/>}<video ref={feed} playsInline autoPlay muted hidden={!camera}/></div>
 <button className="solid" onClick={snap} disabled={busy}><Camera/>{camera?'Take selfie':'Open camera'}</button>
 <button className="outline" onClick={()=>file.current?.click()} disabled={busy}><ImageUp/>Choose a photo</button>
 <input type="file" ref={file} accept="image/*" hidden onChange={e=>{upload(e.target.files?.[0]);e.target.value=''}}/>
 </>}
 {phase===2&&<><h1>Just right?</h1><p>Drag your photo to centre it.</p>
 <canvas className="crop" width={400} height={400} ref={crop} onPointerDown={e=>{start.current=[e.clientX,e.clientY,move.current.x,move.current.y];e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{if(!start.current)return;const [x,y,dx,dy]=start.current,k=400/e.currentTarget.clientWidth;move.current.x=dx+(e.clientX-x)*k;move.current.y=dy+(e.clientY-y)*k;draw()}} onLostPointerCapture={()=>start.current=null}/>
 <label>Zoom<input type="range" min={1} max={3} step={.01} value={z} onChange={e=>{zoom(+e.target.value);move.current.z=+e.target.value;draw()}}/></label>
 <button className="solid" onClick={()=>{let q=.87,s='';do{s=crop.current!.toDataURL('image/jpeg',q);q-=.1}while(s.length>150000&&q>.1);pic(s);go(3)}}>Use this photo <ArrowRight/></button>
 <button className="outline" onClick={()=>go(1)}><RefreshCw/>Retake</button></>}
 {phase>=3&&<><Ornament src={portrait}/><h1>{phase===3?'Ready to hang?':'You’re on the tree!'}</h1><p className="script">{clean(message)}<br/>— {clean(name)}</p>
 {phase===3?<><p className="consent">Your cropped selfie, name and wish will be stored for the host and shown on the party display.</p><button className="solid" disabled={busy} onClick={send}>{busy?'Hanging…':'Hang me on the tree'}</button></>:<p>Look out for your bauble when the tree lights up.</p>}</>}
 {err&&<p className="mistake" role="alert">{err}</p>}
 {[1,3].includes(phase)&&<button disabled={busy} className="bare" onClick={()=>{error('');stop();go(phase-1)}}><ArrowLeft/>Back</button>}
 </article></main>
}

