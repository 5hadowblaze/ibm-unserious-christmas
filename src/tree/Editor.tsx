import {greeting,period} from './greeting'
import {memo} from 'react'

// Cue times correspond to the first visible cell of each effect.
const [company,tone,holiday]=greeting.split(' ')
const source:[number,string][]=[
  [0,'import xmas, pine, snow'],
  [.49,'from xmas import lights, star'],
  [1.25,''],
  [1.4,'def christmas_tree(t, guests):'],
  [2.13,'    frame = snow.fill(t)'],
  [2.8,'    tree = pine.grow(t)'],
  [3.54,'    tree.turn(-0.45 * t)'],
  [4.2,'    tree.frost(t)'],
  [4.79,'    bulbs = lights.spiral('],
  [5.41,'        tree, turns=4,'],
  [6.08,'        color="honey"'],
  [6.69,'    )'],
  [6.94,'    bulbs.twinkle(t)'],
  [7.88,'    glass = tree.baubles('],
  [8.7,'        "ruby", "silver",'],
  [9.48,'        "gold"'],
  [10.04,'    )'],
  [10.22,'    glass.shimmer(t)'],
  [11.03,'    crown = star.build(t)'],
  [11.81,'    tree.top(crown)'],
  [12.6,'    crown.shine(t)'],
  [13.48,'    '],
  [13.59,'    for guest in guests:'],
  [14.47,'        tree.decorate('],
  [15.31,'            guest.portrait,'],
  [16.25,'            glow="warm"'],
  [17.08,'        )'],
  [17.53,'    frame.draw(tree)'],
  [18.43,'    frame.spell('],
  [19.21,'        "'+company+' "'],
  [19.84,'        "'+tone+' "'],
  [20.47,'        "'+holiday+'",'],
  [21.13,'        glyphs=tree.letters'],
  [21.98,'    )'],
  [22.29,'    frame.glow(t)'],
  [23.24,'    return frame'],
  [24.02,''],
  [24.34,'# let it snow...'],
  [25.46,''],
]
const guestSource:[number,string][]=[
  [0,'guest = await xmas.receive()'],
  [.7,'bauble = ornament('],
  [1.12,'    portrait=guest.selfie,'],
  [1.66,'    arc=guest.name,'],
  [2.07,'    glow="warm"'],
  [2.45,')'],
  [2.62,'tree.decorate(bauble)'],
  [3.44,''],
]
const tokenize=/(".*?"?|#.+|\b(?:from|import|def|for|in|return|await)\b|[.\d]+\d|\d+|[a-z_]+(?=\())/g
function syntax(line:string){
  return line.split(tokenize).map((token,k)=>{
    if(k%2===0) return token
    const tint=token.startsWith('"')?'#bfdc9a':token.startsWith('#')?'#88a2aa':
      /^\d/.test(token)?'#f8c273': /^(from|import|def|for|in|return|await)$/.test(token)?'#f382ae':'#91b9f3'
    return <span key={k} style={{color:tint}}>{token}</span>
  })
}
export const Editor=memo(function Editor({cycle,arrival}:{cycle:number;arrival:number}){
  const event=arrival>=0 && arrival<3.45
  const script=event?guestSource:source
  const t=event?arrival:cycle
  const last=script.findLastIndex(([start])=>start<=t)
  const start=script[last]?.[0]??0
  const cursor=(t-start)/Math.max(.05,(script[last+1]?.[0]??period)-start)
  return <section className="pine-ide" aria-label="Animated Christmas Python script">
    <div className="pine-ide-title"><i/><i/><i/><span>christmas.py</span></div>
    <div className="pine-ide-body">
      <div key={event?'new':last<3?'start':'typing'} style={{transform:'translateY('+Math.min(0,6-last)*1.58+'em)'}}>
        {script.map(([,line],i)=> i<=last?
          <div key={i} className="pine-line">
            <span className="pine-number">{i+1}</span>
            {syntax(i===last?line.substring(0,Math.floor(line.length*Math.min(1,cursor*1.17))):line)}
            {i===last&&<span className="pine-cursor"/>}
          </div>:null)}
      </div>
    </div>
  </section>
})
