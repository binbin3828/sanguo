// One reusable atlas per battlefield. Geometry is painted when the viewing
// angle changes; there are no per-brick display objects or per-frame uploads.
import { TILE_SIZE, point, add, interpolate as mix } from './projection.js';

const lift=(p,h)=>point(p.x,p.y-h);
const border='#3c362d', gold='#f6ca79', pine='#213e3e';
function inks(ctx) {
  ctx.lineJoin='round';
  ctx.lineCap='round';
  function path(ps) {
    ctx.beginPath();
    ctx.moveTo(ps[0].x,ps[0].y);
    for (const p of ps.slice(1)) ctx.lineTo(p.x,p.y);
  }
  function wash(a,b,...colors){
    const g=ctx.createLinearGradient(a.x,a.y,b.x,b.y);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function line(points,color,w=1){
    path(points);ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke();
  }
  function fill(points,color,ink,w=.65) {
    path(points);ctx.closePath();ctx.fillStyle=color;ctx.fill();
    if (ink){ctx.lineWidth=w;ctx.strokeStyle=ink;ctx.stroke();}
  }
  function dot(p,r,color) {
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,r,0,2*Math.PI);ctx.fill();
  }
  return {line,fill,wash,dot};
}

// Splayed masonry, staggered mortar joints and a recessed arrow slit.
function face(ink,a,b,light,rand) {
  const {line,fill,wash,dot}=ink;
  const at=(t,h)=>lift(mix(a,b,t),h);
  const left=at(0,0),right=at(1,0);
  const value=light?['#4d493b','#a09172','#837961','#514e43']:['#242d28','#5d6055','#4d554e','#2d342e'];
  fill([left,right,at(1,19),at(0,19)],wash(at(.5,0),at(.5,19),...value));
  // The wall follows the plane; keep the gap between courses constant in elevation.
  for(let row=0;row<5;row++) {
    const h=1+row*3.25;
    line([at(0,h),at(1,h)],'#221c18a3',.56);
    line([at(0,h+.5),at(1,h+.5)],'#fbe7aa5c',.53);
    for(let j=0;j<6;j++) {
      const t=(j+.5*(row%2)+rand()*.19)/6;
      line([at(t,h),at(t,h+3)],'#30271783',.62);
      const end=Math.min(1,t+.14);
      fill([at(t,h+.7),at(end,h+.7),at(end,h+3),at(t,h+3)],rand()>.47?'#ffdb991d':'#00241d2d');
    }
  }
  for(let j=0;j<60;j++)dot(at(rand(),rand()*17),rand()*.7,rand()>.54?'#e3d3a644':'#19281958');
  for(const [h,w,c] of [[.8,2.3,'#393929'],[2,.9,'#b0a37b'],[15,2,'#2e2c24'],[16,1.1,'#c2ac7b']])
    line([at(0,h),at(1,h)],c,w);
  for(const k of [.25,.75]){
    line([at(k,9),at(k,12)],'#d0b381',3.4);
    line([at(k,9.8),at(k,12.6)],'#25241f',2.45);
  }
  for(let i=0;i<2;i++){
    const k=.08+rand()*.84;
    for(let j=0;j<6;j++)dot(at(k+rand()*.08,rand()*3),rand()*1.6,'#4253309a');
  }
}

function parapet(ink,a,b,center) {
  const {line,fill}=ink;
  const p=(t,h,d=0)=>lift(mix(mix(a,b,t),center,d),h);
  line([a,b],border,3.3);
  line([p(0,1),p(1,1)],'#d7bc85',1.4);
  for(let i=0;i<5;i++){
    const t=(i+.11)/5,u=(i+.75)/5;
    fill([p(t,0),p(u,0),p(u,5),p(t,5)],'#6e6450',border);
    fill([p(u,0),p(u,5),p(u,5,.103),p(u,0,.103)],'#494939',border,.46);
    fill([p(t,5),p(u,5),p(u,5,.103),p(t,5,.103)],'#d2bc91',border,.53);
    line([p(t,5),p(u,5)],'#ffdf9f',.9);
    line([p((t+u)/2,1.4),p((t+u)/2,3.2)],'#322e24',1.25);
  }
}

