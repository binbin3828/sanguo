import {activeMastery} from './Unrivaled.js';
import {isFormation} from './Formations.js';
import {isPhysical} from './CombatRatings.js';
import { ARMY_ORDER, TERRAIN_ORDER, SKILL_MASKS } from './Balance16BattleData.js?v=20261202-rules16';
import { BATTLE_SKILLS as SKILLS, SKILL_CONDITION_TEXT, TERRAIN, WEATHER, isControlTactic,
  alive, distance, skillError, skillTargetError, tileAt } from './BattleCore.js?v=20261212-joint-defense';

// Read the actual pattern, including empty inner rings and straight-line skills.
function rangeHint(mask, unit, target, side) {
  const center = Math.floor(mask.length / 2);
  let min = Infinity, max = 0, straight = true;
  mask.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== '1') continue;
      const d = Math.abs(x - center) + Math.abs(y - center);
      min = Math.min(min, d);
      max = Math.max(max, d);
      if (x !== center && y !== center) straight = false;
    }
  });
  const d = distance(unit, target);
  if (unit === target) return '不能对自己施展';
  if (d > max) return side ? '范围内无' + side : '距离过远';
  if (straight && min === max) return `须直线相距 ${min} 格`;
  if (d < min) return `距离过近，${min === max ? '需' : '至少'} ${min} 格`;
  return straight ? '须在同一行或列' : '目标不在施展范围';
}

function terrainHint(values, tile, subject) {
  const allowed = TERRAIN_ORDER.filter((_, i) => values[i]);
  if (allowed.length && allowed.length <= 3 && !allowed.includes('plain')) {
    return subject + '须在' + allowed.map(t => t === 'river' ? '河流或浅滩' : TERRAIN[t].name).join('、');
  }
  return subject + '地形不符·' + TERRAIN[tile].name;
}

// Only the menu asks whether a skill is usable *here*. Movement planning must
// still be able to consider a skill before its caster has moved into range.
export function skillUnavailableReason(battle, unit, id, selected = null) {
  const skill = SKILLS[id];
  const error = skillError(battle, unit, id);
  if (error === '该部队当前无法行动') {
    if (unit.status?.stone) return '石化中，无法行动';
    if (unit.status?.confusion) return '混乱中，无法行动';
    if (unit.acted) return '本回合已行动';
  }
  if (error === '当前地形无法施展该计谋')
    return terrainHint(skill.sourceTerrain, tileAt(battle, unit.x, unit.y), '自身');
  if (error || skill.target === 'none') return error;

  const mask = activeMastery(unit,id)?.mask || skill.mask || SKILL_MASKS[id];
  const center = Math.floor(mask.length / 2);
  const ally = skill.target === 'ally';
  const side = ally ? '友军' : '敌军';
  if (selected && (unit.side === selected.side) !== ally) return '请选择' + side;
  let best = null;
  for (const target of selected ? [selected] : battle.units) {
    if (!selected && (!alive(target) || (unit.side === target.side) !== ally ||
        (unit === target && mask[center][center] !== '1'))) continue;
    const reason = skillTargetError(battle, unit, id, target, true);
    if (!reason) return null;
    // Prefer an in-range target over a distant one, then the nearest unit.
    const outside = reason === '目标不在施展范围';
    const d = distance(unit, target);
    if (!best || (best.outside && !outside) || (best.outside === outside && d < best.d))
      best = { target, reason, outside, d };
  }
  if (!best) return '范围内无' + side;
  const { reason, target } = best;
  if (best.outside) return rangeHint(mask, unit, target, selected ? null : side);
  if (reason === '目标地形不适用')
    return terrainHint(skill.targetTerrain, tileAt(battle, target.x, target.y), '目标');
  if (reason === '目标兵种不适用') return '对' + target.armsType + '无效';
  if (reason === '该部队无需救治') return '无伤兵可救治';
  if (reason === '该部队无需恢复计谋点') return target.personId === null ? '目标无计谋点' : '目标计谋点已满';
  return reason;
}

const specialEffects = {
  change: '改变战场天气。',
  recon: '查明敌军当前剩余粮草，并在战场上记录查明时的回合。再次施展时更新。',
  surround: '让目标相邻格内的我军依次攻击该敌军。',
  duel: '仅限剩余兵力不超过入场四成的敌军，目标立即退场。'
};

export function battleSkillInfo(id, level) {
  const skill = SKILLS[id];
  const terrainNames = TERRAIN_ORDER.map(terrain => terrain === 'river'
    ? TERRAIN.river.name + '、' + TERRAIN.ford.name : TERRAIN[terrain].name);
  const list = (names, values, allowed) => names.filter((_, index) => Boolean(values[index]) === allowed).join('、');
  const effects = [];
  if (skill.description) effects.push(skill.description);
  else if (specialEffects[id]) effects.push(specialEffects[id]);
  else {
    const targets = skill.area
      ? skill.target === 'ally' ? '范围内的我军' : '范围内的敌军'
      : skill.target === 'ally' ? '一支我军部队' : '一支敌军部队';
    const results = [
      skill.power && (skill.target === 'ally' ? '救治本场伤兵，最多恢复至入场兵力' : '造成兵力损失'),
      skill.supplies && '削减敌军粮草',
      SKILL_CONDITION_TEXT[skill.condition]
    ].filter(Boolean);
    effects.push(`对${targets}施计，${results.join('，')}。`);
  }
  const conditions = [level > 1 ? `武将达到 ${level} 级` : '武将已习得此计谋'];
  if (skill.resolveCost && isPhysical(id)) {
    conditions.push('继承符合条件的普攻增伤和破防，另加固定伤害。破防取最高值，不触发武器溅射、贯穿或追击。');
  }
  conditions.push(isFormation(id) && skill.target==='ally' ? '以自身为中心，同一阵法不能重复开启' :
    id==='tenVictories' ? '选择三格内的敌军，城墙阻挡施展' :
    id==='eightGates' ? '选择三格内无奇门的敌军，城墙阻挡施展' : skill.target === 'none' ? '无需选择目标' :
    skill.target === 'ally' ? '选择施展范围内的我军' : '选择施展范围内的敌军');
  if (id === 'surround') conditions.push('目标相邻格须有我军');
  if (isControlTactic(id) || skill.heroControl) conditions.push('奇门护身或仍受同类控制的部队不可选');
  if (skill.throughWall===false) conditions.push('城墙阻挡施展，范围内的每一队都需有通路');
  if (skill.guards) conditions.push('护卫双方须保持相邻，不可相互或重复护卫');
  const blockedWeather = list(WEATHER, skill.weather, false);
  if (blockedWeather) conditions.push(`无法施展的天气包括${blockedWeather}`);
  if (skill.sourceTerrain.includes(0)) conditions.push(`施计者须位于${list(terrainNames, skill.sourceTerrain, true)}`);
  if (skill.target !== 'none') {
    if (skill.targetTerrain.includes(0)) conditions.push(`目标须位于${list(terrainNames, skill.targetTerrain, true)}`);
    const blockedArmies = list(ARMY_ORDER, skill.targetArmy, false);
    if (blockedArmies) conditions.push(`对${blockedArmies}无效`);
  }
  return { effects: effects.join(''), conditions };
}
