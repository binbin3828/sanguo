import { isSiege } from '../../game/SiegeScene.js';
import { battleTerrainStyle, battleSeason, terrainClimates } from '../../game/BattleTerrainStyles.js';

// The decorative planes are excluded from hit testing and do not add cells.
// A deterministic seed keeps a city's visual motifs stable across rerenders.
const TAU = Math.PI * 2;
const pick = i => {const r=Math.sin(78.113*i + 23.672)*239.81; return r-Math.floor(r);};
const wrap = v => v-Math.floor(v);
const envelope = v => Math.min(1,v*6,6-6*v);

function diffuse(atlas, size=160) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'),r=size/2;
  const light=ctx.createRadialGradient(r,r,0,r,r,r);
  light.addColorStop(0,'white');
  light.addColorStop(.42,'#ffffff93');
  light.addColorStop(1,'#ffffff00');
  ctx.fillStyle=light;ctx.fillRect(0,0,size,size);
  return atlas.from(canvas);
}

export function cloudTexture(atlas,seed) {
  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=192;
  const ctx=canvas.getContext('2d');
  for(let i=0;i<55;i++){
    const x=pick(i+seed), rise=1-Math.abs(x-.5)*2;
    const y=112+pick(i+2)*38-75*rise*pick(i+9);
    const size=24+rise*78;
    const px=96+445*x;
    const wisp=ctx.createRadialGradient(px,y,0,px,y,size);
    wisp.addColorStop(0,'#ffffffc0');
    wisp.addColorStop(.57,'#ffffff45');
    wisp.addColorStop(1,'#ffffff00');
    ctx.save();
    ctx.translate(0,.45*y);ctx.scale(1,.55);
    ctx.fillStyle=wisp;
    ctx.fillRect(px-size,y-size,2*size,2*size);
    ctx.restore();
  }
  return atlas.from(canvas);
}

// A few translucent, uneven beams make the windward edge catch the light.
function lightTexture(atlas) {
  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=480;
  const ctx=canvas.getContext('2d');
  const gold=ctx.createLinearGradient(0,0,355,480);
  gold.addColorStop(0,'#ffefa5f6');gold.addColorStop(.45,'#ffef9b9a');gold.addColorStop(1,'#fff7de00');
  ctx.fillStyle=gold;
  for(let i=0;i<24;i++){
    const x=pick(1.713*i+3)*350, w=1.6+pick(i+11)**3*61;
    ctx.globalAlpha=.1+pick(i+23)*.32;
    ctx.beginPath();
    ctx.moveTo(x,0);ctx.lineTo(x+w,0);
    ctx.lineTo(x+266+w*2.25,480);ctx.lineTo(x+258,480);
    ctx.fill();
  }
  return atlas.from(canvas);
}

