import { visualRoadCells, terrainVisual } from '../../game/TerrainVisuals.js'
import { battleTerrainStyle, battleSeason, terrainClimates } from '../../game/BattleTerrainStyles.js'
import { paintCityWalls } from '../../game/PaintedBattleTerrain.js?v=20261212-joint-expedition'

// Surface is painted in map coordinates. All cosmetic offsets are local to this
// texture, with no effect on the grid, its hit targets or its movement costs.
const TAU = Math.PI * 2
const clamp = x => x > 1 ? 1 : x < 0 ? 0 : x
const smooth = x => x * x * (3 - 2 * x)
const mix = (a,b,x) => a + (b-a) * x
const mineral = {
  plain: [230,204,144], grass: [174,201,108], mountain: [185,165,118],
  forest: [93,151,93], village: [214,183,122], camp: [208,177,120],
  city: [198,166,109], river: [193,194,119], bridge: [212,193,121]
}
const wet = kind => kind === 'river' || kind === 'bridge'
const S = 32

function brushes(map) {
  let seed = 270517
  for (const letter of map.cityName || '') seed = (seed * 31 + letter.codePointAt(0)) >>> 0
  function rand() {
    seed = (Math.imul(1664525,seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const table = Float32Array.from({length:65536}, () => 2*rand()-1)
  function wash(x,y) {
    const i = Math.floor(x), j = Math.floor(y)
    const a = i & 255, b = (i+1) & 255, c = (j&255)<<8, d = ((j+1)&255)<<8
    const f = smooth(x-i)
    return mix(mix(table[c+a],table[c+b],f),mix(table[d+a],table[d+b],f),smooth(y-j))
  }
  return { rand, wash }
}

// Register loose washes with the four nearest tile centres. Corners soften,
// but even a one-cell channel keeps its centre water, including the north ford.
function underpaint(map, wash, ink) {
  const width = map.width*S, height = map.height*S
  const edge = new Float32Array(width*height)
  const base = new Uint8ClampedArray(width*height*4)
  const at = (x,y) => map.tiles[Math.max(0,Math.min(map.height-1,y))][Math.max(0,Math.min(map.width-1,x))]
  for(let j=0; j<height; j++) for(let i=0; i<width; i++) {
    const index = j*width+i
    const x = (i+.5)/S, y = (j+.5)/S
    const broad = wash(x*.46,y*.46), light = wash(x*.16+29,y*.16+15)
    const mid = wash(x*2.1,y*2.1), fine = wash(x*6.8,y*6.8)
    const fleck = wash(x*17.9,y*17.9)
    const u = x-.5 + .235*wash(x*.77+51,y*.77) + .086*mid + .041*fine + .019*fleck
    const v = y-.5 + .235*wash(x*.73,y*.73+71) + .092*wash(x*2.4,y*2.4) + .035*wash(x*8.8,y*8.8) - .018*fleck
    const left = Math.floor(u), top = Math.floor(v)
    const a = at(left,top), b = at(left+1,top), c = at(left,top+1), d = at(left+1,top+1)
    const fx = smooth(u-left), fy = smooth(v-top)
    const wx = smooth(clamp((fx-.08)/.84)), wy = smooth(clamp((fy-.08)/.84))
    const river = mix(mix(+wet(a),+wet(b),wx),mix(+wet(c),+wet(d),wx),wy)
    edge[index] = (.566-river)*S/1.5
    const t = 4*index
    const tone = 9*light + 12*broad + 8*mid + 5*fine + 5*fleck
    base[t+3] = 128 + tone
    if (river > .71) continue
    const px = smooth(clamp((fx-.17)/.66)), py = smooth(clamp((fy-.17)/.66))
    const an = ink[a] || ink.plain, bn = ink[b] || ink.plain
    const cn = ink[c] || ink.plain, dn = ink[d] || ink.plain
    const glaze = wash((x-y)*1.7,(x+y)*9) * 4
    for (let k=0;k<3;k++) {
      base[t+k] = mix(mix(an[k],bn[k],px),mix(cn[k],dn[k],px),py) +
        tone + glaze + (k===0 ? 13*broad + 8*mid : k===2 ? -6*light : 0)
    }
  }
  // Recover bank distances beyond the narrow transition above. Two chamfer
  // passes preserve the subpixel crossing, including on diagonal curves.
  const dist = new Float32Array(edge.length)
  for(let i=0;i<edge.length;i++) {
    const e = Math.abs(edge[i])
    dist[i] = e > 2.5 ? 90 : e
  }
  for(let sign=1; sign>=-1; sign-=2) {
    for (let row=0;row<height;row++) {
      const y = sign===1 ? row : height-1-row
      for(let col=0;col<width;col++) {
        const x = sign===1 ? col : width-1-col, i = y*width+x, j = i-sign*width
        let f = dist[i]
        if (col) f = Math.min(f,dist[i-sign]+1)
        if (row) {
          f = Math.min(f,dist[j]+1)
          if (col) f = Math.min(f,dist[j-sign]+Math.SQRT2)
          if (col<width-1) f = Math.min(f,dist[j+sign]+Math.SQRT2)
        }
        dist[i] = f
      }
    }
  }
  for (let i=0;i<dist.length;i++) if(edge[i]<0) dist[i] *= -1
  function bank(x,y) {
    const i = Math.floor(x*S/64), j = Math.floor(y*S/64)
    return i<0 || j<0 || i>=width || j>=height ? 100 : dist[j*width+i]
  }
  return { base, dist, width, height, bank }
}

// Distances in samples from the waterline. Dark cut bank, light stone lip,
// shallows, celadon pools and deeper blue reaches form one continuous river.
const bankStops = [
  [-52,20,106,131], [-32,21,130,144], [-18,28,151,155], [-11,49,173,166],
  [-6,85,190,174], [-4,123,205,186], [-2.8,178,227,200], [-2.2,66,147,133],
  [-.3,36,94,85], [.25,85,92,67], [1.6,159,136,95], [2.1,201,173,119],
  [2.9,248,227,166], [4.5,218,198,139], [7,206,197,131], [11,195,188,119]
]
function paper(context, field, rand, wash, water) {
  const {width,height,base,dist} = field
  const w = context.canvas.width, h = context.canvas.height
  const sheet = context.createImageData(w,h), out = sheet.data
  const gradient = new Float32Array(1024*3)
  let stop = 1
  for(let i=0;i<1024;i++) {
    const depth = i/16 - 52
    while(stop < bankStops.length-1 && depth > bankStops[stop][0]) stop++
    const a=bankStops[stop-1], b=bankStops[stop]
    for(let k=0;k<3;k++) gradient[i*3+k] = mix(a[1+k],b[1+k],clamp((depth-a[0])/(b[0]-a[0]))) + water[k]*clamp((-depth-1)/17)
  }
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const x = Math.max(0,(i+.5)*width/w-.5), y = Math.max(0,(j+.5)*height/h-.5)
    const l = Math.floor(x), t = Math.floor(y), a = t*width+l
    const b = l===width-1 ? a : a+1, c = t===height-1 ? a : a+width, d=c+b-a
    const u=x-l, v=y-t, p=4*(j*w+i)
    const fleck = rand()-.5, grain = (rand()+fleck-.5)*14
    let e = mix(mix(dist[a],dist[b],u),mix(dist[c],dist[d],u),v)
    let tint = 0, amount = 0, shade = 0
    if (e<11) {
      const tone = base[4*a+3]-128
      e += fleck*.55
      if (e< -3.5) {
        const ripple = wash((x-y)*.051,(x+y)*.36)
        shade = .84*tone + ripple*6
        e += (tone*.35 + ripple)*clamp((-e-3.5)/8)
      } else shade = tone*.95 + fleck*11
      tint = 3*Math.floor(clamp((e+52)/64)*1023)
      amount = smooth(clamp((10-e+tone*.075)/6))
    }
    for(let k=0;k<3;k++) {
      let color = 0
      if(amount < 1) color = mix(mix(base[4*a+k],base[4*b+k],u),mix(base[4*c+k],base[4*d+k],u),v)
      out[p+k] = mix(color,gradient[tint+k]+shade,amount) + grain
    }
    out[p+3]=255
  }
  context.putImageData(sheet,0,0)
}

function spot(c,x,y,r,s,color) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x,y,r,s,-.76,0,TAU)
  c.fill()
}

