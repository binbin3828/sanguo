import { TAU, out, smooth, hash, layer, oval, facet, transit } from '../../game/BattleSkillDrawing.js';

const jade = ['#ffffcb','#59fbc3','#045e55'];
const orchid = ['#ffeda9','#e092ff','#532386'];
const rock = ['#fff3bd','#ed9e58','#51322b'];
const celestial = ['#fff9df','#7bdaff','#214575'];

// A ground seal foreshortened to the same plane as the battle grid.
export function wheel(s,p,alpha,radius,turn,n=8,colors=s.palette) {
  layer(s.ctx,p.x,p.y,0,alpha,c=>{
    c.scale(radius,radius*.45);
    c.rotate(turn);
    oval(c,0,0,1,1,colors[2]+'55');
    oval(c,0,0,1,1,colors[2],.07);
    oval(c,0,0,1,1,colors[0],.026);
    oval(c,0,0,.73,.73,colors[1],.024);
    for(let i=0;i<n;i++){
      c.rotate(TAU/n);
      facet(c,[-.081,-.86,0,-1.14,.081,-.86,0,-.68],i%2?colors[0]:colors[1],colors[2],.018);
      if (s.quality>.65){
        s.line(.14,-.83,.29,-.79,colors[0],.028);
        s.line(-.14,-.83,-.29,-.79,colors[0],.028);
      }
    }
  });
}

function charm(s,x,y,angle,scale,alpha,colors=orchid) {
  layer(s.ctx,x,y,angle,alpha,c=>{
    c.scale(scale,scale);
    facet(c,[-.15,-.3,.15,-.3,.15,.28,0,.35,-.15,.28],colors[0],colors[2],.028);
    s.line(-.12,-.21,.12,-.21,'#c04228',.036);
    s.line(0,-.16,0,.23,'#a22122',.026);
    for(let i=0;i<3;i++){
      const y=i*.1-.1;
      s.line(-.08,y+.05,.08,y,'#a22122',.029);
    }
  });
}
function hex(s, paint) {
  transit(s,s.palette);
  const {wind:w,after:a,ctx:c}=s;
  s.land((p,i)=>{
    const alpha=smooth(w*2-.88)*(1-smooth((a-.35)/.65));
    wheel(s,p,alpha,.44+.28*out(w)+a*.31,a*2-w*.37);
    s.glow(p.x,p.y-.52,1,s.palette[2],alpha*.68);
    layer(c,p.x,p.y-.48,0,alpha,()=>paint(c,a,w,i));
    s.sparks(p.x,p.y-.47,s.palette[1],14,.96,i);
  });
}
function seal(s) {
  hex(s,(c,a,w)=>{
    const z=1+1.45*(1-w)-.18*Math.sin(8*a);
    c.scale(z,z);
    for(let i=0;i<4;i++) {
      const b=i*TAU/4+.45+a*.49;
      charm(s,.55*Math.cos(b),.55*Math.sin(b),b, .68,1);
    }
    c.rotate(-.17);
    c.fillStyle='#782446ed'; c.fillRect(-.31,-.32,.62,.64);
    c.lineWidth=.022; c.strokeStyle='#ffd98c'; c.strokeRect(-.27,-.28,.54,.56);
    c.textBaseline='middle'; c.textAlign='center';
    c.scale(.01,.01); c.font='bold 46px serif'; c.fillStyle='#fff7b8'; c.fillText('封',0,3);
  });
}
function bind(s) {
  hex(s,(c,a,w)=>{
    for(const d of [-1,1]){
      layer(c,0,0,d*.52,1,()=>{
        s.line(-1.07,0,1.07,0,'#613727',.059);
        for(let j=-5;j<=5;j++){
          const x=j*.17*(2-w);
          oval(c,x,0,.12,j%2?.07:.033,'#452739',.062);
          oval(c,x,0,.12,j%2?.07:.033,'#ffe19b',.031);
        }
      });
    }
    charm(s,0,-.03,-.16,1.09,1,rock);
  });
}
function rumor(s) {
  hex(s,(c,a,w)=>{
    for(let i=0;i<7;i++){
      const t=i*TAU/7+w*1.6+a*3;
      // Scattered letters whirl around the target's head.
      const x=Math.cos(t)*(.56+.34*a), y=-.37+Math.sin(t)*.32-.14*a;
      charm(s,x,y,t*.74,.51+.14*Math.sin(t),1);
      s.line(x,y,x+.28*Math.sin(t),y-.13*Math.cos(t),'#fff2af',.023);
    }
  });
}
function deception(s) {
  hex(s,(c,a,w)=>{
    for(const d of [-1,1])layer(c,d*(.48+.36*(1-w)+a*.27),-.12,-d*.23,.97,()=>{
      facet(c,[-.26,-.33,-.09,-.2,.19,-.3,.25,-.02,.08,.24,0,.32,-.19,.15],'#432157','#f7d4ff',.03);
      facet(c,[-.2,-.1,-.037,-.019,-.17,-.01],'#fbe47b');
      facet(c,[.2,-.1,.037,-.019,.17,-.01],'#fbe47b');
      s.line(-.07,.14,.09,.105,'#f3b0ff',.02);
      s.line(.01,-.16,.01,.04,'#e98aff',.027);
    });
  });
}
function focus(s) {
  hex(s,(c,a,w)=>{
    for(let i=0;i<6;i++){
      const u=i*TAU/6+w+a*.56, r=.51+(1-w)*1.73+a*.39;
      const x=Math.cos(u)*r,y=Math.sin(u)*r;
      s.line(-x,-y,x,y,'#ffdd8b',.019);
      oval(c,x,y,.081,.081,'#361e53');
      oval(c,x,y,.061,.061,'#ffefd0');
    }
    s.glow(0,0,.8,'#faadff',1-a);
    charm(s,0,0,-.21,1.17,1);
  });
}

