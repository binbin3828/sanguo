// Fortifications for the campaign plates. Coordinates below are local to the
// plate, in 80 × 58 survey units. The live objective and its marker are separate.
//
// City             masonry   tiles     pillars   silk      fabric     eaves    ornament
const ateliers = {
  西凉: ['ba8b59','4e534f','6f3720','aa3721','loess',  'beacon', 'sun'],
  北平: ['958a78','354755','6b3929','29516b','ashlar', 'watch',  'star'],
  襄平: ['867e71','3b4e51','522f20','832b29','logs',   'beacon', 'horn'],
  安定: ['c49e6a','6a5037','7c3821','96442a','loess',  'march',  'lozenge'],
  晋阳: ['857b6d','3d4748','722f1e','8b301d','rubble', 'watch',  'horn'],
  平原: ['b59d7c','536265','763321','a4572a','loess',  'hall',   'wheat'],
  南皮: ['988778','36454b','632b1a','80363b','brick',  'court',  'star'],
  北海: ['a09882','365958','853a25','2e6961','lime',   'swept',  'wave'],
  天水: ['a78e6d','4a5853','67402a','a34923','rubble', 'march',  'cloud'],
  河内: ['a39380','4d5256','7a3523','364d62','ashlar', 'hall',   'lozenge'],
  长安: ['aa9175','37474b','8e2619','b52b1c','brick',  'court',  'sun'],
  邺:   ['8d857e','374953','712b27','55384d','ashlar', 'court',  'cloud'],

  汉中: ['92846b','394b43','663522','893a21','rubble', 'march',  'wheat'],
  洛阳: ['ac9c85','44534e','922a18','ac331c','ashlar', 'court',  'lotus'],
  许昌: ['92897c','3b4654','7d3121','354760','brick',  'hall',   'star'],
  小沛: ['ad9675','59554a','773c24','984725','loess',  'watch',  'wheat'],
  下邳: ['948778','3b5658','723520','436161','brick',  'swept',  'wave'],
  梓潼: ['847c69','414a40','60371d','98402b','logs',   'watch',  'cloud'],
  宛城: ['a4856c','4b4d4a','7f3225','8b3028','brick',  'march',  'sun'],
  寿春: ['9f907e','455658','733421','2c6162','ashlar', 'swept',  'lotus'],
  建业: ['a29a89','2f514e','872e1a','a5291d','brick',  'court',  'wave'],
  吴:   ['b3a996','36494f','842b20','714337','lime',   'swept',  'lotus'],
  成都: ['a5917b','3c5149','8e3220','993420','ashlar', 'court',  'wheat'],
  棉竹: ['92846a','4c5642','693720','aa571e','logs',   'march',  'lozenge'],

  襄阳: ['8a8980','395053','862e1e','8a2b21','ashlar', 'watch',  'wave'],
  江夏: ['928975','325655','783d25','236166','rubble', 'swept',  'wave'],
  庐江: ['a3987e','434f53','763722','95432a','brick',  'swept',  'wheat'],
  会稽: ['aca68f','36554f','733925','386252','lime',   'swept',  'cloud'],
  云南: ['a78058','67482d','6c3218','b34919','logs',   'beacon', 'sun'],
  巴郡: ['947a5f','45453a','6d3722','ae411e','logs',   'watch',  'lozenge'],
  武陵: ['8d8064','384e41','5f3220','805337','logs',   'swept',  'horn'],
  长沙: ['a68f78','404b51','8a331d','ad3722','brick',  'hall',   'lotus'],
  柴桑: ['8c8a7b','315255','763021','1f6367','ashlar', 'hall',   'wave'],
  零陵: ['90856c','425447','6b3820','913825','rubble', 'swept',  'lozenge'],
  桂阳: ['a78a67','5a5545','7d3922','a65625','rubble', 'beacon', 'wheat'],
  豫章: ['9a907a','39524c','833622','477065','lime',   'hall',   'cloud'],
}

const half = 15
const top = -22
const lip = -9
const rise = 30
const ink = '#2d241e'
const ochre = '#bd803a'
const gold = '#eaca81'
const light = '#fff0c8'
const umber = '#39271b'

function pigment(hex, value = 0) {
  const n = parseInt(hex, 16)
  return 'rgb(' + [n >> 16, (n >> 8) & 255, n & 255]
    .map(x => Math.max(0, Math.min(255, Math.round(x + value)))).join(',') + ')'
}

// The artwork is built offline. A re-export of an unchanged plate must not
// move a flag, change a brick joint or make new cracks appear in the stone.
function seeded(key) {
  let state = 2166136261
  for (const c of key) state = Math.imul(state ^ c.charCodeAt(0), 16777619)
  return () => {
    state = Math.imul(1664525, state) + 1013904223 | 0
    return (state >>> 0) / 4294967296
  }
}

