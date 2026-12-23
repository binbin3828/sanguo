import {planAfterPass} from './BattleCore.js';
import { screenValue } from './OfficerTraits.js';
import { commanded } from './SiegeCommand.js';
import { deploymentOrder, siegeOrder } from './SiegeOrders.js';
import {chargeDirection} from './ArmyBranches.js';
import {siegeMarchField} from './SiegeMarch.js';
import { siteScore, upkeep } from './FieldTactics.js';
import {assaultLeader,campaignSiege,commanderScreen,holdOutpost,incomingDamage,takeOpenCore} from './SiegeTactics.js';
import { coverCore, defenseLine, lineScore } from './DefenseLine.js';
import { battleRangeRule, terrainCombatModifiers, alive, canAct, attackError, distance, distanceField, movementCostKey, reachableTiles, tileAt, battleMovementBudget } from './BattleCore.js?v=20261204-troop-only';
import { attackScore, bestSkill } from './BattleActionScores.js?v=20261212-auto-skill-benefit';
import { GameModel } from './GameModel.js?v=20261212-chronicle';

// The terrain is fixed for a battle. Only the reverse cost field is shared,
// never occupancy, legal steps, threats, weather or combat outcomes.
const coreFields=new WeakMap();
function marchField(battle,unit,goal) {
  if(!battle.cityDefense || goal!==battle.map.objective) return distanceField(battle,unit,goal);
  let fields=coreFields.get(battle.map);
  if(!fields) coreFields.set(battle.map,fields=new Map());
  const key = battleRangeRule(battle) + ':' + movementCostKey(unit);
  if(!fields.has(key)) fields.set(key,distanceField(battle,unit,goal));
  return fields.get(key);
}

const commanderReserve = battle => battle.tactic === 'guard' ? .4 : .25;
const MAX_RESCUE_ORDERS = 5;
// The largest attack and skill masks fit inside a 9×9 square.
const MAX_STRIKE_DISTANCE = 8;
const fieldDistance = (field, point) => field.get(`${point.x},${point.y}`) ?? Infinity;

function bestAttack(battle, unit, enemies) {
  return enemies.reduce((best, enemy) => {
    if (attackError(battle, unit, enemy) !== null) return best;
    const score = attackScore(battle, unit, enemy);
    return !best || score > best.score ? { type: 'attack', unitId: unit.id, targetId: enemy.id, score } : best;
  }, null);
}

function bestAction(battle, unit, enemies) {
  const attack = bestAttack(battle, unit, enemies);
  const skill = bestSkill(battle, unit, { autoBattle: true });
  return skill && (!attack || skill.score > attack.score) ? skill : attack;
}

