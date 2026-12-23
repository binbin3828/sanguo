import {artOutcome} from './ArtTactics.js';
import {isRiverTile} from './TerrainKinds.js';
import {counterField,isFormation,makeField,beneficiaries} from './Formations.js';
import { strikePlan } from './StrikePlan.js';
import { tacticRefund, troopDamage } from './Relics.js';
import { disabledBy, supportValue, cleansingArt } from './BattleArts.js';
import { effectiveCondition, alive, tileAt, attackDamage, distance, availableSkills, skillTargetError, skillRecipients, skillDamage, skillStatus, tacticHit, skillSuccessChance, recoveryLimit } from './BattleCore.js?v=20261204-troop-only';

const REINFORCEMENT_THRESHOLD = .4;
const MINIMUM_RECOVERY = { remedy: 120, harmony: 150 };
const CONTROL_VALUES = { stone: 180, confusion: 140, bind: 60, silence: 45, dread: 125 };

function controlValue(condition, troops) {
  if (condition === 'dread') return 70+Math.min(120,troops*.04);
  if (condition === 'stone') return CONTROL_VALUES.stone + Math.floor(troops / 8);
  if (condition === 'confusion') return CONTROL_VALUES.confusion + Math.floor(troops / 10);
  return CONTROL_VALUES[condition] || 0;
}

