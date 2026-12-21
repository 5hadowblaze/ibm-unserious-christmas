// Original 16-bar electric piano waltz, generated locally by Web Audio.
let ctx:AudioContext|undefined,music:GainNode,effects:GainNode,interval:number|undefined
let enabled=false,fx=true,bar=0,next=0
// Device discovery can block the first key press for >100 ms on macOS.
// Prepare a silent graph during display setup. Only a gesture starts audio.
let unlocked=false
export function prepareAudio(){
  if(ctx||typeof AudioContext==='undefined')return
  try{
    const c=ctx=new AudioContext()
    music=c.createGain();effects=c.createGain()
    music.connect(c.destination);effects.connect(c.destination)
    music.gain.value=0;effects.gain.value=fx?.55:0
    if(c.state==='running')void c.suspend().catch(()=>{})
  }catch{ctx=undefined}
}
export function unlock(){
  prepareAudio()
  if(!ctx)return
  if(!unlocked){
    unlocked=true
    void ctx.resume().catch(()=>{})
    if(enabled)play()
  }else if(ctx.state!=='running')void ctx.resume().catch(()=>{})
}
function tone(bus:GainNode,hz:number,time:number,len:number,level:number,wave:OscillatorType='sine',end?:number){
  const c=ctx!,o=c.createOscillator(),g=c.createGain()
  o.type=wave;o.frequency.value=hz
  if(end)o.frequency.exponentialRampToValueAtTime(end,time+len)
  g.gain.setValueAtTime(0,time);g.gain.linearRampToValueAtTime(level,time+.008)
  g.gain.exponentialRampToValueAtTime(.0001,time+len)
  o.connect(g).connect(bus);o.start(time);o.stop(time+len+.02)
}
function noise(time:number,len:number,level:number,freq:number){
  const c=ctx!,o=c.createBufferSource(),filter=c.createBiquadFilter(),g=c.createGain()
  const b=c.createBuffer(1,Math.floor(c.sampleRate*len),c.sampleRate),d=b.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,.8)
  o.buffer=b;filter.type='bandpass';filter.frequency.value=freq;g.gain.value=level
  o.connect(filter).connect(g).connect(effects);o.start(time)
}
const chords=[[38,54,57,61],[35,50,54,57],[31,47,54,57],[33,52,55,59],[42,52,57,61],[35,50,54,62],[40,50,55,59],[33,49,55,59]]
const notes=[[69,73,76],[74,0,71],[69,66,0],[64,69,71],[73,0,69],[66,62,66],[67,71,74],[73,0,64],[66,69,76],[78,0,74],[71,74,78],[76,73,69],[69,0,73],[71,66,62],[64,67,71],[69,67,64]]
const hz=(n:number)=>440*2**((n-69)/12)
function play(){
  if(!ctx||!unlocked||interval)return
  next=ctx.currentTime+.08
  const schedule=()=>{
    if(!ctx||next>ctx.currentTime+.25)return
    const t=next=Math.max(ctx.currentTime+.02,next),b=.53
    const chord=chords[bar%8]
    tone(music,hz(chord[0]),t,2.2,.17)
    for(let i=0;i<3;i++){
      const when=t+i*b,n=notes[bar%16][i]
      if(i>0)chord.slice(1).forEach((v,j)=>tone(music,hz(v),when+j*.019,1.1,.04,'triangle'))
      if(n){tone(music,hz(n),when,1.65,.094);tone(music,hz(n)*2.007,when,.7,.023);tone(music,hz(n)*3.98,when,.32,.016)}
      if(bar%2===0)for(let j=0;j<5;j++)tone(music,3380+j*385,when+.265,.12,.0035)
    }
    bar++;next+=b*3
  }
  schedule();interval=window.setInterval(schedule,125)
}
export function mix(on:boolean,sounds:boolean){
  enabled=on;fx=sounds
  if(ctx){
    const t=ctx.currentTime
    effects.gain.setTargetAtTime(fx?.55:0,t,.035); music.gain.setTargetAtTime(on?.54:0,t,.16)
    if(on)play()
    else{clearInterval(interval);interval=undefined}
  }
}
export function sound(kind:string){
  if(!ctx||!unlocked||!fx)return
  const t=ctx.currentTime
  if(kind==='print'){
    for(let i=0;i<11;i++){noise(t+i*.16,.145,.085,1400);tone(effects,210,t+i*.16,.145,.024,'triangle',320)}
  }else if(kind==='paper')noise(t,.58,.135,4300)
  else if(kind==='shutter'){noise(t,.09,.62,1700);noise(t+.085,.14,.44,3200);tone(effects,330,t,.095,.2,'triangle',80)}
  else if(kind==='tick'||kind==='tap')tone(effects,kind==='tick'?880:1120,t,.155,.14)
  else (kind==='join'?[74,78,81,86]:[59,62,66,69,71,74,78,83]).forEach((n,i)=>{tone(effects,hz(n),t+i*.105,1.7,.09);tone(effects,hz(n)*2.01,t+i*.105,.66,.033)})
}

