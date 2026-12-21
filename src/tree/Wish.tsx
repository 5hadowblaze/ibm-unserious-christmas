import {memo, useEffect, useState} from 'react'
import type { Font } from 'opentype.js'
import caveatURL from '@fontsource/caveat/files/caveat-latin-400-normal.woff?url'
import type {Guest} from './portraits'

let lettering: Promise<Font>|undefined
function hand() {
  return lettering??=Promise.all([import('opentype.js'),fetch(caveatURL).then(r=>r.arrayBuffer())])
    .then(([api,buf])=>api.parse(buf))
}

// Put the pen down for each individual letter and draw its true vector outline.
// Unsupported characters retain the system's glyph (including colour emoji).
const base = 54
function Paths({font,message}:{font:Font;message:string}) {
  const chars = [...message]
  const maxLine=chars.length>92?739:chars.length>54?630:501
  const lines=[{text:'',width:0}]
  for (const word of message.split(/\s+/)) {
    const width = font.getAdvanceWidth(word,base)
    const space = font.getAdvanceWidth(' ',base)
    if(lines.at(-1)!.width + width + space>maxLine && lines.at(-1)!.text)lines.push({text:'',width:0})
    const line = lines.at(-1)!
    if(line.text) {line.text+=' ';line.width+=space}
    for(const ch of word) {
      const dx=font.hasChar(ch)?font.getAdvanceWidth(ch,base):base
      let l=lines.at(-1)!
      if(l.width+dx>maxLine) { l={text:'',width:0}; lines.push(l) }
      l.text+=ch
      l.width+=dx
    }
  }
  let count = 0
  return <svg viewBox={`-14 0 ${maxLine+28} ${lines.length*57+16}`} role="img" aria-label={message}>
    {lines.map((line,j)=>{
      let x=(maxLine-line.width)/2
      const y=j*57+49
      return <g key={j}>{[...line.text].map((ch,k)=>{
        const glyph=font.charToGlyph(ch)
        const pen=x
        x+=glyph.index?font.getAdvanceWidth(ch,base):base
        const delay=count++*Math.min(.074,3.3/chars.length)
        if(ch===' ')return null
        if(!glyph.index)return <text x={pen} y={y} key={k} fill="currentColor" style={{fontSize:base*.82,animationDelay:delay+'s'}}>{ch}</text>
        // Convert absolute pen coordinates directly so SVG and canvas keep
        // the same baseline, including descenders like g, y and p.
        const d=glyph.getPath(pen,y,base).commands.map(p=>{
          if(p.type==='Z')return 'Z'
          const end=p.x.toFixed(1)+' '+p.y.toFixed(1)
          if(p.type==='C')return 'C'+p.x1+' '+p.y1+' '+p.x2+' '+p.y2+' '+end
          if(p.type==='Q')return 'Q'+p.x1.toFixed(1)+' '+p.y1.toFixed(1)+' '+end
          return p.type+end
        }).join('')
        return <path key={k} pathLength="1" d={d} style={{animationDelay:delay+'s'}}/>
      })}</g>
    })}
  </svg>
}
const positions = [
  {right:'6.3%',top:'22%',rotate:'-4deg'},
  {left:'5.9%',top:'50%',rotate:'-3deg'},
  {right:'6.4%',top:'29%',rotate:'2deg'},
  {left:'6.2%',top:'46%',rotate:'-5deg'},
]
export const Wish=memo(function Wish({guest,step}:{guest:Guest;step:number}){
  const [font,setFont]=useState<Font>()
  useEffect(()=>{void hand().then(setFont).catch(()=>{})},[])
  return <aside key={step+guest.id} className="pine-wish"
    style={{...positions[step%4],color:['#f9e8c7','#ffe2aa','#e0e8e9'][step%3]}}>
    {font?<Paths message={guest.message} font={font}/>:<div>{guest.message}</div>}
    <span style={{animationDelay:Math.min(3.3,guest.message.length*.074)+.45+'s'}}>— {guest.name}</span>
  </aside>
},(a,b)=>a.step===b.step && a.guest.message===b.guest.message && a.guest.name===b.guest.name && a.guest.id===b.guest.id)
