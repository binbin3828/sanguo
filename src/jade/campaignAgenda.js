import { reinforcementPlan } from '../game/Reinforcement.js';
import { grainWatch } from '../game/FrontSupply.js';
import { convoyRoute } from '../game/Convoy.js';
import { isFront } from '../game/Governance.js';
import { delegatedSteward } from '../game/DomesticDelegation.js';
import { activeBranch, branchOptions, branchError, BRANCH_LEVEL } from '../game/ArmyBranches.js';
import { audience, displaced, offers } from '../game/Captivity.js';
import { leads, checkLead } from '../game/Discovery.js';
import { foreignOffice, relation } from '../game/Diplomacy.js';
import { monthIndex } from '../game/Recovery.js';
import { campaignFronts } from '../game/BattleFronts.js';

// A projection of the playable position, never a second set of saved tasks.
// Exposed cargo is deliberately not counted as safe stock by grainWatch.
export function foodRisk(game,city) {
  const watch=grainWatch(game,city);
  const defense=isFront(game,city) && watch.shortDefense;
  const shortage=watch.needed>0;
  const gap=defense ? watch.gap : watch.needed;
  const urgent=defense || (shortage && game.nextFoodLedger(city).forecast<=0);
  const additional=Math.max(0,gap-watch.uncertain);
  return {...watch,defense,shortage,gap,additional,urgent};
}

export function exchangeDefault(game,city,direction) {
  const max=game.exchangeLimit(city,direction);
  if(!max)return 0;
  if(direction==='buy' && game.state.ruleset==='baye2'){
    const {gap}=foodRisk(game,city);
    if(gap)return Math.min(max,gap);
  }
  return Math.max(1,Math.floor(max/2));
}

export function campaignAgenda(game) {
  const rows=[];
  for(const city of game.ownedCities()){
    const watch=foodRisk(game,city);
    if(watch.shortage || watch.defense)rows.push({
      key:'food:'+city.id,kind:'food',city,watch,urgent:watch.urgent,priority:watch.urgent?0:4
    });
    if(city.calamity || city.famine){
      const steward=delegatedSteward(game,city);
      rows.push({key:'disaster:'+city.id,kind:'disaster',city,steward,urgent:!steward,priority:steward?6:2});
    }
  }
  if(game.state.diplomacy){
    for(const letter of foreignOffice(game,{publicOnly:true}).inbox){
      if(letter.to!==game.player || letter.until<=monthIndex(game.state) ||
        !game.cities.some(c=>c.owner===letter.from))continue;
      rows.push({key:'letter:'+letter.id,kind:'letter',letter,urgent:letter.left<=1,priority:letter.left<=1?1:3});
    }
  }
  return rows.sort((a,b)=>a.priority-b.priority || (a.letter?.left||0)-(b.letter?.left||0));
}

export function affiliation(game,city) {
  if(city.owner===game.player)return '我方';
  if(!city.owner)return '无主';
  const pact=relation(game,game.player,city.owner).treaty;
  return pact ? pact.kind==='alliance'?'同盟':'停战' : '敌城';
}

// An army stays on the origin's payroll until settlement but is already
// absent from the garrison. Use this count everywhere the UI says 驻将.
export function stationedOfficers(game,city) {
  return game.generals(city.id).filter(g=>!game.onExpedition(g.id));
}

export function canPromote(game,g) {
  return g.owner===game.player && g.level>=BRANCH_LEVEL && !activeBranch(g) &&
    !branchError(game,g,branchOptions(g.armsType)[0]);
}

export function captiveDelay(game,person) {
  return (game.state.ruleset==='baye2' && audience(game,person).reason) ||
    (game.orders.some(o=>o.type==='surrender' && o.targetId===person.id && !o.resolved) ? '已有待结算的招降政令' : '');
}

export function personnelReview(game,city) {
  const people=stationedOfficers(game,city);
  const promotions=people.filter(g=>canPromote(game,g));
  const captives=city.generals.filter(g=>g.status==='captive');
  const willing=captives.filter(g=>!captiveDelay(game,g));
  const officers=willing.length && !city.acted ? game.availableGenerals(city.id,'surrender') : [];
  const count=officers.length ? willing.length : 0;
  const chance=count ? Math.max(...willing.map(p=>Math.max(...officers.map(g=>game.surrenderChance(g,p))))) : 0;
  return {promotions,captives,willing,count,chance};
}

export function availableReinforcements(game,city) {
  return city.troops>0 ? game.distributionPlan(city.id).assigned : 0;
}

export function cityTreasureCounts(city) {
  const stored = city.items.filter(item => item.found).length;
  const captured = city.generals.reduce((n,person) =>
    n + (person.status === 'captive' ? person.equipment.length : 0), 0);
  return { stored, captured, total: stored + captured };
}

