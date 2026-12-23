// Offline scroll painter. All distances below are in the survey's 80 × 58
// projection. Neither the raster nor any of its random state is shared by maps.
import { terrainGroups, verticalDeck } from '../../src/game/TerrainShapes.js';
import { campaignFronts } from '../../src/game/BattleFronts.js';
import { createRequire } from 'node:module';
const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas');
const tau = Math.PI * 2;
const clamp = v => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;

function randomFor(str) {
  let state = 2166136261;
  for (const c of str) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
  return () => {
    state = Math.imul(1664525, state) + 1013904223 | 0;
    return (state >>> 0) / 4294967296;
  };
}

// Three pigments per reach: pool, sunlit surface and the sand beneath shoals.
function reach(city, from) {
  const coast = city === '北海';
  const gorge = ['天水','晋阳','河内','汉中','梓潼','巴郡','武陵','零陵'].includes(city);
  const marsh = ['南皮','平原','小沛','下邳','寿春','庐江','豫章','桂阳'].includes(city);
  const silk = ['吴','会稽','成都','建业','长安','洛阳'].includes(city);
  const great = ['柴桑','江夏','建业','襄阳','长沙'].includes(city);
  const stone = !from || (silk && !['寿春','晋阳','洛阳','巴郡'].includes(from));
  const colors = coast ? [[10,47,86],[34,143,159],[177,217,183]]
    : gorge ? [[13,54,61],[37,128,122],[177,184,133]]
    : marsh ? [[27,60,45],[58,117,86],[173,178,113]]
    : great ? [[15,61,76],[28,115,125],[164,184,126]]
    : silk ? [[13,66,57],[35,123,108],[165,187,132]]
    : [[20,58,62],[37,108,103],[171,167,110]];
  return { coast, gorge, marsh, silk, great, stone, colors };
}

function noiseField(rand) {
  const field = Float32Array.from({ length: 256 * 256 }, () => rand() - .5);
  return (x,y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const u = x - x0, v = y - y0;
    const a = x0 & 255, b = (x0 + 1) & 255, c = (y0 & 255) * 256, d = ((y0 + 1) & 255) * 256;
    return lerp(lerp(field[c+a],field[c+b],u), lerp(field[d+a],field[d+b],u), v);
  };
}

function oval(ctx, x,y,rx,ry,fill,angle=0) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x,y,rx,ry,angle,0,tau);
  ctx.fill();
}
function path(ctx, pts) {
  ctx.beginPath();
  for (let i=0; i<pts.length; i+=2) {
    if (!i) ctx.moveTo(pts[i],pts[i+1]);
    else ctx.lineTo(pts[i],pts[i+1]);
  }
}
function poly(ctx, color, ...pts) {
  path(ctx,pts);
  ctx.closePath();
  ctx.fillStyle=color;
  ctx.fill();
}
function line(ctx, color, width, ...pts) {
  path(ctx,pts);
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.stroke();
}

