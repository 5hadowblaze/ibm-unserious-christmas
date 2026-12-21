import {characterCamera} from './colour'
import {type Design, type Look, type Item, fonts} from './types'
import {drawStamp,type Context} from './artwork'
import {colors, frame, overlay, underlay, rng} from './paper'

function make(w:number,h:number){
 const canvas=document.createElement('canvas')
 canvas.width=Math.round(w);canvas.height=Math.round(h)
 return canvas
}
const dispose=(canvas:HTMLCanvasElement)=>{canvas.width=canvas.height=0}
const sources=new Map<string,Promise<HTMLImageElement>>()
function source(src:string) {
  let image=sources.get(src)
  if(!image) {
    image=new Promise<HTMLImageElement>((resolve,reject)=>{
      const photo=new Image()
      photo.onload=()=>resolve(photo)
      photo.onerror=()=>{sources.delete(src);reject(Error('A photograph could not be decoded. Please try again.'))}
      photo.src=src
    })
    if(sources.size>=12)sources.delete(sources.keys().next().value!)
    sources.set(src,image)
  }
  return image
}
export function clearStripCache() {
  sources.clear()
  ascii=undefined
  for(const f of frames)dispose(f.canvas)
  frames.length=0
}

// Exposure, contrast, saturation, temperature, tint, lifted blacks, grain, vignette
const film:Record<Look,number[]>={
  'Colour ASCII':[0,0,0,0,0,0,0,0],
  'Original':[0,0,0,0,0,0,0,0],
  'Noël':[4,15,18,12,-5,6,4,16],
  'Warm Christmas film':[6,-7,-12,27,4,19,8,13],
  'Frost':[8,-5,-22,-33,-4,11,4,4],
  'Cocoa':[-1,13,-72,39,3,10,6,16],
  'Candy Cane':[7,1,26,-6,19,11,3,6],
  'Vintage flash':[22,28,-12,14,6,7,11,37],
  'Black and white':[4,28,-100,0,0,3,6,19],
  'Cyanotype':[0,23,-100,0,0,0,7,10],
  'Disposable camera':[2,18,30,16,-17,18,20,32],
  '1980s Christmas':[5,24,28,-7,14,18,14,19]
}
export function editPixels(c:Context,d:Design) {
  const [e,ctr,sat,tmp,tint,fade,gr,v]=film[d.look]
  const gain=2**((d.exposure+e)/100), contrast=1+(d.contrast+ctr)/100
  const saturation=Math.max(0,1+(d.saturation+sat)/100), warm=(d.warmth+tmp)*.57, grain=(gr+d.grain)*.75
  const w=c.canvas.width, h=c.canvas.height
  if((d.look==='Original'||d.look==='Colour ASCII')&&contrast===1&&gain===1&&saturation===1&&warm===0&&!grain)return
  const random=rng(15211)
  const img=c.getImageData(0,0,w,h)
  const p=img.data
  for(let y=0,i=0;y<h;y++){
    const ny=(2*y/h-1)**2
    for(let x=0;x<w;x++,i+=4) {
      const vignette=(ny+(2*x/w-1)**2)*v
      const l=.299*p[i]+.587*p[i+1]+.114*p[i+2]
      const f=contrast*gain
      const k=fade+128*(1-contrast)+(random()+random()-1)*grain-vignette
      if(d.look==='Cyanotype'){
        const tone=Math.min(1,Math.max(0,(f*l+k)/255))
        p[i]=11+223*tone**1.6;p[i+1]=33+216*tone**1.17;p[i+2]=74+175*tone
      } else {
        p[i]=k+(l+(p[i]-l)*saturation)*f+warm+tint*.4
        p[i+1]=k+(l+(p[i+1]-l)*saturation)*f-tint*.65
        p[i+2]=k+(l+(p[i+2]-l)*saturation)*f-warm+tint*.42
      }
    }
  }
  c.putImageData(img,0,0)
}
function crop(c:Context,photo:HTMLImageElement){
  const scale=Math.max(c.canvas.width/photo.naturalWidth,c.canvas.height/photo.naturalHeight)
  const w=c.canvas.width/scale,h=c.canvas.height/scale
  c.imageSmoothingQuality='high'
  c.drawImage(photo,(photo.naturalWidth-w)/2,(photo.naturalHeight-h)/2,w,h,0,0,c.canvas.width,c.canvas.height)
}
let ascii:ReturnType<typeof characterCamera>|undefined
function renderPhoto(c:CanvasRenderingContext2D,photo:HTMLImageElement,d:Design){
  if(d.look==='Colour ASCII'){
    ascii??=characterCamera()
    ascii(photo,c,false,grid=>editPixels(grid,d))
  }else{crop(c,photo);editPixels(c,d)}
}
export async function swatch(canvas:HTMLCanvasElement,src:string,d:Design,cancel:()=>boolean){
  if(!src)return
  const photo=await source(src)
  if(cancel())return
  const c=canvas.getContext('2d',{willReadFrequently:true})!
  renderPhoto(c,photo,d)
}
const frames:{photo:HTMLImageElement;key:string;canvas:HTMLCanvasElement}[]=[]
function processed(photo:HTMLImageElement,w:number,d:Design){
  const key=[w,d.look,d.grain,d.warmth,d.exposure,d.contrast,d.saturation].join('/')
  const prior=frames.find(x=>x.key===key&&x.photo===photo)
  if(prior)return prior.canvas
  const canvas=make(w,w*232/352)
  const c=canvas.getContext('2d',{willReadFrequently:true})!
  renderPhoto(c,photo,d)
  if(frames.length>=8)dispose(frames.shift()!.canvas)
  frames.push({photo,key,canvas})
  return canvas
}
let texture:HTMLCanvasElement|undefined
function grain(c:Context,strength:number){
  if(strength<=0)return
  if(!texture){
    const rand=rng(114)
    texture=make(411,493); const tc=texture.getContext('2d')!
    const data=tc.createImageData(411,493)
    for(let i=0;i<data.data.length;i+=4){
      data.data[i]=data.data[i+1]=data.data[i+2]=255*(rand()>.5?1:0)
      data.data[i+3]=Math.round(rand()*95+rand()*98)
    }
    tc.putImageData(data,0,0)
    for(let i=0;i<154;i++){
      tc.fillStyle=rand()>.5?'#412e1731':'#fff4e731'
      tc.fillRect(rand()*411,rand()*493,2+rand()*10,1.6)
    }
  }
  c.save(); c.globalAlpha=strength/520
  c.scale(.53,.53)
  c.fillStyle=c.createPattern(texture,'repeat')!
  c.fillRect(0,0,760,2265);c.restore()
}
export function itemHeight(item:Item){return item.type==='Text'?item.size*.255:item.size}
function layer(c:Context,d:Design,item:Item){
  const color=item.color||colors[d.paper][1]
  const {type,x,y,size,rotation}=item
  if(type==='Text'){
    c.save();c.translate(x,y); c.rotate(rotation*Math.PI/180); c.font='600 '+(itemHeight(item)*.88)+'px '+fonts[item.font]
    c.textBaseline='middle'; c.textAlign='center'; c.fillStyle=color
    c.fillText(item.text,0,0,size)
    c.restore()
  }else drawStamp(c,type,x,y,size,rotation,color)
}
let fontsReady:Promise<unknown>|undefined
export async function paint(canvas:HTMLCanvasElement,d:Design,photos:string[],cancelled=()=>false){
  if(!fontsReady) fontsReady=Promise.all(Object.values(fonts).map(f=>document.fonts.load('600 40px '+f).catch(()=>{})))
  const [images]=await Promise.all([Promise.all(photos.slice(0,4).map(src=>src?source(src):null)),fontsReady])
  if(cancelled()||!canvas.width)return
  const c=canvas.getContext('2d')!
  c.setTransform(canvas.width/400,0,0,canvas.width/400,0,0)
  c.lineCap='round'; c.lineJoin='round'
  underlay(c,d.paper)
  for(let i=0;i<4;i++){
    const img=images[i]
    frame(c,i,d.paper,img?processed(img,canvas.width*.88,d):undefined)
  }
  overlay(c,d)
  for(const item of d.items||[])layer(c,d,item)
  grain(c,d.texture)
}
export async function renderStrip(d:Design,photos:string[],width=1200){
 const canvas=make(width,width*3)
 await paint(canvas,d,photos)
 return canvas
}
