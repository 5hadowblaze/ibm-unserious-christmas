import {useRef,useEffect} from 'react'
import type { Design } from './types'
import {paint,renderStrip} from './render'
// Cache only the empty welcome paper, never a guest photograph.
const papers=new WeakMap<Design,HTMLCanvasElement>()
export async function warmPaper(d:Design){
  if(!papers.has(d))papers.set(d,await renderStrip(d,[],600))
}
type Props = {design:Design; photos:string[]; className?:string; width?:number}
export function Strip({design,photos,className='',width=600}:Props){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const canvas=ref.current
    if(!canvas) return
    const cached=width===600&&!photos.some(Boolean)&&papers.get(design)
    if(cached){canvas.getContext('2d')!.drawImage(cached,0,0);return}
    let cancelled=false
    const frame=requestAnimationFrame(()=>{void paint(canvas,design,photos,()=>cancelled).catch(e=>{if(!cancelled)console.error('Strip',e)})})
    return ()=>{cancelled=true; cancelAnimationFrame(frame)}
  },[design,photos,width])
  return <canvas ref={ref} width={width} height={width*3} aria-label={design.paper+' photo strip'} className={'xmas-strip '+className}/>
}
