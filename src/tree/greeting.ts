import {eventTitle} from '../event'
import {clamp,Ink,letters,mix,ramp,random,TAU,type Ctx} from './ink'

export const finale=19.22, period=26
export {eventTitle as greeting}

// The letter patterns live on the terminal grid. Each lit bit is four
// individual flying characters, including a darker lower edge.
const alphabet:Record<string,number[]>={
 A:[14,17,17,31,17,17,17],
 B:[30,17,17,30,17,17,30],
 C:[15,16,16,16,16,16,15],
 E:[31,16,16,30,16,16,31],
 H:[17,17,17,31,17,17,17],
 I:[31,4,4,4,4,4,31],
 M:[17,27,21,21,17,17,17],
 N:[17,25,25,21,19,19,17],
 O:[14,17,17,17,17,17,14],
 P:[30,17,17,30,16,16,16],
 0:[14,17,19,21,25,17,14], 1:[4,12,4,4,4,4,14],
 2:[14,17,1,2,4,8,31], 3:[30,1,1,14,1,1,30],
 4:[2,6,10,18,31,2,2], 5:[31,16,16,30,1,1,30],
 6:[14,16,16,30,17,17,14], 7:[31,1,2,4,8,8,8],
 8:[14,17,17,14,17,17,14], 9:[14,17,17,15,1,1,14],
 R:[30,17,17,30,20,18,17],
 S:[15,16,16,14,1,1,30],
 T:[31,4,4,4,4,4,4],
 U:[17,17,17,17,17,17,14]
}
type Cell={x:number,y:number,ch:number,tint:number}
export type Target=Cell&{hue:number,scale:number,flare:number}
type Flight={from:Cell,to:Target|undefined,delay:number,seed:number}
const hash=letters.indexOf('#'),lit=letters.indexOf('@'),spark=letters.indexOf('*')
const diamond=['    +    ','    *    ','   *#*   ','  *#@#*  ','+*#@@@#*+','  *#@#*  ','   *#*   ','    *    ','    +    ']
// The greeting, booth sign and countdown use the same lit pixels and cross stitches.
export function setLine(cells:Target[],line:string,row:number,center:number,rnd:()=>number){
   const step=row?8.5:9.4,pitch=row?12.65:13,hue=[0,3,1][row]
   const left=-((line.length-1)*pitch+9)*.5
   for(let i=0;i<line.length;i++){
     const rows=alphabet[line[i]]
     for(let r=0;r<14;r++)for(let col=0;col<10;col++){
       const mask=16>>(col>>1)
       if(!(rows[r>>1]&mask))continue
       const edge=(r&1)&&!((rows[(r>>1)+1]||0)&mask)
       const top=!(r&1)&&!((rows[(r>>1)-1]||0)&mask)
       const tint=[22,37,31][row] + (top?1:edge?-1:0) - (rnd()<.12?1:0)
       const ch=top?lit:edge?hash:rnd()<.18?spark:rnd()<.67?lit:hash
       cells.push({x:(left+i*pitch+col)*step,y:center+(r-6.5)*(row?10.48:11.52),
         tint,ch,hue,scale:row?1.05:1.17,flare:rnd()<.2?.13:0})
     }
     // Bridge diagonal corners with a pair of tiny cross stitches.
     for(let r=0;r<6;r++)for(let col=0;col<4;col++){
       const a=(rows[r]>>(3-col))&3, b=(rows[r+1]>>(3-col))&3
       if(a+b!==3||!a||!b)continue
       for(let k=0;k<2;k++){
         const off=a===2?1-k:k
         cells.push({x:(left+i*pitch+2*col+1+off)*step,y:center+(2*r+1+k-6.5)*(row?10.48:11.52),
           tint:[22,36,31][row],ch:hash,hue,scale:row?1.05:1.17,flare:0})
       }
     }
   }
}
function typeset(){
 const cells:Target[]=[]
 const rnd=random(2512)
 function star(cx:number,cy:number,sz:number){
   for(let r=0;r<9;r++)for(let col=0;col<9;col++){
     const mark=diamond[r][col]
     if(mark===' ')continue
     cells.push({x:cx+(col-4)*10*sz,y:cy+(r-4)*12*sz,ch:letters.indexOf(mark),tint:mark==='@'?25:mark==='#'?23:21,hue:0,scale:1.22*sz,flare:col===4&&r===4?1:.06})
   }
 }
 const lines=eventTitle.toUpperCase().split(' ')
 for(let row=0;row<lines.length;row++){
   const line=lines[row],center=[183,379,572][row]
   setLine(cells,line,row,center,rnd)
 }
 // Fir sprigs with little clusters of berries around the first word.
 for(const side of [-1,1]){
   for(let i=0;i<20;i++){
     const u=i/19,x=side*(219+u*128),y=182-23*u+21*Math.sin(u*Math.PI)
     cells.push({x,y,ch:11,tint:21,hue:0,scale:1,flare:0})
     if(i%2||i>=19)continue
     for(const dir of [-1,1]){
       const count=4+Math.round(2*Math.sin(u*Math.PI))-Math.floor(2*u)
       for(let v=1;v<=count;v++){
         cells.push({x:x+side*v*6,y:y+dir*v*8-2*v*u,ch:v===count?11:(dir===1?1:0),
           tint:Math.floor(6+v*.7),hue:4,scale:1,flare:0})
       }
     }
   }
   for(const [x,y] of [[223,169],[211,187],[234,188],[301,158],[315,166],[301,177]]){
     cells.push({x:x*side,y,ch:lit,tint:31,hue:1,scale:1.37,flare:.33})
   }
   star(382*side,149,.68)
   star(145*side,724,.48)
   for(let k=0;k<8;k++){
     cells.push({x:side*(55+k*10),y:724,ch:k%3?10:11,tint:21,hue:0,scale:.92,flare:.11})
   }
 }
 star(0,724,.91)
 return cells
}
const word=typeset()
export const sprigs=word.filter(cell=>cell.y<280&&Math.abs(cell.x)>190)
export const starline=word.filter(cell=>cell.y>665)
const order=(a:Cell,b:Cell)=>Math.floor(a.y/46)-Math.floor(b.y/46)||a.x-b.x

