import {useEffect,useState} from 'react'
import {key,stamp,watch,write} from '../cloud'

const valid=(id:string)=>/^[a-f0-9]{1,64}$/i.test(id)
const noop=()=>{}

// Cleanup can race with an unpair. The other endpoint also clears its call.
async function clear(path:string){
  try{await write(path,null)}catch{}
}

// Only descriptions and network candidates go through the paired room.
// The video travels directly between devices. Never stop the camera owner's track.
function call(path:string,video:MediaStreamTrack|null,preview:(stream:MediaStream|null)=>void,failed:()=>void){
  const local=video?'phone':'tv',remote=video?'tv':'phone'
  let pc:RTCPeerConnection
  try{pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})}
  catch{failed();return noop}
  const subscriptions:(()=>void)[]=[]
  let closed=false,received=false
  function close(){
    if(closed)return
    closed=true
    for(const unsubscribe of subscriptions)unsubscribe()
    pc.onicecandidate=pc.ontrack=pc.onconnectionstatechange=null
    pc.close()
    void clear(path)
  }
  function fail(){
    if(closed)return
    close()
    failed()
  }
  pc.onicecandidate=({candidate})=>{
    if(candidate?.candidate&&!closed){
      write(path+'/'+local+'/'+key(),candidate.toJSON()).catch(fail)
    }
  }
  pc.onconnectionstatechange=()=>{
    if(pc.connectionState==='failed')fail()
  }
  pc.ontrack=({track})=>{
    if(video||track.kind!=='video'||closed)return
    const stream=new MediaStream([track])
    const show=()=>{if(!closed)preview(stream)}
    track.onunmute=show
    track.onmute=()=>{if(!closed)preview(null)}
    track.onended=fail
    subscriptions.push(()=>{track.onmute=track.onunmute=track.onended=null})
    if(!track.muted)show()
  }
  async function publish(description:RTCSessionDescriptionInit){
    if(closed)return
    await pc.setLocalDescription(description)
    if(!closed)await write(path+'/'+description.type,{type:description.type,sdp:description.sdp})
  }
  async function accept(sdp:string){
    await pc.setRemoteDescription({type:video?'answer':'offer',sdp})
    if(closed)return
    // onValue replays candidates that arrived ahead of the remote description.
    const seen=new Set<string>()
    subscriptions.push(watch(path+'/'+remote,(candidates:Record<string,RTCIceCandidateInit>|null)=>{
      for(const [id,candidate] of Object.entries(candidates??{})){
        if(closed||seen.has(id))continue
        seen.add(id)
        pc.addIceCandidate(candidate).catch(noop)
      }
    },fail))
    if(!video)await publish(await pc.createAnswer())
  }
  try{
    subscriptions.push(watch(path+(video?'/answer':'/offer'),description=>{
      if(closed||received||!description?.sdp)return
      received=true
      accept(description.sdp).catch(fail)
    },fail))
    if(video){
      pc.addTransceiver(video,{direction:'sendonly'})
      pc.createOffer().then(publish).catch(fail)
    }
  }catch{fail()}
  return close
}

export function useSendPreview(stream:MediaStream|null,session:string):void{
  useEffect(()=>{
    const track=stream?.getVideoTracks()[0]
    if(!track||track.readyState==='ended'||!valid(session)||typeof RTCPeerConnection==='undefined')return
    const root='viewfinder/'+session
    let current='',close=noop
    // A newly loaded display replaces the previous one, including a crashed tab.
    const off=watch(root+'/requests',(requests:Record<string,number>|null)=>{
      const ids=Object.keys(requests??{}).filter(valid).sort((a,b)=>requests![b]-requests![a])
      const id=ids[0]||''
      if(id===current)return
      close()
      current=id
      close=id?call(root+'/calls/'+id,track,noop,noop):noop
      for(const stale of ids.slice(1)){
        void clear(root+'/requests/'+stale)
        void clear(root+'/calls/'+stale)
      }
    },()=>close())
    function stop(){off();close();track?.removeEventListener('ended',stop)}
    track.addEventListener('ended',stop)
    return stop
  },[stream,session])
}

export function useReceivePreview(session:string):MediaStream|null{
  const [live,setLive]=useState<{session:string,stream:MediaStream}|null>(null)
  useEffect(()=>{
    setLive(null)
    if(!valid(session)||typeof RTCPeerConnection==='undefined')return
    const root='viewfinder/'+session
    let timer:number,release=noop,stopped=false
    function connect(){
      if(stopped)return
      release()
      const id=key(),request=root+'/requests/'+id
      let active=true
      function update(stream:MediaStream|null){
        if(!active)return
        clearTimeout(timer)
        setLive(stream?{session,stream}:null)
        if(!stream)timer=window.setTimeout(connect,6000)
      }
      timer=window.setTimeout(connect,18000)
      const close=call(root+'/calls/'+id,null,update,()=>update(null))
      const ready=write(request,stamp())
      // Retire this display if another one took its place or access was revoked.
      const off=watch(request,value=>{if(value===null)stop()},stop)
      release=()=>{
        active=false
        off()
        close()
        void clear(request)
      }
      ready.catch(()=>{if(active)stop()})
    }
    function stop(){
      stopped=true
      clearTimeout(timer)
      release()
      setLive(null)
    }
    connect()
    return stop
  },[session])
  return live?.session===session?live.stream:null
}
