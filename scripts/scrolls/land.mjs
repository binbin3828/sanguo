// Each ground painting is registered once to the entire segment. A displaced
// mask blends bare and overgrown surfaces while preserving the survey centres.
import {createRequire} from 'node:module';
import {campaignFronts} from '../../src/game/BattleFronts.js';
import {sheet,atlas,stamp,randomFor} from './scenery.mjs';
import {design,localDetails} from './designs.mjs';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const clamp=x=>Math.max(0,Math.min(1,x));

function material(c,image,col,row,rows,trim=14){
  const w=image.width/2,h=image.height/rows;
  c.drawImage(image,w*col+trim,h*row+trim,w-2*trim,h-2*trim,0,0,c.canvas.width,c.canvas.height);
}

function mask(ctx,spec,d,samples){
  const {dx,dy,rows,from}=spec,w=ctx.canvas.width,h=ctx.canvas.height;
  const openCourt=!from && campaignFronts[spec.city].posts;
  const center=rows.join('').indexOf('C');
  const plate=ctx.getImageData(0,0,w,h), pixels=plate.data;
  const m=createCanvas(w,h).getContext('2d');
  material(m,samples,0,d.grass<4?0:1,2);
  const leaf=m.getImageData(0,0,w,h).data;
  material(m,samples,1,0,2);
  const earth=m.getImageData(0,0,w,h).data;
  const lawn=rows.map(row=>Array.from(row,t=>'gF'.includes(t)?1:0));
  const column=new Float32Array(w), breeze=new Float32Array(w);
  for(let x=0;x<w;x++){
    column[x]=(x+.5)/dx-.5;
    breeze[x]=.08*Math.sin(x*.072)+.035*Math.sin(x*.31)+.024*Math.sin(x*.77);
  }
  for(let y=0;y<h;y++){
    const a=(y+.5)/dy-.5, sway=.073*Math.sin(y*.123)+.033*Math.cos(y*.324)+.021*Math.sin(y*.942);
    // A strip of exposed earth, common to all the roads to this city, meets
    // the field on the outer side of the gate. Keep paving inside the wall.
    const apron=from?0:clamp((y-h+dy*1.36)/32);
    for(let x=0;x<w;x++){
      const i=(y*w+x)*4;
      const gx=column[x]+sway, gy=a+breeze[x], r=Math.floor(gy), l=Math.floor(gx);
      const lo=Math.max(0,l),hi=Math.min(rows[0].length-1,l+1);
      const up=lawn[Math.max(0,r)],down=lawn[Math.min(rows.length-1,r+1)];
      const tx=gx-l, ty=gy-r;
      const mix=(up[lo]*(1-tx)+up[hi]*tx)*(1-ty)+(down[lo]*(1-tx)+down[hi]*tx)*ty;
      const texture=(leaf[i+1]-143)*.0018+(earth[i]-178)*.0015;
      const lush=clamp((mix-.26+texture)*2.15);
      // A brighter brush or a new source painting must never invert the
      // material under a playable square. This runs in both build and QA.
      if(y%dy===dy/2 && x%dx===dx/2){
        const gx=Math.floor(x/dx),gy=Math.floor(y/dy),kind=rows[gy][gx];
        if((kind==='g'&&lush<.6)||(kind==='.'&&lush>.4)){
          throw new Error(spec.name+' 地表混色错位 '+gx+','+gy+' '+kind);
        }
      }
      // Only pave the heart of an open settlement. The ground fades to
      // exposed earth and sand well before the first line of defenders.
      const yard=openCourt?clamp((Math.hypot(gx-center%rows[0].length,
        gy-Math.floor(center/rows[0].length))-1.5)/3+texture)*.88:apron*.91;
      const b=(from ? .42:yard)*(1-lush), g=(from ? .58:.84)*lush;
      const shade=1-.13*lush*(1-lush)*4;
      const luminance=(leaf[i+1]-141)*g*.26+(earth[i]-183)*b*.26;
      for(let chan=0;chan<3;chan++){
        pixels[i+chan]=((1-b-g)*pixels[i+chan]+earth[i+chan]*b+leaf[i+chan]*g+luminance)*shade;
      }
    }
  }
  ctx.putImageData(plate,0,0);
}

