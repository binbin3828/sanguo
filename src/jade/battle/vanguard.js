import {clip, out, smooth, layer, oval, facet, ribbon, TAU} from '../../game/BattleSkillDrawing.js';

// Contact is always t = 0. Keep the painted sweeps in projected cells and
// the total particle budget bounded even on an eight-unit surround.
function contact(s) {
  if(s.age<0)return;
  s.land(({x,y},i)=>{
    s.glow(x,y-.39,.8,s.palette[1],.93*(1-smooth(s.after*2.8)));
    s.sparks(x,y-.4,s.palette[1],15,.88,i);
  });
}

function blade(s,x,y,theta,width,depth,opacity) {
  const c=s.ctx;
  layer(c,x,y,theta,opacity,()=>{
    c.scale(width,depth);
    for(const [i,tint] of [2,1,0].entries()) {
      c.fillStyle=s.palette[tint];
      c.beginPath();
      const dy=i*.085;
      c.moveTo(-1,.32-dy);
      c.bezierCurveTo(-.55,-.8-dy,.66,-.62-dy,1,.43-dy);
      c.bezierCurveTo(.34,-.13-dy,-.48,-.42-dy,-1,.32-dy);
      c.fill();
    }
  });
}

function crescent(s) {
  const swing=out((s.age+180)/260);
  const p=s.to, glow=1-smooth(s.after*1.65);
  const a=s.angle+Math.PI*.5;
  for(let i=2;i>=0;i--){
    const f=swing*.98-i*.095;
    blade(s,p.x*f,p.y*f-.42,a+(swing-1)*1.8-i*.14,.42+swing*.57,.9-i*.25,
      glow*swing*(1-i*.39));
  }
  contact(s);
}

function roar(s) {
  const c=s.ctx;
  for(let i=0;i<3;i++){
    const u=clip((s.age+150-100*i)/540);
    if(!u || u===1)continue;
    const r=.19+out(u)*1.74;
    layer(c,0,-.29,0,(1-u)*.9,()=>{
      oval(c,0,0,r,r*.71,s.palette[2],.14);
      oval(c,0,0,r,r*.71,s.palette[1],.093);
      oval(c,0,0,r+.024,r*.71+.024,s.palette[0],.025);
      for(let k=0;k<12;k++){
        const a=k*TAU/12;
        layer(c,Math.cos(a)*r,Math.sin(a)*r*.71,a,1,()=>{
          facet(c,[0,-.04,.23*(1-u),0,0,.04,-.04,0],s.palette[0]);
        });
      }
    });
  }
  if(s.age>=0)s.land(({x,y})=>{
    const h=y-1.26+out(s.after*3)*.48;
    for(const sign of [-1,1])s.line(x+.17*sign,h,x,h+.13,s.palette[0],.05,1-s.after);
  });
  contact(s);
}

function peerless(s) {
  const u=clip((s.age+239)/607), radius=.3+out(u*1.5)*1.12;
  for(let i=0;i<3;i++){
    const a=TAU*(i/3+u*.86);
    blade(s,Math.cos(a)*radius,Math.sin(a)*radius*.62-.35,a+Math.PI*.5,
      .95,.7,Math.sin(u*Math.PI));
  }
  if(s.age>=0)s.land(({x,y},i)=>{
    blade(s,x,y-.47,(i%2?1:-1)*.85,.43,.42,1-smooth(s.after*2));
  });
  contact(s);
}

function riders(s) {
  const q=clip((s.age+240)/305);
  const c=Math.cos(s.angle),d=Math.sin(s.angle);
  for(const lane of [-1,0,1]) {
    const x=s.to.x*q-lane*d*.32,y=s.to.y*q+lane*c*.32-.3;
    layer(s.ctx,x,y,s.angle,q*(1-smooth(s.after*1.65)),()=>{
      facet(s.ctx,[-1.25,-.14,.32,0,-1.25,.14,-.67,0],s.palette[1],s.palette[2]);
      facet(s.ctx,[-.88,-.04,.38,0,-.88,.04],s.palette[0]);
    });
    if(s.age>=0)s.sparks(x,y,s.palette[1],7,.64,lane+2);
  }
  contact(s);
}

function eagle(s) {
  const q=clip((s.age+295)/295);
  const aim=u=>({x:s.to.x*u,y:s.to.y*u-.48-.62*Math.sin(Math.PI*u)});
  ribbon(s,aim,q+s.after*1.8,.52,.108,s.palette);
  const c=s.ctx;
  const p=aim(q);
  layer(c,p.x,p.y,Math.atan2(s.to.y-1.95*Math.cos(Math.PI*q),s.to.x),q*(1-smooth(s.after*5)),()=>{
    facet(c,[-.58,-.025,0,-.025,0,.025,-.58,.025],s.palette[0],s.palette[2]);
    facet(c,[-.14,-.112,.11,0,-.14,.112,-.08,0],s.palette[1],s.palette[0]);
  });
  const r=.53-.32*q+out(s.after)*.45;
  layer(c,s.to.x,s.to.y-.47,0,s.wind*(1-smooth(s.after*2)),()=>{
    oval(c,0,0,r,r,s.palette[2],.046);
    oval(c,0,0,r,r,s.palette[0],.023);
  });
  contact(s);
}

function hunt(s) {
  for(const sign of [-1,1]){
    const t=clip((s.age+165+sign*49)/253);
    blade(s,s.to.x+sign*(1-t)*.93,s.to.y-.46,(sign*.84)+.1,
      .8*t,.6,t*(1-smooth(s.after*1.85)));
  }
  contact(s);
}

const cue=(scene,sound,palette,windup,tail,power)=>({scene,sound,palette,windup,tail,power});
export const vanguard={
  crescent:cue(crescent,'steel',['#fffbd1','#67f1bc','#075d50'],426,540,1.2),
  longRoar:cue(roar,'hoof',['#fff4bb','#ffa24b','#7a2f18'],476,631,1.1),
  peerless:cue(peerless,'steel',['#ffeed2','#ff654e','#770f34'],498,590,1.25),
  ironRide:cue(riders,'hoof',['#fffff2','#96e8ff','#345f8a'],385,504,1.1),
  eagleEye:cue(eagle,'arrow',['#fff9ca','#ffcc47','#654314'],478,464,.87),
  loneHunt:cue(hunt,'steel',['#fafffd','#b898ff','#3d286e'],371,510,1)
};
