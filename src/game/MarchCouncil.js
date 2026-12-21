import {marchColumn} from './MarchTerrain.js';
import {isProtected} from './Treaties.js';
import {battleFoodConsumption,MAX_BATTLE_GENERALS} from './BattleCore.js';

const sum=team=>team.reduce((n,g)=>n+g.troops,0);
const minRounds=14;
export function marchFoodWarning(rounds){
  if(rounds<minRounds)return '军粮偏少';
  return rounds<30?'军粮不足 30 回合':'';
}

// Plan only from our orders, visible ownership and the last scout's snapshot.
// A city's reserve pool cannot take the field without a serving officer.
export function marchGuard(game,city,troops){
  const exposed=game.ownedCities().length===1 || game.expeditionTargets(city).filter(t=>t.owner).length>1;
  return {exposed,keep:Math.ceil(troops*(exposed?0.25:0.15))};
}

function situation(game,city,target,guards=game.battleDefenders(city)){
  const {exposed,keep}=marchGuard(game,city,sum(guards));
  const columns=target.owner?game.orders.filter(o=>o.type==='battle' && !o.resolved && !o.ai &&
    o.owner===game.player && o.targetId===target.id):[];
  const support=columns.flatMap(o=>game.expeditionAttackers(game.city(o.cityId),o));
  const supportFood=columns.reduce((n,o)=>n+o.cargo.food,0);
  const intel=target.owner?game.cityIntel(target):null;
  const age=intel?(game.state.year-intel.year)*12+game.state.month-intel.month:null;
  return {guards,keep,support,supportFood,intel,age,exposed};
}

export function marchReview(game,city,target,ids,food,projected){
  const {guards,keep,support,supportFood,intel,age,exposed}=situation(game,city,target,projected);
  const team=guards.filter(g=>ids.includes(g.id));
  const troops=sum(team),home=sum(guards)-troops,remaining=guards.length-team.length;
  const combined=troops+sum(support);
  const cost=battleFoodConsumption(combined);
  const offset=game.foodOutlook(city,city.food,-troops).minimum;
  // Keep enough for the next harvest and a short siege, whichever is greater.
  const homeFood=Math.max(1,city.food-offset+1,(exposed?20:14)*battleFoodConsumption(home)+1);
  const spare=Math.max(0,city.food-homeFood);
  // A vacant city may have to defend immediately. Bring a short siege ration
  // and three months of upkeep without relying on its undisclosed stocks.
  const occupation=Math.max(10,minRounds*cost+3*Math.floor(troops/100)+1);
  // 结粮后归零会断粮，满三十回合需多留一粮。留守不足只提示，不削减出征默认量。
  const desired=Math.max(target.owner?1:occupation,30*cost+1-supportFood);
  const suggested=Math.min(city.food,desired);
  const carried=food??suggested;
  const rounds=cost?Math.min(30,Math.floor((carried+supportFood)/cost)):30;
  const risks=[];
  if(team.length){
    if(!remaining)risks.push('无人守城');
    else if(home<keep)risks.push('留守薄弱');
    if(carried>=offset || carried>=city.food)risks.push('本城恐断粮');
    else if(carried>spare)risks.push('守城粮少');
    if(!target.owner && carried<occupation)risks.push('进驻粮少');
    if(target.owner){
      const warning=marchFoodWarning(rounds);
      if(warning)risks.push(warning);
      if(team.length+support.length===1)risks.push('孤军出战');
      if(age===0 && combined<intel.totalTroops)risks.push('兵力居劣');
      else if(age>0)risks.push('侦报已过月');
    }
  }
  return {intel,age,home,remaining,combined,joined:!!support.length,rounds,risks,suggested,homeFood,keep};
}

export function recommendMarch(game,city,target,projected){
  const {guards,keep,intel,age,support}=situation(game,city,target,projected);
  if(guards.length<2)return {reason:'仅一将带兵，建议先分兵留守'};
  const candidates=game.availableGenerals(city.id,'battle',projected)
    .filter(p=>city.tracking?.paused || city.tracking?.actor!==p.id);
  const defenders=age===0 ? intel.defenders.filter(p=>p.troops>0) : [];
  // A stale report still appears in the briefing, but is not a counter-pick.
  const party=marchColumn(city,target,candidates,{
    budget:sum(guards)-keep,limit:MAX_BATTLE_GENERALS,arms:defenders.map(p=>p.armsType),
    enough:(count,sent)=>age===0 && !support.length && count>=Math.max(2,defenders.length+1) &&
      sent>=Math.max(2200,intel.totalTroops*1.5)
  });
  const ids=party.map(p=>p.id);
  if(!ids.length)return {reason:'暂无合适阵容，建议先整军'};
  const review=marchReview(game,city,target,ids,undefined,guards);
  if(city.food<=review.homeFood)return {reason:'本城缺粮，建议先补粮',foodLimited:true};
  return {ids,food:review.suggested,review};
}

