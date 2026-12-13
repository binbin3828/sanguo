import { openingResolve } from './Cultivation.js';
import { officers } from './OfficerDefinitions.js';
import {formations} from './Formations.js';

// Signature arts share targeting and effect playback with ordinary tactics.
// Resolve belongs to the combatant and is serialized with the battle.
export const ART_LEVEL = 12;

const art = (name, cue, target, area, power, mask, description) => ({
  name, cue, target, area, power, mask, description, resolveCost: 100, cost: 0,
  chance: 1, condition: '', supplies: 0,
  weather: Array(5).fill(100), sourceTerrain: Array(8).fill(100),
  targetTerrain: Array(8).fill(100), targetArmy: Array(6).fill(100)
});

const adjacent = ['010','101','010'];
const surrounding = ['111','101','111'];
const longShot = Array.from({length:9},(_,y)=>Array.from({length:9},(_,x)=>{
  const d=Math.abs(x-4)+Math.abs(y-4);
  return d===3 || d===4 ? '1':'0';
}).join(''));

const aura = (id,cue) => art(formations[id].name,cue,'ally',false,0,
  ['000','010','000'],formations[id].description);
const threeSteps=['0001000','0011100','0111110','1112111','0111110','0011100','0001000'];
export const arts = {
  breakingRanks: art('陷阵突击','assault','enemy',false,1,
    ['00100','01110','11011','01110','00100'],
    '突击两格内的一支敌军，造成强化普攻伤害。不能穿墙，不移动自身，不触发反击。'),
  fieldAid: art('同袍相济','reinforcements','ally',false,650,
    ['00100','01110','11111','01110','00100'],
    '救治自身或两格内一队友军，恢复至多650名本场伤兵，解除异常并保留奇门。'),
  hawkWatch: aura('hawkWatch','seal'),
  tenVictories: art(formations.tenVictories.name,'trap','enemy',false,0,
    threeSteps,formations.tenVictories.description),
  benevolence: art('仁者无敌','harmony','ally',true,500,['111','111','111'],
    '为自身和周围八格友军恢复至多500名本场伤兵。兵力不超过带兵上限四成时增至900。解除异常，保留奇门。不能复活退场者。'),
  weiBanner: aura('weiBanner','ward'),
  riverWall: aura('riverWall','ward'),
  eightGates: art(formations.eightGates.name,'stone','enemy',false,0,
    threeSteps,formations.eightGates.description),
  crescent: art('青龙偃月','onslaught','enemy',false,1,adjacent,
    '重击相邻一敌。若其仍有兵力，沿直线击退一格。背靠友军、城墙或边界可挡退。城池与水域内外均不移位。'),
  longRoar: {...art('长坂怒吼','tyranny','enemy',true,1,surrounding,
    '震慑周围八格敌军，造成伤害。受震慑者下一次行动期间不能移动，物理伤害降低四分之一，仍可攻击或施计。可由友军救治解除。'),
    condition:'dread'},
  peerless: art('天下无双','deathmatch','enemy',true,1,surrounding,
    '横扫周围八格内所有敌军，不伤友军，不触发反击。分散站位或隔墙可避。'),
  ironRide: art('西凉铁骑','charge','enemy',false,1,adjacent,
    '突击相邻一敌。本次移动起点与终点每相距一格，伤害提高，最多计四格。原地施展无冲锋加成。'),
  eagleEye: art('百步穿杨','arrows','enemy',false,1,longShot,
    '狙击距离三至四格的一敌，无视有利地形提供的额外防御。贴近或退出射程可避。'),
  loneHunt: art('威震逍遥津','assault','enemy',false,1,adjacent,
    '突袭相邻一敌。目标上下左右没有同阵营部队时，额外重创孤军。相互靠拢可防。'),
  tigerGuard: art('古之恶来','ward','ally',false,0,
    ['010','101','010'],
    '至下次己方行动前，为相邻的一名友军分担一半普攻伤害，至少保留自身1兵。若攻击者在本人射程内，首次可反击一次。不能相互护卫。'),
  bridgeStand: art('横刀守隘','ward','ally',false,0,
    ['000','010','000'],
    '固守至下次己方行动，受到的普攻减伤三成，桥梁、城门、浅滩减伤五成。可反击一次射程内的普攻。'),
  redCliffs: {...art('赤壁业火','wildfire','enemy',false,1050,
    threeSteps,
    '焚烧一支敌军。下次己方行动前，仍在场的燃烧部队向相邻四格敌军各蔓延450伤害。分散队形、涉水、降雨或冰雹可阻断。'),
    weather:[100,100,115,0,0],targetTerrain:[100,100,100,100,100,100,100,0]},
  dragonPass: art('七进七出', 'breakFormation', 'enemy', false, 1,
    ['010','101','010'],
    '贯穿相邻敌军，造成强化普攻伤害，移至其正后方。不触发普攻附伤和反击。须有空地，不能穿墙、涉水或在被缚时施展。'),
  springCure: art('妙手回春', 'reinforcements', 'ally', true, 850,
    ['00100','01110','11111','01110','00100'],
    '为自身及两格内友军各救治至多850名本场伤兵，解除石阵、混乱、禁咒、震慑与束缚。保留奇门，不救已退场者。')
};
const signature = new Map([
  ['刘备','benevolence'],...Object.entries(formations).map(([id,f])=>[f.hero,id]),
  ['关羽','crescent'],['张飞','longRoar'],['吕布','peerless'],['马超','ironRide'],['黄忠','eagleEye'],['张辽','loneHunt'],
  ['赵云','dragonPass'],['华佗','springCure'],['典韦','tigerGuard'],['周仓','bridgeStand'],['周瑜','redCliffs']]);
