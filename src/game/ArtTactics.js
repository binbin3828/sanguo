import {activeMastery} from './Unrivaled.js';
import {skillRecipients,skillDamage,tacticHit} from './BattleCore.js';
import {hasArt,resolveValue,arts, artId, awakeningPlan, chargeLength, strongPoint} from './BattleArts.js';
import {heroHold} from './HeroArts.js';
import {hasRelic} from './Relics.js';
import {isRiverTile} from './TerrainKinds.js';

const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const living=u=>u.troops>0 && !u.status?.rout;
const nearAlly=(u,v)=>u.id!==v.id && u.side===v.side && living(v) && distance(u,v)===1;
const ground=(b,u)=>b.map.tiles[u.y][u.x];
const fort=tile=>strongPoint(tile) || tile==='city';

// These perks are evaluated on the casting square, before knockback or a dash.
// Perks never spend or restore resolve. Each cast earns at most one school perk.
export const schools={
  shield:  {name:'驻防',text:'守桥、渡口、城门或城池时固守。',hold:true,
    when:(b,u)=>fort(ground(b,u))},
  pike:    {name:'列阵',text:'四邻有敌军时，自身恢复 10 点计谋点。',mp:10,
    when:(b,u)=>b.units.some(v=>v.side!==u.side && living(v) && distance(u,v)===1)},
  lancer:  {name:'结骑',text:'直线行军至少两格后固守。',hold:true,
    when:(_,u)=>!!u.chargeDir && chargeLength(u)>=2},
  scout:   {name:'轻行',text:'移动起终点相距至少两格，自身恢复 10 点计谋点。',mp:10,
    when:(_,u)=>chargeLength(u)>=2},
  marksman:{name:'高望',text:'位于山地或目标距离至少三格，自身恢复 10 点计谋点。',mp:10,
    when:(b,u,t)=>ground(b,u)==='mountain'||distance(u,t)>=3},
  volley:  {name:'备弩',text:'两格内有敌军且本次未移动时固守。',hold:true,
    when:(b,u)=>!u.moved && b.units.some(v=>v.side!==u.side && living(v) && distance(u,v)<=2)},
  tower:   {name:'连舟',text:'在水面或渡口时，自身及四邻友将各恢复 6 点计谋点。',mp:6,range:1,
    when:(b,u)=>isRiverTile(ground(b,u))},
  marine:  {name:'登岸',text:'移动至陆地后固守。',hold:true,
    when:(b,u)=>u.moved && !isRiverTile(ground(b,u))},
  guard:   {name:'并肩',text:'四邻有友军时固守。',hold:true,
    when:(b,u)=>b.units.some(v=>nearAlly(u,v))},
  siege:   {name:'拔寨',text:'两格内有敌军据守城池或城门，自身恢复 12 点计谋点。',mp:12,
    when:(b,u)=>b.units.some(v=>v.side!==u.side && living(v) && distance(u,v)<=2 && ['city','gate'].includes(ground(b,v)))},
  mystic:  {name:'借天',text:'风、雨或冰雹天，自身恢复 12 点计谋点。',mp:12,
    when:b=>['风','雨','冰雹'].includes(b.weather)},
  advisor: {name:'授策',text:'两格内缺口最大的另一位友将恢复 10 点计谋点。',mp:10,range:2,other:true,
    when:()=>true}
};

export function schoolText(id) {
  const s=schools[id];
  return s.name+' · 施展战法时，'+s.text+(s.hold?'固守减轻普攻并可反击一次。战法自带固守则改回 8 点计谋点。':'');
}

