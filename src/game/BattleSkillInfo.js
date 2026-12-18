import {isFormation} from './Formations.js';
import { ARMY_ORDER, TERRAIN_ORDER } from './Balance16BattleData.js?v=20261202-rules16';
import { BATTLE_SKILLS as SKILLS, SKILL_CONDITION_TEXT, TERRAIN, WEATHER, isControlTactic } from './BattleCore.js?v=20261204-battle-facing';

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
