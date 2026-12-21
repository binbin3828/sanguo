import { careerEvent } from './OfficerCareer.js';
import {activeBranch,normalizeArmy,armyTitle,branches,BRANCH_LEVEL} from './ArmyBranches.js';
import { recordCampaignOfficer } from './CampaignChronicle.js';
import { BATTLE_SKILLS, skillLearningPath, movementBudget, battleMovementBudget, attackRangeContains } from './BattleCore.js';

export const armies=['步兵','骑兵','弓兵','水军','极兵','玄兵'];
export const armyName=normalizeArmy;
export const drillPrice=50;
const month=state=>state.year*12+state.month;
const seals={水军:'水战兵符',极兵:'铁骑兵符',玄兵:'太玄兵符'};
export const isArcherWeapon = name => name === '诸葛连弩' || name === '火药弹';

export function equipmentRestriction(name, armsType) {
  if (name === '骠骑玄铁枪' && armsType !== '骑兵' && armsType !== '极兵') return '需要骑兵或极兵';
  if (isArcherWeapon(name) && armsType !== '弓兵') return '需要弓兵';
  if (name === '走舸' && armyName(armsType) !== '水军') return '仅水军可装备';
  return '';
}

export function requiredSeal(state,g,type){
  const seal=seals[type];
  if(!seal || armyName(g.armsType)===type || g.drill?.original===type)return null;
  return state.usedItems?.some(i=>i.name===seal && i.recipient===g.name)?null:seal;
}

function requirements(game,g,type){
  // Attribute gates belong to first use of a seal, never to returning to a learned class.
  if(!requiredSeal(game.state,g,type))return '';
  if(type==='极兵' && game.force(g)<90)return '需要武力至少 90';
  if(type==='玄兵' && game.intelligence(g)<90)return '需要智力至少 90';
  return '';
}

function lock(game,g,type){
  const s=game.state;
  if(!armies.includes(type))return '兵种无效';
  if(armyName(g.armsType)===type)return '已是该兵种';
  if(s.ruleset!=='baye2'||s.battle||s.rivalBattle||s.winner||s.succession||s.pendingMonth && g.owner===s.player)
    return '当前无法转兵';
  if(g.status!=='active'||!g.owner)return '仅在职武将可转兵';
  if(g.drill?.date===month(s))return '本月已转兵，下月可再调整';
  const order=game.orderFor(g.id);
  if(order && !order.resolved)return '本月已接令，下月可转兵';
  return '';
}

export function sealError(game,g,good){
  const type=armyName(good.armyType);
  return lock(game,g,type) || requirements(game,g,type) ||
    (requiredSeal(game.state,g,type)!==good.name?'已习得该兵种，可在武将详情转兵':'');
}

function conflicts(g,type){
  return g.equipment.filter(i=>equipmentRestriction(i.name,type));
}

// Calculate both diagrams from the actual attack masks, including compatible
// equipment. The preview assumes open ground, no movement and no walls.
const plain={units:[],rangeRule:'balance16',map:{tiles:Array.from({length:9},()=>Array(9).fill('plain'))}};
const river={...plain,map:{tiles:Array.from({length:9},()=>Array(9).fill('river'))}};
const rangeMask=(board,unit)=>Array.from({length:7},(_,row)=>Array.from({length:7},(_,col)=>
  attackRangeContains(board,unit,{x:col+1,y:row+1})));

function movementPreview(unit){
  return {
    plainMove:battleMovementBudget(plain,unit),
    riverMove:unit.armsType==='水军'?battleMovementBudget(river,unit):null
  };
}

// 武将详情只需移动数值，不必为每次打开详情推演两张普攻范围图。
export function officerMovement(game,city,officer){
  const [unit]=game.battleUnits([officer],'player',[{x:4,y:4}],city.owner);
  const moves=movementPreview(unit);
  return {...moves,mountGain:moves.plainMove-movementBudget(unit,0)};
}

export function equipmentBattlePreview(game,city,officer){
  const [unit]=game.battleUnits([officer],'player',[{x:4,y:4}],city.owner);
  return equipmentRanges(unit);
}

export function equipmentRanges(unit){
  return {
    stationary:rangeMask(plain,unit),
    moved:rangeMask(plain,{...unit,moved:true}),
    ...movementPreview(unit)
  };
}

function projection(game,city,g,type,board=plain){
  const next={...g,x:4,y:4,armsType:type,isRuler:g.name===city.owner,
    equipment:g.equipment.filter(i=>!equipmentRestriction(i.name,type))};
  next.branch=activeBranch(next);
  next.equipmentNames=next.equipment.map(i=>i.name);
  const mask=rangeMask(board,next);
  next.speed=game.itemBonus(next,'speed');
  return {mask,title:armyTitle(next),move:board===plain?movementBudget(next):battleMovementBudget(board,next),force:game.force(next),
    intelligence:game.intelligence(next),skills:skillLearningPath(next)};
}

