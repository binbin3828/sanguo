import { TAU, clip, out, smooth, hash, layer, oval, facet, ribbon, transit } from '../../game/BattleSkillDrawing.js';

const flame = ['#fff4b7','#ff6027','#802329'];
const tide = ['#e8ffff','#22c9c9','#064b71'];
const lightning = ['#fffde4','#8deaff','#433481'];

// A small periodic noise field is shared by all flames. Sample upward along the
// plume, warping the horizontal coordinate first so that the tongues fold over.
const field = new Float32Array(32 * 32);
for (let i = 0; i < field.length; i++) field[i] = hash(i) - .5;
function noise(x, y) {
  const a = Math.floor(x), b = Math.floor(y), u = smooth(x-a), v = smooth(y-b);
  const sample = j => field[(a & 31) + (j & 31)*32]*(1-u) + field[((a+1) & 31) + (j & 31)*32]*u;
  return sample(b)*(1-v) + sample(b+1)*v;
}
const frames = [];
function plume(index) {
  if (frames[index]) return frames[index];
  const tile = document.createElement('canvas');
  const w = tile.width = 80, h = tile.height = 112, c = tile.getContext('2d');
  const pixels = c.createImageData(w,h), rgba = pixels.data;
  const phase = index * .37;
  for (let j=0; j<h; j++) {
    const v = 1-j/h;
    for (let i=0; i<w; i++) {
      const x = 2*i/w-1, k = (j*w+i)*4;
      const warp = noise(x*2+4, v*4-phase) * (.26+v*.8);
      const fold = noise((x+warp)*5, v*3-phase) + .43*noise(x*11,v*7-phase*2);
      const heat = 1 - Math.hypot((x+warp*.59)*1.34, v*1.22) + fold*(.3+v*.55);
      if (heat<=0) continue;
      rgba[k] = 180+clip(heat*4)*75;
      rgba[k+1] = 39+smooth(heat*1.62)*213;
      rgba[k+2] = 20+smooth((heat-.38)*1.8)*184;
      rgba[k+3] = 255*smooth(heat*8)*smooth(v*11)*smooth((1-v)*6)*smooth((1-Math.abs(x))*6);
    }
  }
  c.putImageData(pixels,0,0);
  return frames[index] = tile;
}

function burn(s,p,size,tilt=0) {
  const {after:a,age,ctx:c} = s;
  if (age<0) return;
  const strength = 1-smooth((a-.39)/.61), lift = out((a+.04)*4);
  const height = size*(.4+.65*lift);
  s.glow(p.x,p.y-.47,size*1.3,'#ce330c',strength*.8);
  layer(c,p.x,p.y+.16,tilt,strength,()=>{
    oval(c,0,-.1,.48*size,.11*size,'#8b251eb5');
    const n = s.quality > .7 && size>1.5 ? 3 : 1;
    for (let i=n-1; i>=0; i--) {
      const sign=i===2 ? 1 : i===1 ? -1 : 0;
      layer(c,.156*sign*size,-a*.43-.008*i,sign*.19+.11*Math.sin(9*a+i),1,()=>{
        const h = height*(sign ? .62+.16*Math.sin(i*3+8*a) : 1.09);
        const frame = plume((Math.floor(a*16)+i*5)%16);
        c.drawImage(frame,-h*.39,-h,h*.78,h);
      });
    }
    // Detached, twisting edges carry the sweep after the bright core fades.
    for(let i=0;i<7*s.quality;i++) {
      const side=i%2?1:-1, u=(a*1.4+hash(i))%1;
      const x=side*(.19+.24*hash(i+3))*size, y=-u*height*.88;
      const bend=side*(.05+hash(24+i)*.19);
      layer(c,x,y,0,Math.sin(u*Math.PI)*.91,()=>{
        c.beginPath();
        c.moveTo(0,.12); c.bezierCurveTo(bend,-.08,-bend,-.13,bend,-.44);
        c.bezierCurveTo(-.04,-.22,bend*1.68,-.09,0,.12);
        c.fillStyle=i%3?'#ff9c24':'#ffe372'; c.fill();
      });
    }
  });
  s.glow(p.x,p.y-.46,.78*size,'#fff18b',1-smooth(a*3));
  s.sparks(p.x,p.y-.42,'#ffbf47',26,size*.82);
  for (let i=0; i<18*s.quality; i++) {
    const v = (a+hash(i))%1, x = p.x + (hash(i+51)-.5)*size + Math.sin(6*v+i)*.14;
    const y = p.y - v*size*1.18;
    s.line(x,y,x+.03,y-.075,i%2?'#fffada':'#ff801c',.026,strength*Math.sin(Math.PI*v));
  }
}