// Search on four-connected ground. In particular no painted track may suggest
// crossing a river, cutting a corner through a wall, or bypassing a real pass.
const expense={'.':1,g:2.6,b:1,f:1.7,'+':1,V:2.5,K:2.5,C:1};
function trail(rows,begin,finish) {
  const w=rows[0].length,n=rows.length*w;
  const costs=new Float64Array(n).fill(Infinity), previous=new Int32Array(n).fill(-1);
  const todo=[begin];costs[begin]=0;
  while(todo.length){
    todo.sort((a,b)=>costs[b]-costs[a]);
    const at=todo.pop();
    if(finish instanceof Set ? finish.has(at) : at===finish){finish=at;break;}
    for(const p of [at-w,at-1,at+1,at+w]){
      if(p<0||p>=n||Math.abs(p%w-at%w)>1)continue;
      const weight=expense[rows[Math.floor(p/w)][p%w]];
      if(!weight)continue;
      const turn=previous[at]>=0&&p-at!==at-previous[at] ? .36:0;
      const cost=costs[at]+weight+turn;
      if(cost>=costs[p])continue;
      previous[p]=at;
      costs[p]=cost;
      todo.push(p);
    }
  }
  if(finish instanceof Set||!Number.isFinite(costs[finish]))return [];
  const path=[];
  for(let p=finish;p>=0;p=previous[p])path.unshift(p);
  return path;
}

export function surveyTrails({rows,city,from}) {
  const w=rows[0].length,h=rows.length, tiles=rows.join('');
  const {court,posts,seaSplit,roads}=campaignFronts[city];
  const apertures=posts?posts.map(([,x])=>x):[...court.at(-2).matchAll(/\+/g)].map(m=>m.index);
  const bends=[0,w-1].filter(x=>court.some(row=>row[x]==='+'));
  const paths=[],network=new Set();
  function add(lane,spur=false){
    if(lane.length<2)return;
    for(const p of lane)network.add(p);
    paths.push({lane,spur});
  }
  if(!from){
    if(posts){
      for(const [,x,y] of posts){
        const start=seaSplit?y:y+1;
        add(trail(rows,start*w+x,tiles.indexOf('C')));
      }
      return paths;
    }
    // Begin at the intended gate. Searching from outside allowed the line
    // to run along the apron and enter another gate if a grove blocked it.
    for(const x of apertures){
      const door=w*(h-2)+x;
      const inside=trail(rows.slice(0,-1),door,tiles.indexOf('C'));
      add([door+w,...(inside.length?inside:[door])]);
    }
    // Follow the side alley all the way around the corner of the wall.
    for(const x of bends){
      const y=rows.findIndex(row=>row[x]==='+');
      const outside=Array.from({length:h-y-1},(_,i)=>(h-i-1)*w+x);
      add([...outside,...trail(rows.slice(0,-1),y*w+x,tiles.indexOf('C'))]);
    }
    // The Dan river track and the Zhong mountain approach emerge beside
    // a gate. Turn on the open apron, clear of their forest / cliff.
    const elbow={宛城:[6,7],建业:[10,9]}[city];
    if(elbow)add(elbow.map(x=>w*(h-1)+x),true);
    return paths;
  }
  // Short footpaths stay on each island. No cart road through open sea.
  if(seaSplit){
    const dry=rows.map(line=>line.replaceAll('f','~'));
    for(const [,x,y] of roads[from].routes){
      const south=Array.from(tiles, (t,p)=>'.g'.includes(t)?p:-1)
        .filter(p=>p>=w*(y+1) && p<w*(y+4) && Math.abs(p%w-x)<3)
        .sort((a,b)=>b-a);
      for(const cell of south){
        const line=trail(dry,cell,w*y+x);
        if(line.length){add(line);break;}
      }
    }
    return paths;
  }
  const last=rows.findLastIndex(row=>/[.g]/.test(row));
  const entering=Array.from(rows[last],(t,x)=>'.g'.includes(t)?x:-1).filter(x=>x>=0);
  const columns=Array.from(rows[0],(t,i)=>'.g'.includes(t)?i:-1).filter(i=>i>=0);
  const entrances=[...apertures,...bends].sort((a,b)=>a-b);
  for(const x of new Set([entrances[0],entrances.at(-1)])){
    const bottom=entering.reduce((a,b)=>Math.abs(b-x)<Math.abs(a-x)?b:a);
    const dest=[...columns].sort((a,b)=>Math.abs(a-x)-Math.abs(b-x));
    for(const exit of dest){
      const lane=trail(rows,last*w+bottom,exit);
      if(!lane.length)continue;
      const overlap=lane.filter(p=>network.has(p)).length;
      if(overlap<lane.length*.54)add(lane);
      break;
    }
  }
  // Spurs go to the nearest existing line, from both ends of a crossing.
  // Draw short stretches only, to keep unused grassland legible.
  if(!network.size&&columns.length)network.add(columns[Math.floor(columns.length/2)]);
  const anchors=new Set();
  for(const {index:p} of tiles.matchAll(/[b+VK]/g)){
    if(tiles[p]==='b'){
      for(const q of [p-w,p-1,p+1,p+w]){
        if(Math.abs(q%w-p%w)>1||!'.gVK'.includes(tiles[q]))continue;
        anchors.add(q);
      }
    }else anchors.add(p);
  }
  for(const p of anchors){
    if(network.has(p))continue;
    const branch=trail(rows,p,network);
    if(branch.length<=9)add(branch,true);
  }
  return paths;
}