function spires(s,trap=false,pulse=false) {
  const {ctx:c,wind:w,after:a}=s;
  if(!pulse) transit(s,rock,.19,.1);
  s.land((p,i)=>{
    const alpha=smooth(w*3-1.92)*(1-smooth((a-.45)/.55));
    const growth=(pulse?.38:1)*(.19*w+.52*w**8+.29*out(a*5));
    layer(c,p.x,p.y,0,alpha,()=>{
      oval(c,0,0,.72,.32,'#3c201fbb');
      for(let j=0;j<9;j++){
        const angle=j*TAU/9;
        const x=Math.cos(angle)*.7,y=Math.sin(angle)*.31;
        s.line(0,0,x*1.53,y*1.63,'#392529',.055);
        s.line(.01,0,x*1.53,y*1.63,'#ffa64f',.017);
      }
      for(let j=0;j<9;j++){
        const angle=(j*5+4)*TAU/9, x=Math.cos(angle)*.64,y=Math.sin(angle)*.33;
        const size=growth*(.7+hash(j)*.54)*(y>.14?.52:1);
        layer(c,x,y,trap?-x*.66:x*.37,1,()=>{
          if(trap) {
            facet(c,[-.1,0,0,-size,.1,0],'#993e24','#451b1a');
            facet(c,[0,-size,.095,0,.012,-.12],'#ffe28d');
          } else {
            facet(c,[-.18,0,-.15,-size*.78,.04,-size,.2,-size*.88,.19,-.06],'#625354','#392637',.03);
            facet(c,[-.18,0,-.15,-size*.78,.04,-size,-.01,0],'#b68d65');
            facet(c,[-.15,-size*.78,.04,-size,.2,-size*.88,.05,-size*.64],'#ffe4a1');
            s.line(.075,-size*.75,.036,-size*.25,'#d5a768',.023);
          }
        });
      }
    });
    s.sparks(p.x,p.y-.19,'#f7c789',18,1.13,i);
  });
}