function fire(s) {
  transit(s, flame, .62, .29);
  s.land(p=>burn(s,p,1.48,.15));
}
function blaze(s) {
  const {wind:w,after:a,to:p} = s;
  // Twin braids converge and rise as a column.
  for(const side of [-1,1]) {
    ribbon(s,u=>({x:p.x+side*(1-u)*1.1,y:p.y-.24+(1-u)*Math.sin(5*u)*.45}),
      w*w+a*2,.61,.18,flame);
  }
  burn(s,p,2.17);
}
function wildfire(s) {
  const {wind:w,after:a,to:p} = s;
  for (let i=0;i<3;i++) {
    ribbon(s,u=>{
      const angle = i*TAU/3 + u*3.8 + a*2.7;
      const r = (1-u)*1.55 + .12+a*1.45;
      return { x:p.x+Math.cos(angle)*r, y:p.y-.28+Math.sin(angle)*r*.51-(1-u)*.74 };
    }, w+a*.92,.86,.21,['#ffdb6e','#bc1e16']);
  }
  burn(s,p,1.86,-.33);
}

// Curled profiles, jade shallows, white combs and broken lines of spray.
function crest(s,x,y,size,sign,alpha,phase) {
  layer(s.ctx,x,y,0,alpha,c=>{
    c.scale(sign*size,size);
    const g=c.createLinearGradient(0,-1,0,.17);
    g.addColorStop(0,'#ddfffb'); g.addColorStop(.19,'#47dace');
    g.addColorStop(.58,'#007b98'); g.addColorStop(1,'#05386722');
    c.beginPath();
    c.moveTo(-1,.11); c.bezierCurveTo(-.22,-.27,-.49,-1.28,.26,-1.06);
    c.bezierCurveTo(.61,-.96,.65,-.61,.38,-.56);
    c.bezierCurveTo(.5,-.82,-.01,-.76,.1,-.42);
    c.quadraticCurveTo(.19,-.11,.9,.07); c.closePath();
    c.fillStyle=g; c.fill();
    for(let i=0;i<8*s.quality;i++) {
      const k=i*.051+.016*Math.sin(phase*11+i);
      c.beginPath();
      c.moveTo(-.97+2.21*k,.085-.09*hash(i));
      c.bezierCurveTo(-.24+k,-.21,-.52+k,-1.29+k,.29,-1.05+.81*k);
      c.lineWidth=i?.006+hash(i)*.012:.022;
      c.strokeStyle=i%3?'#b4ffffa0':'#fffced'; c.stroke();
    }
    for(let i=0;i<29*s.quality;i++) {
      const u=hash(i+37), r=hash(i+4)*.029+.009;
      const angle = -2.15+u*3.26;
      const curl=.016*Math.sin(13*phase+i);
      const bx=.235+(.31+curl)*Math.cos(angle), by=-.798+(.255+curl)*Math.sin(angle);
      oval(c,bx,by,r*1.8,r,'#fffef4',0,angle+1.4);
      const t = (phase+hash(i))%1;
      oval(c,bx+.65*t*u,by+.46*t*t-.38*Math.sin(t*3)*hash(15+i),r*.81,r*.43,'#efffff',0,t*1.2);
      if(i%4===0){
        c.beginPath();
        c.moveTo(bx,by);
        c.quadraticCurveTo(bx+.18,by-.11, bx+.22+curl,by+.06);
        c.lineWidth=.013; c.strokeStyle='#fffef4'; c.stroke();
      }
    }
  });
}
function splash(s,p,size) {
  if (s.age < 0) return;
  const k=out(s.after), r=size*(.33+.67*k);
  layer(s.ctx,p.x,p.y,0,1-s.after,c=>{
    oval(c,0,0,r,r*.38,'#10a6b768');
    oval(c,0,0,r,r*.38,'#edffff',.028);
    oval(c,0,0,r*.89,r*.31,'#a8f5fb',.017);
    for(let i=0;i<15*s.quality;i++){
      const theta=hash(i)*TAU;
      const x=Math.cos(theta)*r*.9, y=Math.sin(theta)*r*.37;
      const v=(.17+.47*hash(i+17))*(.42+Math.sin(s.after*4))*size;
      if(v>0) {
        const dx=x*.64, h=y-v;
        c.beginPath();c.moveTo(x-.06,y);
        c.quadraticCurveTo(x-.08,h+.14,x+dx,h);
        c.quadraticCurveTo(x+.04,h+.21,x+.13,y+.03);
        c.fillStyle='#87fbffad';c.fill();
        c.strokeStyle='#eefffc';c.lineWidth=.018;c.stroke();
        oval(c,x+dx*1.21,h-.038,.065,.026,'#edfff7',0,Math.sign(x)*-.46);
      }
    }
  });
  s.sparks(p.x,p.y-.36,tide[0],24,size*1.13);
}
function flood(s) {
  const {to:p,wind:w,after:a}=s;
  for(const d of [-1,1]) crest(s,p.x-d*(.89*(1-w)+.22-a*.4),p.y,.94,d,smooth(w*2-.74)*(1-a),s.t);
  splash(s,p,1);
}
function torrent(s) {
  const {wind:w,to:p,after:a}=s;
  for(let i=-1;i<=1;i++) ribbon(s,u=>({x:p.x*u+i*.2,y:p.y*u+.13*Math.sin(9*u+i)}),w*w+a*2,.68,.29,tide);
  crest(s,p.x*w,p.y*w,1.24,p.x>0?1:-1,w*(1-a),s.t);
  splash(s,p,1.32);
}
function tsunami(s) {
  const {wind:w,to:p,after:a}=s, d=Math.sign(p.x)||1;
  const u=smooth((w-.16)/.84);
  for(let i=1;i>=-1;i--) crest(s,p.x+d*((u-1)*1.77+a*.86+i*.75),p.y-i*.17,
    (i?1.05:1.82)*(.4+.6*u),d,u*(1-smooth(a*1.43)),s.t+i*.2+1);
  splash(s,p,1.64);
}
function vessel(s,burning) {
  const {wind:w,after:a,to:p}=s, d=Math.sign(p.x)||1, u=w*w;
  const x=p.x*u+d*(a*.16-.17), y=p.y*u;
  layer(s.ctx,x,y,0,smooth(w*3)*(1-smooth(a*3)),c=>{
    c.scale(d,1);
    for(const side of [-1,1]) s.line(-.9,side*.22,.1,0,'#e5ffff',.052,.9);
    facet(c,[-.74,-.4,.38,-.33,.67,-.5,.38,-.06,-.55,.005],'#683321','#fbd586',.032);
    s.line(-.57,-.23,.39,-.2,'#bd8546',.066);
    s.line(-.19,-.39,-.19,-1.27,'#573827',.05);
    facet(c,[-.4,-1.19,.07,-1.12,.22,-.55,-.33,-.58],burning?'#c53321':'#167c88','#ffecae');
    for(let i=0;i<3;i++)s.line(-.34,-.67-i*.17,.17-i*.035,-.64-i*.17,'#fbde9a',.022);
    if(burning) c.drawImage(plume(Math.floor(w*14)),-.86,-1.39,1.04,1.25);
    else facet(c,[.31,-.32,.87,-.44,.45,-.16],'#fff0be','#645438');
  });
  splash(s,p,burning?.98:1.21);
  if(burning) burn(s,p,1.97,d*.29);
}