export function marchScout(game,city,target,selected){
  if(!target.owner || game.currentCityIntel(target) || city.money<game.rules.scout.money)return;
  return game.availableGenerals(city.id,'scout')
    .filter(p=>!selected.includes(p.id) && (city.tracking?.paused || city.tracking?.actor!==p.id))
    .sort((a,b)=>a.troops-b.troops || game.intelligence(b)-game.intelligence(a))[0];
}

// Compare only our own ready columns. The first column keeps the player's
// exact loadout. The other city supplies only what the combined army lacks.
export function supportingMarch(game,city,target,lead){
  if(!target.owner || !lead?.ids?.length || lead.review.joined)return null;
  let best=null;
  for(const source of game.ownedCities()){
    if(source===city || !game.expeditionTargets(source).includes(target))continue;
    const plan=recommendMarch(game,source,target);
    if(!plan.ids)continue;
    const troops=lead.review.combined+plan.review.combined;
    const cost=battleFoodConsumption(troops);
    const food=Math.min(source.food,Math.max(1,cost*30+1-lead.food));
    const rounds=cost?Math.min(30,Math.floor((lead.food+food)/cost)):30;
    const score=troops*Math.min(1,rounds/minRounds);
    if(!best || score>best.score)best={source,ids:plan.ids,food,home:plan.review.home,
      soldiers:plan.review.combined,troops,rounds,score};
  }
  return best;
}

function readiness(plan,reinforcements){
  if(!plan.ids)return false;
  const {intel,age,combined,rounds,risks}=plan.review;
  if(age!==0)return false;
  const troops=reinforcements?.troops??combined;
  const turns=reinforcements?.rounds??rounds;
  if(turns<minRounds || (!reinforcements && risks.includes('孤军出战')))return false;
  const officers=plan.ids.length+(reinforcements?.ids.length??0);
  const defenders=intel.defenders.filter(p=>p.troops>0).length;
  // More enemy units mean more actions, even with comparable total strength.
  const advantage=105+Math.min(40,Math.max(0,defenders-officers)*8);
  return troops*100>=intel.totalTroops*advantage;
}

export function marchVerdict(game,city,target,plan,support=supportingMarch(game,city,target,plan)){
  const intel=game.cityIntel(target);
  const current=!!game.currentCityIntel(target);
  const joined=!!plan.review?.joined;
  const sent=game.orders.some(o=>o.type==='battle' && !o.resolved && o.owner===game.player && o.targetId===target.id);
  let action,label,priority;
  if(!target.owner && sent)[action,label,priority]=['hold','已派兵进驻',8];
  else if(!plan.ids)[action,label,priority]=['hold',plan.reason,7];
  else if(plan.review.risks.includes('无人守城') || plan.review.risks.includes('留守薄弱'))
    [action,label,priority]=['hold','先留兵',5];
  else if(plan.review.risks.includes('本城恐断粮') || plan.review.risks.includes('守城粮少'))
    [action,label,priority]=['hold','先补粮',5];
  else if(!target.owner)[action,label,priority]=['occupy','可进驻',0];
  else if(!support && plan.review.rounds>=minRounds && plan.review.risks.includes('孤军出战'))
    [action,label,priority]=['hold','先分兵',6];
  else if(readiness(plan))[action,label,priority]=['attack',joined?'可增援':'兵力占优',1];
  else if(support && readiness(plan,support))[action,label,priority]=['joint','建议合围',2];
  else if(!current && Math.max(support?.rounds??0,plan.review.rounds)>=minRounds){
    const recent=plan.review.age!==null && plan.review.age<=2;
    const scout=marchScout(game,city,target,plan.ids);
    if(recent && intel.totalTroops>(support?.troops??plan.review.combined)*1.2)
      [action,label,priority]=['hold','旧报兵多',5];
    else if(!scout)[action,label,priority]=['hold',city.money<game.rules.scout.money?'侦察缺金':'无闲将侦察',6];
    else [action,label,priority]=['scout',intel?'建议复查':'建议侦察',3];
  }else if((support?.rounds??plan.review.rounds)<minRounds)[action,label,priority]=['hold','先补粮',5];
  else [action,label,priority]=['hold','先增兵',5];
  return {target,plan,intel,current,support,action,label,priority};
}

export function marchTargets(game,city){
  const choices=game.expeditionTargets(city).map(target=>{
    const plan=recommendMarch(game,city,target);
    const hostileRoads=game.adjacent(target).filter(t=>t.owner && t.owner!==game.player && !isProtected(game,game.player,t.owner)).length;
    return {...marchVerdict(game,city,target,plan),hostileRoads};
  });
  // Rotate reconnaissance before revisiting the same road. Recent reports of
  // a strong garrison are poor uses of another order when other roads are open.
  const stamp=row=>(row.intel?.year??0)*12+(row.intel?.month??0);
  return choices.sort((a,b)=>a.priority-b.priority ||
    (a.action==='scout'?Number(!!b.support)-Number(!!a.support) || stamp(a)-stamp(b):0) ||
    a.hostileRoads-b.hostileRoads ||
    (a.current && b.current?a.intel.totalTroops-b.intel.totalTroops:0));
}
