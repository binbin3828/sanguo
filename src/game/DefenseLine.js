import {pinned} from './BattleArts.js';
import {upkeep as fieldUpkeep} from './FieldTactics.js';
import {alive, canAct, distance, reachableTiles, tileAt, terrainCombatModifiers} from './BattleCore.js';

// The defender wins on time. Stay within supporting distance of the garrison
// while the enemy crosses the map. An army short of grain must seek contact.
export function defenseLine(battle,side) {
  if (!battle.cityDefense || battle.mode!==(side==='player'?'defend':'attack')) return null;
  const core=battle.map.objective;
  const allies=battle.units.filter(u=>u.side===side && alive(u));
  const opponents=battle.units.filter(u=>u.side!==side && alive(u));
  const tactic=side==='player'?battle.tactic:'steady';
  const troops=allies.reduce((n,u)=>n+u.troops,0);
  const upkeep=fieldUpkeep(battle,side,troops);
  const endurance=upkeep?Math.ceil(battle.supplies[side]/upkeep):Infinity;
  const nearest=Math.min(...opponents.map(u=>distance(u,core)));
  const urgent=endurance<=Math.min(8,Math.ceil(nearest/2)+3) && endurance<=battle.turnLimit-battle.turn;
  const radius=urgent ? Infinity : tactic==='charge' ? 5 : tactic==='guard' ? 1 : 2;
  const guard=allies.find(u=>distance(u,core)===0);
  return {core,radius,urgent,nearest,guard,allies};
}

// Snap back to an empty objective before pursuing an exposed unit. Occupancy
// and movement legality are the same as a human tapping that cell.
export function coverCore(battle,line,players) {
  if (!line || line.guard) return;
  const best=players.filter(u=>canAct(u) && !u.moved && !pinned(u))
    .sort((a,b)=>b.troops-a.troops);
  for(const u of best) {
    const point=reachableTiles(battle,u).find(p=>distance(p,line.core)===0);
    if(point) return {type:'move',unitId:u.id,x:point.x,y:point.y,path:point.path,priority:3000};
  }
}

export function lineScore(battle,line,unit,point) {
  const radius=distance(point,line.core);
  const terrain=terrainCombatModifiers(unit,tileAt(battle,point.x,point.y),battle);
  const support=line.allies.filter(a=>a.id!==unit.id && distance(a,point)<=2).length;
  return terrain.defensePercent*.8+Math.min(3,support)*12-radius*8;
}
