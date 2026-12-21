import {Transit} from './transit'
import {TrainFront} from 'lucide-react'
import {useSpotify} from './spotify'
import {warmPaper} from './strip/Strip'
import {warmSigns} from './booth/art'
import {RecordPlayer,warmDisc} from './Record'
import {Disc3} from 'lucide-react'
import {Reflow} from './Reflow'
import { useEffect,useState,useRef } from 'react'
import {Camera,ChevronLeft,ChevronRight,Maximize,SquareTerminal,QrCode,Smartphone,Volume2,VolumeX,X} from 'lucide-react'
import QRCode from 'qrcode'
import {usePhoneStatus} from './booth/phone'
import {Booth,PhoneBooth,type Command,type Status} from './booth'
import { Editor } from './strip'
import Tree from './tree'
import {now,codeLink,watch,write,unpair,usePairing,useCloud,useGuests,type Settings} from './cloud'
import {getShareUrl,useFilm} from './media'
import {mix,sound,unlock} from './sound'
export function Code({link,label,side='right',dark=false}:{link:string,label:string,side?:string,dark?:boolean}){
 const [image,img]=useState('')
 useEffect(()=>{let keep=true;QRCode.toDataURL(link,{margin:4,width:660,errorCorrectionLevel:'M',color:{dark:'#101418',light:'#fffdf8'}}).then(x=>{if(keep)img(x)});return()=>{keep=false}},[link])
 if(label==='Control the booth')return <div className={'qr '+side+(dark?' dark':'')}>{image&&<img src={image} alt={label+' QR'}/>}<span>{label}</span></div>
 return <a className={'qr '+side+(dark?' dark':'')} href={link} target={link.startsWith(location.origin+'/')?'_self':'_blank'} rel="noreferrer">
 {image&&<img src={image} alt={label+' QR'}/>}<span>{label}</span></a>
}
async function fullscreen(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}
}
function useScreen(){
 const [idle,setIdle]=useState(false)
 useEffect(()=>{
   let t=0,wake:WakeLockSentinel|undefined,gone=false
   async function lock(){if(!document.hidden&&!wake?.released&&wake)return
     if(document.hidden)return
     try{wake=await navigator.wakeLock?.request('screen');if(gone)wake?.release()}catch{}}
   function move(){setIdle(false);window.clearTimeout(t);t=window.setTimeout(()=>setIdle(true),3200)}
   function activate(){unlock();move()}
   move();void lock()
   window.addEventListener('pointermove',move);window.addEventListener('pointerdown',activate);window.addEventListener('keydown',activate);document.addEventListener('visibilitychange',lock)
   return ()=>{gone=true;wake?.release();window.clearTimeout(t);window.removeEventListener('pointermove',move);window.removeEventListener('pointerdown',activate);window.removeEventListener('keydown',activate);document.removeEventListener('visibilitychange',lock)}
 },[])
 return idle
}
type Share={token:string,expires:number,sid:string}
export function Display({s}:{s:Settings}){
 const film=useFilm(s),guests=useGuests(s.invite)
 const share=useCloud<Share|null>('displayShare',null)
 const stage=s.scene==='booth',player=s.scene==='player',trains=s.scene==='trains',tree=s.scene==='tree'
 const adjacent=(left:boolean)=>tree?(left?'player':'booth'):player?(left?'trains':'tree'):stage?(left?'tree':'trains'):(left?'booth':'player')
 const labels={tree:'Return to tree',player:'Open Spotify player',booth:'Open photo booth',trains:'Open departures'}
 const toggleTrains=()=>write('settings/showTrains',s.showTrains===false)
 const toggleRecord=()=>write('settings/showRecord',s.showRecord===false)
 const codesVisible=s.showCodes!==false
 const editorVisible=s.showEditor!==false
 const editorLabel=editorVisible?'Hide code box':'Show code box'
 function toggleEditor(){void write('settings/showEditor',!editorVisible)}
 const qrLabel=codesVisible?'Hide tree QR codes':'Show tree QR codes'
 function toggleCodes(){
   void write('settings/showCodes',!codesVisible)
 }
 const idle=useScreen()
 useEffect(()=>{
   let mounted=true
   void document.fonts.ready.then(()=>{
     const idle=(fn:()=>void)=>window.requestIdleCallback?window.requestIdleCallback(fn,{timeout:1400}):window.setTimeout(fn,140)
     idle(()=>{if(mounted){warmDisc();idle(()=>{if(mounted)warmSigns()})}})
   })
   return ()=>{mounted=false}
 },[])
 const [forced,show]=useState(false)
 useEffect(()=>{
   if(!tree||film.photos.some(Boolean))return
   const warm=()=>{void warmPaper(film.design).catch(()=>{})}
   const id=window.requestIdleCallback?window.requestIdleCallback(warm,{timeout:1800}):window.setTimeout(warm,420)
   return ()=>{if(window.cancelIdleCallback)window.cancelIdleCallback(id);else clearTimeout(id)}
 },[tree,film.design,film.photos])
 const {linked,link}=usePairing(stage||forced)
 const spotify=useSpotify(linked)
 const active=stage
 const previousStage=useRef(stage)
 useEffect(()=>{if(previousStage.current!==stage)sound('morph');previousStage.current=stage},[stage])
 const [time,tick]=useState(now),[editing,edit]=useState(false),[command,issue]=useState<(Command&{uid:string})|null>(null)
 const [laptop,setStatus]=useState<Status|null>(null)
 const last=useRef<string[]>([])
 useEffect(()=>{const t=setInterval(()=>tick(now()),10000);return()=>clearInterval(t)},[])
 useEffect(()=>{mix(!spotify.song.connected&&!!s?.music,s?.effects??true);return()=>mix(false,false)},[s?.music,s?.effects,spotify.song.connected])
 const phone=usePhoneStatus(stage&&linked)
 const status=phone?.status??laptop
 useEffect(()=>{if(phone){issue(null);edit(false)}},[phone?.id])
 useEffect(()=>{if(linked)show(false)},[linked])
 function pairPhone(){
   if(linked){
     if(!confirm('Disconnect the paired phone and show a new QR?'))return
     void unpair().then(()=>{void write('displayShare',null);show(true)}).catch(()=>alert('Check your connection and try again.'))
   }else{
     void write('displayShare',null)
     show(v=>!v)
   }
 }
 useEffect(()=>{if(!stage){edit(false);show(false);issue(null)}},[stage])
 useEffect(()=>{
   const ids=guests.map(g=>g.id)
   if(guests.some(g=>!last.current.includes(g.id)&&now()-g.at<7000))sound('join')
   last.current=ids
 },[guests])
 useEffect(()=>{
   if(!laptop&&!phone)return
   void write('status',{...laptop,active:stage})
 },[laptop,stage,!!phone])
 useEffect(()=>{
   const start=now()
   return watch('command',cmd=>{
     if(!cmd||cmd.at<start||!cmd.sent||Math.abs(now()-cmd.sent)>6000||Math.abs(now()-cmd.at)>5500)return
     if(cmd.type==='record')return
     if(cmd.type==='tap')sound('tap')
     else{edit(false);issue(cmd)}
   })
 },[])
 function swap(left=false){
   if(editing||status?.stage==='shooting'||status?.stage==='printing')return
   void write('settings/scene',adjacent(left))
 }
 useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('.siteLayer'))return
      if(e.key==='Escape'){edit(false);show(false)}
      if(editing)return
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();swap(e.key==='ArrowLeft')}
      if(e.key.toLowerCase()==='f')fullscreen()
      if(e.key.toLowerCase()==='p')pairPhone()
      if(e.key.toLowerCase()==='t'&&tree&&!forced)toggleTrains()
      if(e.key.toLowerCase()==='m'&&tree&&!forced)toggleRecord()
      if(e.key.toLowerCase()==='c'&&tree&&!forced)toggleEditor()
      if(e.key.toLowerCase()==='q'&&tree&&!forced)toggleCodes()
    }
    window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true)
 },[editing,status?.stage,stage,player,trains,s.showTrains,s.showRecord,linked,codesVisible,editorVisible,forced])
 const shared=share&&share.sid===film.sid&&film.result?.token===share.token&&share.expires>time&&status?.stage==='review'
 const pairing=shared?<div><Code link={getShareUrl(share.token)} label="Save your strip" dark/><button className="closeCode" aria-label="Hide download QR" onClick={()=>write('displayShare',null)}><X/></button></div>:link&&<Code link={link} label="Control the booth" dark/>
 const booth={toggleAscii:film.toggleAscii,sessionId:film.sid,active,design:film.design,photos:film.photos,command,onSound:sound,onPhotos:film.capture,onStatus:setStatus,onSave:()=>film.publish(false,true),onEdit:()=>edit(true),pairing}
 return <main className={'sky'+(idle?' sleepy':'')+(active?' inBooth':'')}>
 <Reflow scene={trains?'trains':player?'player':!stage?'tree':editing?'editor':phone?'phone':'laptop'}/>
 <Tree showEditor={editorVisible} guests={guests} morph={stage?1:0} active={tree} design={film.design}/>
 <div>
 <Transit full={trains} visible={tree&&s.showTrains!==false} open={()=>write('settings/scene','trains')} home={()=>write('settings/scene','tree')}/>
 {player?<RecordPlayer {...spotify}/>:tree&&s.showRecord!==false&&spotify.song.title?<RecordPlayer {...spotify} expand={()=>swap(true)}/>:null}
 {tree&&codesVisible&&s?.open&&<Code link={codeLink('join',s.invite)} label="Join the tree"/>}
 {!stage&&forced&&link&&<div className="pairTree" onClick={()=>show(false)}><Code link={link} label="Control the booth" side="middle"/><button aria-label="Close pairing QR" className="closePair"><X/></button></div>}
 </div>
 <div className="boothwrap" style={{pointerEvents:active?'auto':'none'}}>
 {phone&&active?<PhoneBooth {...booth} packet={phone}/>:<Booth {...booth}/>}
 </div>
 {!editing&&<>
 {['left','right'].map((side,i)=><button key={side} disabled={status?.stage==='shooting'||status?.stage==='printing'} className={'turn '+side} onClick={()=>swap(!i)} aria-label={labels[adjacent(!i)]} title={labels[adjacent(!i)]}>{i?<ChevronRight/>:<ChevronLeft/>}</button>)}
 {tree&&!forced&&<button className="treeTap" aria-label="Open photo booth" onClick={()=>swap()}><span><Camera/>Open photo booth</span></button>}
 {s&&<div className="tvKeys">
 {tree&&<button title="Next trains (T)" aria-label={s.showTrains===false?'Show next trains':'Hide next trains'} onClick={toggleTrains}><TrainFront/></button>}
 {tree&&<button title="Corner player (M)" aria-label={s.showRecord===false?'Show corner player':'Hide corner player'} onClick={toggleRecord}><Disc3/></button>}
 {tree&&<button className={editorVisible?'qr-toggle':'qr-toggle off'} aria-label={editorLabel} title={editorLabel+' (C)'} onClick={toggleEditor}><SquareTerminal/></button>}
 {tree&&<button className={codesVisible?'qr-toggle':'qr-toggle off'} aria-label={qrLabel} title={qrLabel+' (Q)'} onClick={toggleCodes}><QrCode/></button>}
 <button aria-label="Fullscreen" title="Fullscreen (F)" onClick={fullscreen}><Maximize/></button>
 <button aria-label="Show pairing QR" title={linked?'Change phone (P)':'Pair phone (P)'} onClick={pairPhone} className={linked?'linked':''}><Smartphone/></button>
 <button disabled={spotify.song.connected} title="Instrumental music" aria-label="Toggle music" onClick={()=>write('settings/music',!s.music)}>{s.music?<Volume2/>:<VolumeX/>}</button>
 </div>}</>}
 {editing&&<div className="editModal"><button className="bare" onClick={()=>edit(false)}><X/>Done</button><Editor key={film.sid} design={film.design} photos={film.photos} onChange={film.edit} onSound={()=>sound('tap')}/></div>}
 </main>
}

