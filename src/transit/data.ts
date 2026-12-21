import {useEffect,useState,useRef} from 'react'
import {now} from '../cloud'

export const routes=[
 {via:'IMW',name:'Mildmay',color:'#7eb9ff',operator:'LO',hint:'via Imperial Wharf'},
 {via:'WWR',name:'Windrush',color:'#ff777c',operator:'LO',hint:'via Wandsworth Road'},
 {via:'WAT',name:'Waterloo',color:'#75e4ca',operator:'SW',hint:'South Western Railway'}
]
// Public station stops and illustrative walking times for the demo.
export const stops=[
 ['T','The Falcon','490005332T'],['P','The Falcon','490005332P'],
 ['M','Station','490001069M'],['D','Station','490001069D'],
 ['V','The Northcote','490005333V'],['Y','The Northcote','490005333Y']
]
export const walkSeconds:Record<string,number>={T:180,P:180,M:120,D:120,V:240,Y:240}
const minute=60000
export const walk=5*minute
const london=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const day=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',day:'2-digit',month:'short'})
export const clock=(t:number)=>london.format(t)
export const date=(t:number)=>day.format(t)
export function duration(ms:number){
 const seconds=Math.floor(ms/1000),minutes=Math.floor(seconds/60)
 return (minutes>=60?Math.floor(minutes/60)+'h ':'')+minutes%60+'m '+String(seconds%60).padStart(2,'0')+'s'
}
export function leave(t:number,current:number,walking=walk){
 const left=t-current-walking
 return left<0?'Too close':left<1000?'Leave now':'Leave in '+duration(left)
}
export function selectBus<T extends {at:number}>(list:T[],letter:string,time:number){
 const walking=walkSeconds[letter]*1000
 const future=list.filter(x=>x.at>time)
 const reachable=future.filter(x=>x.at-time>=walking)
 return {walking,first:reachable[0]??future[0],second:reachable[1]}
}
export function due(t:number,current:number){
 const mins=Math.floor((t-current)/minute)
 return mins<1?'Due':mins+' min'
}
type Estimate={type:string,at?:string}
type Entry={train:{operator:{code:string}},station:{crs:string},destination:{name:string},departs:{estimate:Estimate,scheduled:string},platform:{type:string,number?:string,source?:string},calling_points:{station:{crs:string},time:{estimate:Estimate}}[],advertised?:boolean}
type Rail={type:string,generated_at:string,live_data:{type:string},data:Entry[]}
export type Service={at:number,plan:number,live:boolean,place:string,platform:string,plannedPlatform:boolean,issue:string}
export function trains(raw:Rail,i:number){
 if(raw.type!=='ok'||!Array.isArray(raw.data))throw Error()
 const list:Service[]=[]
 for(const row of raw.data){
   const route=routes[i]
   if(row.station.crs!=='CLJ'||row.advertised===false||row.train.operator.code!==route.operator)continue
   const call=row.calling_points.find(c=>c.station.crs===route.via)
   if(!call)continue
   const {estimate:e,scheduled}=row.departs
   if(e.type==='actual')continue
   const plan=Date.parse(scheduled)
   const live=raw.live_data.type==='arriving'&&e.type==='forecast'&&!!e.at
   const at=live?Date.parse(e.at!):plan
   if(!Number.isFinite(plan+at))continue
   const issue=e.type==='cancelled'||call.time.estimate.type==='cancelled'?'Cancelled':e.type==='delayed_no_estimate'?'Delayed':''
   const p=row.platform
   list.push({at,plan,live,issue,place:row.destination.name.replace(' (London)',''),platform:p.type==='known'&&p.number?p.number:'',plannedPlatform:p.source==='timetable'})
 }
 return {at:Date.parse(raw.generated_at),list:list.sort((a,b)=>a.at-b.at)}
}
type Bus={vehicleId?:string,expectedArrival:string,timestamp:string,lineName:string,destinationName:string,towards:string,naptanId:string}
function buses(raw:Bus[],id:string){
 if(!Array.isArray(raw))throw Error()
 const rows=raw.filter(x=>x.naptanId===id&&Number.isFinite(Date.parse(x.expectedArrival)))
 return {at:rows.length?Math.max(...rows.map(x=>Date.parse(x.timestamp))):now(),list:rows.map(x=>({
    vehicle:x.vehicleId,at:Date.parse(x.expectedArrival),line:x.lineName,place:(x.destinationName||x.towards||'').split(',')[0]
 })).sort((a,b)=>a.at-b.at)}
}
type Feed<T>={list:T[],at:number,error?:boolean}
type Arrival=ReturnType<typeof buses>['list'][number]
export function selectTrain(feed:Feed<Service>|undefined,t:number){
 const fresh=feed&&Number.isFinite(feed.at)&&Math.abs(t-feed.at)<120000
 const list=fresh?feed.list:[]
 const valid=list.filter(v=>!v.issue&&v.at>t)
 const [first,second]=valid.filter(v=>v.at-t>=walk)
 const close=valid.find(v=>v.at-t<walk)
 const disrupted=list.find(v=>v.issue&&v.at>=t-5*minute&&v.at<(first?.at??Infinity))
 const notice=disrupted?clock(disrupted.plan)+' '+disrupted.issue.toLowerCase():close?clock(close.at)+' · too close to walk':second?'Following '+(date(second.at)!==date(t)?date(second.at)+' ':'')+clock(second.at):''
 const message=!feed?'Checking…':!fresh?'Feed offline':close?'Too close to walk':'No later service listed'
 return {first,second,notice,message,fresh}
}
export function useTransport(on:boolean,full:boolean){
 const [rail,setRail]=useState<Record<string,Feed<Service>>>({})
 const [bus,setBus]=useState<Record<string,Feed<Arrival>>>({})
 const [time,tick]=useState(now)
 const dueAt=useRef<Record<string,number>>({})
 useEffect(()=>{
   if(!on)return
   let ticker:number
   const sync=()=>{
     const current=now()
     tick(current)
     ticker=window.setTimeout(sync,1004-current%1000)
   }
   sync()
   const resume=()=>{clearTimeout(ticker);sync()}
   document.addEventListener('visibilitychange',resume)
   return ()=>{clearTimeout(ticker);document.removeEventListener('visibilitychange',resume)}
 },[on])
 useEffect(()=>{
   if(!on)return
   const abort=new AbortController()
   const timers=new Set<number>()
   function poll<T>(id:string,url:string,decode:(raw:any)=>Feed<T>,save:(fn:(prev:Record<string,Feed<T>>)=>Record<string,Feed<T>>)=>void,period:number){
     let retry=period, failures=0
     async function load(){
       if(abort.signal.aborted)return
       const wait=()=>{
         const delay=document.hidden?5000:Math.max(100,(dueAt.current[id]||0)-Date.now())
         const t=window.setTimeout(()=>{timers.delete(t);void load()},delay)
         timers.add(t)
       }
       if(!document.hidden&&Date.now()>=(dueAt.current[id]||0)){
         const request=new AbortController()
         const cancel=()=>request.abort()
         const timeout=setTimeout(cancel,10000)
         abort.signal.addEventListener('abort',cancel)
         try{
           const response=await fetch(url,{signal:request.signal,referrerPolicy:'no-referrer',credentials:'omit',cache:'no-store'})
           if(!response.ok){
             retry=Math.max(response.status===429?60000:0,1000*(Number(response.headers.get('retry-after'))||0))
             throw Error()
           }
           const feed=decode(await response.json())
           if(!abort.signal.aborted)save(prev=>({...prev,[id]:feed}))
           retry=period;failures=0
         }catch{
           retry=Math.max(retry===period?0:retry,Math.min(120000,8000*2**(failures++)))
           if(!abort.signal.aborted)save(prev=>({...prev,[id]:{...(prev[id]||{list:[],at:0}),error:true}}))
         }finally{
           if(!abort.signal.aborted)dueAt.current[id]=Date.now()+retry
           clearTimeout(timeout);abort.signal.removeEventListener('abort',cancel)
         }
       }
       if(!abort.signal.aborted)wait()
     }
     void load()
   }
   routes.forEach(({via},i)=>poll<Service>(via,'https://api.traini.ac/v1/departures/CLJ?limit=12&calling_at='+via,raw=>trains(raw,i),setRail,45000))
   if(full)for(const [letter,,id] of stops)poll<Arrival>(letter,'https://api.tfl.gov.uk/StopPoint/'+id+'/Arrivals',raw=>buses(raw,id),setBus,15000)
   return ()=>{abort.abort();timers.forEach(id=>clearTimeout(id))}
 },[on,full])
 return {rail,bus,time}
}