function paintReach(ctx, rows, dx,dy, rand, style) {
  const cols=rows[0].length, w=cols*dx, h=rows.length*dy;
  const canvas=createCanvas(w,h), brush=canvas.getContext('2d');
  const image=brush.createImageData(w,h), rgba=image.data;
  const noise=noiseField(rand), n=w*h;
  const depth=new Float32Array(n), shoal=new Float32Array(n);
  const [pool,lit,sand]=style.colors;
  const bias=[rand()*12-6,rand()*12-6,rand()*12-6];
  const water=t => t==='~' || t==='b' || t==='f';
  const grid=(x,y)=>rows[Math.max(0,Math.min(rows.length-1,y))][Math.max(0,Math.min(cols-1,x))];
  const shore=[], pebbles=[], glitter=[];
  const threshold=.478+rand()*.035;
  const coast=style.coast;

  // Interpolating occupancy at cell centres rounds the corners of a channel.
  // Displace its contour at three scales, always preserving the centre of a tile.
  for (let j=0;j<rows.length;j++) for (let i=0;i<cols;i++) {
    let near=false;
    for (let a=-1;a<=1;a++) for (let b=-1;b<=1;b++) near ||= water(grid(i+a,j+b));
    if (!near) continue;
    for (let y=j*dy;y<(j+1)*dy;y++) for (let x=i*dx;x<(i+1)*dx;x++) {
      const coarse=noise(x*.016,y*.016), mid=noise(x*.058,y*.066), fine=noise(x*.23,y*.28);
      const u=(x+coarse*19+mid*10+fine*5)/dx-.5;
      const v=(y+noise(x*.012+20,y*.02)*17+noise(x*.06+18,y*.05)*9+fine*4)/dy-.5;
      const a=Math.floor(u), b=Math.floor(v), tx=u-a, ty=v-b;
      const lo=grid(a,b), ro=grid(a+1,b), lu=grid(a,b+1), ru=grid(a+1,b+1);
      const weight=lerp(lerp(+water(lo),+water(ro),tx),lerp(+water(lu),+water(ru),tx),ty);
      if (weight<threshold) continue;
      const k=y*w+x;
      depth[k]=99;
      shoal[k]=clamp((lerp(lerp(+(lo==='f'),+(ro==='f'),tx),lerp(+(lu==='f'),+(ru==='f'),tx),ty)-.06)*1.9);
    }
  }

  // A chamfer distance from each bank lets narrow streams show pale gravel
  // and wide channels retain a deep centre, even around forks and inlets.
  for (let y=0;y<h;y++) for (let x=0,k=y*w;x<w;x++,k++) {
    if (!depth[k]) continue;
    if (x) depth[k]=Math.min(depth[k],depth[k-1]+1);
    if (y) depth[k]=Math.min(depth[k],depth[k-w]+1,x ? depth[k-w-1]+1.414 : 99,x<w-1 ? depth[k-w+1]+1.414 : 99);
  }
  for (let y=h-1;y>=0;y--) for (let x=w-1,k=y*w+x;x>=0;x--,k--) {
    if (!depth[k]) continue;
    if (x<w-1) depth[k]=Math.min(depth[k],depth[k+1]+1);
    if (y<h-1) depth[k]=Math.min(depth[k],depth[k+w]+1,x ? depth[k+w-1]+1.414 : 99,x<w-1 ? depth[k+w+1]+1.414 : 99);
    const d=depth[k], f=shoal[k];
    const broad=noise(x*.007,y*.012);
    const curl=noise(x*.019+2,y*.055)*13+noise(x*.08,y*.11)*3;
    const surface=noise(x*.048,(y+curl)*.19)+noise(x*.13,y*.54+curl*.33)*.56;
    const ripple=noise(x*.22+curl*.15,y*.81);
    const grain=rand()-.5;
    const sun=clamp(.99+broad*.53-Math.min(1,d/90)*(coast?.58:.38)+surface*.29);
    const cut=clamp(1-d/14), lip=clamp(1-Math.abs(d-2.4)*.75);
    // A network of short, displaced ridges, with fragments of light on
    // the leading edge. This keeps highlights sharp at phone resolution.
    const eddy=noise(x*.1+y*.037,(y+curl*.55)*.15);
    const swell=noise(x*.047-y*.021,(y+curl*.43)*.26);
    const crest=clamp(1-Math.abs(eddy-.19)*18)*clamp(swell*3+.42);
    const caustic=clamp(1-Math.abs(swell-.1)*15)*clamp(-eddy*4);
    const bright=surface*15+ripple*22+grain*15+Math.max(0,surface+.41*ripple-.31)*76
      +crest*(coast?81:49)+caustic*(f*46+26);
    const light=bright+(d<4 ? noise(x*.35,y*.35)*64 : 0);
    const mix=clamp(f*.83+(coast ? .5 : .21)*clamp((30-d)/25));
    const wet=clamp(1-Math.abs(d-4+surface*4)*.59)*(coast?117:28);
    const breaker=coast?clamp(1-Math.abs(d-14+curl*.65+surface*3)*.4)*clamp(.48+broad)*88:0;
    for (let q=0;q<3;q++) {
      const waterColor=lerp(pool[q],lit[q],sun)+bias[q];
      const tint=lerp(waterColor,sand[q],mix);
      rgba[k*4+q]=tint*(1-cut*.52)+light+wet+breaker+lip*(20+q*4);
    }
    rgba[k*4+3]=255;
    if (d===1 && rand()<.22) shore.push([x,y]);
    if (f>.5 && rand()<.0049) pebbles.push([x,y]);
    if (d>6 && rand()<(coast ? .0046 : .0032)) glitter.push([x,y,surface]);
  }
  brush.putImageData(image,0,0);
  ctx.drawImage(canvas,0,0);
  // Deliberately break highlights into short strokes. Reflected sky runs
  // horizontally even when the river turns down the board.
  for (const [x,y,s] of glitter) {
    const size=2+rand()*(coast?18:9);
    const a=rand()*.66+.11;
    line(ctx,s>.03?'rgba(218,252,226,'+a+')':'rgba(7,48,47,.28)',.4+rand()*.8,
      x-size*.44,y+1,x-size*.15,y-.3,x+size*.15,y+.4,x+size*.45,y-.7);
    if (s>.16) oval(ctx,x+size*.25,y+1.4,size*.21,.55,'#fffdebab');
  }
  for (const [x,y] of pebbles) {
    const r=.7+rand()**2*3.5;
    oval(ctx,x+1,y+1,r*1.2,r*.65,'#1e453d75');
    oval(ctx,x,y,r,r*.62,rand()<.48?'#cfb886ab':'#998e6bc4');
    oval(ctx,x-r*.2,y-r*.25,r*.66,r*.24,'#ffedbbb0');
  }
  return { shore, depth, w, h };
}