function wall(ink,plane,mask,seed) {
  const {line,fill,wash}=ink;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const corners=plane.corner(-.5,-.5);
  const top=corners.map(p=>lift(p,18));
  const center=point(0,-18);
  const edge=i=>!(mask & (1<<i));
  for(const i of [1,2])if(edge(i)) {
    const a=corners[i],b=corners[i+1];
    fill([a,b,add(b,point(4,6)),add(a,point(4,6))],'#33271952');
    face(ink,a,b,i===2,rand);
  }
  fill(top,'#887b64','#6c6550',.66);
  const p=(u,v)=>lift(plane.world(u-.5,v-.5),18);
  for(let i=0;i<8;i++)for(let j=0;j<=5;j++){
    const x=i/8,y=Math.max(0,(j-i%2*.5)/5),end=Math.min(1,(j+1-i%2*.5)/5);
    if(y>=1)continue;
    fill([p(x+.008,y+.005),p(x+.124,y+.005),p(x+.124,end-.009),p(x+.008,end-.009)],
      ['#a79576','#b29f7f','#b4a385','#c2ae8b','#ab9979'][Math.floor(rand()*5)]);
    line([p(x+.005,y),p(x+.124,y)],'#f5d89c86',.62);
  }
  for(let j=0;j<200;j++){
    const x=rand(),y=rand();
    line([p(x,y),p(Math.min(1,x+rand()*.084),y)],rand()>.53?'#473b2849':'#fff7ce60',rand()*.75);
  }
  for(let i=0;i<4;i++)if(edge(i)){
    const a=top[i],b=top[(i+1)%4],m=mix(a,b,.5),n=mix(m,center,.39);
    fill([a,b,mix(b,center,.38),mix(a,center,.38)],wash(m,n,'#2919099c','#59462d00'));
    line([mix(a,center,.12),mix(b,center,.12)],'#d7c292',.83);
    parapet(ink,a,b,center);
  }
  const corner=(mask&5)&&(mask&10);
  if(corner)tower(ink,plane,false,true);
}

const keepDeck=17;

