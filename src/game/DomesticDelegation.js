import { inquiryGain, leads, checkLead, searchMerit, searchReason } from './Discovery.js';
import { planRelief } from './Convoy.js';
import { commandOf, civicBonus } from './Cultivation.js';
import { governanceSettings, planLevy, levyOfficers, splitLevy } from './Governance.js';
import { compareOfficerNames } from './OfficerRosterOrder.js';

export const BANQUET_COST = 100;
export const BANQUET_STAMINA = 40;
export const DOMESTIC_ROUTINE_ORDERS = ['farm', 'trade', 'search'];
const MINIMUM_GOLD_RESERVE = 50;
const developmentFields = { farm: 'farming', trade: 'commerce' };

function unassigned(game,city){
  return city.acted ? [] : game.generals(city.id)
    .filter(person => !game.orderFor(person.id))
    .sort((a, b) => game.intelligence(b) - game.intelligence(a) || compareOfficerNames(a, b))
    .map(person => ({ person, stamina: person.stamina }));
}

// Disaster relief always runs first. The agenda can check that one order
// without simulating every city's levy, convoy and development plans.
function reliefSteward(game,city,rules,standby){
  if(city.money<rules.govern.money)return;
  const candidates=[...standby].reverse();
  if(game.state.ruleset==='baye2')candidates.sort((a,b)=>commandOf(b.person)-commandOf(a.person));
  const ready=candidates.find(member=>member.stamina>=rules.govern.stamina);
  if(ready || city.money<BANQUET_COST+rules.govern.money)return ready;
  return candidates.find(member=>!game.treatTargetReason(city,member.person));
}

export function delegatedSteward(game,city){
  if(!city.domesticDelegation?.enabled || city.domesticDelegation.paused || !(city.calamity||city.famine))return;
  return reliefSteward(game,city,game.rules,unassigned(game,city))?.person;
}