// Small facets catch the same upper-left light as the terrain painter.
// Mineral colours and the amount of moss vary with the reach.
function rock(ctx, rand, style, x, y, r) {
  const colors = style.coast ? ['#424c51','#746f64','#998d73','#d8c6a0','#f9e3b1']
    : style.gorge ? ['#303b38','#536057','#7a8171','#aea88b','#e4d9ac']
    : rand()<.5 ? ['#3c4036','#6e6856','#9d8c6a','#ccb383','#eed8a4']
    : ['#373f36','#646457','#8e8979','#bebaa0','#e8d7b0'];
  const [ink,shade,body,top,sun]=colors;
  const w=r*(.8+rand()*.55), h=r*(.51+rand()*.5);
  const apex=x-w*(.5-rand()*.85), base=y+h*.16;
  oval(ctx,x+w*.18,base,w*1.15,h*.43,'#0d272a83');
  oval(ctx,x,base,w*1.2,h*.24,'#102b2882');
  const right=x+w*.84, left=x-w*.97;
  poly(ctx,ink,left,base,left-w*.05,y-h*.39,x-w*.64,y-h*.93,apex,y-h*1.05,
    right,y-h*.72,x+w,y-h*.14,right,base,x+w*.25,base+h*.13);
  poly(ctx,shade,left,base,left+w*.14,y-h*.64,apex,y-h,right-h*.09,y-h*.63,
    x+w*.94,y-h*.18,right,base,x+w*.31,base+h*.04);
  poly(ctx,body,left,base,x-w*.78,y-h*.59,apex,y-h,
    x+w*.37,y-h*.74,x+w*.06,y-h*.27,x-w*.03,base-h*.05);
  poly(ctx,top,x-w*.84,y-h*.51,x-w*.6,y-h*.89,apex,y-h,
    x+w*.38,y-h*.75,x-w*.14,y-h*.58,x-w*.54,y-h*.1);
  poly(ctx,sun,x-w*.83,y-h*.51,x-w*.64,y-h*.86,apex,y-h,x-w*.49,y-h*.75);
  if (r>4) {
    poly(ctx,'#33392e75',apex,y-h*.84,apex+w*.12,y-h*.44,x+w*.28,base,apex-w*.05,y-h*.44);
    line(ctx,'#e6dba488',.75,apex,y-h*.86,apex+w*.16,y-h*.54,apex+w*.26,y-h*.47);
    oval(ctx,left+w*.26,base,w*.39,.57,'#fff1c172');
    if (!style.coast && rand()<.52) {
      for (let k=0;k<8;k++) oval(ctx,x+w*(rand()-.62),y-h*(.62+rand()*.27),
        .4+rand()*1.55,.36+rand()*.76,k<5?'#7174329e':'#b8bb57ab');
    }
  }
}

function reeds(ctx, rand, x, y, h, plume, cool, waterBelow) {
  const width=h*(.25+rand()*.24);
  const greens=cool ? ['#1f402a','#445b22','#73862d','#a6b936','#d0cc53','#f3e592']
    : ['#273922','#555421','#8c7829','#baa436','#dfbe55','#ffdb86'];
  const bend=(rand()-.56)*h*.66;
  oval(ctx,x+1,y+.5,width*1.25,h*.16,'#0c2b2187');
  if (waterBelow) for (let i=0;i<6;i++) {
    const u=x+(rand()-.5)*width*2;
    line(ctx,'#283f253c',1+rand(),u,y,u+rand()*2,y+h*(.15+rand()*.42));
  }
  for (let i=0;i<24;i++) {
    const root=x+(rand()-.5)*width*1.74, b=y+rand()*3-1.5;
    const onset=(i-12)*width*.082;
    const height=h*(.37+rand()*.73)*(1-Math.abs(onset)*.37/width);
    const tip=root+bend*.58+onset+rand()*4, apex=b-height;
    const mid=(tip+root)*.5-.7;
    const a=(i<6?0:i<12?1:2)+Math.floor(rand()*2.9);
    ctx.beginPath();
    ctx.moveTo(root,b);
    ctx.quadraticCurveTo(mid-1.5,b-height*.94,tip,apex+1);
    ctx.quadraticCurveTo(mid+.05,b-height*.78,root+.72,b);
    ctx.fillStyle=greens[a];
    ctx.fill();
    if (i%3===0) {
      line(ctx,greens[Math.min(a+1,5)],.62,root,b-height*.15,mid,b-height*.66,tip,apex);
    }
  }
  if (plume) for (let i=0;i<Math.ceil(width*.53);i++) {
    const root=x+(rand()-.5)*width*1.6, stalk=root+bend*.5;
    const top=y-h*(.93+rand()*.55);
    const lean=bend*.52+rand()*3-1.5;
    line(ctx,'#8d7137',1.5,root+.7,y,stalk+.7,top+4,stalk+lean+.7,top);
    line(ctx,'#eff3ad',.72,root,y,stalk,top+4,stalk+lean,top);
    oval(ctx,stalk+lean*.87,top+1.1,1.04,3.8,'#caa477',lean*.16);
    oval(ctx,stalk+lean*.87-.48,top-.15,.79,3.3,'#fff1ba',lean*.16);
  }
  if (!plume && rand()<.35) for (let i=0;i<5;i++) {
    const bx=x+(rand()-.5)*width*2, by=y-h*(.16+rand()*.63);
    oval(ctx,bx+.75,by+.55,1.65,1.24,'#83681c');
    oval(ctx,bx,by,1.38,1.24,rand()<.75?'#ffe89a':'#ffbf2e');
  }
}

