import {Reflow} from './Reflow'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/caveat/latin-400.css'
import '@fontsource/caveat/latin-600.css'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-600.css'
import '@fontsource/cormorant-garamond/latin-600-italic.css'
import '@fontsource/cormorant-garamond/latin-700.css'
import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {X} from 'lucide-react'
import {GuestPage,Ornament} from './Guest'
import {prepareAudio} from './sound'
import {Display} from './Display'
import {Remote} from './Remote'
import {PrintPage} from './media'
import {Scan} from './Scan'
import {readEntry,type Entry} from './entry'
import {connect,remembered,forget,observePair,useLease,useCloud,initializeParty,type Settings} from './cloud'
import {clearStripCache} from './strip'
import './style.css'

function Loading({phone}:{phone:boolean}){
 return <main className="winterLoad" role="status"><span aria-hidden="true">✳</span>{phone?'Pairing your phone…':'Lighting the tree…'}</main>
}
function Party({phone}:{phone:boolean}){
 const l=useLease(phone?'remote':'display')
 const s=useCloud<Settings|null>('settings',null)
 const [ready,mark]=useState(false)
 const [slow,warn]=useState(false)
 useEffect(()=>{
   if(ready)return
   const timer=setTimeout(()=>warn(true),18000)
   return()=>clearTimeout(timer)
 },[ready])
 useEffect(()=>{
   if(!s||!l.mine||!l.online)return
   let live=true
   const init=()=>initializeParty(s).then(()=>{if(live)mark(true)}).catch(()=>{})
   init()
   const i=setInterval(init,ready?1800000:8000)
   return()=>{live=false;clearInterval(i)}
 },[s?.days,s?.invite,l.mine,l.online,ready])
 if(l.lost)return <main className="station"><div className="card guest"><Ornament/><h1>Already open</h1><p>This {phone?'remote':'tree'} is open in another tab.</p><button className="solid" onClick={l.take}>Use this {phone?'phone':'display'}</button></div></main>
 if(!ready&&slow)return <main className="station"><div className="card guest"><Ornament/><h1>Still connecting</h1><p>Check your internet connection and try again.</p><button className="solid" onClick={()=>location.reload()}>Try again</button></div></main>
 if(!l.mine||!s||!ready)return <Loading phone={phone}/>
 return phone?<Remote s={s} online={l.online} paired={l.other}/>:<Display s={s}/>
}
function Session({entry}:{entry:Entry}){
 const [phone]=useState(()=>entry.view==='remote'||(entry.view==='home'&&!!remembered()))
 const [status,show]=useState<'start'|'ready'|'scan'|'error'>('start')
 useEffect(()=>{
   let live=true
   let stop:(()=>void)|undefined
   const timeout=setTimeout(()=>{if(live)show('error')},16000)
   if(!phone)prepareAudio()
   connect(phone,entry.token||'').then(()=>{
     clearTimeout(timeout)
     if(!live)return
     if(phone){
       history.replaceState({xmas:{view:'remote'}},'','/')
       stop=observePair(()=>{
         if(!live)return
         forget();clearStripCache();show('scan')
       })
     }
     show('ready')
   }).catch(e=>{clearTimeout(timeout);if(live)show(e.message==='Scan'?'scan':'error')})
   return()=>{live=false;stop?.();clearTimeout(timeout)}
 },[])
 if(status==='ready')return <Party phone={phone}/>
 if(status==='start')return <Loading phone={phone}/>
 const scan=status==='scan'
 return <main className="station"><section className="card guest"><Ornament/>
 <h1>{scan?'Scan a fresh QR':'Let’s reconnect'}</h1>
 <p>{scan?'On the laptop, click the tree and scan “Control the booth” with your phone. If the code is hidden, press P on the laptop.':'Check your internet connection and try again.'}</p>
 {!scan&&<button className="solid" onClick={()=>location.reload()}>Try again</button>}
 <button className="bare" onClick={()=>{forget();location.replace('/')}}>Open my own tree</button></section></main>
}
function App(){
 const [entry,setEntry]=useState(readEntry)
 useEffect(()=>{
   function sync(){
     const next=readEntry()
     if(next.view==='remote'||next.view==='display'||next.view==='home'){location.reload();return}
     setEntry(next);window.scrollTo(0,0)
   }
   window.addEventListener('popstate',sync);window.addEventListener('hashchange',sync)
   return()=>{window.removeEventListener('popstate',sync);window.removeEventListener('hashchange',sync)}
 },[])
 const {view,token=''}=entry
 return <><Reflow scene={view}/>{view==='join'||view==='strip'?<div className="siteLayer">
  <button className="exitLayer" aria-label="Back to tree" onClick={()=>{history.replaceState(null,'','/');setEntry({view:'home'})}}><X/></button>
  {view==='strip'?<PrintPage token={token}/>:token?<GuestPage key={token} invite={token}/>:<Scan/>}
 </div>:<Session entry={entry}/>}</>
}
createRoot(document.getElementById('root')!).render(<App/>)
