import {useEffect,useRef,useState} from 'react'
import {defaultDesign, Strip, type Design} from '../strip'
import {Editor} from './Editor'
import {Wish} from './Wish'
import {height, Ink, Night, mix, ramp} from './ink'
import {angularVelocity, Pine} from './pine'
import {Portraits, type Guest} from './portraits'
import {finale,period,greeting} from './greeting'
import './tree.css'

type Props={showEditor?:boolean;guests:Guest[];morph:number;active:boolean;design?:Design}
const idleDesign=defaultDesign()
const noShots:string[]=[]

export default function Tree({showEditor=true,guests,morph,active,design=idleDesign}:Props){
  const el=useRef<HTMLCanvasElement>(null)
  const current=useRef({guests,morph,active})
  current.current={guests,morph,active}
  const [clock,update]=useState({cycle:0,event:-1,step:0})
  useEffect(()=>{
    const canvas=el.current!
    const ctx=canvas.getContext('2d',{alpha:false})!
    let w=0,h=0,density=0
    let sky:Night,glyph:Ink
    const pine=new Pine(), portraits=new Portraits()
    // The transparent booth button sits over the canvas, so observe motion
    // without capturing the pointer or intercepting the click.
    let px=0,py=0,moved=-Infinity,force=0
    const reduced=matchMedia('(prefers-reduced-motion: reduce)')
    function leave(){moved=-Infinity}
    function move(e:PointerEvent){
      if(e.pointerType==='touch'||current.current.morph>0||reduced.matches||
         (e.target instanceof Element&&e.target.closest('.pairTree,.qr,.tvKeys,.turn,.editModal'))){leave();return}
      const bounds=canvas.getBoundingClientRect()
      px=(e.clientX-bounds.left)/bounds.width-.5
      py=(e.clientY-bounds.top)/bounds.height-.5
      moved=performance.now()
    }
    window.addEventListener('pointermove',move,{passive:true})
    window.addEventListener('blur',leave)
    document.documentElement.addEventListener('pointerleave',leave)
    let fontsReady=false
    document.fonts.load('500 14px "IBM Plex Mono"').then(()=>{fontsReady=true}).catch(()=>{})
    let frame=0, previous=0, running=0, cycle=0, rotation=0
    let lastTick=-1, lastMorph=-1, step=0, nextWish=9.8
    function draw(now:number){
      frame=requestAnimationFrame(draw)
      const {active,guests,morph:m}=current.current
      if(document.hidden||document.documentElement.dataset.flight==='moving'){previous=now; return}
      const delta=previous? Math.max(0,(now-previous)*.001) : 0
      if (previous && delta<(active ? .014 : .041) && m===lastMorph) return
      const dt=Math.min(delta,.14)
      previous=now
      lastMorph=m
      const ratio=Math.min(window.devicePixelRatio||1,2.5,3840/(canvas.clientWidth||1),2160/(canvas.clientHeight||1))
      const xres=Math.round(canvas.clientWidth*ratio)
      const yres=Math.round(canvas.clientHeight*ratio)
      if(!xres || !yres)return
      if(xres!==canvas.width || yres!==canvas.height || !sky || fontsReady){
        canvas.width=xres
        canvas.height=yres
        density=Math.min(yres/height,xres/Math.min(1240,820+420*ramp(.9,1.4,xres/yres)))
        w=xres/density
        h=yres/density
        ctx.setTransform(density,0,0,density,xres/2,yres/2-(height/2-55)*density)
        sky=new Night(w,h,density)
        glyph=new Ink(density)
        fontsReady=false
      }
      running+=dt
      // Ease the field out before the idle cursor disappears, even if parked
      // over the centre of the tree. Coordinates are in the same grid as Ink.
      if(m>0||reduced.matches)leave()
      const strength=ramp(2900,2050,now-moved)
      const x=px*w,y=405+py*h
      const follow=force<.01?1:1-Math.exp(-dt*34)
      glyph.pointerX+=follow*(x-glyph.pointerX)
      glyph.pointerY+=follow*(y-glyph.pointerY)
      force+=(strength-force)*(1-Math.exp(-dt*(strength>force?16:9)))
      glyph.pressure=force<.002?0:force

      if(!active){
        cycle=13.45
        sky.draw(ctx,running,1,glyph,w,h)
        return
      }
      if(m===0) {
        const before=cycle
        cycle=(cycle+dt)%period
        if(cycle<before){step++;nextWish=9.8}
        else if(cycle>=nextWish){step++;nextWish=Infinity}
      }
      // The reverse gesture always rebuilds the full tree. In particular,
      // entering the booth in the first second must not rewind its return.
      if(m>=.83)cycle=13.45
      rotation+=angularVelocity*dt*ramp(.53,.025,m)
      const phase=cycle>=finale?cycle:mix(cycle,14,ramp(0,.27,m))
      portraits.set(guests,running,rotation,phase)
      sky.draw(ctx,running,m,glyph,w,h)
      if(m<.83){
        pine.project(running,phase,rotation)
        pine.draw(ctx,glyph,phase,m,h*.78,w)
        portraits.draw(ctx,glyph,running,phase,rotation,m,w)
      }
      if(running-lastTick>.046){
        lastTick=running
        const latest=portraits.entries.findLast(o=>o.arrival<=running)
        const event=latest ? running-latest.arrival : -1
        update({cycle,event:event>3.5?-1:event,step})
      }
    }
    frame=requestAnimationFrame(draw)
    return ()=>{
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove',move)
      window.removeEventListener('blur',leave)
      document.documentElement.removeEventListener('pointerleave',leave)
    }
  },[])
  const notes=guests.filter(g=>g.message.trim())
  const pick=notes[clock.step%notes.length]
  return <div className="pine-scene">
    <canvas ref={el} aria-label={`Rotating ASCII tree with named ornaments · ${greeting}`}/>
    {active&&<div>
      {showEditor&&<div style={{opacity:ramp(period,25.62,clock.cycle)}}><Editor cycle={clock.cycle} arrival={clock.event}/></div>}
      <div style={{opacity:ramp(20,19.15,clock.cycle)}}>{active && pick&&<Wish guest={pick} step={clock.step}/>}</div>
    </div>}
    {active && morph>0 && <div className="pine-film" style={{opacity:ramp(.59,.95,morph)}}>
      <Strip design={design} photos={noShots}/>
    </div>}
  </div>
}