function lotus(ctx, rand, x,y, flower) {
  const r=1.48+rand()*2.55, color=rand();
  oval(ctx,x+1,y+1.2,r,r*.59,'#0d282687');
  ctx.beginPath();
  ctx.moveTo(x,y);
  const a=rand()*tau;
  ctx.ellipse(x,y,r,r*.65,0,a,a+tau-.47);
  ctx.closePath();
  ctx.fillStyle=color<.22?'#607d30':color<.7?'#88a232':'#c2bc45';
  ctx.fill();
  oval(ctx,x-r*.26,y-r*.34,r*.59,.45,'#ffeca28e');
  if (flower) {
    for (const b of [-1.06,.92,-.41,.48,0]) {
      oval(ctx,x+Math.sin(b)*2.5,y-Math.cos(b)*2.98,1.16,2.6,b===0?'#ffe5cc':'#f5908e',b);
    }
    oval(ctx,x,y-.93,1.05,.59,'#ffe486');
  }
}

function drawBanks(ctx, rows, dx,dy, rand, style, field) {
  const {w,h,shore,depth}=field;
  const {coast,gorge,marsh,silk}=style;
  const features=[];
  // Keep the anchor of every neighbouring dry tile free, even when
  // tall plumes on the upper bank lean uphill in the projection.
  function clearance(x,y,radius) {
    let space=Infinity;
    for (let j=Math.floor(y/dy)-1;j<=Math.floor(y/dy);j++) {
      for (let i=Math.floor(x/dx)-1;i<=Math.floor(x/dx)+1;i++) {
        const symbol=rows[j]?.[i];
        if (!symbol || symbol==='~' || symbol==='b' || symbol==='f') continue;
        const sx=(i+.5)*dx, sy=(j+.5)*dy;
        if (Math.abs(x-sx)<radius && sy<=y+7) space=Math.min(space,Math.max(0,y-sy-5));
      }
    }
    return space;
  }
  const bridgeNear=(x,y)=>rows[Math.floor(y/dy)]?.[Math.floor(x/dx)]==='b';
  for (const [x,y] of shore) {
    const wet=rows[Math.floor(y/dy)]?.[Math.floor(x/dx)];
    const isFord=wet==='f';
    // The negative gradient points out from the channel. Place taller
    // growth on that side, leaving the middle clear for the tactical layer.
    const d=(i,j)=>depth[Math.min(h-1,Math.max(0,j))*w+Math.min(w-1,Math.max(0,i))];
    const vx=d(x-5,y)-d(x+5,y), vy=d(x,y-5)-d(x,y+5);
    const length=Math.max(1,Math.hypot(vx,vy));
    const ux=vx/length, uy=vy/length;
    const bx=x+ux*(rand()*4+1),by=y+uy*(rand()*3+1);
    if (wet==='b'||wet==='+') continue;
    const foam=coast?'#fff5c489':'#cee5b069';
    line(ctx,foam,.5+rand()*.65,x-ux*3-uy*3,y-uy*3+ux*3,x-ux*4,y-uy*4,x-ux*3+uy*4,y-uy*3-ux*4);
    const r=1.5+rand()*2.8;
    const edge=coast?'#b49c6d':gorge?'#545238':marsh?'#626227':'#7c663d';
    oval(ctx,bx,by,r*1.63,r,edge,Math.atan2(-ux,uy));
    oval(ctx,bx-1,by-1,r*1.28,r*.68,coast?'#dcca90':'#aa9853',Math.atan2(-ux,uy));
    // Individual spray and broken wave crests around the exposed coast.
    if (coast) {
      for (let n=0;n<6;n++) {
        const k=rand()**2*10+1;
        oval(ctx,x-ux*k+rand()*5-2.5,y-uy*k+rand()*5-2.5,rand()*1.34+.18,rand()*.79+.15,'#f4fae5aa');
      }
    }
    const drift=Math.sin(x*.019+y*.032)+Math.sin(x*.053-y*.009)*.43;
    if (rand()<(isFord ? .35 : coast ? .56 : .75)) {
      const size=rand()**2*((gorge?13:coast?11:7.8)+drift*3)+2;
      const s=isFord?size*.44:size;
      features.push({x:bx,y:by,r:s});
    }
    if (!isFord && rand()<(coast ? .055 : gorge ? .26 : marsh ? .52 : .42)) {
      const size=(marsh?17:12)+rand()**2*(marsh?16:13)+drift*3;
      features.push({x:bx+ux*5,y:by+uy*4,h:size,plume:rand()<(marsh ? .64 : .3)});
    }
    if (!coast && !gorge && rand()<(marsh || silk ? .12 : .047)) {
      const q=rand()*13+9;
      for (let i=0;i<7;i++) {
        const lx=x-ux*q+(rand()-.5)*22, ly=y-uy*q+(rand()-.5)*14;
        if (d(Math.floor(lx),Math.floor(ly))>4 && !bridgeNear(lx,ly)) {
          lotus(ctx,rand,lx,ly,(silk||marsh) && i===0 && rand()<.68);
        }
      }
    }
  }
  features.sort((a,b)=>a.y-b.y);
  for (const o of features) {
    if (o.h) {
      const clear=clearance(o.x,o.y,o.h+4);
      const plume=o.plume && clear>20;
      const size=Math.min(o.h,plume?(clear-4)/1.5:clear/1.2);
      const reflection=depth[Math.floor(o.y+9)*w+Math.floor(o.x)]>3;
      if (size>3.5) reeds(ctx,rand,o.x,o.y,size,plume,marsh || silk || rand()<.53,reflection);
    } else {
      const size=Math.min(o.r,clearance(o.x,o.y,o.r*1.5+4)*.89);
      if (size>1.25) rock(ctx,rand,style,o.x,o.y,size);
    }
  }
}