function replacedControlValue(unit, skillId, troops = unit.troops) {
  if(!disabledBy(unit))return 0;
  // 按实际施计结果算解控价值。敌方普通计谋会解除石化，却不会解除震慑。
  const after=skillStatus(unit,skillId);
  return Math.max(0, ...Object.keys(unit.status)
    .filter(condition => unit.status[condition] && !after[condition])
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

export function attackScore(battle, unit, target, strike = strikePlan(battle,unit,target)) {
  const damage = strike.hit.losses;
  const counter = strike.chance ? attackDamage(battle,strike.responder,unit,.25) : 0;
  const reply = troopDamage(unit, counter);
  const counterLoss = (reply.escaped ? reply.losses : counter) * strike.chance;
  const core = battle.map.objective;
  const defending = battle.mode === (unit.side === 'player' ? 'defend' : 'attack');
  const coreThreat = defending ? Math.max(0, 6 - distance(target, core)) * 6 : 0;
  const commanderId = unit.side === 'player' ? 'enemy-0' : 'player-0';
  const secondary = strike.secondary.reduce((sum, h) => sum+h.losses, 0);
  const bonus=battle.cityDefense?objectiveBonus(battle,unit,target,damage):target.id===commanderId?35:0;
  return damage + secondary + (damage >= target.troops ? 85 : 0) + bonus + coreThreat - counterLoss;
}

// Save a full resolve bar for a meaningful rescue, even with an MP bonus.
export function worthRescuing(battle,unit,id,recipients) {
  if(id==='riverSong')return recipients.reduce((sum,u)=>sum+Math.min(18,u.maxMp-u.mp),0)>=12;
  if(id==='supplyTrain'){
    const food=battle.supplies[unit.side];
    return food<=60 || battle.initialSupplies[unit.side]-food>=40;
  }
  if (!cleansingArt(id)) return true;
  let gain=0;
  for (const u of recipients) {
    if (disabledBy(u) || u.troops<=recoveryLimit(u)*REINFORCEMENT_THRESHOLD) return true;
    gain+=Math.max(0,Math.min(recoveryLimit(u)-u.troops,skillDamage(battle,unit,u,id)));
  }
  return gain>=300;
}

// Compare expected benefit with a normal attack; avoid spending MP on scouting or random weather.
export function bestSkill(battle, unit, { autoBattle = false, signatureOnly = false, targetValue } = {}) {
  let best = null;
  for (const skill of availableSkills(battle, unit)) {
    if (signatureOnly && !skill.resolveCost) continue;
    if (!skill.available || counterField(battle,unit,skill) || skill.target === 'none' || (skill.target === 'ally' && ['confusion', 'stone', 'silence', 'bind', 'rout'].includes(skill.condition))) continue;
    // A scripted dash leaves the core vacant even though no move order was issued.
    if (battle.cityDefense && skill.id==='dragonPass' && distance(unit,battle.map.objective)===0 &&
        battle.mode===(unit.side==='player'?'defend':'attack')) continue;
    const eligible=battle.units.filter(target=>(skill.target==='ally')===(unit.side===target.side) &&
      skillTargetError(battle,unit,skill.id,target)===null);
    for (const target of eligible) {
      if ((skill.id === 'reinforce' || skill.id === 'reinforcements') && !disabledBy(target)) {
        // 未满编出征时只能补本场损失。小伤留计谋点，濒危或需解控时仍可施救。
        const limit=recoveryLimit(target);
        if(target.troops>=limit*REINFORCEMENT_THRESHOLD &&
           (autoBattle || limit-target.troops<MINIMUM_RECOVERY.remedy))continue;
      }
      if(isFormation(skill.id)){
        const base=fieldScore(battle,unit,target,skill.id);
        if (base<=0) continue;
        const score=base+(artOutcome(battle,unit,skill.id,target)?.score || 0);
        if(score>0 && (!best || score>best.score)) best={type:'skill',unitId:unit.id,skillId:skill.id,targetId:target.id,score};
        continue;
      }
      const affected = skillRecipients(battle,unit,skill.id,target,eligible);
      if (!worthRescuing(battle,unit,skill.id,affected)) continue;
      let benefit = 0;
      let cleansedControl = 0;
      for (const recipient of affected) {
        const power = skillDamage(battle, unit, recipient, skill.id);
        if (skill.target === 'ally') {
          if (skill.id==='bridgeStand' || skill.guards) {
            benefit += supportValue(battle,unit,recipient,skill.id);
            continue;
          }
          const gain=Math.min(power, Math.max(0, recoveryLimit(recipient) - recipient.troops));
          const rescue=replacedControlValue(recipient, skill.id);
          // 普通增援用解控价值保底，专门解控的奇门、青囊和战法保留额外优先级。
          benefit += gain;
          cleansedControl += cleansingArt(skill.id) || skill.condition==='ward' ? rescue : Math.max(0,rescue-gain);
        } else {
          const damage = tacticHit(recipient, skill, power).losses;
          benefit += damage + (damage >= recipient.troops ? 85 : 0) +
            objectiveBonus(battle,unit,recipient,skill.condition==='rout'?recipient.troops:damage);
          if(targetValue)benefit+=targetValue(recipient,skill.condition==='rout'?recipient.troops:damage);
          if (effectiveCondition(recipient,skill) && damage<recipient.troops && !recipient.status?.[skill.condition]) {
            benefit += skill.condition === 'rout' ? recipient.troops + 85
              : autoBattle ? controlValue(skill.condition, recipient.troops - damage) : CONTROL_VALUES[skill.condition] || 0;
          }
          if (skill.condition !== 'rout' && damage < recipient.troops) {
            benefit -= replacedControlValue(recipient, skill.id, recipient.troops - damage);
          }
        }
      }
      if (autoBattle && !cleansedControl && benefit < (MINIMUM_RECOVERY[skill.id] ?? -Infinity)) continue;
      benefit += cleansedControl;
      if (skill.resolveCost && (benefit>0 || skill.id==='riverSong' || skill.id==='supplyTrain')) {
        const power = skillDamage(battle,unit,target,skill.id);
        benefit+=artOutcome(battle,unit,skill.id,target,skill.target === 'enemy' ? tacticHit(target,skill,power).losses : power)?.score || 0;
      }
      if (skill.supplies) {
        const known=battle.command && unit.side!==target.side
          ? (unit.side==='player'?battle.enemySupplyIntel?.amount:undefined) ?? Infinity
          : battle.supplies?.[target.side] || 0;
        benefit += Math.min(known,skillDamage(battle,unit,target,skill.id,skill.supplies))*.12;
      }
      const chance = skillSuccessChance(unit, target, skill.id);
      const expectedCost = skill.cost - chance * tacticRefund(unit, skill.cost);
      const score = benefit * chance - expectedCost * 2;
      if (score > 0 && (!best || score > best.score)) best = { type: 'skill', unitId: unit.id, skillId: skill.id, targetId: target.id, score };
    }
  }
  return best;
}

export function fieldScore(battle,source,target,id) {
  const field=makeField(id,source,target);
  const members=beneficiaries(battle,field);
  if(id==='hawkWatch'){
    const risks=members.filter(u=>availableSkills(battle,{...u,acted:false})
      .some(skill=>skill.available && skill.target==='enemy' && !skill.resolveCost));
    return risks.length?Math.min(570,Math.max(...risks.map(u=>(u.intelligence||0)*3))+risks.length*90):0;
  }
  if(id==='tenVictories'){
    const allies=battle.units.filter(u=>alive(u) && u.side===source.side && u.id!==source.id &&
      !u.status?.stone && !u.status?.confusion && distance(u,target)<=4);
    const support=allies.reduce((n,u)=>n+(!u.acted && distance(u,target)<=2?1.2:.65),0);
    return Math.min(target.troops*.24,240*Math.min(field.charges,support));
  }
  if(id==='eightGates')return members.reduce((s,u)=>s+Math.min(240,75+u.troops*.09)+
    (distance(u,battle.map.objective)<=2?100:0),0);
  const foes=battle.units.filter(u=>alive(u) && u.side!==source.side);
  return members.reduce((s,u)=>{
    if(!foes.some(enemy=>distance(enemy,u)<=4))return s;
    const water=id==='riverWall' && isRiverTile(tileAt(battle,u.x,u.y));
    return s+Math.min(290,60+u.troops*.11)*(water?1.4:1);
  },0);
}