function planUnit(battle, unit, enemies, alternatives = null, line = null) {
  const direct = bestAction(battle, unit, enemies);
  const action = direct && { ...direct, priority: 1000 + direct.score };
  const wait = { type: 'wait', unitId: unit.id, priority: unit.moved ? 90 : 0 };
  if (!alternatives && (action || unit.moved)) return action || wait;
  if (alternatives) {
    alternatives.push(wait);
    if (action) alternatives.push(action);
    for (const target of enemies) {
      if ((direct?.type === 'attack' && target.id === direct.targetId) || attackError(battle, unit, target)) continue;
      alternatives.push({ type: 'attack', unitId: unit.id, targetId: target.id, priority: 1000 + attackScore(battle, unit, target) });
    }
  }
  if (unit.moved) return action || wait;

  const core = battle.map.objective;
  const guardingCore = battle.mode === 'defend' && unit.x === core.x && unit.y === core.y;
  if (guardingCore) return wait;
  if (holdOutpost(battle,unit,line,enemies)) return wait;
  const returning = line && distance(unit,core)>line.radius;
  if(line && !returning && line.nearest>line.radius+MAX_STRIKE_DISTANCE) return wait;
  const moves = reachableTiles(battle, unit);
  const screen = commanderScreen(battle,unit,enemies,moves);
  let strikeMove = null;
  let advanceMove = null;
  const focus = battle.mode === 'defend'
    ? [...enemies].sort((a, b) => distance(a, core) - distance(b, core))[0]
    : [...enemies].sort((a, b) => distance(a, unit) - distance(b, unit))[0];
  const goal = battle.mode === 'attack' || returning ? core : focus;
  const hold = line && !returning && line.nearest>line.radius+1;
  let field = goal && !hold ? marchField(battle, unit, goal) : null;
  if (field && goal === core && battle.mode === 'attack') field = siegeMarchField(battle, unit, field);
  if (field && !Number.isFinite(fieldDistance(field, unit)) && focus && focus !== goal) field = distanceField(battle, unit, focus);
  const startDistance = field ? fieldDistance(field, unit) : Infinity;

  for (const move of moves) {
    if (screen && !screen(move)) continue;
    const sortie=line && distance(move,core)>line.radius && !returning;
    if(sortie && distance(move,core)>line.radius+1) continue;
    const plan = { type: 'move', unitId: unit.id, x: move.x, y: move.y, path: move.path };
    const movedUnit = { ...unit, x: move.x, y: move.y, moved: true, moveDistance: distance(unit, move), chargeDir:chargeDirection(unit,move.path) };
    const movedBattle = { ...battle, units: battle.units.map(other => other.id === unit.id ? movedUnit : other) };
    const risk = incomingDamage(movedBattle, movedUnit, enemies);
    if (!alternatives && risk >= unit.troops * .8) continue;
    const escort=screenValue(movedBattle,movedUnit)+siteScore(battle,unit,move);
    const attack = bestAction(movedBattle, movedUnit, enemies);
    // A short sortie is allowed against archers firing from outside the perimeter.
    if(sortie && (!attack || !enemies.some(e=>e.id===attack.targetId &&
      line.allies.some(a=>attackError(battle,e,a,{ignoreAction:true})===null)))) continue;
    if (attack) {
      const score = attack.score - risk * (battle.tactic==='guard'?.7:battle.tactic==='charge'?.2:.35) - move.cost * .8;
      const value=score+escort+(line?lineScore(battle,line,unit,move):0);
      const strike = { ...plan, follow: attack, score:value, priority: 800 + value };
      alternatives?.push(strike);
      if (!strikeMove || strike.score > strikeMove.score) strikeMove = strike;
      // In a siege a moved unit always re-evaluates its follow-up. Don't
      // simulate a harmless bare advance to an identical firing position.
      if (!alternatives || campaignSiege(battle)) continue;
    }
    if (hold) continue;
    const remaining = fieldDistance(field, move);
    const progress = Number.isFinite(startDistance) && Number.isFinite(remaining) ? startDistance - remaining : 0;
    if (!alternatives && progress <= 0 && (!screen || screen(unit))) continue;
    const terrain = terrainCombatModifiers(unit, tileAt(battle, move.x, move.y),battle);
    const coreGain = battle.mode === 'attack' ? Math.max(0, distance(unit, core) - distance(move, core)) * 3 : 0;
    const advanceWeight = battle.tactic==='charge' ? 14 : battle.tactic==='guard' ? 6 : 9;
    const score = progress * advanceWeight + escort + coreGain + terrain.defensePercent * .15 -
      risk * (battle.tactic==='guard' ? .8 : battle.tactic==='charge' ? .25 : .45) - move.cost * .5;
    const advance = { ...plan, score, priority: (progress > 0 ? 100 : -10) + score };
    alternatives?.push(advance);
    if (!advanceMove || score > advanceMove.score) advanceMove = advance;
  }

  if (strikeMove) return strikeMove;
  return advanceMove || wait;
}