// The gate gallery sits towards the back of the tile. Its near side stays
// open so the road, passable centre and unit marker all remain visible.
function tower(ink,plane,alongY,corner=false,keep=false) {
  const {line,fill,dot,wash}=ink;
  const at=(u,v,h=0)=>{
    v+=corner?0:-.206;
    return lift(alongY?plane.world(v,u):plane.world(u,v),h);
  };
  const span=corner?.274:.39, depth=corner?.245:.122;
  const deck=keep ? keepDeck : corner ? 20 : 24;
  const beam=(a,b,w)=>{
    line([a,b],'#3e2418',w+1.3);
    line([a,b],'#9b3c20',w);
    line([lift(a,.86),lift(b,.86)],'#f8aa53',.75);
  };
  if(!corner){
    const lane=(x,y)=>at(x,y+.206);
    const square=plane.corner(-.5,-.5);
    fill(square,'#d6ae6bbf','#f6d78c',1);
    for(let i=0;i<9;i++){
      const y=(i-4)*.11;
      line([lane(-.37,y),lane(.37,y)],'#543c2f55',.72);
      line([lane((i%2-.5)*.25,y),lane((i%2-.5)*.25,y+.1)],'#44372455',.7);
    }
    for(const s of [-1,1]){
      line([lane(s*.36,-.45),lane(s*.36,.5)],'#785433',2.3);
      line([lane(s*.36,-.45),lane(s*.36,.5)],'#f5db9e',.9);
    }
    fill([at(-.46,-.19),at(.46,-.19),at(.46,.28),at(-.46,.28)],'#2d20175e');
    for(const side of [-1,1]){
      for(const x of [-span,span]) {
        const bottom=at(x,side*depth);
        const top=lift(bottom,deck);
        line([bottom,top],'#3e2316',5.4);
        line([bottom,top],'#a14223',4.2);
        line([add(bottom,point(-1,0)),add(top,point(-1,0))],'#ea8c46',1.15);
        const band=(h,w,c)=>{
          const p=lift(bottom,h);
          line([add(p,point(-w,0)),add(p,point(w,0))],c,1.63);
        };
        line([lift(bottom,1.5),lift(bottom,4)],'#4d4736',5.6);
        band(0,2.87,border);band(4.8,2.6,'#b99960');band(7,1.88,'#e5aa54');
      }
      beam(at(-span,side*depth,deck),at(span,side*depth,deck),4);
    }
  }
  const posts=[[-span,-depth],[span,-depth],[span,depth],[-span,depth]];
  const pts=h=>posts.map(([x,y])=>at(x,y,h));
  const lower=pts(deck),upper=pts(deck+10);
  fill(lower,pine,border);
  for(const i of [1,2]) {
    const a=lower[i],b=lower[i+1];
    fill([a,b,upper[i+1],upper[i]],'#482a1d',border);
    for(let j=0;j<=6;j++) {
      const p=mix(a,b,j/6);
      line([p,lift(p,10)],'#bd5329',1.8);
      line([lift(p,1),lift(p,9)],'#ffbc69',.45);
    }
    beam(a,b,2.25);
    line([lift(a,3),lift(b,3)],'#ef9f4c',.85);
    line([lift(a,8),lift(b,8)],'#f7c374',1.25);
  }
  // Bellied hip roof. Equally spaced tile courses converge at the ridge.
  const roof=(h,w,d,rise)=>{
    // The recessed rear corners show the two swept hips from due south.
    const E=(x,y)=>at(w*x*(keep ? .8+.2*y : 1),d*y,h+Math.pow(Math.abs(x*y),3)*(keep?2.6:4));
    const R=t=>at(w*t*.54,0,h+rise+Math.pow(Math.abs(t),4)*(keep?1.5:2.8));
    const eave=[E(-1,-1),E(1,-1),E(1,1),E(-1,1)];
    for(const side of [3,0,1,2]){
      const end=side%2===1;
      const front=side===1||side===2;
      const s=side===0||side===3?-1:1;
      const shade=side===1||side===0;
      const lip=t=>end?E(s,t):E(t,s);
      const top=t=>R(end?s:t);
      const roofPoints=[top(-1),top(1)],edge=[];
      for(let j=0;j<=18;j++)edge.push(lip(1-2*j/18));
      const gradient=keep ? wash(lip(0),top(0),'#1b2426',shade?'#41484a':'#758183','#2b363d')
        : wash(lip(0),top(0),pine,shade?'#3e5b52':'#589081',shade?'#274340':'#314942');
      fill([...roofPoints,...edge],gradient,pine);
      for(let j=1;j<18;j++) {
        const t=j/9-1;
        const a=top(t),b=lip(t);
        line([a, lift(mix(a,b,.52),-1), b],j%2?(keep?'#e4d8b995':'#a3c1a591'):'#112d2dad',.7);
      }
      if(front){
        line(edge.map(p=>lift(p,-1.3)), '#472719', 2.6);
        line(edge.map(p=>lift(p,-1.2)), '#f2ab56', .95);
        line(edge,pine,1.7);
        for(let i=0;i<edge.length;i+=2)dot(edge[i],.66,'#c4b88b');
      }
    }
    for(let i=0;i<4;i++){
      const a=R(i===1||i===2?1:-1),b=eave[i];
      const curve=[a,lift(mix(a,b,.65),-1.68),b,lift(b,1.8)];
      line(curve,'#293832',2.3);
      line(curve,gold,.95);
    }
    const crest=Array.from({length:13},(_,i)=>R(i/6-1));
    line(crest,pine,3.4);line(crest,gold,1.23);
    for(const s of [-1,1]){
      const finial=R(s),tip=lift(finial,keep?2:3.4);
      line([finial,tip],border,1.8);dot(tip,1.22,gold);
    }
  };
  if(keep)roof(deck+10,.404,.31,6);
  else {
    if(corner)roof(deck+2,.39,.37,5);
    roof(deck+10,span+.114,depth+.146,corner?10:11);
  }
  for(const side of [-1,1]){
    const l=at(side*span,depth,deck-3);
    line([lift(l,4),l],border,1.3);dot(l,2.84,'#6d2818');dot(l,2.18,'#eb632c');dot(lift(l,.85),1,'#ffcc66');
  }
}

