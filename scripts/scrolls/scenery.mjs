import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {design,localDetails} from './designs.mjs';
import {settlementHall,terrainGroups} from '../../src/game/TerrainShapes.js';

const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const sheets=new Map();
export function sheet(name) {
  if(!sheets.has(name)){
    const path=name==='ground'?'../../src/assets/jade/battle/front-ground.png':'../../art/scrolls/'+name+'.png';
    sheets.set(name, loadImage(fileURLToPath(new URL(path,import.meta.url))));
  }
  return sheets.get(name);
}

export function randomFor({hash},stream=0){
  let seed=(parseInt(hash.slice(3),16)^stream)>>>0;
  return ()=>{ seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296; };
}

// Measure each transparent gutter, then crop the sprite to its actual silhouette.
// Cells in the source paintings are intentionally not mathematical squares.
const sprites=new Map();
async function cutSheet(name){
  const src=await sheet(name), n=src.width;
  const c=createCanvas(n,n).getContext('2d');
  c.drawImage(src,0,0);
  const rgba=c.getImageData(0,0,n,n).data;
  function cuts(horizontal){
    const bounds=[0];
    for(let i=1;i<4;i++){
      const center=n*i/4;
      let best=Infinity, at;
      for(let p=Math.floor(center-45);p<=center+45;p++){
        let score=Math.abs(p-center);
        for(let q=0;q<n;q++)score+=rgba[4*(horizontal?q*n+p:p*n+q)+3];
        if(score<best){at=p;best=score;}
      }
      bounds.push(at);
    }
    return [...bounds,n];
  }
  const xs=cuts(true),ys=cuts(false);
  return Array.from({length:16},(_,i)=>{
    const col=i%4,row=Math.floor(i/4);
    let left=n,right=0,top=n,bottom=0;
    for(let y=ys[row];y<ys[row+1];y++)for(let x=xs[col];x<xs[col+1];x++){
      if(rgba[(y*n+x)*4+3]<60)continue;
      left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);
    }
    if(right<=left||bottom<=top)throw new Error(name+' 缺少景物 '+i);
    return [src,left,top,right-left+1,bottom-top+1];
  });
}
export function atlas(name){
  if(!sprites.has(name))sprites.set(name,cutSheet(name));
  return sprites.get(name);
}

export function stamp(ctx,art,x,y,w,h,flip=false){
  ctx.save();ctx.translate(x,y);
  if(flip)ctx.scale(-1,1);
  ctx.drawImage(...art,-w/2,-h/2,w,h);ctx.restore();
}

function shade(ctx,x,y,w,h,density){
  ctx.save();
  ctx.translate(x,y);ctx.scale(w,h);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'rgba(31,23,9,'+density+')');
  g.addColorStop(.62,'rgba(29,27,11,'+density*.78+')');
  g.addColorStop(1,'rgba(36,29,12,0)');
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
}

// The fence follows the actual ground, including re-entrant corners. Leave
// the south entrance open, with shorter posts for a hamlet than a stockade.
function fence(ctx,x,y,u,v,camp,rnd,entrance) {
  const n=Math.ceil(Math.hypot(u-x,v-y)/(camp?5:8));
  const line=(a,b,c,d,color,w)=>{
    ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();
  };
  for(let i=0;i<=n;i++){
    if(entrance&&Math.abs(i/n-.5)<.18)continue;
    const a=x+(u-x)*i/n,b=y+(v-y)*i/n,h=(camp?7:4)+rnd()*3;
    if(i&&!(entrance&&Math.abs((i-1)/n-.5)<.18)){
      const c=a-(u-x)/n,d=b-(v-y)/n;
      line(c,d-2,a,b-2,'#4b301f',2.5);
      line(c,d-3,a,b-3,'#ddb580',.9);
    }
    line(a,b,a,b-h,'#422914',camp?3.8:2.9);
    line(a-.6,b-.5,a-.6,b-h,'#a66e3e',camp?2.1:1.5);
    line(a-1,b-h,a+.3,b-h-.7,'#f2ce90',1.3);
  }
}

