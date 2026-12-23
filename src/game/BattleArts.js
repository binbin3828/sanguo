import {activeMastery} from './Unrivaled.js';
import { openingResolve } from './Cultivation.js';
import { officers } from './OfficerDefinitions.js';
import { extraCast } from './ScenarioPeople.js';
import { createdOfficer } from './OfficerTraits.js';
import {formations} from './Formations.js';
import {heroArts} from './HeroArts.js';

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
const twoSteps=['00100','01110','11011','01110','00100'];
const ranged=['0001000','0011100','0110110','1100011','0110110','0011100','0001000'];
const additions=heroArts(art);
export const arts = {
  ...additions,
  chainStratagem: {...art('连环计','trap','enemy',true,690,threeSteps,
    '从指定敌军沿上下左右相连的敌阵传递，最多伤及三队。只在三格射程内传递，不穿墙，不重复命中。'),focus:'chain'},
  burningCamp: {...art('火烧连营','wildfire','enemy',true,760,threeSteps,
    '焚烧目标及其上下左右的敌军。仅波及射程内陆地，风天火势更盛。隔墙、涉水或分散可避。'),
    focus:'camp',weather:[100,100,115,0,0],targetTerrain:[100,100,100,100,100,100,100,0]},
  riverRaid: art('锦帆夜袭','fireShip','enemy',false,1,twoSteps,
    '突袭两格内一敌。自身或目标在水面、渡口时伤害大幅提高。'),
  tigerFury: art('虎痴裸战','deathmatch','enemy',false,1,adjacent,
    '倾力重击相邻敌军。至下次己方行动前，自身受到的普攻伤害增加三成。'),
  qilin: art('麒麟之志','onslaught','enemy',false,1,twoSteps,
    '重击两格内一敌，再恢复自身至多 16 点计谋点。出手时计谋点不超过一半，额外造成 350 伤害。'),
  mountainRaid: art('阴平奇袭','ambush','enemy',false,1,twoSteps,
    '突袭两格内一敌。本次移动后立于山地或森林，伤害提高并无视目标的有利地形防御。'),
  discord: {...art('闭月离间','rumor','enemy',false,400,threeSteps,
    '扰乱三格内一敌，造成伤害并使其混乱。已混乱、石化或有奇门护身者免疫。'),condition:'confusion'},
  beauty: {...art('国色天香','bind','enemy',true,290,twoSteps,
    '牵制两格内敌军，造成伤害并使其无法移动。已被定身或有奇门护身者免疫。'),condition:'bind'},
  riverSong: art('江东清音','harmony','ally',true,0,['00100','01110','11111','01110','00100'],
    '为自身和两格内缺少计谋点的友将各恢复至多 18 点计谋点。不恢复战意。'),
  ridingBow: {...art('枭姬连射','arrows','enemy',true,1,ranged,
    '射击两至三格外的敌军。本次移动后，追加射击射程内最靠近目标的另一队敌军。'),focus:'follow'},
  supplyTrain: art('木牛流马','reinforcements','ally',false,0,['000','010','000'],
    '为本方送粮，最多补回 60 粮，不超过开战时的粮草。每场战斗限用一次。'),
  luoSpirit: {...art('洛神','seal','enemy',false,480,threeSteps,
    '封锁三格内一敌的计谋，削减至多 18 点计谋点。已被禁咒或有奇门护身者免疫。'),condition:'silence'},
  reedSong: art('胡笳十八拍','harmony','ally',true,380,
    threeSteps.map(row=>row.replace('2','1')),
    '为自身和三格内友军解除异常，保留奇门，各救治至多 380 名本场伤兵。'),
  flameBlades: {...art('烈焰飞刀','arrows','enemy',true,1,twoSteps,
    '飞刀掠过两格内的敌阵，击中目标和射程内离目标最近的两队敌军。'),focus:'blades'},
  swallow: art('飞燕','assault','enemy',false,1,adjacent,
    '突袭相邻一敌。移动起点与终点相距至少两格时，伤害提高并在出手后固守。'),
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
  tigerGuard: {...art('古之恶来','ward','ally',false,0,
    ['010','101','010'],
    '至下次己方行动前，为相邻的一名友军分担一半普攻伤害，至少保留自身1兵。若攻击者在本人射程内，首次可反击一次。不能相互护卫。'),guards:true},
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
  ['庞统','chainStratagem'],['陆逊','burningCamp'],['甘宁','riverRaid'],['许褚','tigerFury'],
  ['姜维','qilin'],['邓艾','mountainRaid'],['貂蝉','discord'],['大乔','beauty'],['小乔','riverSong'],
  ['孙尚香','ridingBow'],['黄月英','supplyTrain'],['甄姬','luoSpirit'],['蔡文姬','reedSong'],
  ['祝融夫人','flameBlades'],['鲍三娘','swallow'],
  ['刘备','benevolence'],...Object.entries(formations).map(([id,f])=>[f.hero,id]),
  ['关羽','crescent'],['张飞','longRoar'],['吕布','peerless'],['马超','ironRide'],['黄忠','eagleEye'],['张辽','loneHunt'],
  ['赵云','dragonPass'],['华佗','springCure'],['典韦','tigerGuard'],['周仓','bridgeStand'],['周瑜','redCliffs']]);
