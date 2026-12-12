import { compareOfficerNames } from './OfficerRosterOrder.js';

export const BANQUET_COST = 100;
export const BANQUET_STAMINA = 50;
export const DOMESTIC_ROUTINE_ORDERS = ['farm', 'trade', 'search'];
const MINIMUM_GOLD_RESERVE = 50;
const developmentFields = { farm: 'farming', trade: 'commerce' };

export function planDomesticDelegation(game, city, rules) {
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
    member.stamina = Math.min(100, member.stamina + BANQUET_STAMINA);
  };
  const assign = (type, member) => {
    reserve(type, member, rules[type].money);
    standby.splice(standby.indexOf(member), 1);
  };
  const hadDisaster = Boolean(city.calamity || city.famine);
  let untreated = hadDisaster;
  if (untreated && remaining >= rules.govern.money) {
    const inReverseRank = [...standby].reverse();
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

  const month = game.state.month;
  const monthsUntilHarvest = month < 6 ? 6 - month : month < 10 ? 10 - month : 18 - month;
  const lowFood = city.food < game.garrisonFoodConsumption(city) * monthsUntilHarvest;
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
    const candidates = type === 'farm' ? standby : [...standby].reverse();
    const member = candidates.find(candidate => candidate.stamina >= stamina) || restOne(money);
    if (!member) return;
    assign(type, member);
    if (type === 'farm') recordDevelopment(type, member);
  };

  if (lowFood && canDevelop('farm')) assignPriority('farm');
  if (city.loyalty < 50) assignPriority('patrol');
  if (!hadDisaster && city.disaster < 40) assignPriority('govern');

  for (const member of standby) {
    if (remaining < BANQUET_COST) break;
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