// Compose a single transparent illustration per connected settlement. Fit
// the hall in the largest square, then place local goods in the smaller
// wings. Never stretch a roof across an empty corner or a neighbouring road.
export async function settlement(spec,area,d,flip) {
  const {rows,dx,dy}=spec, {cells,left,right,top,bottom,kind}=area;
  const camp=kind==='K',model=camp?d.camp:d.village;
  const [buildings,goods,leaf]=await Promise.all(['settlements','fieldwork','verdures'].map(atlas));
  const {bloom,wares}=localDetails(spec,d);
  const rng=randomFor(spec,67+left*111+top);
  const canvas=createCanvas((right-left+1)*dx,(bottom-top+1)*dy);
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  const has=(x,y)=>rows[y]?.[x]===kind;
  const main=settlementHall(rows,area),side=main.side;
  if(cells.length===side*side){
    const w=canvas.width,h=canvas.height;
    shade(ctx,w*.53,h*.60,w*.54,h*.44,.77);
    stamp(ctx,buildings[model],w/2,h/2,w*.96,h*.96,flip);
    return canvas;
  }

  ctx.translate(-left*dx,-top*dy);
  ctx.beginPath();
  for(const {x,y} of cells)ctx.rect(x*dx,y*dy,dx,dy);
  ctx.clip();
  const edges=[], props=[];
  const directions=[[0,-1],[1,0],[0,1],[-1,0]];
  const entrance=cells.filter(p=>p.y===bottom).sort((a,b)=>Math.abs(a.x-main.x)-Math.abs(b.x-main.x))[0];
  for(const p of cells){
    const {x,y}=p, a=x*dx,b=y*dy;
    const cx=a+dx/2,cy=b+dy/2;
    const wash=ctx.createRadialGradient(cx,cy,12,cx,cy,dx*.77);
    wash.addColorStop(0,camp?'#cf995bd3':'#e4c486d3');
    wash.addColorStop(.65,camp?'#a47035b0':'#c19c5c9d');
    wash.addColorStop(1,'#aa8b4900');
    ctx.fillStyle=wash;
    ctx.fillRect(a-dx*.25,b-dy*.5,dx*1.5,dy*2);
    const corners=[[a+5,b+11],[a+dx-5,b+11],[a+dx-5,b+dy-4],[a+5,b+dy-4]];
    for(const [i,[u,v]] of directions.entries()){
      if(has(x+u,y+v))continue;
      let [x1,y1]=corners[i],[x2,y2]=corners[(i+1)%4];
      // Run a continuous rail through the joins of adjacent outer edges.
      if(!u){
        if(has(x-v,y)&&!has(x-v,y+v))x1=a+(v===1?dx:0);
        if(has(x+v,y)&&!has(x+v,y+v))x2=a+(v===1?0:dx);
      }else{
        if(has(x,y-u)&&!has(x+u,y-u))y1=b+(u===1?0:dy);
        if(has(x,y+u)&&!has(x+u,y+u))y2=b+(u===1?dy:0);
      }
      edges.push([x1,y1,x2,y2,camp,rng,p===entrance&&v===1]);
      if(camp||rng()<.4)continue;
      const n=.25+rng()*.55;
      stamp(ctx,leaf[bloom],x1+(x2-x1)*n,y1+(y2-y1)*n,26,16,rng()<.5);
    }
  }
  for(const edge of edges)if(edge[1]===edge[3]&&edge[0]<edge[2])fence(ctx,...edge);
  const inside=p=>p.x>=main.x&&p.x<main.x+side&&p.y>=main.y&&p.y<main.y+side;
  const expand=(u,v)=>side===1 && has(main.x+u,main.y+v) ? .19 : 0;
  const l=expand(-1,0),r=expand(1,0),t=expand(0,-1),b=expand(0,1);
  const cx=(main.x+(side+r-l)/2)*dx,cy=(main.y+(side+b-t)/2)*dy;
  props.push([buildings[model],cx,cy,(side+l+r)*dx*.94,(side+t+b)*dy*.95,flip]);
  const supplies=model>=12?[1,0,15,11,2]:[12,11,1,15,2];
  const stores=camp?[...new Set([wares.find(n=>[0,1,2,6,11,12,15].includes(n)),...supplies].filter(n=>n!=null))]:
    [...new Set([...wares.filter(n=>n!==11),9,0,8,14,1])];
  const wings=cells.filter(p=>!inside(p));
  for(const [i,{x,y}] of wings.entries()){
    const u=(x+.5)*dx,v=(y+.5)*dy,idx=stores[i%stores.length];
    const width=idx===12||idx===9?54:44;
    props.push([goods[idx],u+(rng()-.5)*9,v-2,width,width*(idx===12 ? .68 : .79),rng()<.5]);
    if(!camp||wings.length>1)props.push([leaf[bloom],u+(rng()<.5?-19:19),v+10,30,17,rng()<.5]);
  }
  props.sort((a,b)=>a[2]+a[4]/2-b[2]-b[4]/2);
  for(const args of props){
    const [,x,y,w,h]=args;
    shade(ctx,x+2,y+h*.21,w*.63,h*.42,.79);
    stamp(ctx,...args);
  }
  for(const edge of edges)if(edge[1]!==edge[3]||edge[0]>edge[2])fence(ctx,...edge);
  return canvas;
}