function ford(ctx, rand, style, cx,cy, dx,dy, vertical) {
  // Loose gravel islands, never a continuous deck. The light sand beneath
  // them remains visible through the foam of a shallow crossing.
  for (let j=0;j<14;j++) {
    const u=(j/14-.45)*(vertical?dy:dx);
    const transverse=(rand()-.5)*(vertical?dx:dy)*.68;
    const x=cx+(vertical?transverse:u), y=cy+(vertical?u:transverse);
    const r=rand()**2*4.7+1.2;
    oval(ctx,x+1,y+2,r*1.78,r*.84,'#767c4c95');
    rock(ctx,rand,style,x,y,r);
    line(ctx,'#fff4ccca',.72,x-r-2,y+.3,x-r*.8,y+r*.5,x-r*.21,y+r*.7,x+r*.76,y+r*.44);
    oval(ctx,x-r*.28,y-r*.58,r*.42,r*.16,'#f7e6b0');
  }
}

function bridge(ctx,rand,style,x0,y0,x1,y1,vertical,extraWidth=0) {
  const length=(vertical ? y1-y0 : x1-x0)+13;
  const width=(vertical ? 44 : 31)+extraWidth;
  const half=width/2, arch=style.stone?11:6;
  const point=(u,v,lift=0)=>[
    vertical ? x0+v : x0+u-6.5,
    (vertical ? y0+u-6.5 : y0+v)-Math.sin(Math.PI*u/length)*arch-lift
  ];
  const strip=(u,v,s,t,level=0)=>[...point(u,v,level),...point(s,v,level),...point(s,t,level),...point(u,t,level)];
  const stone=style.stone;
  const bright=stone?'#ecd9ad':'#ffe4a2', middle=stone?'#bdaa88':'#d39851';
  const side=stone?'#766e5b':'#81512e', deep=stone?'#3f433c':'#4c2e1d';
  const shadow=stone?'#292e28':'#2c1a14';
  function pillar(x,y,h,r,color,cap) {
    poly(ctx,shadow,x-r-.4,y-h,x+r+.4,y-h,x+r+.6,y,x-r-.4,y);
    poly(ctx,color,x-r,y-h,x+r,y-h,x+r*.83,y-.7,x-r,y-.6);
    line(ctx,bright,.77,x-r+.56,y-h,x-r+.56,y-1.7);
    line(ctx,deep,r*.65,x+r*.6,y-h,x+r*.66,y);
    oval(ctx,x,y-h,r*1.1,r*.62,cap);
    if (stone) {
      oval(ctx,x,y-h-1,r*.8,r*.74,middle);
      oval(ctx,x-r*.23,y-h-r*.59,r*.46,r*.27,bright);
    }
  }
  // Large cast shadow and the dark reflected underside.
  ctx.save();
  ctx.translate(4,4);
  for (let i=0;i<12;i++) {
    const a=3+(length-7)*i/12, b=3+(length-7)*(i+1)/12;
    poly(ctx,'#081e1f8c',...strip(a,-half-1,b+.35,half+4,-2));
  }
  ctx.restore();
  const spans=Math.max(2,Math.round(length/(stone?45:41)));
  const rail=(v,low,high,tone,size)=>{
    const n=spans*4;
    const points=[];
    for (let i=0;i<=n;i++) points.push(...point(length*i/n,v,lerp(low,high,i/n)));
    line(ctx,tone,size,...points);
  };
  for (let i=1;i<spans;i++) {
    if (stone && !vertical) continue;
    const u=length*i/spans;
    const [ax,ay]=point(u,-half+2), [bx,by]=point(u,half-2);
    const height=12+arch*Math.sin(i*Math.PI/spans);
    for (const [px,py] of [[ax,ay],[bx,by]]) {
      oval(ctx,px+1,py+height,8,2.6,'#071f22b0');
      line(ctx,'#a0cec29b',.78,px-6,py+height,px,py+height+.72,px+8,py+height-.68);
      pillar(px,py+height,height,stone?5:2.96,side,middle);
    }
    if (!stone) {
      line(ctx,deep,3,ax,ay+height,bx,by+2);
      line(ctx,side,2,bx,by+height,ax,ay+2);
    }
  }
  if (stone && !vertical) {
    // Masonry voussoirs, set between the piers rather than floating below
    // the walkway. Keep a dark opening above the reflected waterline.
    const count=length<145?1:Math.ceil(length/118);
    const span=length/count;
    for (let i=0;i<count;i++) {
      const start=i*span;
      if (i) {
        const [px,py]=point(start,half-1);
        oval(ctx,px+2,py+22,11,2.95,'#0c2927bc');
        line(ctx,'#a8cac1a6',.92,px-10,py+22,px-1,py+23.5,px+8,py+22);
        pillar(px,py+22,20,4.9,side,middle);
        for (const j of [14,18]) line(ctx,deep,.82,px-4.8,py+j,px+4.8,py+j);
      }
      const profile=(t,lower)=>{
        const u=start+t*span;
        const drop=lower ? 20-14*Math.sqrt(Math.max(0,1-(t*2-1)**2)) : 1;
        return point(u,half-1,-drop);
      };
      for (let j=0;j<13;j++) {
        const a=j/13,b=(j+1)/13;
        poly(ctx,deep,...profile(a,false),...profile(b,false),...profile(b,true),...profile(a,true));
        poly(ctx,j%3===1?'#938267':'#847459',...profile(a+.005,false),...profile(b,false),
          ...profile(b,true),...profile(a+.005,true));
        line(ctx,'#62513a',1.1,...profile(a,true),...profile(b,true));
        line(ctx,'#bbaa85',.89,...profile(a,false),...profile(a,true));
      }
    }
  }
  for (let s=0;s<2;s++) {
    const v=s?half:-half;
    rail(v,-4,-4,shadow,6.1);
    rail(v,-3,-3,side,5.2);
    rail(v,-1.3,-1.3,deep,2);
  }
  const boards=Math.ceil(length/(stone?14.6:6.9)), step=length/boards;
  for (let i=0;i<boards;i++) {
    const a=i*step,b=(i+1)*step;
    const end=half+rand()*.95, start=-half-rand()*.92;
    poly(ctx,shadow,...strip(a-.6,start,b+.6,end));
    const count=stone?2:1, seam=(i%2?-.2:.24)*width;
    for (let j=0;j<count;j++) {
      const lo=j===0?start:seam,hi=j===count-1?end:seam-.7;
      const shade=rand();
      const pigment=stone?(shade<.33?'#aa9b7c':shade<.66?'#bcae8b':'#cbbb95')
        :(shade<.38?'#c99554':shade<.79?'#d7a35e':'#b98243');
      poly(ctx,pigment,...strip(a+.28,lo+.4,b-.58,hi-.3));
      line(ctx,bright,.94,...point(a+.84,lo+.2),...point(a+.84,hi-.7));
      line(ctx,side,.68,...point(b-.91,lo+.4),...point(b-.91,hi-.5));
      for(let k=0;k<(stone?10:7);k++){
        const u=a+rand()*(step-2)+1, v=lo+rand()*(hi-lo);
        line(ctx,k%3?'#523c222f':'#fff5c664',.42+rand()*.61,
          ...point(u,v),...point(u+rand()*.71,Math.min(hi,v+rand()*(stone?3:18))));
      }
    }
    if (!stone) for(const v of [-half+4,half-4]){
      const [px,py]=point((a+b)*.5,v);
      oval(ctx,px,py+.4,.91,.87,bright);
      oval(ctx,px,py,.88,.75,deep);
    }
  }
  for (const sign of [-1,1]) {
    const v=half*sign;
    rail(v-sign*1.2,0,0,'#301f186e',3.5);
    for(let i=0;i<=spans;i++){
      const [x,y]=point(length*i/spans,v);
      line(ctx,'#4e341f61',3.3,x,y,x+3.5,y+3.25);
    }
    for(const elevation of [4,10]){
      rail(v,elevation,elevation,shadow,3.55);
      rail(v,elevation+.5,elevation+.5,middle,2.3);
      rail(v,elevation+1.4,elevation+1.4,bright,.91);
    }
    for(let i=0;i<=spans;i++){
      const [x,y]=point(length*i/spans,v);
      const end=i===0||i===spans;
      const elevation=end?16.5:13;
      pillar(x,y+1.5,elevation,stone?3.27:end?2.9:2.22,stone?middle:'#976037',bright);
      if (!stone) {
        for(const extra of [2.6,4.3]) line(ctx,'#39271d',1,x-2.5,y-elevation+extra+2,x+2.5,y-elevation+extra+2);
        line(ctx,'#e9bb63',.64,x-2.45,y-elevation+5.4,x+2.5,y-elevation+5.8);
      }
    }
  }
}

