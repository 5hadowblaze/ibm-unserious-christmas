import {surface} from './ink'

// The name has its own transparent sprite, centred on the glass. Typeset
// whole strings first so ligatures, right-to-left text and emoji stay intact.
export function letterName(name:string){
 const c=surface(790,410)
 const text=name.trim()
 if(!text)return c.canvas
 const face=(n:number)=>'500 '+n+'px "IBM Plex Mono", monospace'
 c.font=face(35)
 const lines=[text]
 if(c.measureText(text).width>353){
   const chars=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text),g=>g.segment):Array.from(text)
   let cut=Math.ceil(chars.length/2),cost=Infinity
   for(let i=1;i<chars.length;i++){
     const left=c.measureText(chars.slice(0,i).join('')).width
     const right=c.measureText(chars.slice(i).join('')).width
     // Prefer a word break unless it would leave a very long unreadable line.
     const score=Math.abs(left-right)+(/\s/.test(chars[i])?0:280)+5*Math.max(0,left-424,right-438)
     if(score<cost){cost=score;cut=i}
   }
   lines.splice(0,1,chars.slice(0,cut).join('').trim(),chars.slice(cut).join('').trim())
 }
 c.translate(395,0)
 c.scale(2,2)
 for(let j=0;j<lines.length;j++){
   const line=lines[j],r=lines.length>1?124+j*37:130
   const strip=surface(920,120)
   strip.font=face(80)
   const size=Math.min(lines.length>1?33:41,80*r*2.34/strip.measureText(line).width)
   strip.font=face(size*2)
   strip.fillStyle='#fff2ca'
   strip.textAlign='center'
   strip.textBaseline='alphabetic'
   strip.fillText(line,460,60+size*.63)
   const half=strip.measureText(line).width/(r*4)
   const arc=half+.089
   function rim(radius:number,width:number,colour:string){
     c.beginPath()
     c.arc(0,0,radius,Math.PI/2-arc,Math.PI/2+arc)
     c.lineWidth=width
     c.strokeStyle=colour
     c.stroke()
   }
   c.lineCap='round'
   rim(r,size+8,'#081a15f7')
   c.lineCap='butt'
   if(j===lines.length-1)rim(r+size/2+1,1.6,'#d6b676c9')
   // Sample in polar coordinates once per name, never in the animation loop.
   const src=strip.getImageData(0,0,920,120).data
   const top=Math.max(0,Math.floor(2*(r-30)*Math.cos(arc)))
   const bottom=Math.min(410,(r+30)*2)
   const px=c.getImageData(0,top,790,bottom-top)
   const dst=px.data
   for(let y=top;y<bottom;y++)for(let x=0;x<790;x++){
     const dx=x-395
     const sy=Math.round(Math.sqrt(dx*dx+y*y)-2*r+60)
     if(sy<0||sy>=120)continue
     const sx=Math.round(460+2*r*Math.atan2(dx,y))
     if(sx<0||sx>=920)continue
     const a=(sy*920+sx)*4,b=((y-top)*790+x)*4,k=src[a+3]/255
     if(!k)continue
     for(let i=0;i<3;i++)dst[b+i]=dst[b+i]*(1-k)+src[a+i]*k
     dst[b+3]=255
   }
   c.putImageData(px,0,top)
 }
 return c.canvas
}
