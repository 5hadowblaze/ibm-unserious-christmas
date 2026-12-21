// Live Firebase rules checks. Only fresh anonymous identities and their empty
// room and pairing paths are touched. Never log links, tokens or response bodies.
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'

const config = JSON.parse(readFileSync(new URL('../src/firebase.json', import.meta.url), 'utf8'))
const endpoint = new URL(config.databaseURL)
if(endpoint.protocol!=='https:' || !/\.(?:firebasedatabase\.app|firebaseio\.com)$/.test(endpoint.hostname)) throw Error('Expected a Firebase RTDB target')
if(!endpoint.hostname.startsWith(config.projectId+'-')) throw Error('Incorrect project')
const fixture = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAAQABAAD//gAPTGF2YzYxLjMuMTAwAP/bAEMACAYGBwYHCAgICAgICQkJCgoKCQkJCQoKCgoKCgwMDAoKCgoKCgoMDAwMDQ4NDQ0MDQ4ODw8PEhIRERUVFRkZH//EAHIAAQEBAAAAAAAAAAAAAAAAAAAGBwEBAQEBAAAAAAAAAAAAAAAAAgAEBRAAAQMDAgQGAwEAAAAAAAAAAwACAQUEEQYSIRMHMpNUdRTUtDYXQTERAAICAQUBAQEBAAAAAAAAAAECAxEAQVExEgQhsYFh/8AAEQgAQABAAwEiAAIRAAMRAP/aAAwDAQACEQMRAD8Ay9ERHOdhEVl00oVN1BWbi2qIPcBZYEM1nMMPBGnA2HbgvG7te6MTOOP+IyOIlLG6G3+mscMTTSBFoE3zx8F6XkaisupdCpun6zb21OB7cL7AZnM5hiZI452y7cZ5HdrGxiJxw/xRqo3EqhhdHf8Aw1lNE0MhRqJFccfRetYRESwYRFZULppWdQU0FRtrinMCfmbGmLcNJHLK8U7oZbEb3MmYw6eGEXkWIWxoXXBP5jihkmbqg7EC+QPn9IyNWh9G/wAhu/SzfatU/TeofN0nxrv4aqtA6Bqulaqe8vD2JBksyAiLch3P3uMF8TMEAKNuBz/c5xwWb0eiJ4mVWsmtG3G4zb4/HPFOjulKO1nsp5UjQ3kr1k/IbT0sP2rpZ4tt19oGq6qqoLyzPYjGOzGCYuCHa/e0xnzMQMBY24JH9znPBSv6b1D5uk+Nd/DV5/REkSqzURejbnYZezxzyzu6JanrR7KOFA1N5niKyrvTSs6fpp6jc3FOeEHL3tCW4cSeYVgo2w+2G3ufEzl0cMqNWlJFlFqbF1wR+5ilhkhbq46ki+Qfn8JwrKhdS6zp+mgp1tb054QczY4wrhxJ5hXlndLLkbe58xGGxwwo1FPGsophYu+SPzKKaSFuyHqSK4B+f0HND/cmofKUnwbv5iqtA6+quqqqezvAWIxjsyHibcZ2v3tMFkRMkOWNuCT/ADOccViS0Po3+Q3fpZvtWqzejzxJEzKtEVq243ObfH7J5Z0R3tT2sdVHCk6C8qtfa+qulaqCzswWJBksxnmbgZ3P3uMZkxEjOKNuBx/M5zxUr+5NQ+UpPg3fzE6yfkNp6WH7V0s8V5/PE8Ssy2TerbnY5ez2TxTuiPSjrQ6qeVB1F5ZV3qXWdQU09OubenMCfl73BFcNJHLKwsbZfckb3MiJy2eGVGoi0pGsQpRQu+Sf3MUs0kzdnPYgVwB8/gGEREsGFZdNK7TdP1m4uaif24X2BAtfyzEyRxwOhu0LCO7WOnMxjh/qjURkQSqVN0dv8N44ZWhkDrRIvnj6K0rLLqXXabqCs29zTj+4CywGFz+WYeCNOd0t2mYN3a9s5iMcf9UaiKjQRKFF0N/9N5TStNIXagTXHHwVreEREsGf/9k='
const fresh=()=>randomUUID().replaceAll('-','')
const accounts=[]
const disposable=[]
let count=0

