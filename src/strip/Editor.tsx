import {Reflow} from '../Reflow'
import {useEffect,useRef,useState,type PointerEvent as PE} from 'react'
import {ArrowDown,ArrowUp,Check,Copy,Maximize2,Minimize2,Redo2,RotateCcw,Trash2,Undo2} from 'lucide-react'
import {type Design,type Font,type Item,type Look,type Paper,defaultDesign,looks,papers,fonts} from './types'
import {drawStamp,type Stamp,stamps} from './artwork'
import {colors} from './paper'
import {itemHeight, swatch} from './render'
import {Strip} from './Strip'
export type EditorProps={design:Design; photos:string[]; onChange:(design:Design)=>void; onSound:()=>void}
const tabs=['Look','Press','Words','Paper'] as const
type Tab=typeof tabs[number]
const ins=['#fff5df','#f7c3b7','#9d243a','#dca04b','#234d41','#25263a']
const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x))
const newItem=(type:Item['type'],x=200,y=317,size=103,rotation=0):Item=>({
  type,x,y,size,rotation,id:crypto.randomUUID(),font:'Script',color:'',text:'Merry Christmas!'
})
function arrangement(name:string):Item[] {
  const a:Item[]=[]
  for(let i=0;i<5;i++){
    const y=67+i*250
    if(name==='Border') a.push(newItem('Sprig',24,y,77,-31),newItem('Sprig',376,y,77,31))
    if(name==='Scattered') a.push(newItem(i%2?'Heart':'Star',i%2?340:55,y,74,i%2?17:-15),newItem('Sparkles',i%2?37:357,y+94,76,14))
    if(name==='Fine line') a.push(newItem('Filigree',36,y,100,10),newItem('Filigree',364,y,100,90))
  }
  return a
}
function StampButton({kind,choose}:{kind:Stamp;choose:()=>void}){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const c=ref.current!.getContext('2d')!
    c.clearRect(0,0,124,124);drawStamp(c,kind,62,62,116)
  },[kind])
  return <button type="button" onClick={choose} aria-label={kind} title={kind}><canvas width="124" height="124" ref={ref}/></button>
}
function FilmTile({look,src,chosen,choose}:{look:Look;src:string;chosen:boolean;choose:()=>void}){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    let dead=false
    if(src&&ref.current) void swatch(ref.current,src,{...defaultDesign(),look},()=>dead).catch(()=>{})
    return ()=>{dead=true}
  },[look,src])
  return <button type="button" aria-pressed={chosen} onClick={choose}>{src&&<canvas ref={ref} width="140" height="120"/>}{look}</button>
}
function Field({name,value,onChange,min=0,max=100}:{name:string;value:number;onChange:(n:number)=>void;min?:number;max?:number}){
  return <label className="se-tune"><span>{name}</span><input aria-label={name} type="range" min={min} max={max} value={value} onChange={e=>onChange(+e.currentTarget.value)}/><output>{value}</output></label>
}
function TextField({name,value,placeholder,onChange,limit=42}:{name:string;value:string;placeholder:string;onChange:(s:string)=>void;limit?:number}){
  return <label className="se-field"><span>{name}</span><input type="text" value={value} placeholder={placeholder} maxLength={limit} onChange={e=>onChange(e.currentTarget.value)}/></label>
}
function StyleTools({color,font,onColor,onFont}:{color:string;font?:Font;onColor:(color:string)=>void;onFont?:(font:Font)=>void}){
  return <>
    {font&&onFont&&<div className="se-cluster">{(Object.keys(fonts) as Font[]).map(key=>
      <button type="button" key={key} style={{fontFamily:fonts[key],fontSize:key==='Mono'?14:20}} aria-pressed={key===font} onClick={()=>onFont(key)}>{key}</button>
    )}</div>}
    <div className="se-inks">
      <button type="button" onClick={()=>onColor('')} aria-pressed={!color}>Auto ink</button>
      {ins.map((ink,i)=><button type="button" key={ink} aria-label={['Cream ink','Pink ink','Red ink','Gold ink','Green ink','Blue ink'][i]} aria-pressed={ink===color} style={{background:ink,color:i<2?'#174934':'white'}} onClick={()=>onColor(ink)}>{ink===color&&<Check/>}</button>)}
    </div>
  </>
}
type Gesture={item:Item; box:DOMRect; startX:number;startY:number;turn:boolean; pointer:number}
const tintable=['Snowflake','Postmark','Bauble','Snow crystal','Branch','Garland','Sparkles','Filigree','Sprig','Twinkle','Dove','Text']
const resets=defaultDesign()
const tunes=['exposure','warmth','contrast','saturation','grain','texture'] as const

