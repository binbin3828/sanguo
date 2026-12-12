import { alive, attackDamage, normalAttackDamage, attackError, canAct, distance, battleMovementBudget, reachableTiles, tileAt } from './BattleCore.js?v=20261204-battle-facing';
import { GameModel } from './GameModel.js?v=20261204-advanced-auto';
import { advancedCommanderAtRisk, planAdvancedAutoBattleAction } from './AdvancedAutoBattle.js?v=20261204-coordinated-attacks';

const key = ({ x, y }) => `${x},${y}`;
const troops = units => units.filter(alive).reduce((sum, unit) => sum + unit.troops, 0);
const alliesOf = battle => battle.units.filter(unit => unit.side === 'player' && alive(unit));
const enemiesOf = battle => battle.units.filter(unit => unit.side === 'enemy' && alive(unit));
const closestDistance = (unit, others) => Math.min(...others.map(other => distance(unit, other)));
const enemyEscorts = (battle, id) => enemiesOf(battle).filter(unit => unit.id !== id);

function modelFor(battle, seed) {
  const model = Object.create(GameModel.prototype);
  const units = battle.units.map(unit => ({ ...unit, status: { ...unit.status } }));
  model.state = { cities: [], battle: { ...battle, units, supplies: { ...battle.supplies }, log: [] } };
  model.battle.rngState = seed;
  model.finishBattle = (winner, reason) => {
    model.result = { winner, reason };
    model.state.battle = null;
    return true;
  };
  return model;
}

function firingPositions(battle, shooter, target) {
  if (distance(shooter, target) > battleMovementBudget(battle, shooter) + 4) return [];
  return [shooter, ...reachableTiles(battle, shooter)].flatMap(spot => {
    const origin = spot === shooter ? shooter : { ...shooter, x: spot.x, y: spot.y, moved: true };
    if (attackError(battle, origin, target)) return [];
    return [{ shooter, spot, origin, damage: attackDamage(battle, origin, target) }];
  }).sort((a, b) => b.damage - a.damage || (a.spot.cost || 0) - (b.spot.cost || 0));
}

function focusPlan(battle, target) {
  if (!alive(target)) return null;
  const attacks = alliesOf(battle).filter(unit => unit.id !== 'player-0' && canAct(unit))
    .map(unit => firingPositions(battle, unit, target)).filter(options => options.length)
    .sort((a, b) => b[0].damage - a[0].damage);
  const reserved = new Set();
  const shots = [];
  let damage = 0;
  for (const options of attacks) {
    const shot = options.find(option => !reserved.has(key(option.spot)));
    if (!shot) continue;
    reserved.add(key(shot.spot));
    damage += shots.length ? shot.damage : normalAttackDamage(battle, shot.origin, target);
    shots.push(shot);
    if (damage >= target.troops) break;
  }
  return damage >= target.troops ? shots : null;
}

function applyAction(model, plan) {
  const battle = model.battle;
  const actor = battle.units.find(unit => unit.id === plan.unitId);
  if (plan.type === 'move') model.battleAction(actor.id, plan.x, plan.y);
  else if (plan.type === 'skill') model.battleSkill(actor.id, plan.skillId, plan.targetId);
  else if (plan.type === 'attack') model.battleAttack(actor, battle.units.find(unit => unit.id === plan.targetId));
  else model.battleWait(actor.id);
}

function normalAttackForecast(battle, prey, seed) {
  const model = modelFor(battle, seed);
  const board = model.battle;
  const target = board.units.find(unit => unit.id === prey.id);
  const startingTroops = troops(alliesOf(board));
  for (let round = 0; round < 2 && model.battle; round++) {
    for (let step = 0; model.battle && alliesOf(board).some(canAct); step++) {
      if (step >= board.units.length * 2) return null;
      applyAction(model, planAdvancedAutoBattleAction(board));
      if (!alive(target) || model.result?.winner === 'player') return { day: round, loss: startingTroops - troops(alliesOf(board)) };
    }
    if (round === 0 && model.battle) model.endBattleTurn();
  }
  return null;
}

function enemyResponse(battle, bait, retreat, seed, skills) {
  const model = modelFor(battle, seed);
  if (!skills) model.tryEnemySkill = () => false;
  const response = model.battle;
  if (retreat) model.battleAction(bait.id, retreat.x, retreat.y);
  for (const ally of alliesOf(response).filter(canAct)) model.battleWait(ally.id);
  model.endBattleTurn();
  return model.result ? null : response;
}