// The map and city picker show known holdings, even when no officer is free.
// The actionable list below additionally checks orders and available officers.
export function cityTasks(game,city) {
  const known=leads(city);
  const talent=known.filter(l=>l.kind==='talent').length;
  const review=personnelReview(game,city);
  const items=cityTreasureCounts(city);
  const counts={
    talent, treasure:known.length-talent, items:items.total,
    captives:review.count, promotion:review.promotions.length, distribution:availableReinforcements(game,city)
  };
  return {known,review,items,counts};
}

// Run the cross-city checks only when the player opens a review.
export function monthOpportunities(game,preferredId) {
  if(game.state.ruleset!=='baye2')return [];
  const tasks=[];
  const cities=game.ownedCities().slice().sort((a,b)=>Number(b.id===preferredId)-Number(a.id===preferredId));
  const add=(city,kind,title,detail,action,person=null)=>{
    tasks.push({city,kind,title,detail,action,person,key:kind+':'+city.id+(person?':'+person.id:'')});
  };
  const lost=displaced(game);
  if(lost.length){
    const sources=cities.filter(c=>game.availableGenerals(c.id,'surrender').length);
    const ready=sources.find(c=>lost.some(p=>offers(game,c,p).some(o=>!o.reason)));
    const city=ready || sources[0] || cities[0];
    if(city)add(city,'rescue',`我方被俘 ${lost.length} 人`,
      ready?`从${city.name}派使，归将留在本城`:sources.length?'暂不满足交换条件':'暂无待命使者',ready?'去迎回':'查条件');
  }
  for(const city of cities){
    const {promotions,captives,count,chance}=personnelReview(game,city);
    if(count)add(city,'captives',`可劝降 ${count} 人`,`在押 ${captives.length} 人 · 单将最高 ${chance}%`,'去招降');
    const assigned=availableReinforcements(game,city);
    const planned=assigned ? reinforcementPlan(game,city).reduce((sum,r)=>sum+r.amount,0) : 0;
    if(assigned>planned)add(city,'distribution',`可补 ${assigned.toLocaleString('zh-CN')} 兵`,
      planned ? `已安排自动补兵 ${planned.toLocaleString('zh-CN')} 人` : `后备兵 ${city.troops.toLocaleString('zh-CN')} 人`,'去配兵');
    if(promotions.length)add(city,'promotion',`${promotions.length} 将可进阶`,`${promotions[0].name} · 选择兵种路线`,'去进阶',promotions[0]);
    const known=leads(city);
    if(!city.acted && known.length && !game.treasureInvestigator(city)){
      const actors=game.availableGenerals(city.id,'investigate');
      const ready=known.filter(l=>actors.some(g=>!checkLead(game,city,l,g)));
      if(ready.length){
        const talent=ready.filter(l=>l.kind==='talent').length;
        const kind=talent===ready.length?'人才':talent?'人才与宝物':'宝物';
        add(city,'search',`${kind}线索 · ${ready.length} 条`,ready[0].name+' · 本月可追查一条','去寻访');
      }
    }
    const stored=city.items.filter(item=>item.found && game.awardableItem(city.id,item.id)).length;
    const gear=captives.reduce((n,p)=>n+(game.orderFor(p.id)?0:p.equipment.length),0);
    if(!city.acted && (stored || gear))add(city,'items','宝物待安排',
      [stored && `可赏赐 ${stored} 件`,gear && `俘虏携带 ${gear} 件`].filter(Boolean).join(' · '),'看道具');
  }
  // Numerous reserve garrisons should not bury rarer decisions.
  return tasks.sort((a,b)=>Number(a.kind==='distribution')-Number(b.kind==='distribution'));
}

export const taskChapters = {
  talent:'domestic',treasure:'domestic',items:'personnel',
  captives:'personnel',promotion:'personnel',distribution:'military'
};
export const cityFilters = {
  owned:'己城',ready:'待命',disaster:'灾情',short:'缺粮',front:'前线',manual:'未托管',
  talent:'人才线索',treasure:'宝物线索',items:'城中宝物',captives:'可招降',promotion:'可进阶',distribution:'待配兵'
};
export function citySequence(game,filter,counts=city=>cityTasks(game,city).counts) {
  if(Object.hasOwn(taskChapters,filter))return game.ownedCities().filter(c=>counts(c)[filter]>0);
  const match={
    ready:c=>game.availableCount(c.id)>0,
    disaster:c=>c.calamity || c.famine,
    short:c=>{const w=foodRisk(game,c);return w.shortage || w.defense;},
    front:c=>isFront(game,c),
    manual:c=>!game.domesticDelegationEnabled(c.id) || c.domesticDelegation?.paused
  };
  return game.ownedCities().filter(match[filter] || (()=>true));
}

