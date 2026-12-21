import {letterName} from './name'
import {period,finale} from './greeting'
import { clamp, Ink, mix, ramp, surface, TAU, type Ctx } from './ink'
import { angularVelocity, growAt, radiusAt, tilt } from './pine'

export type Guest = { id:string; name:string; message:string; photo:string }
type Ornament = { id:string; photo:string; name:string; label?:HTMLCanvasElement; globe?:HTMLCanvasElement; angle:number; y:number; slot:number; arrival:number; seed:number }
const radii = [4,6,8,10,12,14]
const tiers = [3,1,4,2,5,0]

// Render each portrait only once. A curved edge, reflection, bezel and a
// second partial arc inside the glass keep a bright face legible at distance.
function prepare(picture: string, ready: (globe: HTMLCanvasElement)=>void) {
  const photo = new Image()
  photo.onload = () => {
    const c = surface(450,510)
    c.translate(225,285)
    c.scale(2,2)
    const d = Math.min(photo.naturalWidth,photo.naturalHeight)
    c.save()
    c.beginPath()
    c.arc(0,0,99,0,TAU)
    c.clip()
    c.drawImage(photo, (photo.naturalWidth-d)/2,(photo.naturalHeight-d)/2,d,d,-100,-100,200,200)
    const shade=c.createRadialGradient(-11,-13,35,-7,-10,112)
    shade.addColorStop(0,'#fff9cf00')
    shade.addColorStop(.59,'#6436061a')
    shade.addColorStop(.81,'#28100a71')
    shade.addColorStop(.95,'#ffe7a099')
    shade.addColorStop(1,'#ffe097')
    c.fillStyle=shade
    c.fillRect(-100,-100,200,200)
    c.beginPath()
    c.ellipse(-47,-63,32,9,-.61,0,TAU)
    c.fillStyle='#fffce4c4'
    c.fill()
    c.beginPath()
    c.ellipse(-70,-36,8,4,-.9,0,TAU)
    c.fill()
    c.beginPath()
    c.arc(-3,-4,96, .15, 1.21)
    c.strokeStyle='#fff4cc91'
    c.lineWidth=4.7
    c.stroke()
    c.restore()
    const gold=c.createLinearGradient(-21,0,21,0)
    ;['#7f4a1b','#ffda85','#fff3c4','#ae6721','#ecad4f'].forEach((color,i)=>gold.addColorStop(i/4,color))
    c.beginPath()
    c.arc(0,0,99,0,TAU)
    c.lineWidth=4.4
    c.strokeStyle=gold
    c.stroke()
    c.setLineDash([4,8])
    c.lineWidth=2.2
    c.strokeStyle='#fff2bbad'
    c.beginPath()
    c.arc(0,0,106,0,TAU)
    c.stroke()
    c.setLineDash([])
    c.beginPath()
    c.arc(0,-121,10,0,TAU)
    c.strokeStyle='#edbd71'
    c.lineWidth=5
    c.stroke()
    c.fillStyle=gold
    c.roundRect(-21,-118,42,23,5)
    c.fill()
    c.fillStyle='#83420799'
    for(let j=-15;j<=15;j+=6) c.fillRect(j,-113,2,15)
    ready(c.canvas)
  }
  photo.src=picture
}

function chooseSlot(index: number, parents: Ornament[], bearing: number) {
  // Even tiers preserve space above and below every portrait. The arc
  // nearest to the audience is reserved for a new guest where possible.
  const busy = new Set(parents.map(g=>g.slot))
  for(let i = 0;i<tiers.length;i++){
    const level=tiers[(index+i)%tiers.length], n=radii[level]
    let angle=0, distance=-2, slot=-1
    for(let j=0;j<n;j++){
      if (busy.has(level*20+j)) continue
      const a = level*.37 + TAU*j/n
      const candidate = Math.cos(a+bearing)
      if(candidate > distance) {
        slot = level*20+j
        distance = candidate
        angle = a
      }
    }
    if (slot>=0) return {slot,angle,y:176+level*86}
  }
  return {slot:index+200,angle:index*2.4,y:176+tiers[index%6]*86}
}

export class Portraits {
  entries: Ornament[] = []
  private lastArrival = -10
  private hydrated = false
  private state: Guest[] | null = null
  set(guests: Guest[], t: number, angle: number, phase:number) {
    if (guests === this.state) return
    this.state=guests
    this.entries=this.entries.filter(o=>guests.some(g=>g.id===o.id && g.photo===o.photo && g.name===o.name))
    const welcome = this.hydrated && guests.length - this.entries.length <= 5
    const scheduled = Math.max(this.lastArrival, t)
    this.lastArrival = scheduled > t+Math.max(7,guests.length*2.5) ? t : scheduled
    for(const g of guests){
      if(this.entries.some(o=>o.id===g.id)) continue
      const n=this.entries.length
      let arrival = welcome?Math.max(t,this.lastArrival):-50
      const at=(phase+arrival-t)%period
      if(welcome && at>finale-3.2)arrival+=period-at+.07
      const bearing=arrival>=0 ? angle+(arrival+3-t)*angularVelocity : n*2.399+angle+.6
      const slot=chooseSlot(n,this.entries.slice(Math.floor(n/54)*54),bearing)
      const o:Ornament = {id:g.id, photo:g.photo,name:g.name,...slot,arrival,seed:n*1.62}
      this.entries.push(o)
      if(arrival>=0) this.lastArrival=arrival+3.13
      prepare(g.photo,globe=>{o.globe=globe})
      void document.fonts.load('500 22px "IBM Plex Mono"').catch(()=>{}).then(()=>{
        if(this.entries.includes(o))o.label=letterName(g.name)
      })
    }
    this.hydrated=true
  }

