import {isFormation,fieldScore} from './Formations.js';
import { strikePlan } from './StrikePlan.js';
import { supportValue } from './BattleArts.js';
import { attackDamage, distance, availableSkills, skillTargetError, skillDamage, skillSuccessChance, recoveryLimit, battleTroopCapacity } from './BattleCore.js?v=20261204-troop-only';

const REINFORCEMENT_THRESHOLD = .4;
const MINIMUM_RECOVERY = { remedy: 120, harmony: 150 };
const CONTROL_VALUES = { stone: 180, confusion: 140, bind: 60, silence: 45, dread: 125 };

function controlValue(condition, troops) {
  if (condition === 'dread') return 70+Math.min(120,troops*.04);
  if (condition === 'stone') return CONTROL_VALUES.stone + Math.floor(troops / 8);
  if (condition === 'confusion') return CONTROL_VALUES.confusion + Math.floor(troops / 10);
  return CONTROL_VALUES[condition] || 0;
}

function replacedControlValue(unit, nextCondition, troops = unit.troops) {
  return Math.max(0, ...Object.keys(unit.status ?? {})
    .filter(condition => unit.status[condition] && condition !== nextCondition)
    .map(condition => controlValue(condition, troops)));
}

// Only the attacking commander can end a siege by falling. Prefer a
// decisive hit, but value a small scratch less than a substantial rout.
function objectiveBonus(battle,source,target,damage) {
  if(!battle.cityDefense || !damage || target.side===source.side) return 0;
  const attacking=battle.mode==='attack'?'player':'enemy';
  if(target.side!==attacking) return 0;
  const leaders=battle.attackCommanderIds ?? [attacking+'-0'];
  if(!leaders.includes(target.id)) return 0;
  if(damage>=target.troops && !battle.units.some(u=>u!==target && leaders.includes(u.id) && u.troops && !u.status?.rout)) return 5000;
  return Math.min(340,damage*1.3);
}

export function attackScore(battle, unit, target) {
  const strike = strikePlan(battle,unit,target);
  const damage = Math.min(target.troops,strike.damage);
  const counterLoss = strike.chance ? attackDamage(battle,strike.responder,unit,.25)*strike.chance : 0;
  const core = battle.map.objective;
  const defending = battle.mode === (unit.side === 'player' ? 'defend' : 'attack');
  const coreThreat = defending ? Math.max(0, 6 - distance(target, core)) * 6 : 0;
  const commanderId = unit.side === 'player' ? 'enemy-0' : 'player-0';
  const secondary = strike.secondary.reduce((sum, h) => sum+h.losses, 0);
  const bonus=battle.cityDefense?objectiveBonus(battle,unit,target,damage):target.id===commanderId?35:0;
  return damage + secondary + (damage >= target.troops ? 85 : 0) + bonus + coreThreat - counterLoss;
}

// Compare expected benefit with a normal attack; avoid spending MP on scouting or random weather.
export function bestSkill(battle, unit, { autoBattle = false, signatureOnly = false } = {}) {
  let best = null;
  for (const skill of availableSkills(battle, unit)) {
    if (signatureOnly && !skill.resolveCost) continue;
    if (!skill.available || skill.target === 'none' || (skill.target === 'ally' && ['confusion', 'stone', 'silence', 'bind', 'rout'].includes(skill.condition))) continue;
    // A scripted dash leaves the core vacant even though no move order was issued.
    if (battle.cityDefense && skill.id==='dragonPass' && distance(unit,battle.map.objective)===0 &&
        battle.mode===(unit.side==='player'?'defend':'attack')) continue;
    const eligible=battle.units.filter(target=>(skill.target==='ally')===(unit.side===target.side) &&
      skillTargetError(battle,unit,skill.id,target)===null);
    for (const target of eligible) {
      if (autoBattle && (skill.id === 'reinforce' || skill.id === 'reinforcements') &&
        target.troops / battleTroopCapacity(target) >= REINFORCEMENT_THRESHOLD) continue;
      if(isFormation(skill.id)){
        const score=fieldScore(battle,unit,target,skill.id);
        if(score>0 && (!best || score>best.score)) best={type:'skill',unitId:unit.id,skillId:skill.id,targetId:target.id,score};
        continue;
      }
      const affected = skill.area ? eligible : [target];
      let benefit = 0;
      let cleansedControl = 0;
      for (const recipient of affected) {
        const power = skillDamage(battle, unit, recipient, skill.id);
        if (skill.target === 'ally') {
          if (['bridgeStand','tigerGuard'].includes(skill.id)) {
            benefit += supportValue(battle,unit,recipient,skill.id);
            continue;
          }
          benefit += Math.min(power, Math.max(0, recoveryLimit(recipient) - recipient.troops));
          if (skill.id === 'springCure' || skill.id==='benevolence' || (autoBattle && (skill.id === 'remedy' || skill.id === 'ward'))) {
            cleansedControl += replacedControlValue(recipient, skill.condition);
          }
        } else {
          const damage = Math.min(recipient.troops, power);
          benefit += damage + (damage >= recipient.troops ? 85 : 0) +
            objectiveBonus(battle,unit,recipient,skill.condition==='rout'?recipient.troops:damage);
          if (skill.condition && damage<recipient.troops && !recipient.status?.[skill.condition]) {
            benefit += skill.condition === 'rout' ? recipient.troops + 85
              : autoBattle ? controlValue(skill.condition, recipient.troops - damage) : CONTROL_VALUES[skill.condition] || 0;
          }
          if (autoBattle && !skill.resolveCost && skill.id!=='surround' && skill.condition !== 'rout' && damage < recipient.troops) {
            benefit -= replacedControlValue(recipient, skill.condition, recipient.troops - damage);
          }
        }
      }
      if (['springCure','benevolence'].includes(skill.id) && !cleansedControl && benefit < 300 && target.troops > battleTroopCapacity(target) * .4) continue;
      if (autoBattle && !cleansedControl && benefit < (MINIMUM_RECOVERY[skill.id] ?? -Infinity)) continue;
      benefit += cleansedControl;
      if (skill.supplies) benefit += Math.min(battle.supplies?.[target.side] || 0, skillDamage(battle, unit, target, skill.id, skill.supplies)) * .12;
      // A miss gives no benefit but still costs the full MP and action.
      const score = benefit * skillSuccessChance(unit, target, skill.id) - skill.cost * 2;
      if (score > 0 && (!best || score > best.score)) best = { type: 'skill', unitId: unit.id, skillId: skill.id, targetId: target.id, score };
    }
  }
  return best;
}