// Assign once from base attributes so gear, training and promotions never swap an art.
const assigned = new Map(signature);
for (const [name, [, , force, intelligence]] of Object.entries(officers)) {
  if (!assigned.has(name)) assigned.set(name, force >= intelligence ? 'breakingRanks' : 'fieldAid');
}
export const artId = unit => unit?.leadership != null && unit.personId !== null && assigned.get(unit.name);
export const cleansingArt = id => id==='springCure' || id==='benevolence' || id==='fieldAid';
export const AWAKEN_LEVEL = 20;

const riposte = {name:'回锋', description:'施展后固守至下次己方行动，普攻减伤三成，桥梁、城门、浅滩减伤五成，可反击一次射程内的普攻。'};
const drain = {name:'断策', description:'目标若未退场，削减其至多 12 点计谋点。'};
const rally = {name:'聚策', description:'自身及两格内友军中，计谋点缺口最大的三队各恢复至多 6 点。'};
export const awakenings = {
  breakingRanks:riposte, dragonPass:riposte, longRoar:riposte, peerless:riposte, ironRide:riposte, loneHunt:riposte,
  crescent:drain, eagleEye:drain, redCliffs:drain,
  fieldAid:rally, springCure:rally, benevolence:rally, tigerGuard:rally, bridgeStand:rally,
  hawkWatch:rally, tenVictories:rally, weiBanner:rally, riverWall:rally, eightGates:rally
};

// Snapshot before spending resolve, displacement or promotion. No persistent second skill.
export function awakeningPlan(battle, unit, id, target, damage = 0) {
  if (!(unit.level >= AWAKEN_LEVEL) || !id || artId(unit)!==id) return null;
  const kind=awakenings[id];
  if (kind===riposte) {
    const point = id==='dragonPass' ? passDestination(unit,target) : unit;
    const close = battle.units.filter(u=>u.side!==unit.side && u.troops>0 && !u.status?.rout &&
      (u!==target || u.troops>damage) && Math.abs(u.x-point.x)+Math.abs(u.y-point.y)<=3).length;
    return {holding:true,points:[],note:'回锋 · 自身固守',score:Math.min(2,close)*65};
  }
  if (kind===drain) {
    const amount=target.troops>damage ? Math.min(12,target.mp || 0) : 0;
    return amount ? {points:[{unitId:target.id,value:target.mp-amount}],note:'断策 · 敌计谋点 −'+amount,score:amount*4} : null;
  }
  if (kind!==rally) return null;
  const missing=u=>u.maxMp-u.mp;
  const near=battle.units.filter(u=>u.side===unit.side && u.personId!==null && u.troops>0 &&
    !u.status?.rout && Math.abs(u.x-unit.x)+Math.abs(u.y-unit.y)<=2 && missing(u)>0)
    .sort((a,b)=>missing(b)-missing(a)).slice(0,3);
  if (!near.length) return null;
  const points=near.map(u=>({unitId:u.id,value:u.mp+Math.min(6,missing(u))}));
  const amount=points.reduce((sum,p,i)=>sum+p.value-near[i].mp,0);
  return {points,note:'聚策 · '+near.length+' 队计谋点共 +'+amount,score:amount*3};
}
export const hasArt = unit => Boolean(artId(unit)) && unit.level >= ART_LEVEL;
export const resolveValue = unit => hasArt(unit) ? Math.min(100, Math.max(0, unit.resolve ?? openingResolve(unit))) : 0;
export const pinned = unit => Boolean(unit.status?.bind || unit.status?.dread);
export const chargeLength = unit => Math.min(4,Number.isInteger(unit.moveDistance)?Math.max(0,unit.moveDistance):0);
export const disabledBy = unit => ['stone','confusion','bind','silence','dread'].some(key => unit.status?.[key]);
export const passDestination = (unit,target) => ({x:2*target.x-unit.x, y:2*target.y-unit.y});

