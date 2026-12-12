// The replay clock drives all marks, including interrupted or accelerated turns.
// Coordinates are in projected cells. No particle objects or timers survive a cue.
const tau = Math.PI * 2;
const clip = t => Math.min(1, Math.max(0,t));
const out = t => 1 - (1 - clip(t)) ** 3;
const palettes = {
  sword:   ['#fffce5','#ffc258','#973716'],
  lance:   ['#fff7c1','#ffb247','#892e1b'],
  halberd: ['#fff6bb','#ff7650','#87242f'],
  bow:     ['#fffcdd','#e8bd68','#613912'],
  mystic:  ['#fff5fd','#c39cfc','#502877'],
  harpoon: ['#e0fff7','#6ee8ef','#145b80']
};

function glow(c,x,y,size,colour,alpha) {
  if(alpha<=.005)return;
  const g=c.createRadialGradient(x,y,0,x,y,size);
  g.addColorStop(0,colour);
  g.addColorStop(.42,colour+'89');
  g.addColorStop(1,colour+'00');
  c.fillStyle=g;c.globalAlpha=alpha;
  c.fillRect(x-size,y-size,2*size,2*size);
}

// A single curved, tapered brush stroke, with a fine bright line at its edge.
function swept(c,length,width,bend,ink,alpha){
  c.globalAlpha=alpha;
  c.fillStyle=ink;
  c.beginPath();c.moveTo(0,0);
  c.quadraticCurveTo(length*.63,bend-width,length,0);
  c.quadraticCurveTo(length*.48,bend+width,0,0);
  c.fill();
}

function comet(c,x,y,angle,length,width,bend,colours,alpha){
  c.save();c.translate(x,y);c.rotate(angle);
  swept(c,length,width*1.4,bend,colours[2],alpha*.79);
  swept(c,length,width,bend,colours[1],alpha);
  swept(c,length,width*.42,bend,colours[0],alpha);
  c.restore();
}

function eddy(c,radius,turn,colour,width,opacity,segments=3) {
  c.save();c.scale(1,.42);c.globalAlpha=opacity;
  c.strokeStyle=colour;c.lineWidth=width;
  c.beginPath();
  for(let i=0;i<segments;i++){
    const a=turn+i*tau/segments;
    c.moveTo(radius*Math.cos(a),radius*Math.sin(a));
    c.arc(0,0,radius,a,a+tau*.81/segments);
  }
  c.stroke();c.restore();
}

// Movement of the projected source is supplied by the existing pose timeline.
function windup(c,palette,style,t){
  const rise=Math.sin(Math.PI*t);
  const radius=.66-.36*t;
  const arcane=['seal','aid','storm','mystic'].includes(style);
  eddy(c,radius,-t*1.3,palette[2],.087,rise*.65,arcane?8:3);
  eddy(c,radius,-t*1.3,palette[0],.036,rise*.98,arcane?8:3);
  glow(c,0,-.46,.68,palette[1],rise*.32);
  const count=arcane?12:6;
  for(let i=0;i<count;i++){
    const a=i*tau/count + t*2.7;
    const h=(.7+.25*Math.sin(i*8.41)) * t;
    c.save();c.translate(Math.cos(a)*radius,Math.sin(a)*radius*.41-h);
    c.rotate(a*.43);
    swept(c,.075,.037,0,palette[i%2],rise);
    c.restore();
  }
}

// Bow, wake and talisman use separate arcs. The atlas draws the foreground prop.
function trace(c,attack,dx,dy,age,time,palette){
  const {shape,release,contact}=attack;
  if(time<release||age>210)return;
  const flight=clip((time-release)/(contact-release));
  const fade=1-clip(age/210);
  if(shape==='bow'||shape==='mystic'||shape==='harpoon'){
    // The airborne prop is already painted by the combat atlas. Its moving
    // reflection stays on the ground and stretches out as it approaches.
    const a=Math.atan2(dy,dx);
    const length=Math.min(1.18,flight*Math.hypot(dx,dy));
    c.save();c.translate(dx*flight,dy*flight);
    c.rotate(a+Math.PI);
    swept(c,length,shape==='bow'?.048:.088,.04,palette[2],fade*.53);
    if(shape!=='bow')swept(c,length,.047,.05,palette[0],fade*.86);
    c.restore();
  }else if(shape==='lance'){
    const a=Math.atan2(dy,dx), len=Math.hypot(dx,dy);
    for(const side of [-1,0,1]){
      comet(c,dx*flight,dy*flight-.4+side*.12,a+Math.PI,
        Math.min(1.68,len*flight+.3),side?.044:.122,side*.08,palette,fade*(side?.7:1));
    }
  }else{
    const a=Math.atan2(dy,dx)+(shape==='halberd'?1.02:-.84);
    const len=(shape==='halberd'?2.1:1.66)*out(flight);
    comet(c,dx-Math.cos(a)*len*.54,dy-.43-Math.sin(a)*len*.54,a,len,.146*fade,.43,palette,fade);
  }
}

// Tiny roof-tile chips, drops, cinders and swirls. Deterministic per cue, so
// staggered frames and replays preserve the same paths without sampling RNG.
function scatter(c,u,style,palette,count,seed){
  const float=style==='aid'||style==='seal'||style==='flare'||style==='mystic';
  const water=style==='water'||style==='harpoon';
  const rough=style==='earth'||style==='hoof'||style==='lance';
  const speed=out(u);
  for(let i=0;i<count;i++){
    const angle=2.39996*i+seed;
    const radius=(.34+i%5*.18)*speed;
    const x=radius*Math.cos(angle);
    let y=-.32+radius*Math.sin(angle)*.5;
    if(float)y-=(.34+i%4*.25)*u;
    else if(water||rough)y+=u*(1.28*u-(1.52+i%4*.24));
    else y+=u*(.63*u-.16);
    const life=1-u*u;
    const len=(water?.19:rough?.13:float?.115:.285)*(1-.8*u);
    c.save();c.translate(x,y);c.rotate(float?angle+u*4:water?-1.1+u*2:angle);
    swept(c,len,rough?.067:float?.048:.033,float?.06:0,palette[2],life*.91);
    swept(c,len*.85,rough?.044:float?.031:.018,float?.04:0,palette[i%2],life);
    c.restore();
  }
}