export function branchPreview(game,city,g,id){
  const type=armyName(g.armsType);
  if(branches[id]?.army!==type)throw Error('进阶路线不符');
  const board=type==='水军'?river:plain;
  const choice={...g,level:Math.max(g.level,BRANCH_LEVEL),branches:{...g.branches,[type]:id}};
  return projection(game,city,choice,type,board);
}

export function drillPreview(game,city,g,type){
  const from=armyName(g.armsType);
  type=armyName(type);
  if(!armies.includes(type))throw Error('兵种无效');
  const seal=requiredSeal(game.state,g,type);
  const token=seal && city.items.find(i=>i.found && i.name===seal);
  const before=projection(game,city,g,from), after=projection(game,city,g,type);
  const skills=(table,other,unlocked)=>[...table].filter(([id,level])=>
    level<=(unlocked?g.level:25) && (other.get(id)??Infinity)>(unlocked?g.level:25))
    .map(([id,level])=>({name:BATTLE_SKILLS[id].name,level}));
  const lost=skills(before.skills,after.skills,true);
  const gained=skills(after.skills,before.skills,true);
  const future=skills(after.skills,before.skills,false).filter(s=>s.level>g.level);
  const error=lock(game,g,type) || requirements(game,g,type) || (seal?
    (!token?'本城缺少'+seal:game.itemUseError(g,game.good(token.name))):
    city.money<drillPrice?'金币不足，还需 '+(drillPrice-city.money)+' 金':'');
  return {from,type,seal,token,error,before,after,lost,gained,future,returned:conflicts(g,type).map(i=>i.name)};
}

// Called only after the command or the exact inventory instance has been checked.
export function switchArmy(game,city,g,type){
  type=armyName(type);
  const from=armyName(g.armsType);
  const removed=conflicts(g,type);
  g.equipment=g.equipment.filter(item=>!removed.includes(item));
  city.items.push(...removed.map(item=>({...item,found:true})));
  g.armsType=type;
  const returned=removed.map(i=>i.name);
  g.drill={date:month(game.state),from,to:type,original:g.drill?.original||from,returned};
  const text=g.name+'转为'+type+(returned.length?'，'+returned.join('、')+'已退回'+city.name+'府库':'');
  if(city.owner===game.player){
    game.log(text+'。');
    recordCampaignOfficer(game.state,g);
    careerEvent(game.state,g,from+'转为'+type);
  }
  return text;
}

function payForDrill(game,city,g,type){
  const error=lock(game,g,type)||requirements(game,g,type);
  if(error)throw Error(error);
  if(requiredSeal(game.state,g,type))throw Error('须先使用兵符');
  if(city.money<drillPrice)throw Error('金币不足');
  city.money-=drillPrice;
  return switchArmy(game,city,g,type);
}

export function trainArmy(game,cityId,id,type,expectedToken=null){
  const city=game.city(cityId);
  const g=city?.generals.find(p=>p.id===id);
  if(!g || !game.player || city.owner!==game.player || g.owner!==game.player)throw Error('请选择本城武将');
  const plan=drillPreview(game,city,g,type);
  if(plan.error)throw Error(plan.error);
  if((plan.token?.id??null)!==expectedToken)throw Error('兵符已变化，请重新确认');
  if(plan.token)return {report:game.manageItem(cityId,id,expectedToken,'give')};
  return {message:payForDrill(game,city,g,plan.type)};
}

// Rival rulers can train one suitable cavalry officer in an affluent city.
// They never strip gear or trade a specialist for a basic class.
export function trainRival(game,city){
  if(!city.owner || city.owner===game.player || city.food<300 || city.money<500 || city.calamity || city.famine || city.acted)return;
  const roster=game.generals(city.id);
  if(roster.length<3 || roster.some(g=>g.armsType==='骑兵'))return;
  const best=roster.filter(g=>['步兵','弓兵'].includes(g.armsType) && game.force(g)>=90 &&
    !lock(game,g,'骑兵') && !conflicts(g,'骑兵').length)
    .sort((a,b)=>game.force(b)-game.force(a))[0];
  if(best)payForDrill(game,city,best,'骑兵');
}

export function validateDrill(state,g){
  const d=g.drill;
  if(d===undefined)return;
  if(!d || !Number.isInteger(d.date) || d.date<1 || d.date>month(state) || d.from===d.to ||
    ![d.from,d.to,d.original].every(t=>armies.includes(t)) || d.to!==armyName(g.armsType) ||
    !Array.isArray(d.returned) || d.returned.length>2 || d.returned.some(n=>typeof n!=='string'||!equipmentRestriction(n,d.to)) ||
    conflicts(g,d.to).length || (seals[d.to] && d.original!==d.to &&
      !state.usedItems?.some(i=>i.recipient===g.name && i.name===seals[d.to])))throw Error('转兵记录损坏');
}