function pocket(battle, next, prey) {
  if (!next) return null;
  const target = next.units.find(unit => unit.id === prey.id);
  const shots = focusPlan(next, target);
  if (!shots || shots.length < 2) return null;
  const escorts = enemyEscorts(next, prey.id);
  const gap = closestDistance(target, escorts);
  const oldGap = closestDistance(prey, enemyEscorts(battle, prey.id));
  if (distance(target, prey) < 2 || gap < 4 || gap <= oldGap) return null;
  // Give each escort a full move and attack against any firing cell in the planned counterattack.
  const positions = new Map(shots.map(({ shooter, spot }) => [shooter.id, { ...shooter, x: spot.x, y: spot.y }]));
  const afterFocus = { ...next, units: next.units.filter(unit => unit.id !== prey.id).map(unit => positions.get(unit.id) || unit) };
  const responders = escorts.filter(enemy => shots.some(({ shooter, spot }) =>
    firingPositions(afterFocus, enemy, { ...shooter, x: spot.x, y: spot.y }).length)).length;
  if (responders > 1) return null;
  return { gap, responders, shots: shots.length, loss: troops(alliesOf(battle)) - troops(alliesOf(next)) };
}

function findRetreat(battle) {
  const allies = alliesOf(battle);
  const enemies = enemiesOf(battle);
  if (allies.length < 3 || enemies.length < 3 || allies.some(unit => unit.acted || unit.moved)) return null;
  const prey = enemies.filter(unit => tileAt(battle, unit.x, unit.y) !== 'city')
    .sort((a, b) => battleMovementBudget(battle, b) - battleMovementBudget(battle, a) || closestDistance(a, allies) - closestDistance(b, allies))[0];
  if (!prey || closestDistance(prey, allies) > 7 || closestDistance(prey, allies) < 3) return null;
  const escorts = enemyEscorts(battle, prey.id);
  const preyBudget = battleMovementBudget(battle, prey);
  if (escorts.filter(unit => battleMovementBudget(battle, unit) < preyBudget).length <= escorts.length / 2) return null;
  if (battle.mode === 'attack' && allies.some(unit => reachableTiles(battle, unit).some(cell => key(cell) === key(battle.map.objective)))) return null;
  const hold = pocket(battle, enemyResponse(battle, null, null, 23, false), prey);
  if (hold && !hold.responders && hold.loss <= 130) return null;
  const candidates = allies.filter(ally => ally.id !== 'player-0' && key(ally) !== key(battle.map.objective) && distance(ally, prey) <= 7)
    .flatMap(bait => reachableTiles(battle, bait).filter(retreat => distance(retreat, prey) >= distance(bait, prey) + 2)
      .map(retreat => {
        const neighbors = allies.filter(ally => ally.id !== bait.id && ally.id !== 'player-0' && distance(retreat, ally) <= 4).length;
        return { bait, retreat, neighbors, rank: neighbors * 4 - distance(retreat, prey) };
      })).filter(candidate => candidate.neighbors >= 2).sort((a, b) => b.rank - a.rank).slice(0, 10);
  let best = null;
  for (const candidate of candidates) {
    const { bait, retreat } = candidate;
    const response = enemyResponse(battle, bait, retreat, 23, false);
    const exposed = pocket(battle, response, prey);
    if (!exposed || exposed.loss > bait.troops * .27 || hold && exposed.loss > hold.loss + 55) continue;
    const alternate = enemyResponse(battle, bait, retreat, 709, true);
    const withSkills = pocket(battle, alternate, prey);
    if (!withSkills || withSkills.loss > bait.troops * .27) continue;
    const choke = isChokepoint(battle, prey, response.units.find(unit => unit.id === prey.id));
    if (!choke && (exposed.responders || withSkills.responders || exposed.loss > 60 || withSkills.loss > 60)) continue;
    const score = (choke ? 160 : 0) + exposed.gap * 24 - exposed.responders * 180 - Math.max(exposed.loss, withSkills.loss) + candidate.rank;
    if (!best || best.score < score) best = { ...candidate, prey, exposed, score, response, alternate, choke, worstLoss: Math.max(exposed.loss, withSkills.loss) };
  }
  if (!best) return null;
  const withdrawal = modelFor(battle, 23);
  withdrawal.battleAction(best.bait.id, best.retreat.x, best.retreat.y);
  if (advancedCommanderAtRisk(withdrawal.battle)) return null;
  const ordinary = normalAttackForecast(battle, prey, 709);
  // Do not spend a day retreating if the current planner can already finish the job at a similar cost.
  if (ordinary && (ordinary.day === 0 || ordinary.loss <= best.worstLoss + 75)) return null;
  if (![best.response, best.alternate].every(board => safeAfterFocus(board, prey.id, best.choke))) return null;
  return best;
}


