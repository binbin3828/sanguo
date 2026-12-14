import { alive, actionBlocked, canAttack, counterattackChance, distance, normalAttackDamage, occupantAt, tileAt } from './BattleCore.js';
import { focusField } from './Formations.js';
import { strongPoint, pinned, passDestination } from './BattleArts.js';
import { extraHits, hasRelic, troopDamage } from './Relics.js';

export function activeGuard(battle,target) {
  return battle.units.find(u => u.guarding && u.guarding === target.id && u.side === target.side &&
    alive(u) && !actionBlocked(u) && distance(u,target) === 1);
}

export function heldDamage(battle,target,damage) {
  if (!target.holding) return damage;
  return Math.ceil(damage * (strongPoint(tileAt(battle,target.x,target.y)) ? .5 : .7));
}

function penetratingHit(battle, source, target, damage) {
  if (source.leadership == null || !hasRelic(source, '丈八矛') || distance(source, target) !== 1) return null;
  const rear = passDestination(source, target);
  if ([target, rear].some(({x,y}) => [null, 'wall', 'river'].includes(tileAt(battle, x, y)))) return null;
  const unit = occupantAt(battle, rear.x, rear.y);
  const losses = Math.floor(Math.min(damage, target.troops) * 35 / 100);
  return unit && unit.side !== source.side && losses
    ? {unit, losses:Math.min(unit.troops, losses), reason:'丈八矛贯穿'} : null;
}

// Pure single-action plan. Only the original direct attack can be intercepted.
export function strikePlan(battle, source, target, multiplier = 1, onBond) {
  const traits=[];
  let damage = heldDamage(battle,target,normalAttackDamage(battle, source, target, multiplier,traits,onBond));
  const guard = activeGuard(battle,target);
  const shared = guard ? Math.min(guard.troops-1, Math.floor(damage/2)) : 0;
  damage -= shared;
  const baseLoss = troopDamage(target, damage).losses;
  // The mark can finish the direct target, but its bonus never feeds secondary damage.
  const mark=focusField(battle,source,target);
  const bonus=mark?Math.min(360,Math.ceil(damage*.4)):0;
  damage+=bonus;
  const hit = troopDamage(target, damage);
  const penetration = penetratingHit(battle, source, target, baseLoss);
  const secondary = penetration ? [penetration] : extraHits(battle,source,target,baseLoss,hit.losses===target.troops);
  for (const hit of secondary) {
    const remaining = hit.unit.troops - (hit.unit === guard ? shared : 0);
    const outcome = troopDamage(hit.unit, hit.losses, remaining);
    hit.losses = outcome.losses;
    if (outcome.escaped) hit.escaped = true;
  }
  if (shared) {
    secondary.unshift({unit:guard,losses:shared,reason:'护卫分担'});
  }
  const candidate = guard || target;
  const remaining = candidate.troops - (guard
    ? secondary.reduce((sum,h)=>sum+(h.unit === guard ? h.losses : 0),0) : hit.losses);
  const responder = {...candidate,troops:Math.max(0,remaining)};
  const riposte = Boolean((guard || target.holding) && !candidate.guardSpent && !pinned(candidate) &&
    alive(responder) && canAttack(battle,responder,source));
  const chance = riposte ? 1 : guard ? 0 : counterattackChance(battle,responder,source);
  return {damage,hit,traits,mark,bonus,secondary,candidate,responder,riposte,chance};
}
