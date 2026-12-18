import {facet,layer,oval,ribbon,out,smooth,TAU} from '../../game/BattleSkillDrawing.js';

// Signature flourishes share the underlying attack's contact and audio frame.
// Draw only over actual recipients. No randomness is taken from the battle.
const pigments={
  celadon:['#fffdd2','#7befbf','#125a48'], ivory:['#fffef7','#b6f7ff','#275b7c'],
  amber:['#fff6bf','#f9b845','#73391a'], cinnabar:['#fff6d4','#ff8463','#892132'],
  lapis:['#ffffe8','#8bc5ff','#273463'], plum:['#fff3e0','#dc9af9','#682969'],
  lake:['#eafff9','#50decf','#0d576d'], ash:['#fff5c8','#ddc394','#4a382d']
};

function rampart(s,p,n) {
  const {ctx:c,palette:a,after:t}=s;
  const v=out((s.age+105)/192);
  layer(c,p.x,p.y-.24,0,v*(1-smooth(t*1.45)),()=>{
    for(let i=0;i<n;i++){
      const angle=(i-(n-1)/2)*.47;
      layer(c,Math.sin(angle)*.69,.3*Math.cos(angle),angle*.12,.86,()=>{
        c.scale(.8+.2*Math.cos(angle),v);
        facet(c,[-.154,-.45,0,-.53,.154,-.45,.124,-.07,0,.04,-.124,-.07],a[2],a[1],.034);
        facet(c,[0,-.47,.097,-.39,.078,-.14,0,-.04],a[1]);
        s.line(0,-.48,0,-.05,a[0],.027);
      });
    }
  });
}

function petals(s,p,n) {
  const v=out((s.age+108)/316);
  layer(s.ctx,p.x,p.y-.11-.51*v,.15+s.after*.6,v*(1-smooth(s.after*1.21)),c=>{
    c.scale(.25+.75*v,.25+.75*v);
    for(let i=0;i<n;i++) {
      c.rotate(TAU/n);
      oval(c,.014,-.26,.06,.139,s.palette[1],0,.2);
      oval(c,.022,-.23,.036,.095,s.palette[0],0,.2);
    }
    oval(c,0,0,.08,.08,s.palette[0]);
  });
}

function snare(s,p,n) {
  const v=out((s.age+134)/229);
  layer(s.ctx,p.x,p.y-.43,s.angle*.15-.18*(1-v),v*(1-smooth(s.after*1.35)),c=>{
    const r=1-.52*v+.09*s.after;
    for(let i=0;i<n;i++) {
      c.rotate(TAU/n);
      facet(c,[-.121,-r-.1,0,-r-.22,.121,-r-.1,0,-r+.05],s.palette[2],s.palette[0],.025);
      s.line(0,-r+.05,0,-r+.23,s.palette[1],.036);
    }
  });
}

function cleave(s,p,n) {
  const v=out((s.age+62)/217);
  layer(s.ctx,p.x,p.y-.4,s.angle+Math.PI*.32,v*(1-smooth(s.after*1.8)),c=>{
    for(let i=0;i<n;i++) {
      const x=.68*v, y=(i-(n-1)*.5)*.2;
      facet(c,[-x,y+.11,-x*.33,y-.11,x,y-.18,.11,y-.04,-.19,y+.01],s.palette[1],s.palette[2]);
      s.line(-x,y+.11,x*.9,y-.154,s.palette[0],.033);
    }
  });
}

function plumage(s,p,n) {
  const q=out((s.age+117)/258);
  for(const side of [-1,1]){
    layer(s.ctx,p.x,p.y-.48,-side*.18,q*(1-smooth(s.after*1.72)),c=>{
      c.scale(side*q,q);
      for(let i=0;i<n;i++){
        const y=i*.094,x=.86-i*.11;
        facet(c,[.07,0,x,-.47+y,x-.16,-.27+y,.2,.047+y*.54],s.palette[1],s.palette[0],.014);
      }
    });
  }
}

const brush={
  valleyAmbush:[cleave,2,'celadon'],swordScholar:[petals,4,'ivory'],hanzhongPlot:[snare,3,'plum'],steadyCamp:[rampart,3,'celadon'],
  unbroken:[cleave,3,'cinnabar'],rapidMarch:[plumage,3,'lapis'],axebreak:[cleave,1,'ivory'],shiftingLine:[plumage,2,'plum'],
  poisonedPlan:[snare,5,'plum'],royalSupport:[petals,7,'amber'],chainedSnare:[snare,6,'lapis'],siegePlot:[snare,4,'amber'],
  loneRider:[plumage,4,'ivory'],fanGuard:[rampart,5,'lapis'],coffinOath:[cleave,2,'ash'],
  littleConqueror:[cleave,2,'amber'],riverTiger:[cleave,3,'amber'],whiteCoats:[snare,4,'lake'],twinBows:[plumage,2,'amber'],
  riverRelief:[petals,6,'lake'],linkedForts:[rampart,3,'ivory'],crossRiver:[petals,5,'celadon'],fireRafts:[plumage,3,'cinnabar'],loyalEscort:[rampart,4,'cinnabar'],
  mistArts:[snare,8,'ivory'],clearMirror:[petals,8,'lapis'],whiteHorse:[plumage,3,'ivory'],breakerCamp:[cleave,3,'ash'],
  rebelNet:[snare,4,'cinnabar'],southernKing:[cleave,2,'lake'],fourProvinces:[petals,4,'amber'],liangTyrant:[cleave,1,'cinnabar']
};

export function heroEffects(arts,cues) {
  return Object.fromEntries(Object.entries(brush).map(([id,[stroke,count,color]])=>{
    const art=arts[id],base=cues[art.cue],palette=pigments[color];
    return [id,{...base,palette,scene(s) {
      base.scene(s);
      if(art.guards) {
        const aim=t=>({x:s.to.x*t,y:s.to.y*t-.4-.31*Math.sin(Math.PI*t)});
        ribbon(s,aim,out((s.age+207)/207)+smooth(s.after*1.35),1,.094,palette);
      }
      if(s.age>=-135)s.land(p=>stroke(s,p,count));
    }}];
  }));
}