// Small river craft lie between tactical anchors. They cast reflections
// only, with no implied landing, movement bonus or obstruction.
function skiff(ctx,rand,x,y,sail) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate((rand()-.5)*.48);
  ctx.scale(rand()>.5 ? 1 : -1,1);
  for(let i=0;i<12;i++) {
    const start=(rand()-.5)*38,end=start+(3+rand()*15);
    line(ctx,'#def8dc9c',.63,start,rand()*4+6,end,rand()*4+7);
  }
  oval(ctx,2,4,23,5,'#062d2dc2');
  poly(ctx,'#33261b',-24,-3,-11,-6,10,-6,25,-4,21,2,14,5,-12,6,-20,3);
  poly(ctx,'#774621',-23,-3,-13,0,14,0,24,-4,19,2,13,4,-15,4);
  poly(ctx,'#50341c',-23,-3,-12,-5,10,-5,23,-4,13,0,-12,0);
  line(ctx,'#dca461',1.25,-23,-3,-12,-5.8,11,-5.8,23,-4);
  for(let j=-14;j<=14;j+=6) line(ctx,'#bf8950',1.28,j-1,-5,j+1,-.45);
  line(ctx,'#f1c684',1.14,-23,-3,-13,.4,13,.4,24,-4);
  line(ctx,'#b57b39',.83,-20,1,-13,2.5,13,2.5,21,0);
  line(ctx,'#e4b975',1.2,9,-4,25,6);
  line(ctx,'#7b512b',2.1,21,3,26,6);
  if (sail) {
    line(ctx,'#54341a',1.5,-4,-31,-4,0);
    line(ctx,'#e1ab62',.64,-4.5,-30,-4.5,-2);
    line(ctx,'#5e4933',.66,-19,-3,-4,-28,17,-3);
    const canvas=ctx.createLinearGradient(-15,-8,-2,-11);
    canvas.addColorStop(0,'#ad8346');
    canvas.addColorStop(.32,'#e6bc79');
    canvas.addColorStop(.76,'#f8daa0');
    canvas.addColorStop(1,'#c59452');
    poly(ctx,canvas,-7,-29,-1,-30,3,-22,4,-16,4,-9,-16,-9,-15,-18,-12,-24);
    for(const [u,v,yy] of [[-8,-1,-29],[-12,2,-24],[-15,4,-19],[-16,4,-14],[-16,4,-9]]) {
      line(ctx,'#7b5733',.7,u,yy,v,yy-.8);
      line(ctx,'#ffeec1',.57,u,yy+.7,v,yy);
    }
  } else {
    // Arched bamboo awning, open at the stern.
    ctx.beginPath();
    ctx.moveTo(-14,-1);
    ctx.quadraticCurveTo(-14,-13,-8,-13);
    ctx.lineTo(1,-13);
    ctx.quadraticCurveTo(7,-13,7,-1);
    ctx.closePath();
    const roof=ctx.createLinearGradient(0,-14,0,-1);
    roof.addColorStop(0,'#e5bd7a');
    roof.addColorStop(.34,'#c9954b');
    roof.addColorStop(1,'#745128');
    ctx.fillStyle=roof;
    ctx.fill();
    for(let x=-12;x<=0;x+=3) {
      line(ctx,'#6b4a27a1',.9,x,-1,x+.2,-6,x+1,-9,x+3,-13);
      line(ctx,'#ffdb8eaa',.6,x+.75,-1,x+1,-6,x+1.8,-9,x+3.8,-13);
    }
    oval(ctx,4,-5.5,3.7,5.2,'#c09859');
    oval(ctx,4,-5.2,2.8,4.9,'#37291a');
    line(ctx,'#d0a65e',.88,-12,-1,7,-1);
  }
  ctx.restore();
}