export async function paintScenery(ctx,spec){
  const {rows,dx,dy}=spec, d=design(spec), rnd=randomFor(spec,48);
  const [woods,rocks]=await Promise.all(['groves','crags'].map(atlas));
  const props=[];
  const sites=new Map(terrainGroups(rows,['V','K']).map(area=>{
    const {x,y}=area.cells[0];
    return [y*rows[0].length+x,area];
  }));
  for(const [j,row] of rows.entries())for(let i=0;i<row.length;i++){
    const t=row[i];
    if(!'MFVK'.includes(t))continue;
    const x=(i+.5)*dx, y=(j+.5)*dy;
    const paired=row[i+1]===t||row[i-1]===t;
    const tall=rows[j-1]?.[i]===t;
    if(t==='F'){
      const tree=rnd()<.76?d.tree:d.understory;
      shade(ctx,x+5,y+10,45,23,.67);
      const side=rnd()>.5?1:-1;
      props.push([woods[rnd()<.6?d.tree:d.understory],x-19*side,y-10,53+rnd()*13,50+rnd()*9,!paired]);
      props.push([woods[tree],x+10*side,y-2+rnd()*5,64+rnd()*11,54+rnd()*11,side<0]);
      if(paired||rnd()<.35)props.push([woods[tree],x-20*side,y+10,38+rnd()*10,33+rnd()*7,rnd()<.5]);
    } else if(t==='M'){
      shade(ctx,x+5,y+9,51,24,.83);
      const peak=d.crag+Math.floor(rnd()*4);
      const w=(paired?95:86)+rnd()*8,h=(tall?74:62)+rnd()*10;
      props.push([rocks[peak],x+rnd()*8-4,y+27-h/2,w,h,rnd()<.5]);
      if(paired)props.push([rocks[d.crag+Math.floor(rnd()*4)],x+25,y+13,41+rnd()*12,29+rnd()*8,rnd()<.5]);
    } else {
      // Keep one random draw per cell so merging a courtyard doesn't change
      // the trees or peaks further down the road.
      const flip=rnd()<.5, site=sites.get(j*row.length+i);
      if(!site)continue;
      const art=await settlement(spec,site,d,flip);
      const {width:w,height:h}=art;
      props.push([[art,0,0,w,h],site.left*dx+w/2,site.top*dy+h/2,w,h]);
    }
  }
  props.sort((a,b)=>a[2]+a[4]*.5-b[2]-b[4]*.5);
  ctx.save();
  ctx.imageSmoothingQuality='high';
  for(const args of props)stamp(ctx,...args);
  ctx.restore();
}