// Roads also describe geography and exposure. An invitation reserves a
// destination for this month only, without changing borders or scout range.
export function marchesTo(game,target) {
  return game.orders.filter(o=>o.type==='battle' && !o.resolved && o.owner===game.player && o.targetId===target.id);
}
export function marchDestinations(game,source) {
  return game.expeditionTargets(source).filter(target=>!marchesTo(game,target).some(o=>o.invited));
}
export function marchOrigins(game,target,executorReason) {
  if(target.owner===game.player)return [];
  const reserved=marchesTo(game,target).some(o=>o.invited);
  return game.ownedCities().filter(c=>game.expeditionTargets(c).includes(target)).map(city=>{
    const generals=game.availableGenerals(city.id,'battle');
    const reason=reserved?'已有邀军令，盟军占用合围名额':
      executorReason(game,city,'battle') || (!city.food?'粮草不足':'');
    return {city,generals,reason,route:campaignFronts[target.name]?.roads[city.name]};
  }).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason) || b.generals.length-a.generals.length);
}

// Manual shipments use the normal transport reachability and escort rules.
// A suggestion reserves one grain through harvest; the player may edit it.
function grainOffer(game,city,watch) {
  const spare=Math.min(city.food,Math.max(0,game.foodOutlook(city).minimum-1));
  return {spare,relief:Math.min(spare,watch.additional)};
}

export function setTransportTarget(game,draft,target) {
  if(draft.targetId===target.id)return;
  // 先选好金、兵再选城时不附带粮食。手动设为零也必须保留。
  if(draft.targetId==null && (draft.money || draft.troops))draft.foodManual=true;
  if(!draft.foodManual && game.state.ruleset==='baye2'){
    draft.food=grainOffer(game,game.city(draft.cityId),foodRisk(game,target)).relief;
  }
  draft.targetId=target.id;
}

export function supplyOrigins(game,target,executorReason) {
  if(target.owner!==game.player)return [];
  const watch=foodRisk(game,target);
  return game.ownedCities().filter(c=>c!==target && game.transportTargets(c.id).some(t=>t.city.id===target.id))
    .map(city=>{
      const route=convoyRoute(game,city.id,target.id);
      const reason=!route?'道路不通':!city.food?'没有存粮':executorReason(game,city,'transport');
      const {spare,relief}=grainOffer(game,city,watch);
      const amount=watch.gap ? relief : Math.ceil(spare/2);
      return {city,route,reason,spare,amount};
    }).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason) || b.amount-a.amount ||
      (a.route?.risk||0)-(b.route?.risk||0) || b.city.food-a.city.food);
}

export function monthlyInstructions(game) {
  const delegated = new Map(game.domesticDelegationPlans().map(p=>[p.cityId,p]));
  const plans = [], support = [];
  let availableCount=0;
  for (const city of game.ownedCities()) {
    const plan = delegated.get(city.id);
    const issued = game.orders.filter(o=>!o.ai && o.cityId===city.id);
    const orders = (plan?.orders || []).filter(o=>o.type!=='banquet');
    const banquets = (plan?.orders || []).filter(o=>o.type==='banquet');
    const troops = reinforcementPlan(game,city).map(({person,amount})=>({id:person.id,name:person.name,amount}));
    if (troops.length || banquets.length) support.push({cityName:city.name,troops,banquets});
    const assigned = new Set(orders.map(o=>o.personId));
    const available = new Set(game.availableGenerals(city.id).map(p=>p.id));
    const idleNames=[],inactiveNames=[];
    for(const person of game.generals(city.id)){
      if(game.orderFor(person.id) || assigned.has(person.id))continue;
      (available.has(person.id)?idleNames:inactiveNames).push(person.name);
    }
    availableCount+=idleNames.length;
    if (plan || issued.length || idleNames.length || inactiveNames.length) plans.push({
      cityId:city.id, cityName:city.name, ...plan, issued, orders, idleNames, inactiveNames,
      inactiveReason:city.acted?'本月不可接令':'体力不足',
      cost:orders.reduce((sum,o)=>sum+o.cost,0),
      banquetCost:banquets.reduce((sum,o)=>sum+o.cost,0)
    });
  }
  // Keep order execution unchanged. In the review, surface unresolved
  // shortages and disasters first, then interrupted relief routes.
  const priority=p=>p.untreated||p.foodWarning?0:p.reliefReason?1:2;
  plans.sort((a,b)=>priority(a)-priority(b));
  return {plans,support,availableCount};
}

export function orderCounts(game){
  const orders=game.orders.filter(o=>!o.ai);
  const due=orders.filter(o=>!o.resolved);
  return {
    total:orders.length,complete:orders.length-due.length,due:due.length,
    marches:due.filter(o=>o.type==='battle').length,
    convoys:due.filter(o=>o.type==='transport').length
  };
}

export function monthApproval(game,plans,agenda) {
  const {year,month}=game.state;
  return JSON.stringify([year,month,game.player,game.orders.filter(o=>!o.ai),plans,
    agenda.map(r=>[r.key,r.urgent,r.watch?.gap,r.letter?.reason]),
    game.ownedCities().map(c=>[c.id,c.food,c.money,c.troops,game.availableCount(c.id)])]);
}