function pebble(c,rand,x,y,r) {
  const h = r*(.4+rand()*.42)
  spot(c,x+1,y+1,r*1.3,h*1.3,'#253d3259')
  spot(c,x,y,r,h,rand()<.5 ? '#706e51' : '#757764')
  spot(c,x-h*.25,y-h*.42,r*.89,h*.78,rand()<.5 ? '#ae9d78' : '#a4a78a')
  spot(c,x-h*.56,y-h*.68,r*.68,h*.39,'#f4e4b5bf')
}

function meadow(c,map,bank,rand) {
  const colors = {
    grass: ['#446633a6','#709338','#d9e673','#fff7aa'],
    plain: ['#9e7c3e8a','#ac923f','#d6ad58','#fff3a3'],
    forest: ['#154d3899','#3a7641','#739f40','#c7d769']
  }
  for (let y=0;y<map.height;y++) for (let x=0;x<map.width;x++) {
    const kind = map.tiles[y][x]
    if (wet(kind)) continue
    const palette = colors[kind] || colors.plain
    for(let i=0;i<(kind==='grass'?9:5);i++) {
      const px = x*64+rand()*64, py=y*64+rand()*64
      if (bank(px,py)<4) continue
      const scale = .4 + rand()*.75
      const flower = kind==='grass' && rand()<.17
      if(rand()<.12 || (kind==='mountain' && rand()<.6)) {
        for(let n=0;n<3;n++) pebble(c,rand,px+rand()*6,py+rand()*6,scale*(1+rand()*2.7))
        continue
      }
      c.save()
      c.translate(px,py)
      c.rotate(-.785)
      c.scale(scale,scale)
      c.fillStyle = palette[0]
      c.globalAlpha = .55
      c.beginPath()
      c.ellipse(.7,.8,5,1.7,0,0,TAU)
      c.fill()
      c.globalAlpha = .86
      for(let n=0;n<8;n++) {
        const start = rand()*8-4, tip = start*1.46 + 1.4 + rand()*1.6
        const height = 2 + rand()*5
        c.fillStyle = palette[n>>1]
        c.beginPath()
        c.moveTo(start-.8,0)
        c.quadraticCurveTo(start,-height*.6,tip,-height)
        c.lineTo(start+1.1,.1)
        c.fill()
        if(flower && n>4) spot(c,tip,-height,1.65,1.3,n===7 ? '#dd784a' : '#fff2bc')
      }
      c.restore()
    }
    for(let i=0;i<27;i++) {
      const a = x*64+rand()*64, b = y*64+rand()*64
      if (bank(a,b)>5) spot(c,a,b,.7+rand()*2.6,.35+rand()*.52,i%2 ? '#60462538' : '#ffef9c69')
    }
  }
}

