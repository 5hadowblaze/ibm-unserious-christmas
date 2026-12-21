import {useEffect,useRef,useState} from 'react'
import {SiSpotify} from '@icons-pack/react-simple-icons'
import {SkipBack,SkipForward,Play,Pause} from 'lucide-react'
import {now,useCloud,write,type Settings} from './cloud'
import {registered,client,redirect,connectSpotify,requestTrack,empty,type Action,type Song} from './spotify'
import './record.css'

let cachedDisc:HTMLCanvasElement|undefined
function disc(){
   if(cachedDisc)return cachedDisc
   const art=document.createElement('canvas');art.width=art.height=1000
   const a=art.getContext('2d')!
   a.font='600 15px "IBM Plex Mono",monospace';a.textAlign='center';a.textBaseline='middle'
   for(let y=-36;y<=36;y++)for(let x=-55;x<=55;x++){
     const u=8.5*x,v=y*13,r=Math.hypot(u,v),angle=Math.atan2(v,u)
     if(r>463)continue
     const shine=Math.pow(Math.abs(Math.cos(angle+.88)),18)
     const band=Math.cos(r*.26)
     const score=Math.min(5,Math.max(0,Math.round(1.45+band+shine*2.7)))
     let ch='.:+x%#'[score],ink=['#254053','#355468','#497186','#779eb2','#bad8df','#fff3cf'][score]
     if(r>451||Math.abs(r-160)<5||Math.abs(r-422)<4){ch='+';ink='#ffe095'}
     else if(r<155){
       ch=(x+y)%2?'X':'v';ink=(x+y)%2?'#ff6c68':'#bf373c'
       if(r<114&&Math.abs(Math.sin(angle*4))<12/(r||1)*3){ink='#fff3ce';ch='*'}
       if(r<23){ink='#0a1018';ch='#'}
     }else if(r%84<6){ink='#8bd98d';ch='-'}
     a.fillStyle=ink;a.fillText(ch,500+u,500+v)
   }
   return cachedDisc=art
}
export function warmDisc(){
 if(!cachedDisc)disc()
}
function Vinyl({mini=false}){
 const ref=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
   const c=ref.current!.getContext('2d')!
   const art=disc()
   let frame=0,last=-100
   const still=matchMedia('(prefers-reduced-motion: reduce)').matches
   function paint(t:number){
     if(!still)frame=requestAnimationFrame(paint)
     if(t-last<15||document.documentElement.dataset.flight==="moving")return
     last=t
     c.clearRect(0,0,1000,1000);c.save();c.translate(500,500);c.rotate(still?0:t/14600);c.drawImage(art,-500,-500);c.restore()
     if(mini)return
     c.font='bold 19px monospace';c.textAlign='center'
     for(const shadow of [true,false])for(let i=0;i<44;i++){
       const x=928-i*2-Math.max(0,i-29)*9,y=138+i*12
       if(shadow){c.fillStyle='#060b11';c.fillRect(x-23,y-18,50,41);continue}
       c.fillStyle='#ffe095';c.fillText(i<5?'@@@':i>38?'###':'||',x,y+5)
     }
   }
   paint(performance.now())
   return ()=>cancelAnimationFrame(frame)
 },[mini])
 return <canvas aria-hidden="true" width="1000" height="1000" ref={ref}/>
}
function clock(ms:number){
 const sec=Math.floor(ms/1000)
 return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
}
function Progress({s}:{s:Song}){
 const [time,tick]=useState(now)
 useEffect(()=>{if(s.playing){const t=setInterval(()=>tick(now()),500);return()=>clearInterval(t)}},[s.playing])
 const end=s.length||1,ms=Math.min(end,(s.ms||0)+(s.playing?Math.max(0,time-s.at):0))
 const n=Math.floor(28*ms/end)
 return <div className="groove"><time>{clock(ms)}</time><span>{'='.repeat(n)}<b>*</b>{'-'.repeat(28-n)}</span><time>{clock(end)}</time></div>
}
function Connect({message}:{message:string}){
 const [id,set]=useState(client)
 const [setup,change]=useState(!client)
 return <form onSubmit={e=>{e.preventDefault();void connectSpotify(id.trim())}}>
 {setup&&<><p>Register a personal Web API app in the <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">Spotify dashboard</a> with this redirect URI</p>
 <code>{redirect}</code><input aria-label="Spotify Client ID" placeholder="Client ID · never paste a secret" required pattern="[a-fA-F0-9]{32}" value={id} onChange={e=>set(e.target.value)}/></>}
 {message!==empty.message&&<p>{message}</p>}
 <button className="linkRecord">Connect Spotify</button>
 {!setup&&!registered&&<button className="unplug" type="button" onClick={()=>change(true)}>Change Client ID</button>}
 </form>
}
type Props={song:Song,send:(a:Action)=>void,disconnect?:()=>void,expand?:()=>void,remote?:boolean}
export function RecordPlayer({song:s,send,disconnect,expand,remote}:Props){
 const mini=!!expand
 const href=s.link?.startsWith('https://open.spotify.com/')?s.link:'https://open.spotify.com/'
 return <div className={'record '+(mini?'little':remote?'hand':'deck')}>
 {!remote&&<button type="button" className="vinyl" disabled={!mini} aria-label="Open full player" onClick={expand}><Vinyl mini={mini}/></button>}
 <div className="recordInfo">
 <a className="provider" href={href} rel="noreferrer" target="_blank"><SiSpotify color="#1ed760" size={24}/>Spotify <i>/</i> {s.playing?'NOW PLAYING':s.title?'PAUSED':'RECORD PLAYER'}</a>
 {s.title?<><a className="recordTrack" href={href} rel="noreferrer" target="_blank">
 {!mini&&s.art?.startsWith('https://i.scdn.co/')&&<img alt="" src={s.art} referrerPolicy="no-referrer"/>}
 <div><strong title={s.title}>{s.title}</strong><span title={s.artist}>{s.artist}</span></div></a>
 <Progress s={s}/></>:s.connected||remote?<p>{s.message}</p>:<Connect message={s.message}/>}
 {s.connected&&<div className="needles">{(['previous',s.playing?'pause':'play','next'] as Action[]).map((act,i)=>{
   const Icon=[SkipBack,s.playing?Pause:Play,SkipForward][i]
   return <button key={act} aria-label={'Spotify '+act} onClick={()=>send(act)}><Icon fill="currentColor"/></button>
 })}</div>}
 {s.connected&&disconnect&&!mini&&<button className="unplug" onClick={disconnect}>Disconnect Spotify</button>}
 </div></div>
}
export function MusicRemote({s,disabled}:{s:Settings,disabled:boolean}){
 const song=useCloud('playing',empty)
 return <section>
 <div className="selector">{['Player','Tree','Booth','Trains'].map(v=><button key={v} disabled={disabled} aria-pressed={s.scene===v.toLowerCase()} onClick={()=>write('settings/scene',v.toLowerCase())}>{v}</button>)}</div>
 <button className="bare" disabled={disabled} onClick={()=>write('settings/showTrains',s.showTrains===false)}>{s.showTrains===false?'Show':'Hide'} next trains</button>
 <RecordPlayer song={song} remote send={a=>{if(!disabled)void requestTrack(a).catch(()=>alert('Check your phone connection.'))}}/>
 <button className="bare" disabled={disabled} onClick={()=>write('settings/showRecord',s.showRecord===false)}>{s.showRecord===false?'Show':'Hide'} corner player</button>
 </section>
}