// Short timber landings run along the edges of the two working harbours.
// Leave the centres of both the shore and the sea free for the unit layer.
function harbour(ctx,dx,dy) {
  const rand=randomFor('北海渔港');
  for(const [x,y,side] of [[3,4.13,-1],[18,6.08,1]]){
    ctx.save();
    ctx.translate(x*dx,y*dy);
    ctx.scale(side,1);
    ctx.rotate(.16);
    oval(ctx,8,5,30,10,'#112d30a6');
    for(const v of [-5,5])line(ctx,'#482f22',4,-20,v,26,v);
    for(let i=-4;i<=5;i++){
      const u=i*5,h=5+rand()*2;
      const wood=ctx.createLinearGradient(u,-h,u,h);
      wood.addColorStop(0,'#f5cc8c');
      wood.addColorStop(.26,i%3?'#c49259':'#d5ad6c');
      wood.addColorStop(1,'#875934');
      ctx.fillStyle=wood;
      ctx.fillRect(u,-h,4.3,h*2);
    }
    for(const u of [-12,5,22])for(const v of [-6,6]){
      line(ctx,'#432715',4,u,v+3,u,v-6);
      oval(ctx,u,v-6,2.5,1.7,'#ebc789');
      line(ctx,'#d9b875',1,u-2,v-3,u+2,v-4);
    }
    line(ctx,'#e0c293',.9,23,3,47,10,64,21);
    skiff(ctx,rand,69,20,false);
    ctx.restore();
  }
  skiff(ctx,rand,1*dx,2.83*dy,true);
  skiff(ctx,rand,20*dx,8.8*dy,true);
}