function stream(c,map,bank,rand,wash) {
  const w=map.width*64, h=map.height*64
  c.lineCap='round'
  for(let i=0;i<w*h/13;i++) {
    const x=rand()*w, y=rand()*h, e=bank(x,y)
    if(e>-.5 && e<3.6 && rand()<.37) {
      const size=rand()**2*4+.61
      pebble(c,rand,x,y,size)
      if(size>2) pebble(c,rand,x+rand()*6,y+rand()*5,1+rand())
    }
    if(e>=-1.5) continue
    const foam = e> -4.8
    if(!foam && rand()<.62) continue
    const half = Math.min(-e*1.1,1.2+rand()**2*9)
    if(bank(x-half,y+half)>-1 || bank(x+half,y-half)>-1) continue
    const gold = wash(x/135,y/135)>.36
    c.strokeStyle = foam ? '#fffadaab' :
      (rand()<.34 ? '#074a662b' : gold ? '#fff09ca8' : '#ccffef69')
    c.lineWidth=.5+rand()*(gold?1.25:.86)
    c.beginPath()
    c.moveTo(x-half,y+half)
    c.quadraticCurveTo(x+1,y+1,x+half,y-half)
    c.stroke()
    if(rand()<.1) spot(c,x+1.6,y+1.6,half*.45,.75,gold?'#fff7c9':'#e4fef6b8')
  }
  // Gently irregular reed beds occupy the landward side of selected shores.
  for(let i=0;i<w*h/87;i++) {
    const x=rand()*w, y=rand()*h, e=bank(x,y)
    if(e<1 || e>6.5 || wash(x/76,y/76)<.05) continue
    const tall=rand()*6+4
    if(rand()<.32) pebble(c,rand,x+2,y-1,tall*.68)
    c.save()
    c.translate(x,y)
    c.rotate(-Math.PI/4)
    c.fillStyle='#3e593364'
    c.beginPath()
    c.ellipse(1,1,tall,2.5,0,0,TAU)
    c.fill()
    for(let k=0;k<21;k++) {
      const base=(rand()-.5)*tall*1.4, high=tall*(.47+rand()*.8)
      const tip=base*1.4+rand()*4
      c.fillStyle=['#2f5d3d','#4c7636','#809738','#bec951','#edd989'][Math.floor(k/5)]
      c.beginPath()
      c.moveTo(base-.7,2)
      c.quadraticCurveTo(base,-high*.9,tip,-high)
      c.lineTo(base+1,1)
      c.fill()
      if(k%7===1) spot(c,tip,-high,1.7,.7,'#fde3a1')
    }
    c.restore()
  }
}

