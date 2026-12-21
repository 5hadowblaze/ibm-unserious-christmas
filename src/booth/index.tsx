import {AsciiView} from './AsciiView'
import {Reflow,flyPhoto} from '../Reflow'
import {eventTitle} from '../event'
import {useEffect,useRef,type ReactNode} from 'react'
import {swatch} from '../strip/render'
import {Camera,FlipHorizontal2,Timer,RotateCcw,X,Square,ChevronDown,PenLine,Download,CameraOff,RefreshCw} from 'lucide-react'
import {Strip,type Design} from '../strip'
import {CameraMark,Headline,Countdown,Flourish} from './art'
import {blankFour,complete,useController,type Command,type Status,type ControllerProps} from './controller'
import {usePhoneDisplay,type PhoneStatus} from './phone'
import './booth.css'
export {initialStatus,type Command,type Status} from './controller'

type BoothProps=ControllerProps&{
  design:Design; toggleAscii?:()=>void; onSave:()=>void;onEdit:()=>void;pairing:ReactNode
}
type ControlProps={design?:Design;toggleAscii?:()=>void;phone?:boolean;locked?:boolean;status:Status;photos:string[];send:(command:Command)=>void}
type SettingsProps=Pick<ControlProps,'send'|'status'|'phone'|'design'|'toggleAscii'>
const blank=blankFour()

function Settings({status:s,send,phone,design,toggleAscii}:SettingsProps){
  const busy=s.stage==='shooting'||s.stage==='printing'
  // Empty arrays are omitted when the controller snapshot comes from RTDB.
  const cameras=s.cameras??[]
  return <div className="pb-settings">
    <label className="pb-control pb-timer">
      <Timer/><select aria-label="Countdown" value={s.duration} disabled={busy}
        onChange={e=>send({type:'duration',seconds:Number(e.target.value)})}>
        {[1,2,3,5,7,10].map(n=><option value={n} key={n}>{n}s</option>)}
      </select><ChevronDown className="pb-select-icon"/>
    </label>
    <button className="pb-control" type="button" aria-label="Mirror camera" aria-pressed={s.mirrored}
      onClick={()=>send({type:'mirror'})} disabled={busy}>
      <FlipHorizontal2/>{s.mirrored?'Mirrored':'Mirror'}
    </button>
    {toggleAscii&&<button type="button" className="pb-control ascii-toggle" disabled={busy}
      aria-label="Colour ASCII" title="Colour ASCII" aria-pressed={design?.look==='Colour ASCII'} onClick={toggleAscii}>
      <b aria-hidden="true">@</b> ASCII
    </button>}
    {!phone&&(cameras.length>1||s.stage==='error')&&
      <label className="pb-control pb-camera-select">
        <Camera/><select aria-label="Laptop camera" disabled={busy} value={s.deviceId}
          onChange={e=>send({type:'camera',deviceId:e.target.value})}>
          <option value="">Default camera</option>
          {cameras.map((c,i)=><option value={c.id} key={c.id}>{c.name||'Camera '+(i+1)}</option>)}
        </select><ChevronDown className="pb-select-icon"/>
      </label>}
  </div>
}

function FilterThumb({design,src}:{design:Design;src:string}){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    let cancelled=false
    void swatch(ref.current!,src,design,()=>cancelled)
    return ()=>{cancelled=true}
  },[src,design])
  return <canvas aria-hidden="true" ref={ref} width={352} height={232}/>
}
function Thumbnails({status:s,photos,send,locked,design}:ControlProps){
  return <div className="pb-thumbs" aria-label="Photographs">
    {[0,1,2,3].map(i=>{
      const busy=s.stage==='shooting'||s.stage==='printing'||(s.stage==='camera'&&!s.ready)
      const src=photos[i]
      const label=src?'Retake photo '+(i+1):'Frame '+(i+1)
      return <button type="button" key={i} disabled={busy||!src||locked} className={'pb-thumb'+(s.index===i?' pb-current':'')}
        aria-label={label} title={label} onClick={()=>send({type:'retake',index:i})}>
        {src?<><img src={src} onLoad={e=>flyPhoto(e.currentTarget)} alt={'Photo '+(i+1)} key={src.slice(-80)}/>{design?.look==='Colour ASCII'&&<FilterThumb src={src} design={design}/>}<i><RotateCcw/></i></>:i+1}
      </button>
    })}
  </div>
}

function CaptureButtons({status:s,photos,send}:ControlProps) {
  const count=photos.filter(Boolean).length
  return <div className="pb-buttons">
    {s.stage==='shooting'?<button type="button" className="pb-button pb-stop" onClick={()=>send({type:'stop'})}>
      <Square/>Stop
    </button>:s.stage==='error'?<>
      <button className="pb-button" type="button" onClick={()=>send({type:'retry'})}><RefreshCw/>Try again</button>
      <button className="pb-textbutton" type="button" onClick={()=>send({type:'close'})}>Go back</button>
    </>:<>
      <button className="pb-button" type="button" disabled={!s.ready} onClick={()=>send({type:'start'})}>
        <Camera/>{!s.ready?'Opening camera…':count===4?'Review strip':count?'Continue':'Take four'}
      </button>
      {count>0&&<button className="pb-textbutton" type="button" disabled={!s.ready} onClick={()=>send({type:'new'})}>
        <RotateCcw/>Restart
      </button>}
      <button className="pb-close" type="button" aria-label="Close camera" title="Close camera" onClick={()=>send({type:'close'})}><X/></button>
    </>}
  </div>
}

