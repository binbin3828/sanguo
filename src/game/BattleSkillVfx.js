import { sceneFrame, layer, oval, smooth, TAU } from './BattleSkillDrawing.js';
import { standardEffects } from '../jade/battle/standardEffects.js';
import { arts } from './BattleArts.js';
import { heroEffects } from '../jade/battle/heroEffects.js';
import { vanguard } from '../jade/battle/vanguard.js';
import { elements } from '../jade/battle/elements.js';
import { martial } from '../jade/battle/martial.js';
import { strategies, pulses, wheel } from '../jade/battle/strategies.js';

const inks = {
  hoof: ['#fff3ac','#ffa538','#913827'],
  steel: ['#fffdda','#ffcc75','#863228'],
  arrow: ['#eaffff','#90e8f6','#194263'],
  flare: ['#fff0b8','#ff7127','#992c18'],
  earth: ['#ffeec0','#e59750','#5a3933']
};
const force = {
  trample:.85, charge:.85, assault:.85, ambush:1.2, struggle:.85, surround:.85,
  onslaught:1.2, deathmatch:1.2, tyranny:1.2, breakFormation:.85, duel:1.2,
  breakEnemy:.85, rout:.55, volley:.32, arrows:.55, fireArrows:.55,
  barrage:.55, sweep:.32, logs:.85, rock:1.2
};
export const SKILL_CUES = {...elements,...strategies};
for(const [id,cue] of Object.entries(martial)) {
  SKILL_CUES[id] = {...cue,power:force[id],palette:inks[cue.sound]};
}

export const heroCues = heroEffects(arts,SKILL_CUES);

export function battleSkillCue(effect) {
  return effect.type === 'status' ? pulses[effect.pulse] : standardEffects[effect.artId] ?? vanguard[effect.artId] ?? heroCues[effect.artId] ?? SKILL_CUES[effect.skillId];
}

function fizzle(s) {
  const {after:a, wind:w, ctx:c} = s;
  // The spell breaks at its source. No enemy burst, even on an area cast.
  s.glow(0,-.54,.8,s.palette[1],w*(1-smooth(a*3))*.84);
  wheel(s,s.from,w*(1-smooth(a*4)),.56*w,w*.71,6);
  layer(c,0,-.56,0,w*(1-smooth(a*1.58)),()=>{
    for(let i=0;i<7;i++){
      const r=.48*w-a*.44+i*.015, theta=i*TAU/7+w+a*.43;
      const x=r*Math.cos(theta),y=r*Math.sin(theta)+a*a*1.17;
      oval(c,x,y,.12,.037,a?'#675f66':s.palette[0],0,theta+1.38);
    }
  });
}

export function paintSkillCue(ctx,cue,from,to,targets,cell,time,contact,tail,failed=false,origins=[],weather,quality=1) {
  if (time >= contact+tail || cell <= 0) return;
  ctx.save();
  try {
    ctx.translate(from.x,from.y);
    ctx.scale(cell,cell);
    ctx.lineJoin=ctx.lineCap='round';
    const s=sceneFrame(ctx,from,to,targets,origins,cell,time,contact,tail,weather,quality,cue.palette);
    if(failed) return fizzle(s);
    if(contact>=300) {
      const strength=smooth(s.wind*2.4)*(1-smooth((s.wind-.6)*2.5));
      if(strength>0) {
        wheel(s,s.from,strength*.86,.41+s.wind*.31,s.wind*.82,6);
        s.glow(0,-.49,.79,cue.palette[1],.4*strength);
      }
    }
    cue.scene(s);
  } finally {
    ctx.restore();
  }
}