function blessing(s,draw) {
  const {ctx:c,wind:w,after:a}=s;
  transit(s,jade,.68,.135);
  s.land((p,i)=>{
    const alpha=smooth((w-.42)*1.74)*(1-smooth((a-.41)/.59));
    wheel(s,p,alpha,.68+.22*out(a),s.t*1.66);
    layer(c,p.x,p.y,0,alpha,()=>{
      s.glow(0,-.56,1.24,'#178e74',.67);
      for(let j=0;j<11*s.quality;j++){
        const x=hash(j+i)*1.48-.74,y=-((s.t*1.3+hash(j+23))%1)*1.32;
        s.line(x,y,x,y+.19,j%2?'#ffed8e':'#a5fff0',.026,.8);
      }
      draw(c,a,w);
    });
    s.sparks(p.x,p.y-.48,'#f6ffb4',14,.85,i);
  });
}
function ward(s) {
  blessing(s,(c,a,w)=>{
    const r=(.38+.5*w+.08*Math.sin(a*6));
    oval(c,0,-.38,r,r,'#46ffe124');
    oval(c,0,-.38,r,r,'#054d57',.05);
    oval(c,0,-.38,r,r,'#9affdf',.03);
    for(let i=0;i<8;i++){
      const t=i*TAU/8+a;
      charm(s,Math.cos(t)*r,Math.sin(t)*r-.38,t,.41,1,jade);
    }
  });
}
function banners(s,count) {
  blessing(s,(c,a,w)=>{
    for(let i=0;i<count;i++) {
      const x=i===0?-.53:i===1?.56:.05, y=i===2?-.33:0;
      layer(c,x,y+(1-w)*.6-a*.2,.12,1,()=>{
        s.line(0,0,0,-1.47,'#573728',.055);
        s.line(-.012,0,-.012,-1.49,'#ffd389',.018);
        facet(c,[-.073,-1.46,0,-1.64,.073,-1.46],'#fff4be','#60422b');
        const dy=Math.sin(a*8+i)*.091;
        facet(c,[0,-1.4,.26,-1.43,.61,-1.42+dy,.46,-1.22,.63,-1+dy,.27,-1.06,0,-1],
          i===2?'#b93f22':'#00716a','#ffe29d',.024);
        facet(c,[.11,-1.22,.25,-1.35,.4,-1.22,.25,-1.09],'#fff1ac');
      });
    }
  });
}
function remedy(s) {
  blessing(s,(c,a)=>{
    for(let j=-3;j<=3;j++){
      const k=j*.48, r=.51+.32*out(a);
      layer(c,0,-.18,k,1,()=>{
        c.beginPath();
        c.moveTo(0,0);
        c.quadraticCurveTo(-.32,-r*.61,0,-r);
        c.quadraticCurveTo(.36,-r*.41,0,0);
        c.fillStyle=j%2?'#16b383dd':'#70e592ee'; c.fill();
        c.lineWidth=.024;c.strokeStyle='#fff8ce';c.stroke();
        s.line(0,0,0,-r*.67,'#0e7654',.015);
      });
    }
    s.glow(0,-.26,.53,'#fffaa4');
  });
}
function harmony(s) {
  blessing(s,(c,a,w)=>{
    for(let i=0;i<4;i++){
      const t=(a+.27*i+w*.51)%1;
      oval(c,0,-.15-t,.56+t*.47,.22+t*.13,i%2?'#fff2a1':'#76ffe6',.04*(1-t)+.013);
    }
    for(let i=-2;i<=2;i++){
      const x=i*.19,y=-.48-.34*Math.cos(i+a*4);
      s.line(x,y,x,y-.42,'#fed575',.045);
      oval(c,x-.055,y,.113,.079,'#feface',0,-.34);
    }
  });
}
function prayer(s) {
  blessing(s,(c,a,w)=>{
    const r=.76;
    for(let i=0;i<7;i++){
      const t=i*TAU/7+a;
      const x=r*Math.cos(t),y=-.91+r*Math.sin(t);
      s.line(x,y,r*Math.cos(t+TAU*3/7),-.91+r*Math.sin(t+TAU*3/7),'#fff9ab',.019);
      s.glow(x,y,.19,'#fff29a');oval(c,x,y,.062,.062,'#ffffe0');
    }
    const g=c.createLinearGradient(0,-2.92,0,0);
    g.addColorStop(0,'#ffffed00');g.addColorStop(1,'#ffef93dd');
    facet(c,[-.62,-2.92,.66,-2.92,.26,0,-.22,0],g);
    for(const d of [-1,1]) charm(s,d*.59,-1.22+.58*a,d*.21,.93,w,jade);
  });
}

