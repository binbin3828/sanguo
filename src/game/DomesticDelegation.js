import { inquiryGain, leads, checkLead, searchReason } from './Discovery.js';
import { planRelief } from './Convoy.js';
import { commandOf, civicBonus } from './Cultivation.js';
import { governanceSettings, planLevy } from './Governance.js';
import { compareOfficerNames } from './OfficerRosterOrder.js';

export const BANQUET_COST = 100;
export const BANQUET_STAMINA = 40;
export const DOMESTIC_ROUTINE_ORDERS = ['farm', 'trade', 'search'];
const MINIMUM_GOLD_RESERVE = 50;
const developmentFields = { farm: 'farming', trade: 'commerce' };

export function planDomesticDelegation(game, city, rules, settings = governanceSettings(city), committed = new Map()) {
  const civil = settings.enabled;
  let remaining = city.money;
  const orders = [];
  const standby = city.acted ? [] : game.generals(city.id)
    .filter(person => !game.orderFor(person.id))
    .sort((a, b) => game.intelligence(b) - game.intelligence(a) || compareOfficerNames(a, b))
    .map(person => ({ person, stamina: person.stamina }));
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
  if (untreated && remaining >= rules.govern.money) {
    const inReverseRank = [...standby].reverse();
    if(game.state.ruleset==='baye2')inReverseRank.sort((a,b)=>commandOf(b.person)-commandOf(a.person));
    let steward = inReverseRank.find(member => member.stamina >= rules.govern.stamina);
    if (!steward && remaining >= BANQUET_COST + rules.govern.money) {
      steward = inReverseRank.find(member => !game.treatTargetReason(city, member.person));
      if (steward) banquet(steward);
    }
    if (steward) {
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
  const preferredSearcher=direction==='treasure' && canSearch && !untreated && !lowFood &&
    !assignedInvestigation && !orders.some(order=>order.type==='investigate') &&
    standby.find(member=>member.stamina>=rules.search.stamina);
  if(preferredSearcher) {
    assign('search',preferredSearcher);
    orders.at(-1).direction=direction;
    canSearch=false;
  }
  if (civil && !hadDisaster && city.disaster < (settings.policy === 'frontier' ? 65 : 40)) assignPriority('govern');

  for (const member of standby) {
    if (!civil || remaining < BANQUET_COST) break;
    if(modern && !canDevelop('farm') && !canDevelop('trade') &&
      (!canSearch || standby.some(m=>m.stamina>=rules.search.stamina))) break;
    if (needsRest(member)) banquet(member);
  }
  if (game.state.ruleset === 'baye2') {
    const {policy} = settings;
    let cursor = city.domesticDelegation?.cursor ?? city.councilCursor ?? 0;

    let levyReason = '';
    if (settings.recruit) {
      const {member,amount,blocked} = planLevy(game,city,standby,remaining,rules.recruit.stamina);
      if (member) {
        reserve('recruit',member,amount/10);
        orders.at(-1).amount = amount;
        standby.splice(standby.indexOf(member),1);
      } else levyReason = blocked;
    }
    const recruits=orders.find(o=>o.type==='recruit')?.amount || 0;
    let reliefReason='', sent=0;
    if(settings.routeId!=null) {
      const {escort,amount,target,reason}=planRelief(game,city,settings.routeId,standby,committed,recruits);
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
    const ready = standby.filter(m=>civil && m.stamina>=rules.search.stamina);
    let idle = civil ? standby.length - ready.length : 0;
    while (ready.length) {
      const preferred = cycle[cursor];
      const type = (preferred==='search' ? canSearch : canDevelop(preferred)) ? preferred :
        canDevelop('farm') ? 'farm' : canDevelop('trade') ? 'trade' : canSearch ? 'search' : null;
      if(!type) { idle+=ready.length; break; }
      const score = p => type !== 'search' ? game.developmentGain(p,5)+Math.min(civicBonus(p),100-city.loyalty)*3 :
        policy === 'talent' && !settings.treasures ? game.persuasion(p) : game.intelligence(p);
      ready.sort((a,b)=>score(b.person)-score(a.person) || compareOfficerNames(a.person,b.person));
      const member = ready.shift();
      reserve(type,member,rules[type].money);
      if (type !== 'search') recordDevelopment(type,member);
      else { canSearch=false; orders.at(-1).direction=direction; }
      cursor = (cursor+1)%cycle.length;
    }
    const cost = orders.reduce((sum,o)=>sum+o.cost,0);
    return {cityId:city.id,cityName:city.name,orders,policy,civil,idle,untreated,cursor,cost,levyReason,
      reliefReason,balance:city.money-cost,foodWarning:outlook.needed>0,shortage:outlook.needed};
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
