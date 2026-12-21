import { isProtected } from './Treaties.js';
import { commandOf } from './Cultivation.js';

// Prefer a longer inland road to an exposed crossing. Both planner and
// settlement select the least exposed route, breaking ties by distance.
export function convoyRoute(game,from,to,escort) {
  const source=game.city(from), target=game.city(to);
  if (!source || !target || source===target || source.owner!==game.player || target.owner!==game.player) return null;
  const danger=c=>Number(game.adjacent(c).some(n=>n.owner && n.owner!==game.player && !isProtected(game,game.player,n.owner)));
  const queue=[{city:source,road:[source.id],fronts:danger(source)}], seen=new Set();
  while(queue.length) {
    queue.sort((a,b)=>a.fronts-b.fronts || a.road.length-b.road.length || a.city.id-b.city.id);
    const {city,road,fronts}=queue.shift();
    if (seen.has(city.id)) continue;
    seen.add(city.id);
    if(city===target) {
      const skill=escort ? Math.min(100,Math.max(0,commandOf(escort))) : 0;
      // Only the dispatching depot supplies an escort. Intermediate cities
      // cannot compound its benefits, even when a delivery changes course.
      const exposed=fronts ? Math.max(5,Math.min(35,14+5*fronts)-Math.floor(skill/8)) : 0;
      const risk=Math.max(0,exposed-game.localBenefit(source,'risk'));
      const loss=risk ? Math.max(0,40-Math.floor(skill/5)-game.localBenefit(source,'loss')) : 0;
      return {road,risk,loss};
    }
    for(const next of game.adjacent(city)) if(next.owner===game.player && !seen.has(next.id))
      queue.push({city:next,road:[...road,next.id],fronts:fronts+danger(next)});
  }
  return null;
}

const resources=['food','money','troops'];
export const convoyLoss=(cargo,percent)=>Object.fromEntries(resources.map(key=>[key,Math.floor(cargo[key]*percent/100)]));

export function incomingSupplies(game,city) {
  const incoming={food:0, troops:0, reserve:0, uncertain:0};
  if(game.state.ruleset!=='baye2' || city.owner!==game.player) return incoming;
  for(const order of game.orders) {
    if (order.resolved || order.targetId!==city.id || (order.ai && order.owner!==game.player)) continue;
    if(order.type==='move' && order.traveler?.owner===game.player) incoming.troops+=order.traveler.troops;
    if(order.type!=='transport' || !order.convoy) continue;
    incoming.troops+=order.cargo.troops;
    incoming.reserve+=order.cargo.troops;
    if (order.convoy.risk) incoming.uncertain+=order.cargo.food;
    else incoming.food+=order.cargo.food;
  }
  return incoming;
}

// Automatic convoys only cover a named ally's shortage. Other convoys
// already budgeted this month cannot be forwarded or requested twice.
export function planRelief(game,city,to,available,committed,recruits) {
  const target=game.city(to);
  const route=convoyRoute(game,city.id,to);
  if(!route || route.risk) return {reason:'沿途有变，暂停输送'};
  if(city.famine || city.calamity) return {reason:'本城救灾优先'};
  const gap=game.foodOutlook(target).needed-(committed.get(to)||0);
  if(gap<=0) return {};
  const escort=available.slice().reverse().find(m=>m.stamina>=game.rules.transport.stamina);
  if(!escort) return {reason:'无可押送武将'};
  const upkeep=game.garrisonFoodConsumption(city,game.totalTroops(city)+recruits);
  const spare=game.foodOutlook(city,city.food-incomingSupplies(game,city).food,recruits).minimum;
  const amount=Math.min(gap,Math.floor(city.food/2),spare-1-upkeep);
  if(amount<=0)return {reason:'本城无余粮'};
  committed.set(to,(committed.get(to)||0)+amount);
  return {escort,amount,target};
}

export function deliverConvoy(game,order) {
  if(order.resolved) throw Error('输送已经结算');
  const source=game.city(order.cityId), target=game.city(order.targetId);
  const escort=source?.generals.find(p=>p.id===order.personId && p.status==='active' && p.owner===game.player);
  const route=escort && convoyRoute(game,order.cityId,order.targetId,escort);
  const planned=order.convoy || route;
  const returning=!route || route.risk>planned.risk || route.loss>planned.loss;
  const destination=returning ? (planned?.road || [order.cityId,order.targetId]).map(id=>game.city(id)).find(c=>c?.owner===game.player) : target;
  const raided=!returning && route.risk>0 && game.roll(100)<route.risk;
  const lost=convoyLoss(order.cargo,!destination?100:raided?route.loss:0);
  const delivered={};
  for(const key of resources) {
    delivered[key]=order.cargo[key]-lost[key];
    if(destination) destination[key]+=delivered[key];
  }
  order.resolved=true;
  const changed=route && route.road.join(',')!==planned.road.join(',');
  const summary=!destination?'沿途城池尽失，辎重失散。':returning?`道路有变，改送${destination.name}保管。`:
    raided?`途中遇劫，余部已抵${destination.name}。`:`${changed?'改道后':''}平安抵达${destination.name}。`;
  return {summary,delivered,lost,status:!destination?'failure':raided||returning?'warning':'success'};
}
