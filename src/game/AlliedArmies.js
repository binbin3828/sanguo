import { MAX_BATTLE_GENERALS, makeBattleMap } from './BattleCore.js';

// A pact is not an army. Join only two real, paid marches through different
// roads. If one has lost its base or army, leave both orders to the
// ordinary resolver (including its truce, relief and refund checks).
export function alliedColumns(game,queue,lead,target,canCombine) {
  if (game.state.ruleset!=='baye2' || !target?.owner || lead.owner===target.owner) return;
  function mobilize(order) {
    if (!order.prepaid || order.personIds.length>MAX_BATTLE_GENERALS) return;
    const source=game.city(order.cityId);
    if (source?.owner!==order.owner || !game.adjacent(source).includes(target)) return;
    const attackers=game.expeditionAttackers(source,order);
    if (!attackers.length) return;
    return {source,attackers,order,tactic:order.tactic};
  }
  for (const order of queue) {
    if (order.type!=='battle' || order.resolved || order.targetId!==target.id ||
        order.owner===lead.owner || order.owner===game.player || order.owner===target.owner || order.cityId===lead.cityId ||
        lead.invited && lead.invited!==order.owner || order.invited && order.invited!==lead.owner ||
        !canCombine(game,lead.owner,order.owner,target.owner)) continue;
    const main=mobilize(lead);
    if (!main) return;
    const flank=mobilize(order);
    if (flank) return [main,flank];
  }
}

export function battleContingents(columns) {
  if (columns.length!==2 || columns[0].attackers[0].owner===columns[1].attackers[0].owner) return {};
  return {contingents:columns.map(({source,order})=>({
    cityId:source.id, ruler:order.owner, food:order.cargo.food, money:order.cargo.money
  }))};
}

export const defenseLimit=battle=>MAX_BATTLE_GENERALS*(battle?.contingents?2:1);

// The same formation rule applies whether a human or a rival holds the core.
// Count selected soldiers only; a thirteen-officer roster is not two tens.
export function siegeFormation(targetId,columns,count) {
  const attack=columns.map(({source,attackers})=>({sourceId:source.id,count:attackers.length}));
  let defense=null;
  if (columns.length>1 && count>1) {
    const [main,flank]=columns.map(({source,attackers})=>({
      sourceId:source.id,troops:attackers.reduce((n,p)=>n+p.troops,0)
    })).sort((a,b)=>b.troops-a.troops);
    const share=main.troops/(main.troops+flank.troops);
    const primary=Math.min(MAX_BATTLE_GENERALS,count-1,
      Math.max(count-MAX_BATTLE_GENERALS,Math.round(count*(.45+.3*share))));
    defense=[
      {againstSourceId:main.sourceId,count:primary},
      {againstSourceId:flank.sourceId,count:count-primary}
    ];
  }
  const groups=columns.length>1 || attack[0].count>MAX_BATTLE_GENERALS ? attack : undefined;
  return makeBattleMap(attack[0].sourceId,targetId,groups,defense);
}

export function assignDefenseGroups(units,map) {
  if (map.defenderDeployments?.length!==2) return;
  for (const [i,unit] of units.entries()) {
    unit.defenseGroup=i<map.defenderDeployments[0].spawns.length?0:1;
    unit.againstSourceId=map.defenderDeployments[unit.defenseGroup].againstSourceId;
  }
}

// The victors split their remaining campaign supplies, not the defender's
// stores. Rounding stays with the occupying army. Defeat forfeits both shares.
export function returnAlliedColumn(game,battle,columns,side) {
  if (!battle.contingents) return;
  const ally=battle.contingents[1];
  const {source,attackers}=columns.get(ally.cityId);
  const home=source.owner===ally.ruler ? source : game.cities.find(c=>c.owner===ally.ruler);
  columns.delete(source.id);
  if (!home) {
    // A faction without a base cannot leave active officers in another realm.
    for (const general of attackers) game.releaseGeneral(general);
    return;
  }
  if (home!==source) game.stationExpedition(source,home,attackers);
  const food=Math.max(0,Math.min(65535-home.food,
    Math.floor(battle.supplies[side]*ally.food/battle.initialSupplies[side])));
  const money=Math.min(battle.money[side],ally.money);
  home.food+=food;
  home.money+=money;
  return {cityId:home.id,ruler:ally.ruler,food,money};
}