// Merge the wall cells before dressing the faces. Each row has a walk and a
// narrow return to the next row. Intersections keep two-tile deep works solid
// and preserve courtyards, isolated redoubts and staggered corners.
function courses(rows) {
  const spans = rows.map(row => {
    const runs = []
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== '#') continue
      const start = i
      while (row[i + 1] === '#') i++
      runs.push([start * 80 + (row[start - 1] === '+' ? 0 : 40 - half),
        i * 80 + (row[i + 1] === '+' ? 80 : 40 + half)])
    }
    return runs
  })
  const bands = []
  spans.forEach((here, j) => {
    const y = j * 58 + 29
    bands.push({y:y + top, end:y + lip, runs:here})
    const joins = []
    for (const [a,b] of here) for (const [c,d] of spans[j + 1] || []) {
      if (Math.min(b,d) > Math.max(a,c)) joins.push([Math.max(a,c),Math.min(b,d)])
    }
    bands.push({y:y + lip, end:y + 58 + top, runs:joins})
  })
  return bands
}

function exposed(a, b, neighbours, paint) {
  for (const [l,r] of neighbours || []) {
    if (l >= b) break
    if (a < l) paint(a, l)
    a = Math.max(a, r)
  }
  if (a < b) paint(a,b)
}

export function paintRamparts(ctx, {city, from, rows, dx = 80, dy = 58}) {
  const style = ateliers[city]
  if (!style || !rows.some(row => row.includes('#') || row.includes('+'))) return
  const [stone, tile, wood, silk, fabric, eaves, ornament] = style
  const rand = seeded(city + '/' + (from || ''))
  const bands = courses(rows)
  const earth = fabric === 'loess', logs = fabric === 'logs', rough = fabric === 'rubble'
  const court = eaves === 'court', humid = fabric === 'lime' || ornament === 'wave' || eaves === 'swept'
  const rock = n => pigment(stone,n)
  const timber = n => pigment(wood,n)
  const slate = n => pigment(tile,n)
  const cloth = n => pigment(silk,n)
  const mortar = rock(-51)
  const cap = rock(40)
  const trim = court || eaves === 'swept' ? gold : '#c89453'
  const rect = (color,x,y,w,h) => {
    ctx.fillStyle = color
    ctx.fillRect(x,y,w,h)
  }
  function trace(coords) {
    ctx.beginPath()
    ctx.moveTo(coords[0],coords[1])
    for (let i = 2; i < coords.length; i += 2) ctx.lineTo(coords[i],coords[i+1])
  }
  function poly(color,...coords) {
    trace(coords)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
  }
  function stroke(color,w,...coords) {
    trace(coords)
    ctx.strokeStyle = color
    ctx.lineWidth = w
    ctx.stroke()
  }
  function oval(color,x,y,rx,ry = rx) {
    ctx.beginPath()
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2)
    ctx.fillStyle = color
    ctx.fill()
  }
  function wash(y,h,...colors) {
    const g = ctx.createLinearGradient(0,y,0,y+h)
    colors.forEach((color,i) => g.addColorStop(i / (colors.length-1),color))
    return g
  }
  function flecks(x,y,w,h,count) {
    for (let k = 0; k < count; k++) {
      const px = x + rand() * w, py = y + rand() * h
      rect(rand() < .55 ? '#33261343' : '#fff5ca5c',px,py,.3+rand()*1.6,.4+rand()*.75)
    }
  }
  function foot(x,y,w) {
    // Scattered ground contact, without a hard outline across the grass.
    rect(wash(y-3,7,'#19150895','#32250e65','#27211200'),x-1,y-3,w+4,7)
    for (let k = 0; k < w * (humid ? .46 : earth ? .11 : .26); k++) {
      const px = x + rand()*w, py = y + rand()*3 - 1
      const size = .6+rand()*2
      oval('#2b241451',px+.7,py+.5,size*1.1,size*.55)
      if (rand() < .3) {
        oval(rock(-20),px,py,size,size*.57)
        oval(rock(32),px-.3,py-.5,size*.75,size*.26)
      } else {
        const hue = humid ? '#454d23' : '#605629'
        stroke(hue,1.1,px-1.6,py-size,px,py,px+1.2,py-size*2)
        stroke(rand() < .5 ? '#b59f50' : '#8e893b',.9,px+.4,py,px-.5,py-size*1.8)
      }
    }
  }
  function blockwork(a,b,y,h) {
    const courses = h < rise ? Math.max(2,Math.round(h/5)) : fabric === 'brick' ? 7 : rough ? 4 : 5
    const step = h / courses, nominal = step * (rough ? 1.8 : 2.4)
    rect(mortar,a,y,b-a,h)
    for (let j = 0; j < courses; j++) {
      const sy = y+j*step
      let x = a
      while (x < b-.01) {
        let w = Math.min(b-x, nominal*(x === a && j%2 ? .56 : .78+rand()*.45))
        if (b-x-w < nominal*.27) w = b-x
        const d = Math.floor(rand()*(rough ? 38 : 26))-(rough ? 21 : 13)
        const chip = rand() * (rough ? 2.2 : .65)
        poly(rock(d),x+.2,sy+chip+.2,x+w-.6,sy+.1,x+w-.25,sy+step-.55,
          x+chip,sy+step-.35,x+.2,sy+step-1.6)
        stroke(rock(d+31),.65,x+.4+chip,sy+chip+.55,x+w-.85,sy+.48)
        if (w > 5) {
          stroke(rock(d-25),.65,x+w-.62,sy+.8,x+w-.55,sy+step-1,x+.85+chip,sy+step-.72)
          if (rand() < .6) stroke('#fbe7b337',.7,x+1,sy+step-1.6,x+w*.65,sy+step-2)
        }
        x += w
      }
    }
    flecks(a,y,b-a,h,(b-a)*.82)
  }
  function mudwork(a,b,y) {
    rect(rock(-2),a,y,b-a,rise)
    for (let j=0; j<6; j++) {
      const sy = y + j*4
      for (let x=a; x<b;) {
        const w = Math.min(b-x,9+rand()*30)
        poly(rock(Math.round(rand()*16)-9),x,sy,x+w,sy,x+w,sy+3.8,x,sy+4.3)
        stroke('#71482770',.55,x,sy+3.5,x+w,sy+3.9)
        x+=w
      }
    }
    for(let x=a+9; x<b-4; x+=19) {
      rect(rock(31),x,y+11.2,2,2)
      rect(mortar,x,y+10.5,2,1.8)
      if (rand()<.45) stroke('#6645299c',.75,x+2,y+2,x+4,y+6,x+3,y+8,x+5,y+11)
    }
    blockwork(a,b,y+23,7)
    flecks(a,y,b-a,24,(b-a)*2)
  }
  function stockade(a,b,y) {
    blockwork(a,b,y+18,rise-18)
    rect(umber,a,y,b-a,19)
    for (let x=a; x<b; x+=5) {
      const w=Math.min(b-x,5)
      rect(timber(rand()*28+4),x,y,w-.4,18)
      rect('#d49d5c9f',x+.25,y,.8,18)
      rect('#271c1663',x+w-1.3,y,1,18)
      stroke('#30180572',.6,x+1.4,y+3,x+2.6,y+8,x+1.6,y+17)
    }
    for (const h of [3,15]) {
      rect(ink,a,y+h,b-a,3)
      rect(timber(21),a,y+h,b-a,2)
      rect('#d0955b',a,y+h,b-a,.5)
    }
    for(let x=a+2; x<b-5; x+=23) {
      rect(ink,x,y,4,20)
      rect(timber(8),x,y,3,19)
      rect('#ae7341',x,y,.9,19)
      for (const h of [4,16]) oval('#d5a155',x+1.5,y+h,.8)
    }
  }
  function wall(a,b,y) {
    const w = b-a
    if (logs) stockade(a,b,y)
    else if (earth) mudwork(a,b,y)
    else blockwork(a,b,y,rise)
    rect(wash(y,rise,'#170f08a1','#6249291c','#f1bb6c04','#2d281e50','#231d17bb'),a,y,w,rise)
    // Offsets and putlog holes follow the length of the run, not tile centres.
    if (w>63 && !earth && !logs) {
      const count = Math.floor(w/(court ? 120 : 90))
      for (let i=1; i<=count; i++) {
        const x=a+Math.round(w*i/(count+1))-3.5
        rect('#27190755',x-1,y,8,14)
        rect(rock(20),x,y+5,6,7)
        rect(rock(-61),x+.5,y+4,5,6.8)
        rect(ink,x+1.3,y+4.5,2.7,5.6)
        rect(rock(15),x-.5,y+2.5,7,1.5)
      }
    }
    for(let i=0; i<w/10; i++) {
      const x=a+rand()*w, h=rand()*rise*.72
      rect(wash(y,h,'#241a0e40','#61431900'),x,y,rand()*3+.7,h)
    }
    foot(a,y+rise,w)
  }
  function parapet(a,b,y,far) {
    const w = b-a
    const pitch = logs ? 12 : court ? 17 : earth ? 19 : 16
    const n = Math.max(1, Math.round(w/pitch))
    const step = w/n, height = far ? 3 : 6
    const face = logs ? timber(16) : rock(far ? -13 : 4)
    rect('#281e167d',a,y,w,far ? 2 : 3)
    rect(logs ? timber(-16) : rock(-34),a,y-3,w,4)
    rect(logs ? timber(26) : rock(18),a,y-2.7,w,2)
    rect(logs ? '#b67f45' : cap,a,y-3,w,1)
    for (let i = 0; i < n; i++) {
      const x = a+step*(i+.18), mw = step*(logs ? .43 : .58), v = y-height-2
      const k = rand()*.75
      if (!far) poly('#2f1c104f',x+mw*.6,y,x+mw,y-3,x+mw+3,y+.5,x+mw+1,y+2.1)
      rect(mortar,x-.4,v,mw+.8,height+1.4)
      rect(face,x,v+.3,mw,height+.5)
      rect(logs ? timber(-7) : rock(-23),x+mw-1.2,v,1.3,height+1)
      if (logs) {
        stroke('#4c2d19',.7,x+mw*.51,v,x+mw*.51,y-2)
        rect('#d5a673',x+.3,v,.75,height+.6)
        rect(ink,x-.25,v+1,mw+.5,1)
      } else if (!far) {
        stroke('#54362080',.65,x,v+3.6,x+mw,v+3.6)
        rect('#fce5b565',x+.25,v,.85,height)
        if (i%3===1 && mw>6) rect(rock(-65),x+mw*.5,v+1.4,1,2.5)
      }
      poly(logs ? '#c1905f' : rock(41+k*15),x-.55,v+.25,x-.15,v-1.6+k,x+mw-.3,v-1.6,x+mw+.5,v+.25)
      stroke('#fce8c49c',.8,x-.5,v+.2,x+mw+.35,v+.2)
    }
  }
  function flank(x,y,bottom,side) {
    const l=x-(side===1 ? 5 : 0), h=bottom-y
    const shade = logs ? timber(7) : rock(-3)
    rect('#241b16a8',l-1,y,7,h+1)
    rect(shade,l,y,5,h)
    rect(logs ? '#b38252' : rock(34),l+.2,y,1.6,h)
    for(let sy=y; sy<bottom-.8; sy+=10) {
      const length=Math.min(bottom-sy,6.5)
      rect('#2e2419ab',l-.5,sy+2,6,length+1)
      rect(logs ? timber(14) : rock(7),l-.5,sy,6,length+1.3)
      rect(logs ? '#c38d57' : cap,l-.5,sy,6,length*.66)
      rect('#fff1c796',l-.5,sy,6,1)
      rect('#271d175b',l+4,sy,1.5,length+1.3)
    }
  }
  function walkway(a,b,y,h) {
    rect(logs ? timber(11) : rock(9),a,y,b-a,h)
    const stride=logs ? 4 : 7
    for(let j=0; j<h; j+=stride) {
      stroke('#281e185c',.8,a,y+j,b,y+j)
      stroke('#fae1b54d',.7,a,y+j+.9,b,y+j+.9)
      if (!logs) for(let x=a+8+(j%2)*7; x<b; x+=15) {
        rect('#38251470',x,y+j,.8,Math.min(h-j,6.5))
      }
    }
    rect('#402a1f4f',a,y,7,h)
    rect('#382d2145',b-5,y,5,h)
    flecks(a,y,b-a,h,(b-a)*h/64)
    flank(a,y,y+h,-1)
    flank(b,y,y+h,1)
  }
  function emblem(x,y,r) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(r,r)
    if (ornament === 'sun' || ornament === 'lotus') {
      const n = ornament==='sun' ? 8 : 5
      for (let k=0; k<n; k++) {
        ctx.rotate(Math.PI*2/n)
        if (n===5) oval(gold,0,-.55,.24,.43)
        else stroke(gold,.19,0,-.64,0,-1)
      }
      oval(gold,0,0,.46)
      oval(ochre,0,0,.21)
    } else if (ornament === 'wave' || ornament === 'cloud') {
      for(const shift of [-.3,.34]) stroke(gold,.24,-1,shift,-.54,shift-.33,.41,shift+.19,1,shift-.2)
      if (ornament==='cloud') oval(gold,0,-.6,.43)
    } else if (ornament === 'wheat') {
      stroke(gold,.2,0,-1,0,1)
      for(let k=-.6; k<.7; k+=.53) stroke(gold,.27,-.65,k,0,k+.42,.65,k)
    } else if (ornament === 'horn') {
      stroke(gold,.26,-1,-.88,-.68,.2,0,.75,.68,.2,1,-.88)
      poly(gold,-.22,0,0,-1,.22,0,0,.43)
    } else {
      poly(gold,0,-1,.9,0,0,1,-.9,0)
      if (ornament === 'star') poly(gold,-.7,-.72,.7,.72,.7,-.72,-.7,.72)
      oval(ochre,0,0,.33)
    }
    ctx.restore()
  }
  function pennant(x,y,s) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(s,s)
    stroke(ink,2,-1,0,-1,-25)
    stroke('#d2a364',.85,-1.4,-1,-1.4,-26)
    poly(trim,-2.2,-25,-1.1,-29,.35,-25)
    stroke(ink,2,-2,-23,13,-23)
    stroke(trim,.9,-1,-23.6,14,-23.6)
    poly('#362117af',0,-21,13,-22,17,-8,10,-10,4,-6)
    poly(cloth(-15),0,-22,12,-22,15,-8,9,-11,3,-7)
    poly(cloth(17),0,-22,6,-22,8,-13,3,-7)
    stroke(trim,.7,1,-21,11,-21,13.6,-10,9,-12.3,3.9,-9)
    stroke(cloth(12),1.1,11,-22,16,-21,20,-23)
    emblem(7,-16,3.2)
    ctx.restore()
  }
  function lantern(x,y,s) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(s,s)
    const glow=ctx.createRadialGradient(0,5,.2,0,5,10)
    glow.addColorStop(0,'#ffb638aa')
    glow.addColorStop(1,'#ed6e1700')
    oval(glow,0,5,10)
    stroke('#281712',1.7,0,-2,0,3)
    stroke('#df9a45',.9,0,6,0,13)
    oval('#4b1c10',0,5,3.9,5.2)
    oval('#b9280d',0,5,3.3,4.6)
    oval('#ff6a18',-.4,5,2.6,4.2)
    oval('#ffc04d',-.8,5,1.35,3.4)
    oval('#ffe697',-1.1,4,.76,2)
    for(const v of [.5,9]) {
      rect(ink,-2.3,v,4.6,1.4)
      rect(gold,-1.8,v,3.6,.7)
    }
    rect('#c32712',-.95,11,1.9,2.8)
    ctx.restore()
  }
  // Low, flared roofs. Draw the curved rows and the taper of each pan tile
  // separately so that the ridges still catch the light on small displays.
  function roof(x,y,r,span=r) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(span,r)
    const lift = eaves==='swept' ? 10 : eaves==='beacon' ? 3 : court ? 7 : 5
    const crest = eaves==='march' ? 26 : eaves==='watch' ? 17 : 21
    const height = eaves==='beacon' ? 10 : eaves==='watch' ? 16 : 13
    const curve = t => -lift*Math.pow(Math.abs(t),3.7)
    const ridge = t => -height - 1.3*t*t
    function profile(t,v) {
      const w = crest+(41-crest)*v
      return [t*w,ridge(t)*(1-v)+curve(t)*v+Math.sin(v*Math.PI)*1.6]
    }
    const underside = [], outline = [], returnEdge = []
    for(let i=-24; i<=24; i++) {
      const t=i/24
      outline.push(...profile(t,1))
      returnEdge.unshift(...profile(t,1))
      underside.unshift(t*41,curve(t)+3.3)
    }
    poly(ink,...outline,...underside)
    stroke('#bc854a',1.2,...outline.map((v,i)=>i%2 ? v+1.9 : v))
    poly(wash(-height,height,slate(-34),slate(10),slate(-24)), -crest,-height-1.3, crest,-height-1.3,...returnEdge)
    for(let i=1; i<=3; i++) {
      const row=[]
      for(let j=-10;j<=10;j++) row.push(...profile(j*.1,i*.235))
      stroke('#111b20a3',.8,...row)
    }
    for(let i=-12; i<=12; i++) {
      const t=i/12
      const line=[]
      for(let k=0; k<=5; k++) line.push(...profile(t,k*.2))
      stroke(slate(-36),2.5,...line)
      stroke(slate(44+rand()*24),1.35,...line.map((v,i)=>i%2 ? v : v-.67))
      stroke('#efe5c99c',.65,...line.slice(4,10).map((v,i)=>i%2 ? v : v-.91))
      const [u,v]=profile(t,1)
      oval('#191e1b',u,v+.7,1.58,1.42)
      oval(slate(79),u-.25,v+.45,.99,.8)
      oval(slate(-14),u-.15,v+.55,.47)
    }
    const ridgePoints = [-crest,-height-1.3,0,-height,crest,-height-1.3]
    stroke(ink,4,...ridgePoints)
    stroke(slate(55),2.5,...ridgePoints)
    stroke('#f5dfac',.8,-crest,-height-2.2,0,-height-.82,crest,-height-2.2)
    for(const side of [-1,1]) {
      ctx.save()
      ctx.scale(side,1)
      const rake=[crest,-height-1.3,29,-height+4,36,-lift+1.2,41,-lift,43,-lift-3]
      stroke(ink,3.8,...rake)
      stroke(slate(59),2.35,...rake)
      stroke(trim,.94,...rake.map((v,i)=>i%2 ? v-.76 : v))
      stroke(ink,3.4,crest-5,-height-1,crest,-height-2,crest+2,-height-5)
      stroke(trim,1.7,crest-5,-height-1.4,crest,-height-2.2,crest+2,-height-5.6)
      oval(trim,crest+1,-height-5,1.5)
      oval(light,crest+.55,-height-5.8,.64)
      if (court || eaves==='swept') {
        for(const d of [30,34]) {
          const v = -height+3.6+(d-30)*.63
          oval(ink,d,v,1.75)
          oval(trim,d-.3,v-.6,1.15)
        }
        stroke(ochre,1.4,40,-lift-1,42,-lift-5,40,-lift-6)
      }
      ctx.restore()
    }
    if (court || ornament==='sun') {
      oval(ink,0,-height-1.2,3.25)
      oval(ochre,0,-height-1.5,2.6)
      oval(light,-.45,-height-2,1.55)
    }
    ctx.restore()
  }
  function pillar(x,y,h,w) {
    const a=x-w*.5
    rect('#2c1b14',a-1,y,w+2,h)
    rect(timber(4),a,y,w,h-2)
    rect(timber(32),a+.75,y,w*.34,h-2)
    rect('#ffc47860',a+.65,y,1,h-2)
    rect('#27140f69',x+w*.27,y,w*.23,h-2)
    for(const sy of [y+4,y+h-7]) {
      rect(ink,a-.6,sy,w+1.2,2.2)
      rect(ochre,a-.6,sy,w+1.2,.8)
      oval(gold,x,sy+1.2,.7)
    }
    rect(mortar,a-1.7,y+h-4,w+3.4,6)
    rect(rock(12),a-1,y+h-3.5,w+2,4)
    rect(cap,a-1.6,y+h-4,w+3.2,1.3)
    rect(rock(36),a-1.1,y+h-3.3,1.6,3.5)
  }
  function lintel(width,y,sign=true) {
    const w=width
    rect(ink,-w,y-2,w*2,8)
    rect(timber(15),-w,y+1,w*2,3)
    rect('#f8d180a8',-w,y+3,w*2,.8)
    rect(slate(-19),-w+2,y+.5,w*2-4,1.5)
    for(const side of [-1,1]) {
      ctx.save()
      ctx.scale(side,1)
      poly(ink,w-4,y-1,w-19,y+4,w-11,y+10,w-5,y+10)
      stroke(timber(19),2.7,w-19,y+4,w-12,y+8,w-5,y+8)
      stroke(trim,.8,w-18,y+4,w-12,y+7.5,w-6,y+7.5)
      for (let j=0;j<3;j++) {
        const x=w-9+j*1.6
        rect(ink,x-5,y+1-j*2,10,2.8)
        rect(timber(30),x-4.6,y+1-j*2,9.2,1.9)
        rect(trim,x-2,y+1-j*2,3.8,.9)
      }
      ctx.restore()
    }
    if(!sign)return
    const plaque = court ? 10 : 7
    rect('#2c1d12',-plaque-1,y-.6,plaque*2+2,9)
    rect(trim,-plaque,y,plaque*2,7.5)
    rect(slate(-23),-plaque+.8,y+.75,plaque*2-1.6,5.9)
    emblem(0,y+3.6,2.77)
    for(const s of [-1,1]) stroke(trim,.7,s*3.6,y+3.7,s*(plaque-1.5),y+3.7)
  }
  function gateTrim() {
    // Side fittings stop short of the light opening between the door leaves.
    if (eaves==='march') {
      // Wedge-cut arch stones are confined to the head of the gateway.
      for (let i=0;i<11;i++) {
        const a=Math.PI*i/11, b=Math.PI*(i+1)/11
        const at=(t,r)=>[Math.cos(t)*(17+5*r),-2-Math.sin(t)*(9+4*r)]
        poly(rock(i%2 ? 8 : 28),...at(a,0),...at(a,1),...at(b,1),...at(b,0))
        stroke(mortar,.8,...at(a,0),...at(a,1))
        stroke(ink,1.2,...at(a,0),...at(b,0))
      }
    }
    for (const side of [-1,1]) {
      ctx.save()
      ctx.scale(side,1)
      if (court || eaves==='swept') {
        const x=court ? 35 : 32
        poly('#2817128a',x-3,-10,x+5,-10,x+6,10,x+1,15,x-3,11)
        poly(cloth(-17),x-4,-11,x+4,-11,x+4,9,x,13,x-4,9)
        poly(cloth(17),x-3,-11,x+1,-11,x,12,x-3,9)
        stroke(trim,.7,x-3,-10,x-3,8,x,11,x+3,8,x+3,-10)
        emblem(x,-1.5,2.65)
        stroke(ochre,1.2,x,12,x,15)
        oval(gold,x,14,.85,1.4)
        if (court) {
          stroke(ink,3.8,26,-23,34,-22,47,-18,51,-20)
          stroke(slate(60),2,26,-24,34,-23,47,-19,51,-21)
          stroke(gold,.8,26,-25,34,-24,47,-20,51,-22)
        }
      } else if (eaves==='beacon') {
        for(const x of [32,37]) {
          poly(ink,x-2.5,20,x-2.5,-15,x,-21,x+2.5,-15,x+2.5,20)
          poly(timber(27),x-1.9,19,x-1.9,-15,x,-20,x+.9,-15,x+.9,19)
          stroke('#ce975d',1,x-1.2,-14,x-1.2,18)
        }
        for(const y of [-11,11]) {
          rect(ink,29,y,11,4.2)
          rect('#9f7645',29,y,11,1)
          for (const x of [32,37]) oval(gold,x,y+2.6,.72)
        }
      } else if (eaves==='watch') {
        rect(ink,31,-18,9,37)
        blockwork(31,40,-13,32)
        rect(rock(32),31,-13,1.4,32)
        roof(37,-13,.32)
      } else if (eaves==='hall') {
        stroke(ink,3,28,-4,36,-12)
        stroke(timber(32),1.8,28,-4,36,-12)
        oval(trim,30,-6,.9)
      }
      ctx.restore()
    }
  }
  // A double-width gate has one opening. Recess the open doors into the
  // returns, keeping both lane centres (±40) and the space between them clear.
  function wideGate(x,y) {
    ctx.save()
    ctx.translate(x,y)
    const frontier=eaves==='beacon'||eaves==='watch'
    const arch=eaves==='march'
    const swept=eaves==='swept'
    // Shade the paving under the whole gallery. A continuous sill meets
    // the two tracks in the field, including when a road bends at the gate.
    if(!logs&&!earth){
      // Worn flagstones widen towards the front lip of the threshold.
      for(let i=0;i<4;i++){
        const a=1+i*4, edge=49+i*2.3
        stroke('#41271459',.9,-edge,a,edge,a)
        stroke('#ffebbf82',.8,-edge,a+.9,edge,a+.9)
        for(let j=-2;j<2;j++){
          const u=(j+(i%2 ? .24 : .74))*.47
          stroke('#5438285c',.9,u*edge,a,u*(edge+2.3),a+4)
        }
      }
    }
    poly(wash(-22,47,'#231913ce','#3d251d7a','#e9c28336','#ffe5a900'),
      -53,-23,53,-23,63,24,-63,24)
    poly('#23181349',-60,-16,59,-16,49,-5,-39,2,-59,11)
    rect('#34261ca1',-62,18,124,5)
    rect(wash(18,4,cap,rock(13),rock(-17)),-62,18,124,3.7)
    for(let p=-50;p<=50;p+=20){
      stroke('#30221a9a',1,p,18,p+.3,21)
      stroke('#ffedbd84',.8,p+1,18,p+1,20)
    }
    stroke('#ffe3a7bf',1,-62,18,62,18)
    for(const s of [-1,1]){
      ctx.save()
      ctx.scale(s,1)
      wall(71,80,-9)
      // The dark inside face and bronze hinge straps follow the depth of
      // the door leaf. Only the two outer jambs carry the great crossbeam.
      poly(ink,48,-18,72,-18,72,21,61,21,48,11)
      poly(wash(-13,33,timber(-36),timber(18),timber(-6)),49,-12,62,-9,62,19,49,10)
      for(const p of [50,54,58]){
        stroke(timber(40),.96,p,-10,p,10+(p-49)*.68)
        stroke('#20100baf',.96,p+1,-11,p+1,10+(p-49)*.68)
      }
      for(const h of [-8,0,8]){
        stroke(ink,2.5,49,h,61,h+6+h*.27)
        for(const p of [51,55,59])oval(gold,p,h+(p-49)*(.5+h*.023),.94,1.2)
      }
      pillar(66,-18,40,10)
      // Diagonal braces on timber gates and a hanging silk standard on
      // city gates. Leave the single central crest above the road.
      if(frontier){
        stroke(ink,6,43,-16,63,3)
        stroke(timber(26),3.8,43,-16,63,3)
        stroke(trim,1.1,43,-17,63,2)
        pennant(81,-13,1.12)
      }else{
        poly(ink,70,-15,82,-15,82,10,76,17,70,10)
        poly(cloth(-15),71,-15,81,-15,81,10,76,15,71,10)
        poly(cloth(19),71,-15,77,-15,75,13,71,10)
        stroke(trim,.8,72,-13,72,9,76,13,80,9,80,-13)
        emblem(76,1,3.4)
        stroke(ochre,1.5,76,15,76,19)
      }
      ctx.restore()
    }
    if(arch){
      // One shallow stone vault, with the wedges laid across the span.
      const point=(i,r)=>[i*3.82,-13+.063*i*i-r]
      for(let i=-15;i<15;i++){
        poly(rock(i%2?0:25),...point(i,0),...point(i,6),...point(i+1,6),...point(i+1,0))
        stroke(mortar,.9,...point(i,0),...point(i,6))
        stroke(ink,1.6,...point(i,0),...point(i+1,0))
        stroke(cap,.8,...point(i,1.4),...point(i+1,1.4))
      }
    }
    lintel(78,-19,false)
    rect(ink,-68,-32,136,12)
    for(let p=-64;p<=64;p+=4)rect(p%16?timber(26):ochre,p-1,-31,2,11)
    rect(trim,-68,-22,136,1.2)
    if(frontier){
      rect(timber(-21),-72,-33,144,5)
      for(let i=-69;i<=69;i+=6){
        rect(timber(10),i-1.8,-38,4,10)
        stroke(ochre,1,i-1,-37,i-1,-29)
      }
      rect(trim,-72,-33,144,1)
    }else{
      roof(0,court?-23:-26,swept ? 1.28 : 1,2.03)
    }
    // Keep the tallest tier of the imperial gates on the central axis,
    // away from the centres of the two tiles immediately behind the roof.
    if(!swept){
      const gallery=(w,y,h)=>{
        rect(ink,-w,y-3,w*2,12)
        for(let i=3;i<w;i+=6)for(const s of [-1,1]){
          rect(timber(18),s*i-1.5,y-3,3,11)
          rect(trim,s*i-1,y-1,1,8)
        }
        rect(ochre,-w,y+7,w*2,1.5)
        roof(0,y,h,(w+17)/41)
      }
      if(court){
        gallery(50,-33,.91)
        gallery(29,-43,.72)
      }else{
        gallery(frontier ? 26 : arch ? 28 : 37,-38,frontier ? .75 : .91)
      }
    }
    // A single bronze-framed sign above the opening, clear of either lane.
    const width=court?15:12
    rect(ink,-width-2,-24,width*2+4,15)
    rect(trim,-width,-23,width*2,12)
    rect(slate(-31),1-width,-22,width*2-2,10)
    for(const s of [-1,1]){
      stroke(ochre,1.2,s*6,-17,s*(width-2),-17)
      lantern(s*(arch?61:52),-13,1.16)
      if(swept)lantern(s*81,-32,.87)
    }
    emblem(0,-17,4.8)
    ctx.restore()
  }
  function gate(x,y,sideways,paired) {
    if(paired)return wideGate(x,y)
    ctx.save()
    ctx.translate(x,y)
    if (sideways) {
      // A break in a longitudinal wall opens east–west. The near stone cap
      // and the far guard awning have no crossbar spanning the playable lane.
      rect(wash(-21,43,'#281a0ba6','#f8d9951a','#ffdd9126','#3423138a'),-23,-21,46,43)
      for(const s of [-1,1]) {
        rect('#36231668',s*17,-18,2,36)
        rect('#f3c27d91',s*17,-18,1,36)
        pillar(s*12,-30,14,5.6)
      }
      lintel(22,-30)
      roof(0,-29,.64)
      for(const s of [-1,1]) lantern(s*18,-25,.72)
      rect(ink,-16,18,32,19)
      blockwork(-15,15,18,18)
      for(const s of [-1,1]) pillar(s*12,15,16,5)
      roof(0,24,.54)
    } else {
      // The bright road is visible all the way through the opening.
      poly(wash(-22,46,'#211a0abc','#58351c70','#fdd48b2b','#fbe6ba0a'),
        -21,-24,21,-24,25,22,-25,22)
      poly('#321e1252',-23,-15,22,-15,22,-6,-19,4)
      rect('#33271870',-24,16,48,3.6)
      rect('#ffe0a981',-23,15,46,1.5)
      for(const s of [-1,1]) {
        ctx.save()
        ctx.scale(s,1)
        rect('#2c190fc9',21,-18,19,40)
        wall(30,40,-9)
        rect(rock(8),30,-17,10,10)
        // Buttressed jambs and the receding bronze-studded door leaves.
        poly('#331d14',17,-12,28,-8,28,21,17,14)
        poly(timber(-14),18,-12,23,-9,23,17,18,14)
        stroke(timber(28),.8,19,-10,19,14)
        for(let j=0;j<4;j++) {
          rect(ink,18,-7+6*j,6,1.7)
          oval(trim,19.5,-6.4+6*j,.8)
        }
        rect('#231a11a8',29,-13,5,35)
        pillar(26,-17,38,7.5)
        if (court) {
          rect(ochre,32,-11,2.2,29)
          rect(gold,32,-9,1,26)
        }
        ctx.restore()
      }
      gateTrim()
      lintel(36,-18)
      if (court || eaves==='watch') {
        // A shallow lattice storey, with no second, taller roof.
        rect(ink,-29,-24,58,6)
        for (let i=-27;i<28;i+=3) rect(i%9===0 ? trim : timber(39),i,-24,1.25,6)
        rect(ochre,-30,-19,60,1)
      }
      const level = court || eaves==='watch' ? -22 : -18.5
      roof(0,level,court ? 1.1 : eaves==='beacon' ? .94 : 1)
      for (const s of [-1,1]) lantern(s*(eaves==='march' ? 30 : 22),-13,court ? 1.12 : .93)
    }
    ctx.restore()
  }
  function watch(x,y) {
    ctx.save()
    ctx.translate(x,y)
    rect('#281c157f',-17,-17,34,23)
    rect(timber(-21),-12,-14,24,13)
    for (let i=-9;i<=9;i+=3) rect(timber(28),i,-14,1.25,13)
    rect(ochre,-12,-4,24,1.5)
    for(const s of [-1,1]) pillar(s*12,-17,20,4)
    lintel(18,-18)
    roof(0,-17,.59)
    ctx.restore()
  }

  ctx.save()
  ctx.scale(dx/80,dy/58)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const gates = []
  rows.forEach((row,j) => {
    for (let i=0;i<row.length;i++) if (row[i]==='+') {
      const paired = row[i+1]==='+'
      gates.push([i*80+(paired?80:40),j*58+29,row[i-1]!=='#' && row[i+1]!=='#',paired])
      if(paired)i++
    }
  })
  // A common light source for each continuous reach. Do not blur the entire
  // plate here: only the wall feet and their short projected shadows darken.
  for (const {y,end,runs} of bands) for (const [a,b] of runs) {
    poly('#1c170d4d',a,y+rise,b,y+rise,b+10,y+rise+5,b+10,end+rise+5,a+8,end+rise+5,a,end+rise)
    rect('#211b1273',a-2,y+rise,b-a+6,end-y)
    rect('#271e124a',b+3,y+rise+1,4,end-y)
  }
  for (const [i,{y,end,runs}] of bands.entries()) for(const [a,b] of runs) {
    exposed(a,b,bands[i+1]?.runs,(l,r)=>wall(l,r,end))
    walkway(a,b,y,end-y)
    exposed(a,b,bands[i-1]?.runs,(l,r)=>parapet(l,r,y,true))
    exposed(a,b,bands[i+1]?.runs,(l,r)=>parapet(l,r,end,false))
  }
  // The city skyline has at most two small corner shelters. Field barricades
  // get a single standard on a long uninterrupted stretch instead of towers.
  const first = bands[0].runs
  if (!from && first.length && first[0][1]-first[0][0]>250) {
    const [a,b]=first[0]
    if (!earth && !logs && eaves!=='march') {
      watch(a+15,30)
      watch(b-15,30)
    }
  }
  for(const [i,{end,runs}] of bands.entries()) {
    if (!i || i%2) continue
    for(const [a,b] of runs) {
      exposed(a,b,bands[i+1]?.runs,(l,r)=>{
        if (r-l < (from ? 171 : 210)) return
        const n = r-l > 445 ? 2 : 1
        for(let j=0;j<n;j++) {
          const x = l+(r-l)*(j+1)/(n+1)
          if (!gates.some(([gx,gy])=>Math.abs(gx-x)<76 && Math.abs(gy-end)<48)) {
            pennant(x-6,end-7,.91+rand()*.1)
          }
        }
      })
    }
  }
  for (const args of gates) gate(...args)
  ctx.restore()
}
