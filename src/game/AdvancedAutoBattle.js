import {planAfterPass} from './BattleCore.js';
import {artOutcome} from './ArtTactics.js';
import {tacticCost} from './Cultivation.js';
import {tacticRefund,troopDamage} from './Relics.js';
import {chargeDirection} from './ArmyBranches.js';
import {fieldScore,worthRescuing} from './BattleActionScores.js';
import {counterField,isFormation} from './Formations.js';
import { cleansingArt, pinned, passDestination, resolveValue, supportValue } from './BattleArts.js';
import { heldDamage, strikePlan } from './StrikePlan.js';
import {
  alive, canAct, actionBlocked, effectiveCondition, attackDamage, normalAttackDamage, attackError, battleTerrainEffects,
  recoveryLimit, counterattackChance, distance, distanceField, movementCostKey, battleMovementBudget,
  reachableTiles, BATTLE_SKILLS as SKILLS, skillRecipients, skillDamage, tacticHit, skillStatus, knockback, skillError, skillLearningPath, skillSuccessChance, tileAt
} from './BattleCore.js?v=20261204-battle-facing';
import {upkeep,siteScore} from './FieldTactics.js';
import { GameModel } from './GameModel.js?v=20261204-advanced-auto';
import { isRiverTile } from './TerrainKinds.js';

const positionKey = point => `${point.x},${point.y}`;
const samePosition = (a, b) => a.x === b.x && a.y === b.y;
const isNavy = unit => ['水军', '水兵'].includes(unit.armsType);
const affectsAction = condition => ['rout', 'stone', 'confusion', 'bind', 'dread'].includes(condition);
const harmfulAllyCondition = condition => affectsAction(condition) || condition === 'silence';
const maxSkillDistance = 8; // Both coordinates of the 9×9 skill mask can be offset by up to four.
const maxAttackDistance = 4;
const commanderId = 'player-0';
const enemyCommanderId = 'enemy-0';
const isolatedGarrisonRiskScale = .35;

function learnedSkills(unit) {
  return [...skillLearningPath(unit)]
    .filter(([id, level]) => (unit.level || 1) >= level && unit.mp >= tacticCost(unit,SKILLS[id]) && (!SKILLS[id].resolveCost || resolveValue(unit) === 100) && SKILLS[id].target !== 'none')
    .map(([id]) => ({ id, ...SKILLS[id], cost:tacticCost(unit,SKILLS[id]) }));
}

function prepareThreats(battle, enemies) {
  return enemies.filter(alive).filter(enemy => !actionBlocked(enemy)).map(enemy => {
    const ready = { ...enemy, moved: false, acted: false, moveDistance:0, chargeDir:undefined };
    const canMarch = !pinned(ready) && tileAt(battle, ready.x, ready.y) !== 'city';
    // A manned city holds position in the current enemy controller.
    const origins = canMarch ? [ready, ...reachableTiles(battle, ready).map(p => ({ ...ready, x: p.x, y: p.y, moved: true, moveDistance:distance(ready,p), chargeDir:chargeDirection(ready,p.path) }))] : [ready];
    const skills = battle.rangeRule === 'modern' || ready.status?.silence ? [] : learnedSkills(ready).filter(skill => skill.target === 'enemy');
    return { enemy: ready, origins, skills };
  });
}

// Count at most one action per enemy and one attacking unit per firing cell.
function combineThreats(attacks, key) {
  const ranked = attacks.map(options => [...options].sort((a, b) => b[key] - a[key]));
  ranked.sort((a, b) => b[0][key] - a[0][key]);
  const occupied = new Set();
  let total = 0;
  for (const options of ranked) {
    const shot = options.find(option => option[key] > 0 && !occupied.has(option.origin));
    if (!shot) continue;
    occupied.add(shot.origin);
    total += shot[key];
  }
  return total;
}