// A single courtyard. Ground coordinates stay inside the objective, while
// the height of the hall projects above it like the other city gates.
export function paintInnerCourt(ctx,board) {
  // 台基插画保留原有的透视深度，避免旋转后屋檐和台阶超出纹理。
  const plane={world(x,y){
    const p=board.world(x,y);
    return point(p.x,p.y*45/TILE_SIZE);
  }};
  const ink=inks(ctx);
  const {line,fill,wash,dot}=ink;
  const at=(x,y,h=0)=>lift(plane.world(x,y),h);
  const slab=(x,y,w,d,h)=>[at(x-w,y-d,h),at(x+w,y-d,h),at(x+w,y+d,h),at(x-w,y+d,h)];
  const stone=(x,y,w,d,h)=>{
    const foot=slab(x,y,w,d,0),top=slab(x,y,w,d,h);
    for(const i of [1,2]){
      const a=foot[i],b=foot[i+1];
      fill([a,b,top[i+1],top[i]],wash(a,top[i],'#423529',i===1?'#766249':'#a69479'),border);
      for(let j=3;j<h;j+=3){
        line([lift(a,j),lift(b,j)],'#42393299',.75);
        const m=mix(a,b,j%2?.32:.7);
        line([lift(m,j),lift(m,j-3)],'#39362999',.65);
      }
    }
    fill(top,'#ceba90',border);
    line([top[3],top[2],top[1]],'#ffe4a3',1.2);
  };
  // Paving and steps lead to the open south gate between the two bastions.
  fill(slab(0,0,.47,.47,0),wash(at(0,-.42),at(0,.42),'#61442e','#e2ba78','#9c7750'),border,1.5);
  for(let j=0;j<4;j++){
    const y=.24+.06*j;
    fill(slab(0,y,.15+j*.014,.03,3-j),j%2?'#b89b71':'#e2c495','#60482f',.86);
  }
  stone(0,-.37,.46,.1,14);
  for(const s of [-1,1]){
    stone(s*.407,0,.06,.39,9);
    parapet(ink,at(s*.407,-.37,9),at(s*.407,.3,9),at(0,0,9));
  }
  // A low single roof keeps the garrison visible above the gallery.
  const hall={world:(u,v)=>plane.world(u*1.16,v*.4-.283)};
  const front=(x,h)=>lift(hall.world(x,.245),h);
  const right=(v,h)=>lift(hall.world(.274,v),h);
  fill([right(-.245,0),front(.274,0),front(.274,keepDeck),right(-.245,keepDeck)],'#4f291d',border);
  fill([front(-.274,0),front(.274,0),front(.274,keepDeck),front(-.274,keepDeck)],
    wash(front(0,0),front(0,keepDeck),'#512515','#a9441e','#3f221b'),border);
  fill([front(-.125,0),front(.125,0),front(.125,10),front(.085,13),front(-.085,13),front(-.125,10)],'#2a201c','#e39342',1.4);
  for(const x of [-.27,-.15,.15,.27]){
    line([front(x,0),front(x,keepDeck)],'#441f12',3.6);
    line([front(x,1),front(x,keepDeck)],'#da5930',2.1);
    line([front(x,2),front(x,5)],'#ffcf76',2.2);
  }
  tower(ink,hall,false,true,true);
  // The low front wall leaves the guard's feet and the gate visible.
  for(const s of [-1,1]){
    const lantern=at(s*.375,-.18,20);
    line([lift(lantern,6),lift(lantern,-6)],'#78290e',1.5);
    dot(lantern,3.3,'#60200f');dot(lantern,2.7,'#ec4721');dot(lift(lantern,.4),1.6,'#ffbd52');
    stone(s*.317,.373,.147,.072,9);
    parapet(ink,at(s*.18,.385,9),at(s*.45,.385,9),at(0,.12,9));
    const x=s*.362,y=.24;
    stone(x,y,.102,.102,13);
    const top=at(x,y,27);
    const eaves=slab(x,y,.134,.135,20).map(p=>lift(p,1.5));
    for(const dx of [-.071,.071]){
      line([at(x+dx,y+.06,13),at(x+dx,y+.06,21)],'#6b2915',2.7);
      line([at(x+dx,y+.06,14),at(x+dx,y+.06,20)],'#e76a2c',1.1);
    }
    dot(at(x,y+.06,16),1.93,'#ffd77c');
    for(const i of [3,0,1,2]){
      const a=eaves[i],b=eaves[(i+1)%4],m=lift(mix(a,b,.5),-2);
      fill([a,m,b,top],i===2?'#697778':'#2c3539','#172325',1);
      line([a,m,b],'#e9ae59',.96);
      line([a,top],'#8faf93',.7);
    }
    dot(top,1.46,gold);
  }
}

