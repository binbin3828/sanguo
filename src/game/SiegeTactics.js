import { alive, battleMovementBudget, canAct, canAttack, distance, normalAttackDamage, occupantAt, reachableTiles } from './BattleCore.js';
import { troopDamage } from './Relics.js';
import { isSiege } from './SiegeScene.js';

export const campaignSiege = battle => battle.cityDefense && isSiege(battle.map);

// Check the same movement mask as a human order, including pins, zones of
// control and the cost of the final step. No attack should pre-empt this win.
export function takeOpenCore(battle, players) {
  if (battle.mode !== 'attack' || !campaignSiege(battle)) return;
  const core = battle.map.objective;
  if (occupantAt(battle, core.x, core.y)) return;
  for (const unit of players) {
    if (!canAct(unit) || unit.moved || distance(unit, core) >= battleMovementBudget(battle, unit)) continue;
    const point = reachableTiles(battle, unit).find(p => distance(p, core) === 0);
    if (point) return {type:'move', unitId:unit.id, x:core.x, y:core.y, path:point.path};
  }
}

// A screen watches the surveyed outpost until the main column approaches.
// Never pin a relief force to a lost objective or leave it fighting alone.
export function holdOutpost(battle, unit, line, opponents) {
  const court = battle.map.court;
  return line?.guard && !line.urgent && line.nearest > line.radius + 2 &&
    court && campaignSiege(battle) && !battle.attackSourceIds && battle.turn <= (battle.map.watchTurns ?? 2) &&
    unit.y >= court.height && battle.map.defenderSpawns.some(p => distance(p, unit) === 0) &&
    opponents.every(u => distance(u, unit) > 3);
}

// The attacking commander is a victory condition. Let escorts move first,
// and prefer squares out of overlapping fire. The last push, a lone leader,
// and an immediate capture must never be vetoed by this preference.
export function assaultLeader(battle, unit) {
  return battle.attackCommanderIds?.includes(unit.id) ??
    unit.id === (battle.mode === 'attack' ? 'player-0' : 'enemy-0');
}

export function commanderScreen(battle, leader, targets, choices) {
  if (!assaultLeader(battle, leader) || !campaignSiege(battle) ||
      battle.turn >= battle.turnLimit - 2 || !battle.units.some(u => u.side === leader.side && u !== leader && alive(u))) return null;
  const danger = point => {
    const projected = {...leader, x:point.x, y:point.y};
    const board = point === leader ? battle
      : {...battle, units:battle.units.map(u=>u===leader?projected:u)};
    let close = 0, exposed = 0;
    for (const u of targets) {
      if (distance(u, point) <= 3) close++;
      if (canAttack(board, u, projected)) exposed++;
    }
    return Math.max(0, close - 2) + Math.max(0, exposed - (leader.troops < leader.initialTroops * .5 ? 0 : 1)) * 3;
  };
  const values = new Map([leader, ...choices].map(p => [p, danger(p)]));
  const min = Math.min(...values.values());
  return p => values.get(p) === min;
}

export function incomingDamage(battle, unit, enemies) {
  let loss = 0;
  for (const enemy of enemies) {
    if (canAttack(battle, enemy, unit)) {
      loss += troopDamage(unit, normalAttackDamage(battle, enemy, unit)).losses;
    }
  }
  return loss;
}