export function Editor({design:d,photos,onChange,onSound}:EditorProps){
  const [tab,setTab]=useState<Tab>('Look')
  const [selected,setSelected]=useState('')
  const [zoom,setZoom]=useState(false)
  const [limit,setLimit]=useState('')
  const undo=useRef<Design[]>([]),redo=useRef<Design[]>([])
  const last=useRef({name:'',at:0})
  const holder=useRef<HTMLDivElement>(null)
  const gesture=useRef<Gesture|null>(null)
  const items=d.items||[]
  const index=items.findIndex(i=>i.id===selected)
  const item=items[index] as Item|undefined
  const showHandles=tab==='Press'||tab==='Words'
  function commit(patch:Partial<Design>,group=''){
    const now=performance.now()
    if(!group||last.current.name!==group||now-last.current.at>650){
      undo.current=[...undo.current.slice(-29),d]
      if(!group)onSound()
    }
    redo.current=[]
    last.current={at:now,name:group}
    onChange({...d,...patch})
  }
  function history(back:boolean){
    const from=back?undo:redo
    const to=back?redo:undo
    const design=from.current.pop()
    if(!design)return
    to.current.push(d)
    last.current={at:0,name:''}
    onChange(design);onSound()
  }
  function add(values:Item[]){
    if(items.length+values.length>48){setLimit('There’s room for 48 pieces. Remove some before adding more.');return}
    setLimit('')
    const batch=[...items,...values]
    commit({items:batch})
    setSelected(batch[batch.length-1].id)
  }
  function update(patch:Partial<Item>,group=''){
    commit({items:items.map(v=>v.id===selected?{...v,...patch}:v)},group)
  }
  function reorder(by:number){
    if(!item)return
    const result=items.slice()
    result.splice(index,1);result.splice(index+by,0,item)
    commit({items:result})
  }
  function start(e:PE,i:Item,turn:boolean){
    if(!holder.current||gesture.current)return
    e.preventDefault();e.stopPropagation()
    setSelected(i.id)
    holder.current.setPointerCapture(e.pointerId)
    gesture.current={item:i,box:holder.current.getBoundingClientRect(),startX:e.clientX,startY:e.clientY,turn,pointer:e.pointerId}
    last.current={at:0,name:''}
  }
  function move(e:PE){
    const g=gesture.current
    if(!g||e.pointerId!==g.pointer)return
    const scale=400/g.box.width
    const {item:i}=g
    if(g.turn){
      const ox=g.box.left+i.x/scale,oy=g.box.top+i.y/scale
      const r=Math.hypot(e.clientX-ox,e.clientY-oy)/Math.max(1,Math.hypot(g.startX-ox,g.startY-oy))
      const a=(Math.atan2(e.clientY-oy,e.clientX-ox)-Math.atan2(g.startY-oy,g.startX-ox))*180/Math.PI
      const rotation=(Math.round(i.rotation+a)+540)%360-180
      update({size:clamp(Math.round(i.size*r),20,400),rotation},'pointer')
    }else{
      const x=clamp(Math.round(i.x+(e.clientX-g.startX)*scale),0,400)
      const y=clamp(Math.round(i.y+(e.clientY-g.startY)*scale),0,1200)
      update({x,y},'pointer')
    }
  }
  function end(e:PE){
    if(e.pointerId===gesture.current?.pointer){gesture.current=null;last.current={at:0,name:''}}
  }
  function choosePaper(paper:Paper){commit({paper})}
  function reset(){
    if(tab==='Look') commit(Object.fromEntries(['look',...tunes].map(k=>[k,resets[k as keyof Design]])))
    if(tab==='Press'){commit({items:items.filter(x=>x.type==='Text')});setSelected('')}
    if(tab==='Words'){commit({font:d.paper==='ASCII Christmas'?resets.font:'Script',color:'',titlePosition:0,items:items.filter(x=>x.type!=='Text')});setSelected('')}
    if(tab==='Paper')commit({paper:resets.paper})
  }
  return <div className={'se-editor'+(zoom?' se-magnify':'')}>
    <Reflow scene={tab+String(zoom)} duration={370}/>
    <div className="se-grid">
      <section className="se-viewport">
        <div className="se-preview" ref={holder} onPointerDown={()=>setSelected('')} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
          <Strip design={d} photos={photos}/>
          {showHandles&&items.map(i=><div key={i.id} className={'se-object'+(selected===i.id?' se-active':'')}
            style={{width:i.size/4+'%',height:itemHeight(i)/12+'%',left:i.x/4+'%',top:i.y/12+'%',transform:'translate(-50%,-50%) rotate('+i.rotation+'deg)'}}>
            <button type="button" aria-label={'Select '+i.type} onFocus={()=>setSelected(i.id)} onPointerDown={e=>start(e,i,false)}/>
            {i.id===selected&&<button type="button" aria-label="Resize and rotate" onPointerDown={e=>start(e,i,true)} className="se-grip"/>}
          </div>)}
        </div>
        <div className="se-history">
          <button type="button" disabled={!undo.current.length} aria-label="Undo" title="Undo" onClick={()=>history(true)}><Undo2/></button>
          <button type="button" disabled={!redo.current.length} aria-label="Redo" title="Redo" onClick={()=>history(false)}><Redo2/></button>
          <button type="button" aria-label={zoom?'Reduce preview':'Enlarge preview'} title={zoom?'Reduce preview':'Enlarge preview'} onClick={()=>setZoom(!zoom)}>{zoom?<Minimize2/>:<Maximize2/>}</button>
        </div>
      </section>
      <section className="se-sheet">
        <div role="navigation" aria-label="Strip tools" className="se-tabs">{tabs.map(t=><button type="button" aria-pressed={tab===t} onClick={()=>{setTab(t);setSelected('')}} key={t}>{t}</button>)}</div>
        <div className="se-body" key={tab}>
          {tab==='Look'&&<>
            <div className="se-film">{looks.map(look=><FilmTile key={look} look={look} src={photos.find(Boolean)||''} chosen={d.look===look} choose={()=>commit({look})}/>)}</div>
            {tunes.map(k=><Field key={k} name={k==='texture'?'Paper texture':k[0].toUpperCase()+k.slice(1)} value={d[k]} onChange={v=>commit({[k]:v},k)} min={k==='grain'||k==='texture'?0:-100}/>)}
          </>}
          {showHandles&&limit&&items.length>38&&<p role="status">{limit}</p>}
          {showHandles&&item&&<div className="se-selected">
            <div className="se-row">
              <strong>{item.type}</strong>
              <button type="button" aria-label="Send backward" title="Send backward" disabled={!index} onClick={()=>reorder(-1)}><ArrowDown/></button>
              <button type="button" aria-label="Bring forward" title="Bring forward" disabled={index===items.length-1} onClick={()=>reorder(1)}><ArrowUp/></button>
              <button type="button" aria-label="Duplicate" title="Duplicate" onClick={()=>add([{...item,id:crypto.randomUUID(),x:clamp(item.x+32,0,400),y:clamp(item.y+38,0,1200)}])}><Copy/></button>
              <button type="button" aria-label="Remove" title="Remove" onClick={()=>{commit({items:items.filter(x=>x!==item)});setSelected('')}}><Trash2/></button>
              <button type="button" aria-label="Done" title="Done" onClick={()=>setSelected('')}><Check/></button>
            </div>
            {item.type==='Text'&&<TextField name="Caption" placeholder="Merry Christmas!" value={item.text} limit={55} onChange={text=>update({text},'text')}/>}
            <Field name="Size" value={item.size} min={20} max={400} onChange={size=>update({size},'size')}/>
            <Field name="Rotation" value={item.rotation} min={-180} max={180} onChange={rotation=>update({rotation},'rotation')}/>
            {tintable.includes(item.type)&&<StyleTools color={item.color} font={item.type==='Text'?item.font:undefined} onColor={color=>update({color})} onFont={font=>update({font})}/>}
          </div>}
          {tab==='Press'&&<>
            <div className="se-cluster">{['Border','Scattered','Fine line'].map(n=><button type="button" key={n} onClick={()=>add(arrangement(n))}>{n}</button>)}</div>
            <div className="se-stamps">{stamps.map(kind=><StampButton key={kind} kind={kind} choose={()=>add([newItem(kind,155+items.length*31%105,67+(items.length+1)%5*250)])}/>)}</div>
            <p>Drag a stamp to move it. Pull the corner to turn and resize it.</p>
          </>}
          {tab==='Words'&&<>
            <div className="se-cluster"><button type="button" onClick={()=>add([newItem('Text',200,317,280)])}>+ Add a movable caption</button></div>
            {!item&&<>
              <TextField name="Title" value={d.title} placeholder="Event name" onChange={title=>commit({title},'title')}/>
              <TextField name="Date or names" value={d.date} placeholder="December 2026" onChange={date=>commit({date},'date')}/>
              <StyleTools color={d.color} font={d.font} onColor={color=>commit({color})} onFont={font=>commit({font})}/>
              <Field name="Position" value={d.titlePosition} min={-1024} max={20} onChange={titlePosition=>commit({titlePosition},'position')}/>
            </>}
            {item&&<button type="button" onClick={()=>setSelected('')}>Edit title & date</button>}
          </>}
          {tab==='Paper'&&<div className="se-papers">{papers.map(paper=><button type="button" key={paper} aria-label={paper} aria-pressed={paper===d.paper} onClick={()=>choosePaper(paper)}>
            <Strip design={{...defaultDesign('',''),paper}} width={110} photos={[]}/>{paper}
          </button>)}</div>}
          <button type="button" className="se-reset" onClick={reset}><RotateCcw/>{tab==='Press'?'Clear stamps':tab==='Words'?'Clear captions & styling':'Reset '+tab.toLowerCase()}</button>
          {showHandles&&items.length>0&&<div className="se-layers">{items.map((v,i)=><button type="button" aria-pressed={selected===v.id} key={v.id} onClick={()=>setSelected(v.id)}>{i+1}. {v.type}</button>)}</div>}
        </div>
      </section>
    </div>
  </div>
}
