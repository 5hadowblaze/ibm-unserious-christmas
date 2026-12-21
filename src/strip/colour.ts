// A shared character grid keeps the viewfinder, preview and printed image
// identical in composition. Only the tiny colour grid is read back per frame.
const chars=' .:;i+xtzXoO%#W@'
const cols=88,rows=41,cw=12,ch=17
export const asciiWidth=cols*cw,asciiHeight=696
function surface(w:number,h:number,read=false){
 const el=document.createElement('canvas')
 el.width=w;el.height=h
 return el.getContext('2d',{willReadFrequently:read})!
}
let mask:CanvasRenderingContext2D|undefined,loaded=false
function glyphs(){
 const ready=document.fonts.check('500 19px "IBM Plex Mono"')
 if(mask&&ready===loaded)return mask.canvas
 loaded=ready
 mask=surface(chars.length*cw,ch)
 mask.font='500 19px "IBM Plex Mono",monospace'
 mask.textAlign='center';mask.fillStyle='white'
 for(let i=0;i<chars.length;i++)mask.fillText(chars[i],(i+.5)*cw,15,cw)
 return mask.canvas
}
type Source=HTMLVideoElement|HTMLImageElement|HTMLCanvasElement
export function characterCamera(){
 const grid=surface(cols,rows,true),out=surface(asciiWidth,ch*rows)
 const count=cols*rows
 const levels=new Uint8Array(count)
 return function draw(source:Source,c:CanvasRenderingContext2D,mirror:boolean,adjust:(grid:CanvasRenderingContext2D)=>void){
   const w=source instanceof HTMLVideoElement?source.videoWidth:source instanceof HTMLImageElement?source.naturalWidth:source.width
   const h=source instanceof HTMLVideoElement?source.videoHeight:source instanceof HTMLImageElement?source.naturalHeight:source.height
   if(!w||!h)return
   const scale=Math.min(w/asciiWidth,h/asciiHeight),sw=asciiWidth*scale,sh=asciiHeight*scale
   grid.setTransform(mirror?-1:1,0,0,1,mirror?cols:0,0)
   grid.imageSmoothingQuality='medium'
   grid.drawImage(source,(w-sw)/2,(h-sh)/2,sw,sh,0,0,cols,rows)
   grid.resetTransform()
   adjust(grid)
   const image=grid.getImageData(0,0,cols,rows),data=image.data
   const atlas=glyphs()
   out.clearRect(0,0,asciiWidth,ch*rows)
   for(let k=0;k<count;k++){
     const i=k*4,r=data[i],g=data[i+1],b=data[i+2]
     // Keep saturated reds and blues visible, even in dim party lighting.
     const light=(.24*r+.59*g+.17*b)*.72+Math.max(r,g,b)*.28
     const tone=Math.min(1,Math.max(0,(light-5)/229))
     const strength=Math.sqrt(tone)
     levels[k]=Math.round((.42*tone+.58*strength)*(chars.length-1))
     const gain=1.13+.54*(1-strength)
     data[i]=r*gain+15;data[i+1]=g*gain+16;data[i+2]=b*gain+21
     const level=levels[k]
     if(level)out.drawImage(atlas,level*cw,0,cw,ch,k%cols*cw,Math.floor(k/cols)*ch,cw,ch)
   }
   grid.putImageData(image,0,0)
   out.globalCompositeOperation='source-in'
   out.imageSmoothingEnabled=false
   out.drawImage(grid.canvas,0,0,asciiWidth,ch*rows)
   out.globalCompositeOperation='destination-over'
   out.fillStyle='#04070c';out.fillRect(0,0,asciiWidth,ch*rows)
   out.globalCompositeOperation='source-over'
   c.imageSmoothingQuality='high'
   c.drawImage(out.canvas,0,0,c.canvas.width,c.canvas.height)
 }
}
