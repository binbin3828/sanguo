import {battleFoodConsumption,MAX_BATTLE_GENERALS} from './BattleCore.js';
import {convoyRoute,incomingSupplies} from './Convoy.js';
import {isFront} from './Governance.js';
import {reinforcementPlan} from './Reinforcement.js';
import {commandOf} from './Cultivation.js';

// A one-month request for real transport orders. Unlike a standing route,
// a supply column going to an exposed city always needs player confirmation.
export const campaignRounds=24;
export const defenseRounds=14;

// Only count reliable deliveries for warnings. Risky convoys reduce the
// request, but the city cannot spend their cargo until it actually arrives.
export function grainWatch(game,city){
  const incoming=incomingSupplies(game,city);
  // End-of-month reinforcement precedes combat. It transfers reserve troops,
  // so only the field army changes; total garrison upkeep stays the same.
  const plan=reinforcementPlan(game,city);
  const additions=new Map(plan.map(({person,amount})=>[person.id,amount]));
  const reinforcement=plan.reduce((sum,row)=>sum+row.amount,0);
  const troops=game.generals(city.id).filter(p=>!game.onExpedition(p.id))
    .map(p=>p.troops+(additions.get(p.id)||0));
  for(const o of game.orders){
    if(!o.resolved && o.type==='move' && o.targetId===city.id && o.traveler?.owner===game.player)
      troops.push(o.traveler.troops);
  }
  const army=troops.sort((a,b)=>b-a).slice(0,MAX_BATTLE_GENERALS).reduce((sum,n)=>sum+n,0);
  const cost=battleFoodConsumption(army);
  const reserve=army?cost*campaignRounds+1:0;
  const {minimum,needed,firstShortage,harvestMonth}=game.foodOutlook(city);
  // Cover the garrison through harvest and earmark a sortie from current stocks.
  // Count exposed convoys once for planning, never as guaranteed deliveries.
  const transit=incoming.food+incoming.uncertain;
  const garrison=1+Math.max(0,city.food+incoming.food-minimum);
  const need=Math.max(0,garrison+reserve-city.food-transit);
  const stock=city.food+incoming.food;
  const isolated=!game.adjacent(city).some(t=>t.owner===game.player);
  const rounds=cost?Math.min(30,Math.max(0,Math.floor((stock-1)/cost))):null;
  const shortDefense=rounds!==null && rounds<defenseRounds;
  const gap=Math.max(0,garrison+cost*defenseRounds-stock);
  return {id:city.id,name:city.name,stock:city.food,transit,uncertain:incoming.uncertain,reinforcement,garrison,reserve,need,
    isolated,rounds,cost,shortDefense,needed,firstShortage,harvestMonth,gap,
    relief:Math.max(0,gap-incoming.uncertain),urgent:needed>0 || shortDefense,columns:[]};
}

function donor(game,city,front){
  const d=city.domesticDelegation;
  if(city.calamity || city.famine || d?.paused || d?.routeId!=null ||
    game.orders.some(o=>o.cityId===city.id && o.type==='transport'))return;
  const escort=game.availableGenerals(city.id,'transport')
    .filter(p=>city.tracking?.paused || city.tracking?.actor!==p.id)
    .sort((a,b)=>commandOf(b)-commandOf(a))[0];
  if(!escort)return;
  const incoming=incomingSupplies(game,city);
  const upkeep=game.garrisonFoodConsumption(city,game.totalTroops(city)+incoming.troops);
  const {minimum}=game.foodOutlook(city,city.food-incoming.food);
  // Never borrow against inbound cargo. An exposed donor keeps a full
  // campaign reserve, its harvest buffer and one additional month's upkeep.
  const reserve=front?.reserve??0;
  const floor=Math.max(0,city.food-minimum)+1+upkeep+reserve;
  const spare=Math.min(Math.floor(city.food/(front?3:2)),city.food-floor);
  if(spare>0)return {city,escort,spare,front:!!front};
}

function supplyRequests(game){
  return game.ownedCities().filter(c=>isFront(game,c)).map(c=>grainWatch(game,c))
    .sort((a,b)=>Number(!!b.needed)-Number(!!a.needed) || Number(b.urgent)-Number(a.urgent) || b.need-a.need || a.id-b.id);
}

export function frontSupplyPlan(game){
  const s=game.state;
  if(s.ruleset!=='baye2' || s.battle || s.pendingMonth || s.winner || s.succession)return [];
  const fronts=supplyRequests(game);
  if(!fronts.some(f=>f.need))return fronts;
  const watch=new Map(fronts.map(f=>[f.id,f]));
  const sources=game.ownedCities().map(c=>donor(game,c,watch.get(c.id))).filter(Boolean);
  const used=new Set();
  const gap=(f,limit)=>limit-f.columns.reduce((sum,c)=>sum+c.food,0);
  // Rear cities supply normal campaign requests first. Fronts only help
  // with the remaining shortage up to a short defense, not another sortie.
  for(const exposed of [false,true]){
    const donors=sources.filter(d=>d.front===exposed && !used.has(d.city.id));
    const requests=[];
    for(const f of fronts){
      if(exposed && !f.urgent)continue;
      const limit=exposed?f.relief:f.need;
      if(gap(f,limit)<=0 || f.isolated || f.columns.length>=3)continue;
      const candidates=[];
      for(const {city,escort,spare,front} of donors){
        const route=convoyRoute(game,city.id,f.id,escort);
        if(!route)continue;
        candidates.push({from:city.id,source:city.name,to:f.id,personId:escort.id,person:escort.name,
          risk:route.risk,loss:route.loss,road:route.road,spare,front});
      }
      const missing=gap(f,limit);
      candidates.sort((a,b)=>Math.min(b.spare,missing)-Math.min(a.spare,missing) ||
        a.risk-b.risk || a.road.length-b.road.length || a.from-b.from);
      requests.push({f,limit,candidates});
    }
    for(let pass=0;pass<3;pass++)for(const {f,limit,candidates} of requests){
      const missing=gap(f,limit);
      if(missing<=0 || f.columns.length>=3)continue;
      const c=candidates.find(c=>!used.has(c.from));
      if(!c)continue;
      used.add(c.from);
      f.columns.push({...c,food:Math.min(c.spare,missing)});
    }
  }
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