// Assign once from base attributes so gear, training and promotions never swap an art.
const assigned = new Map(signature);
for (const [name, [, , force, intelligence]] of Object.entries(officers)) {
  if (!assigned.has(name)) assigned.set(name, force >= intelligence ? 'breakingRanks' : 'fieldAid');
}
// Preserve the generic art of any officer who took the field before the
// expanded roster, including a mid-battle promotion from level 11 to 12.
const expanded=new Map(assigned);
for(const [name,[,,force,intelligence]] of Object.entries(extraCast))
  expanded.set(name,force>=intelligence?'breakingRanks':'fieldAid');
for(const [id,{hero}] of Object.entries(additions))expanded.set(hero,id);
export function artId(unit) {
  if(unit?.leadership==null || unit.personId===null)return false;
  if(unit.personId!=null && unit.side && unit.buildRules!==1)return assigned.get(unit.name);
  if(createdOfficer(unit))return ['civil','strategy'].includes(unit.fieldPath??unit.path)?'fieldAid':'breakingRanks';
  return expanded.get(unit.name);
}
export const cleansingArt = id => id==='reedSong' || id==='springCure' || id==='benevolence' || id==='fieldAid' || !!arts[id]?.cleanse;
export const AWAKEN_LEVEL = 20;

const riposte = {name:'回锋', description:'施展后固守至下次己方行动，普攻减伤三成，桥梁、城门、浅滩减伤五成，可反击一次射程内的普攻。'};
const drain = {name:'断策', description:'目标若未退场，削减其至多 12 点计谋点。'};
const rally = {name:'聚策', description:'自身及两格内友军中，计谋点缺口最大的三队各恢复至多 6 点。'};
export const awakenings = {
  ...Object.fromEntries(Object.entries(additions).map(([id,s])=>[id,({drain,rally,riposte})[s.awaken]])),
  riverRaid:riposte, mountainRaid:riposte, flameBlades:riposte,
  chainStratagem:drain, burningCamp:drain, ridingBow:drain, tigerFury:drain, swallow:drain,
  qilin:rally, discord:drain, beauty:drain, riverSong:rally, supplyTrain:rally, luoSpirit:drain, reedSong:rally,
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
export const resolveValue = unit => hasArt(unit) ? Math.min(100, Math.max(0, unit.resolve ?? openingResolve(unit, false))) : 0;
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
  if (arts[id]?.guards) {
    const priority = target.id.endsWith('-0') || battle.buildRules && battle.attackCommanderIds?.includes(target.id) || target.troops < 800;
    return Math.min(unit.troops*.4, (priority ? 260 : 110) * Math.min(3,foes.length));
  }
  return 0;
}

export function validateResolve(unit) {
  if(unit.afterPass!==undefined && (unit.afterPass!==true || unit.acted || unit.moved || unit.side!=='player' ||
    !activeMastery(unit,artId(unit))?.step))throw Error('穿阵移动记录损坏');
  if ((unit.resolve !== undefined && (!Number.isInteger(unit.resolve) || unit.resolve<0 || unit.resolve>100)) ||
      (unit.hitsTaken !== undefined && (!Number.isInteger(unit.hitsTaken) || unit.hitsTaken<0 || unit.hitsTaken>2)) ||
      (unit.exposed !== undefined && (unit.exposed!==true || artId(unit)!=='tigerFury')) ||
      (unit.supplied !== undefined && (unit.supplied!==true || artId(unit)!=='supplyTrain')) ||
      (unit.holding !== undefined && typeof unit.holding!=='boolean')) throw Error('战意记录损坏');
}

export function validateFields(battle){
  if(battle.buildRules===1){
    const linked=new Set();
    for(const guard of battle.units) {
      if(guard.guarding===undefined)continue;
      const ally=battle.units.find(u=>u.id===guard.guarding);
      // A protected officer can move away or fall before the escort expires.
      // Validate the original order, not today's adjacency or troop count.
      if(!hasArt(guard) || !arts[artId(guard)]?.guards || !ally || guard===ally || guard.side!==ally.side)
        throw Error('战场护卫记录损坏');
      if(!guard.troops || guard.status?.rout || !ally.troops || ally.status?.rout)continue;
      if(linked.has(guard.id) || linked.has(ally.id))throw Error('战场护卫关系重复');
      linked.add(guard.id);
      linked.add(ally.id);
    }
  }
  if(battle.formations===undefined)return;
  const fields=battle.formations;
  if(!Array.isArray(fields) || fields.length>10)throw Error('战场阵法记录损坏');
  const seen=new Set();
  for(const f of fields){
    const u=battle.units.find(unit=>unit.id===f?.sourceId);
    if(f?.id==='tenVictories'){
      const target=battle.units.find(unit=>unit.id===f.markedId);
      if(!target || target.side===f.side || ![1,2].includes(f.charges) && f.charges!== (activeMastery(u,f.id)?.charges??2))throw Error('战场阵法记录损坏');
    } else if(f?.charges!=null || f?.markedId!=null)throw Error('战场阵法记录损坏');
    if(!u || !hasArt(u) || !Object.hasOwn(formations,f.id) || u.side!==f.side || artId(u)!==f.id ||
      (![1,2].includes(f.rounds) && f.rounds!==(activeMastery(u,f.id)?.rounds??2)) || seen.has(u.id) ||
      f.id==='eightGates' && (!Number.isInteger(f.x) || !Number.isInteger(f.y) || !battle.map.tiles[f.y]?.[f.x] || battle.map.tiles[f.y][f.x]==='wall'))
      throw Error('战场阵法记录损坏');
    seen.add(u.id);
  }
}
