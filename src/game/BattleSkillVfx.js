import { art, between, angleTo, offset, travel, envelope, out, pick, wash, orbit, flecks, slash, trail,
  object, waveCrest, firePlume, beam, emblem } from './BattleSkillDrawing.js';

const HIT = .56;
const keyframe = (windup, tail, palette, sound, scene) => ({ windup, tail, palette, sound, scene });
const { iron, red, ember, jade, teal, storm, violet, amber, ash } = art;

export const SKILL_CUES = {
  // Cavalry and close combat. Each entry also tells the replay when contact happens.
  trample: keyframe(326, 475, ash, 'hoof', s => {
    s.onPath((p, i) => s.prop(p, 'hoof', s.lit(.08+i*.073,.20+i*.073,.57+i*.056), .63, s.heading), 5);
    s.land((p, i) => {
      s.ring(p, s.hit, .42 + s.after * .7, { flat:.31, sides:6 });
      s.parts(p, { kind:'dust', count:25, lift:.17, reach:1.36, salt:i+8 });
      s.symbol(p, 'cracks', s.lit(.54,.6,.89), 1.4, s.heading);
    });
  }),
  charge: keyframe(378, 476, iron, 'hoof', s => {
    const p = s.flight(s.from, s.to, .12, HIT, .08);
    const lift = s.above(p,.27);
    s.path(s.from, lift, s.lit(.10,.42,.64), .15);
    s.prop(lift, 'horse', s.lit(.14,.39,.66), 1.65, 0, iron, s.flip);
    s.prop(s.above(p,.56), 'spear', s.lit(.20,.45,.63), 1.55, s.heading);
    s.land(p => { s.cut(s.above(p,.28), s.hit, s.heading, 1.24); s.parts(p, { count:20, reach:1.15 }); });
  }),
  assault: keyframe(434, 470, red, 'steel', s => {
    s.prop(s.above(s.from,.63), 'flag', s.lit(.02,.19,.44), 1);
    s.land(p => {
      for (const shift of [-.35,0,.35]) {
        const end = s.xy(p,0,shift);
        const spear = s.flight(s.xy(end,-1.8,0),end,.22+shift*.2,HIT+shift*.07,0);
        s.prop(s.above(spear,.3), 'spear', s.lit(.22,.46,.65), 1.34, s.heading);
      }
      s.symbol(p,'gate',s.lit(.26,.48,.64),1.35);
      s.parts(p,{kind:'chip', count:23, salt:17});
    });
  }),
  ambush: keyframe(437, 470, ash, 'steel', s => {
    s.land(p => {
      s.glow(p,s.lit(.05,.39,.72),1.48,.53);
      for (const side of [-1,1]) {
        const a = s.xy(p,-.45,side*1.17), b = s.above(p,.31);
        s.path(a,s.flight(a,b,.23,.52,.08),s.lit(.24,.49,.62),.125,.2,red);
        s.cut(s.xy(b,0,side*.19),s.lit(.46,.56,.83),s.heading+side*1.08,.98,side,red);
      }
      s.parts(s.above(p,.08),{kind:'dust',count:25});
    });
  }),
  struggle: keyframe(365, 483, iron, 'steel', s => {
    s.land(p => {
      s.prop(s.xy(s.above(p,.36),-.28,0),'shield',s.lit(.11,.42,.64),1.18,-.15);
      s.cut(s.above(p,.34),s.lit(.33,.46,.7),s.heading+.78,.97);
      s.cut(s.above(p,.22),s.lit(.48,.58,.86),s.heading-.69,1.24,-1,red);
      s.parts(p,{count:25,lift:.77});
    });
  }),
  surround: keyframe(453, 468, iron, 'steel', s => {
    s.land(p => {
      s.ring(p,s.lit(.06,.4,.78),1.2-s.progress(.12,HIT)*.65,{flat:.75,sides:4,turn:.78});
      const origins = s.effectOrigins.length ? s.effectOrigins : [s.from];
      origins.forEach((o,i) => {
        const point = s.flight(o,p,.15+i*.033,.55,.06);
        s.prop(s.above(point,.28),'spear',s.lit(.17,.47,.66),1.18,angleTo(o,p));
      });
      s.parts(p,{count:24,reach:1.2});
    });
  }),
  onslaught: keyframe(438, 510, ember, 'steel', s => {
    s.land(p => {
      const b = s.xy(p,.17,0);
      s.prop(s.above(s.flight(s.from,b,.06,.53,0),.32),'shield',s.lit(.06,.37,.63),1.45,.15);
      s.cut(s.above(p,.27),s.lit(.49,.58,.85),s.heading,1.76,1,iron);
      s.ring(p,s.hit,.4+s.after*1.03,{sides:6,flat:.41});
      s.parts(p,{kind:'chip',count:27,reach:1.26});
    });
  }),
  deathmatch: keyframe(436, 520, red, 'steel', s => {
    const p = s.above(between(s.from,s.to,.82),.35);
    s.path(s.from,p,s.lit(.10,.33,.54),.085,.24);
    s.cut(p,s.lit(.29,.46,.71),s.heading+.62,1.32,1);
    s.cut(p,s.lit(.38,.57,.84),s.heading-.94,1.15,-1,iron);
    s.land(t => { s.symbol(s.above(t,.51),'lock',s.lit(.57,.70,1),.81,0,violet); s.parts(t,{count:18}); });
  }),
  tyranny: keyframe(482, 520, red, 'hoof', s => {
    s.prop(s.above(s.from,.73),'flag',s.lit(.06,.36,.60),1.72,-.16);
    s.land((p,i) => {
      const scale = i === 0 ? 1.42 : .88;
      s.cut(s.above(p,.27),s.lit(.46,.56,.88),s.heading + i*.34,scale,i % 2 ? -1 : 1);
      s.ring(p,s.hit,.38 + s.after*.81,{sides:3,turn:.35});
      s.parts(p,{kind:'dust',count:11,reach:scale,salt:i+24});
    });
  }),
  breakFormation: keyframe(425, 496, iron, 'hoof', s => {
    s.land(p => {
      for (const sign of [-1,1]) {
        const shield = s.xy(p,.12+s.after*.26,sign*(.27+.72*s.after));
        s.prop(s.above(shield,.23),'shield',s.lit(.26,.56,.9),.86,sign*s.after*1.6);
      }
      s.prop(s.above(s.flight(s.from,p,.16,.56,.11),.20),'spear',s.lit(.17,.43,.66),1.59,s.heading);
      s.parts(p,{kind:'chip',count:20,reach:1.17});
    });
  }),
  duel: keyframe(507, 554, iron, 'steel', s => {
    const p = s.above(between(s.from,s.to,.62),.36);
    s.ring(s.to,s.lit(.09,.42,.68),.87,{sides:8,flat:.55});
    s.prop(s.above(s.flight(s.from,p,.18,HIT,0),.06),'spear',s.lit(.18,.43,.63),1.15,s.heading);
    s.prop(s.above(s.flight(s.to,p,.18,HIT,0),.06),'spear',s.lit(.18,.43,.63),1.15,s.heading+Math.PI);
    s.cut(p,s.lit(.50,.57,.91),s.heading+1.02,1.74,1,red);
    s.prop(s.above(s.to,.5),'flag',s.lit(.60,.72,.97),.9,.5+s.after*.74,ash);
  }),
  breakEnemy: keyframe(432, 507, iron, 'steel', s => {
    s.land((p,i) => {
      const strength = i === 0 ? 1.4 : .92;
      s.symbol(p,'cracks',s.lit(.51,.59,.95),strength,s.heading);
      s.cut(s.above(p,.28),s.lit(.42,.56,.77),s.heading-.45,strength,1);
      s.cut(s.above(p,.23),s.lit(.48,.61,.84),s.heading+.40,strength,-1,ash);
      s.parts(p,{kind:'chip',count:12,salt:i+35});
    });
  }),
  rout: keyframe(420, 468, red, 'hoof', s => {
    s.land((p,i) => {
      const b = s.xy(p,s.after*.72,i % 2 ? .36 : -.36);
      s.prop(s.above(b,.45),'flag',s.lit(.25,.55,.93),.98,s.after*1.46,ash);
      s.path(s.xy(p,-.9,.1),s.xy(p,.92,-.2),s.hit,.104,.33);
      s.parts(p,{kind:'dust',count:18,reach:1.43,lift:.23,salt:i+12});
    });
  }),

  // Bow techniques, siege terrain and river combat.
  volley: keyframe(362, 457, iron, 'arrow', s => {
    s.arrow(s.above(s.from,.54),s.above(s.to,.36),.16,HIT,.6,1.45);
    s.land(p => { s.ring(p,s.hit,.26+s.after*.59,{flat:.52,dashed:true}); s.parts(p,{count:16,lift:.37}); });
  }),
  arrows: keyframe(464, 480, amber, 'arrow', s => {
    s.land(p => {
      for (let i=0;i<9;i++) {
        const x = (i % 3 - 1)*.36+(Math.floor(i/3)-1)*.09;
        const b = s.above(s.shift(p,x,(pick(i+23)-.5)*.42),.18);
        s.arrow(s.shift(b,-.74+(i%3)*.15,-1.95),b,.19+(i%3)*.065,.51+(i%3)*.032,0,.88);
      }
      s.ring(p,s.lit(.19,.43,.72),.89,{sides:8,ticks:8});
      s.parts(p,{count:19,kind:'chip',lift:.41});
    });
  }),
  fireArrows: keyframe(425, 535, ember, 'flare', s => {
    for (let i=0;i<3;i++) {
      const a = s.shift(s.from,0,-.55+i*.13), b=s.shift(s.to,(i-1)*.23,-.25);
      const p = s.arrow(a,b,.15+i*.054,.52+i*.021,.43,1);
      s.fire(p,s.lit(.19+i*.054,.39+i*.036,.55+i*.014),.31,2,-.19);
    }
    s.land(p => {
      s.prop(s.above(p,.22),'pot',s.lit(.43,.56,.68),.67,0,ash);
      s.fire(p,s.lit(.54,.69,.96),.89,5,.31);
      s.parts(p,{count:23,lift:.98});
    });
  }),
  barrage: keyframe(457, 478, iron, 'arrow', s => {
    for (let i=0;i<6;i++) {
      const n = i % 2 === 0 ? -.24 : .24;
      const c = s.xy(s.to,0,n*(1-i/7));
      s.arrow(s.above(s.xy(s.from,0,n),.5),s.above(c,.25),.12+i*.046,.49+i*.015,.22,1.15);
    }
    s.land(p => { s.cut(s.above(p,.3),s.hit,s.heading,1.12,1); s.parts(p,{count:23,reach:.66,lift:.85}); });
  }),
  sweep: keyframe(413, 477, amber, 'arrow', s => {
    s.cut(s.above(s.from,.37),s.lit(.07,.25,.56),s.heading+1.49,1.42,-1);
    s.land((p,i) => {
      const a = s.above(s.from,.46);
      const plume = s.xy(p,0,i % 2 ? .1 : -.1);
      s.arrow(a,s.above(plume,.25),.14+(i%4)*.04,.52+(i%4)*.023,.3,1);
      s.arrow(s.xy(a,0,.13),s.above(s.xy(plume,0,.18),.25),.20+(i%3)*.044,.55,.32,.85);
      s.parts(p,{count:9,salt:11+i*4});
    });
  }),
  logs: keyframe(471, 494, amber, 'earth', s => {
    for (let i=0;i<3;i++) {
      const a = s.xy(s.from,0,(i-1)*.31), b=s.xy(s.to,0,(i-1)*.30);
      const p=s.flight(a,b,.13+i*.075,.55+i*.027,.06);
      s.prop(s.above(p,.10),'log',s.lit(.13+i*.075,.46,.68),1.02,-s.heading+1.22+s.t*11);
    }
    s.land(p => { s.parts(p,{kind:'chip',count:26,reach:1.14}); s.ring(p,s.hit,.5+s.after*.53,{sides:5}); });
  }),
  rock: keyframe(488, 514, ash, 'earth', s => {
    s.land(p => {
      s.glow(p,s.lit(.10,.49,.64),.91,.35);
      const fall=s.progress(.16,.56)**2;
      s.prop(s.shift(p,.30*(1-fall),-2.35*(1-fall)-.17),'boulder',s.lit(.10,.35,.64),1.51,-.6+fall*1.83);
      s.symbol(p,'cracks',s.lit(.52,.60,.93),1.48);
      s.parts(p,{kind:'chip',count:30,reach:1.38,lift:.63});
    });
  }),
  fire: keyframe(393, 522, ember, 'flare', s => {
    const p=s.flight(s.above(s.from,.45),s.to,.12,.52,.53);
    s.prop(s.above(p,.12),'pot',s.lit(.11,.35,.54),.68,s.t*9,ash);
    s.land(p => {
      s.fire(p,s.lit(.47,.67,1),.89+s.after*.11,4,.36);
      s.ring(p,s.hit,.35+s.after*.62,{flat:.28,dashed:true});
      s.parts(p,{count:17,lift:.81});
    });
  }),
  blaze: keyframe(484, 547, ember, 'flare', s => {
    s.land(p => {
      const form=s.lit(.23,.46,.69);
      for (const sign of [-1,1]) {
        const w=s.xy(p,-.04,sign*(.14+.62*(1-s.progress(.27,.58))));
        s.fire(w,form,1.24,4,sign*.32);
      }
      s.fire(p,s.lit(.49,.66,1),1.68,5,.28);
      s.parts(p,{count:27,lift:1.35,reach:1.22});
    });
  }),
  wildfire: keyframe(464, 548, ember, 'flare', s => {
    s.land(p => {
      const ignition=s.progress(.22,.57);
      for (let i=0;i<6;i++) {
        const a=i*Math.PI/3+s.t*3.5;
        const r=.25+.63*ignition;
        s.fire(s.shift(p,Math.cos(a)*r,Math.sin(a)*r*.49),s.lit(.17+i*.034,.43+i*.031,.82),.51+ignition*.25,2,.35);
      }
      s.fire(p,s.lit(.49,.63,.99),1.22,4,-.28);
      s.parts(p,{count:31,lift:1.16,reach:1.41,salt:43});
    });
  }),
  flood: keyframe(413, 493, teal, 'water', s => {
    s.land(p => {
      const swell = s.progress(.19,HIT);
      s.ring(p,s.lit(.18,.47,.85),.28+swell*.76,{flat:.48});
      for (let i=0;i<3;i++) s.water(s.xy(p,(i-1)*.35,(i-1)*.25),s.lit(.22+i*.07,.48+i*.035,.82),i*2.09,.72+swell*.26,.37);
      s.parts(p,{count:22,kind:'dust',lift:.69});
    });
  }),
  torrent: keyframe(455, 509, teal, 'water', s => {
    for (let i=0;i<3;i++) {
      const p=s.flight(s.xy(s.from,0,(i-1)*.24),s.xy(s.to,.24,(i-1)*.27),.12+i*.065,.63+i*.023,0);
      s.water(p,s.lit(.12+i*.065,.44+i*.040,.73),s.heading,.98+i*.12,.58);
    }
    s.land(p => { s.glow(p,s.hit,1.42,.64); s.parts(p,{count:24,reach:1.43,kind:'dust',lift:.76}); });
  }),
  tsunami: keyframe(563, 560, teal, 'water', s => {
    s.land(p => {
      const curl=s.progress(.09,.48);
      s.glow(s.xy(p,-.57,0),s.lit(.05,.30,.68),1.45,.62);
      s.water(s.xy(p,-1.16+s.progress(.22,.69)*1.55,0),s.lit(.11,.45,.84),s.heading*.36,1.46,1.03+curl*.34);
      s.water(s.xy(p,.32,.17),s.lit(.55,.69,.97),s.heading,.93,.39);
      s.parts(p,{count:32,reach:1.53,lift:1.03,kind:'dust'});
    });
  }),
  ram: keyframe(432, 500, teal, 'water', s => {
    const p=s.flight(s.from,s.to,.11,.56,.04);
    s.prop(s.above(p,.17),'boat',s.lit(.10,.32,.70),1.26,0,ash,s.flip);
    s.path(s.xy(p,-.75,0),s.xy(p,.10,0),s.lit(.18,.44,.65),.16);
    s.land(p => { s.water(s.xy(p,.25,0),s.hit,s.heading+.48,1.2,.49); s.parts(p,{count:25,kind:'chip',reach:1.18}); });
  }),
  fireShip: keyframe(481, 560, ember, 'flare', s => {
    const p=s.flight(s.from,s.to,.15,.56,.06);
    s.path(s.xy(p,-.8,0),s.xy(p,.09,0),s.lit(.16,.46,.65),.12,.09,teal);
    s.prop(s.above(p,.15),'boat',s.lit(.13,.41,.68),1.25,0,ash,s.flip);
    s.fire(s.above(p,.22),s.lit(.21,.43,.64),.72,3,.26);
    s.land(p => {
      s.fire(p,s.lit(.51,.71,.99),1.2,6,-.20);
      s.water(s.xy(p,.30,.1),s.hit,s.heading,.67,.37,teal);
      s.parts(p,{count:22,lift:.93});
    });
  }),

  // Persistent conditions and tactical seals.
  seal: keyframe(389, 484, violet, 'seal', s => {
    s.land(p => {
      const a=s.above(s.from,.48), b=s.above(p,.48);
      s.prop(s.flight(a,b,.13,.55,.20),'paper',s.lit(.12,.40,.68),.96,-1+s.progress(.13,.52)*1.1);
      s.symbol(b,'lock',s.lit(.45,.59,.96),.96);
      s.ring(p,s.lit(.43,.58,.95),.67,{sides:4,flat:.49});
      s.parts(b,{count:14,kind:'chip',reach:.68});
    });
  }),
  bind: keyframe(379, 484, amber, 'seal', s => {
    s.land(p => {
      const n=s.progress(.11,.56);
      for (const sign of [-1,1]) {
        const a=s.shift(p,sign*(.98-n*.64),.12);
        s.path(a,s.shift(p,-sign*.33,-.27),s.lit(.13,.45,.78),.076,.32);
      }
      s.symbol(p,'knot',s.lit(.36,.55,.96),1.1,.16);
      s.ring(p,s.hit,.57+s.after*.18,{flat:.28,sides:6});
    });
  }),
  rumor: keyframe(410, 478, violet, 'seal', s => {
    s.land(p => {
      for (let i=0;i<3;i++) {
        const a=s.above(s.from,.5+i*.13), b=s.above(s.shift(p,(i-1)*.18,0),.62);
        s.prop(s.flight(a,b,.13+i*.067,.54,.21+(i%2)*.13),'paper',s.lit(.15+i*.06,.42,.61),.57,i*.7-s.t*3.4,ash);
      }
      s.symbol(s.above(p,.55),'eye',s.lit(.55,.65,.93),.88,-.27);
      s.parts(s.above(p,.52),{count:19,kind:'leaf',lift:.47,reach:.69});
    });
  }),
  ward: keyframe(405, 503, jade, 'aid', s => {
    s.land((p,i) => {
      s.ring(p,s.lit(.08,.45,.91),.49+s.progress(.18,.56)*.38,{sides:8,flat:.68,ticks:8,turn:s.t*.7+i*.13});
      s.symbol(s.above(p,.25),'gate',s.lit(.32,.56,.89),.89);
      s.parts(p,{count:10,kind:'leaf',lift:.71,salt:25+i});
    });
  }),
  stone: keyframe(450, 523, ash, 'earth', s => {
    s.land(p => {
      const h=.72*(1-out(s.progress(.15,.57)));
      for (let i=0;i<5;i++) {
        const a=i*Math.PI*2/5-.29;
        const at=s.shift(p,Math.cos(a)*.68,Math.sin(a)*.38-h);
        s.prop(at,'boulder',s.lit(.13+i*.041,.53,.88),.66+pick(i+54)*.43,.26-i*.08);
      }
      s.ring(p,s.lit(.20,.56,.92),.82,{sides:5,flat:.56,ticks:5});
      s.parts(p,{count:18,kind:'chip',reach:.95});
    });
  }),
  trap: keyframe(385, 478, amber, 'earth', s => {
    s.land(p => {
      s.glow(p,s.lit(.08,.41,.73),.83,.52);
      s.symbol(p,'teeth',s.lit(.28,.56,.89),1.32,-.16);
      s.symbol(s.above(p,.06),'teeth',s.lit(.43,.58,.85),1.16,Math.PI+.14,ash);
      s.parts(p,{kind:'chip',count:18,reach:1.0,lift:.90});
    });
  }),
  deception: keyframe(397, 510, violet, 'seal', s => {
    s.land((p,i) => {
      const size=i===0?1.14:.75;
      s.prop(s.shift(p,-.31,-.31),'flag',s.lit(.09,.38,.59),size,-.27,amber);
      s.prop(s.shift(p,.31,-.38),'flag',s.lit(.16,.39,.60),size,.27,ash);
      s.ring(p,s.lit(.29,.56,.89),.91-s.progress(.23,.60)*.26,{flat:.62,sides:6,turn:s.t*3.2+i*1.2});
      s.symbol(p,'knot',s.hit,.86,Math.PI/4);
    });
  }),
  focus: keyframe(407, 501, violet, 'seal', s => {
    const eye=s.above(s.from,.75);
    s.symbol(eye,'eye',s.lit(.05,.24,.65),1.13);
    s.land((p,i) => {
      const b=s.above(p,.51);
      s.path(eye,s.flight(eye,b,.21+i*.02,.56,.16),s.lit(.21,.52,.67),.07,.21);
      s.symbol(b,'lock',s.lit(.46,.57,.95),.73);
      s.ring(p,s.hit,.34+s.after*.62,{sides:4,flat:.40,ticks:4});
    });
  }),

  // Support, formations and battlefield-scale information.
  reinforce: keyframe(365, 467, jade, 'aid', s => {
    s.land(p => {
      const a=s.shift(p,-.97,.31), b=s.shift(p,.90,.21);
      s.prop(s.flight(a,p,.12,.55,.07),'flag',s.lit(.10,.41,.69),.90,-.17);
      s.prop(s.flight(b,p,.20,.55,.05),'shield',s.lit(.17,.43,.66),.74,.13);
      s.symbol(s.above(p,.49),'cross',s.lit(.52,.66,.94),.76);
      s.parts(p,{kind:'leaf',count:16,reach:.84});
    });
  }),
  reinforcements: keyframe(445, 530, jade, 'aid', s => {
    s.land(p => {
      for (const sign of [-1,0,1]) {
        const q=s.flight(s.shift(p,sign*.86,.84),s.shift(p,sign*.30,.07),.13+Math.abs(sign)*.10,.56,0);
        s.prop(s.above(q,.44),sign ? 'shield':'flag',s.lit(.14,.43,.75),sign ? .77:1.36,sign*.17,sign ? jade:amber);
      }
      s.ring(p,s.hit,.38+s.after*.85,{sides:6,flat:.57,ticks:6});
      s.symbol(s.above(p,.53),'cross',s.lit(.52,.67,1),1.05);
      s.parts(p,{kind:'leaf',count:25,lift:.93});
    });
  }),
  remedy: keyframe(371, 479, jade, 'aid', s => {
    s.land(p => {
      const q=s.above(p,.35);
      s.prop(q,'pot',s.lit(.13,.45,.67),.89,-.12,amber);
      for (let i=0;i<4;i++) s.prop(s.shift(q,(i-1.5)*.27,-s.progress(.39,.91)*.56),'petal',s.lit(.35+i*.04,.60,.91),.45,i*.72);
      s.symbol(s.above(p,.52),'cross',s.lit(.54,.71,.93),.61);
      s.ring(p,s.hit,.4+s.after*.36,{flat:.30,sides:8});
    });
  }),
  harmony: keyframe(418, 511, jade, 'aid', s => {
    const instrument=s.above(s.from,.56);
    s.prop(instrument,'fan',s.lit(.05,.26,.54),1.02,-.18,amber);
    s.symbol(instrument,'music',s.lit(.17,.39,.69),.64,-.16);
    s.land((p,i) => {
      s.ring(p,s.lit(.31+i%3*.036,.55,.91),.43+s.after*.59,{flat:.4,ticks:4});
      s.symbol(s.shift(p,.08,-.29-s.after*.51),'music',s.lit(.52,.65,.96),.66,i%2?-.23:.23);
      s.parts(p,{count:10,kind:'leaf',salt:i+9});
    });
  }),
  prayer: keyframe(510, 548, jade, 'aid', s => {
    s.land(p => {
      const h=s.progress(.20,HIT);
      for (let i=0;i<5;i++) {
        const a=i*Math.PI*2/5+s.t*2.1;
        s.prop(s.shift(p,Math.cos(a)*(.76-h*.45),Math.sin(a)*.34-.28-h*.64),'petal',s.lit(.12+i*.028,.46,.79),.61,a,amber);
      }
      s.ring(p,s.lit(.27,.57,.95),.48+s.after*.71,{sides:5,flat:.61,turn:s.t*2,ticks:5});
      s.symbol(s.above(p,.5),'compass',s.lit(.47,.60,.90),1.23);
      s.parts(p,{kind:'leaf',count:23,lift:1.01});
    });
  }),
  change: keyframe(523, 526, storm, 'storm', s => {
    const p=s.from;
    s.ring(p,s.lit(.08,.38,.94),.71+s.progress(.15,.74)*1.03,{flat:.54,sides:8,turn:s.t*2.1,ticks:8});
    s.symbol(s.above(p,.74),'compass',s.lit(.12,.51,.87),1.4,s.t*.88,amber);
    const h=s.progress(.16,.81);
    for (const sign of [-1,1]) s.path(s.shift(p,sign*(-2.5+h),-.54),s.shift(p,sign*(.53+h*1.03),-.64),s.lit(.13,.53,.91),.13,.78,storm);
    if (s.weather === '晴') {
      const sun=s.above(p,.98);
      s.glow(sun,s.hit,2.1,.66,amber);
      s.ring(sun,s.lit(.47,.59,.91),.59,{flat:1,ticks:12},amber);
    } else if (s.weather === '雨' || s.weather === '冰雹') {
      const frozen=s.weather === '冰雹';
      for (let i=0;i<13;i++) {
        const x=(pick(i+51)-.5)*3.16;
        const y=pick(i+5)*1.02-1.74+s.after*1.28;
        const a=s.shift(p,x,y), b=s.shift(a,frozen ? .08 : .2, frozen ? .15 : .52);
        if (frozen) s.prop(a,'boulder',s.hit,.19+pick(i+16)*.14,i,storm);
        else s.path(a,b,s.hit,.046,.02,teal);
      }
    } else {
      s.glow(s.shift(p,h-.5,-.55),s.hit,2.16,.44,s.weather==='风'?teal:storm);
    }
  }),
  recon: keyframe(391, 493, amber, 'seal', s => {
    const p=s.above(s.from,.42);
    s.prop(p,'paper',s.lit(.10,.50,.87),1.03,-.23+s.progress(.15,.64)*.18);
    s.symbol(s.above(p,.26),'eye',s.lit(.35,.57,.93),.80);
    s.ring(s.from,s.lit(.31,.55,.89),.39+s.progress(.33,.87)*1.07,{sides:4,flat:.52,turn:.79,ticks:4,dashed:true});
    s.parts(p,{kind:'chip',count:11,reach:.89,lift:.39});
  }),
  thunder: keyframe(558, 535, storm, 'storm', s => {
    s.land((p,i) => {
      const n = i === 0 ? 1 : .72;
      const cloud=s.shift(p,(i%3-1)*.38,-1.88);
      s.glow(cloud,s.lit(.05,.32,.73)*.92,1.32*n,.32);
      const power = Math.max(s.lit(.39,.47,.525)*.36,s.lit(.50,.561,.72));
      beam(s.ctx,cloud,p,s.cell,storm,power*n,7+Math.floor(s.t*9)+i*5,i===0?3:1);
      s.ring(p,s.hit,.42+s.after*.81,{flat:.45,sides:6,ticks:6});
      s.parts(p,{count:13,salt:i+15});
    });
  })
};

