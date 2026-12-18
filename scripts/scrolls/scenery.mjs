import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {design} from './designs.mjs';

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

export async function paintScenery(ctx,spec){
  const {rows,dx,dy}=spec, d=design(spec), rnd=randomFor(spec,48);
  const [woods,rocks,buildings]=await Promise.all(['groves','crags','settlements'].map(atlas));
  const props=[];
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
      shade(ctx,x+5,y+8,50,26,.72);
      props.push([buildings[t==='V'?d.village:d.camp],x,y-3,88,66,rnd()<.5]);
    }
  }
  props.sort((a,b)=>a[2]+a[4]*.5-b[2]-b[4]*.5);
  ctx.save();
  ctx.imageSmoothingQuality='high';
  for(const args of props)stamp(ctx,...args);
  ctx.restore();
}