function protectCommander(battle, players, enemies, ordinary) {
  const commander = battle.units.find(unit => (battle.attackCommanderIds ?? ['player-0']).includes(unit.id) && alive(unit));
  if (!alive(commander) || (ordinary.unitId !== commander.id && canAct(commander) && !commander.moved)) return ordinary;

  const strength = Math.max(commander.initialTroops || 0, commander.troops);
  const reserve = Math.min(commander.troops, Math.ceil(strength * commanderReserve(battle)));
  const movementFields = new Map();
  const remaining = plan => {
    const position = plan.type === 'move' && plan.unitId === commander.id ? plan : commander;
    if (!commander.status?.stone && !enemies.some(enemy => distance(enemy, position) < battleMovementBudget(battle, enemy) + MAX_STRIKE_DISTANCE)) {
      return commander.troops;
    }
    return GameModel.previewCommanderTroops(battle, plan, movementFields, commander.id);
  };
  let best = ordinary;
  let mostTroops = remaining(ordinary);
  if (mostTroops >= reserve) return ordinary;

  const alternatives = [];
  for (const unit of players) planUnit(battle, unit, enemies, alternatives);
  alternatives.sort((a, b) => b.priority - a.priority);
  for (const plan of alternatives) {
    const troops = remaining(plan);
    if (troops >= reserve) return plan;
    if (troops > mostTroops) {
      best = plan;
      mostTroops = troops;
    }
  }
  if (!mostTroops && canAct(commander)) {
    return alternatives.find(plan => plan.unitId !== commander.id && plan.type !== 'wait' && plan.priority > 0) || best;
  }
  return best;
}

// Escorts have already taken their turns. Only reconsider an order that
// would lose the last attacking commander before the next player phase.
function protectSiegeLeader(battle, leader, enemies, ordinary) {
  if (leader.moved || leader.troops > commanderReserve(battle) * leader.initialTroops ||
      battle.turn >= battle.turnLimit - 2) return ordinary;
  let army = 0, initial = 0;
  for (const unit of battle.units) {
    if (unit.side !== leader.side) continue;
    initial += unit.initialTroops;
    if (!alive(unit)) continue;
    if (unit !== leader && assaultLeader(battle,unit)) return ordinary;
    army += unit.troops;
  }
  // Only a substantial escort can keep fighting in the leader's place.
  if (army * 2 < initial || army === leader.troops ||
      battle.supplies.player <= upkeep(battle,'player',army)) return ordinary;
  const fields = new Map();
  const survives = order => GameModel.previewCommanderTroops(battle,order,fields,leader.id) > 0;
  if (survives(ordinary)) return ordinary;

  const options = [];
  planUnit(battle,leader,enemies,options);
  let tested = 0;
  for (const order of options.sort((a,b) => b.priority - a.priority)) {
    if (order.type === ordinary.type && (order.type === 'move' ?
        order.x === ordinary.x && order.y === ordinary.y : order.targetId === ordinary.targetId)) continue;
    // Don't break contact and let a lone garrison recover unopposed.
    if (enemies.length === 1 && order.type === 'move' && !order.follow) continue;
    if (survives(order)) return order;
    if (++tested >= MAX_RESCUE_ORDERS) break;
  }
  return ordinary;
}

export function planAutoBattleAction(battle, preferredId = null) {
  if (!battle) return null;
  const players = battle.units.filter(unit => unit.side === 'player' && canAct(unit));
  const enemies = battle.units.filter(unit => unit.side === 'enemy' && alive(unit));
  if (!players.length || !enemies.length) return null;
  const passing=players.find(u=>u.afterPass && canAct(u));
  if(passing)return planAfterPass(battle,passing);
  const capture=takeOpenCore(battle,players);
  if(capture)return capture;
  const preferred = players.find(unit => unit.id === preferredId && unit.moved);
  if(commanded(battle)){
    const unit=preferred||deploymentOrder(battle,players,enemies)[0];
    const order=siegeOrder(battle,unit,enemies);
    return battle.mode==='attack' && players.length===1 && assaultLeader(battle,unit)
      ? protectSiegeLeader(battle,unit,enemies,order) : order;
  }
  if(preferred && battle.mode==='defend') return planUnit(battle,preferred,enemies);
  const line=defenseLine(battle,'player');
  const cover=coverCore(battle,line,players);
  if(cover) return cover;
  const assault = battle.mode === 'attack' && campaignSiege(battle);
  const escorts = assault ? players.filter(u => !assaultLeader(battle,u)) : [];
  const ready = escorts.length ? escorts : players;
  const ordinary = preferred ? planUnit(battle, preferred, enemies)
    : ready.map(unit => planUnit(battle, unit, enemies, null, line)).sort((a, b) => b.priority - a.priority)[0];
  if (assault && !escorts.length && players.length === 1 && battle.buildRules === 1)
    return protectSiegeLeader(battle,players[0],enemies,ordinary);
  return battle.mode === 'attack' && !assault ? protectCommander(battle, players, enemies, ordinary) : ordinary;
}