function measureThreat(battle, threats, target, considerSkills = false) {
  const attacks = [];
  let lethalSkill = 0;
  for (const { enemy, origins, skills } of threats) {
    if (distance(enemy, target) > battleMovementBudget(battle, enemy) + (considerSkills && skills.length ? maxSkillDistance : maxAttackDistance)) continue;
    const options = [];
    for (const origin of origins) {
      const range = distance(origin, target);
      const normalPower = range <= maxAttackDistance && !attackError(battle, origin, target, { ignoreAction: true }) ? heldDamage(battle,target,normalAttackDamage(battle, origin, target)) : 0;
      const normalHit = troopDamage(target, normalPower);
      const normal = normalHit.escaped ? normalHit.losses : normalPower;
      let expected = normal;
      if (considerSkills && range <= maxSkillDistance) for (const skill of skills) {
        if (counterField(battle,origin,skill) || skillError(battle, origin, skill.id, target)) continue;
        const damage = skillDamage(battle, origin, target, skill.id);
        const chance = skillSuccessChance(origin, target, skill.id);
        // Enemy selection and casting are both probabilistic. Keep the separate kill check.
        const hit = tacticHit(target, skill, damage);
        const impact = skill.condition === 'rout' ? target.troops : hit.escaped ? hit.losses
          : damage + (effectiveCondition(target,skill) === 'stone' ? target.troops / 8 : 0);
        expected = Math.max(expected, impact * chance * .4);
        if (impact >= target.troops) lethalSkill = Math.max(lethalSkill, chance);
      }
      if (expected) options.push({ origin: positionKey(origin), normal, expected });
    }
    if (options.length) attacks.push(options);
  }
  const expected = combineThreats(attacks, 'expected');
  const normal = considerSkills ? combineThreats(attacks, 'normal') : expected;
  return { normal, expected, lethalSkill, attackers: attacks.length };
}

function commanderDanger(battle, commander, threats) {
  if (!alive(commander)) return { critical: true, penalty: 10000 };
  const { normal, expected, lethalSkill } = measureThreat(battle, threats, commander, true);
  const stoneLoss = commander.status?.stone ? Math.floor(commander.troops / 8) : 0;
  const pressure = expected + stoneLoss;
  const critical = normal + stoneLoss >= commander.troops || lethalSkill >= .65;
  return { critical, penalty: Math.min(pressure, commander.troops) * .85
    + Math.max(0, pressure - commander.troops * .28) * 2.1
    + (critical ? 2600 : 0) + lethalSkill * 410 };
}

export function advancedCommanderAtRisk(battle) {
  if (!battle || battle.mode !== 'attack') return false;
  const commander = battle.units.find(unit => unit.id === commanderId);
  if (!alive(commander)) return true;
  const enemies = battle.units.filter(unit => unit.side === 'enemy' && alive(unit));
  const threats = prepareThreats(battle, enemies);
  if (commanderDanger(battle, commander, threats).critical) return true;
  if (!enemies.some(enemy => distance(enemy, commander) <= battleMovementBudget(battle, enemy) + maxSkillDistance)) return false;
  // Check attacks in order as an early loss can open a firing line or break a screen.
  if (!GameModel.commanderSurvivesEnemyTurn(battle, 0, { skipSkills: true })) return true;
  // Probe independent RNG streams rather than predicting the actual hidden sequence.
  return threats.some(({ skills }) => skills.length) && [13579, 127441, 293003].some(seed =>
    !GameModel.commanderSurvivesEnemyTurn(battle, seed));
}

function coreDanger(battle, threats) {
  const core = battle.map.objective;
  const defender = battle.units.find(unit => unit.side === 'player' && alive(unit) && samePosition(unit, core));
  if (!defender) {
    return threats.some(threat => threat.origins.some(origin => samePosition(origin, core))) ? 3600 : 0;
  }
  const { normal, expected, lethalSkill } = measureThreat(battle, threats, defender, true);
  if (normal >= defender.troops || lethalSkill >= .65) return 1300;
  return Math.min(expected, defender.troops) * .22;
}

function project(battle, changes) {
  return { ...battle, units: battle.units.map(unit => changes.get(unit.id) || unit) };
}

function movesTo(battle, unit, spot) {
  const moved = { ...unit, x: spot.x, y: spot.y, moved: true, moveDistance: distance(unit, spot), chargeDir:chargeDirection(unit,spot.path) };
  return project(battle, new Map([[unit.id, moved]]));
}