function drawLanes(ctx,spec,rnd){
  const {rows,dx,dy,from}=spec,w=rows[0].length,h=rows.length;
  const width=w*dx,height=h*dy;
  const brush=createCanvas(width,height).getContext('2d');
  const coords=new Map();
  const point=p=>{
    if(!coords.has(p)){
      const x=p%w,y=Math.floor(p/w),free='.g'.includes(rows[y][x])&&y>0&&y<h-1;
      coords.set(p,[(x+.5)*dx+(free?(rnd()-.5)*31:0),(y+.5)*dy+(free?(rnd()-.5)*20:0)]);
    }
    return coords.get(p);
  };
  for(const {lane,spur} of surveyTrails(spec)){
    const points=lane.map(point);
    if(!spur&&lane[0]>=(h-1)*w)points.unshift([points[0][0],height+2]);
    if(!spur&&from&&lane.at(-1)<w)points.push([points.at(-1)[0],-2]);
    brush.beginPath();brush.moveTo(...points[0]);
    for(let i=1;i<points.length-1;i++){
      const [x,y]=points[i],[a,b]=points[i+1];
      brush.quadraticCurveTo(x,y,(x+a)/2,(y+b)/2);
    }
    brush.lineTo(...points.at(-1));
    brush.lineCap='round';brush.lineJoin='round';
    // Four worn margins and a pair of wheel ruts. Preserve the painting's
    // luminance under the trail so that the same soil runs through the ruts.
    for(const [size,color] of [[44,46],[34,91],[27,150],[20,207],[15,152],[11,214],[7,166]]){
      brush.lineWidth=size*(spur ? .64 : 1);
      brush.strokeStyle='rgb('+color+',0,0)';
      brush.stroke();
    }
  }
  // Keep both tracks legible where the survey specifies a two-abreast
  // road. The raw material below still comes from this valley's painting.
  const avenues=from ? campaignFronts[spec.city].roads[from].avenues??[] :
    [...rows.at(-2).matchAll(/\+\+/g)].map(m=>[m.index,h-2,2]);
  for(const [x,y,n] of avenues){
    const mid=(x+1)*dx, start=y*dy, end=(y+n)*dy;
    brush.save();
    brush.beginPath();brush.rect(mid-dx,start,2*dx,end-start);brush.clip();
    function path(offset,a,b,w,tone) {
      brush.beginPath();brush.moveTo(mid+offset,a);
      brush.bezierCurveTo(mid+offset+5,a+(b-a)*.32,mid+offset-4,a+(b-a)*.63,mid+offset,b);
      brush.lineWidth=w;
      brush.strokeStyle='rgb('+tone+',0,0)';
      brush.stroke();
    }
    for(const [width,tone] of [[144,41],[127,67],[116,90]]){
      path(0,Math.min(start+40,end-40),end-40,width,tone);
    }
    for(const side of [-1,1]){
      const at=side*dx*.45;
      path(at,start+12,end-12,49,122);
      path(at,start+8,end-8,36,164);
      path(at,start,end,27,139);
      for(const rut of [-1,1]){
        path(at+rut*10,start,end,5.5,218);
        path(at+rut*10,start,end,2,173);
      }
    }
    brush.restore();
  }
  const overlay=brush.getImageData(0,0,width,height).data;
  const plate=ctx.getImageData(0,0,width,height), a=plate.data;
  const shift=new Float32Array(width);
  for(let x=0;x<width;x++)shift[x]=2.1*Math.sin(.071*x)+1.65*Math.sin(.033*x);
  for(let y=0;y<height;y++){
    const drift=2.2*Math.sin(y*.083)+1.7*Math.cos(y*.035);
    for(let x=0;x<width;x++){
      const p=4*(y*width+x);
      const i=Math.round(x+drift+4*rnd()-2),j=Math.round(y+shift[x]+4*rnd()-2);
      if(i<0||i>=width||j<0||j>=height)continue;
      const strength=overlay[4*(j*width+i)]/255*(from ? .86 : .5);
      if(!strength)continue;
      const value=(a[p+1]-139)*.54+(rnd()-.5)*37;
      const pigment=[239+value,193+value,131+value];
      for(let c=0;c<3;c++)a[p+c]+=strength*(pigment[c]-a[p+c]);
    }
  }
  ctx.putImageData(plate,0,0);
}

