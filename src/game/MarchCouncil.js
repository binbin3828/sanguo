import {battleFoodConsumption,MAX_BATTLE_GENERALS} from './BattleCore.js';

const sum=team=>team.reduce((n,g)=>n+g.troops,0);
const minRounds=14;

// Plan only from our orders, visible ownership and the last scout's snapshot.
// A city's reserve pool cannot take the field without a serving officer.
function situation(game,city,target){
  const guards=game.battleDefenders(city);
  const exposed=game.ownedCities().length===1 || game.expeditionTargets(city).filter(t=>t.owner).length>1;
  const keep=Math.ceil(sum(guards)*(exposed?0.25:0.15));
  const columns=target.owner?game.orders.filter(o=>o.type==='battle' && !o.resolved && !o.ai &&
    o.owner===game.player && o.targetId===target.id):[];
  const support=columns.flatMap(o=>game.expeditionAttackers(game.city(o.cityId),o));
  const supportFood=columns.reduce((n,o)=>n+o.cargo.food,0);
  const intel=target.owner?game.cityIntel(target):null;
  const age=intel?(game.state.year-intel.year)*12+game.state.month-intel.month:null;
  return {guards,keep,support,supportFood,intel,age,exposed};
}

export function marchReview(game,city,target,ids,food){
  const {guards,keep,support,supportFood,intel,age,exposed}=situation(game,city,target);
  const team=guards.filter(g=>ids.includes(g.id));
  const troops=sum(team),home=sum(guards)-troops,remaining=guards.length-team.length;
  const combined=troops+sum(support);
  const cost=battleFoodConsumption(combined);
  const offset=game.foodOutlook(city,city.food,-troops).minimum;
  // Keep enough for the next harvest and a short siege, whichever is greater.
  const homeFood=Math.max(1,city.food-offset+1,(exposed?20:14)*battleFoodConsumption(home)+1);
  const spare=Math.max(0,city.food-homeFood);
  const desired=target.owner?Math.max(1,30*cost+1-supportFood):Math.max(10,Math.ceil(troops/100)*2+1);
  const suggested=Math.min(spare,desired);
  const carried=food??suggested;
  const rounds=cost?Math.min(30,Math.floor((carried+supportFood)/cost)):30;
  const risks=[];
  if(team.length){
    if(!remaining)risks.push('无人守城');
    else if(home<keep)risks.push('留守薄弱');
    if(carried>=offset || carried>=city.food)risks.push('本城恐断粮');
    else if(carried>spare)risks.push('守城粮少');
    if(target.owner){
      if(rounds<minRounds)risks.push('军粮偏少');
      if(team.length+support.length===1)risks.push('孤军出战');
      if(age===0 && combined<intel.totalTroops)risks.push('兵力居劣');
      else if(age>0)risks.push('侦报已过月');
    }
  }
  return {intel,age,home,remaining,combined,joined:!!support.length,rounds,risks,suggested,homeFood,keep};
}

export function recommendMarch(game,city,target){
  const {guards,keep}=situation(game,city,target);
  if(guards.length<2)return {reason:'仅一将带兵，建议先分兵留守'};
  const candidates=game.availableGenerals(city.id,'battle').sort((a,b)=>b.troops-a.troops);
  if(!target.owner)candidates.reverse();
  const ids=[];
  let left=sum(guards);
  for(const g of candidates){
    if(left-g.troops<keep)continue;
    ids.push(g.id);
    left-=g.troops;
    if(!target.owner || ids.length===MAX_BATTLE_GENERALS)break;
  }
  if(!ids.length)return {reason:'暂无合适阵容，建议先整军'};
  const review=marchReview(game,city,target,ids);
  if(!review.suggested)return {reason:'本城缺粮，建议先补粮'};
  return {ids,food:review.suggested,review};
}

export function marchScout(game,city,target,selected){
  if(!target.owner || game.currentCityIntel(target) || city.money<game.rules.scout.money)return;
  return game.availableGenerals(city.id,'scout')
    .filter(p=>!selected.includes(p.id) && (city.tracking?.paused || city.tracking?.actor!==p.id))
    .sort((a,b)=>a.troops-b.troops || game.intelligence(b)-game.intelligence(a))[0];
}