function stormTrace(c,u,seed) {
  if(u>.69)return;
  // Keep the branching afterglow in place as the primary bolt fades.
  c.save();c.beginPath();c.moveTo(0,-.42);
  for(let n=1;n<=11;n++){
    const x=Math.sin(seed*4+n*19.81)*.22+n*Math.cos(seed)*.032;
    const y=-.42-n*.33;
    c.lineTo(x,y);
    if(n===4||n===7){
      const dx=n===4?-.36:.39;
      c.lineTo(x+dx,y+.17);c.lineTo(x+dx*.71,y+.23);
      c.lineTo(x+dx*1.28,y+.59);c.moveTo(x,y);
    }
  }
  c.lineJoin='round';
  for(const [width,ink,alpha] of [[.23,'#534397',.25],[.088,'#766ee3',.87],[.046,'#f1ffff',1]]){
    c.strokeStyle=ink;c.globalAlpha=alpha*(1-u/.69);
    c.lineWidth=width;c.stroke();
  }
  c.restore();
}

function aftermath(c,u,style,palette,amount,seed) {
  const speed=out(u), light=1-clip(u*2.3), life=1-u;
  const support=style==='aid'||style==='seal'||style==='mystic';
  const rain=style==='water'||style==='harpoon';
  const radius=.22+speed*(rain?1.04:.77);
  eddy(c,radius,seed+u,palette[2],.078,life*.71);
  eddy(c,radius-.013,seed+u,palette[0],.036,life*.96);
  glow(c,0,-.41,.96,palette[1],.77*light);
  glow(c,0,-.41,.36,palette[0],.94*light);
  if(style==='storm')stormTrace(c,u,seed);
  if(support){
    // Floating petals or the enclosing strands of a status seal.
    for(let i=0;i<6;i++){
      const a=i*tau/6+u*(style==='aid'?1:-1);
      const dx=Math.cos(a),dy=Math.sin(a);
      c.save();c.translate(dx*.13,-.02+dy*.054);
      c.rotate(-Math.PI*.5+dx*.94);
      const h=.24+speed*(dy>0?.36:.78);
      swept(c,h,.086,dx*.13,palette[2],life*.92);
      swept(c,h,.063,dx*.14,palette[1],life);
      swept(c,h*.9,.024,dx*.13,palette[0],life);
      c.restore();
    }
  }else if(style==='flare'||rain){
    // A rising wash of vermilion or a breaking white wave.
    for(let i=0;i<7;i++){
      const side=(i-3)/3;
      c.save();c.translate(side*.44,-.07);
      c.rotate(-1.57+side*(rain?1.24:.41)+Math.sin(u*7+i)*.15);
      const h=(.35+speed*.94)*(1-.38*Math.abs(side));
      const bend=.18*Math.cos(i+u*8);
      swept(c,h,.144,bend,palette[2],life*.8);
      swept(c,h*.9,.119,bend,palette[1],life*.96);
      swept(c,h*.73,.05,bend,palette[0],life*.97);
      c.restore();
    }
    if(rain)eddy(c,radius*.68,-u,palette[0],.057,life);
  }else if(light>0){
    // Stronger crossing flash for lightning and heavy melee.
    const force=style==='storm'||style==='halberd'?1.33:1;
    for(let i=0;i<6;i++){
      c.save();c.translate(0,-.4);c.rotate(i*tau/6+seed*.51+u*.4);
      const h=(.37+speed*.54)*(i%2?.71:1.22)*force;
      swept(c,h,.082,0,palette[2],light*.86);
      swept(c,h,.056,0,palette[0],light);
      c.restore();
    }
  }
  scatter(c,u,style,palette,amount,seed);
}

export function decorateImpact(ctx,{attack,cue,from,to,hits,cell,time,contact,failed,scout}) {
  if ((!attack&&!cue)||cell<=0)return;
  const age=time-contact;
  const tail=Math.min(cue?.tail||525,510);
  if(age>tail)return;
  const style=cue?.sound||attack?.shape;
  const palette=cue?.palette||palettes[style]||palettes.sword;
  ctx.save();ctx.translate(from.x,from.y);ctx.scale(cell,cell);
  if(age<0)windup(ctx,palette,style,clip(time/contact));
  if(attack)trace(ctx,attack,(to.x-from.x)/cell,(to.y-from.y)/cell,age,time,palette);
  if(age>=0&&!failed){
    if(scout){
      // Reconnaissance and weather changes resolve at the caster, not a hit.
      const t=age/tail;
      for(let i=0;i<3;i++){
        const u=clip(t*1.45-i*.21);
        eddy(ctx,.45+u*1.42,i+u,palette[2],.086,.58*(1-u));
        eddy(ctx,.45+u*1.42,i+u,palette[0],.039,1-u);
      }
    }else{
      const targets=hits.length?hits:[to];
      const amount=Math.max(5,Math.round(18/Math.sqrt(targets.length)));
      for(let i=0;i<targets.length;i++){
        const p=targets[i];
        ctx.save();ctx.translate((p.x-from.x)/cell,(p.y-from.y)/cell);
        aftermath(ctx,age/tail,style,palette,amount,.67+i*2.4);
        ctx.restore();
      }
    }
  }
  ctx.restore();
}
