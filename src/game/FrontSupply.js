import {battleFoodConsumption,MAX_BATTLE_GENERALS} from './BattleCore.js';
import {convoyRoute,incomingSupplies} from './Convoy.js';
import {isFront} from './Governance.js';

// A one-month request for real transport orders. Unlike a standing route,
// a supply column going to an exposed city always needs player confirmation.
export const campaignRounds=24;
function demand(game,city){
  const incoming=incomingSupplies(game,city);
  const troops=game.generals(city.id).filter(p=>!game.onExpedition(p.id)).map(p=>p.troops);
  for(const o of game.orders){
    if(!o.resolved && o.type==='move' && o.targetId===city.id && o.traveler?.owner===game.player)
      troops.push(o.traveler.troops);
  }
  const army=troops.sort((a,b)=>b-a).slice(0,MAX_BATTLE_GENERALS).reduce((sum,n)=>sum+n,0);
  const reserve=army?battleFoodConsumption(army)*campaignRounds+1:0;
  const {minimum}=game.foodOutlook(city);
  // Cover the garrison through harvest and earmark a sortie from current stocks.
  // Count exposed convoys once for planning, never as guaranteed deliveries.
  const transit=incoming.food+incoming.uncertain;
  const garrison=1+Math.max(0,city.food+incoming.food-minimum);
  const need=Math.max(0,garrison+reserve-city.food-transit);
  return {id:city.id,name:city.name,stock:city.food,transit,garrison,reserve,need,urgent:minimum<=0,columns:[]};
}

function donor(game,city){
  const d=city.domesticDelegation;
  if(city.calamity || city.famine || d?.paused || d?.routeId!=null ||
    game.orders.some(o=>o.cityId===city.id && o.type==='transport'))return;
  const escort=game.availableGenerals(city.id,'transport')
    .filter(p=>city.tracking?.paused || city.tracking?.actor!==p.id)
    .sort((a,b)=>(b.leadership||0)-(a.leadership||0))[0];
  if(!escort)return;
  const incoming=incomingSupplies(game,city);
  const upkeep=game.garrisonFoodConsumption(city,game.totalTroops(city)+incoming.troops);
  const {minimum}=game.foodOutlook(city,city.food-incoming.food);
  const spare=Math.min(Math.floor(city.food/2),minimum-upkeep-1);
  if(spare>0)return {city,escort,spare};
}

function supplyRequests(game){
  return game.ownedCities().filter(c=>isFront(game,c)).map(c=>demand(game,c))
    .sort((a,b)=>Number(b.urgent)-Number(a.urgent) || b.need-a.need || a.id-b.id);
}

export function frontSupplyPlan(game){
  const s=game.state;
  if(s.ruleset!=='baye2' || s.battle || s.pendingMonth || s.winner || s.succession)return [];
  const fronts=supplyRequests(game);
  if(!fronts.some(f=>f.need))return fronts;
  const sources=game.ownedCities().filter(c=>!isFront(game,c)).map(c=>donor(game,c)).filter(Boolean);
  const used=new Set();
  for(const f of fronts){
    if(!f.need)continue;
    const candidates=[];
    for(const {city,escort,spare} of sources){
      const route=convoyRoute(game,city.id,f.id,escort);
      if(!route)continue;
      candidates.push({from:city.id,source:city.name,to:f.id,personId:escort.id,person:escort.name,
        risk:route.risk,loss:route.loss,road:route.road,spare});
    }
    f.candidates=candidates.sort((a,b)=>Math.min(b.spare,f.need)-Math.min(a.spare,f.need) ||
      a.risk-b.risk || a.road.length-b.road.length || a.from-b.from);
  }
  // Give other fronts a first shipment before offering a second escort.
  for(let pass=0;pass<3;pass++)for(const f of fronts){
    const gap=f.need-f.columns.reduce((sum,c)=>sum+c.food,0);
    if(gap<=0)continue;
    const c=f.candidates.find(c=>!used.has(c.from));
    if(!c)continue;
    used.add(c.from);
    f.columns.push({...c,food:Math.min(c.spare,gap)});
  }
  for(const f of fronts)delete f.candidates;
  return fronts;
}

export function dispatchFrontSupply(game,selected){
  const current=frontSupplyPlan(game).flatMap(f=>f.columns);
  const approved=new Set(current.map(c=>JSON.stringify(c)));
  if(!selected.length || selected.some(c=>!approved.delete(JSON.stringify(c))))
    throw Error('运粮安排已有变化，请重新查看');
  return selected.map(c=>{
    const order=game.action(c.from,'transport',c.personId,{targetId:c.to,food:c.food,money:0,troops:0});
    order.frontSupply=true;
    return order;
  });
}