function pathways(c,map,rand) {
  const roads = visualRoadCells(map), paths = new Path2D(), sett = [], endsOfRoad = []
  for(const value of roads) {
    const [x,y] = value.split(',').map(Number)
    if(!['grass','plain'].includes(map.tiles[y][x])) continue
    const links = [[1,0],[0,-1],[-1,0],[0,1]].filter(([a,b])=>roads.has((x+a)+','+(y+b)))
    const px = x*64+32, py = y*64+32
    const here = [px+rand()*15-7.5,py+rand()*15-7.5]
    const ends = links.map(([a,b]) => [px+a*32,py+b*32])
    if(ends.length===1) endsOfRoad.push(here)
    if(ends.length===2) {
      paths.moveTo(...ends[0])
      paths.quadraticCurveTo(...here,...ends[1])
    } else {
      for(const end of ends) { paths.moveTo(...here); paths.lineTo(...end) }
    }
    for(const [a,b] of links) {
      for(let i=0;i<36;i++){
        const along=rand()*32, cross=(rand()-.5)*33
        sett.push([px+a*along+b*cross,py+b*along+a*cross,cross])
      }
    }
  }
  c.lineCap='round'
  for(const [width,color] of [[35,'#a2753a38'],[29,'#95763a68'],[26,'#f1d694b8'],[22,'#c99c60b8'],[20,'#edc988ce'],[14,'#b78950ba'],[9,'#edc78ea8'],[3,'#f9d79e99']]) {
    c.lineWidth=width
    c.strokeStyle=color
    c.stroke(paths)
  }
  for (const [x,y] of endsOfRoad) {
    const end=c.createRadialGradient(x,y,1,x,y,24)
    end.addColorStop(0,'#e6bd7c')
    end.addColorStop(.69,'#e6bd7ccb')
    end.addColorStop(1,'#e6bd7c00')
    spot(c,x,y,24,24,end)
    for(let n=0;n<44;n++) sett.push([x+rand()*38-19,y+rand()*38-19,rand()*16])
  }
  for(const [x,y,dist] of sett) {
    if(Math.abs(dist)>11 && rand()<.25) pebble(c,rand,x,y,.5+rand()*1.6)
    else spot(c,x,y,rand()*1.8+.6,rand()*.85+.25,rand()<.52?'#ae7d4970':'#fff3bf8c')
  }
}

