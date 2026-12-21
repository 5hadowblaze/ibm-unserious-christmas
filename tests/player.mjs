import jsQR from 'jsqr'
import {PNG} from 'pngjs'
import {chromium,webkit} from 'playwright'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
if(process.env.LIVE_REHEARSAL!=='yes')throw Error('Fresh test rooms only')
const site=process.env.SITE||'http://127.0.0.1:5173'
const mobile=process.env.PHONE_WEBKIT==='yes'
const browser=await chromium.launch({args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const phone=mobile?await webkit.launch():browser
const out='output/playwright/player/'+(mobile?'phone':'laptop')
mkdirSync(out,{recursive:true})
const tv=await browser.newPage({viewport:{width:1920,height:1080}})
const remote=await phone.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
const btn=(p,name)=>p.getByRole('button',{name,exact:true}).first()
async function qr(name){
 const img=tv.getByAltText(name+' QR')
 await img.waitFor()
 const png=PNG.sync.read(await img.screenshot())
 const link=jsQR(new Uint8ClampedArray(png.data),png.width,png.height)?.data
 assert(link?.startsWith(new URL(site).origin+'/#'))
 return link
}
let playing=true,commands=[],tokens=0
const errors=[]
for(const p of [tv,remote]){p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(18000)}
await tv.route('https://accounts.spotify.com/authorize**',route=>{
 const q=new URL(route.request().url()).searchParams
 assert(q.get('code_challenge')&&q.get('code_challenge_method')==='S256')
 return route.fulfill({status:302,headers:{Location:q.get('redirect_uri')+'?code=test&state='+q.get('state')}})
})
await tv.route('https://accounts.spotify.com/api/token',r=>{
 const params=new URLSearchParams(r.request().postData())
 assert(params.get(tokens?'refresh_token':'code_verifier'))
 tokens++
 return r.fulfill({json:{access_token:'mock'+tokens,refresh_token:'mockrefresh',expires_in:tokens===1?12:3600}})
})
await tv.route('https://api.spotify.com/**',r=>{
 const req=r.request(),act=req.url().split('/').pop()
 if(req.method()==='GET')return r.fulfill({json:{is_playing:playing,progress_ms:65000,item:{name:'Winter Lights',artists:[{name:'The Snowflakes'}],duration_ms:241000,external_urls:{spotify:'https://open.spotify.com/'}}}})
 commands.push(act)
 if(act==='play'||act==='pause')playing=act==='play'
 return r.fulfill({status:204})
})
try{
 await tv.goto(site)
 await btn(tv,'Open Spotify player').click()
 await tv.locator('.deck').waitFor()
 await tv.waitForTimeout(1750)
 await tv.screenshot({path:out+'/setup.png'})
 const id=tv.getByLabel('Spotify Client ID')
 if(process.env.VITE_SPOTIFY_CLIENT_ID)assert.equal(await id.count(),0)
 if(await id.count())await id.fill('a'.repeat(32))
 await btn(tv,'Connect Spotify').click()
 await tv.getByText('Winter Lights').waitFor()
 assert.equal(tokens,2)
 await tv.waitForTimeout(500)
 await tv.screenshot({path:out+'/full.png'})
 await tv.keyboard.press('p')
 await remote.goto(await qr('Control the booth'))
 await btn(remote,'Music').click()
 await remote.getByText('Winter Lights').waitFor()
 await remote.waitForTimeout(700)
 await remote.screenshot({path:out+'/phone.png'})
 for(const act of ['pause','play','previous','next']){
   await btn(remote,'Spotify '+act).click()
   for(let j=0;j<40&&commands.at(-1)!==act;j++)await tv.waitForTimeout(150)
   assert.equal(commands.at(-1),act)
 }
 await btn(remote,'Tree').click()
 await tv.locator('.little').waitFor()
 await tv.waitForTimeout(2000)
 await tv.screenshot({path:out+'/tree.png'})
 await tv.keyboard.press('m')
 await tv.locator('.little').waitFor({state:'detached'})
 await tv.keyboard.press('ArrowRight')
 await tv.locator('.sky.inBooth').waitFor()
 await tv.keyboard.press('ArrowLeft')
 await tv.locator('.treeTap').waitFor()
 await tv.keyboard.press('ArrowLeft')
 await btn(tv,'Disconnect Spotify').click()
 await remote.getByText('Connect Spotify on the laptop').waitFor()
 assert.deepEqual(errors,[])
 console.log('PASS',commands,tokens)
}finally{
 console.log(errors,commands,tokens,(await tv.locator('body').innerText()).slice(0,165))
 if(mobile)await phone.close()
 await browser.close()
}