export function validateAlliedBattle(game,battle,canCombine) {
  if (!battle) return;
  const {contingents,attackSourceIds:roads,attackCommanderIds:leaders}=battle;
  const side=battle.mode==='attack'?'player':'enemy';
  const army=battle.units.filter(u=>u.side===side);
  const invalid=()=>{throw Error('同盟合围编成存档损坏');};
  if (contingents===undefined) {
    // Removing the coalition ledger must not turn an allied column into a
    // permanent garrison of a different ruler.
    if (!roads && army.some(u=>u.originCityId!=null)) invalid();
    if (roads && (battle.rival || battle.mode!=='attack' || army.some(u=>
      game.city(u.originCityId)?.generals.find(g=>g.id===u.personId)?.owner!==game.player))) invalid();
    return;
  }
  if (game.state.ruleset!=='baye2' || !Array.isArray(contingents) || contingents.length!==2 ||
      !Array.isArray(roads) || roads.length!==2 || roads[0]!==battle.fromId || roads[0]===roads[1] ||
      !Array.isArray(leaders) || leaders.length!==2 || battle.map.deployments?.length!==2 ||
      game.city(battle.toId)?.owner!==battle.targetOwner || !battle.targetOwner ||
      !contingents[0]?.ruler || !contingents[1]?.ruler || contingents[0].ruler===contingents[1].ruler ||
      !canCombine(game,contingents[0].ruler,contingents[1].ruler,battle.targetOwner) ||
      (battle.mode==='defend')!==(battle.targetOwner===game.player) ||
      (battle.mode==='attack' && !battle.rival)!==(contingents[0].ruler===game.player) ||
      contingents[1].ruler===game.player ||
      battle.rival && battle.rival.ruler!==contingents[0].ruler ||
      battle.mode==='defend' && battle.attackerOwner!==contingents[0].ruler ||
      army.some(u=>!roads.includes(u.originCityId)) || new Set(army.map(u=>u.personId)).size!==army.length) invalid();
  for (const [i,c] of contingents.entries()) {
    const source=game.city(c.cityId);
    const order=game.orders.find(o=>o.type==='battle' && o.prepaid && o.resolved &&
      o.cityId===c.cityId && o.owner===c.ruler && o.targetId===battle.toId &&
      o.cargo.food===c.food && o.cargo.money===c.money && o.personIds.includes(
        army.find(u=>u.id===leaders[i])?.personId));
    const units=army.filter(u=>u.originCityId===c.cityId);
    const expected=source && order ? game.expeditionAttackers(source,order) : [];
    if (!order || order.invited && order.invited!==contingents[1-i].ruler ||
        !Number.isSafeInteger(c.food) || c.food<1 || !Number.isSafeInteger(c.money) || c.money<0 ||
        source?.owner!==c.ruler || roads[i]!==c.cityId || !game.adjacent(source).some(n=>n.id===battle.toId) ||
        battle.map.deployments[i]?.sourceId!==c.cityId || !units.length || units.length>MAX_BATTLE_GENERALS ||
        order.ai!==(c.ruler!==game.player) || order.personIds.length>MAX_BATTLE_GENERALS ||
        units[0].id!==leaders[i] || units.length!==expected.length ||
        units.some((u,index)=>expected[index].id!==u.personId)) invalid();
  }
  const defenders=battle.units.filter(u=>u.side!==side);
  if (battle.initialSupplies?.[side]!==contingents[0].food+contingents[1].food ||
      battle.money?.[side]!==contingents[0].money+contingents[1].money ||
      battle.deployment && (defenders.length || battle.deployment.selectedIds.length>defenseLimit(battle)) ||
      defenders.length>defenseLimit(battle) || defenders.some(u=>!game.city(battle.toId).generals
        .some(p=>p.id===u.personId && p.status==='active' && p.owner===battle.targetOwner))) invalid();
}
