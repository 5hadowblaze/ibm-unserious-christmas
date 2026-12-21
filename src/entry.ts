export type Entry={view:'home'|'display'|'remote'|'join'|'strip',token?:string}
export function splitCode(value:string){
 const match=/^([\w-]{16,64})~([a-f0-9]{32})$/.exec(value)
 return match?{room:match[1],token:match[2]}:null
}
export function parseEntry(u:URL):Entry{
 const path=u.pathname.replace(/\/$/,'')
 const h=u.hash.slice(1)
 if(h.startsWith('remote='))return {view:'remote',token:h.slice(7)}
 if(h.startsWith('join='))return {view:'join',token:h.slice(5)}
 if(h.startsWith('strip='))return {view:'strip',token:h.slice(6)}
 if(path==='/host'||h==='remote')return {view:'remote'}
 if(path==='/display'||h==='display')return {view:'display'}
 if(path==='/join'||h==='join')return {view:'join'}
 if(path==='/strip')return {view:'strip'}
 return {view:'home'}
}
export function readEntry():Entry{
 if(location.pathname==='/'&&!location.hash&&history.state?.xmas)return history.state.xmas
 const entry=parseEntry(new URL(location.href))
 history.replaceState({xmas:entry},'','/')
 return entry
}
export function openEntry(entry:Entry){
 history.replaceState({xmas:entry},'','/')
 window.dispatchEvent(new Event('popstate'))
}