function frame(ctx, cue, from, to, targets, cell, t, effectOrigins = [], weather) {
  const colors = cue.palette;
  const heading = angleTo(from,to), flip=to.x<from.x ? -1:1;
  const hit = envelope(t,.51,.60,.99), after=travel(t,HIT,1);
  const shift = (p,x,y) => offset(p,x*cell,y*cell);
  const xy = (p, x, y) => shift(p,x*Math.cos(heading)-y*Math.sin(heading),x*Math.sin(heading)+y*Math.cos(heading));
  const above = (p,y) => shift(p,0,-y);
  const flight = (a,b,start,end,lift=0) => between(a,b,travel(t,start,end),lift*cell);
  const land = draw => targets.forEach(draw);
  return {
    ctx, t, cell, from, to, heading, flip, hit, after, land, shift, xy, above, flight, effectOrigins, weather,
    progress: (start,end) => travel(t,start,end),
    lit: (start,peak,end) => envelope(t,start,peak,end),
    onPath: (draw,count) => { for(let i=0;i<count;i++) draw(between(from,to,(i+.48)/count),i); },
    glow: (p,a,r,flat,palette=colors) => wash(ctx,p,cell,palette,a,r,flat),
    ring: (p,a,r,opts,palette=colors) => orbit(ctx,p,cell,palette,a,r,opts),
    parts: (p,opts,palette=colors) => flecks(ctx,p,cell,palette,after,opts),
    cut: (p,a,turn,size,bend,palette=colors) => slash(ctx,p,cell,palette,a,turn,size,bend),
    path: (a,b,o,w,bend,palette=colors) => trail(ctx,a,b,cell,palette,o,w,bend),
    prop: (p,kind,a,size,turn=0,palette=colors,mirror=1) => {
      if (mirror === 1) object(ctx,p,cell,palette,a,kind,size,turn);
      else {
        ctx.save(); ctx.translate(p.x,p.y); ctx.scale(-1,1);
        object(ctx,{x:0,y:0},cell,palette,a,kind,size,turn);
        ctx.restore();
      }
    },
    arrow: (a,b,start,end,lift,size=1) => {
      const u=travel(t,start,end);
      const p=between(a,b,u,lift*cell);
      if (u>0 && u<1) {
        const prev=between(a,b,Math.max(0,u-.16),lift*cell);
        trail(ctx,prev,p,cell,colors,.64,.035);
        object(ctx,p,cell,colors,1,'arrow',size,angleTo(prev,p));
      }
      return p;
    },
    water: (p,a,ang,scale,h,palette=colors) => waveCrest(ctx,p,cell,palette,a,ang,scale,h),
    fire: (p,a,h,count,wind) => firePlume(ctx,p,cell,colors,a,h,count,wind),
    symbol: (p,kind,a,size,turn,palette=colors) => emblem(ctx,p,cell,palette,a,kind,size,turn)
  };
}

