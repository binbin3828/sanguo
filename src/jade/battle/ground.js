import { groundMaterials, groundSampler } from './groundMaterials.js'
import { visualRoadCells, terrainVisual } from '../../game/TerrainVisuals.js'
import { isWaterway as wet } from '../../game/TerrainKinds.js'
import { footprintAt } from '../../game/TerrainShapes.js'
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
function underpaint(map, wash, ink, sample) {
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
    const tone = 10*light + 16*broad + 8*mid + 5*fine + 5*fleck
    base[t+3] = 128 + tone
    if (river > .71) continue
    // Soften the edge of each land wash independently from the tactical
    // shoreline. Streaks follow the fibres rather than the tile borders.
    const px = clamp(fx + .19*mid + .084*fine), py = clamp(fy - .15*fine + .065*fleck)
    const an = ink[a] || ink.plain, bn = ink[b] || ink.plain
    const cn = ink[c] || ink.plain, dn = ink[d] || ink.plain
    const glaze = wash((x-y)*1.7,(x+y)*9) * 5
    const dapple = smooth(clamp(.24 - .77*broad - .43*mid - .42*fine + .2*fleck))
    for (let k=0;k<3;k++) {
      base[t+k] = mix(mix(an[k],bn[k],px),mix(cn[k],dn[k],px),py) +
        tone + glaze + (k===0 ? 11*broad + 8*mid - 14*dapple : k===2 ? -6*light + 10*dapple : 0)
    }
    if(sample)sample(i,j,px,py,a,b,c,d,base,t)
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

function meadow(c,map,bank,rand,wash,profile,season) {
  const colors = {
    grass: ['#446633a6','#709338','#d9e673','#fff7aa'],
    plain: ['#9e7c3e8a','#ac923f','#d6ad58','#fff3a3'],
    forest: ['#154d3899','#3a7641','#739f40','#c7d769']
  }
  for (let y=0;y<map.height;y++) for (let x=0;x<map.width;x++) {
    const kind = map.tiles[y][x]
    if (wet(kind) || ['city','wall','gate'].includes(kind)) continue
    const palette = profile.climate==='dry' ? colors.plain : colors[kind] || colors.plain
    for(let i=0;i<(kind==='grass'?9:5);i++) {
      const px = x*64+rand()*64, py=y*64+rand()*64
      if (bank(px,py)<4) continue
      const tuft = wash(px/63,py/63)
      if (tuft<-.35) continue
      const scale = .46 + rand()*.71 + .46*tuft
      const flower = kind==='grass' && rand()<(season==='spring'?.38:.1)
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
    for(let i=0;i<21;i++) {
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
    if(!foam && rand()<.77) continue
    const half = Math.min(-e*1.1,1.2+rand()**2*8)
    const tilt = (wash(x/126,y/146)*.62 + .48)*half
    if(bank(x-tilt,y+half)>-1 || bank(x+tilt,y-half)>-1) continue
    const gold = wash(x/135,y/135)>.36
    c.strokeStyle = foam ? '#fffadaab' :
      (rand()<.34 ? '#074a662b' : gold ? '#fff09c86' : '#ccffef59')
    c.lineWidth=.5+rand()*(gold?1.25:.86)
    c.beginPath()
    c.moveTo(x-tilt,y+half)
    c.quadraticCurveTo(x+1.1,y+.5,x+tilt,y-half)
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
    if(!['grass','plain','forest','village','camp'].includes(map.tiles[y][x])) continue
    const links = [[1,0],[0,-1],[-1,0],[0,1]].filter(([a,b])=>roads.has((x+a)+','+(y+b)))
    const px = x*64+32, py = y*64+32
    const here = [px+rand()*23-11.5,py+rand()*23-11.5]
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
  for(const [width,color] of [[37,'#a2753a1c'],[30,'#95763a42'],[25,'#98754477'],[22,'#dcb577cf'],[18,'#f3d493a0'],[14,'#ac79467c'],[10,'#eab977ae'],[4,'#ebdb948c']]) {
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
  }
}

// Adjoining fields share contour lines. Work in terrain pixels, and turn
// the painter's brush before it reaches a road, a stream or a different tile.
function terraces(c,map,bank,rand,wash,profile,season) {
  if(profile.climate==='dry') return
  const roads=visualRoadCells(map)
  const paddies=profile.climate==='humid'||profile.details==='reeds'
  const autumn=season==='autumn'
  const winter=season==='winter'&&profile.climate==='continental'
  const pigments=autumn ? ['#d68e2c','#dea839','#dda654','#e4c862'] :
    winter ? ['#ab8955','#b39a66','#cdaf78','#dbbc8c'] :
    paddies ? ['#84a548','#aaaf42','#aaca64','#b7bd54'] : ['#b19a45','#c4ab47','#a4ab4f','#ccbc6a']
  // A parcel occupies one continuous strip spanning up to three native cells.
  const reserved = new Set()
  const free=(x,y)=>map.tiles[y]?.[x]==='plain' && !roads.has(x+','+y) &&
    !reserved.has(x+','+y) && bank(64*x+32,64*y+32)>18
  c.save()
  c.lineJoin='round'
  for(let y=0;y<map.height;y++) for(let x=0;x<map.width;x++) {
    if(!free(x,y) || wash(x*.33+8,y*.33) < (paddies?-.19:.08) || rand()>.46)continue
    const vertical=free(x,y+1)&&(!free(x+1,y)||rand()<.43)
    const dx=vertical?0:1,dy=vertical?1:0
    let count=1
    while(count<3 && free(x+dx*count,y+dy*count))count++
    if(count===1 && rand()<.8)continue
    for(let i=0;i<count;i++)reserved.add((x+dx*i)+','+(y+dy*i))
    c.save()
    c.translate(x*64+(vertical?64:0),y*64)
    if(vertical)c.rotate(Math.PI/2)
    const span=count*64, left=rand()*12+1,right=span-3-rand()*10
    const phase=rand()*TAU, drift=rand()*.15-.075
    const contour=(u,v)=>v+5.3*Math.sin(phase+u*.041)+2.3*Math.cos(phase+u*.095)+(u-span/2)*drift
    const slices=2+Math.floor(rand()*2)
    const size=44/slices
    const lean=rand()*13-6
    for(let i=0;i<slices;i++) {
      const y0=9+i*size, y1=y0+size
      const a=left+lean*i+rand()*5,b=right-lean*i-rand()*8
      const parcel=new Path2D()
      for(let k=0;k<=18;k++){
        const u=mix(a,b,k/18)
        parcel.lineTo(u,contour(u,y0))
      }
      for(let k=18;k>=0;k--){
        const u=mix(a+3,b-5,k/18)
        parcel.lineTo(u,contour(u,y1))
      }
      parcel.closePath()
      c.fillStyle=pigments[Math.floor(rand()*4)]+'8a'
      c.fill(parcel)
      c.strokeStyle='#77542687';c.lineWidth=2.2;c.stroke(parcel)
      c.save();c.clip(parcel)
      for(let j=1;j<size;j+=3.7){
        const path=new Path2D()
        for(let u=a;u<b;u+=4)path.lineTo(u,contour(u,y0+j)+rand()*.7)
        c.strokeStyle=j===1?'#fff4adcf':'#ffe49a7a';c.lineWidth=j===1?1.8:1;c.stroke(path)
        for(let u=a+rand()*5;u<b;u+=3+rand()*3){
          const h=contour(u,y0+j)
          spot(c,u,h+1,1.3,.8,'#73592d62')
          spot(c,u-.35,h,1.7,1.13,autumn?'#fff28dac':'#efe79aa3')
        }
      }
      c.restore()
    }
    c.restore()
  }
  c.restore()
}

// Paved command court is a surface motif, bounded to the stronghold and
// adjacent open ground. It never overwrites a bridge, a bank or a wall.
function court(c,map,bank,rand) {
  const core=map.objective
  if(!core)return
  const cx=core.x*64+32,cy=core.y*64+32
  const amber=['#958670','#aea181','#d7c39e','#c3b394','#b9ac91']
  for(let row=-14;row<=14;row++){
    const y=cy+row*7
    for(let col=-7;col<=7;col++){
      const x=cx+col*14+(row%2)*7
      const tile=map.tiles[Math.floor(y/64)]?.[Math.floor(x/64)]
      if(!['city','plain','grass'].includes(tile)||bank(x,y)<9)continue
      const f=clamp((107-Math.hypot(x-cx,y-cy)-rand()*14)/44)
      if(!f)continue
      c.globalAlpha=f*.91
      c.fillStyle='#645237';c.fillRect(x-7,y-3.5,14,7)
      c.fillStyle=amber[Math.floor(rand()*amber.length)];c.fillRect(x-6.6,y-3.25,13.6,6.6)
      c.fillStyle='#f6ddaca1';c.fillRect(x-6.6,y-3.3,13,.91)
      for(let k=0;k<4;k++)spot(c,x+rand()*10-5,y+rand()*4-2,1.3,.58,'#66563952')
    }
  }
  c.globalAlpha=1
}

// A ford is still water. Low bars of sand, wet stones and moving highlights
// mark its shallow centre without turning it into another timber bridge.
function shallows(c, map, rand) {
  for (let y=0; y<map.height; y++) for (let x=0; x<map.width; x++) {
    if (map.tiles[y][x] !== 'ford') continue
    const vertical = map.tiles[y-1]?.[x]==='ford' || map.tiles[y+1]?.[x]==='ford'
    c.save()
    c.translate(x*64+32,y*64+32)
    if (vertical) c.rotate(Math.PI/2)
    const sand=c.createLinearGradient(0,-31,0,31)
    for (const [p,color] of [[0,'#9dffed00'],[.22,'#75ead3ac'],[.5,'#ebd290cb'],[.78,'#a5ead0c2'],[1,'#5fdcd200']])
      sand.addColorStop(p,color)
    c.fillStyle=sand
    c.fillRect(-32,-31,64,62)
    for(let j=0;j<64;j++) {
      const u=rand()*60-30, v=rand()*42-21
      spot(c,u,v,rand()*2.4+.5,.6,rand()<.4?'#387d7f82':'#fcfbd685')
    }
    for (let j=0;j<4;j++) {
      const u=j*16-24, v=6*Math.sin(j*2+x+y)+rand()*6-3
      const r=3.3+rand()*2
      spot(c,u+1,v+2,r+2,r*.85,'#307671aa')
      spot(c,u,v,r+1,r*.82,'#87694f')
      spot(c,u-.2,v-1,r,r*.61,'#ffebae')
      spot(c,u,v+6,r+2,.85,'#fbffe9cc')
    }
    c.restore()
  }
}

function span(c, length, rand) {
  // The three bridge cells share one deck and one continuous handrail.
  const box = (x,y,w,h,color) => { c.fillStyle=color; c.fillRect(x,y,w,h) }
  const a=-12, b=length+12
  box(a+6,-15,b-a+3,53,'#15303757')
  box(a+4,-17,b-a+1,50,'#12363ab8')
  box(a-1,-23,b-a+2,48,'#482f21')
  box(a,-22,b-a,45,'#714324')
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
    const deck=footprintAt(map,x,y)
    const paired=deck&&(vertical ? deck.right>deck.left : deck.bottom>deck.top)
    const lane=paired ? (vertical ? x-deck.left : y-deck.top)+1 : 0
    runs.push({x,y,dx,dy,n,vertical,lane})
  }
  return runs
}

function bridges(c,map,rand) {
  for (const {x,y,dx,dy,n,vertical,lane} of bridgeRuns(map)) {
    if(lane===2)continue
    const mid=lane ? 1 : .5
    c.save()
    c.translate((x+dy*mid)*64,(y+dx*mid)*64)
    if(vertical) c.rotate(Math.PI/2)
    if(lane)c.scale(1,1+64/48)
    span(c,n*64,rand)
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
    dry:{plain:[251,188,104], grass:[218,173,87], mountain:[215,126,73], forest:[160,152,66]},
    continental:{plain:[232,195,128], grass:[164,184,108], mountain:[156,153,141]},
    maritime:{plain:[242,217,165], grass:[141,202,138], forest:[79,144,118], mountain:[159,175,153]},
    humid:{plain:[229,210,127], grass:[131,195,96], forest:[46,128,93], mountain:[106,155,120]},
    temperate:{plain:[232,203,139], grass:[162,194,102], forest:[73,143,92]}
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

export function paintGround(map,month,cell=64,canvas=document.createElement('canvas'),materials=null) {
  canvas.width=map.width*cell
  canvas.height=map.height*cell
  const c=canvas.getContext('2d',{alpha:false})
  const {rand,wash}=brushes(map)
  const {ink,water,profile}=regionalInk(map,month)
  const field=underpaint(map,wash,ink,groundSampler(map,profile,materials))
  paper(c,field,rand,wash,water)
  c.scale(cell/64,cell/64)
  meadow(c,map,field.bank,rand,wash,profile,battleSeason(month))
  stream(c,map,field.bank,rand,wash)
  regionalDetails(c,map,field.bank,rand,profile,battleSeason(month))
  terraces(c,map,field.bank,rand,wash,profile,battleSeason(month))
  pathways(c,map,rand)
  court(c,map,field.bank,rand)
  shallows(c,map,rand)
  bridges(c,map,rand)
  c.scale(64,64)
  paintCityWalls(c,map)
  return canvas
}

// Let the browser paint the entrance and decode uniform sheets while the
// large, deterministic terrain wash runs on a single disposable worker.
export async function prepareGround(map, month) {
  const materials=await groundMaterials(map)
  if (typeof Worker === 'undefined' || !globalThis.OffscreenCanvas?.prototype.transferToImageBitmap) {
    return paintGround(map,month,64,undefined,materials)
  }
  let worker, timeout, result
  try {
    worker=new Worker(new URL('./groundWorker.js', import.meta.url),{type:'module'})
    result=await new Promise((resolve,reject)=>{
      worker.onmessage=event=>resolve(event.data)
      worker.onerror=event=>{ event.preventDefault(); reject(new Error(event.message)) }
      worker.onmessageerror=reject
      timeout=setTimeout(()=>reject(new Error('战场画卷生成超时')),10000)
      worker.postMessage({map,month,materials})
    })
    const canvas=document.createElement('canvas')
    canvas.width=result.width
    canvas.height=result.height
    const bitmap=canvas.getContext('bitmaprenderer')
    if(bitmap) bitmap.transferFromImageBitmap(result)
    else canvas.getContext('2d',{alpha:false}).drawImage(result,0,0)
    return canvas
  } catch(error) {
    console.warn('当前浏览器改用前台绘制战场',error)
  } finally {
    clearTimeout(timeout)
    worker?.terminate()
    result?.close()
  }
  return paintGround(map,month,64,undefined,materials)
}
