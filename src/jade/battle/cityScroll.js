import { TILE_SIZE } from './projection.js';
import { cloudTexture } from './atmosphere.js';
import { paintedBase } from './paintedBase.js';

// Keep each course on continuous open water. A ship can never glide through
// a bridge, ford, island or another bend of a narrow river.
export function waterways(map) {
  const runs=[];
  for(const [dx,dy] of [[1,0],[0,1]]){
    const wet=(x,y)=>map.tiles[y]?.[x]==='river';
    for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
      if(!wet(x,y)||wet(x-dx,y-dy))continue;
      let n=0,open=0;
      while(wet(x+dx*n,y+dy*n)){
        const a=x+dx*n,b=y+dy*n;
        if(wet(a+dy,b+dx)&&wet(a-dy,b-dx))open++;
        n++;
      }
      if(n>=5)runs.push({x,y,dx,dy,n,score:n+open*2});
    }
  }
  const chosen=[];
  for(const r of runs.sort((a,b)=>b.score-a.score)){
    const cx=r.x+r.dx*r.n/2,cy=r.y+r.dy*r.n/2;
    if(chosen.every(k=>Math.hypot(k.cx-cx,k.cy-cy)>5))chosen.push({...r,cx,cy});
    if(chosen.length===3)break;
  }
  return chosen;
}

const palette={
  sand:[0xffe3ae,0xd89852], frost:[0xe5f6ff,0xffffff], maple:[0xffb245,0xc53815],
  grain:[0xffef8b,0xf4ba4d], surf:[0xf3ffff,0x92ffe9], mist:[0xe2fff6,0xffecc9],
  lantern:[0xffb537,0xffec87], petal:[0xfc95ad,0xffe3da], reed:[0xfff3cf,0xfffbeb],
  leaf:[0xbccf43,0xfaca57], ember:[0xff8323,0xffce47], bamboo:[0x4f8e40,0xbed957]
};
const wrap=v=>v-Math.floor(v);
const bell=v=>Math.sin(Math.PI*v);
const seed=i=>wrap(Math.sin(34.531*i+13.25)*23414.135);