export function atmosphere(PIXI, atlas, root, base, map, month) {
  const profile=battleTerrainStyle(map.cityName,map.template)||battleTerrainStyle('',0);
  const seed=[...map.cityName||''].reduce((s,c)=>s*1.07+c.codePointAt(0),3);
  const season=battleSeason(month);
  const climate=terrainClimates[profile.climate];
  const under=new PIXI.Container();
  const atmosphere=new PIXI.Container();
  root.addChildAt(under,0);
  base.addChild(atmosphere);
  const particles=root.addChild(new PIXI.Container());
  if(isSiege(map)){
    under.visible=false;
    atmosphere.alpha=.35;
  }
  const halo=diffuse(atlas), cloud=cloudTexture(atlas,seed);
  const node=(layer,texture,color,opacity)=>{
    const s=layer.addChild(new PIXI.Sprite(texture));
    s.anchor.set(.5);s.tint=color;s.alpha=opacity;
    return s;
  };
  const north=['dry','continental'].includes(profile.climate);
  const snow=season==='winter'&&climate.frost>.31;
  const parallax=[];
  // The distant range only shows beyond the playable border.
  for(let i=0;i<12;i++){
    const v=pick(seed*i);
    const mountain=node(under,atlas.terrain[4+(i%3)],north?0xa69074:0x739b94,.22+v*.18);
    mountain.anchor.set(.5,.81);
    parallax.push({mountain,v,u:i%6/5,y:i<6?.45:1});
  }
  const haze=Array.from({length:5},(_,i)=>node(under,cloud,0xffefc5,.72));
  // These remain in board coordinates. A drifting, soft shadow crosses the
  // ground, never changing the colour of units, selection marks or labels.
  const shade=Array.from({length:9},()=>node(atmosphere,halo,0x173e4f,.1));
  const firelight=Array.from({length:12},()=>node(atmosphere,halo,0xffda80,.1));
  const beams=node(particles,lightTexture(atlas),0xffffff,.34);
  beams.anchor.set(0);
  beams.blendMode='screen';
  const morning=node(particles,halo,0xffe28c,.3);
  morning.blendMode='screen';
  const mist=Array.from({length:5},()=>node(particles,cloud,0xfffbf0,.22));
  const drifts=Array.from({length:54},()=>node(particles,halo,0xffd283,.35));
  const spots=particles.addChild(new PIXI.Graphics());
  const birds=particles.addChild(new PIXI.Graphics());
  const windSpeed=profile.climate==='dry'?1.24:climate.wind;
  function capitals(time,cam,brightness) {
    const {width:w,height:h,center,zoom:z}=cam;
    const offset=cam.offset;
    const span=Math.min(980,Math.max(420,w));
    parallax.forEach(({mountain,v,u,y},i)=>{
      mountain.width=span*(.42+v*.56);
      mountain.height=h*(.38+v*.38);
      mountain.position.set(u*w+(center.x-16)*-5, y*h+(center.y-16)*-2);
    });
    haze.forEach((s,i)=>{
      s.width=span*(1.12+i*.066);s.height=h*(.16+.46*pick(i));
      s.position.set(w*(i%2?.18:.81)+60*Math.cos(i+time*.04),h*(.2*i+.15));
    });
    const anchor=cam.plane.at(cam.middle);
    for (let i=0;i<shade.length;i++){
      const s=shade[i];
      const size=410+pick(i+41)*820;
      s.width=size;s.height=size*.55;
      s.position.set(anchor.x+(wrap(i*.271+seed+time*.002*windSpeed)-.5)*3050,anchor.y+(pick(i+16)-.5)*2010);
      s.rotation=cam.plane.degrees*.006-.59;
      s.alpha=(.12+.12*pick(i+seed))*brightness;
    }
    for (let i=0;i<firelight.length;i++){
      const s=firelight[i];
      const size=510+pick(i+41)*670;
      s.width=size;s.height=size*.78;
      s.position.set(anchor.x+(pick(i+62)-.5)*2250+105*Math.cos(i+time*.04),anchor.y+(pick(i+74)-.5)*1600);
      s.alpha=(.1+.1*Math.sin(time*.19+i))*(1-brightness*.48);
    }
    // Short haze bands soften the board edge, leaving centre taps clear.
    mist.forEach((s,i)=>{
      const v=pick(seed+i);
      s.width=span*(.79+.3*v);s.height=Math.min(h*(.31+v*.12),205);
      const speed=(time*(.018+v*.012))*windSpeed;
      const progress=wrap(speed+v);
      s.position.set((progress*1.8-.43)*w+offset.x*.012,i<2?h*(.03+v*.07):h*(.86+v*.15));
      s.alpha=envelope(progress)*(.09+.2*brightness)*(z<.5?.35:1);
    });
  }

  function flock(time,w,h) {
    const t=wrap(time*.019+.11+pick(seed));
    birds.clear();
    if (t>.41) return;
    for(let i=0;i<5;i++){
      const a=Math.floor((i+1)/2), k=i%2===0?-1:1;
      const x=(t*3.75-.19)*w-a*13, y=h*(.19+.061*Math.sin(t*6.3))+k*a*6;
      const wing=3.8*Math.sin(time*6.4+i);
      birds.moveTo(x-5,y+wing).quadraticCurveTo(x-1,y-2,x,y).quadraticCurveTo(x+1,y-2,x+5,y+wing);
    }
    birds.stroke({color:0x24392e,alpha:.62,width:1.15});
  }
  function animate(ms,cam,weather,still) {
    const t=ms*.001,{width:w,height:h}=cam;
    const clear=weather==='晴', wind=weather==='风', rain=weather==='雨', hail=weather==='冰雹';
    const brightness=clear?.38:wind?.62:.97;
    const strength=clear?1:wind?.68:weather==='阴'?.4:.12;
    capitals(t,cam,brightness);
    beams.alpha=(.39+.1*Math.sin(t*.25))*strength;
    beams.width=Math.max(490,w*.8);beams.height=h*1.24;
    beams.position.set(-.29*beams.width+Math.sin(t*.063)*w*.12,-.05*h);
    morning.width=w*1.35;morning.height=h*1.3;
    morning.alpha=(.22+.04*Math.cos(t*.4))*strength;
    if(isSiege(map)){
      beams.alpha*=.17;
      morning.alpha*=.2;
      for(const s of mist)s.alpha*=.08;
      birds.visible=false;
    }
    morning.position.set(w*.09,h*.07);
    spots.clear();
    const fall=rain||hail;
    if(!fall&&!still)flock(t,w,h);else birds.clear();
    const amount=still?0:Math.min(54,Math.ceil((w*h)/18800)+16);
    const speed=wind?1.4:.49;
    for (let i=0;i<drifts.length;i++){
      const glow=drifts[i];
      glow.visible=i<amount&&!fall&&i%3!==0;
      if (i>=amount||fall) continue;
      const v=pick(i+seed), depth=pick(i+14);
      const phase=wrap(t*(.067+depth*.11)*speed+v);
      const life=envelope(phase);
      const inc=(wind?w*.72:w*.25)*phase;
      const x=(w+40)*wrap(pick(i)+(inc+Math.sin(i+t)*9)/(w+40)) - 20;
      const y=(h+20)*wrap(pick(i+61)+phase*(snow?.35:.21)) - 10 +12*Math.cos(t*1.6+i);
      const petal=season==='spring'&&i%3===0&&profile.climate!=='dry';
      const leaf=(wind||season==='autumn'||petal)&&i%3===0&&!snow;
      const tone=snow?0xebf5ff:petal?0xffb2a8:leaf&&season==='autumn'?0xb84c1d:leaf?0x61702b:i%4?0xffef9a:0xfff8de;
      if (glow.visible) {
        glow.position.set(x,y);glow.tint=tone;
        glow.alpha=life*(.19+.31*v);
        glow.width=glow.height=5+9*depth;
      }
      if(leaf) {
        const shift=(1+depth*2)*Math.cos(i+t*5), wide=(1.9+depth*2.5)*Math.sin(t*3+seed+i);
        spots.moveTo(x-wide,y+shift).quadraticCurveTo(x-1,y-3,x+wide,y-shift)
          .quadraticCurveTo(x+1,y+4,x-wide,y+shift).fill({color:tone,alpha:life*.83});
        if(petal)spots.circle(x+wide*.3,y-.6,1.1).fill({color:0xfff5e4,alpha:.92*life});
      } else spots.circle(x,y,.54+depth*1.3).fill({color:tone,alpha:life*(.5+.46*v)});
    }
    if(fall&&!still){
      // Two speed bands: fine distant rain and foreground streaks.
      const count=Math.min(245,Math.ceil(w*h/(hail?4700:3020)));
      for(let i=0;i<count;i++){
        const v=pick(seed+i), speed=.49+v*.56;
        const u=wrap(t*speed+pick(i+2)), y=u*(h+40)-20;
        const x=wrap(pick(i)-u*(hail?.052:.124)*h/w)*w;
        if(hail) spots.circle(x,y,.75+v*1.16).fill({color:0xeaf6ff,alpha:envelope(u)*.75});
        else spots.moveTo(x,y).lineTo(x-1.25-v*1.7,y+8+10*v);
      }
      if (!hail) spots.stroke({color:0xe9ffff,width:1.02,alpha:.43});
    }
  }
  return {animate};
}
