import {useEffect,useRef,useState} from 'react'
import {device,key,now,removeOnDisconnect,useCloud,watch,write} from '../cloud'
import type {Film} from '../media'
import {sound} from '../sound'
import {complete,useController,type Command,type Status} from './controller'
import {useReceivePreview,useSendPreview} from './viewfinder'

export type PhoneStatus={
  id:string
  status:Status
  streamId:string
  flash:number
}
type Action=Command&{uid:string;streamId:string;sent:number}

const publish=(path:string,value:unknown)=>void write(path,value).catch(()=>{})
const path='phoneStatus/'+device

// Only a tap on the phone may turn on its camera. Display controls may
// operate an already running stream, never start or switch a lens.
export function usePhoneCamera(ready:boolean,visible:boolean,film:Film){
  const [selected,select]=useState('')
  const [feed,setFeed]=useState<{stream:MediaStream,id:string}|null>(null)
  const [command,issue]=useState<Action|null>(null)
  const active=ready&&visible
  const phone=useController({
    active,phone:true,command,photos:film.photos,sessionId:film.sid,
    onPhotos:film.capture,onStatus:()=>{},onSound:()=>{},
    onStream:stream=>setFeed(stream?{stream,id:key()}:null)
  })
  const streamId=feed?.id??''
  const enabled=!!selected&&active
  useSendPreview(enabled?feed?.stream??null:null,enabled?streamId:'')
  const {status,flash,send}=phone
  const close=useRef(()=>{})
  close.current=()=>{send({type:'close'});select('');issue(null)}

  useEffect(()=>{
    if(!ready){select('');issue(null);return}
    // A reload can reuse a tab ID. Clear the previous state before use.
    publish(path,null)
    const cancel=removeOnDisconnect(path)
    return ()=>{publish(path,null);cancel()}
  },[ready])
  useEffect(()=>{
    if(!ready)return
    publish(path,selected?{id:selected,status,streamId,flash}:null)
  },[selected,status,flash,streamId,enabled,ready])
  useEffect(()=>{
    if(!enabled)return
    const hide=()=>{if(document.hidden)close.current()}
    const leave=()=>close.current()
    document.addEventListener('visibilitychange',hide)
    window.addEventListener('pagehide',leave)
    return ()=>{
      document.removeEventListener('visibilitychange',hide)
      window.removeEventListener('pagehide',leave)
    }
  },[enabled])
  useEffect(()=>{
    if(!enabled||!streamId)return
    let gone=false,lock:WakeLockSentinel|undefined
    navigator.wakeLock?.request('screen').then(l=>{if(gone)void l.release();else lock=l}).catch(()=>{})
    const stop=watch('phoneAction',(cmd:Action|null)=>{
      if(!cmd||cmd.streamId!==streamId||Math.abs(now()-cmd.sent)>5000)return
      if(['start','stop','close','mirror','duration','retake','new'].includes(cmd.type))issue(cmd)
    })
    return ()=>{gone=true;stop();void lock?.release()}
  },[enabled,streamId])
  function choose(usePhone:boolean){
    if(!active)return
    if(!usePhone){close.current();return}
    if(!selected)select(key())
    if(!complete(film.photos))send({type:'open'})
  }
  return {...phone,selected:!!selected,choose}
}

export function usePhoneStatus(active:boolean){
  const remote=useCloud<{id:string,until:number}|null>(active?'leases/remote':'',null)
  const packet=useCloud<PhoneStatus|null>(active&&remote?.id?'phoneStatus/'+remote.id:'',null)
  return active&&remote&&remote.until>now()&&packet?packet:null
}

export function usePhoneDisplay(packet:PhoneStatus){
  const {status,flash,streamId}=packet
  const stream=useReceivePreview(streamId)
  const player=useRef<HTMLVideoElement>(null)
  const [playing,play]=useState(false)
  useEffect(()=>{
    const el=player.current
    play(false)
    if(!el||!stream)return
    const started=()=>play(true)
    const paused=()=>play(false)
    el.addEventListener('playing',started)
    el.addEventListener('waiting',paused)
    el.srcObject=stream
    void el.play().catch(paused)
    return ()=>{
      el.removeEventListener('playing',started)
      el.removeEventListener('waiting',paused)
      el.srcObject=null
    }
  },[stream])
  useEffect(()=>{
    if(status.stage==='shooting')sound(status.countdown?'tick':'shutter')
    if(status.stage==='printing'){
      sound('print')
      const timer=setTimeout(()=>sound('paper'),2350)
      return ()=>clearTimeout(timer)
    }
  },[status.stage,status.countdown,status.index])
  function send(cmd:Command){
    if(streamId&&status.ready)publish('phoneAction',{...cmd,uid:key(),streamId,sent:now()})
  }
  return {status,player,send,flash,playing}
}