// Only the upright parts of a bridge are here. The deck is drawn continuously
// in the map plane, so the strategy view and overview share the same crossing.
function trestle(ink,plane,run,i) {
  const {line,fill,dot}=ink;
  const {dx,dy,n}=run;
  const first=i===0,last=i===n-1;
  const p=(t,side,h=0)=>lift(plane.world(dx*t+dy*side,dy*t+dx*side),h);
  const low=first?-.64:-.5,high=last?.64:.5;
  for(const side of [-.324,.324]){
    if(run.lane===1&&side>0 || run.lane===2&&side<0)continue;
    const r=(t,h)=>p(t,side,h);
    const a=r(low,0),b=r(high,0);
    if(side>0){
      fill([a,b,lift(b,-3.7),lift(a,-3.7)],'#603a21',border);
      line([a,b],'#f4bb74',1.1);
    }
    const parts=[low,0,high];
    for(let j=0;j<2;j++){
      const lo=parts[j],hi=parts[j+1];
      const timber=(a,b)=>{
        line([a,b],'#512f1d',2.25);
        line([a,b],'#e2a154',.74);
      };
      timber(r(lo,.5),r(hi,8));
      timber(r(lo,8),r(hi,.5));
    }
    if(n>1&&side>0&&!first){
      const toe=lift(a,-9);
      line([a,toe],'#372b1c',5.6);line([a,toe],'#9c602c',3.4);
      line([add(toe,point(-5,-.5)),add(toe,point(1,1)),add(toe,point(6,0))],'#f4efd29f',1.5);
    }
    for(const t of parts) {
      if(t===high&&!last)continue;
      const landing=t===low && first || t===high && last;
      const h=landing?15:10;
      const post=r(t,h);
      line([r(t,0),post],'#482416',landing?4.5:3.6);
      line([r(t,0),post],'#bf6b33',landing?3:2.2);
      line([r(t,.5),r(t,3)],'#3c392b',landing?5:4.3);
      line([add(r(t,3),point(-1.7,0)),add(r(t,3),point(1.7,0))],gold,1.2);
      if(landing) {
        // Dark jade caps and warm paper lanterns mark the two landings.
        line([r(t,9),r(t,15)],'#6c271b',5);
        line([r(t,10),r(t,14)],'#e66933',3.3);
        line([r(t,10),r(t,13)],'#ffda74',1.6);
        fill([add(post,point(-4,0)),lift(post,3.8),add(post,point(4,0))],pine,border);
        dot(lift(post,3.8),1.4,gold);
      }else{
        dot(post,2.23,border);dot(post,1.51,'#e6c384');
      }
    }
    line([r(low,8),r(high,8)],'#512512',3.4);
    line([r(low,8),r(high,8)],'#ab4320',2);
    line([r(low,9),r(high,9)],'#ffcf7c',.85);
  }
}