// Ground-only regional marks. Cultivated strips, flowers and gravel never
// look like a new obstacle, settlement or bridge. Each patch stays away
// from the centre of a road and the lip of the water.
function regionalDetails(c,map,bank,rand,profile,season) {
  const roads = visualRoadCells(map)
  const lily = profile.climate==='humid'&&season!=='winter'
  const scrub = profile.climate==='dry'
  const shore = profile.climate==='maritime'
  const harvest = season==='autumn'
  for(let y=0;y<map.height;y++) for(let x=0;x<map.width;x++){
    const tile=map.tiles[y][x]
    if(roads.has(x+','+y))continue
    const u=x*64+32,v=y*64+32
    if(tile==='river'&&lily&&rand()<.44) {
      let px=u-26+rand()*52,py=v-26+rand()*52
      if(bank(px,py)<-15||bank(px,py)>-4)continue
      for(let i=0;i<7;i++){
        const r=1.7+rand()*3.6, a=px+rand()*23-11,b=py+rand()*15-7.5
        if(bank(a,b)>-r)continue
        spot(c,a-1,b+1,r,r*.9,'#19534a99')
        spot(c,a,b,r,r*.91,rand()>.5?'#639d54':'#43885b')
        spot(c,a-.5,b-1,r*.7,r*.55,'#99c063')
        if(rand()>.86) {
          for(let j=0;j<6;j++)spot(c,a+Math.cos(j)*2,b+Math.sin(j)*2,1.2,1.6,j%2?'#ffb5a3':'#fffbdc')
          spot(c,a,b,1.25,1.2,'#edbe49')
        }
      }
      continue
    }
    if(tile!=='plain'&&tile!=='grass')continue
    if(scrub) {
      const lines=3+Math.floor(rand()*4)
      for(let j=0;j<lines;j++){
        const a=u-25+rand()*50,b=v-25+rand()*50
        if(bank(a,b)<9)continue
        const w=rand()*16+7
        c.beginPath()
        c.moveTo(a-w,b+3)
        c.quadraticCurveTo(a,b-4,a+w,b-3)
        c.lineCap='round'
        c.lineWidth=rand()*2+1
        c.strokeStyle=j%3?'#fff1a359':'#8c551b46'
        c.stroke()
        if(rand()<.09)pebble(c,rand,a,b,4)
      }
    }
    if(shore&&bank(u,v)<20) {
      for(let i=0;i<13;i++) {
        const a=u-30+rand()*60,b=v-30+rand()*60
        if(bank(a,b)>4)pebble(c,rand,a,b,1+rand()*2.5)
      }
    }
    const farmZone = ['fields','reeds'].includes(profile.details)
    if(tile!=='plain'||bank(u,v)<22||rand()>(farmZone?.29:.1))continue
    c.save()
    c.translate(u+rand()*7-3,v+rand()*7-3)
    c.rotate(rand()*.25+(rand()>.5?.05:1.63))
    c.fillStyle=harvest?'#bc7d2c40':'#a3a73c41'
    c.fillRect(-25,-21,50,42)
    for(let j=-3;j<=3;j++) {
      const y=j*5.6
      c.fillStyle=harvest?'#85542f6b':'#82733763'
      c.fillRect(-23,y,46,1.6)
      c.fillStyle='#ffecab98'
      c.fillRect(-23,y-1,46,1.1)
      for(let i=-21;i<23;i+=3) {
        const scale=.65+rand()*.8
        spot(c,i,y-1.4,1.6*scale,scale,harvest?'#e5a6489c':'#8e9f4496')
      }
    }
    c.restore()
  }
}

function span(c, length, rand, vertical) {
  // The three bridge cells share one deck and one continuous handrail.
  const box = (x,y,w,h,color) => { c.fillStyle=color; c.fillRect(x,y,w,h) }
  const a=-12, b=length+12
  box(a+6,-15,b-a+3,53,'#15303757')
  box(a+4,-17,b-a+1,50,'#12363ab8')
  box(a-1,-23,b-a+2,48,'#482f21')
  box(a,-22,b-a,45,'#714324')
  const rail = side => {
    const offset = vertical ? 7 : -7, edge=side*21
    const count = Math.ceil(length/28)
    box(a,edge-2,b-a,5,'#4c2c17')
    box(a,edge-1.6,b-a,2,'#ebaf69')
    box(a+offset,edge-8,b-a,4,'#482b21')
    box(a+offset,edge-8,b-a,1.6,'#f9d893')
    for(let i=0;i<=count;i++) {
      const x = mix(a,b,i/count)
      c.beginPath()
      c.moveTo(x,edge+3)
      c.lineTo(x+offset,edge-7)
      c.lineWidth=5.6
      c.strokeStyle='#492819'
      c.stroke()
      c.lineWidth=2.4
      c.strokeStyle='#ae6331'
      c.stroke()
      box(x+offset-3.2,edge-11,6.4,5,'#5b321a')
      box(x+offset-2.1,edge-10,4.2,2.5,'#ffda89')
    }
  }
  rail(-1)
  const count = Math.floor((b-a)/6.5), width=(b-a)/count
  const wood = ['#bb7e45','#dd9d57','#d09149','#dca266','#cb914e']
  for(let i=0;i<count;i++) {
    const x=a+i*width, y=-19+rand()*.85
    box(x,y,width-.85,38,wood[Math.floor(rand()*wood.length)])
    box(x+.22,y,1.15,37.2,'#ffe39baf')
    for(let k=0;k<4;k++) box(x+rand()*4.5,y+rand()*21,.71,rand()*14+2,'#6f3c226b')
    for(const n of [-14.5,14.5]) spot(c,x+width*.52,n,1,.82,'#58361d')
  }
  for(const side of [-1,1]) {
    box(a,side*17-1.6,b-a,3.2,'#683d23')
    box(a,side*17-1.6,b-a,1.4,'#ffdf8c')
    box(a,side*10,b-a,2.6,'#70432242')
  }
  rail(1)
}