export async function paintLand(ctx,spec) {
  const d=design(spec),{rows,dx,dy}=spec,rnd=randomFor(spec,13);
  const [art,samples,meadow]=await Promise.all([sheet(d.sheet),sheet('ground'),atlas('meadows')]);
  ctx.imageSmoothingQuality='high';
  material(ctx,art,d.col,d.row,d.rows,18);
  mask(ctx,spec,d,samples);
  drawLanes(ctx,spec,rnd);
  for(const [j,row] of rows.entries())for(let x=0;x<row.length;x++){
    if(row[x]!=='g')continue;
    const count=2+Math.floor(rnd()*3);
    for(let q=0;q<count;q++){
      const side=q%2===0?1:-1,width=21+rnd()*18;
      const art=meadow[rnd()<.81?d.grass:d.grass<4?1:9];
      stamp(ctx,art,(x+.5)*dx+(9+rnd()*18)*side,(j+.5)*dy+rnd()*34-17,width,width*(.36+rnd()*.22),rnd()<.5);
    }
  }
  await paintEdging(ctx,spec,d);
}

// Low border growth follows the actual edge of wilderness, mountain and grove.
// A grassy tile stays open in the middle, including when units occupy it.
async function paintEdging(ctx,spec,d) {
  const {dx,dy,rows,from}=spec,rnd=randomFor(spec,59);
  const [border,goods]=await Promise.all(['verdures','fieldwork'].map(atlas));
  const {bloom,wares}=localDetails(spec,d);
  const candidates=[];
  const corners=[[1,0],[-1,0],[0,1],[0,-1]];
  for(const [j,row] of rows.entries())for(let i=0;i<row.length;i++){
    const t=row[i],x=(i+.5)*dx,y=(j+.5)*dy;
    if(!'.g'.includes(t)||!from&&j===rows.length-1)continue;
    const edges=corners.map(([a,b])=>[a,b,rows[j+b]?.[i+a]??' ']);
    for(const [a,b,neighbor] of edges){
      const verge=neighbor===' '&&b===0;
      const foot='MF'.includes(neighbor);
      if(verge||foot){
        if(rnd()>(verge ? .94 : .63))continue;
        const kind=neighbor==='M'?(d.crag===0?0:d.crag===4?1:d.crag===8?13:6):bloom;
        const width=(verge?39:31)+rnd()*25;
        const cx=x+a*31+(b!==0?rnd()*38-19:0),cy=y+b*21+(a!==0?rnd()*18-9:0);
        stamp(ctx,border[kind],cx,cy,width,width*(.55+rnd()*.21),rnd()<.5);
      }
    }
    // Prioritise homes, camp entrances and roads along the inside of a wall.
    const near=edges.find(([, ,n])=>'VK'.includes(n))??edges.find(([, ,n])=>'#~'.includes(n));
    const quiet=edges.every(([, ,n])=>!'+Cb f'.includes(n));
    if(quiet&&near)candidates.push({x,y,near,rank:('VK'.includes(near[2])?2:0)+rnd()});
  }
  const used=[];
  for(const {x,y,near:[a,b]} of candidates.sort((a,b)=>b.rank-a.rank)){
    if(used.some(p=>Math.hypot(p.x-x,p.y-y)<188))continue;
    const n=used.length,kind=wares[n%2],w=kind===9?49:34+rnd()*8;
    const u=x+a*20+(b?19:0),v=y+b*13+(a?10:0);
    ctx.fillStyle='#241a0c54';ctx.beginPath();ctx.ellipse(u+2,v+9,w*.49,7,0,0,Math.PI*2);ctx.fill();
    stamp(ctx,goods[kind],u,v,w,w*(kind===12 ? .64 : .79),rnd()<.5);
    used.push({x,y});
    if(used.length===(from?3:2))break;
  }
}
