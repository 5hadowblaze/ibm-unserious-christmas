import {ink,random} from '../tree/ink'
import {fonts} from './types'
import type {Context} from './artwork'

// Each character is a real piece of type. Empty exposures get a different
// scene. Once a picture is present its entire 352 × 232 area belongs to it.
export const scenes=[
  [
    '+',
    '+*+',
    'V',
    'vVv',
    'V*V@V',
    'vv**v',
    'V@vv**V',
    'vVv*VvV',
    'V**vV@v*V',
    'vV@vV**vV',
    'VvVV**vVv@V',
    'vV**v@VvvVv',
    'V**VvvV*Vv@vV',
    'vvV@V*vVvV***Vv',
    'HHH',
    'HHH'
  ],[
    '***     ***',
    '*   ** **   *',
    '*    ***    *',
    '*****+++*****',
    '#################',
    '#@@@@@@***@@@@@@#',
    '#######***#######',
    '@@x@@@***@@@x@@',
    '@@@@@@***@@@@@@',
    '@x@@@x***x@@@x@',
    '@@@@@@***@@@@@@',
    '@@@x@@***@@x@@@',
    '@@@@@@***@@@@@@',
    '######***######'
  ],[
    '=====',
    '=====',
    '@@@@@',
    '=========',
    'OOOOOOO',
    'OOoOOOoOO',
    'OOOO>OOOO',
    'OOoOoOoOO',
    'OOOOOOO',
    '#########',
    'OOOOOOOO@@O',
    'H OOOOOoOOO@@O H',
    'HHOOOOOOOOO@@OOHH',
    'OOOOOoOOOOOOO',
    'OOOOOOOOOOO',
    'OOOOOOOOO'
  ],[
    'VVvVVvVVV',
    'VvV*@VvvVV*vV',
    'v@vVVv*VvVvvV@V',
    'VvVvV       VvVvV',
    'v*Vv           vV*v',
    'Vv@V           V@vV',
    'vVvV           vVvV',
    'V*Vv           Vv*V',
    'vV@v           v@Vv',
    'VvV*V       V*VvV',
    'vVvvV@VvV@VvvVv',
    'Vv@@@VVV@@@vV',
    '@@@@###@@@@',
    '@@@# #@@@',
    '@@   @@',
    '@@     @@'
  ]
]
export const sceneGlyph:Record<string,[string,number]>={
  'V':['V',9],'v':['v',7],'*':['*',22],'+':['+',24],'@':['@',31],'#':['#',30],
  'H':['H',15],x:['+',36],O:['@',37],o:['o',33],'>':['>',16],'=':['#',34]
}
const gold=ink[22],silver=ink[37]
function halo(c:Context,x:number,y:number,size:number,tint:string){
  const g=c.createRadialGradient(x,y,0,x,y,size)
  g.addColorStop(0,tint+'72');g.addColorStop(.36,tint+'32');g.addColorStop(1,tint+'00')
  c.fillStyle=g;c.fillRect(x-size,y-size,2*size,2*size)
}
function pen(c:Context,size:number){
  c.font='500 '+size+'px '+fonts.Mono
  c.textAlign='center'
  c.textBaseline='middle'
}
function mark(c:Context,x:number,y:number,s:string,tint:string){
  c.fillStyle=tint;c.fillText(s,x,y)
}
function star(c:Context,x:number,y:number,scale:number){
  c.save();c.translate(x,y);c.scale(scale,scale)
  halo(c,0,0,36,gold)
  pen(c,11)
  for(const side of [-1,1]){
    mark(c,side*19,0,'+',gold);mark(c,0,side*21,'+',gold)
    mark(c,side*12,0,'*',gold);mark(c,0,side*13,'*',gold)
    for(const h of [-1,1])mark(c,side*6,h*6,'#',ink[23])
  }
  mark(c,0,0,'@',ink[25])
  c.restore()
}
export function asciiPaper(c:Context){
  c.save()
  const rnd=random(251226)
  // The top boughs echo the sprigs on the tree's three-line greeting.
  star(c,200,39,1.16)
  pen(c,13)
  for(const side of [-1,1]){
    for(let i=0;i<21;i++){
      const u=i/20,x=200+side*(37+142*u),y=39+8*Math.sin(5*u)
      mark(c,x,y,'+',ink[20])
      if(i%2||i===20)continue
      const length=1+Math.round(2*Math.sin(Math.PI*u))
      for(let n=1;n<=length;n++)for(const sign of [-1,1])
        mark(c,x+side*n*5,y+sign*7*n,n===length?'v':'V',ink[6+n])
    }
    for(const [x,y] of [[46,40],[51,31],[56,41],[137,30],[146,27],[143,36]]){
      halo(c,200+x*side,y,12,ink[30])
      mark(c,200+x*side,y,'@',ink[31])
    }
    for(let n=0;n<69;n++){
      const x=200+side*188,y=79+n*15.6
      mark(c,x,y,n%8===0?'*':n%4===0?'+':'.',n%8===0?gold:n%4===0?ink[8]:ink[34])
    }
    star(c,200+side*171,1152,.48)
  }
  for(let i=1;i<5;i++){
    const y=67+250*i
    for(let j=-14;j<=14;j++){
      const text=j%7===0?'*':j%4===0?'+':'.'
      mark(c,200+j*12,y,text,j%7===0?gold:rnd()<.5?ink[7]:ink[35])
    }
  }
  for(let j=-8;j<=8;j++)mark(c,200+j*12,1180,j%4===0?'*':'+',j%4===0?gold:ink[6])
  c.restore()
}
export function asciiScene(c:Context,index:number,y:number){
  c.save()
  c.beginPath();c.rect(24,y,352,232);c.clip()
  c.translate(200,y+116)
  const rnd=random(index+524)
  pen(c,13)
  for(let i=0;i<80;i++){
    const x=(rnd()-.5)*342,h=(rnd()-.5)*216
    if(Math.abs(x)>98||Math.abs(h)>100)mark(c,x,h,i%7===0?'+':'.',ink[39+Math.floor(rnd()*5)])
  }
  star(c,-126,[-48,52,-31,45][index],.44)
  star(c,119,[31,-37,39,-47][index],.64)
  const rows=scenes[index]
  pen(c,15.5)
  rows.forEach((line,r)=>{
    const h=(r-(rows.length-1)/2)*12.1
    for(let col=0;col<line.length;col++){
      const char=line[col]
      if(char===' ')continue
      const [glyph,tint]=sceneGlyph[char],x=(col-(line.length-1)/2)*9.8
      if(char==='*'||char==='+'||char==='@'&&index!==1)halo(c,x,h,16,ink[tint])
      mark(c,x,h,glyph,ink[tint-(rnd()<.22?1:0)])
    }
  })
  c.restore()
}
export function asciiTitle(c:Context,width:number){
  const g=c.createLinearGradient(200-width/2,0,200+width/2,0)
  g.addColorStop(0,gold);g.addColorStop(3.4/23,gold)
  g.addColorStop(3.6/23,silver);g.addColorStop(13.4/23,silver)
  g.addColorStop(13.6/23,ink[31]);g.addColorStop(1,ink[31])
  return g
}