export function bridgeRuns(map) {
  const runs = []
  for(let y=0;y<map.height;y++) for(let x=0;x<map.width;x++) {
    if(map.tiles[y][x]!=='bridge') continue
    const vertical=terrainVisual(map,x,y)==='bridge-v'
    const dx=vertical?0:1, dy=vertical?1:0
    const matches = (i,j) => map.tiles[j]?.[i]==='bridge' && (terrainVisual(map,i,j)==='bridge-v')===vertical
    if(matches(x-dx,y-dy)) continue
    let n=1
    while(matches(x+dx*n,y+dy*n)) n++
    runs.push({x,y,dx,dy,n,vertical})
  }
  return runs
}

function bridges(c,map,rand) {
  for (const {x,y,dx,dy,n,vertical} of bridgeRuns(map)) {
    c.save()
    c.translate((x+dy*.5)*64,(y+dx*.5)*64)
    if(vertical) c.rotate(Math.PI/2)
    span(c,n*64,rand,vertical)
    c.restore()
  }
}

function regionalInk(map,month){
  const rgb = hex => [1,3,5].map(k=>Number.parseInt(hex.slice(k,k+2),16))
  const profile = battleTerrainStyle(map.cityName, map.template) || battleTerrainStyle('',0)
  const [season,w] = terrainClimates[profile.climate]?.[battleSeason(month)] || ['#ffffff',0]
  const warmth = rgb(season)
  const ink = {...mineral}
  const local={
    dry:{plain:[244,197,122], grass:[207,187,99], mountain:[209,150,92], forest:[148,157,82]},
    continental:{plain:[233,198,136], grass:[168,190,118], mountain:[165,153,128]},
    maritime:{plain:[241,215,156], grass:[163,205,136], mountain:[169,183,157]},
    humid:{plain:[220,207,130], grass:[150,197,103], forest:[68,144,91], mountain:[128,165,127]}
  }[profile.climate]||{}
  for(const [tile,name] of Object.entries({plain:'ground',grass:'grass',forest:'wood',mountain:'rock'})){
    const tint=rgb(profile[name])
    ink[tile]=(local[tile]||mineral[tile]).map((a,k)=>mix(mix(a,tint[k],.21),warmth[k],w))
  }
  // Vary depth and colour by climate while keeping the shallow shoreline
  // legible on mud flats, in canal cities and on mountain rivers.
  const delta = { continental:[-7,-11,9], humid:[-6,6,-8], maritime:[-8,-13,17], dry:[10,2,-10] }
  return {ink, profile, water: delta[profile.climate] || [0,0,0]}
}

export function paintGround(map,month,cell=64) {
  const canvas=document.createElement('canvas')
  canvas.width=map.width*cell
  canvas.height=map.height*cell
  const c=canvas.getContext('2d',{alpha:false})
  const {rand,wash}=brushes(map)
  const {ink,water,profile}=regionalInk(map,month)
  const field=underpaint(map,wash,ink)
  paper(c,field,rand,wash,water)
  c.scale(cell/64,cell/64)
  meadow(c,map,field.bank,rand)
  stream(c,map,field.bank,rand,wash)
  regionalDetails(c,map,field.bank,rand,profile,battleSeason(month))
  pathways(c,map,rand)
  bridges(c,map,rand)
  c.scale(64,64)
  paintCityWalls(c,map)
  return canvas
}
