import {MusicRemote} from './Record'
import {Disc3} from 'lucide-react'
import {AsciiView} from './booth/AsciiView'
import {Reflow} from './Reflow'
import {currentTitle,eventTitle} from './event'
import { useEffect,useState } from 'react'
import { Smartphone, Laptop, Camera, PencilLine, Settings2, Image, LogOut, QrCode, Trash2, Download, RotateCcw, ChevronLeft, Check } from 'lucide-react'
import {Countdown} from './booth/art'
import {usePhoneCamera} from './booth/phone'
import { RemoteCapture,initialStatus,type Command } from './booth'
import {Editor,Strip,restoreDesign,clearStripCache,renderStrip,type Design} from './strip'
import {device,unpair,stamp,now,key,patch,write,useGuests,useArchive,useCloud,useTakes,type Settings,type RecordInfo} from './cloud'
import {DownloadButtons,downloadAll,removeSession,useFilm,saveAs,type Film} from './media'
import './booth/remote-theme.css'

const [company,tone,holiday]=eventTitle.split(' ')
function PocketTree(){
 const rows=['+','+*#*+','*','VxV','v@Vxv','XvVx**V','vx**VvX+V','V*XxvV@xvxV',
   'xvV@Vxv*+**Vx','vXVv***XxVvxV+v','X**xvVxvV@XvVxvVv','vVxXv+VvxVvv***xV@v','HHH','HHH']
 return <div className="pocketTree" aria-hidden="true">{rows.map((row,i)=>
   <div key={i}>{row.split(/([*#+]+|@|H+)/).filter(Boolean).map((piece,j)=>
     <span key={j} className={piece==='@'?'berry':/^[*#+]/.test(piece)?'bulb':piece[0]==='H'?'bark':''}>{piece}</span>)}</div>)}
 </div>
}
function set(name:string,v:any){return write('settings/'+name,v)}
function SettingsPanel({s,film}:{s:Settings,film:Film}){
 const guests=useGuests(s.invite),archive=useArchive()
 const [msg,say]=useState(''),[title,name]=useState(currentTitle(s.title)),[date,when]=useState(s.date),[busy,lock]=useState(false)
 async function erase(){
   if(!confirm('Permanently delete all guests, photos, edits and download links? This will also close submissions.'))return
   if(prompt('Type DELETE to confirm permanent removal.')!=='DELETE')return
   await patch({archive:null,modified:null,shares:null,takes:null,designs:null,guests:null,sid:key(),displayShare:null,'settings/open':false,'settings/scene':'tree'})
   clearStripCache();say('Event photos and wishes deleted.')
 }
 return <section className="config">
 <h2>Evening settings</h2>
 {([['music','Instrumental music'],['effects','Sound effects'],['open','Accept baubles']] as const).map(([field,label])=>
 <label className="toggle" key={field}>{label}<input type="checkbox" checked={s[field]} onChange={()=>set(field,!s[field])}/></label>)}
 <label className="toggle">Show next trains<input type="checkbox" checked={s.showTrains!==false} onChange={e=>set('showTrains',e.target.checked)}/></label>
 <label className="toggle">Show code box on tree<input type="checkbox" checked={s.showEditor!==false} onChange={()=>set('showEditor',s.showEditor===false)}/></label>
 <label className="toggle">Show QR codes on tree<input type="checkbox" checked={s.showCodes!==false} onChange={e=>set('showCodes',e.target.checked)}/></label>
 <p>On the laptop, press C for the code box and Q for the guest QR code. People with the link can still join while the code is hidden.</p>
 <p>Press F for fullscreen and sound. Press P for the phone pairing QR.</p>
 {msg&&<p role="status">{msg}</p>}
 <h3>Print settings</h3>
 <label>Event name<input value={title} maxLength={42} onChange={e=>name(e.target.value)}/></label>
 <label>Caption or date<input value={date} maxLength={36} onChange={e=>when(e.target.value)}/></label>
 <button className="solid" onClick={()=>{patch({'settings/title':title,'settings/date':date});film.edit({...film.design,title,date})}}>Update captions</button>
 <label>New download links last<select value={s.hours} onChange={e=>set('hours',+e.target.value)}>{[1,6,24,72,168].map(n=><option key={n} value={n}>{n} hours</option>)}</select></label>
 <h3>Baubles · {guests.length}</h3>
 {guests.map(g=><div key={g.id} className="line"><img alt="" src={g.photo}/><span><b>{g.name}</b><br/>{g.message}</span><button aria-label={'Remove '+g.name} className="bare" onClick={()=>{if(confirm('Remove this wish and portrait?'))write('guests/'+s.invite+'/'+g.id,null)}}><Trash2/></button></div>)}
 <h3>Event data</h3>
 <label>Keep wishes and photos for<select value={s.days} onChange={e=>set('days',+e.target.value)}>{[1,7,14,30,90].map(n=><option value={n} key={n}>{n} days</option>)}</select></label>
 <p>Old files are removed while your display or remote is running. Download links expire even if both are offline.</p>
 <button className="solid" disabled={busy} onClick={async()=>{lock(true);try{await downloadAll(archive,guests,film.sid,s.invite)}catch{alert('Export interrupted. Reconnect and retry.')}finally{lock(false)}}}><Download/>{busy?'Preparing archive…':'Export all photos & wishes'}</button>
 <button className="outline danger" disabled={busy} onClick={erase}><Trash2/>Delete event data</button>
 <button className="bare" onClick={()=>{void unpair().catch(()=>alert('Check your connection and try again.'))}}><LogOut/>Disconnect phone</button>
 </section>
}
function Archived({r,s,film,back}:{r:RecordInfo,s:Settings,film:Film,back:()=>void}){
 const p=useTakes(r.id),raw=useCloud<Design|null>('designs/'+r.id,null)
 const d=restoreDesign(raw,r.title,s.date)
 const [data,setData]=useState('')
 useEffect(()=>{if(p.every(Boolean))renderStrip(d,p).then(c=>setData(c.toDataURL('image/jpeg',.95)))},[p,raw])
 return <section><button className="bare" onClick={back}><ChevronLeft/>All strips</button>
 <Strip design={d} photos={p} className="proof"/>
 {data&&<DownloadButtons photo={data}/>}
 <h3>Original photos</h3><div className="originals">{p.map((src,i)=>src&&<button key={i} onClick={()=>saveAs(src,'Photo-'+(i+1)+'.jpg')}><img src={src} alt={'Download photo '+(i+1)}/><Download/></button>)}</div>
 <button className="outline" onClick={()=>{patch({sid:r.id,'settings/scene':'booth',displayShare:null});back()}}>Reopen on display</button>
 {r.token&&r.expires>now()&&<button className="outline" onClick={()=>patch({['shares/'+r.token]:null,['archive/'+r.id+'/expires']:0,displayShare:null})}>Revoke download link</button>}
 <button className="bare danger" onClick={async()=>{if(confirm('Delete this strip, its originals and its download link?')){await removeSession(r,film.sid);back()}}}><Trash2/>Delete strip</button>
 </section>
}
function Album({s,film}:{s:Settings,film:Film}){
 const entries=useArchive(),[selected,select]=useState('')
 const r=entries.find(t=>t.id===selected)
 return <><Reflow scene={r?'detail':'album'} duration={420}/>{r?<Archived r={r} s={s} film={film} back={()=>select('')}/>:<section><h2>Private album</h2>
 {!entries.length&&<p>Each finished set of four will appear here.</p>}
 {entries.map(item=><button key={item.id} className="line" onClick={()=>select(item.id)}>
 {item.thumb?<img src={item.thumb} alt=""/>:<Image/>}<span>{item.title}<br/><small>{new Date(item.at).toLocaleString()}</small></span><ChevronLeft style={{transform:'rotate(180deg)'}}/></button>)}</section>}</>
}
function Proof({film}:{film:Film}){
 const [data,save]=useState('')
 useEffect(()=>{let live=true;save('')
 const timer=setTimeout(()=>renderStrip(film.design,film.photos).then(c=>{if(live)save(c.toDataURL('image/jpeg',.95))}),350)
 return()=>{live=false;clearTimeout(timer)}},[film.design,film.photos])
 const share=useCloud<{token:string,sid:string,expires:number}|null>('displayShare',null)
 const issued=share&&share.sid===film.sid&&share.expires>now()&&share.token===film.result?.token
 return <>{data&&<DownloadButtons photo={data}/>}
 <button className="outline" disabled={film.saving||!film.result} onClick={()=>issued?write('displayShare',null):film.publish(true,false)}><QrCode/>{film.saving?'Developing…':issued?'Hide download QR':'Show download QR on TV'}</button></>
}
export function Remote({s,online,paired}:{s:Settings,online:boolean,paired:boolean}){
 const [tab,show]=useState(0)
 const film=useFilm(s)
 const state=useCloud('status',{...initialStatus,active:false})
 const isBooth=s.scene==='booth',ready=online&&paired&&state.active&&isBooth
 const phone=usePhoneCamera(ready,tab===0,film)
 const status=phone.selected?phone.status:{...initialStatus,...state}
 const complete=film.photos.every(Boolean),busy=['shooting','printing'].includes(status.stage)
 function send(cmd:Command|{type:'tap'}){
   if(phone.selected&&cmd.type!=='tap'){phone.send(cmd);return}
   if(ready)void write('command',{...cmd,uid:key(),sender:device,sent:now(),at:stamp()}).catch(()=>alert('Reconnect the remote and try again.'))
 }
 const tabs=['Camera','Edit','Album','Settings','Music']
 return <main className="remote"><div className="desk">
 <Reflow scene={tab?'tab'+tab:!isBooth?s.scene:!ready?'connect':(phone.selected?'phone':'laptop')+(status.stage==='shooting'?'camera':status.stage)} duration={460}/>
 <header><b><span>{company}</span> {tone} <i>{holiday}</i></b><small className={online&&paired?'on':''}>{!online?'Reconnecting':paired?'Paired':'No display'}</small></header>
 <nav>{[Camera,PencilLine,Image,Settings2,Disc3].map((Icon,i)=><button key={i} disabled={busy&&phone.selected&&i!==tab} aria-pressed={i===tab} onClick={()=>{show(i);window.scrollTo(0,0)}}><Icon/>{tabs[i]}</button>)}</nav>
 {tab===0&&<section className="capturePanel">
 {s.scene!=='player'&&<div className="selector">{['Tree','Booth','Trains'].map((name,i)=><button key={name} disabled={!online||busy} aria-pressed={s.scene===name.toLowerCase()} onClick={()=>set('scene',name.toLowerCase())}>{name}</button>)}</div>}
 {!paired?<><PocketTree/><h2>Waiting for your TV</h2><p>Reopen the tree in the same laptop browser you paired with this phone.</p></>:
 s.scene==='trains'?<><h2>Clapham Junction</h2><p>Departures are on the TV. The leave times include a sample walking time to the station.</p><button className="bare" onClick={()=>set('showTrains',s.showTrains===false)}>{s.showTrains===false?'Show':'Hide'} next trains on tree</button></>:s.scene==='player'?<MusicRemote s={s} disabled={!online||busy}/>:!isBooth?<><PocketTree/><h2>The tree is live</h2><p>Switch to the booth when everyone’s ready for a picture.</p><button className="solid" disabled={!online} onClick={()=>set('scene','booth')}><Camera/>Open photo booth</button></>:!ready?<p>Connecting to the booth…</p>:
 <>
 <div className="cameraSource" role="group" aria-label="Camera source">
   <button aria-pressed={!phone.selected} disabled={busy} onClick={()=>phone.choose(false)}><Laptop/>Laptop camera</button>
   <button aria-pressed={phone.selected} disabled={busy} onClick={()=>phone.choose(true)}><Smartphone/>Phone camera</button>
 </div>
 {phone.selected&&<div className="pb-remote phoneFrame">
   {status.stage!=='printing'&&<div className="lensChoice" role="group" aria-label="Phone lens">
     {(['user','environment'] as const).map(facing=><button key={facing} disabled={busy} aria-pressed={status.facing===facing}
       onClick={()=>phone.send({type:'lens',facing})}>{facing==='user'?'Front camera':'Rear camera'}</button>)}
   </div>}
   <div className="pb-view" hidden={status.stage!=='camera'&&status.stage!=='shooting'}>
     <video ref={phone.player} aria-label="Phone camera preview" muted playsInline autoPlay className={status.mirrored?'pb-mirror':''}/>
     {film.design.look==='Colour ASCII'&&status.ready&&<AsciiView player={phone.player} design={film.design} mirror={status.mirrored}/>}
     {!status.ready&&<div className="pb-waking">Opening camera…</div>}
     {status.stage==='shooting'&&<span className="phoneShot" aria-live="polite">Shot {status.index+1} of 4</span>}
     {status.stage==='shooting'&&<Countdown seconds={status.countdown} index={status.index}/>}
   </div>
 </div>}
 <RemoteCapture design={film.design} toggleAscii={film.toggleAscii} phone={phone.selected} status={status} photos={film.photos} send={send}/>
 {phone.selected&&status.stage==='camera'&&status.ready&&<p className="phoneTip">Keep this screen open. Turn your phone sideways for group shots.</p>}
 {complete&&!busy&&<><button className="solid" onClick={()=>show(1)}><PencilLine/>Edit strip</button><Proof film={film}/><button className="bare" onClick={()=>send({type:'new'})}><RotateCcw/>New strip</button></>}</>}
 </section>}
 {tab===1&&<section className="remoteEdit">
 <Editor key={film.sid} design={film.design} photos={film.photos} onChange={film.edit} onSound={()=>send({type:'tap'})}/>
 {complete&&!busy&&<Proof film={film}/>}<button className="bare" onClick={()=>show(0)}><Check/>Done</button>
 </section>}
 {tab===2&&<Album s={s} film={film}/>}
 {tab===4&&<MusicRemote s={s} disabled={!paired||!online||busy}/>}
 {tab===3&&<SettingsPanel s={s} film={film}/>}
 </div></main>
}

