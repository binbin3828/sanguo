import {TAU,clip,hash,layer,oval,facet,smooth,out,ribbon} from '../../game/BattleSkillDrawing.js';
import {wheel} from './strategies.js';

function shelter(s) {
  if(s.age<0)return;
  const a=s.after;
  s.land((p,i)=>{
    s.glow(p.x,p.y-.36,.84,s.palette[1],.8*(1-smooth(a*1.8)));
    layer(s.ctx,p.x,p.y-.47*out(a),0,1-smooth(a),c=>{
      oval(c,0,0,.4,.19,s.palette[0],.034);
      for(let j=0;j<5;j++){
        const k=i*9+j,x=hash(k)-.5,y=-a*(.45+hash(k+3))+.2;
        s.line(x,y,x,y-.12,s.palette[0],.026);
      }
    });
  });
}

function benevolence(s){
  const t=out((s.age+300)/510);
  const alpha=1-smooth(s.after);
  s.land((p,i)=>{
    const k=i%2?1:-1;
    ribbon(s,u=>({x:p.x*u+k*.25*Math.sin(Math.PI*u),y:p.y*u-.42-.7*Math.sin(Math.PI*u)}),
      t+Math.max(0,s.after-.08)*1.5,.55,.09,s.palette);
    layer(s.ctx,p.x,p.y-.33-.39*s.after,0,t*alpha,c=>{
      for(let n=0;n<6;n++){
        c.rotate(TAU/6);
        oval(c,0,.22*t,.069,.18,s.palette[n%2]);
      }
      oval(c,0,0,.085,.085,s.palette[0]);
    });
  });
  shelter(s);
}

function banner(s) {
  const lift=out((s.age+360)/410), alpha=1-smooth(s.after*1.28);
  wheel(s,s.from,lift*alpha,1.05*lift,s.t*.7,6);
  layer(s.ctx,-.21,-.21-lift*.89,0,lift*alpha,c=>{
    s.line(0,-.53,0,.67,s.palette[2],.074);
    s.line(0,-.53,0,.67,s.palette[0],.027);
    const tip=Math.sin(s.t*TAU*2)*.08;
    facet(c,[0,-.42,.52,-.38,.96,-.42+tip,.77,-.11+tip,.9,.15+tip,.46,.24,0,.18],
      s.palette[2],s.palette[0],.029);
    facet(c,[.19,-.13,.37,-.33,.57,-.13,.37,.08],s.palette[1],s.palette[0],.021);
    oval(c,0,-.53,.062,.062,s.palette[0]);
  });
  shelter(s);
}

function tide(s) {
  for(let i=0;i<3;i++){
    const u=clip((s.age+260-i*78)/730);
    if(!u||u===1)continue;
    const r=.31+out(u)*1.65;
    layer(s.ctx,0,-.26*u,0,Math.sin(Math.PI*u),c=>{
      c.scale(r,r*.54);
      oval(c,0,0,1,1,s.palette[2],.09);
      oval(c,0,0,1,1,s.palette[0],.027);
      for(let j=0;j<8;j++){
        c.rotate(TAU/8);
        facet(c,[-.31,-.92,-.05,-1.16,.2,-1.04,.05,-1.03,.21,-.85],
          s.palette[1],s.palette[0],.015);
      }
    });
  }
  shelter(s);
}

function gates(s) {
  const a=s.after, lift=out((s.age+330)/450),alpha=lift*(1-smooth(a));
  const r=lift*(1.05+.54*out(a));
  wheel(s,s.to,alpha,r,-lift*.65);
  layer(s.ctx,s.to.x,s.to.y,0,alpha,c=>{
    c.scale(r,.68*r);
    c.rotate((1-lift)*.65);
    for(let i=0;i<8;i++){
      c.rotate(TAU/8);
      for(let k=0;k<3;k++){
        const y=-.89+.068*k;
        if(i&(1<<k)){
          s.line(-.15,y,.15,y,s.palette[0],.038);
        }else{
          s.line(-.15,y,-.046,y,s.palette[1],.04);
          s.line(.046,y,.15,y,s.palette[1],.04);
        }
      }
    }
  });
  if(s.age>=0)s.land(p=>wheel(s,p,1-smooth(a),.44+.16*out(a),a*1.4));
}

export const standardEffects={
  benevolence:{windup:422,tail:705,sound:'aid',palette:['#fff5bd','#5df4a7','#186858'],scene:benevolence},
  weiBanner:{windup:451,tail:675,sound:'aid',palette:['#fff8ba','#ffc451','#8e3521'],scene:banner},
  riverWall:{windup:402,tail:689,sound:'aid',palette:['#f5ffe1','#57eced','#244f76'],scene:tide},
  eightGates:{windup:498,tail:730,sound:'seal',palette:['#fff6d8','#dfbaff','#562871'],scene:gates}
};