function gain(unit, amount) {
  if (hasArt(unit)) unit.resolve = Math.min(100,resolveValue(unit)+amount);
}
export function newRound(unit) {
  if (!hasArt(unit)) return;
  gain(unit,8);
  unit.hitsTaken = 0;
}
export function takeHit(unit) {
  if (!hasArt(unit) || (unit.hitsTaken || 0) >= 2) return;
  unit.hitsTaken = (unit.hitsTaken || 0)+1;
  gain(unit,8);
}
export function resolveAction(unit, effective, defeated, healing = false) {
  if (effective) gain(unit,(healing ? 12 : 15)+(defeated ? 15 : 0));
}

export const strongPoint = terrain => ['bridge','gate','ford'].includes(terrain);
export const fireproof = terrain => ['river','ford','wall'].includes(terrain);
export function supportValue(battle,unit,target,id) {
  const foes = battle.units.filter(u => u.side !== unit.side && u.troops > 0 && !u.status?.rout &&
    Math.abs(u.x-target.x)+Math.abs(u.y-target.y)<=3);
  if (!foes.length) return 0;
  if (id==='bridgeStand') {
    return (strongPoint(battle.map.tiles[unit.y][unit.x]) ? 240 : 80) * Math.min(3,foes.length);
  }
  if (id==='tigerGuard') {
    const priority = target.id.endsWith('-0') || target.troops < 800;
    return Math.min(unit.troops*.4, (priority ? 260 : 110) * Math.min(3,foes.length));
  }
  return 0;
}

export function validateResolve(unit) {
  if ((unit.resolve !== undefined && (!Number.isInteger(unit.resolve) || unit.resolve<0 || unit.resolve>100)) ||
      (unit.hitsTaken !== undefined && (!Number.isInteger(unit.hitsTaken) || unit.hitsTaken<0 || unit.hitsTaken>2)) ||
      (unit.holding !== undefined && typeof unit.holding!=='boolean')) throw Error('战意记录损坏');
}

export function validateFields(battle){
  if(battle.formations===undefined)return;
  const fields=battle.formations;
  if(!Array.isArray(fields) || fields.length>10)throw Error('战场阵法记录损坏');
  const seen=new Set();
  for(const f of fields){
    const u=battle.units.find(unit=>unit.id===f?.sourceId);
    if(f?.id==='tenVictories'){
      const target=battle.units.find(unit=>unit.id===f.markedId);
      if(!target || target.side===f.side || ![1,2].includes(f.charges))throw Error('战场阵法记录损坏');
    } else if(f?.charges!=null || f?.markedId!=null)throw Error('战场阵法记录损坏');
    if(!u || !hasArt(u) || !Object.hasOwn(formations,f.id) || u.side!==f.side || artId(u)!==f.id ||
      ![1,2].includes(f.rounds) || seen.has(u.id) ||
      f.id==='eightGates' && (!Number.isInteger(f.x) || !Number.isInteger(f.y) || !battle.map.tiles[f.y]?.[f.x] || battle.map.tiles[f.y][f.x]==='wall'))
      throw Error('战场阵法记录损坏');
    seen.add(u.id);
  }
}
