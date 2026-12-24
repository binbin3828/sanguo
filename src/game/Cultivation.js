import { advisorBoost, activeBranch } from './ArmyBranches.js';
import { isControlTactic } from './CombatRatings.js';
import { talentSaving, traitsFor, roleOf, createdOfficer, TRAIT_LEVEL } from './OfficerTraits.js';
import { fireSaving } from './CityService.js';
import { officers } from './OfficerDefinitions.js';
import { hasRelic, openingResolveBonus } from './Relics.js';

export const grades = ['绝世','传奇','名将','良将','骁将'];
// An officer's field ability follows their innate role, never their equipment or employer.
const fieldRoles={突击:'vanguard',坚守:'command',护卫:'command',医者:'civil',军师:'strategy',策应:'envoy'};
export function defaultPath(g){
  if(g.steward)return 'civil';
  if(!createdOfficer(g) && traitsFor(g).length)return fieldRoles[roleOf(g)];
  if(g.leadership>Math.max(g.force,g.intelligence))return 'command';
  return g.force>=g.intelligence?'vanguard':'strategy';
}
export function prepareOfficer(person) {
  const stats = officers[person.name];
  if (!stats) throw new Error('缺少人物配置 ' + person.name);
  const [tier, leadership, force, intelligence] = stats;
  Object.assign(person,{tier,leadership,force,intelligence});
  person.path=defaultPath(person);
  return person;
}

const administrators=new Set('诸葛亮 荀彧 张昭 陈群 蒋琬 费祎 钟繇 董允 董和 向朗 毛玠 王修 崔琰 顾雍 顾谭 陆凯 高柔 蒋济 王朗 严畯 张弘 诸葛均 郭攸之 甄姬 糜竺 韩浩 陈登 卢植'.split(' '));
const speakers=new Set('孙乾 简雍 伊籍 邓芝 诸葛谨 鲁肃 张松 阚泽 辛毗 马良 陈震 孔融 王允 张温 蒯越 张角'.split(' '));
export function civilTalent(g){
  if(g.name==='刘备')return {name:'仁德',speech:15};
  if(speakers.has(g.name))return {name:'辩才',speech:8};
  if(g.steward||administrators.has(g.name))return {name:'能吏',administration:10};
}
export const developmentAbility=(game,g)=>game.intelligence(g)+(civilTalent(g)?.administration||0);
export const administrationBonus=g=>commandOf(g)>=80?1:0;

const veteranResolve = g => g?.level>=25 ? 12 : 0;
export function openingResolve(g, includeEquipment = true) {
  return 28 + veteranResolve(g) + (includeEquipment ? openingResolveBonus(g) : 0);
}
export const advisorSaving = (g,skill) => advisorBoost(g.side ? g : {branch:activeBranch(g)},skill.id) ? 1 : 0;
export const controlSaving = (g,skill) => isControlTactic(skill.id) && hasRelic(g,'鬼谷子') ? 2 : 0;
// Only mastery of this particular tactic can break the usual three-point floor.
export function tacticCostFloor(g, skill, saving=talentSaving(g,skill)) {
  return saving && g.level>=TRAIT_LEVEL ? 2 : 3;
}
export function tacticCost(g, skill, includeEquipment = true) {
  if (skill.cost <= 3) return skill.cost;
  const equipmentSaving = includeEquipment ? (hasRelic(g, '孙子兵法') ? 2 : 0) + controlSaving(g,skill) : 0;
  const saving=talentSaving(g,skill);
  return Math.max(tacticCostFloor(g,skill,saving), skill.cost - saving - equipmentSaving - advisorSaving(g,skill) - fireSaving(g,skill));
}
export const battleMaxMp = ({ force=0, intelligence=0, level=1 }) =>
  Math.floor(intelligence*80/100) + Math.floor(Math.sqrt(force)/2) + level;

export const commandOf = g => g.leadership??g.force??0;
export function applyFruitBonuses(general, good) {
  if (good.leadership) general.leadership = commandOf(general) + good.leadership;
  general.force += good.force || 0;
  general.intelligence += good.intelligence || 0;
}
export const capacity = (level,leadership) => 500 + 110 * (level || 1) + 12 * leadership;
