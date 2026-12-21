import {type CSSProperties} from 'react'
import {clock,date,due,duration,selectBus,leave,routes,selectTrain,stops,useTransport,walk} from './data'
import {Ink,pushLetters} from './Glyphs'
import {Train,Skyline} from './Artwork'
import './transit.css'

type Props={full:boolean,visible:boolean,open:()=>void,home:()=>void}
export function Transit({full,visible,open,home}:Props){
 const {rail,bus,time}=useTransport(full||visible,full)
 if(!full&&!visible)return null
 const rows=routes.map(r=>({...r,...selectTrain(rail[r.via],time)}))
 const fresh=rows.every(r=>r.fresh&&!rail[r.via]?.error)
 const checked=Math.min(...routes.map(r=>rail[r.via]?.at||0))
 const dated=(t:number)=>date(t)===date(time)?'':date(t)+' '
 if(!full)return <button className="trainMini" onClick={open} aria-label="Open departures">
 <span className="miniTitle"><b>CLJ</b> Next trains <small>{walk/60000} min walk</small></span>
 {rows.map(({name,color,first:f,fresh,via})=><span key={via} style={{color}}>
 <i>»</i>{name}<small>{f?dated(f.at)||(!f.live?'Sched.':''):(fresh?'None':rail[via]?'Offline':'…')}</small><strong>{f?clock(f.at):'--:--'}</strong>
 </span>)}
 </button>
 return <section onPointerMove={pushLetters} className="departures" aria-label="Clapham Junction departures">
 <header>
 <div><div className="railLabel"><b>CLJ</b> DEPARTURES &nbsp; / &nbsp; {walk/60000} MIN WALK TO THE STATION</div>
 <h1><Ink>Clapham Junction</Ink></h1></div>
 <Skyline/>
 <div className="cljClock"><strong>{clock(time)}<em>:{String(new Date(time).getSeconds()).padStart(2,'0')}</em></strong>
 <div><i className={fresh?'current':''}>●</i> {fresh?'Checked '+clock(checked):rows.some(r=>!rail[r.via])?'Checking trains…':'Check rail updates'}</div></div>
 </header>
 <div className="lines">
 {rows.map(({via,color,name,hint,first:f,notice,message},i)=>{
   const delayed=f&&Math.round((f.at-f.plan)/60000)
   return <article key={via} style={{'--route':color} as CSSProperties}>
    <div className="lineTitle"><h2><Ink>{name}</Ink></h2><span>{f?.platform?(f.plannedPlatform?'PF ~':'PF ')+f.platform:'PF —'}</span></div>
    <div className="trainPlace"><Ink>{i===2?hint:f?.place||hint}</Ink></div>
    <Train index={i}/>
    <div className="railTime"><strong><Ink>{f?clock(f.at):'--:--'}</Ink></strong>
      <span>{f&&<>{dated(f.at)}{!f.live?'Scheduled':delayed?((delayed>0?'+':'')+delayed+' min'):'On time'}</>}</span></div>
    <div className="leaveTime"><Ink>{f?leave(f.at,time):message}</Ink></div>
    <div className="following">{f&&f.at-time>=walk+3600000?'Set off '+dated(f.at-walk)+clock(f.at-walk)+(notice.includes('too close')?' · '+notice.slice(0,5)+' too close':''):notice||' '}</div>
   </article>
 })}
 </div>
 <div className="busPanel">
 <h3><Ink>Nearby buses</Ink><small>Walk</small><small>Route</small><small>Destination</small><small>Arrives in</small><small>Leave home</small><small>Following</small></h3>
 {stops.map(([letter,name])=>{
   const feed=bus[letter],ok=feed&&Math.abs(time-feed.at)<100000
   const {walking,first:a,second:b}=selectBus(ok?feed.list:[],letter,time)
   const revision=a?[a.vehicle,a.line,a.place,a.at].join('/'):''
   return <div className="busRow" key={letter}>
   <div className="stopName"><b>{letter}</b><Ink>{name}</Ink></div>
   <small className="walkBus"><Ink>{duration(walking)}</Ink></small>
   {a?<div className="busService" key={revision}>
     <strong><Ink>{a.line}</Ink></strong>
     <div className="towards" title={a.place}><Ink>{a.place}</Ink></div>
     <div className="arrives"><Ink>{duration(a.at-time)}</Ink></div>
     <em className={a.at-time<walking?'missed':''}><Ink>{leave(a.at,time,walking)}</Ink></em>
     <small className="nextBus" title={b?.place}>{b?b.line+' · '+due(b.at,time):'—'}</small>
   </div>:<span className="busEmpty">{!feed?'Checking…':ok?'No arrivals listed':'Offline'}</span>}
   </div>
 })}
 </div>
 <footer><button onClick={home}>[ Back to tree ]</button>
 <span><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">Walk estimates © OpenStreetMap contributors</a> · <a href="https://traini.ac" target="_blank" rel="noreferrer">Trainiac</a> · <a href="https://tfl.gov.uk" target="_blank" rel="noreferrer">Powered by TfL Open Data</a></span></footer>
 </section>
}
