import {useEffect, useLayoutEffect, useRef, useState} from 'react'

export type Command =
  | {type: 'open' | 'start' | 'stop' | 'close' | 'mirror' | 'new' | 'retry'}
  | {type: 'lens'; facing:'user'|'environment'}
  | {type: 'camera'; deviceId: string}
  | {type: 'duration'; seconds: number}
  | {type: 'retake'; index: number}

export type Status = {
  stage: 'welcome' | 'camera' | 'shooting' | 'printing' | 'review' | 'error'
  ready: boolean
  facing: 'user'|'environment'
  mirrored: boolean
  duration: number
  countdown: number
  index: number
  deviceId: string
  cameras: {id: string; name: string}[]
  error: string
}
export const initialStatus: Status = {
  stage:'welcome', facing:'user', ready:false, mirrored:true, duration:3, countdown:0, index:-1,
  deviceId:'', cameras:[], error:''
}
export type ControllerProps = {
  phone?: boolean
  onStream?: (feed:MediaStream|null)=>void
  active: boolean
  sessionId?: string
  photos: string[]
  onPhotos: (photos:string[]) => void
  onStatus: (s:Status) => void
  command: (Command & {uid:string}) | null
  onSound: (kind:string) => void
}

export const blankFour = () => ['', '', '', '']
export const complete = (photos: string[]) => photos.length === 4 && photos.every(Boolean)
const stopStream = (stream?: MediaStream | null) => stream?.getTracks().forEach(t=>t.stop())

// Preserve the full image for download. The live player and strip both use the same centre crop.
function photograph(player:HTMLVideoElement, mirrored:boolean) {
  const c = document.createElement('canvas')
  const {videoWidth:w,videoHeight:h} = player
  if(!w || !h || player.readyState<2) throw new Error('No frame')
  const scale = Math.min(1,1920/w,1440/h)
  c.width=Math.round(scale*w)
  c.height=Math.round(scale*h)
  const ctx=c.getContext('2d',{alpha:false})!
  if(mirrored) ctx.setTransform(-1,0,0,1,c.width,0)
  ctx.drawImage(player,0,0,c.width,c.height)
  return c.toDataURL('image/jpeg',.92)
}

function errorMessage(err:unknown,phone=false) {
  const device=phone?'phone':'laptop'
  const name = err instanceof Error ? err.name : ''
  switch(name) {
    case 'NotAllowedError':
    case 'SecurityError': return `Allow camera access for this site in your ${device} browser and system settings, then try again.`
    case 'NotReadableError':
    case 'AbortError': return 'Close other apps using this camera, then try again.'
    case 'NotFoundError':
    case 'OverconstrainedError': return phone?'This camera is unavailable. Try the other lens.':'Connect a camera to the laptop or choose a different camera.'
    default: return `Check the ${device} camera and its permissions, then try again.`
  }
}

