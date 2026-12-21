import {eventTitle,currentTitle} from '../event'
import {asciiPaper,asciiScene,asciiTitle} from './ascii'
import {type Context, path, dot, rect, transform, drawStamp as stamp} from './artwork'
import {type Design, type Paper, fonts} from './types'

const light='#fff3d6', red='#a3243c', pine='#245446', gold='#e2b963', pink='#f5c8be', blue='#263c68', cream='#fff9ed', cedar='#744026', black='#121b19', fern='#80df98'
// Stock, ink, photo keyline, blank frame.
export const colors:Record<Paper,string[]>={
  'ASCII Christmas':['#10181f','#dcebf7','#476a66','#070b10'],
  'Candy Cane':[pink,'#8d233d',red,'#ffefe1'], 'Snowfall':['#8475b4',cream,'#e7dff8','#e2daf3'],
  Gingerbread:['#b46939',light,'#743619','#eac490'], Forest:['#143c32',light,gold,'#c7d8c4'],
  Cranberry:['#99223b',light,'#ffd8ae','#e9b5aa'], 'Christmas Terminal':[black,fern,fern,'#233a32'],
  'North Pole':['#fff2d1','#244265','#486278','#f9e0bb'],'Wrapped With Love':['#71a290','#6b192a','#a62d3f','#ffe9cf']
}
export function rng(seed=21) {return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}}
function label(c:Context,text:string,x:number,y:number,color:string,size:number){
  c.textAlign='center'; c.fillStyle=color;c.font=size+'px '+fonts.Mono;c.fillText(text,x,y)
}
function striped(c:Context,x:number,y:number,w:number,h:number,mail=false){
  c.save(); c.beginPath(); c.rect(x,y,w,h); c.clip(); rect(c,x,y,w,h,cream)
  const dy=mail?52:42, dx=w<h?w:18
  for(let i=-1;i*dy<h+w+dy;i++){
    const p=new Path2D()
    const a=x+(w<h?0:i*dy),b=y+(w<h?i*dy:16)
    p.moveTo(a,b);p.lineTo(a+dx,b-dx);p.lineTo(a+dx,b-dx+17);p.lineTo(a,b+17);p.closePath()
    c.fillStyle=mail&&i%2?blue:'#db4050'; c.fill(p)
    if(!mail) {c.save();c.translate(0,21);c.scale(1,1);c.strokeStyle='#cd5560';c.lineWidth=3;c.beginPath();c.moveTo(a,b);c.lineTo(a+dx,b-dx);c.stroke();c.restore()}
  }
  c.restore()
}
function stars(c:Context,n:number,ink:string) {
  const rng1=rng()
  for(let i=0;i<n;i++){
    const x=rng1()*400, y=rng1()*1200
    if(i%5===0) stamp(c,'Twinkle',x,y,9+rng1()*16,0,ink)
    else dot(c,x,y,.9+1.6*rng1(),ink)
  }
}
export function underlay(c:Context,paper:Paper){
  rect(c,0,0,400,1200,colors[paper][0])
  switch(paper){
    case 'ASCII Christmas': asciiPaper(c);break
    case 'Candy Cane':
      stars(c,540,'#fff6e890')
      for(const x of [0,375]) {striped(c,x,0,25,1200);rect(c,x===0?21:376,0,3,1200,red)}
      break
    case 'Snowfall': {
      const gradient=c.createLinearGradient(0,0,0,1200)
      gradient.addColorStop(0,'#55478c'); gradient.addColorStop(.5,'#9c8acc'); gradient.addColorStop(1,'#544c8e')
      c.fillStyle=gradient;c.fillRect(0,0,400,1200)
      stars(c,740,'#fff4ffb0')
      break
    }
    case 'Gingerbread':
      stars(c,630,'#f5a365')
      for(const side of [0,1]) {
        c.save(); c.translate(400*side,0); if(side)c.scale(-1,1)
        for(let i=0;i<30;i++) {
          path(c,`M23 ${i*40}q-34 19 0 40`,'',light,4)
          dot(c,14,i*40+20,3,cream)
        }
        c.restore()
      }
      break
    case 'Forest':
      stars(c,410,'#e2b96399')
      c.strokeStyle=gold;c.lineWidth=1.4; c.strokeRect(8,8,384,1184); c.strokeRect(12,12,376,1176)
      for(const side of [0,1]) {
        c.save(); c.translate(400*side,0); if(side)c.scale(-1,1)
        for(let i=0;i<18;i++) stamp(c,'Branch',21,104+i*62,65,-56,gold)
        c.restore()
      }
      break
    case 'Cranberry':
      for(let y=2;y<1200;y+=30){
        for(const x of [12,388]) {stamp(c,'Twinkle',x,y,22,0,light);dot(c,x,y+15,1.5,light)}
        if(y>100&&y<1060) continue
        for(let x=30;x<380;x+=15)dot(c,x,y,1.1,'#ffddbe70')
      }
      break
    case 'Christmas Terminal':
      for(let i=0;i<1200;i+=5)rect(c,0,i,400,2,'#0b1510')
      for(let i=0;i<62;i++){
        for(const x of [12,388]) label(c,'+::x:*'[i%6],x,i*19+20,'#47845d',13)
      }
      break
    case 'North Pole':
      for(const x of [4,382]) striped(c,x,4,14,1192,true)
      for(const y of [4,1182]) striped(c,18,y,364,14,true)
      break
    case 'Wrapped With Love': {
      // Printed green tartan with thin gold threads.
      for(const a of [0,1]){
        c.save(); if(a) {c.translate(400,0); c.rotate(Math.PI/2)}
        for(let i=0;i<1200;i+=56) {
          rect(c,i,0,25,1200,'#1d4d4075'); rect(c,i+5,0,2,1200,'#ffd796b8');rect(c,i+37,0,4,1200,'#f5dfb298')
        }
        c.restore()
      }
      rect(c,24,1058,352,122,light); rect(c,26,1060,348,118,'#ffebcb')
      for(const y of [24,1160]) {rect(c,0,y,400,17,red);rect(c,0,y+4,400,2,'#fa929e')}
      break
    }
  }
}
export function frame(c:Context,i:number,paper:Paper,photo?:HTMLCanvasElement) {
  const y=76+i*250
  const [, ,line,bg]=colors[paper]
  if(photo)c.drawImage(photo,24,y,352,232)
  else {
    rect(c,24,y,352,232,bg)
    if(paper==='ASCII Christmas')asciiScene(c,i,y)
  }
  c.strokeStyle=line;c.lineWidth=paper==='Candy Cane'?3:1.8;c.strokeRect(23,y-1,354,234)
  if(paper==='ASCII Christmas'){
    for(const x of [22,378])for(const v of [y-2,y+234]){
      c.lineWidth=2.5;c.strokeStyle='#ffe095';c.beginPath()
      c.moveTo(x<200?x+14:x-14,v);c.lineTo(x,v);c.lineTo(x,v<y?v+14:v-14);c.stroke()
    }
  }
  if(paper==='Forest'||paper==='North Pole'){
    c.lineWidth=1;c.strokeRect(20,y-4,360,240)
  }
  if(paper==='Cranberry'){
    for(let x=24;x<375;x+=12){dot(c,x,y-5,1.7,light);dot(c,x,y+237,1.7,light)}
  }
  if(paper==='Christmas Terminal'){
    rect(c,49,y-4,66,8,black); label(c,'0'+(i+1)+' / 04',82,y+3,fern,11)
  }
}
export function overlay(c:Context,d:Design){
  const paper=d.paper
  switch(paper) {
    case 'Candy Cane':
      for(let i=0;i<5;i++){
        const y=67+250*i
        stamp(c,'Holly',35,y,i===0?96:72,-21+i*7)
        transform(c,365,y,18-i*7,1,()=>{c.scale(-1,1); stamp(c,'Holly',0,0,i===0?96:72)})
      }
      stamp(c,'Bow',200,66,207)
      break
    case 'Snowfall':
      stamp(c,'Snow crystal',74,56,102,0,cream)
      stamp(c,'Snow crystal',326,56,102,0,cream)
      stamp(c,'Snow crystal',200,78,152,0,cream)
      for(let i=1;i<5;i++) {
        stamp(c,'Snow crystal',24,67+i*250,55,0,cream);stamp(c,'Snow crystal',376,67+i*250,55,0,cream)
      }
      for(const x of [10,360])for(let j=0;j<3;j++)stamp(c,'Pine',x+j*18,1162,80-j*9)
      for(let i=0;i<50;i++)rect(c,i*8,1170+8*Math.round(Math.sin(i/4)),8.1,39,cream)
      for(let i=0;i<50;i++)rect(c,i*8,1186+6*Math.round(Math.cos(i/3)),8.1,24,'#c9c0f4')
      break
    case 'Gingerbread':
      path(c,'M0 0H400V16Q375 41 354 19Q337 2 312 22T268 22T224 20T180 20T136 22T92 22T46 20T0 20Z',light)
      for(let i=0;i<8;i++)stamp(c,'Twinkle',25+i*50,47,15,0,cream)
      for(let i=0;i<5;i++){
        for(let j=0;j<25;j++)dot(c,31+j*14,67+i*250,3,light)
        stamp(c,i%2?'Star':'Gingerbread',37,67+i*250,i%2?57:83,-23)
        stamp(c,i%2?'Gingerbread':'Star',363,67+i*250,i%2?83:57,23)
      }
      stamp(c,'Candy cane',184,55,104,-16); transform(c,216,55,16,1,()=>{c.scale(-1,1);stamp(c,'Candy cane',0,0,104)})
      stamp(c,'Ribbon',200,75,70)
      for(let j=0;j<33;j++)dot(c,8+j*12,1186,3,light)
      break
    case 'Forest':
      for(const i of [0,1]){
        c.save(); if(i){c.translate(400,0);c.scale(-1,1)}
        for(let j=0;j<5;j++){
          stamp(c,'Branch',42+j*7,67+j*250,104-j*11,4,gold)
          stamp(c,'Sprig',31,96+j*250,74,138,light)
        }
        stamp(c,'Branch',88,48,101,29,light); stamp(c,'Branch',29,1141,62,-46,gold)
        c.restore()
      }
      for(const [x,y,r] of [[148,43,50],[200,57,84],[252,43,50]]) {
        path(c,`M${x} 0V${y}`,'',gold,1.4)
        stamp(c,'Bauble',x,y,r,0,gold)
      }
      break
    case 'Cranberry':
      for(let y=67;y<1070;y+=250){
        stamp(c,'Filigree',46,y,79,0,light); stamp(c,'Filigree',354,y,79,90,light)
        for(let x=104;x<=300;x+=48)stamp(c,'Twinkle',x,y,20,0,light)
      }
      stamp(c,'Dove',200,47,93,0,light)
      stamp(c,'Sprig',124,37,57,-53,light);stamp(c,'Sprig',276,37,57,53,light)
      path(c,'M116 1177H278','',light,1.4); dot(c,108,1177,3,light);dot(c,286,1177,3,light)
      break
    case 'Christmas Terminal':
      label(c,'*   X M A S . E X E   *',200,47,fern,16)
      stamp(c,'Terminal',49,48,62);stamp(c,'Heart',349,45,48)
      for(let j=0;j<3;j++) label(c,'*  +  .  *  .  +  *  +  .  *  .  +  *  +',200,321+j*250,'#92d994',12)
      stamp(c,'Cursor',345,1070,57,-10)
      label(c,'[  S A V E  C O M P L E T E  ]',200,1182,'#71b67b',12)
      break
    case 'North Pole':
      label(c,'N O R T H   P O L E   P O S T',171,53,red,13)
      transform(c,333,69,-14,1,()=>{
        rect(c,-38,-44,76,88,light)
        c.lineWidth=1.8;c.strokeStyle=red;c.setLineDash([2,4]);c.strokeRect(-36,-42,72,84);c.setLineDash([])
        rect(c,-31,-37,62,73,blue);stamp(c,'Pine',0,-5,56);label(c,'F I R   2 5',0,29,cream,8)
      })
      transform(c,279,53,12,.78,()=>{
        for(let i=0;i<4;i++)path(c,`M-44 ${i*9-15}q17 -8 50 0t75 -4`,'',cedar,2)
      })
      transform(c,48,1054,-18,.93,()=>{
        dot(c,0,0,46,'#fff2d1cc');stamp(c,'Postmark',0,0,94,0,blue)
      })
      for(let i=0;i<3;i++){
        for(let j=0;j<36;j++)rect(c,24+j*9.8,317+i*250,5,1.6,red)
      }
      stamp(c,'Mistletoe',359,1064,68)
      break
    case 'Wrapped With Love':
      stamp(c,'Ribbon',200,64,183)
      for(let i=0;i<5;i++){
        for(const x of [24,376]) {
          stamp(c,'Mistletoe',x,67+i*250,i===4?59:83,x===24?0:90)
          stamp(c,'Ribbon',x,67+i*250,64,x===24?27:-27)
        }
      }
      stamp(c,'Present',338,1153,62,7)
      break
  }
  drawText(c,d)
}
function drawText(c:Context,d:Design){
  const ink=d.color||colors[d.paper][1]
  const pos=d.titlePosition
  const face=d.font
  const ascii=d.paper==='ASCII Christmas'
  const terminal=d.paper==='Christmas Terminal'||ascii
  const y=(d.paper==='Wrapped With Love'?1114:terminal?1118:1128)+pos
  c.save(); c.textAlign='center'; c.fillStyle=ink
  const title=currentTitle(d.title)
  const size=face==='Script'?45:face==='Serif'?39:28
  const max=ascii?352:d.paper==='Snowfall'||d.paper==='Forest'||d.paper==='Wrapped With Love'?286:d.paper==='North Pole'?294:310
  c.font='600 '+size+'px '+fonts[face]
  // Fit the longer name to each illustrated footer without flattening its lettering.
  const width=c.measureText(title).width
  if(width>max)c.font='600 '+Math.max(size*.76,size*max/width)+'px '+fonts[face]
  if(ascii&&title===eventTitle&&face==='Mono'&&!d.color)c.fillStyle=asciiTitle(c,Math.min(max,c.measureText(title).width))
  c.fillText(title,200,y+(d.date?0:10),max)
  if(ascii)c.fillStyle=d.color||'#b9cdd9'
  c.font='500 '+(terminal?'15px '+fonts.Mono:'26px '+fonts.Script)
  c.fillText(d.date,200,d.title?y+30:y,225)
  c.restore()
}