function prepareAttackCoverage(battle, formations, enemies, protectedUnit) {
  const byTarget = new Map(enemies.map(enemy => [enemy.id, []]));
  for (const { unit, moves } of formations) {
    if (unit.id === protectedUnit?.id) continue;
    const strikeDistance = (unit.moved ? 0 : battleMovementBudget(battle, unit) - 1) + maxAttackDistance;
    const nearby = enemies.filter(enemy => distance(unit, enemy) <= strikeDistance);
    if (!nearby.length) continue;
    const shots = new Map(nearby.map(enemy => [enemy.id, []]));
    for (const spot of [unit, ...moves]) {
      const origin = spot === unit ? unit : { ...unit, x: spot.x, y: spot.y, moved: true, moveDistance:distance(unit,spot), chargeDir:chargeDirection(unit,spot.path) };
      const board = spot !== unit && battle.rangeRule === 'modern'
        ? project(battle, new Map([[unit.id, origin]])) : battle;
      for (const enemy of nearby) {
        if (distance(origin, enemy) > maxAttackDistance || attackError(board, origin, enemy)) continue;
        const damage = normalAttackDamage(board, origin, enemy);
        const defender = { ...enemy, troops: enemy.troops - troopDamage(enemy, damage).losses };
        const counter = counterattackChance(board, defender, origin);
        if (counter && troopDamage(origin, attackDamage(board, defender, origin, .25)).losses >= origin.troops) continue;
        shots.get(enemy.id).push({ cell: positionKey(origin), origin, damage });
      }
    }
    for (const [id, options] of shots) if (options.length) {
      options.sort((a, b) => b.damage - a.damage);
      byTarget.get(id).push({ id: unit.id, options });
    }
  }
  for (const groups of byTarget.values()) groups.sort((a, b) => b.options[0].damage - a.options[0].damage);
  return byTarget;
}

function focusFireBonus(battle, unit, plan, enemies, coverage, exposure, protectedUnit) {
  if (!coverage.size || unit.id === protectedUnit?.id) return 0;
  let bonus = 0;
  for (const enemy of enemies) {
    const after = plan.changes.get(enemy.id);
    if (!alive(after) || (after.troops >= enemy.troops && after.shadowUsed === enemy.shadowUsed)) continue;
    const firingCells = new Set([positionKey(unit)]);
    let followUp = 0;
    let target = after;
    let allies = 0;
    for (const group of coverage.get(enemy.id)) {
      if (group.id === unit.id) continue;
      const shot = group.options.find(option => {
        if (firingCells.has(option.cell)) return false;
        if (battle.rangeRule !== 'modern') return true;
        const board = project(battle, new Map([[group.id, option.origin]]));
        return !attackError(board, option.origin, after);
      });
      if (!shot) continue;
      firingCells.add(shot.cell);
      const hit = troopDamage(target, shot.damage, Math.max(0, after.troops - followUp));
      if (hit.escaped) {
        target = {...target,shadowUsed:true};
        followUp += hit.losses;
      } else followUp += shot.damage;
      allies++;
    }
    if (!allies) continue;
    // Prefer follow-up damage that can finish the target before its next action.
    const completion = Math.min(1, followUp / after.troops);
    if (completion < .68) continue;
    const isolation = Math.max(.25, 1 - Math.max(0, exposure.attackers - 1) * .24);
    const commitment = followUp >= after.troops ? 1 : .4;
    const value = (112 + Math.min(80, (enemy.troops - after.troops) * .42) + Math.min(2, allies - 1) * 22)
      * completion * commitment * isolation * plan.chance;
    bonus = Math.max(bonus, value);
  }
  return bonus;
}

function defeatBonus(battle, enemy) {
  return battle.mode === 'defend' && enemy.id === enemyCommanderId ? 4500 : 100 + Math.min(120, enemy.initialTroops * .08 || enemy.troops * .08);
}

