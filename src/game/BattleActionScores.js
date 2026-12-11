import { attackDamage, normalAttackDamage, counterattackChance, distance, availableSkills, skillError, skillDamage, skillSuccessChance, battleTroopCapacity } from './BattleCore.js?v=20261204-troop-only';

export function attackScore(battle, unit, target) {
  const damage = Math.min(target.troops, normalAttackDamage(battle, unit, target));
  const counterChance = counterattackChance(battle, target, unit);
  const counterLoss = counterChance ? attackDamage(battle, target, unit, .25) * counterChance : 0;
  const core = battle.map.objective;
  const defending = battle.mode === (unit.side === 'player' ? 'defend' : 'attack');
  const coreThreat = defending ? Math.max(0, 6 - distance(target, core)) * 6 : 0;
  const commanderId = unit.side === 'player' ? 'enemy-0' : 'player-0';
  return damage + (damage >= target.troops ? 85 : 0) + (target.id === commanderId ? 35 : 0) + coreThreat - counterLoss;
}

// Compare expected benefit with a normal attack; avoid spending MP on scouting or random weather.
export function bestSkill(battle, unit) {
  let best = null;
  for (const skill of availableSkills(battle, unit)) {
    if (!skill.available || skill.target === 'none' || (skill.target === 'ally' && ['confusion', 'stone', 'silence', 'bind', 'rout'].includes(skill.condition))) continue;
    for (const target of battle.units) {
      if (skillError(battle, unit, skill.id, target) !== null) continue;
      const affected = skill.area ? battle.units.filter(other => skillError(battle, unit, skill.id, other) === null) : [target];
      let benefit = 0;
      for (const recipient of affected) {
        const power = skillDamage(battle, unit, recipient, skill.id);
        if (skill.target === 'ally') {
          benefit += Math.min(power, Math.max(0, battleTroopCapacity(recipient) - recipient.troops));
        } else {
          const damage = Math.min(recipient.troops, power);
          benefit += damage + (damage >= recipient.troops ? 85 : 0);
          if (skill.condition && !recipient.status?.[skill.condition]) {
            benefit += ({ rout: recipient.troops + 85, stone: 180, confusion: 140, bind: 60, silence: 45 })[skill.condition] || 0;
          }
        }
      }
      if (skill.supplies) benefit += Math.min(battle.supplies?.[target.side] || 0, skillDamage(battle, unit, target, skill.id, skill.supplies)) * .12;
      // A miss gives no benefit but still costs the full MP and action.
      const score = benefit * skillSuccessChance(unit, target, skill.id) - skill.cost * 2;
      if (score > 0 && (!best || score > best.score)) best = { type: 'skill', unitId: unit.id, skillId: skill.id, targetId: target.id, score };
    }
  }
  return best;
}
