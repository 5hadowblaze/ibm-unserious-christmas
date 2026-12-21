import {useLayoutEffect,useRef,type RefObject} from 'react'
import {characterCamera,asciiWidth,asciiHeight} from '../strip/colour'
import {editPixels} from '../strip/render'
import type {Design} from '../strip'

export function AsciiView({player,design,mirror}:{player:RefObject<HTMLVideoElement|null>,design:Design,mirror:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null)
 const current=useRef(design)
 current.current=design
 useLayoutEffect(()=>{
   const video=player.current!,c=canvas.current!.getContext('2d',{alpha:false})!
   const paint=characterCamera()
   let frame=0,last=-100
   function tick(now:number){
     frame=requestAnimationFrame(tick)
     if(document.hidden||video.readyState<2||now-last<39)return
     last=now
     paint(video,c,mirror,grid=>editPixels(grid,current.current))
   }
   tick(performance.now())
   return ()=>cancelAnimationFrame(frame)
 },[mirror,player])
 return <canvas ref={canvas} className="ascii-camera" aria-label="Live colour ASCII preview" width={asciiWidth} height={asciiHeight}/>
}
