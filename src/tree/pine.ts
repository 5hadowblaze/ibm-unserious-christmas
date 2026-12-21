import {finale,Greeting} from './greeting'
import {clamp, dx, dy, height, Ink, letters, mix, ramp, random, TAU, type Ctx} from './ink'

// Orthographic camera with a slight downward tilt. The same projection, rotation,
// depth buffer and construction times are used for the pine and its ornaments.
export const tilt = .174
export const growAt = (y: number) => .35 + (673 - y) * .00619
export const radiusAt = (y: number) => 27 + (y-102)*.48
export const angularVelocity = -.45
const columns = 83, rows = 64, length = columns*rows
const offset = (columns-1)/2
const cx = (i: number) => (i % columns - offset) * dx
const cy = (i: number) => Math.floor(i / columns) * dy
const index = (x: number, y: number) => Math.round(y/dy)*columns + Math.round(x/dx) + offset
const bright = [19,27,33] as const
const star = [
  '       *       ',
  '      *#*      ',
  '      #@#      ',
  '**####@@@####**',
  '  *##@@@@@##*  ',
  '    #@@@@@#    ',
  '    ##@#@##    ',
  '   *##* *##*   ',
  '   **     **   ',
]
interface Particle {
  x: number
  y: number
  z: number
  birth: number
  value: number
  light: number
  ch: number
}
type Coloured = Particle & { ruby: number }
interface Lamp {
  x:number
  y:number
  r:number
  kind:number
  intensity:number
}

export class Pine {
  private title = new Greeting()
  private needles: Particle[] = []
  private tinsel: Particle[] = []
  private trinkets: Coloured[] = []
  private lights: Lamp[] = []
  private lampCount = 0
  private lit = new Uint8Array(length)
  private chars = new Int8Array(length)
  private inks = new Int8Array(length)
  private targets = new Float32Array(length*3)
  depth = new Float32Array(length)
  constructor() {
    const rnd = random(225)
    for (let row = 0; row < 79; row++) {
      const f = row/78
      const y = 103 + f*551
      const r = radiusAt(y)
      const n = Math.floor(r*TAU / 7.7)
      for (let k=0; k<n; k++) {
        const a = (k+rnd()*.77)*TAU/n
        // Whorls of branches drape downward. Rough edges are part of the
        // geometry rather than random per-frame noise.
        const whorl = Math.sin(f*10*TAU + Math.sin(a*5)*.69)
        const branch = Math.cos(a*16 + f*4)*.55 + Math.sin(a*24+f*2)*.45
        const radius = r + (whorl*12 + branch*10 + (rnd()-.5)*19)*(.43 + .64*f)
        const ty = y + branch*8 + (rnd()-.5)*14 + Math.sin(a*4 + f*14)*9
        const sampler = 'VVVvvvxxXXWW&%*'
        this.needles.push({ x:Math.sin(a)*radius, y:ty, z:Math.cos(a)*radius,
          birth:growAt(ty)+rnd()*.14, value:rnd()*3.2,
          light:1/radius, ch:letters.indexOf(sampler[Math.floor(rnd()*sampler.length)]) })
      }
    }
    // Two independent strands of fine wire share a spiral of warm incandescent bulbs.
    for (let j = 0; j < 2; j++) {
      const n = 1080
      for (let i=0; i<n; i++) {
        const f = i/n
        const a = f*TAU*4.12 + .7 + j*.04
        const y = 620 - f*465 + Math.cos(a*4.3)*11 + j*(15 + 15*Math.sin(a*2.55))
        const r = radiusAt(y)+15+2*Math.cos(a*5)
        const isBulb = i % (j===0 ? 14 : 21) === 0
        const symbol = isBulb ? '@' : i%4===0 ? '*' : i%4===1 ? '+' : i%4===2 ? 'o' : '~'
        this.tinsel.push({x:Math.sin(a)*r,y,z:Math.cos(a)*r,birth:4.75+f*2.87+j*.11,
          value:isBulb?1:0,light:rnd()*TAU,ch:letters.indexOf(symbol)})
      }
    }
    for (let i=0; i<44; i++) {
      const y = 158+Math.sqrt((i+.7)/44)*475 + rnd()*20
      const a = i * 2.39996
      const r = radiusAt(y) + 14
      this.trinkets.push({x:r*Math.sin(a),y,z:r*Math.cos(a),birth:7.95+rnd()*2.72,
        value:rnd(),light:rnd()*TAU,ch:14,ruby: [1,0,1,2,1,0,2][i%7]})
    }
    const frames: [number,number][] = []
    for (let j=0; j<160; j++) {
      for (let i=0;i<54;i++) {
        const x = (i+.5)/54, y = (j+.5)/160
        if (y*1200>=76 && y*1200<1076 && x>=.06 && x<.94 && (y*1200-76)%250 < 232) continue
        frames.push([x,y])
      }
    }
    for (let i=0;i<length;i++) {
      const to = frames[Math.floor(rnd()*frames.length)]
      this.targets[i*3] = to[0]-.5
      this.targets[i*3+1] = to[1]-.5
      this.targets[i*3+2] = rnd()
    }
  }

