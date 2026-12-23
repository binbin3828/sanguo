// In battle the unit carries a personId, not the campaign officer's tier.
import {officers} from './OfficerDefinitions.js';
import {expansionTier} from './ScenarioPeople.js';

function ring(min,max){
  const row=Array.from({length:2*max+1},(_,i)=>Math.abs(i-max));
  return row.map(y=>row.map(x=>x+y>=min&&x+y<=max?'1':'0').join(''));
}
const boost=(text,percent,when=()=>true)=>({text:text+'，威力提高 '+percent+'%。',percent,when});
const moved=(b,u)=>u.moved && u.moveDistance>=2;
const place=(b,u)=>b.map.tiles[u.y][u.x];
const adjacent=(u,t)=>Math.abs(u.x-t.x)+Math.abs(u.y-t.y)===1;
const alone=(b,u,t)=>!b.units.some(v=>v!==t&&v.side===t.side&&v.troops>0&&!v.status?.rout&&adjacent(v,t));
const wounded=(b,u,t)=>t.troops*2<=t.initialTroops;
const wind=b=>b.weather==='风';
const field={text:'阵法持续三轮，多维持一轮。',rounds:3};
const special={
  peerless:{text:'每击溃一队恢复 20 战意，每次施展最多恢复 60。',perRout:20},
  crescent:boost('目标兵力低于入场三成时',50,(b,u,t)=>t.troops*10<t.initialTroops*3),
  dragonPass:{text:'穿阵后可再移动至多三格，受地形与敌军阻挡，不能再攻击或施计。',step:3},
  eightGates:field,weiBanner:field,hawkWatch:field,riverWall:field,
  tenVictories:{text:'破绽可强化三次普攻，仍持续两轮。',charges:3},
  redCliffs:{...boost('施法距离增至四格，风天时',20,wind),mask:ring(1,4)},
  loneHunt:boost('目标四邻无同伴时',25,alone),
  qilin:boost('自身计谋点不超过一半时',30,(b,u)=>u.mp*2<=u.maxMp),
  mountainRaid:boost('移动至山地或森林后',30,(b,u)=>u.moved&&['mountain','forest'].includes(place(b,u))),
  burningCamp:boost('风天火攻时',30,wind),
  longRoar:{text:'震慑扩至两格，受震慑者额外承受 10% 物理伤害。',mask:ring(1,2),dread:2},
  ironRide:boost('冲锋至少三格时',30,(b,u)=>u.moved&&u.moveDistance>=3),
  eagleEye:{text:'最远射程增至五格，最近仍为三格。',mask:ring(3,5)},
  benevolence:{text:'救治范围扩至两格，获救的其他友将各恢复 10 战意。',mask:ring(0,2),inspire:10},
  supplyTrain:{text:'运粮上限提高至 90，仍不超过开战时的粮草。',food:90},
  tigerGuard:{text:'护卫友军时自身同时固守。',hold:true},
  valleyAmbush:boost('自山地或森林出击时',22,(b,u)=>['mountain','forest'].includes(place(b,u))),
  swordScholar:boost('救治半兵以下的友军时',25,wounded),
  hanzhongPlot:boost('目标四邻有我方接应时',22,(b,u,t)=>b.units.some(v=>v.side===u.side&&v.id!==u.id&&v.troops>0&&!v.status?.rout&&adjacent(v,t))),
  chainStratagem:{text:'连环计可沿相邻敌军传至第四队。',chain:4},
  unbroken:boost('自身兵力降至一半或以下时',22,(b,u)=>wounded(b,u,u)),
  rapidMarch:boost('移动至少两格后',20,moved),
  axebreak:boost('攻击据守城门、城核或营寨的目标时',25,(b,u,t)=>['city','gate','camp'].includes(place(b,t))),
  shiftingLine:boost('移动后迂回突袭时',16,(b,u)=>u.moved),
  poisonedPlan:{text:'乱武毒计额外削减 8 点计谋点。',drain:8},
  royalSupport:boost('救治半兵以下的友军时',20,wounded),
  chainedSnare:{text:'伏索可沿相邻敌军传至第四队。',chain:4},
  siegePlot:boost('攻击山地、营寨或城门守军时',20,(b,u,t)=>['mountain','camp','gate'].includes(place(b,t))),
  loneRider:boost('移动至少两格后',18,moved),
  littleConqueror:boost('移动至少两格后',20,moved),
  riverTiger:boost('与两队以上敌军相邻时',22,(b,u)=>b.units.filter(v=>v.side!==u.side&&v.troops>0&&!v.status?.rout&&adjacent(u,v)).length>=2),
  whiteCoats:{text:'白衣渡江额外削减 8 点计谋点。',drain:8},
  twinBows:boost('原地连射时',18,(b,u)=>!u.moved),
  riverRaid:boost('自身或目标在水面或渡口时',20,(b,u,t)=>[u,t].some(v=>['river','ford'].includes(place(b,v)))),
  riverRelief:{text:'分粮济众为范围内友将额外恢复 6 点计谋点。',restore:6},
  linkedForts:{text:'连垒相援可沿相邻友军传至第四队。',chain:4},
  crossRiver:boost('救治孤立友军时',22,alone),
  mistArts:boost('风雨或冰雹天时',22,b=>['风','雨','冰雹'].includes(b.weather)),
  clearMirror:{text:'水镜授业额外恢复 12 点计谋点。',restore:12},
  springCure:{text:'妙手回春救治范围扩大至三格。',mask:ring(0,3)},
  flameBlades:{text:'烈焰飞刀可同时命中四队。',blades:4},
  discord:{text:'闭月离间可对四格内的一队敌军施放。',mask:ring(1,4)},
  tigerFury:{text:'裸战后免受额外的普攻伤害。',safe:true}
};
const general=[
  {text:'战法伤害或救治量提高 20%。',percent:20},
  {text:'战法伤害或救治量提高 15%。',percent:15},
  {text:'施展战法后恢复 12 点战意。',refund:12}
];
export function mastery(unit,id){
  if(!id || !unit || unit.personId===null)return null;
  const tier=officers[unit.name]?.[0]??expansionTier(unit.name,unit.personId??unit.id)??unit.tier;
  if(tier===2)return general[2];
  if(tier===1 || tier===0)return special[id]??general[tier];
  return null;
}
export const activeMastery=(unit,id)=>unit?.level===25?mastery(unit,id):null;
