import { alive, battleRangeRule, canAttack, distance, distanceField, movementCost, movementCostKey } from './BattleCore.js';
import { isSiege } from './SiegeScene.js';

const surveys = new WeakMap();
const MAX_DETOURS = 32;
const key = p => p.x + ',' + p.y;

// Cache terrain costs by the exact cells to bypass. Re-evaluate the live
// formation each time, including in previews, without caching unit objects.
function survey(map) {
  let entry = surveys.get(map);
  if (entry) return entry;
  const gates = [];
  map.tiles.forEach((row, y) => row.forEach((tile, x) => {
    if (tile === 'gate') gates.push({ x, y });
  }));
  entry = { gates, fields: new Map() };
  surveys.set(map, entry);
  return entry;
}

function detour(battle, unit, base, entry, closed, contested) {
  const { map } = battle;
  // Walking around a held inner gate takes longer than switching outer
  // gates. A gate contested on both sides needs extra time to clear.
  const inner = closed.some(p => distance(p,map.objective) === 1);
  const delay = (inner ? 24 : contested ? 16 : 12) * movementCost(unit,'plain',battle);
  const id = battleRangeRule(battle) + ':' + movementCostKey(unit) + ':' + delay + ':' + closed.map(key).join('/');
  if (entry.fields.has(id)) return entry.fields.get(id);
  const tiles = map.tiles.slice();
  for (const { x, y } of closed) {
    if (tiles[y] === map.tiles[y]) tiles[y] = tiles[y].slice();
    tiles[y][x] = 'wall';
  }
  const bypass = distanceField({ ...battle, map: { ...map, tiles } }, unit, map.objective);
  // Going round is worthwhile for a nearby alternative, not a march to
  // another front. Keep the original path as a finite option. In particular
  // a unit that can stride past the queue still gains all its actual progress.
  const field = new Map();
  for (const [cell, cost] of base) {
    field.set(cell, Math.min(cost + delay, bypass.get(cell) ?? Infinity));
  }
  if (entry.fields.size >= MAX_DETOURS) entry.fields.delete(entry.fields.keys().next().value);
  entry.fields.set(id, { field, bypass });
  return entry.fields.get(id);
}

// A rank fighting next to the core occupies the last step through the
// garrison's zone of control. Further out, only count allies already in
// combat. A moving archer can leave the lane, a melee unit is still tied up.
function engagedRank(battle, unit, ally, baseField, start) {
  const core = battle.map.objective;
  const depth = distance(ally,core);
  if (depth === 1) return true;
  if (depth > 4 || !ally.acted || !(baseField.get(key(ally)) < start)) return false;
  return battle.units.some(foe => foe.side !== unit.side && distance(foe,core) > 0 &&
    (!ally.moved || distance(ally,foe) === 1) && canAttack(battle,ally,foe));
}

// This is only a ranking heuristic. Actual legal destinations, costs,
// enemy zones and paths always come from reachableTiles.
export function siegeMarchField(battle, unit, baseField) {
  const { map } = battle;
  if (!battle.cityDefense || !isSiege(map) ||
      unit.side !== (battle.mode === 'attack' ? 'player' : 'enemy') ||
      baseField?.get(key(map.objective)) !== 0) return baseField;
  const entry = survey(map), { gates } = entry;
  const at = key(unit), start = baseField.get(at);
  if (!Number.isFinite(start) || (!battle.buildRules && gates.length < 2)) return baseField;
  const closed = [];
  let queued = false, contested = false;
  for (const gate of gates) {
    const occupant = battle.units.find(u => u.x === gate.x && u.y === gate.y && alive(u));
    if (!occupant || occupant === unit) continue;
    // Do not send a relief column towards an enemy-held alternative.
    if (occupant.side !== unit.side) {
      closed.push(gate);
      // A guard holding a gate can tie up several closely packed ranks.
      // The vanguard stays in contact. Only the blocked rear looks elsewhere.
      if (battle.tactics && distance(unit,gate)===2 && start>baseField.get(key(gate)) &&
          battle.units.some(u=>u.side===unit.side&&alive(u)&&distance(u,gate)===1))queued=true;
      continue;
    }
    // A defender immediately beyond the gate blocks the exit as surely as
    // another friendly. A lone ally without contact can still be crossed.
    if (!battle.units.some(u => u !== unit && distance(u,gate) === 1 && alive(u) &&
        (u.side === unit.side || baseField.get(key(u)) < baseField.get(key(gate))))) continue;
    closed.push(gate);
    if (battle.buildRules && battle.units.some(u=>alive(u) && u.side!==unit.side && distance(u,gate)===1))
      contested = true;
    const steps = distance(unit, gate);
    if (steps <= 8 && start >= baseField.get(key(gate)) + steps) queued = true;
  }
  const gap = distance(unit,map.objective);
  if (battle.buildRules && !unit.status?.ward && gap > 1 && gap <= 8 &&
      battle.units.some(u=>u.side!==unit.side && alive(u) && distance(u,map.objective)===0)) {
    for (const u of battle.units) {
      if (u === unit || u.side!==unit.side || !alive(u) || closed.some(p=>distance(p,u)===0)) continue;
      if (!engagedRank(battle,unit,u,baseField,start)) continue;
      closed.push(u);
      queued=true;
    }
  }
  if (!queued || (!battle.buildRules && closed.length === gates.length)) return baseField;
  const { field, bypass } = detour(battle, unit, baseField, entry, closed, contested);
  if (!bypass.has(at) || bypass.get(at) > field.get(at)) return baseField;
  return field;
}