function damageValue(battle, enemy, lost) {
  const fraction = lost / Math.max(1, enemy.troops);
  const closeToCore = battle.mode === 'defend' ? Math.max(0, 7 - distance(enemy, battle.map.objective)) : 0;
  const targetWeight = battle.mode === 'defend' && enemy.id === enemyCommanderId ? 1.55 : 1;
  return lost * targetWeight * (1 + closeToCore * .045) + fraction * 70
    + (fraction >= 1 ? defeatBonus(battle, enemy) : 0);
}

function attackOption(battle, unit, enemy) {
  const strike = strikePlan(battle,unit,enemy);
  const damage = strike.hit.losses;
  const defender = { ...enemy, troops: enemy.troops - damage, heartMirrorUsed: true,
    ...(strike.hit.escaped ? {shadowUsed:true} : {}) };
  const chance = strike.chance;
  const reply = troopDamage(unit, chance ? attackDamage(battle, strike.responder, unit, .25) : 0);
  const counter = reply.losses;
  const changes = new Map([[defender.id, defender]]);
  let bonus = 0;
  for (const hit of strike.secondary) {
    const previous = changes.get(hit.unit.id) || hit.unit;
    changes.set(hit.unit.id, { ...previous, troops: previous.troops - hit.losses, ...(hit.escaped ? {shadowUsed:true} : {}) });
    bonus += damageValue(battle, hit.unit, hit.losses);
  }
  if (counter || reply.escaped) changes.set(unit.id, { ...unit, troops: unit.troops - counter, ...(reply.escaped ? {shadowUsed:true} : {}) });
  const victory = !alive(defender) && (battle.mode === 'defend' && defender.id === enemyCommanderId ||
    battle.units.filter(other => other.side === 'enemy' && alive(other)).length === 1);
  return { type: 'attack', unitId: unit.id, targetId: enemy.id, changes, chance: 1, victory,
    score: damageValue(battle, enemy, damage) + bonus - counter * chance * 1.2 - (counter >= unit.troops ? 400 : 0) };
}

function projectArt(battle,unit,skill,target,changes) {
  if (!skill.resolveCost) return 0;
  const power = skillDamage(battle,unit,target,skill.id);
  const plan=artOutcome(battle,unit,skill.id,target,skill.target === 'enemy' ? tacticHit(target,skill,power).losses : power);
  const caster={...(changes.get(unit.id) || unit),acted:true,resolve:0};
  if (plan?.holding) caster.holding=true;
  if (plan?.exposed) caster.exposed=true;
  if (plan?.food) caster.supplied=true;
  changes.set(unit.id,caster);
  for (const {unitId,value} of plan?.resolve || []) {
    const before=changes.get(unitId) || battle.units.find(u=>u.id===unitId);
    changes.set(unitId,{...before,resolve:value});
  }
  for (const {unitId,value} of plan?.points || []) {
    const before=changes.get(unitId) || battle.units.find(u=>u.id===unitId);
    changes.set(unitId,{...before,mp:value});
  }
  return plan?.score || 0;
}

