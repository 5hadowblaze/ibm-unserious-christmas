import {eventTitle,currentTitle} from './event'
import { initializeApp } from 'firebase/app'
import { getAuth, signInAnonymously } from 'firebase/auth'
import {getDatabase,ref,onDisconnect,onValue,set,get,update,serverTimestamp,runTransaction} from 'firebase/database'
import {useState,useEffect,useMemo} from 'react'
import {firebaseConfig as config} from './config'
import { splitCode } from './entry'
const app=initializeApp(config,'winter')
const visitor=initializeApp(config,'visitor')
const auth=getAuth(app)
const db=getDatabase(app)
export const url=(route:string)=>location.origin+route
export const key=()=>crypto.randomUUID().replaceAll('-','')
let room=''
function resolve(path:string){
 if(path.startsWith('.info/'))return ref(db,path)
 if(!room)throw Error('No display connected')
 return ref(db,'rooms/'+room+(path?'/'+path:''))
}
export const codeLink=(kind:'remote'|'join'|'strip',token:string)=>url('/#'+kind+'='+room+'~'+token)
export const write=(path:string,data:any)=>path?set(resolve(path),data):Promise.reject(Error('Refusing a root write'))
export function removeOnDisconnect(path:string){
 const task=onDisconnect(resolve(path))
 void task.remove().catch(()=>{})
 return ()=>{void task.cancel().catch(()=>{})}
}
export const patch=(data:Record<string,unknown>)=>update(resolve(''),data)
export const fetchAt=async(path:string)=>(await get(resolve(path))).val()
export const stamp=serverTimestamp
export const watch=(path:string,handler:(value:any)=>void,onError?:(e:Error)=>void)=>onValue(resolve(path),s=>handler(s.val()),onError)
let offset=0
export const now=()=>Date.now()+offset
export function useCloud<T>(path:string,initial:T){
  const [v,setV]=useState<{path:string,data:T}>()
  useEffect(()=>{if(path)return watch(path,(data)=>setV({path,data}))},[path])
  return v?.path===path?v.data??initial:initial
}
export type Guest={id:string,name:string,photo:string,message:string,at:number}
export type Settings={invite:string,open:boolean,showCodes?:boolean,showEditor?:boolean,showRecord?:boolean,showTrains?:boolean,scene:'tree'|'booth'|'player'|'trains',title:string,date:string,hours:number,days:number,music:boolean,effects:boolean}
export async function submitGuest(invite:string,name:string,message:string,photo:string){
  const code=splitCode(invite)
  if(!code)throw Error('Scan the invitation on the tree to join.')
  // Host and guest can use the same browser without sharing their Firebase identity.
  const guestAuth=getAuth(visitor)
  await guestAuth.authStateReady()
  const u=guestAuth.currentUser??(await signInAnonymously(guestAuth)).user
  await set(ref(getDatabase(visitor),'rooms/'+code.room+'/guests/'+code.token+'/'+u.uid),{name,message,photo,at:stamp()})
}
export function useGuests(invite:string){
  const data=useCloud<Record<string,Guest>|null>(invite?'guests/'+invite:'',null)
  return useMemo(()=>Object.entries(data||{}).map(([id,g])=>({...g,id})).sort((a,b)=>a.at-b.at),[data])
}
const stored=sessionStorage.getItem('device')
const returning=location.pathname==="/display"&&!!sessionStorage.getItem("record.pending")&&new URLSearchParams(location.search).has("state")
export const device=(returning||(performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)?.type==='reload')&&stored?stored:key()
sessionStorage.setItem('device',device)
type Lease={id:string,until:number}
export function useLease(role:'display'|'remote'){
  const path='leases/'+role
  const leases=useCloud<Record<string,Lease>|null>('leases',null)
  const online=useCloud('.info/connected',false)
  const [clock,setClock]=useState(now)
  const [lost,setLost]=useState(false)
  const [mine, setMine]=useState(false)
  const other=leases?.[role==='display'?'remote':'display']
  const acquire=async(force=false)=>{
    const result=await runTransaction(resolve(path),(old:Lease|null)=>{
      if(!force&&old&&old.id!==device&&old.until>now())return
      return {id:device,until:now()+36000}
    },{applyLocally:false})
    setMine(result.committed);setLost(!result.committed)
  }
  useEffect(()=>watch('.info/serverTimeOffset',x=>{offset=Number(x)||0}),[])
  useEffect(()=>{
    if(!online)return
    const refresh=()=>{acquire().catch(()=>{})}
    refresh()
    const t=setInterval(refresh,12000)
    const c=setInterval(()=>setClock(now()),2500)
    window.addEventListener('focus',refresh)
    return ()=>{clearInterval(t);clearInterval(c);window.removeEventListener('focus',refresh)}
  },[role,online])
  const displaced=leases?.[role]&&leases[role].id!==device
  return {other:!!other&&other.until>clock,online,mine:mine&&!displaced,lost:lost||!!displaced,take:()=>acquire(true)}
}
export const blank=()=>['','','','']
export function useTakes(sid:string){
  const raw=useCloud<string[]|null>(sid?'takes/'+sid:'',null)
  return useMemo(()=>blank().map((_,i)=>raw?.[i]||''),[raw])
}
export type RecordInfo={id:string,at:number,token:string,expires:number,title:string,thumb:string}
export function useArchive(){
  const rec=useCloud<Record<string,RecordInfo>|null>('archive',null)
  return useMemo(()=>Object.values(rec||{}).map(item=>({...item,title:currentTitle(item.title)})).sort((a,b)=>b.at-a.at),[rec])
}
export function purgeChanges(rec:RecordInfo){
  return {['modified/'+rec.id]:null,['takes/'+rec.id]:null,['archive/'+rec.id]:null,...(rec.token?{['shares/'+rec.token]:null}:{}),['designs/'+rec.id]:null}
}