  draw(c:Ctx, glyph:Ink, time:number, phase:number, angle:number, m:number, w:number) {
    if (m>.32||phase>20) return
    const pages=Math.ceil(this.entries.length/54)
    const visible:{o:Ornament,x:number,y:number,z:number,r:number,visibility:number,sway:number}[]=[]
    const sizeAt=(z:number)=>(28+16*clamp(z))*(1-.225*ramp(7,42,this.entries.length))
    let arriving: Ornament | undefined
    for(let i=0; i<this.entries.length;i++) {
      const o=this.entries[i]
      if(!o.globe || time<o.arrival) continue
      const duration=time-o.arrival
      if(duration<3.1 && m===0) {
        arriving=o
        continue
      }
      if (pages>1 && Math.floor(i/54)!==Math.min(pages-1,Math.floor(phase*pages/19.9))) continue
      const bearing=o.angle+angle, radius=radiusAt(o.y)+20
      const z=Math.cos(bearing)
      const visibility = ramp(-.045,.46,z)*ramp(.32,0,m)*ramp(growAt(o.y)+.25,growAt(o.y)+.83,phase)*ramp(19.92,19.2,phase)
      if (visibility<=0) continue
      const sway = Math.sin(o.seed+time*1.65)
      const x=Math.sin(bearing)*radius + sway*2.25
      const y=o.y + tilt*z*radius + 8
      visible.push({o,x,y,z,r:sizeAt(z),visibility,sway:sway*.055})
    }
    // Leave space for the lettering at the bottom of the glass. Only
    // neighbours whose projections approach one another need to shrink.
    visible.sort((a,b)=>a.z-b.z)
    for(const a of visible){
      for(const b of visible){
        if(b===a)continue
        const dy=Math.abs(b.y-a.y),dx=Math.abs(b.x-a.x)
        if(dy>148||dx>130)continue
        const gap=Math.hypot(dx,dy)
        const pair=a.o.name.length>16||b.o.name.length>16
        const limit=gap/mix(pair?2.8:2.25,pair?3.05:2.68,ramp(22,64,dy))
        a.r=Math.min(a.r,mix(a.r,Math.max(23,limit),ramp(.06,.85,b.visibility)))
      }
      this.paint(c,glyph,a.o,a.x,a.y,a.r,a.visibility,a.sway)
    }
    if (!arriving) return
    const o=arriving
    const age=time-o.arrival
    const f=ramp(1.5,3.1,age)
    const p=clamp((o.y-176)/430)
    const radius=radiusAt(o.y)+20
    const destX=Math.sin(o.angle+angle)*radius
    const z=Math.cos(o.angle+angle)
    const destY=o.y+tilt*z*radius + 8
    const originX=w>1050?Math.min(w*.27,504):Math.min(w*.33,336)
    const originY=w>1050?403:246
    const x=mix(originX,destX,f)
    const y=mix(originY,destY,f)-Math.sin(f*Math.PI)*(87+52*p)
    const size=mix(109,sizeAt(z),f)
    const power=ramp(.03,.51,age)*mix(1,ramp(-.045,.46,z)*ramp(growAt(o.y),growAt(o.y)+.73,phase)*ramp(19.9,19.22,phase),ramp(.83,1,f))
    glyph.light(c,x,y,195,0,.35*(1-f))
    this.paint(c,glyph,o,x,y,size*mix(.64,1,ramp(0,.61,age)),power,Math.sin(age*4)*.093)
    for(let j=0;j<32;j++){
      const life=ramp(.43+(j%9)*.045,1,age)
      const a=j*TAU/32 + age*.65
      const r=(164+(j%3)*32)*(1-ramp(0,.72,age)) + size*(1.13+.26*Math.sin(time+j))
      c.globalAlpha=(1-life)*(.7+.25*Math.cos(time*7+j))
      glyph.stamp(c,x+Math.sin(a)*r,y+Math.cos(a)*r, j%2?11:6,24,1+j%3*.42)
    }
    c.globalAlpha=1
  }

  private paint(c:Ctx, glyph:Ink, o:Ornament, x:number, y:number, r:number, visibility:number, sway:number) {
    if(!o.globe || visibility<=0)return
    c.save()
    c.translate(x,y)
    c.rotate(sway)
    glyph.light(c,0,0,r*1.93,0,.33*visibility)
    c.globalAlpha=visibility
    c.beginPath()
    c.moveTo(0,-1.3*r)
    c.lineTo(0,-1.79*r)
    c.lineWidth=1
    c.strokeStyle='#edcf81'
    c.stroke()
    c.drawImage(o.globe,-1.125*r,-1.425*r,r*2.25,r*2.55)
    if(o.label)c.drawImage(o.label,-1.975*r,0,3.95*r,2.05*r)
    c.restore()
    c.globalAlpha=1
  }
}