function skillOptions(battle, unit, skill, targets, threats) {
  const affected = targets.filter(target => !skillError(battle, unit, skill.id, target));
  if (!affected.length) return [];
  if(isFormation(skill.id)){
    return affected.flatMap(target=>{
      const changes=new Map(), base=fieldScore(battle,unit,target,skill.id);
      if (base<=0) return [];
      return [{type:'skill',unitId:unit.id,targetId:target.id,skillId:skill.id,changes,chance:1,victory:false,
        score:base+projectArt(battle,unit,skill,target,changes)}];
    });
  }
  // Only collapse equivalent areas. Focused arts depend on the selected unit.
  const choices = skill.area && !skill.focus && !skill.resolveCost ? [affected.reduce((best, target) =>
    skillSuccessChance(unit, target, skill.id) > skillSuccessChance(unit, best, skill.id) ? target : best)] : affected;
  return choices.filter(target=>worthRescuing(battle,unit,skill.id,skill.area?affected:[target])).map(target => {
    const changes = new Map();
    let value = 0;
    for (const recipient of skillRecipients(battle,unit,skill.id,target,affected)) {
      const power = skillDamage(battle, unit, recipient, skill.id);
      const status = skillStatus(recipient,skill.id,unit);
      if (skill.target === 'ally') {
        if (skill.id === 'bridgeStand' || skill.guards) {
          value += supportValue(battle,unit,recipient,skill.id);
          changes.set(unit.id,{...unit,resolve:0,acted:true,...(skill.guards ? {guarding:recipient.id} : {holding:true})});
          continue;
        }
        const gain = Math.max(0, Math.min(power, recoveryLimit(recipient) - recipient.troops));
        const isCommander = battle.mode === 'attack' && recipient.id === commanderId;
        const urgency = recipient.troops < 400 ? 1.28 : 1;
        value += gain * (isCommander ? 1.08 : .64) * urgency;
        if (actionBlocked(recipient) && !status.stone && !status.confusion) value += isCommander ? 260 : 105;
        // A missed reinforcement leaves a critically wounded, disabled unit
        // exposed through the enemy phase. A cleansing art removes that risk.
        if (battle.buildRules===1 && cleansingArt(skill.id) && actionBlocked(recipient) &&
            recipient.troops*4<=recipient.initialTroops) value+=Math.min(135,recipient.initialTroops*.05);
        if (cleansingArt(skill.id) && !actionBlocked(recipient) &&
            (recipient.status?.silence || pinned(recipient))) value+=90;
        if (skill.condition === 'ward' && !recipient.status?.ward && !recipient.moved && !recipient.acted &&
          threats.some(({ enemy }) => distance(enemy, recipient) <= 3)) value += 38;
        changes.set(recipient.id, { ...recipient, troops: recipient.troops + gain, status });
      } else {
        const hit = tacticHit(recipient,skill,power);
        const lost = skill.condition === 'rout' ? recipient.troops : hit.losses;
        const next = { ...recipient, troops: recipient.troops - hit.losses, status, ...(hit.escaped ? {shadowUsed:true} : {}) };
        if(skill.id==='crescent') Object.assign(next,knockback(battle,unit,recipient,hit.losses));
        value += damageValue(battle, recipient, lost);
        if (alive(next) && effectiveCondition(recipient,skill) && !recipient.status?.[skill.condition]) {
          const near = battle.units.some(other => other.side === unit.side && alive(other) && distance(other, recipient) <= 4);
          const scale = near ? 1 : .4;
          if (['stone', 'confusion'].includes(skill.condition) && !actionBlocked(recipient)) {
            value += Math.min(220, 40 + recipient.troops * .13) * scale + (skill.condition === 'stone' ? recipient.troops * .1 : 0);
          }
          if (skill.condition==='dread' && !actionBlocked(recipient)) value+=70+Math.min(120,recipient.troops*.04);
          if (skill.condition === 'bind' && !actionBlocked(recipient) && tileAt(battle, recipient.x, recipient.y) !== 'city') value += 32 * scale;
          if (skill.condition === 'silence' && learnedSkills(recipient).length) value += 34 * scale;
        }
        changes.set(recipient.id, next);
      }
    }
    if (skill.supplies) {
      const remaining = battle.supplies?.[target.side] || 0;
      const loss = Math.min(remaining, skillDamage(battle, unit, target, skill.id, skill.supplies));
      value += loss * .15 + (remaining > 0 && loss === remaining ? 550 : 0);
    }
    if (skill.id === 'dragonPass') changes.set(unit.id, {...unit,...passDestination(unit,target),resolve:0,acted:true});
    if (value>0 || skill.id==='riverSong' || skill.id==='supplyTrain') value+=projectArt(battle,unit,skill,target,changes);
    const chance = skillSuccessChance(unit, target, skill.id);
    const expectedCost = skill.cost - chance * tacticRefund(unit, skill.cost);
    const victory = skill.target === 'enemy' && (battle.mode === 'defend' &&
      changes.has(enemyCommanderId) && !alive(changes.get(enemyCommanderId)) ||
      battle.units.every(other => other.side !== 'enemy' || !alive(changes.get(other.id) || other)));
    return { type: 'skill', unitId: unit.id, targetId: target.id, skillId: skill.id, changes, chance, victory,
      score: value * chance - expectedCost * 2.5 };
  });
}