const statusCues = {
  stone: keyframe(170, 295, ash, 'earth', s => s.land(p => {
    s.symbol(p,'cracks',s.lit(.11,.56,.93),1.28);
    s.ring(p,s.hit,.47+s.after*.61,{sides:5,flat:.55});
    s.parts(p,{kind:'chip',count:21,lift:.68});
  })),
  release: keyframe(115, 285, jade, 'aid', s => s.land(p => {
    s.ring(p,s.lit(.08,.49,.94),.43+s.after*.58,{flat:.44,sides:8,dashed:true});
    s.parts(s.above(p,.36),{kind:'leaf',count:11,reach:.55,lift:.78});
  }))
};

export function battleSkillCue(effect) {
  return effect.type === 'status' ? statusCues[effect.pulse] : SKILL_CUES[effect.skillId];
}

export function paintSkillCue(ctx, cue, from, to, targets, cell, time, contact, tail, failed = false, origins = [], weather) {
  const t = time <= contact ? HIT * travel(time, 0, Math.max(1,contact)) : HIT + (1 - HIT) * travel(time, contact, contact+tail);
  const onMap = targets.length ? targets : [to];
  const s = frame(ctx,cue,from,to,onMap,cell,t,origins,weather);
  if (failed) {
    const point = s.above(from,.45);
    s.glow(point,s.lit(.02,.28,.65),.66,.7);
    s.ring(from,s.lit(.06,.35,.63),.42+s.progress(.10,.40)*.21,{sides:6,flat:.4,dashed:true});
    s.symbol(point,'cracks',s.lit(.48,.56,.93),.74,0,ash);
    s.parts(point,{kind:'chip',count:12,reach:.56,lift:.34},ash);
    return;
  }
  const peak = envelope(t,.43,.57,.85);
  for (const point of onMap) s.glow(point,peak * .65,.74,.49);
  cue.scene(s);
}