export function useController(props:ControllerProps) {
  const live=useRef(props)
  live.current=props
  const [status,setStatus]=useState<Status>(initialStatus)
  const snap=useRef(status)
  const [flash,setFlash]=useState(0)
  const player=useRef<HTMLVideoElement>(null)
  const stream=useRef<MediaStream | null>(null)
  const photos=useRef(props.photos)
  const previous=useRef(props.photos)
  if (previous.current!==props.photos) { previous.current=props.photos; photos.current=props.photos }

  // Generation checks invalidate permission prompts and timer callbacks after leaving the booth.
  const generation=useRef(0)
  const timer=useRef<ReturnType<typeof setTimeout> | null>(null)
  const issued=useRef<Set<string>>(new Set())
  const session=useRef(props.sessionId)
  const startingFresh=useRef(false)
  const requiresCamera = (s:Status) => ['camera','shooting','error'].includes(s.stage)
  const sound = (key:string) => live.current.onSound(key)

  function show(update:Partial<Status>) {
    snap.current={...snap.current,...update}
    setStatus(snap.current)
  }
  function save(p:string[]) {
    photos.current=p
    live.current.onPhotos(p)
  }
  function cancelTimer() {
    if(timer.current!==null) clearTimeout(timer.current)
    timer.current=null
  }
  function release() {
    generation.current++
    cancelTimer()
    if(stream.current)live.current.onStream?.(null)
    stopStream(stream.current)
    stream.current=null
    if(player.current) player.current.srcObject=null
  }
  function settle(stage:Status['stage'],error='') {
    release()
    show({stage,ready:false,countdown:0,index:-1,error})
  }
  function leave() {
    settle(complete(photos.current) ? 'review' : 'welcome')
  }
  async function devices(id:number) {
    try {
      const all=await navigator.mediaDevices.enumerateDevices()
      if(id!==generation.current) return
      const cameras=all.filter(d=>d.kind==='videoinput'&&d.deviceId).map((d,i)=>({id:d.deviceId,name:d.label||'Camera '+(i+1)}))
      const active=stream.current?.getVideoTracks()[0]?.getSettings().deviceId
      show({cameras,deviceId: active || snap.current.deviceId})
    } catch { /* Some browsers omit device labels or disallow enumeration. */ }
  }

  // One timer and one camera stream at a time, irrespective of local / remote commands.
  function later(ms:number,fn:()=>void) {
    const id=generation.current
    cancelTimer()
    timer.current=setTimeout(()=>{
      timer.current=null
      if(id===generation.current&&live.current.active) fn()
    },ms)
  }
  function print() {
    settle('printing')
    sound('print')
    later(2350,()=>{
      sound('paper')
      later(1450,()=>settle('review'))
    })
  }
  function begin(indices:number[]) {
    if(!live.current.active||!snap.current.ready||snap.current.stage!=='camera'||!indices.length) return
    startingFresh.current=false
    const tick=(i:number,n:number)=>{
      const index=indices[i]
      show({stage:'shooting',index,countdown:n})
      sound('tick')
      later(1000,()=>{
        if(n>1) { tick(i,n-1); return }
        const next=blankFour().map((v,j)=>photos.current[j]||v)
        try {
          next[index]=photograph(player.current!,snap.current.mirrored)
        } catch {
          settle('error','We lost the camera feed. Reconnect the camera and try again.')
          return
        }
        sound('shutter')
        setFlash(f=>f+1)
        save(next)
        show({countdown:0})
        later(1150,()=>{
          if(i+1<indices.length) tick(i+1,snap.current.duration)
          else if(complete(photos.current)) print()
          else show({stage:'camera',index:-1})
        })
      })
    }
    tick(0,snap.current.duration)
  }
  async function open(after?:number[],requested=snap.current.deviceId) {
    release()
    const id=generation.current
    const valid=()=>id===generation.current&&live.current.active
    show({stage:'camera',ready:false,deviceId:requested,error:'',index:-1,countdown:0})
    if (!navigator.mediaDevices?.getUserMedia) {
      settle('error','Open this page over HTTPS in a browser that supports a camera.')
      return
    }
    let feed:MediaStream | null=null
    try {
      feed=await navigator.mediaDevices.getUserMedia({
        audio:false, video:{
          width:{ideal:1920},height:{ideal:1080},
          ...(requested ? {deviceId:{exact:requested}} : {facingMode:{ideal:snap.current.facing}})
        }
      })
      if(!valid()) {stopStream(feed);return}
      const facing=feed.getVideoTracks()[0]?.getSettings().facingMode
      if(live.current.phone&&facing&&facing!==snap.current.facing){
        stopStream(feed)
        settle('error','This lens is unavailable. Try the other camera on your phone.')
        return
      }
      stream.current=feed
      for(const t of feed.getVideoTracks()) t.onended=()=>{
        if(valid()) settle('error','Camera disconnected. Reconnect it or choose another camera.')
      }
      const video=player.current!
      video.srcObject=feed
      await video.play()
      if(!valid()) return
      if(!live.current.phone)void devices(id)
      live.current.onStream?.(feed)
      show({ready:true})
      if(after?.length) begin(after)
    } catch(err) {
      stopStream(feed)
      if(!valid()) return
      if(requested && err instanceof Error && ['OverconstrainedError','NotFoundError'].includes(err.name)) {
        void open(after,'')
        return
      }
      settle('error',errorMessage(err,live.current.phone))
      if(!live.current.phone)void devices(generation.current)
    }
  }

  function send(cmd:Command) {
    if(!live.current.active) return
    const s=snap.current
    if(cmd.type==='close') {leave();return}
    if(s.stage==='printing') return
    if(s.stage==='shooting') {
      if(cmd.type==='stop') {
        cancelTimer()
        if(complete(photos.current)) leave()
        else show({stage:'camera',index:-1,countdown:0})
      }
      return
    }
    switch(cmd.type) {
      case 'duration':
        if(Number.isInteger(cmd.seconds)&&cmd.seconds>=1&&cmd.seconds<=10) show({duration:cmd.seconds})
        break
      case 'mirror': show({mirrored:!s.mirrored}); break
      case 'lens':
        if(live.current.phone&&s.facing!==cmd.facing){
          show({facing:cmd.facing,mirrored:cmd.facing==='user'})
          if(requiresCamera(s))void open()
        }
        break
      case 'camera':
        if(cmd.deviceId!==s.deviceId&&(!cmd.deviceId||s.cameras.some(c=>c.id===cmd.deviceId))) {
          if(requiresCamera(s)) void open(undefined,cmd.deviceId)
          else show({deviceId:cmd.deviceId})
        }
        break
      case 'new':
        startingFresh.current=true
        save(blankFour())
        if(!s.ready) void open()
        break
      case 'retry':
      case 'open':
        if(s.stage==='welcome'||s.stage==='error') void open()
        break
      case 'start':
        if(s.stage==='camera'&&s.ready) {
          const remaining=[0,1,2,3].filter(i=>!photos.current[i])
          if(remaining.length) begin(remaining)
          else leave()
        }
        break
      case 'retake':
        if(!Number.isInteger(cmd.index)||cmd.index<0||cmd.index>3||!photos.current[cmd.index]) break
        if(s.ready) begin([cmd.index])
        else if(s.stage==='review'||s.stage==='error'||s.stage==='welcome') void open([cmd.index])
        break
    }
  }

  // Reopening or removing a saved strip must cancel any pending exposure before the
  // next frame can write into that strip. An intentional new strip keeps its camera.
  useLayoutEffect(()=>{
    const before=session.current
    session.current=props.sessionId
    if(!before||before===props.sessionId) return
    const keepCamera=startingFresh.current&&snap.current.stage==='camera'&&!photos.current.some(Boolean)
    startingFresh.current=false
    if(!keepCamera) leave()
  },[props.sessionId])

  useEffect(()=>{
    if(!props.active) { leave();return }
    const md=props.phone?undefined:navigator.mediaDevices
    const refresh=()=>void devices(generation.current)
    md?.addEventListener?.('devicechange',refresh)
    return ()=>{
      md?.removeEventListener?.('devicechange',refresh)
      release()
    }
  },[props.active])

  useEffect(()=>{
    const s=snap.current
    if((s.stage==='welcome'||(s.stage==='camera'&&s.ready))&&complete(props.photos)) leave()
    if(s.stage==='review'&&!complete(props.photos)) leave()
  },[props.photos])
  useEffect(()=>{
    const cmd=props.command
    if(!props.active||!cmd||issued.current.has(cmd.uid)) return
    // Ignore display commands in the gap between a camera closing and
    // its viewfinder subscription being removed.
    if(props.phone&&!snap.current.ready)return
    issued.current.add(cmd.uid)
    if(issued.current.size>128) issued.current.delete([...issued.current][0])
    send(cmd)
  },[props.command,props.active])
  useEffect(()=>{live.current.onStatus(status)},[status])
  return {status,player,flash,send}
}
