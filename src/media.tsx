import {eventFile,eventTitle} from './event'
import {useEffect,useState,useMemo,useRef} from 'react'
import {key,now,codeLink,readPrint,fetchAt,write,patch,useCloud,useTakes,purgeChanges,type Guest,type Settings,type RecordInfo} from './cloud'
import {restoreDesign,renderStrip,clearStripCache,type Design} from './strip'
import {Download,Share2} from 'lucide-react'
const stripFile=eventFile+'-strip.jpg'
export const getShareUrl=(token:string)=>codeLink('strip',token)
const alertProblem=()=>alert('Couldn’t save the change. Check your connection and try again.')
export function saveAs(data:string,name:string){
 const a=document.createElement('a');a.download=name;a.href=data;document.body.append(a);a.click();a.remove()
}
export function bytes(photo:string){
 const raw=atob(photo.split(',')[1]), a=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)a[i]=raw.charCodeAt(i)
 return a
}
export function DownloadButtons({photo}:{photo:string}){
 async function share(){
   const file=new File([bytes(photo)],stripFile,{type:'image/jpeg'})
   try{if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]})
   else saveAs(photo,file.name)}catch(e){if((e as Error).name!=='AbortError')saveAs(photo,file.name)}
 }
 return <div className="downloads"><button className="solid" onClick={()=>saveAs(photo,stripFile)}><Download/>Save photo</button>{!!navigator.share&&<button className="outline" onClick={share}><Share2/>Share</button>}</div>
}
export function PrintPage({token}:{token:string}){
 const [photo,set]=useState<string|null>(null)
 useEffect(()=>{let live=true
 readPrint(token).then(v=>{if(live)set(v?.expires>now()?v.image:'')}).catch(()=>{if(live)set('')})
 return()=>{live=false}},[token])
 return <main className="station sharedPrint"><div className="card guest">{photo?<><h1 className="printHeading">{eventTitle}</h1><img src={photo} className="proof" alt={eventTitle+' photo strip'}/><DownloadButtons photo={photo}/></>:<p>{photo===null?'Developing your print…':'This download is unavailable. Check your connection or ask the host for a fresh link.'}</p>}</div></main>
}
export function useFilm(s:Settings){
 const sid=useCloud('sid','')
 const photos=useTakes(sid)
 const designPath=sid?'designs/'+sid:''
 const external=useCloud<Design|null>(designPath,null)
 const template=useMemo(()=>restoreDesign(external,s.title,s.date),[external,s.title,s.date])
 const [draft,change]=useState<{sid:string,d:Design}|null>(null)
 const timer=useRef<number|undefined>(undefined)
 const buffered=useRef<Design|null>(null)
 const liveId=useRef(sid);liveId.current=sid
 useEffect(()=>()=>{clearTimeout(timer.current);timer.current=undefined;buffered.current=null},[sid])
 function edit(d:Design){
   if(!sid)return
   change({sid,d})
   buffered.current=d
   if(timer.current)return
   timer.current=window.setTimeout(()=>{
     timer.current=undefined
     const update=buffered.current
     if(update&&liveId.current===sid)void patch({[designPath]:update,displayShare:null,...(result?{['archive/'+sid+'/title']:update.title}:{})}).catch(alertProblem)
     change(null)
   },75)
 }
 const design=draft&&draft.sid===sid?draft.d:template
 function toggleAscii(){
   edit({...design,look:design.look==='Colour ASCII'?'Original':'Colour ASCII'})
 }
 const result=useCloud<RecordInfo|null>(sid?'archive/'+sid:'',null)
 function capture(p:string[]){
   if(!p.some(Boolean)){
     const changes:Record<string,unknown>={sid:key(),displayShare:null}
     if(!result&&sid){changes["modified/"+sid]=null;changes['takes/'+sid]=null;changes[designPath]=null}
     patch(changes).catch(alertProblem)
     return
   }
   const id=sid||key()
   const changes:Record<string,unknown>={displayShare:null,['modified/'+id]:now()}
   if(!external)changes['designs/'+id]=design
   if(!sid)changes.sid=id
   for(let i=0;i<4;i++)if(p[i]!==photos[i])changes['takes/'+id+'/'+i]=p[i]||null
   if(p.every(Boolean))changes['archive/'+id]={id,at:now(),token:result?.token||'',expires:result?.expires||0,title:design.title,thumb:thumbnail(p[0])}
   patch(changes).catch(alertProblem)
 }
 const [saving,setSaving]=useState(false)
 async function publish(display:boolean,download:boolean){
   if(!photos.every(Boolean)||saving)return
   setSaving(true)
   try{
     const canvas=await renderStrip(design,photos),image=canvas.toDataURL('image/jpeg',.95)
     if(liveId.current!==sid)return
     if(download)saveAs(image,stripFile)
     if(!display||await fetchAt('sid')!==sid)return
     const token=key(),expires=now()+s.hours*3600000
     const changes:Record<string,unknown>={['shares/'+token]:{image,expires},['archive/'+sid]:{id:sid,at:result?.at||now(),token,expires,title:design.title,thumb:thumbnail(photos[0])},displayShare:display?{token,expires,sid}:null}
     if(result?.token)changes['shares/'+result.token]=null
     await patch(changes)
   }catch{alertProblem()}finally{setSaving(false)}
 }
 return {sid,photos,design,edit,toggleAscii,capture,result,publish,saving}
}
export type Film=ReturnType<typeof useFilm>
function thumbnail(src:string){
 const i=document.createElement('img');i.src=src
 // Reading only a decoded image avoids forcing a synchronous re-decode on the display.
 if(!i.naturalWidth)return ''
 const c=document.createElement('canvas');c.width=200;c.height=Math.round(200*i.naturalHeight/i.naturalWidth)
 c.getContext('2d')!.drawImage(i,0,0,c.width,c.height)
 return c.toDataURL('image/jpeg',.72)
}
export async function removeSession(r:RecordInfo,sid:string){
 const data:Record<string,unknown>=purgeChanges(r)

 if(r.id===sid)data.sid=key()
 data.displayShare=null
 await patch(data);clearStripCache()
}
export async function downloadAll(archive:RecordInfo[],guests:Guest[],sid:string,invite:string){
 const {zipSync,strToU8}=await import('fflate')
 let batch:Record<string,Uint8Array>={},size=0,part=0
 const flush=()=>{
   const zip=zipSync(batch,{level:0})
   const u=URL.createObjectURL(new Blob([new Uint8Array(zip)],{type:'application/zip'}))
   saveAs(u,eventFile+'-'+(++part)+'.zip');window.setTimeout(()=>URL.revokeObjectURL(u),60000)
   batch={};size=0
 }
 batch['wishes.json']=strToU8(JSON.stringify(guests.map(({name,message,at},i)=>({name,message,at,file:'baubles/'+(i+1)+'.jpg'})),null,2))
 guests.forEach((g,i)=>batch['baubles/'+(i+1)+'.jpg']=bytes(g.photo))
 for(const id of new Set([...archive.map(r=>r.id),sid])){
   if(!id||!invite)continue
   const p=await fetchAt('takes/'+id)
   if(!p)continue
   const photos=Array.from({length:4},(_,i)=>p[i]||'')
   photos.forEach((src,i)=>{if(src){batch[id+'/'+(i+1)+'.jpg']=bytes(src);size+=src.length}})
   if(photos.every(Boolean)){
     const d=await fetchAt('designs/'+id),s=await fetchAt('settings')
     const strip=await renderStrip(restoreDesign(d,s.title,s.date),photos)
     batch[id+'/strip.jpg']=bytes(strip.toDataURL('image/jpeg',.95))
   }
   if(size>80000000)flush()
 }
 if(Object.keys(batch).length)flush()
}

