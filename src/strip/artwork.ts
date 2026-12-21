// All artwork is drawn at print time. Stamps use a 100 × 100 design grid.
export type Context = CanvasRenderingContext2D
export const stamps = ['Bow', 'Holly', 'Pine', 'Candy cane', 'Snowflake', 'Gingerbread', 'Star', 'Bell', 'Ribbon', 'Mistletoe', 'Present', 'Cursor', 'Heart', 'Postmark', 'Bauble', 'Snow crystal', 'Branch', 'Garland', 'Sparkles', 'Filigree', 'Sprig', 'Twinkle', 'Terminal', 'Dove'] as const
export type Stamp = typeof stamps[number]
const cream = '#ffefca', milk = '#fff7e5', coal = '#502737', green = '#365443', rouge = '#d44347', dark = '#8b233b', sage = '#85a160', amber = '#eaa844'

export function path(c:Context, s:string, fill:string, line='', weight=2) {
  const p = new Path2D(s)
  if (fill) { c.fillStyle=fill; c.fill(p) }
  if (line) { c.strokeStyle=line; c.lineWidth=weight; c.stroke(p) }
}
export function dot(c:Context, x:number, y:number, r:number, color:string) {
  c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.fillStyle=color; c.fill()
}
export function rect(c:Context, x:number, y:number, w:number, h:number, color:string) {
  c.fillStyle=color; c.fillRect(x,y,w,h)
}
export function transform(c:Context,x:number,y:number,r:number,s:number,draw:()=>void){
  c.save(); c.translate(x,y); c.rotate(r*Math.PI/180); c.scale(s,s); draw(); c.restore()
}
function pixels(c:Context, pattern:string[], palette:Record<string,string>, x=0,y=0,w=100, mirror=false) {
  const unit=w/pattern[0].length/(mirror?2:1)
  pattern.forEach((row,i)=>{
    if (mirror) row += row.split('').reverse().join('')
    for (let j=0;j<row.length;j++) if (palette[row[j]]) rect(c,x+j*unit,y+i*unit,unit+.15,unit+.15,palette[row[j]])
  })
}

function pixelBow(c:Context) {
  pixels(c,[
    '...####.............',
    '..#rrvr##...........',
    '.#rwwrrvr##.........',
    '.#rwrrrvvvr##.......',
    '#rwrrrrrvvvvr##.....',
    '#rrrwwrrrrrvvvr#####',
    '#rrrrrrwwwrrrr#rwwrr',
    '#rrrvvvvvrrrrr#rwrrr',
    '#rrrvvvvddvvvr#rrrrr',
    '.#rrvrdddddvvv#rrrrv',
    '.#rvvrrrvvvrrr#rrvvv',
    '..#vvrrrrrrvvvd#vvvv',
    '...###vvvviddd#d####',
    '......#####dvvvrrr#.',
    '.........#rvvvrrr#..',
    '........#rrrvrrr#...',
    '.......#rrrwrrr#....',
    '......#rrrwrrr#.....',
    '.....#rrrwrrr#......',
    '....####rrrrv#......',
    '........##rv#.......',
    '..........#v#.......',
    '...........#........',
  ],{'#':coal,r:'#e74a4e',w:'#ffd2ab',v:'#b0283b',i:rouge,d:'#83253c'},0,21,100,true)
}
function pixelHolly(c:Context){
  const leaf=[
    '.##..........',
    '.#gg########.',
    '#gggggggggg#.',
    '#gwwgggggg#..',
    '#ggwwgggggg#.',
    '.#ggwwgggddd#',
    '.#gggwwggdd#.',
    '.#gggggwwdd#.',
    '.#ggggggwwd#.',
    '.#ggggdddww#.',
    '.#dgddddd#ww#',
    '#dd#ddd##..##',
    '###.###......',
  ]
  const leafInk={'#':coal,g:'#849553',w:'#e8bd73',d:'#4f643e'}
  pixels(c,leaf,leafInk,0,18,54)
  transform(c,91,1,81,.92,()=>pixels(c,leaf,leafInk,0,0,54))
  const berry=['..####..','.#rrrr#.','#rwwrrr#','#rwrrrr#','#rrrrrd#','#rrrrdd#','.#dddD#.','..####..']
  const ink={'#':coal,r:rouge,d:dark,D:dark,w:'#fff2b2'}
  pixels(c,berry,ink,17,53,34); pixels(c,berry,ink,50,58,34); pixels(c,berry,ink,34,36,36)
}
function pine(c:Context, ink:string){
  pixels(c,[
    '.........*.........',
    '........***........',
    '.........*.........',
    '........ooo........',
    '.......ooogG.......',
    '......ooogggG......',
    '.....ooggggggG.....',
    '....ooggrgggggG....',
    '...ooggggggggggG...',
    '......ggGGGGG......',
    '.....ooogggggG.....',
    '....ooggggrgggG....',
    '...oog*ggggggggG...',
    '..oogggggggg*gggG..',
    '.....gggGGGGGG.....',
    '....ooogggggggG....',
    '...ooggggrgggggG...',
    '..ooggggggggggggG..',
    '.oog*gggggggg*gggG.',
    'ooggggggggggggggggG',
    '........iii........',
    '........iii........'
  ],{g:'#3c7658',o:milk,G:'#294640',r:rouge,i:ink,'*':amber},9,2,82)
}
function crystal(c:Context, ink:string) {
  for(let i=0;i<8;i++) transform(c,50,50,45*i,1,()=>{
    ;[[0,-45],[-5,-40],[0,-40],[5,-40],[0,-35],[-15,-35],[15,-35],[-10,-30],[10,-30],[0,-30],[-5,-25],[0,-25],[5,-25],[0,-20],[-15,-20],[15,-20],[0,-15],[-10,-15],[10,-15],[-5,-10],[5,-10],[0,-5]].forEach(([x,y])=>rect(c,x-2.5,y-2.5,5.1,5.1,ink))
  })
  dot(c,50,50,6,ink)
}
function fir(c:Context,ink:string){
  path(c,'M8 91 Q40 56 88 8','',ink,2.7)
  for(let i=0;i<13;i++){
    const x=19+i*5
    const y=78-i*5.2
    path(c,`M${x} ${y}q-4 -11 ${-9+i*.88} ${-32+i} M${x} ${y}q16 -4 ${31-i} ${8-i*.8}`,'',ink,1.65)
  }
  path(c,'M73 22l5 -17M76 20l14 -6M62 34l28 -9','',ink,2)
}