export class Greeting {
 private flights:Flight[]=[]
 private drawn=false
 reset(){this.drawn=false}
 get captured(){return this.drawn}
 // Match horizontal bands on the tree to bands of the type. The needles
 // fan outward while the star's light settles into the top line.
 capture(cells:Cell[]){
   this.drawn=true
   const rnd=random(2412)
   const targets=word.slice().sort(order)
   cells.sort(order)
   this.flights.length=0
   const n=Math.max(cells.length,targets.length)
   for(let i=0;i<n;i++){
     const from=cells[Math.floor(i*cells.length/n)]
     const j=Math.floor(i*targets.length/n)
     const to=i&&j===Math.floor((i-1)*targets.length/n)?undefined:targets[j]
     this.flights.push({from,to,delay:clamp(from.y/810)*.51+rnd()*.49,seed:rnd()})
   }
 }
 draw(c:Ctx,glyph:Ink,phase:number,m:number,width:number,filmH:number,film:Float32Array){
   const scale=Math.min(1,width/1120)
   const sweep=(phase-21.24)*451-684
   const t=phase-finale
   const dim=ramp(.82,.64,m)
   for(let i=0;i<this.flights.length;i++){
     const {from,to,delay,seed}=this.flights[i]
     const q=ramp(.73*delay,1.27+.86*delay,t)
     const finish=ramp(24.18+delay*.62,25.33+delay*.61,phase)
     if(finish>=1||(!to&&q>=1))continue
     const swirl=Math.sin(Math.PI*q)
     const a=seed*TAU
     let tx=to?to.x*scale:from.x*1.75+140*Math.sin(a)
     if(to&&to.y<280&&Math.abs(to.x)>190){
       const narrow=ramp(1560,1200,width)
       tx=Math.sign(to.x)*(190+(Math.abs(to.x)-190)*(1-.46*narrow))*scale
     }
     const ty=to?405+(to.y-405)*scale:from.y-175
     let x=mix(from.x,tx,q)+swirl*(64*Math.sin(a)+from.x*.36)
     let y=mix(from.y,ty,q)-swirl*(65+65*seed)
     let ch=from.ch,tint=from.tint,size=1,power=to?1:1-q
     let flare=0,hue=0
     if(q>.08){
       if(q<.76||!to){
         ch=seed>.48?spark:seed>.19?11:15
         tint=seed>.62?23:42
         size=1-.3*swirl
       }else{
         const glow=ramp(68,0,Math.abs(tx+.18*ty-sweep))
         const twinkle=(.5+.5*Math.sin(phase*3.9+a))**4
         ch=to.ch
         tint=q<.95?25:to.tint
         if(glow>.5&&seed>.45)tint=to.hue===1?32:25
         size=to.scale*scale*(1+glow*.045)
         hue=to.hue
         flare=to.flare*(.62+.62*twinkle)+glow*.095
       }
     }
     if(finish>0){
       x+=finish*(Math.sin(a)*107-x*.15)
       y+=finish*(67+115*seed)
       power*=1-finish
       size*=1-.48*finish
       ch=finish>.42?10:spark
       tint=seed>.42?22:42
     }
     if(m>0){
       const p=(i*3)%film.length
       const v=ramp(.09+seed*.13,.6+seed*.1,m),arc=Math.sin(v*Math.PI)
       x=mix(x,filmH/3*film[p],v)+arc*55*Math.sin(a+v*3)
       y=mix(y,405+filmH*film[p+1],v)+arc*70*(seed-.5)
       if(v>.14){ch=seed>.6?15:11;tint=41+Math.floor(4*seed)}
       size=mix(size,.48,v)
       power=mix(power,1,v)
     }
     if(flare)glyph.light(c,x,y,(flare>.45?72:29)*scale,hue,flare*power*dim)
     c.globalAlpha=power*dim
     glyph.stamp(c,x,y,ch,tint,size)
   }
   c.globalAlpha=1
 }
}