function tacticalOptions(battle, unit, players, enemies, skills, threats) {
  const options = [];
  for (const enemy of enemies) if (!attackError(battle, unit, enemy)) options.push(attackOption(battle, unit, enemy));
  for (const skill of skills) {
    if (skill.target === 'ally' && harmfulAllyCondition(skill.condition)) continue;
    if (counterField(battle,unit,skill) || skillError(battle, unit, skill.id)) continue;
    options.push(...skillOptions(battle, unit, skill, skill.target === 'ally' ? players : enemies, threats));
  }
  return options;
}

function closest(unit, units) {
  return units.reduce((best, other) => !best || distance(unit, other) < distance(unit, best) ? other : best, null);
}

function positionValue(battle, origin, unit, context) {
  const { players, enemies, field, urgency, pressingGarrison } = context;
  const terrain = battleTerrainEffects(battle, unit);
  const core = battle.map.objective;
  const retreatingCommander = battle.mode === 'attack' && unit.id === commanderId && players.length > 1 && !pressingGarrison;
  const costBefore = field.get(positionKey(origin));
  const costAfter = field.get(positionKey(unit));
  const troopFraction = Math.min(1, unit.troops / (unit.initialTroops || unit.troops));
  let score = (costBefore != null && costAfter != null ? costBefore - costAfter : 0)
    * (retreatingCommander ? 9 : (pressingGarrison ? 36 + 32 * troopFraction : 20) * urgency);
  score+=siteScore(battle,unit,unit);
  if (battle.mode === 'defend') {
    const garrison = players.find(ally => samePosition(ally, core));
    if (!garrison || garrison.id === unit.id) {
      if (samePosition(unit, core)) score += 100;
      if (samePosition(origin, core) && !samePosition(unit, core)) score -= 155;
    }
    score -= Math.max(0, distance(unit, core) - 6) * 14;
  }
  const closestEnemy = closest(unit, enemies);
  const near = closestEnemy ? distance(unit, closestEnemy) : Infinity;
  if (near <= 8) {
    score += terrain.defense * .52 + terrain.attack * .43 + terrain.rangeChange * 18;
    if (isRiverTile(terrain.tile) && !isNavy(unit)) score -= 42;
    if (retreatingCommander && near < 4) score -= (4 - near) * 25;
    const ally = closest(unit, players.filter(other => other.id !== unit.id));
    if (ally) score += near <= 5 ? 27 - Math.min(7, distance(unit, ally)) * 8 : 0;
    if (closestEnemy && samePosition(closestEnemy, core) && battle.mode === 'attack') score += Math.max(0, 4 - near) * 12;
  }
  return score;
}

function unitDanger(unit, threat, battle, pressingGarrison) {
  if (unit.id === commanderId && battle.mode === 'attack') return 0;
  if (threat >= unit.troops) return unit.troops * .92 + 160;
  // Several attackers can sustain pressure while an isolated garrison can only answer once per turn.
  return threat * (pressingGarrison ? .10 : .7);
}

function evaluate(battle, candidate, context) {
  const { enemies, protectedUnit, baseline, baselineCore, pressingGarrison } = context;
  const afterMove = candidate.board;
  const option = candidate.follow;
  const afterAction = option ? project(afterMove, option.changes) : afterMove;
  const projectedUnit = afterAction.units.find(unit => unit.id === candidate.plan.unitId);
  const threats = prepareThreats(afterAction, afterAction.units.filter(unit => unit.side === 'enemy'));
  if (protectedUnit?.id === projectedUnit.id && !alive(projectedUnit)) return -Infinity;
  if (option?.victory && option.chance === 1) return candidate.plan.type === 'move' ? 11000 : 12000;
  const risk = unitDanger(projectedUnit, measureThreat(afterAction, threats, projectedUnit).expected, battle, pressingGarrison);
  let score = candidate.score - risk + candidate.actingRisk * .6;
  if (protectedUnit) {
    const lead = afterAction.units.find(unit => unit.id === protectedUnit.id);
    const danger = commanderDanger(afterAction, lead, threats);
    const failure = option && option.chance < 1 ? commanderDanger(afterMove,
      afterMove.units.find(unit => unit.id === protectedUnit.id), prepareThreats(afterMove, enemies)) : danger;
    if (!baseline.critical && (danger.critical || failure.critical)) return -Infinity;
    const threatChange = baseline.penalty - danger.penalty * (option?.chance ?? 1) - failure.penalty * (1 - (option?.chance ?? 1));
    score += threatChange * (pressingGarrison && !danger.critical && !failure.critical ? isolatedGarrisonRiskScale : 1);
  }
  if (battle.mode === 'defend') {
    const danger = coreDanger(afterAction, threats);
    const fail = option && option.chance < 1 ? coreDanger(afterMove, prepareThreats(afterMove, enemies)) : danger;
    score += baselineCore - (danger * (option?.chance ?? 1) + fail * (1 - (option?.chance ?? 1)));
  }
  return score;
}

