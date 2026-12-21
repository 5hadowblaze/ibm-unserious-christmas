export const clamp = (v: number) => Math.max(0, Math.min(1, v))
export const mix = (a: number, b: number, s: number) => a + (b - a) * s
export function ramp(a: number, b: number, v: number) {
  const n = clamp((v - a) / (b - a))
  return n * n * (3 - 2 * n)
}
export const TAU = Math.PI * 2
export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const dx = 9, dy = 13, height = 920
export const letters = 'VvXx&%*WH|.+~=@#oO:-'
export const ink = [
  // Pine in shadow, daylight and reflected fairy light
  '#103420','#114829','#155732','#166839','#1d7645','#238848','#2b9854','#3ea963',
  '#52bd70','#74cd82','#8bd98d','#b0e68e',
  // Bark
  '#523426','#7c492a','#ae6335','#d18344','#f3ae6b',
  // Light strings
  '#795331','#b48a4b','#e3b453','#f9cf64','#ffda7c','#ffe095','#ffecaf','#fff6cb','#fff5e5','#fff',
  // Ruby
  '#681425','#9d192d','#d72238','#ee3341','#ff5664','#ff9583',
  // Silver
  '#45565d','#78949c','#a3b4bd','#b9cdd9','#dcebf7','#f1f5fb',
  // Snow
  '#585e69','#7a8391','#9197a3','#abb5bd','#d7deea','#f2f6ff',
]
export type Ctx = CanvasRenderingContext2D
export function surface(w: number, h: number) {
  const el = document.createElement('canvas')
  el.width = Math.ceil(w)
  el.height = Math.ceil(h)
  return el.getContext('2d')!
}

// Glyphs and bright halos are always stamped from cached sprites, even on a 4K TV.
export class Ink {
  pens: HTMLCanvasElement
  halo: HTMLCanvasElement[] = []
  private sw: number
  private sh: number
  constructor(density: number) {
    const mag = Math.max(1, density)
    this.sw = Math.ceil(14 * mag)
    this.sh = Math.ceil(19 * mag)
    const atlas = surface(this.sw * letters.length, this.sh * ink.length)
    this.pens = atlas.canvas
    atlas.font = '500 ' + (13.65 * mag) + 'px "IBM Plex Mono", Menlo, Consolas, monospace'
    atlas.textAlign = 'center'
    for (let i = 0; i < ink.length; i++) {
      atlas.fillStyle = ink[i]
      for (let j = 0; j < letters.length; j++)
        atlas.fillText(letters[j], (j + .5) * this.sw, (i + .5) * this.sh + 4.6 * mag)
    }
    for (const tint of ['255,203,92', '255,44,50', '183,207,236', '245,250,255', '150,244,158']) {
      const glow = surface(128, 128)
      const g = glow.createRadialGradient(64,64,0,64,64,64)
      for (const [offset, a] of [[0,.93],[.12,.7],[.28,.37],[.52,.13],[.84,.018],[1,0]])
        g.addColorStop(offset, 'rgba(' + tint + ',' + a + ')')
      glow.fillStyle = g
      glow.fillRect(0,0,128,128)
      this.halo.push(glow.canvas)
    }
  }
  pointerX=0
  pointerY=0
  pressure=0
  private offsetX=0
  private offsetY=0

  // Bend the character grid outwards, with a slight curl. Reuse offsets
  // for light halos so the lit characters carry their own glow.
  private bend(x:number,y:number){
    const a=x-this.pointerX,b=y-this.pointerY,r2=a*a+b*b
    if(r2>=128*128)return false
    const d=Math.sqrt(r2)
    const push=43*this.pressure*(1-d/128)**2/Math.max(d,3)
    this.offsetX=(a-.26*b)*push
    this.offsetY=(b+.26*a)*push
    return true
  }
  stamp(c: Ctx, x: number, y: number, char: number, color: number, s = 1) {
    if(this.pressure&&this.bend(x,y)){
      x+=this.offsetX;y+=this.offsetY
      s*=1-.004*Math.hypot(this.offsetX,this.offsetY)
    }
    c.drawImage(this.pens, char*this.sw, color*this.sh, this.sw, this.sh, x-7*s, y-9.5*s,14*s,19*s)
  }
  light(c: Ctx, x: number, y: number, radius: number, style: number, power: number) {
    if(this.pressure&&this.bend(x,y)){x+=this.offsetX;y+=this.offsetY}
    c.globalAlpha = clamp(power)
    c.drawImage(this.halo[style], x-radius, y-radius, radius*2, radius*2)
  }
}

export class Night {
  private dust: {x:number, y:number, size:number, ch:number, phase:number, rate:number}[] = []
  private paper: HTMLCanvasElement
  private startX: number
  constructor(w: number, h: number, density: number) {
    const rnd = random(888)
    for (let i = 0; i < w*h / 1650; i++) {
      const size = .27 + .8 * rnd() ** 2
      this.dust.push({x: rnd() * w, y: rnd() * h, size, ch: rnd() < .4 ? 11:6,
        phase: rnd() * TAU, rate: (11 + rnd() * 12) * size + 5 })
    }
    const floor = surface( Math.ceil(w * density), Math.ceil(h * density))
    floor.scale(density, density)
    // Softly vignetted charcoal, with a receding field of terminal dots
    const sky = floor.createRadialGradient(w*.5,h*.55,0,w*.5,h*.55,w*.57)
    sky.addColorStop(0, '#0b1115')
    sky.addColorStop(.55, '#080b10')
    sky.addColorStop(1, '#040609')
    floor.fillStyle = sky
    floor.fillRect(0,0,w+1,h+1)
    this.startX = -w*.5
    floor.fillStyle = '#acbdcb'
    const offsetY = (h-height)/2 + 55
    for (let i = 0; i < 34; ++i) {
      const y = offsetY + 442 + i*dy
      const fade = ramp(0,4,i)*ramp(32,25,i)
      if (fade <= 0) continue
      for(let j = 0; j < w/dx; ++j) {
        const x = (j+.5) * dx
        floor.globalAlpha = (.08 + rnd()**3*.3)*fade*ramp(.52,.22,Math.abs(x/w-.5))
        const line = rnd() < .25 ? 2.9 : .65
        floor.fillRect(x-line, y, 2*line, 1.3)
        if (rnd() < .06) floor.fillRect(x-.4, y-1, .8, 3.5)
      }
    }
    // Much fainter pinpoints in the most distant plane
    for (let i = 0; i < w*h/900; i++) {
      floor.globalAlpha = rnd()*.4
      const r = .33 + rnd()*.66
      floor.fillRect(rnd()*w, rnd()*h, r, r)
    }
    this.paper = floor.canvas
  }
  draw(c: Ctx, t: number, m: number, glyph: Ink, w: number, h: number) {
    c.globalAlpha = 1
    c.drawImage(this.paper, this.startX,-(h-height)/2-55,w,h)
    // Keep the night sky and falling glyphs continuous through the booth.
    for(const p of this.dust) {
      const pulse = Math.sin(t*2.1 + p.phase*5.3)
      const x = (p.x + 27*Math.sin(t*.36 + p.phase) + t*5 + w)%w - w/2
      const y = (p.y + t*p.rate) % (h+12) - 61 - (h-height)/2
      const power = (.26 + .37 * p.size + .13 * pulse)*(1 - .18*m)
      if (p.size>.8) glyph.light(c,x,y,8,2,.17*power)
      c.globalAlpha = power
      glyph.stamp(c,x,y,p.ch,40 + Math.floor(p.size*4.3),p.size)
    }
    c.globalAlpha=1
  }
}