export async function initializeParty(s:Settings){
 const sid=(await runTransaction(resolve('sid'),v=>v||key())).snapshot.val()
 const [entries,guests,modified]=await Promise.all(['archive','guests/'+s.invite,'modified'].map(fetchAt))
 const cut=now()-s.days*86400000
 const changes:Record<string,unknown>={}
 for(const [id,t] of Object.entries(modified||{})){
   if(typeof t==='number'&&t<cut&&!entries?.[id]){
     changes['modified/'+id]=null;changes['takes/'+id]=null;changes['designs/'+id]=null
     if(id===sid)changes.sid=key()
   }
 }
 for(const r of Object.values(entries||{}) as RecordInfo[]){
   if(r.at<cut){
     Object.assign(changes,purgeChanges(r));changes['modified/'+r.id]=null
     if(r.id===sid)changes.sid=key()
   }else if(r.token&&r.expires<=now()){changes['shares/'+r.token]=null;changes['archive/'+r.id+'/token']=''}
 }
 for(const [id,g] of Object.entries(guests||{}) as [string,Guest][])if(g.at<cut)changes['guests/'+s.invite+'/'+id]=null
 if(Object.keys(changes).length)await patch(changes)
}

export async function readPrint(payload:string){
 const code=splitCode(payload)
 if(!code)return null
 const photo=await get(ref(getDatabase(visitor),'rooms/'+code.room+'/shares/'+code.token))
 return photo.val()
}

type Pair={ticket?:string,until?:number,phone?:string,proof?:string}
const pairRef=()=>ref(db,'pairing/'+room)
export const remembered=()=>localStorage.getItem('paired-display')||''
export const forget=()=>localStorage.removeItem('paired-display')
export async function connect(phone:boolean,payload:string){
 const request=splitCode(payload)
 if(phone&&((payload&&!request)||(!request&&!remembered())))throw Error('Scan')
 await auth.authStateReady()
 const user=auth.currentUser??(await signInAnonymously(auth)).user
 if(!phone){
   room=user.uid
   const settings:Settings={invite:key(),open:true,title:eventTitle,date:'December 2026',music:false,effects:true,hours:24,days:30,scene:'tree'}
   await runTransaction(resolve('settings'),s=>s?{...s,title:currentTitle(s.title)}:settings,{applyLocally:false})
   return
 }
 room=request?.room||remembered()
 if(room===user.uid||!/^[-\w]{16,64}$/.test(room))throw Error('Scan')
 // Firebase accepts exactly one claim for this temporary ticket. Only the
 // resulting phone identity can resume without scanning a new one.
 if(request){
   try{
     await set(pairRef(),{phone:user.uid,proof:request.token})
   }catch{
     if(remembered()!==room)throw Error('Scan')
   }
 }
 let valid=false
 try{valid=(await get(pairRef())).child('phone').val()===user.uid}catch{}
 if(!valid){if(remembered()===room)forget();throw Error('Scan')}
 localStorage.setItem('paired-display',room)
}
export function observePair(disconnected:()=>void){
 return onValue(pairRef(),snap=>{if(snap.child('phone').val()!==auth.currentUser?.uid)disconnected()},disconnected)
}
export async function unpair(){
 // Clear the remote lease before relinquishing the right to write to the room.
 await update(ref(db),{['rooms/'+room+'/leases/remote']:null,['rooms/'+room+'/phoneStatus']:null,['rooms/'+room+'/phoneAction']:null,['rooms/'+room+'/viewfinder']:null,['pairing/'+room]:null})
}
export function usePairing(visible:boolean){
 const [pair,setPair]=useState<Pair|null>(),[clock,tick]=useState(now)
 useEffect(()=>onValue(pairRef(),snap=>setPair(snap.val())),[])
 useEffect(()=>{
   if(!visible||pair===undefined||pair?.phone)return
   const t=setInterval(()=>tick(now()),1500)
   tick(now())
   return()=>clearInterval(t)
 },[visible,pair])
 useEffect(()=>{
   if(!visible||pair===undefined||pair?.phone||(pair?.until??0)>clock+12000)return
   const ticket=key()
   // A scan racing this refresh must never lose its active pairing.
   runTransaction(pairRef(),(old:Pair|null)=>{
     if(old?.phone||(old?.until??0)>now()+12000)return
     return {ticket,until:now()+180000}
   },{applyLocally:false}).catch(()=>{})
 },[visible,pair,clock])
 return {linked:!!pair?.phone,link:visible&&pair?.ticket&&(pair.until||0)>now()?codeLink('remote',pair.ticket):''}
}