export function drawStamp(c:Context, type:Stamp, x:number, y:number, size:number, rot=0, ink=cream) {
  transform(c,x,y,rot,size/100,()=>{
    c.translate(-50,-50); c.lineCap='round'; c.lineJoin='round'
    const draw=(s:string, fill:string, stroke=coal, w=2.5)=>path(c,s,fill,stroke,w)
    const line=(s:string, color=ink, w=2.2)=>path(c,s,'',color,w)
    switch(type) {
      case 'Bow': pixelBow(c); break
      case 'Holly': pixelHolly(c); break
      case 'Pine': pine(c,coal); break
      case 'Snow crystal': crystal(c,ink); break
      case 'Branch': fir(c,ink); break
      case 'Candy cane':
        transform(c,50,50,24,1,()=>{
          const cane='M16 39V-18C16 -46 -22 -46 -22 -18'
          line(cane,coal,20); line(cane,milk,15)
          c.setLineDash([8,9]); c.lineCap='butt';line(cane,rouge,15)
          c.setLineDash([]); c.lineCap='round';line('M12 36V-19Q12 -36 -6 -33','#fff2d9b0',3)
        })
        drawStamp(c,'Ribbon',58,50,40,22)
        break
      case 'Snowflake':
        for(let i=0;i<6;i++)transform(c,50,50,60*i,1,()=>{
          line('M0 0V-44M-11 -34L0 -24L11 -34M-8 -21L0 -13L8 -21',ink,4)
          dot(c,0,-44,3,ink)
        })
        break
      case 'Gingerbread':
        draw('M32 31C9 -5 86 -6 68 31C100 21 101 58 70 53L85 74C94 93 70 101 61 86L50 70L39 86C31 102 7 93 16 74L30 53C-1 57 -1 21 32 31Z','#b46731','#6c3b25',4)
        line('M18 34l5 5 -5 4 3 6M81 34l-5 5 5 4 -3 6M23 70l3 5 6 -2 2 6 6 -2M77 70l-3 5 -6 -2 -2 6 -6 -2',milk,3)
        dot(c,43,17,2.7,milk);dot(c,57,17,2.7,milk);line('M42 24q7 9 16 0',milk,3)
        drawStamp(c,'Bow',50,36,28,0)
        dot(c,50,49,3.4,milk);dot(c,50,59,3.4,milk)
        break
      case 'Star':
        draw('M48 5L63 34L95 37L73 58L78 91L50 76L20 92L26 59L5 36L35 33Z','#ffc963','#985322',3.5)
        line('M15 41L39 39L48 18M27 81L30 69','#fff4bc',5)
        line('M50 70L71 82L69 61M73 51L83 41','#de8626',5)
        break
      case 'Bell':
        draw('M44 25C28 3 67 -5 56 26Z','#f1b147')
        draw('M38 78a13 13 0 1 0 24 0Z','#b36a1b')
        draw('M15 75C32 59 11 20 50 20C89 20 67 58 85 75Z',amber)
        line('M33 59Q30 35 45 31','#fff1b2',6)
        line('M62 35Q64 54 73 65','#c37516',6)
        draw('M13 69Q45 65 86 69Q96 75 86 80Q45 76 13 80Q4 75 13 69Z','#ffe390')
        drawStamp(c,'Ribbon',49,21,57)
        break
      case 'Ribbon':
        draw('M45 37Q33 75 16 80L26 82L26 92Q45 80 51 46Q51 86 72 91L73 80L83 80Q61 62 58 37Z',dark)
        draw('M45 39C-8 -20 -11 88 45 50H55C112 88 108 -20 55 39Z',rouge)
        line('M15 27Q25 19 40 36M62 35Q72 21 81 25','#ffb79a',4)
        line('M42 45Q28 35 17 44M58 45Q77 35 86 44',dark,4)
        draw('M40 37Q48 32 57 37Q62 46 57 52Q50 58 41 52Q37 43 40 37Z',rouge)
        break
      case 'Mistletoe':
        line('M22 8Q58 27 76 87M45 28L15 61M63 55L40 86M44 29L88 37',green,3.6)
        ;[[34,38,35],[65,31,-70],[61,57,-10],[44,72,33],[32,17,-13],[76,84,-62]].forEach(([a,b,r])=>transform(c,a,b,r,1,()=>{
          draw('M0 0Q16 26 3 32Q-8 31 0 0Z',sage,green,1.8)
        }))
        ;[[44,33],[54,31],[51,43],[59,52],[68,56]].forEach(([a,b])=>{dot(c,a,b,6,green);dot(c,a,b,4.5,milk)})
        break
      case 'Present':
        draw('M16 38H85V92H16Z',green);draw('M11 33H90V51H11Z',sage)
        draw('M41 33H59V92H41Z',rouge)
        drawStamp(c,'Bow',50,20,65)
        for(const x of [27,72]) for(const y of [63,80]) dot(c,x,y,3,cream)
        break
      case 'Cursor':
        pixels(c,['##..........','#w#.........','#ww#........','#www#.......','#wwww#......','#wwwww#.....','#wwwwww#....','#wwwwwww#...','#wwwwwwww#..','#wwwww#####.','#ww#ww#.....','#w#.#ww#....','##..#ww#....','.....#ww#...','......##....'],{'#':'#22211f',w:milk},13,4,73)
        break
      case 'Heart':
        pixels(c,['.####...','#wwrr##.','#wrrrrr#','#rrrrrrr','#rrrrrrr','.##rrrrr','...#rrrr','....#rrr','.....#rr','......#r','.......#'],{'#':coal,w:milk,r:rouge},1,18,98,true)
        break
      case 'Postmark':
        line('M49 5a45 45 0 1 0 1 0M50 11a39 39 0 1 0 1 0M8 40h84M8 61h84',ink,2)
        c.fillStyle=ink;c.textAlign='center';c.font='bold 13px "IBM Plex Mono",monospace'
        c.fillText('25 DEC',50,35);c.fillText('NORTH POLE',50,55)
        line('M37 69l4 4 4 -4 5 4 5 -4 4 4 4 -4')
        break
      case 'Bauble':
        line('M50 22Q34 2 47 5Q53 9 50 22Q54 4 65 5Q75 15 50 22M50 19v11')
        draw('M41 23H59V32H41Z',ink,ink)
        line('M50 30a32 32 0 1 0 1 0M22 51q28 7 56 0M20 57q30 7 60 0M19 66l9 7 9 -6 13 9 12 -9 10 6 9 -7M36 48q5 -8 11 -9')
        break
      case 'Garland':
        line('M3 26Q49 82 97 26M17 39v12M33 49v15M50 54v17M67 49v15M83 39v12')
        ;[[17,53],[33,65],[50,73],[67,65],[83,53]].forEach(([a,b])=>dot(c,a,b,4,ink))
        break
      case 'Sparkles':
        ;[[32,55,1],[77,36,.55],[61,79,.34],[12,15,.21]].forEach(([x,y,r])=>drawStamp(c,'Twinkle',x,y,r*76,0,ink))
        break
      case 'Filigree':
        line('M8 91C65 85 93 47 87 13Q60 29 79 44Q90 39 66 33Q23 26 25 54Q22 81 73 70Q91 61 68 61Q43 73 63 91M9 90Q15 65 48 61C83 58 70 17 38 25C22 29 13 46 3 31M34 80Q34 73 43 76Q49 84 34 80M61 24Q51 7 68 8Q78 16 61 24')
        break
      case 'Sprig':
        line('M50 94Q37 61 53 20M45 74Q18 68 11 47Q35 50 45 74M44 64Q65 37 89 42Q76 64 44 64M48 44Q25 36 25 15Q47 15 48 44M49 37Q49 4 68 6Q72 27 49 37')
        break
      case 'Twinkle':
        draw('M50 3Q52 45 85 50Q55 52 50 97Q47 54 15 50Q47 48 50 3Z',ink,ink,1); break
      case 'Terminal':
        draw('M7 9H93V77H7Z',cream,coal,4);rect(c,14,16,72,51,'#172e29')
        line('M24 29l13 12 -13 12M43 53h18','#8edf90',5)
        draw('M39 78H61V85H78V92H22V85H39Z',cream,coal,4); break
      case 'Dove':
        line('M7 42q14 -23 28 -5Q78 61 92 45Q79 85 43 80Q27 78 19 50L7 42l12 -1M48 43q7 -27 42 -36L69 43M33 50q5 19 35 9M6 42l6 31M10 60Q3 54 3 50M11 65Q15 52 19 55')
        dot(c,24,41,2,ink); break
    }
  })
}
