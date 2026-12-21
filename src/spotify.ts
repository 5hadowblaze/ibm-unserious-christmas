import {useEffect,useRef,useState} from 'react'
import {now,key,write,watch,stamp,device,removeOnDisconnect} from './cloud'

export const redirect=location.origin+'/display'
const params=location.pathname==='/display'?new URLSearchParams(location.search):null
// Set the public Spotify client ID at build time or enter it on the display.
export const registered=import.meta.env.VITE_SPOTIFY_CLIENT_ID||''
export const client=registered||localStorage.getItem('record.client')||''
const session='record.session', pending='record.pending'
export async function connectSpotify(id:string){
 const verifier=key()+key(),state=key()
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))
 const challenge=btoa(String.fromCharCode(...new Uint8Array(digest))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 localStorage.setItem('record.client',id)
 sessionStorage.setItem(pending,JSON.stringify({verifier,state,id,at:Date.now()}))
 location.assign('https://accounts.spotify.com/authorize?'+new URLSearchParams({
  client_id:id,response_type:'code',redirect_uri:redirect,state,code_challenge:challenge,code_challenge_method:'S256',
  scope:'user-read-playback-state user-modify-playback-state'
 }))
}
export type Song={connected:boolean,playing:boolean,message:string,title?:string,artist?:string,art?:string,link?:string,ms?:number,length?:number,at:number}
export const empty:Song={connected:false,playing:false,message:'Connect Spotify on the laptop',at:0}
export type Action='previous'|'next'|'play'|'pause'
const valid=(name:string)=>['previous','play','pause','next'].includes(name)
export function requestTrack(action:Action){
 return write('command',{type:'record',action,uid:key(),sender:device,sent:now(),at:stamp()})
}
type Token={access:string,refresh:string,expires:number,id:string}
let auth:Token|null=JSON.parse(sessionStorage.getItem(session)||'null')
let epoch=0,waitUntil=0
function clear(){
 epoch++;auth=null;sessionStorage.removeItem(session);sessionStorage.removeItem(pending)
}
async function exchange(id:string,values:Record<string,string>){
 const n=epoch
 const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams({client_id:id,...values}),signal:AbortSignal.timeout(10000)})
 if(n!==epoch)return
 if(!r.ok){if(r.status===400||r.status===401)clear();throw Error('Sign in to Spotify again.')}
 const t=await r.json()
 if(n!==epoch||!t.access_token)return
 auth={id,access:t.access_token,refresh:t.refresh_token||auth?.refresh,expires:Date.now()+1000*t.expires_in}
 sessionStorage.setItem(session,JSON.stringify(auth))
}
async function authorize(){
 if(!params?.has('state'))return
 const p=JSON.parse(sessionStorage.getItem(pending)||'null')
 const code=params.get('code'),state=params.get('state')
 params.delete('state');params.delete('code')
 sessionStorage.removeItem(pending)
 if(!code||!p||state!==p.state||Date.now()-p.at>600000)throw Error('Connection cancelled. Try again.')
 await exchange(p.id,{grant_type:'authorization_code',code,redirect_uri:redirect,code_verifier:p.verifier})
}
async function api(action?:Action,retry=true):Promise<Partial<Song>>{
 if(!auth)return empty
 if(now()<waitUntil)throw Error('Spotify is busy. Retrying shortly.')
 if(auth.expires<Date.now()+60000)await exchange(auth.id,{grant_type:'refresh_token',refresh_token:auth.refresh})
 if(!auth)return empty
 const r=await fetch('https://api.spotify.com/v1/me/player'+(action?'/'+action:''),{
   method:!action?'GET':action==='next'||action==='previous'?'POST':'PUT',
   headers:{Authorization:'Bearer '+auth.access},signal:AbortSignal.timeout(9000)
 })
 if(r.status===401&&auth){
   if(retry){auth.expires=0;return api(action,false)}
   clear();throw Error('Sign in to Spotify again.')
 }
 if(r.status===429){waitUntil=now()+1000*(Number(r.headers.get('Retry-After'))||30);throw Error('Spotify is busy. Retrying shortly.')}
 if(r.status===403)throw Error('Check Spotify Premium and playback permissions.')
 if(r.status===404||r.status===204&&!action)return {message:'Start a song in Spotify on your chosen speaker.'}
 if(!r.ok)throw Error('Spotify unavailable. Retrying shortly.')
 if(action)return {}
 const d=await r.json(),t=d.item
 if(!t)return {message:'Waiting for the next song…'}
 return {title:t.name,artist:t.artists?.map((a:{name:string})=>a.name).join(', ')||t.show?.name||'Spotify',
  playing:d.is_playing,ms:d.progress_ms||0,length:t.duration_ms,link:t.external_urls?.spotify||'https://open.spotify.com/',
  art:t.album?.images?.[1]?.url||t.images?.[0]?.url}
}
export function useSpotify(linked:boolean){
 const [song,update]=useState(empty)
 const link=useRef(linked);link.current=linked
 const run=useRef<(action?:Action)=>void>(()=>{})
 const disconnect=()=>{clear();update({...empty,at:now()})}
 useEffect(()=>{
   let alive=true,timer=0,busy=false,queued:Action|undefined
   async function load(action?:Action){
     if(!alive)return
     if(busy){if(action)queued=action;return}
     busy=true;clearTimeout(timer)
     const n=epoch
     try{
       const info=await api(action)
       if(alive&&n===epoch&&(!action||info.message))update({...empty,message:'',...info,connected:!!auth,at:now()})
     }catch(e){
       if(alive&&(n===epoch||!auth))update({...empty,connected:!!auth,at:now(),message:e instanceof TypeError?'Check the laptop connection.':(e as Error).message})
     }finally{
       busy=false
       if(alive&&auth){
         const next=queued;queued=undefined
         timer=window.setTimeout(()=>load(next),Math.max(waitUntil-now(),next?250:action?700:5000))
       }
     }
   }
   run.current=load
   authorize().then(()=>load()).catch(e=>{if(alive)update({...empty,message:e.message})})
   const start=now()
   const stop=watch('command',cmd=>{
     if(link.current&&cmd?.type==='record'&&valid(cmd.action)&&cmd.at>=start&&Math.abs(now()-cmd.sent)<5000&&auth)load(cmd.action)
   })
   return ()=>{alive=false;clearTimeout(timer);stop()}
 },[])
 useEffect(()=>{
   if(!linked)return
   const cancel=removeOnDisconnect('playing')
   return ()=>{cancel();void write('playing',null)}
 },[linked])
 useEffect(()=>{
   if(linked)void write('playing',song.connected?JSON.parse(JSON.stringify(song)):null)
 },[song,linked])
 return {song,send:(a:Action)=>run.current(a),disconnect}
}
