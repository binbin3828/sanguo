import { alive, actionBlocked, canAttack, counterattackChance, distance, normalAttackDamage, tileAt } from './BattleCore.js';
import { focusField } from './Formations.js';
import { strongPoint, pinned } from './BattleArts.js';
import { extraHits } from './Relics.js';

export function activeGuard(battle,target) {
  return battle.units.find(u => u.guarding && u.guarding === target.id && u.side === target.side &&
    alive(u) && !actionBlocked(u) && distance(u,target) === 1);
}

export function heldDamage(battle,target,damage) {
  if (!target.holding) return damage;
  return Math.ceil(damage * (strongPoint(tileAt(battle,target.x,target.y)) ? .5 : .7));
}

// Pure single-action plan. Only the original direct attack can be intercepted.
export function strikePlan(battle, source, target, multiplier = 1, onBond) {
  const traits=[];
  let damage = heldDamage(battle,target,normalAttackDamage(battle, source, target, multiplier,traits,onBond));
  const guard = activeGuard(battle,target);
  const shared = guard ? Math.min(guard.troops-1, Math.floor(damage/2)) : 0;
  damage -= shared;
  const secondary = extraHits(battle,source,target,damage);
  if (shared) {
    // A guard standing on a flank can also be hit by the weapon. Apply each loss once.
    const flank = secondary.find(h => h.unit === guard);
    if (flank) flank.losses = Math.min(guard.troops-shared,flank.losses);
    secondary.unshift({unit:guard,losses:shared,reason:'护卫分担'});
  }
  // Only the direct hit benefits. Splash, guard sharing and counters never
  // inherit the extra damage or spend additional charges.
  const mark=focusField(battle,source,target);
  const bonus=mark?Math.min(360,Math.ceil(damage*.4)):0;
  damage+=bonus;
  const candidate = guard || target;
  const remaining = candidate.troops - (guard
    ? secondary.reduce((sum,h)=>sum+(h.unit === guard ? h.losses : 0),0) : damage);
  const responder = {...candidate,troops:Math.max(0,remaining)};
  const riposte = Boolean((guard || target.holding) && !candidate.guardSpent && !pinned(candidate) &&
    alive(responder) && canAttack(battle,responder,source));
  const chance = riposte ? 1 : guard ? 0 : counterattackChance(battle,responder,source);
  return {damage,traits,mark,bonus,secondary,candidate,responder,riposte,chance};
}