export function cityScroll(PIXI,atlas,layers,map) {
  const scene=atlas.scene;
  const {id,motif,wind,first,second,sails}=scene;
  const base=paintedBase(PIXI,atlas,layers,map);
  const {root}=base;
  // Coordinates in this container are measured in painted world pixels.
  const w=map.width*TILE_SIZE, h=map.height*TILE_SIZE;
  const world=root.addChild(new PIXI.Container());
  const wakes=world.addChild(new PIXI.Graphics());
  const fleet=[];
  if(sails && atlas.junk){
    const texture=atlas.from(atlas.junk);
    texture.source.autoGenerateMipmaps=true;
    for(const course of waterways(map).slice(0,sails)){
      const ship=world.addChild(new PIXI.Sprite(texture));
      ship.anchor.set(.5,.82);
      const width=course.n>10?57:41;
      ship.scale.set(width/texture.width);
      fleet.push({course,ship,width});
    }
  }
  const peaks=[],woods=[],homes=[],camps=[],banks=[],gates=[];
  map.tiles.forEach((row,y)=>row.forEach((k,x)=>{
    const p={x:(x+.5)*TILE_SIZE,y:(y+.5)*TILE_SIZE};
    if(k==='forest')woods.push(p);
    if(k==='mountain')peaks.push(p);
    if(k==='village')homes.push(p);
    if(k==='camp')camps.push(p);
    if(k==='gate')gates.push(p);
    if(k==='river' && map.tiles[y+1]?.[x]!=='river')banks.push(p);
  }));
  const landmarks=[first,second].map(([u,v])=>({x:u*w/100,y:v*h/100}));
  const mist=cloudTexture(atlas,id+1);
  const plumes=[...homes,...camps].slice(0,8);
  const wisps=[...landmarks,...peaks.filter((_,i)=>i%65===0).slice(0,3),...plumes].map((p,i,a)=>{
    const sprite=world.addChild(new PIXI.Sprite(mist));
    sprite.anchor.set(.5);
    const smoke=i>=a.length-plumes.length;
    const size=smoke?42:205+seed(id+i)*155;
    sprite.tint=motif==='sand'?0xffd19b:0xfffbeb;
    return {sprite,p,smoke,size,i};
  });
  const brush=world.addChild(new PIXI.Graphics());
  const rising=motif==='lantern'||motif==='ember';
  const foliage=['maple','petal','bamboo','leaf'].includes(motif);
  const near=rising?[...camps,...gates]:foliage?woods:motif==='surf'||motif==='reed'?banks:[];
  const motes=Array.from({length:96},(_,i)=>{
    const s=id*101+i;
    const p=near.length && i%3 ? near[Math.floor(seed(s)*near.length)] :
      i%5===0 ? landmarks[i%2] : {x:seed(s+128)*w,y:seed(s+512)*h};
    return {x:p.x+seed(s+1)*115-58,y:p.y+seed(s+2)*80-40,
      phase:seed(s+3),rate:.13+seed(s+4)*.18,c:palette[motif][i%2]};
  });
  function animate(time,gust,camera,rain){
    const t=time*.001,z=camera.zoom,offset=camera.offset;
    const left=-offset.x/z-90, top=-offset.y/z-90;
    const right=left+camera.width/z+180,bottom=top+camera.height/z+180;
    const visible=(x,y)=>x>=left && x<=right && y>=top && y<=bottom;
    for(const {sprite,p,smoke,size,i} of wisps){
      const age=wrap(t*.17+i*.38);
      sprite.x=p.x+(smoke?age*25:68*Math.sin(t*.14+i))*wind*gust;
      sprite.y=p.y-(smoke?10+age*69:9*Math.sin(t*.3+i));
      sprite.width=smoke?size*(.6+age):size;
      sprite.height=smoke?size*(.75+age):size*.35;
      sprite.alpha=smoke?bell(age)*.56:(motif==='mist' ? .52 : .27)+.09*Math.sin(t*.72+i);
      sprite.visible=visible(sprite.x,sprite.y)||!smoke;
    }
    wakes.clear();
    for(const [i,{course:r,ship,width}] of fleet.entries()){
      const f=wrap(t/(29+i*8+r.n)+.33+i*.27);
      const a=1+(r.n-3)*f;
      const x=(r.x+.5+a*r.dx)*TILE_SIZE, y=(r.y+.5+a*r.dy)*TILE_SIZE;
      ship.visible=visible(x,y);
      if(!ship.visible)continue;
      const opacity=Math.min(1,12*f,(1-f)*12);
      ship.position.set(x,y+Math.sin(t*1.7+i)*1.35);
      ship.rotation=.022*Math.sin(t*2.6+i);
      ship.alpha=opacity;
      wakes.ellipse(x,y+2,width*.34,5).fill({color:0x163f38,alpha:.35*opacity});
      for(let j=0;j<5;j++){
        const age=wrap(t*.65+j*.2),dx=age*39+9,dy=3+age*10;
        for(const sign of [-1,1]){
          const u=x-dx*r.dx+sign*dy*r.dy,v=y-dx*r.dy+sign*dy*r.dx;
          wakes.moveTo(u,v).lineTo(u+r.dx*6-sign*r.dy*2,v+r.dy*6-sign*r.dx*2);
        }
        wakes.stroke({color:0xe8fff5,alpha:opacity*(1-age)*.77,width:1.65});
      }
    }
    brush.clear();
    if(z<.35||rain)return;
    for(const {x,y,phase,rate,c} of motes){
      if(!visible(x,y))continue;
      const f=wrap(t*rate+phase),k=bell(f);
      const u=x+(f-.5)*wind*gust*(motif==='sand'?165:74),v=y+Math.sin(t*2+phase*29)*6+
        (rising?-76*f:foliage||motif==='frost'?(f-.5)*83:0);
      if(motif==='sand'||motif==='grain'||motif==='bamboo'){
        brush.moveTo(u,v).lineTo(u+wind*(motif==='sand'?46:9)*k,v+2).stroke({color:c,width:1.7,alpha:k*.62});
      }else if(foliage){
        const slant=4*Math.sin(phase*73+t*3);
        brush.poly([u-4,v-slant,u+1,v-2,u+4,v+slant,u-1,v+2]).fill({color:c,alpha:k*.88});
      }else if(motif==='surf'){
        brush.ellipse(u,v,8*k,1.7).fill({color:c,alpha:k*.54});
      }else brush.circle(u,v,(rising?3:2.2)*k).fill({color:c,alpha:k*.8});
    }
  }
  return Object.assign(base,{animate,align(plane,standards){
    base.markCrossings(plane);
    root.scale.set(w/atlas.panorama.width,h/atlas.panorama.height);
    world.scale.set(1/root.scale.x,1/root.scale.y);
    for(const p of [...camps,...gates])standards.push({x:p.x-15,y:p.y-10});
    const city=plane.at(map.objective);
    if(!gates.length)standards.push({x:city.x-53,y:city.y-26},{x:city.x+53,y:city.y-26});
  }});
}