function reviewCommanderSafety(battle, ranked) {
  if (!ranked.length) return null;
  const leading = ranked[0].candidate;
  if (leading.follow?.victory && leading.follow.chance === 1) return leading;
  const projected = candidate => candidate.follow && candidate.follow.chance === 1
    ? project(candidate.board, candidate.follow.changes) : candidate.board;
  if (!advancedCommanderAtRisk(projected(leading))) return leading;
  // If forced to finish the day with one unit, prefer a safe fallback even at the cost of a good attack.
  const alternatives = ranked.slice(1, 7);
  return alternatives.find(({ candidate }) => !advancedCommanderAtRisk(projected(candidate)))?.candidate ||
    (advancedCommanderAtRisk(battle) ? leading : null);
}

export function planAdvancedAutoBattleAction(battle) {
  if (!battle || battle.deployment) return null;
  const players = battle.units.filter(unit => unit.side === 'player' && alive(unit));
  const enemies = battle.units.filter(unit => unit.side === 'enemy' && alive(unit));
  const active = players.filter(canAct);
  if (!active.length || !enemies.length) return null;
  const passing=players.find(u=>u.afterPass && canAct(u));
  if(passing)return planAfterPass(battle,passing);
  const core = battle.map.objective;
  const protectedUnit = battle.mode === 'attack' ? players.find(unit => unit.id === commanderId) : null;
  const formations = active.map(unit => ({ unit, moves: reachableTiles(battle, unit) }));
  const coverage = formations.length > 1 ? prepareAttackCoverage(battle, formations, enemies, protectedUnit) : new Map();
  const threats = prepareThreats(battle, enemies);
  const baseline = protectedUnit ? commanderDanger(battle, protectedUnit, threats) : null;
  const baselineCore = battle.mode === 'defend' ? coreDanger(battle, threats) : 0;
  const garrison = enemies.length === 1 && samePosition(enemies[0], core) ? enemies[0] : null;
  const pressingGarrison = battle.mode === 'attack' && Boolean(garrison) && players.length >= 3;
  const context = { players, enemies, threats, protectedUnit, baseline, baselineCore, pressingGarrison };
  const defenseFocus = battle.mode === 'defend' ? closest(core, enemies) : null;
  const ration = upkeep(battle,'player',players.reduce((total, unit) => total + unit.troops, 0));
  const daysOfFood = ration ? (battle.supplies?.player ?? Infinity) / ration : Infinity;
  const daysLeft = Math.min((battle.turnLimit || 30) - battle.turn, daysOfFood);
  const urgency = battle.mode === 'attack' ? 1 + (daysLeft <= 17 ? .25 : 0) + (daysLeft <= 8 ? .4 : 0) : 1;
  const garrisoned = players.some(ally => samePosition(ally, core));
  const goal = defenseFocus && (garrisoned || distance(defenseFocus, core) > 5) ? defenseFocus : core;
  const fields = new Map();
  const candidates = [];
  let wait = null;

  for (const { unit, moves } of formations) {
    const capture = battle.mode === 'attack' && moves.find(move => samePosition(move, core));
    if (capture) return { type: 'move', unitId: unit.id, ...capture };
    const skills = learnedSkills(unit);
    const currentExposure = measureThreat(battle, threats, unit);
    const actingRisk = unitDanger(unit, currentExposure.expected, battle, pressingGarrison);
    const holding = { type: 'wait', unitId: unit.id };
    if (!wait || (wait.unitId === protectedUnit?.id && unit.id !== protectedUnit.id)) wait = holding;
    const fieldKey = movementCostKey(unit);
    if (!fields.has(fieldKey)) fields.set(fieldKey, distanceField(battle, unit, goal));
    const local = { ...context, field: fields.get(fieldKey), urgency };
    const direct = tacticalOptions(battle, unit, players, enemies, skills, threats);
    for (const option of direct) {
      // Keep firing from an established position to overcome the garrison's daily recovery.
      const holdRange = pressingGarrison && option.targetId === garrison.id ? 30 : 0;
      const score = option.score + holdRange + focusFireBonus(battle, unit, option, enemies, coverage, currentExposure, protectedUnit);
      candidates.push({ board: battle, plan: option, follow: option, score, actingRisk, rank: score });
    }

    const advances = [];
    const attacks = [];
    const escapes = [];
    for (const move of moves) {
      const board = movesTo(battle, unit, move);
      const moved = board.units.find(other => other.id === unit.id);
      const allies = players.map(other => other.id === moved.id ? moved : other);
      const position = positionValue(board, unit, moved, local) - move.cost * 2.2;
      const exposure = measureThreat(board, threats, moved, unit.id === protectedUnit?.id);
      const cost = unit.id === protectedUnit?.id
        ? exposure.expected * 1.4 * (pressingGarrison ? isolatedGarrisonRiskScale : 1)
        : unitDanger(moved, exposure.expected, battle, pressingGarrison);
      const plan = { type: 'move', unitId: unit.id, ...move };
      const advance = { board, plan, score: position, actingRisk, rank: position - cost + actingRisk * .6 };
      advances.push(advance);
      if (unit.id === protectedUnit?.id) escapes.push({ candidate: advance, exposure: exposure.expected + exposure.lethalSkill * unit.troops });
      const options = tacticalOptions(board, moved, allies, enemies, skills, threats).map(option => ({
        option, value: option.score + focusFireBonus(board, moved, option, enemies, coverage, exposure, protectedUnit)
      })).sort((a, b) => b.value - a.value);
      for (const { option, value } of options.slice(0, 2)) {
        const score = value * .93 + position + 6;
        attacks.push({ board, plan, follow: option, score, actingRisk, rank: score - cost + actingRisk * .6 });
      }
    }
    // Exact threat checks are reserved for credible moves, including safe retreats that make no progress.
    advances.sort((a, b) => b.rank - a.rank);
    attacks.sort((a, b) => b.rank - a.rank);
    escapes.sort((a, b) => a.exposure - b.exposure || b.candidate.rank - a.candidate.rank);
    const selected = new Set([...advances.slice(0, 4), ...attacks.slice(0, 4), ...escapes.slice(0, 3).map(item => item.candidate)]);
    if (protectedUnit && baseline.penalty > 100) {
      const nearest = closest(protectedUnit, enemies);
      const screens = advances.filter(item => distance(item.plan, protectedUnit) <= 3 && distance(item.plan, nearest) < distance(protectedUnit, nearest));
      for (const screen of screens.slice(0, 3)) selected.add(screen);
    }
    candidates.push(...selected);
  }

  const ranked = candidates.map(candidate => ({ candidate, score: evaluate(battle, candidate, context) }))
    .filter(item => item.score > -Infinity).sort((a, b) => b.score - a.score);
  let best = ranked[0]?.score > 0 ? ranked[0].candidate.plan : wait;
  if (protectedUnit && active.length === 1 && baseline.penalty >= 180 &&
    (best.type !== 'wait' || baseline.critical)) {
    const chosen = reviewCommanderSafety(battle, ranked);
    best = chosen?.plan || wait;
  }
  if (best.type === 'move') return best;
  return { type: best.type, unitId: best.unitId, targetId: best.targetId, skillId: best.skillId };
}