function isChokepoint(battle, start, end) {
  let mountains = 0;
  for (let y = Math.min(start.y, end.y) - 1; y <= Math.max(start.y, end.y) + 1; y++) {
    for (let x = Math.min(start.x, end.x) - 1; x <= Math.max(start.x, end.x) + 1; x++) {
      const terrain = tileAt(battle, x, y);
      if (terrain === 'bridge' || terrain === 'ford') return true;
      if (terrain === 'mountain') mountains++;
    }
  }
  return battle.map.template === 1 && mountains >= 2;
}

function strikeOrder(shot, target) {
  return key(shot.spot) === key(shot.shooter)
    ? { type: 'attack', unitId: shot.shooter.id, targetId: target.id }
    : { type: 'move', unitId: shot.shooter.id, ...shot.spot };
}

// Execute the actual capture sequence on a copy, including counters and cells occupied by previous attackers.
function safeAfterFocus(board, targetId, choke) {
  const preview = modelFor(board, 127441);
  const battle = preview.battle;
  const target = battle.units.find(unit => unit.id === targetId);
  for (let step = 0; alive(target); step++) {
    const shot = focusPlan(battle, target)?.[0];
    if (!shot || step >= battle.units.length * 2) return false;
    applyAction(preview, strikeOrder(shot, target));
    if (preview.result) return preview.result.winner === 'player';
  }
  if (advancedCommanderAtRisk(battle)) return false;
  const commander = alliesOf(battle).find(unit => unit.id === 'player-0');
  if (!choke && battle.mode === 'attack' &&
      alliesOf(battle).filter(unit => unit !== commander && distance(unit, commander) <= 3).length < 2) return false;
  // Include sequential breaches of the city core and surviving guards, even on defense.
  for (const seed of [23, 709]) {
    const reply = modelFor(battle, seed);
    if (seed === 23) reply.tryEnemySkill = () => false;
    for (const unit of alliesOf(reply.battle).filter(canAct)) reply.battleWait(unit.id);
    reply.endBattleTurn();
    if (reply.result && reply.result.winner !== 'player') return false;
    if (reply.battle && battle.mode === 'attack') {
      const lead = reply.battle.units.find(unit => unit.id === 'player-0');
      if (!alive(lead) || lead.troops < commander.troops * .7) return false;
    }
  }
  return true;
}

export function createAdvancedBattlePlanner() {
  let previousBattle, checkedDay, trap;
  return function plan(battle) {
    if (!battle || battle.deployment || !alliesOf(battle).some(canAct)) return null;
    if (previousBattle !== battle) {
      previousBattle = battle;
      checkedDay = null;
      trap = null;
    }
    if (trap && battle.turn > trap.day + 1) trap = null;
    if (!trap && checkedDay !== battle.turn) {
      checkedDay = battle.turn;
      const retreat = findRetreat(battle);
      if (retreat) {
        trap = { day: battle.turn, preyId: retreat.prey.id, choke: retreat.choke, before: modelFor(battle, 23).battle };
        return { type: 'move', unitId: retreat.bait.id, ...retreat.retreat, lureTarget: trap.preyId };
      }
    }
    if (trap?.day === battle.turn && !advancedCommanderAtRisk(battle)) {
      const unit = alliesOf(battle).find(canAct);
      if (unit) return { type: 'wait', unitId: unit.id };
    }
    if (trap && battle.turn === trap.day + 1) {
      const prey = battle.units.find(unit => unit.id === trap.preyId);
      if (checkedDay !== battle.turn) {
        checkedDay = battle.turn;
        const start = trap.before.units.find(unit => unit.id === trap.preyId);
        if (!pocket(trap.before, battle, start)) trap = null;
      }
      if (trap && safeAfterFocus(battle, trap.preyId, trap.choke)) {
        const shot = focusPlan(battle, prey)?.[0];
        if (shot) return strikeOrder(shot, prey);
        if (!alive(prey)) return { type: 'wait', unitId: alliesOf(battle).find(canAct).id };
      }
    }
    trap = null;
    return planAdvancedAutoBattleAction(battle);
  };
}