export function fortifications(PIXI,atlas,map,runs){
  const slots=new Map(),tiles=[],poles=[];
  const tile=(x,y,type,key,paint,span=1)=>{
    if(!slots.has(key))slots.set(key,{index:slots.size,paint});
    tiles.push({x,y,type,span,slot:slots.get(key)});
  };
  const seed=(map.cityName||'').codePointAt(0)||17;
  const neighbors=[[0,-1],[1,0],[0,1],[-1,0]];
  for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
    const type=map.tiles[y][x];
    if(type!=='wall'&&type!=='gate')continue;
    const edges=neighbors.map(([dx,dy])=>map.tiles[y+dy]?.[x+dx]);
    if (type==='wall') {
      const mask=edges.reduce((a,e,i)=>a|(Number(e==='wall')<<i),0);
      const variation=(x+y*7+seed)%3;
      tile(x,y,type,'wall'+mask+'-'+variation,(ink,plane)=>wall(ink,plane,mask,seed+variation*129));
    } else {
      const alongY=edges[0]==='wall'||edges[2]==='wall';
      for(const sign of [-1,1]){
        const dx=alongY?0:sign,dy=alongY?sign:0;
        if(map.tiles[y+dy]?.[x+dx]==='wall')poles.push({x:x+dx,y:y+dy});
      }
      if(map.terrainGuide&&edges[3]==='gate')continue;
      const pair=map.terrainGuide&&edges[1]==='gate';
      tile(x,y,type,'gate'+alongY,(ink,plane)=>tower(ink,plane,alongY),pair?2:1);
    }
  }
  for(const run of runs)for(let i=0;i<run.n;i++){
    const {x,y,dx,dy,n}=run;
    tile(x+i*dx,y+i*dy,'bridge','span'+dx+'-'+run.lane+'-'+(i===0)+'-'+(i===n-1),
      (ink,plane)=>trestle(ink,plane,run,i));
  }
  if(!tiles.length)return ()=>{};
  const scale=2.5,w=120,h=144,cols=Math.min(6,Math.ceil(Math.sqrt(slots.size)));
  const canvas=document.createElement('canvas');
  canvas.width=w*scale*cols;canvas.height=h*scale*Math.ceil(slots.size/cols);
  const ctx=canvas.getContext('2d');
  const {source}=atlas.from(canvas);
  source.autoGenerateMipmaps=true;
  for(const slot of slots.values()){
    const x=slot.index%cols*w,y=Math.floor(slot.index/cols)*h;
    slot.x=x;slot.y=y;
    slot.texture=new PIXI.Texture({source,frame:new PIXI.Rectangle(x*scale,y*scale,w*scale,h*scale)});
  }
  return (plane,surface,objects,flags,standards,filter)=>{
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,canvas.width/scale,canvas.height/scale);
    for(const slot of slots.values()){
      ctx.save();
      ctx.translate(slot.x+w/2,slot.y+90);
      slot.paint(inks(ctx),plane);
      ctx.restore();
    }
    source.update();
    if(!filter)for(const tile of poles)standards.push(lift(plane.at(tile),18));
    for(const {x,y,type,span,slot} of tiles){
      if(filter&&!filter(x,y,type))continue;
      const sprite=new PIXI.Sprite(slot.texture),p=plane.at({x:x+(span-1)/2,y});
      sprite.scale.set(span/scale,1/scale);sprite.anchor.set(.5,90/h);
      sprite.position.set(p.x,p.y);
      if(type==='bridge')surface.addChild(sprite);
      else objects.push({sprite,p,x,y,w:62*span,h:type==='gate'?58:27,type});
    }
    if(!filter)for(const {x,y,dx,dy,n,lane} of runs)if(n>1&&lane!==2){
      const end=t=>plane.world(x+t*dx+.176*dy,y+t*dy+.176*dx);
      flags.push(end(-.14),end(n+.14));
    }
  };
}
