import {Reflow} from './Reflow'
import {eventTitle} from './event'
import {useEffect,useRef,useState} from 'react'
import {ScanLine} from 'lucide-react'
import {Ornament} from './Guest'
import {openEntry,parseEntry,splitCode} from './entry'

export function Scan(){
 const [active,start]=useState(false),[message,set]=useState('')
 const video=useRef<HTMLVideoElement>(null)
 useEffect(()=>{
   if(!active)return
   let disposed=false,stream:MediaStream|undefined,timer=0
   function stop(){stream?.getTracks().forEach(t=>t.stop());window.clearTimeout(timer)}
   async function run(){
     try{
       stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
       if(disposed){stop();return}
       const v=video.current!
       v.srcObject=stream
       await v.play()
       const {default:read}=await import('jsqr')
       const c=document.createElement('canvas')
       const ctx=c.getContext('2d',{willReadFrequently:true})!
       function check(){
         if(disposed)return
         if(v.videoWidth&&v.videoHeight){
           const scale=Math.min(1,800/Math.max(v.videoWidth,v.videoHeight))
           c.width=v.videoWidth*scale;c.height=v.videoHeight*scale
           ctx.drawImage(v,0,0,c.width,c.height)
           const result=read(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height)
           if(result){
             try{
               const u=new URL(result.data)
               const entry=parseEntry(u)
               if(u.origin===location.origin&&entry.view==='join'&&splitCode(entry.token||'')){
                 stop();openEntry(entry);return
               }
             }catch{/* No navigation for unrelated QR codes. */}
             set('Use the “Join the tree” code at the bottom right of the TV.')
           }
         }
         timer=window.setTimeout(check,230)
       }
       check()
     }catch{stop();if(!disposed){set('Scan the TV code with your phone’s camera app instead.');start(false)}}
   }
   void run()
   function hide(){stop();start(false)}
   window.addEventListener('pagehide',hide)
   return()=>{disposed=true;stop();window.removeEventListener('pagehide',hide)}
 },[active])
 return <main className="station"><section className="card guest">
 <Reflow scene={String(active)} duration={420}/>
 {active?<video aria-label="Invitation scanner" className="scanFeed" ref={video} muted autoPlay playsInline/>:<Ornament/>}
 <h1>Join the tree</h1><p className="script">{eventTitle}</p>
 <p>Scan “Join the tree” on the TV to add your selfie and Christmas wish.</p>
 {message&&<p role="status">{message}</p>}
 <button className="solid" onClick={()=>{set('');start(!active)}}><ScanLine/>{active?'Stop scanning':'Scan invitation'}</button>
 </section></main>
}