  private put(i: number, z: number, ch: number, tint: number) {
    if (z < this.depth[i]) return
    this.depth[i] = z
    this.chars[i] = ch
    this.inks[i] = tint
  }
  private shine(i: number, strength: number, radius: number, kind: number) {
    let lamp = this.lights[this.lampCount]
    if (!lamp) lamp = this.lights[this.lampCount] = {} as Lamp
    this.lampCount++
    lamp.x = cx(i)
    lamp.y = cy(i)
    lamp.r = radius
    lamp.kind = kind
    lamp.intensity = strength
  }

  // Every sample is independently rotated in 3D. Only the nearest character
  // survives in any given terminal cell, including when a bauble crosses a branch.
  project(time: number, phase: number, angle: number) {
    if(phase>=finale && this.title.captured)return
    this.title.reset()
    this.depth.fill(-1000)
    this.chars.fill(-1)
    this.lampCount=0
    this.lit.fill(0)
    const co = Math.cos(angle), si = Math.sin(angle)
    for(let y=51; y<=60; y++) for(let x=-3;x<=3;x++) {
      const age = phase - (60-y)*.037
      if (age < 0) continue
      const z = Math.sqrt(29*29 - (x*dx)**2)
      const bark = Math.sin(x*2 + angle*8) > -.42
      const tint = 12 + Math.round(clamp((z*.026 - x*.17)) * (bark?3:1))
      this.put(y*columns+offset+x,z,age < .083 ?15:bark?8:9,age<.083 ?38:tint)
    }
    for(const p of this.needles) {
      const age = phase - p.birth
      if(age<0) continue
      const x = p.x*co+p.z*si, z=p.z*co-p.x*si
      const i = index(x,p.y+z*tilt)
      if (z < this.depth[i]) continue
      const light = clamp((z*.68 - x*.68)*p.light*.63+.34)
      const tint = Math.floor(p.value + light*6.7)
      this.put(i,z,age<.224 ? 15:p.ch,age<.224?age<.16?37:35:tint)
    }
    for (const p of this.tinsel) {
      const age = phase - p.birth
      if(age<0) continue
      const x = p.x*co+p.z*si, z=p.z*co-p.x*si
      if (z < -34) continue
      const i = index(x,p.y+z*tilt)
      if (this.depth[i] > z+1 || (this.chars[i]===14 && !p.value)) continue
      const pulse = (.5+.5*Math.sin(time*3.75+p.light))**2
      this.put(i,z+2, age<.09?15:p.ch, age<.09 ? 38 : Math.floor(18+3.8*pulse+4.5*p.value))
      if(p.value && this.lit[i]<2) {
        this.shine(i,.21+.44*pulse,30+9*pulse,0)
        this.lit[i]=2
      } else if(i%3===0 && !this.lit[i]) {
        this.shine(i,.20,25,0)
        this.lit[i]=1
      }
    }
    for (const p of this.trinkets) {
      const age = phase-p.birth
      if (age<0) continue
      const x = p.x*co+p.z*si, z=p.z*co-p.x*si
      if(z< -22) continue
      const i = index(x,p.y+tilt*z)
      const flash = Math.sin(time*2.6+p.light)
      if (this.depth[i]>z+10) continue
      // Three curved rows, with a fine cap and a specular highlight.
      this.put(i-2*columns,z+9,11,21)
      for(let k=-1;k<=1;k++)for(let j=-2;j<=2;j++){
        if(k&&Math.abs(j)===2)continue
        const sheen=clamp(.75-.11*j-.19*k-.078*j*j-.1*k*k+.075*flash)
        const tint=bright[p.ruby]+Math.round(sheen*5)
        const fleck=(j===-1&&k===-1)
        this.put(i+j+k*columns,z+23-2*(Math.abs(j)+Math.abs(k)),age<.13?15:fleck?6:14,age<.13?37:fleck?25:tint)
      }
      this.shine(i,.32+flash*.08,41,p.ruby)
    }
    for(let row=0;row<star.length;row++) {
      for(let k=0;k<star[row].length;k++) {
        const ch = star[row][k]
        if(ch===' ') continue
        const age = phase-11.06-(8-row)*.122
        if(age<0) continue
        const i=row*columns+offset+k-7
        const l = Math.sin(time*2.1+k*.5+row*.5)
        this.put(i,600, letters.indexOf(ch),age < .18?38:Math.round((ch==='@'?24:ch==='#'?22:21)+l*1.5))
        if(i%7===0) this.shine(i,.195+.06*l,48,0)
      }
    }
    if(phase>11) this.shine(index(0,49),ramp(11,12,phase)*(.24+.08*Math.sin(time*3)),126,0)
  }