function life(ctx,rows,dx,dy,rand,style,field) {
  if (style.gorge) return;
  const candidates=[];
  const {depth,w}=field;
  for (let j=0;j<rows.length;j++) for (let i=1;i<rows[j].length;i++) {
    if (rows[j][i-1]!=='~' || rows[j][i]!=='~') continue;
    const x=i*dx, y=(j+.61)*dy;
    const d=depth[Math.floor(y)*w+x];
    if (d<26 || (style.coast && j>=rows.length-6)) continue;
    const room=depth[Math.floor(y)*w+x-25]>9 && depth[Math.floor(y)*w+x+25]>9;
    if (room) candidates.push({x,y,d});
  }
  if (!candidates.length) return;
  const pick=()=>candidates[Math.floor(rand()*candidates.length)];
  if (style.coast || style.great || style.marsh || style.silk) {
    const best=pick();
    skiff(ctx,rand,best.x,best.y, (style.great||style.coast) && best.d>36);
  }
  if (style.coast) {
    const {x,y}=pick();
    for (let j=0;j<6;j++) {
      const u=x+(rand()-.5)*174,v=y+rand()*82+55;
      if (u<15 || u>w-15 || v>field.h-20 || depth[Math.floor(v)*w+Math.floor(u)]<14) continue;
      const scale=rand()*.57+.61;
      ctx.save();
      ctx.translate(u,v);
      ctx.scale(scale,scale);
      ctx.rotate(rand()*.8-.4);
      oval(ctx,2,11,4.5,1.48,'#12344569');
      poly(ctx,'#3a5153',-9,-2,-4,-2.8,0,.3,4,-3,10,-4,5,.1,0,3,-4,.12);
      poly(ctx,'#f2f1da',-8,-2,-4,-2.7,0,0,4,-3.8,9,-4,4,-1,0,2,-4,-.4);
      oval(ctx,0,1,.95,2.15,'#fff8dd');
      ctx.restore();
    }
  }
}

export function paintWater(ctx, spec) {
  const { city, from, dx=80,dy=58 }=spec;
  let {rows}=spec;
  if (!rows.some(row=>/[b~f]/.test(row))) return;
  const style=reach(city,from), rand=randomFor(style.coast?city:city+'-'+(from||'内城'));
  ctx.save();
  ctx.lineJoin='round';
  ctx.lineCap='round';
  if(style.coast){
    // Match water depth, foam and surface noise across both joins. Each
    // scroll crops the same coordinate system, including the opposite bank.
    const {court,roads}=campaignFronts[city];
    rows=[...court,...(from?rows:Object.values(roads)[0].rows)];
    if(from)ctx.translate(0,-court.length*dy);
  }
  const field=paintReach(ctx,rows,dx,dy,rand,style);
  drawBanks(ctx,rows,dx,dy,rand,style,field);
  if (from || style.coast) life(ctx,rows,dx,dy,randomFor(city+(style.coast?'':from)+'舟'),style,field);
  if(style.coast&&!from)harbour(ctx,dx,dy);
  for (const [y,row] of rows.entries()) for (let x=0;x<row.length;x++) {
    if (row[x]==='f') {
      const vertical=rows[y-1]?.[x]==='f'||rows[y+1]?.[x]==='f';
      ford(ctx,rand,style,(x+.5)*dx,(y+.5)*dy,dx,dy,vertical);
    }
  }
  for(const deck of terrainGroups(rows,['b'])){
    const {left,right,top,bottom}=deck;
    // The two lanes share one deck. Rails belong only on the outer edges.
    const mx=(left+right+1)*dx/2,my=(top+bottom+1)*dy/2;
    if(verticalDeck(rows,deck))bridge(ctx,rand,style,mx,top*dy,mx,(bottom+1)*dy,true,(right-left)*dx);
    else bridge(ctx,rand,style,left*dx,my,(right+1)*dx,my,false,(bottom-top)*dy);
  }
  ctx.restore();
}