function recon(s) {
  const {ctx:c,wind:w,after:a}=s;
  wheel(s,s.from,w*(1-a),.54+a*1.23,s.t*2.5,4,rock);
  // Carrier bird folds its wings over a sealed bamboo dispatch.
  layer(c,(w-1)*1.96,-.92-(1-w)*.85,0,smooth(w*4)*(1-smooth(a*2)),()=>{
    const flap=Math.sin(w*12)*.29;
    for(const d of [-1,1]){
      c.save();c.scale(d,1);
      facet(c,[0,0,.36,-.33+flap,.94,-.5+flap,.66,-.14+flap,.73,-.19+flap,.36,.07,.04,.12],'#fff4ce','#4a352a',.023);
      for(let i=0;i<3;i++)s.line(.36+i*.07,-.07+flap,.53+i*.09,-.22+flap,'#805636',.023);
      c.restore();
    }
    oval(c,0,0,.105,.24,'#fffdf2'); oval(c,-.05,-.14,.02,.02,'#111b24');
  });
  if(s.age<0)return;
  layer(c,0,-.67-a*.5,-.13,1-smooth((a-.54)/.46),()=>{
    const r=.1+out(a*5)*.53;
    s.glow(0,0,1,'#fff5ae',.87);
    c.fillStyle='#ffebbb';c.fillRect(-r,-.24,2*r,.48);
    for(const d of [-1,1]) {
      s.line(r*d,-.3,r*d,.3,'#623720',.09);
      s.line(r*d-.014,-.26,r*d-.014,.26,'#e5a550',.034);
    }
    for(let i=0;i<4;i++)s.line(-.7*r,-.13+i*.084,(i%2?.23:.58)*r,-.13+i*.084,'#6e472d',.024);
    oval(c,r*.61,.104,.071,.071,'#c3351d');
  });
}
function change(s) {
  const {ctx:c,wind:w,after:a,weather}=s;
  const light=weather==='晴',rain=weather==='雨',hail=weather==='冰雹';
  wheel(s,s.from,w*(1-a),.71+a*1.4,s.t*3,5,celestial);
  layer(c,0,-1.44,0,w*(1-smooth((a-.42)/.58)),()=>{
    if(light){
      s.glow(0,0,1.75,'#ffd968');
      oval(c,0,0,.37,.37,'#fff6bc');
      for(let i=0;i<14;i++){
        const x=Math.cos(i*TAU/14+a),y=Math.sin(i*TAU/14+a);
        s.line(.46*x,.46*y,1.04*x,1.04*y,'#ffec92',.041);
      }
    }else{
      const shade=c.createLinearGradient(0,-.53,0,.24);
      shade.addColorStop(0,'#f3f9dd');shade.addColorStop(.37,'#8fbbcc');
      shade.addColorStop(.82,'#385e71');shade.addColorStop(1,'#14305055');
      for(let i=0;i<9;i++) {
        const x=(i/8-.5)*2.21+.13*Math.sin(6*s.t+i*.27);
        const y=-.18*Math.cos(x*2.5)+.096*Math.sin(i*4+a*4);
        oval(c,x,y,.44,.18+hash(i)*.19,shade);
        c.beginPath();
        c.moveTo(x-.47,y+.12);
        c.bezierCurveTo(x-.23,y-.15,x+.26,y+.32,x+.28,y-.046);
        c.bezierCurveTo(x+.25,y-.18,x+.04,y-.02,x+.18,y+.008);
        c.strokeStyle='#d8e4d5b8';c.lineWidth=.014;c.stroke();
      }
      for(let i=0;i<24*s.quality;i++){
        const u=(s.t*1.8+hash(i))%1, x=hash(i+37)*2.4-1.2;
        if(rain)s.line(x,.18+1.4*u,x-.09,.39+1.4*u,'#c2fcff',.031);
        else if(hail)oval(c,x,.18+1.45*u*u,.055,.055,'#ffffff');
        else if(weather==='风')s.line(u*3-1.4,x,u*3-.6,x-.07,'#edffff',.029);
        else s.glow(x,.12+u*.34,.41,'#4a5b72',.41);
      }
    }
  });
}

export const strategies = {
  seal: {windup:360,tail:525,sound:'seal',palette:orchid,scene:seal},
  bind: {windup:345,tail:536,sound:'seal',palette:rock,scene:bind},
  rumor: {windup:380,tail:585,sound:'seal',palette:orchid,scene:rumor},
  deception: {windup:406,tail:555,sound:'seal',palette:orchid,scene:deception,power:.36},
  focus: {windup:411,tail:554,sound:'seal',palette:orchid,scene:focus,power:.35},
  stone: {windup:432,tail:623,sound:'earth',palette:rock,scene:s=>spires(s)},
  trap: {windup:357,tail:556,sound:'earth',palette:rock,scene:s=>spires(s,true),power:.61},
  ward: {windup:394,tail:594,sound:'aid',palette:jade,scene:ward},
  reinforce: {windup:355,tail:572,sound:'aid',palette:jade,scene:s=>banners(s,1)},
  reinforcements: {windup:410,tail:615,sound:'aid',palette:jade,scene:s=>banners(s,3)},
  remedy: {windup:355,tail:563,sound:'aid',palette:jade,scene:remedy},
  harmony: {windup:390,tail:605,sound:'aid',palette:jade,scene:harmony},
  prayer: {windup:494,tail:718,sound:'aid',palette:jade,scene:prayer},
  change: {windup:437,tail:640,sound:'storm',palette:celestial,scene:change},
  recon: {windup:370,tail:620,sound:'seal',palette:rock,scene:recon}
};

export const pulses = {
  stone: {windup:119,tail:358,sound:'earth',palette:rock,scene:s=>spires(s,false,true)},
  release: {windup:97,tail:343,sound:'aid',palette:jade,scene:s=>s.land(p=>{
    wheel(s,p,s.wind*(1-s.after),.38+s.after*.62,s.t*2.1,6);
    s.sparks(p.x,p.y-.39,jade[1],9,.63);
  })}
};