function Start({send,photos}:Pick<ControlProps,'send'|'photos'>){
  return <button className="pb-button" type="button" onClick={()=>send({type:'open'})}>
    <Camera/>{photos.some(Boolean)?'Resume strip':'Start the booth'}
  </button>
}

export function RemoteCapture({status:s,photos,send,phone,design,toggleAscii}:ControlProps) {
  const controls={status:s,send,photos,phone,design,toggleAscii}
  return <div className="pb-remote">
    {s.stage==='welcome'?<>
      <Start send={send} photos={photos}/>
      <span className="pb-remote-label">{phone?'This phone takes the photos.':'The laptop takes the photos.'}</span>
      <Settings {...controls}/>
    </>:<>
      {s.stage==='printing'?<div className="pb-remote-print" role="status">developing…</div>:
        s.stage==='error'?<div className="pb-remote-error" role="alert">{s.error}</div>:
        s.stage==='review'?<div className="pb-remote-label">Tap a photo to retake it.</div>:
        phone?null:<div className="pb-remote-phase" aria-live="polite">
          <span>{s.stage==='shooting'?'Shot '+(s.index+1)+' of 4':s.ready?'Laptop camera ready':'Opening laptop camera…'}</span>
          {s.stage==='shooting'&&<b>{s.countdown||'✓'}</b>}
        </div>}
      <Thumbnails {...controls}/>
      {s.stage!=='printing'&&<>
        {s.stage!=='review'&&<CaptureButtons {...controls}/>}
        <Settings {...controls}/>
      </>}
    </>}
  </div>
}

export function Booth(props:BoothProps) {
  const controls=useController(props)
  return <BoothView {...props} controls={controls}/>
}
export function PhoneBooth({packet,...props}:BoothProps&{packet:PhoneStatus}){
  const controls=usePhoneDisplay(packet)
  return <BoothView {...props} controls={controls} phone playing={controls.playing}/>
}
function BoothView(props:BoothProps&{controls:ReturnType<typeof useController>;playing?:boolean}){
  const {active,photos,design,onSave,onEdit,pairing,phone,playing}=props
  const {status:s,player,send,flash}=props.controls
  const controls={status:s,send,photos,phone,design,toggleAscii:props.toggleAscii,locked:phone&&!s.ready}
  const count=photos.filter(Boolean).length
  const capture=['camera','shooting','error'].includes(s.stage)
  if(!active) return null

  return <section className={'pb-booth pb-'+s.stage} aria-label={eventTitle+' Photo Booth'}>
    <Reflow scene={s.stage==='shooting'?'camera':s.stage}/>
    {s.stage==='welcome'&&<div className="pb-welcome-wrap">
      <div className="pb-welcome-strip"><Strip design={design} photos={photos.some(Boolean)?photos:blank}/></div>
      <div className="pb-invite">
        <CameraMark/>
        <h1><span>{eventTitle}</span><strong className="pb-readable"> Photo Booth</strong><Headline/></h1>
        <p>Four photos <i aria-hidden="true">✳</i> One strip</p>
        {phone?<p>Start the camera on your phone.</p>:<Start send={send} photos={photos}/>}
      </div>
    </div>}
    <div className="pb-capture" hidden={!capture}>
      <div className="pb-caption">
        <span>{eventTitle}</span>
        <small>{phone?'Phone camera · ':''}{count} of 4 exposed</small>
      </div>
      <div className="pb-view">
        <video ref={player} muted playsInline autoPlay className={s.mirrored?'pb-mirror':''} aria-label={phone?"Phone camera preview":"Laptop camera preview"}/>
        {design.look==='Colour ASCII'&&s.ready&&(!phone||playing)&&<AsciiView player={player} design={design} mirror={s.mirrored}/>}
        {s.stage==='error'?<div className="pb-camera-error" role="alert">
          <CameraOff/><strong>Camera unavailable</strong>
          <span>{s.error}</span>
        </div>:!s.ready?<div className="pb-waking">{phone?'Allow camera access on your phone':'waking the camera…'}</div>:
          phone&&!playing&&<div className="pb-waking pb-fallback">
            {s.stage==='shooting'&&s.countdown?null:photos.some(Boolean)?<img src={photos[s.index]||photos.filter(Boolean).at(-1)} alt="Last photo"/>:<><Camera/>Frame the shot on your phone</>}
          </div>}
        {s.stage==='shooting'&&<Countdown seconds={s.countdown} index={s.index}/>}
        {s.stage!=='shooting'&&(!phone||s.ready)&&<Settings {...controls}/>}
      </div>
      <Thumbnails {...controls}/>
      {phone&&!s.ready?<div className="pb-phone-hint">Use the camera controls on your phone.</div>:<CaptureButtons {...controls}/>}
    </div>
    {(s.stage==='printing'||s.stage==='review')&&<div className="pb-proof">
      <div className="pb-sides" aria-hidden="true"><Flourish/><Flourish/></div>
      <div className="pb-printer">
        <div className="pb-feed">
          <div className="pb-print">
            <Strip design={design} photos={photos}/>
          </div>
        </div>
      </div>
      {s.stage==='printing'?<div className="pb-develop" role="status">developing…</div>:
        <div className="pb-final">
          <Thumbnails {...controls}/>
          <div className="pb-buttons">
            <button type="button" className="pb-textbutton" onClick={onEdit}><PenLine/>Edit strip</button>
            <button type="button" className="pb-button" disabled={!complete(photos)} onClick={onSave}><Download/>Save strip</button>
            {phone?<span>Retake or start a new strip on your phone</span>:
              <button type="button" className="pb-textbutton" onClick={()=>send({type:'new'})}><RotateCcw/>New strip</button>}
          </div>
        </div>}
    </div>}
    {pairing}
  </section>
}