function check(ok,label){
  if(!ok)throw Error(label)
  console.log('PASS',label)
  count++
}
async function request(url,options={}){
  try{
    const r=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(12000)})
    return {status:r.status,value:await r.json()}
  }catch{throw Error('Firebase network request failed')}
}
async function auth(action,body) {
  const r=await request('https://identitytoolkit.googleapis.com/v1/accounts:'+action+'?key='+config.apiKey,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  })
  if(r.status!==200)throw Error('Firebase '+action+' failed ('+r.status+')')
  return r.value
}
async function db(identity,path,method='GET',data){
  const url=new URL(path+'.json',endpoint)
  if(identity)url.searchParams.set('auth',identity.idToken)
  return request(url,{method, headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
}
function denied(r,label){
  check((r.status===401||r.status===403)&&/permission denied/i.test(String(r.value?.error)),label)
}
const stamp={'.sv':'timestamp'}
const payload={name:'Test guest',message:'Synthetic guest check',photo:fixture,at:stamp}

async function anonymous() {
  const account=await auth('signUp',{returnSecureToken:true})
  if(!account?.idToken)throw Error('Missing anonymous identity')
  accounts.push(account)
  if(!/^[a-zA-Z0-9_-]{20,64}$/.test(account.localId))throw Error('Unexpected identity format')
  return account
}
async function emptyScope(owner) {
  const room='rooms/'+owner.localId, pair='pairing/'+owner.localId
  for(const path of [room,pair]){
    const before=await db(owner,path)
    if(before.status!==200||before.value!==null)throw Error('Expected a readable and empty test scope')
    disposable.push({owner,path})
  }
  return {room,pair}
}
async function cleanup(){
  // Try every removal even if another failed. Never delete an unverified scope.
  const removed=await Promise.allSettled(disposable.map(async ({owner,path})=>{
    const r=await db(owner,path,'DELETE')
    if(r.status!==200)return false
    const after=await db(owner,path)
    return after.status===200&&after.value===null
  }))
  const identities=await Promise.allSettled(accounts.map(({idToken})=>auth('delete',{idToken})))
  check(removed.every(r=>r.status==='fulfilled'&&r.value),'All test rooms and pairings confirmed empty')
  check(identities.every(r=>r.status==='fulfilled'),'Removed disposable accounts')
}
async function run(){
  const display=await anonymous(),phone=await anonymous(),guest=await anonymous()
  if(new Set(accounts.map(a=>a.localId)).size!==accounts.length)throw Error('Expected distinct identities')
  const {room,pair}=await emptyScope(display)
  const other=await emptyScope(guest)
  const invite=fresh(),sid=fresh()
  const initial={settings:{invite,open:true,scene:'tree'},sid,modified:{[sid]:stamp}}
  const start=await db(display,room,'PUT',initial)
  check(start.status===200,'Display creates its own room')
  const epoch=start.value.modified[sid]
  if(!Number.isFinite(epoch))throw Error('Missing server clock')
  const base=Date.now()
  const now=()=>epoch+Date.now()-base
  const second=await db(guest,other.room,'PUT',{settings:{invite:fresh(),open:true,scene:'tree'},sid:fresh()})
  check(second.status===200,'A second display owns an independent room')
  denied(await db(null,room+'/settings'),'Unauthenticated settings read denied')
  denied(await db(phone,room),'Unpaired phone cannot access the display')
  denied(await db(phone,room+'/settings/scene','PUT','booth'),'Unpaired phone cannot switch scenes')
  denied(await db(display,other.room),'Displays cannot read another room')
  denied(await db(guest,room+'/settings/scene','PUT','booth'),'Displays cannot control another room')
  for(const path of ['settings','guests/'+invite,'archive','takes','leases','command','shares']){
    denied(await db(guest,room+'/'+path),'Guest cannot read '+path.split('/')[0])
  }
  const claim=(identity,proof,uid=identity.localId)=>db(identity,pair,'PUT',{phone:uid,proof})
  const issue=async (ticket,duration=120000)=>{
    const result=await db(display,pair,'PUT',{ticket,until:now()+duration})
    check(result.status===200,'Display issues a temporary ticket')
  }
  const expiredTicket=fresh()
  await issue(expiredTicket,2200)
  await wait(2600)
  denied(await claim(phone,expiredTicket),'Expired QR cannot pair a phone')
  const ticket=fresh()
  await issue(ticket)
  denied(await db(null,pair),'Anonymous visitor cannot see ticket')
  denied(await db(guest,pair),'Guest cannot read the current QR ticket')
  denied(await db(guest,pair,'PUT',{ticket:fresh(),until:now()+50000}),'Guest cannot issue a QR for the display')
  denied(await claim(phone,fresh()),'Incorrect ticket cannot pair a phone')
  denied(await claim(phone,ticket,guest.localId),'Phone cannot claim for another identity')
  check((await claim(phone,ticket)).status===200,'First scan pairs the phone')
  check((await db(phone,pair)).value?.phone===phone.localId,'Paired phone can verify its connection')
  denied(await claim(guest,ticket),'Another phone cannot reuse the scanned QR')
  denied(await db(guest,pair,'DELETE'),'Guest cannot revoke the paired phone')
  check((await db(phone,room+'/settings')).value?.invite===invite,'Paired phone reads its room')
  denied(await db(phone,other.room),'Pairing cannot read other displays')
  denied(await db(phone,other.room+'/settings/scene','PUT','booth'),'Pairing cannot control other displays')
  check((await db(phone,room+'/settings/scene','PUT','booth')).status===200,'Phone can switch its display into the booth')
  check((await db(display,room+'/settings/scene')).value==='booth','Display receives the scene change')

  const lease=room+'/leases/remote',sender=fresh()
  const cmd={type:'tap',sender,uid:fresh(),at:stamp,sent:now()}
  const command=(who,fields={})=>db(who,room+'/command','PUT',{...cmd,...fields})
  denied(await db(guest,lease,'PUT',{id:sender,until:now()+30000}),'Guest cannot claim a controller lease')
  denied(await command(phone),'Command requires a controller lease')
  check((await db(phone,lease,'PUT',{id:sender,until:now()+30000})).status===200,'Paired phone acquires its lease')
  denied(await command(guest),'Guest cannot send commands with the lease ID')
  denied(await command(phone,{sender:fresh()}),'Different controller cannot send commands')
  denied(await command(phone,{at:1}),'Old controller timestamp rejected')
  check((await command(phone)).status===200,'Active paired controller command accepted')
  check((await db(display,lease,'PUT',{id:sender,until:now()-10000})).status===200,'Display records expired lease')
  denied(await command(phone),'Expired controller lease rejected')

  const mine=room+'/guests/'+invite+'/'+guest.localId
  const wrong=room+'/guests/'+fresh()+'/'+guest.localId
  const foreign=room+'/guests/'+invite+'/'+phone.localId
  denied(await db(null,mine,'PUT',payload),'Unauthenticated guest submission denied')
  denied(await db(guest,wrong,'PUT',payload),'Wrong invite rejected')
  denied(await db(guest,foreign,'PUT',payload),'Submission for another user rejected')
  for(const [label,change] of [
    ['Empty name',{name:''}],['Markup',{message:'<b>test</b>'}],['Long message',{message:'a'.repeat(121)}],
    ['Malformed image',{photo:'invalid'}],['Missing image',{photo:null}],['Oversized image',{photo:fixture+'A'.repeat(155001)}],
    ['Client timestamp',{at:1}],['Unexpected field',{isHost:true}]
  ])denied(await db(guest,mine,'PUT',{...payload,...change}),label+' rejected')
  check((await db(guest,mine,'PUT',payload)).status===200,'Valid JPEG guest submission accepted')
  denied(await db(guest,mine,'PUT',{...payload,message:'Rate limit test'}),'Immediate resubmission denied')
  const stored=await db(display,mine)
  check(stored.value?.photo===fixture&&stored.value?.message===payload.message,'Display receives photo and message')
  check((await db(phone,mine)).value?.photo===fixture,'Paired phone can moderate the submission')
  const share=room+'/shares/'+fresh(),expired=room+'/shares/'+fresh()
  denied(await db(guest,share,'PUT',{image:fixture,expires:now()+60000}),'Guest cannot publish a download')
  check((await db(phone,share,'PUT',{image:fixture,expires:now()+120000})).status===200,'Phone publishes a strip')
  check((await db(display,expired,'PUT',{image:fixture,expires:now()-5000})).status===200,'Display can store a past expiry')
  check((await db(null,share)).value?.image===fixture,'Active download accessible by exact link')
  denied(await db(null,expired),'Expired public download denied')
  denied(await db(guest,expired),'Expired guest download denied')
  denied(await db(null,room+'/shares'),'Download list unavailable')
  check((await db(phone,share,'DELETE')).status===200,'Phone can revoke its shared strip')
  denied(await db(null,share),'Revoked strip denied')
  check((await db(display,pair,'DELETE')).status===200,'Display disconnects its phone')
  denied(await db(phone,pair),'Revoked phone cannot read pairing')
  denied(await db(phone,mine),'Revoked phone cannot see photos')
  denied(await db(phone,room+'/settings/scene','PUT','tree'),'Revoked phone cannot control display')
  denied(await claim(phone,ticket),'Revoked ticket cannot be reused')
  const updated=fresh()
  await issue(updated)
  check((await claim(phone,updated)).status===200,'A fresh QR can reconnect')
  check((await db(phone,pair,'DELETE')).status===200,'Paired phone can disconnect')
  denied(await db(phone,room),'Disconnected phone loses room access')
}
try{
  try{await run()}finally{await cleanup()}
  console.log(count+' live rules checks passed')
}catch(e){console.error('FAIL',e.message);process.exitCode=1}