function bolt(s,x,y,dx,dy,seed,alpha,weight) {
  const c=s.ctx;
  layer(c,x,y,0,alpha,()=>{
    c.beginPath(); c.moveTo(0,0);
    for(let i=1;i<13;i++){
      const bend=(hash(seed+i)-.5)*Math.sin(Math.PI*i/13)*.48;
      c.lineTo(dx*i/13+bend,dy*i/13);
    }
    c.lineTo(dx,dy);
    for(const [color,w] of [['#5032ac88',.22],['#76eaff',.105],['#fffdfa',.046]]) {
      c.strokeStyle=color; c.lineWidth=w*weight; c.stroke();
    }
  });
}
function thunder(s) {
  const {wind:w,after:a,age}=s;
  s.land((p,i)=>{
    const k=hash(i+21)-.5, flash=1-smooth(a*1.36);
    s.glow(p.x,p.y-1,2.63,'#20133f',w*flash*.71);
    for(let j=0;j<5;j++) s.glow(p.x+k+(j-2)*.42,p.y-2.48+hash(j)*.26,.98,'#292358',w*flash*.69);
    if(age<0) {
      const z=smooth((w-.5)*2);
      bolt(s,p.x+k,p.y-2.48,-k*z,1.92*z,Math.floor(w*8),z,.55);
      return;
    }
    const seed = Math.floor(Math.max(0,age-45)/65)+i*43;
    for(let j=-1;j<=1;j++) bolt(s,p.x+k+j*.75,p.y-3.7,-k-j*.75,3.23,seed+j*19,
      (j?.76:1)*flash,j?.33:1.23);
    s.glow(p.x,p.y-.5,1.25,'#beedff',flash);
    s.glow(p.x,p.y-.5,.63,'#fffef3',flash);
    s.sparks(p.x,p.y-.59,'#b2eaff',25,1.57,i);
    layer(s.ctx,p.x,p.y,0,flash,c=>{
      const r=.4+out(a)*.97;
      oval(c,0,0,r,r*.38,'#aeefff',.04);
      for(let j=0;j<5;j++)bolt(s,0,0,r*Math.cos(j*1.25),r*.54*Math.sin(j*1.25),seed+j,.94,.29);
    });
  });
}

export const elements = {
  fire: {windup:360,tail:536,scene:fire,sound:'flare',palette:flame,power:.62},
  blaze: {windup:476,tail:708,scene:blaze,sound:'flare',palette:flame,power:1.08},
  wildfire: {windup:490,tail:740,scene:wildfire,sound:'flare',palette:flame,power:.88},
  flood: {windup:390,tail:520,scene:flood,sound:'water',palette:tide,power:.64},
  torrent: {windup:425,tail:602,scene:torrent,sound:'water',palette:tide,power:.86},
  tsunami: {windup:580,tail:775,scene:tsunami,sound:'water',palette:tide,power:1.25},
  ram: {windup:403,tail:525,scene:s=>vessel(s,false),sound:'water',palette:tide,power:1.13},
  fireShip: {windup:488,tail:695,scene:s=>vessel(s,true),sound:'flare',palette:flame,power:1.22},
  thunder: {windup:566,tail:794,scene:thunder,sound:'storm',palette:lightning,power:1.35}
};