// The same immutable snapshot drives the confirmation, both planners and the replay.
// Merge MP deltas by unit, so an awakening and a school cannot overwrite one another.
export function artOutcome(battle,unit,id,target,damage=0){
  if(!id || artId(unit)!==id)return null;
  const perk=activeMastery(unit,id);
  const base=awakeningPlan(battle,unit,id,target,damage);
  const notes=base?[base.note]:[];
  const points=new Map((base?.points||[]).map(p=>[p.unitId,p.value]));
  const result={score:base?.score||0};
  if(base?.holding) result.holding=true;
  const current=u=>points.get(u.id)??u.mp;
  const missing=u=>u.maxMp-current(u);
  const allies=range=>battle.units.filter(v=>v.side===unit.side && v.personId!==null &&
    living(v) && distance(v,unit)<=range && missing(v)>0);
  function restore(name,units,amount){
    let sum=0;
    for(const u of units){
      const gain=Math.min(amount,missing(u));
      if(!(gain>0))continue;
      sum+=gain;
      points.set(u.id,current(u)+gain);
    }
    if(!sum)return;
    result.score+=sum*3;
    notes.push(name+' · '+(units.length>1?units.length+' 队共':'')+'计谋点 +'+sum);
  }
  function hold(name){
    if(result.holding || id==='bridgeStand')return;
    result.holding=true;
    result.score+=65;
    notes.push(name+' · 自身固守');
  }
  if(id==='supplyTrain'){
    result.food=Math.min(perk?.food??60,battle.initialSupplies[unit.side]-battle.supplies[unit.side]);
    result.score+=result.food*(battle.supplies[unit.side]<=60?6:1);
    notes.push('运粮 +'+result.food+' · 本场仅一次');
  }
  if(perk?.hold)hold('无双');
  if(id==='tigerFury' && !perk?.safe){
    result.exposed=true;
    notes.push('裸战 · 自身易伤一轮');
    result.score-=60*battle.units.filter(v=>living(v)&&v.side!==unit.side&&distance(v,unit)<=2&&v!==target).length;
  }
  if(id==='swallow' && chargeLength(unit)>=2)hold('飞燕');
  if(id==='riverSong')restore('清音',allies(2),18);
  if(id==='qilin')restore('麒麟',[unit],16);
  if(id==='luoSpirit' && target.troops>damage && current(target)>0){
    const loss=Math.min(18,current(target));
    points.set(target.id,current(target)-loss);
    result.score+=loss*4;
    notes.push('洛神 · 敌计谋点 −'+loss);
  }
  const art=arts[id];
  if(art?.hero) {
    if(heroHold(battle,unit,target,id))hold(art.name);
    if(art.restore){
      const {ally,amount}=art.restore;
      const group=ally==='near'?allies(2):[ally==='self'?unit:target];
      restore(art.name,group.filter(u=>u.personId!==null),amount+(perk?.restore||0));
    }
    if(art.drain && target.troops>damage && current(target)>0){
      const boost=id==='poisonedPlan' && hasRelic(unit,'鬼谷子');
      const amount=Math.min(current(target),art.drain+(boost?6:0)+(perk?.drain||0));
      points.set(target.id,current(target)-amount);
      result.score+=amount*4;
      notes.push(art.name+(boost?' · 鬼谷子':'')+' · 敌计谋点 −'+amount);
    }
  }
  const school=schools[unit.branch];
  if(school?.when(battle,unit,target)){
    if(school.hold){
      if(result.holding || id==='bridgeStand')restore(school.name,[unit],8);
      else hold(school.name);
    }
    else {
      let group=school.range?allies(school.range):[unit];
      if(school.other)group=group.filter(v=>v.id!==unit.id).sort((a,b)=>missing(b)-missing(a)).slice(0,1);
      restore(school.name,group,school.mp);
    }
  }
  if(perk){
    notes.push('无双 · '+perk.text);
    // Resolve is computed before spending it, and before anyone can be routed.
    // The caster always spends the full gauge, allies keep their current value.
    const resolve=[];
    if(perk.refund)resolve.push({unitId:unit.id,value:perk.refund});
    if(perk.perRout){
      const routed=skillRecipients(battle,unit,id,target).filter(t=>
        tacticHit(t,art,skillDamage(battle,unit,t,id)).losses>=t.troops).length;
      if(routed)resolve.push({unitId:unit.id,value:Math.min(60,routed*perk.perRout)});
    }
    if(perk.inspire){
      for(const ally of skillRecipients(battle,unit,id,target)){
        if(ally.id===unit.id || !hasArt(ally))continue;
        const value=Math.min(100,resolveValue(ally)+perk.inspire);
        if(value>resolveValue(ally))resolve.push({unitId:ally.id,value});
      }
    }
    if(resolve.length){
      result.resolve=resolve;
      const gain=resolve.reduce((n,p)=>n+p.value-(p.unitId===unit.id?0:resolveValue(battle.units.find(u=>u.id===p.unitId))),0);
      result.score+=gain*2;
      if(!perk.refund)notes.push((perk.inspire?'友军共':'自身')+'战意 +'+gain);
    }
    if(perk.rounds || perk.charges || perk.step)result.score+=65;
  }
  if(!notes.length)return null;
  return {...result,lines:notes,note:notes.join('，'),points:[...points].map(([unitId,value])=>({unitId,value}))};
}
