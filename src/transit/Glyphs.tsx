import {memo,type PointerEvent} from 'react'

export const Ink=memo(function Ink({children}:{children:string}){
 return <span className="cljInk">{Array.from(children,(char,i)=><i key={i}>{char}</i>)}</span>
})

const moving=new WeakMap<Element,Animation>()
let last=0
export function pushLetters(e:PointerEvent<HTMLElement>){
 if(e.pointerType==='touch'||performance.now()-last<30||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 last=performance.now()
 const radius=Math.min(88,innerWidth*.057)
 for(const group of e.currentTarget.querySelectorAll<HTMLElement>('.cljInk')){
   const rect=group.getBoundingClientRect()
   const dy=rect.top+rect.height/2-e.clientY
   if(Math.abs(dy)>radius||rect.left>e.clientX+radius||rect.right<e.clientX-radius)continue
   const width=rect.width/group.childElementCount
   for(let i=0;i<group.childElementCount;i++){
     const dx=rect.left+width*(i+.5)-e.clientX
     const d=Math.hypot(dx,dy)
     if(d>radius)continue
     const char=group.children[i]
     const k=.36*(radius-d)/Math.max(1,d)
     const from=getComputedStyle(char).transform
     moving.get(char)?.cancel()
     moving.set(char,char.animate([{transform:from},{transform:'translate('+dx*k+'px,'+dy*k+'px)',offset:.21},{transform:'none'}],{duration:460,easing:'ease-out'}))
   }
 }
}