export function planDomesticDelegation(game, city, rules, settings = governanceSettings(city), committed = new Map()) {
  const civil = settings.enabled;
  let remaining = city.money;
  const orders = [];
  const standby = unassigned(game,city);
  const reserve = (type, member, cost) => {
    orders.push({ type, personId: member.person.id, personName: member.person.name, cost });
    remaining -= cost;
  };
  const banquet = member => {
    reserve('banquet', member, BANQUET_COST);
    member.stamina = Math.min(100, member.stamina + (game.state.ruleset==='baye2'?BANQUET_STAMINA:50));
  };
  const assign = (type, member) => {
    reserve(type, member, rules[type].money);
    standby.splice(standby.indexOf(member), 1);
  };
  const hadDisaster = civil && Boolean(city.calamity || city.famine);
  let untreated = hadDisaster;
  if (untreated) {
    const steward=reliefSteward(game,city,rules,standby);
    if (steward) {
      if(steward.stamina<rules.govern.stamina)banquet(steward);
      assign('govern', steward);
      untreated = false;
    }
  }

  // Emergency relief can use the city's treasury. Routine orders leave at least half in reserve.
  const goldReserve = Math.max(MINIMUM_GOLD_RESERVE, Math.ceil(city.money / 2));
  remaining = Math.max(0, remaining - goldReserve);

  const lowFood = game.foodOutlook(city).needed > 0;
  const projected = { farming: city.farming, commerce: city.commerce };
  const canDevelop = type => remaining >= rules[type].money &&
    projected[developmentFields[type]] < city[`${developmentFields[type]}Limit`];
  const recordDevelopment = (type, member) => {
    // The maximum possible gain keeps every previewed development order legal even with a high roll.
    projected[developmentFields[type]] += game.developmentGain(member.person, 5);
  };
  const needsRest = member => member.stamina < rules.search.stamina && !game.treatTargetReason(city, member.person);
  const restOne = (reservedCost = 0) => {
    if (remaining < BANQUET_COST + reservedCost) return;
    const member = standby.find(needsRest);
    if (!member) return;
    banquet(member);
    return member;
  };
  const assignPriority = type => {
    const { money, stamina } = rules[type];
    if (remaining < money) return;
    const candidates = type === 'farm' ? [...standby] : [...standby].reverse();
    if(modern)candidates.sort((a,b)=>type==='farm'?game.developmentGain(b.person,5)-game.developmentGain(a.person,5):
      commandOf(b.person)-commandOf(a.person));
    const member = candidates.find(candidate => candidate.stamina >= stamina) || restOne(money);
    if (!member) return;
    assign(type, member);
    if (type === 'farm') recordDevelopment(type, member);
  };

  const modern=game.state.ruleset==='baye2';
  const direction=settings.policy==='talent' ? settings.treasures?'treasure':'talent' : 'balanced';
  let canSearch=modern && civil && !searchReason(game,city,direction);
  const assignedInvestigation=modern && game.treasureInvestigator(city);
  if(modern && !assignedInvestigation) {
    const track=city.tracking;
    const pending=leads(city).filter(l=>track ? !track.paused && track.id===l.id : civil);
    for(const lead of pending) {
      const eligible=standby.filter(m=>(!track || track.actor===m.person.id) && !checkLead(game,city,lead,m.person));
      eligible.sort((a,b)=>inquiryGain(game,b.person,lead)-inquiryGain(game,a.person,lead));
      const scout=eligible.find(m=>m.stamina>=rules.investigate.stamina) ||
        (civil && remaining>=BANQUET_COST && eligible.find(needsRest));
      if(!scout) continue;
      if(scout.stamina<rules.investigate.stamina) banquet(scout);
      assign('investigate',scout);
      Object.assign(orders.at(-1),{targetId:lead.id,targetName:lead.name});
      break;
    }
  }

  if (civil && lowFood && canDevelop('farm')) assignPriority('farm');
  if (civil && city.loyalty < 50) assignPriority('patrol');
  // An explicit treasure policy gets one search before preventive work and recruitment.
  // Keep disaster relief, food shortages, civic unrest, and existing investigations ahead.
  const bestSearcher=members=>{
    const scores=new Map(members.map(m=>[m,searchMerit(game,city,m.person,direction).score]));
    return members.sort((a,b)=>scores.get(b)-scores.get(a) ||
      game.intelligence(b.person)-game.intelligence(a.person) || compareOfficerNames(a.person,b.person))[0];
  };
  const preferredSearcher=direction==='treasure' && canSearch && !untreated && !lowFood &&
    !assignedInvestigation && !orders.some(order=>order.type==='investigate') &&
    bestSearcher(standby.filter(member=>member.stamina>=rules.search.stamina));
  if(preferredSearcher) {
    assign('search',preferredSearcher);
    orders.at(-1).direction=direction;
    canSearch=false;
  }
  if (civil && !hadDisaster && city.disaster < (settings.policy === 'frontier' ? 65 : 40)) assignPriority('govern');

  if (modern) {
    const {policy} = settings;
    let cursor = city.domesticDelegation?.cursor ?? city.councilCursor ?? 0;

    let levyReason = '';
    let recruits=0;
    if (settings.recruit) {
      const ready=standby.filter(m=>m.stamina>=rules.recruit.stamina).length;
      const deployed=game.orders.some(o=>o.type==='battle' && o.cityId===city.id && !o.resolved);
      const frontier=policy==='frontier' && !deployed && game.totalTroops(city)<2200;
      const limit=ready<3 ? 1 : Math.min(ready<5?2:3,settings.rivalLevyLimit ?? (policy==='military'||frontier?2:1));
      const {members,amount,blocked}=planLevy(game,city,standby,remaining,rules.recruit.stamina,limit);
      if(blocked) levyReason=blocked;
      else {
        recruits=amount;
        splitLevy(amount,levyOfficers(city,amount)).forEach((share,i)=>{
          const member=members[i];
          reserve('recruit',member,share/10);
          orders.at(-1).amount=share;
          standby.splice(standby.indexOf(member),1);
        });
      }
    }
    let reliefReason='', sent=0;
    if(settings.routeId!=null) {
      const {escort,amount,target,reason}=planRelief(game,city,settings,standby,committed,recruits);
      if(escort) {
        assign('transport',escort);
        sent=amount;
        Object.assign(orders.at(-1),{targetId:target.id,targetName:target.name,food:amount});
      } else reliefReason=reason||'';
    }
    const outlook = game.foodOutlook(city,city.food-sent,recruits);
    const cycles = {
      balanced:['search','farm','search','trade'],
      farming:outlook.safeMonths < 12 ? ['farm','farm','search','farm'] : ['trade','farm','search','trade'],
      commerce:['trade','trade','search','trade'],
      military:['trade','farm','trade','search'],
      talent:['search','search','search','search'],
      frontier:outlook.safeMonths < 12 ? ['farm','search','farm','trade'] : ['search','farm','search','trade']
    };
    const cycle = cycles[policy];
    if(preferredSearcher) cursor=(cursor+1)%cycle.length;
    // Keep an explicit search policy first. Otherwise try affordable work
    // with current stamina before reserving both a banquet and the order.
    const routineOrder=(types,rest=false)=>{
      for(const type of types){
        if(type==='search' ? !canSearch : !canDevelop(type))continue;
        if(rest && remaining<BANQUET_COST+rules[type].money)continue;
        const candidates=standby.filter(m=>rest?needsRest(m):m.stamina>=rules[type].stamina);
        if(candidates.length)return {type,candidates};
      }
    };
    const developmentScore=p=>game.developmentGain(p,5)+Math.min(civicBonus(p),100-city.loyalty)*3;
    while (civil && standby.length) {
      const preferred = cycle[cursor];
      const types=[preferred,...DOMESTIC_ROUTINE_ORDERS.filter(type=>type!==preferred)];
      const searchFirst=policy==='talent' && canSearch;
      const order=(searchFirst && (routineOrder(['search']) || routineOrder(['search'],true))) ||
        routineOrder(types) || routineOrder(types,true);
      if(!order)break;
      const {type,candidates}=order;
      const member=type==='search'?bestSearcher(candidates):candidates.sort((a,b)=>
        developmentScore(b.person)-developmentScore(a.person) || compareOfficerNames(a.person,b.person))[0];
      if(member.stamina<rules[type].stamina)banquet(member);
      assign(type,member);
      if (type !== 'search') recordDevelopment(type,member);
      else { canSearch=false; orders.at(-1).direction=direction; }
      cursor = (cursor+1)%cycle.length;
    }
    const cost = orders.reduce((sum,o)=>sum+o.cost,0);
    return {cityId:city.id,cityName:city.name,orders,policy,civil,idle:civil?standby.length:0,untreated,cursor,cost,levyReason,recruits,
      reliefReason,balance:city.money-cost,foodWarning:outlook.needed>0,shortage:outlook.needed};
  }

  for (const member of standby) {
    if (!civil || remaining < BANQUET_COST) break;
    if (needsRest(member)) banquet(member);
  }
  const routine = DOMESTIC_ROUTINE_ORDERS;
  let nextIndex = Math.max(0, routine.indexOf(city.domesticDelegation.nextDevelopment));
  const ready = standby.filter(member => member.stamina >= rules.search.stamina);
  const [searcher, ...remainingReady] = ready;
  if (searcher) {
    reserve('search', searcher, rules.search.money);
    if (routine[nextIndex] === 'search') nextIndex = 0;
  }
  for (const member of remainingReady) {
    const canFarm = canDevelop('farm');
    const canTrade = canDevelop('trade');
    const rotation = [...routine.slice(nextIndex), ...routine.slice(0, nextIndex)];
    const type = rotation.find(order => order === 'search' || (order === 'farm' ? canFarm : canTrade));
    reserve(type, member, rules[type].money);
    if (type !== 'search') recordDevelopment(type, member);
    // Free searches can use spare orders while both development options are blocked.
    if (type === routine[nextIndex] || canFarm || canTrade) {
      nextIndex = (routine.indexOf(type) + 1) % routine.length;
    }
  }

  return {
    cityId: city.id, cityName: city.name, orders, idle: standby.length - ready.length, untreated,
    nextDevelopment: routine[nextIndex],
    cost: orders.reduce((sum, order) => sum + order.cost, 0),
    foodWarning: city.food + game.monthlyFoodBalance(city) <= 0
  };
}