  draw(c: Ctx, glyph: Ink, phase: number, m: number, filmH: number, width:number) {
    if(phase>=finale){
      if(!this.title.captured){
        const points=[]
        for(let i=0;i<length;i++)if(this.chars[i]>=0)
          points.push({x:cx(i),y:cy(i),ch:this.chars[i],tint:this.inks[i]})
        this.title.capture(points)
      }
      this.title.draw(c,glyph,phase,m,width,filmH,this.targets)
      return
    }
    const gathering = m>0
    c.globalAlpha=1
    for(let i=0;i<length;i++) {
      if(this.chars[i] < 0) continue
      let x=cx(i), y=cy(i), tint=this.inks[i], ch=this.chars[i], scale=1
      if (gathering) {
        const delay = this.targets[i*3+2]
        const u = ramp(.105+delay*.12,.6+delay*.1,m)
        const v = Math.sin(u*Math.PI)
        if(m > .11+delay*.2) tint = (m<.38 ? 41 : 42)+Math.floor(delay*3)
        x = mix(x,filmH/3*this.targets[i*3],u) + (42*delay+36)*Math.sin(y*.012+u*4)*v
        y = mix(y,filmH*this.targets[i*3+1]+height*.5-55,u) + 64*v*(delay-.5)
        scale = 1-u*.52
        c.globalAlpha = 1-ramp(.66,.82,m)
        if (m>.41 && delay<.24) ch=15
      }
      glyph.stamp(c,x,y,ch,tint,scale)
    }
    const fade = ramp(.34,0,m)
    if(fade>0) {
      c.globalCompositeOperation='lighter'
      if(phase<5.2) {
        for(let i=0;i<length;i+=2) if(this.chars[i]===15)
          glyph.light(c,cx(i),cy(i),23,3,.105*fade)
      }
      for (let i=0;i<this.lampCount;i++) {
        const lamp = this.lights[i]
        glyph.light(c,lamp.x,lamp.y,lamp.r,lamp.kind,lamp.intensity*fade)
      }
      c.globalCompositeOperation='source-over'
    }
    c.globalAlpha = 1
  }
}
