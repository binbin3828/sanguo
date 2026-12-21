import { advisorBoost, activeBranch } from './ArmyBranches.js';
import { isControlTactic } from './CombatRatings.js';
import { talentSaving } from './OfficerTraits.js';
import { fireSaving } from './CityService.js';
import { careerEvent } from './OfficerCareer.js';
import { officers } from './OfficerDefinitions.js';
import { hasRelic, openingResolveBonus } from './Relics.js';

export const grades = ['绝世','传奇','名将','良将','骁将'];
export const researchFields = {
  command: ['统军','统率','带兵与防御'],
  vanguard: ['先锋','武力','普通攻击与突击'],
  strategy: ['谋略','智力','计谋与寻访']
};
// Field schools are independent of permanent attribute training.
export const disciplines = {
  ...researchFields, civil:['经略','救护'], envoy:['游说','激励']
};
export function defaultPath(g){
  if(g.leadership>Math.max(g.force,g.intelligence))return 'command';
  return g.force>=g.intelligence?'vanguard':'strategy';
}
export function prepareOfficer(person) {
  const stats = officers[person.name];
  if (!stats) throw new Error('缺少人物配置 ' + person.name);
  const [tier, leadership, force, intelligence] = stats;
  Object.assign(person,{tier,leadership,force,intelligence,research:{},focus:false});
  person.path=defaultPath(person);
  return person;
}

export const RESEARCH_STEP=12;
export const researchPath=g=>g.researchPath??defaultPath(g);
export const researchRate=g=>g.focus?3:2;
export const researchLimit=g=>[20,18,16,14,12][g.tier]??0;
export const researchPoints=(g,id)=>Math.floor((g.research?.[id]??0)/RESEARCH_STEP);
export const researchProgress=(g,id)=> (g.research?.[id]??0)%RESEARCH_STEP;
export const researchUsed=g=>Object.keys(researchFields).reduce((n,id)=>n+researchPoints(g,id),0);
export const trainingBonus=(g,path)=>researchPoints(g,path)+
  (g.level>=5 && g.studies?.foundation?.id===path ? 3 : 0);
export function advanceResearch(g){
  if(!g.owner || g.status!=='active' || researchUsed(g)>=researchLimit(g))return;
  const id=researchPath(g);
  const ledger=g.research??={};
  const before=researchPoints(g,id);
  ledger[id]=(ledger[id]??0)+researchRate(g);
  if(researchPoints(g,id)>before)return researchFields[id][1];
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

export const masteryOf = g => g?.level>=15 ? g.studies?.mastery?.id : undefined;
export const DRIVE_BONUS = 12;
export const BASTION_GUARD = 18;
export const POTENTIAL_LEVEL = 25;
// Officers own the selection. Combatants carry only its deployed id.
export const potentialOf = g => g?.level===POTENTIAL_LEVEL ? g.studies?.potential?.id ?? g.potential : undefined;
export function openingResolve(g, includeEquipment = true) {
  const base = potentialOf(g) === 'initiative' ? 52 : 28;
  return base + (includeEquipment ? openingResolveBonus(g) : 0);
}
export const tacticSaving = g => potentialOf(g)==='frugal' ? 3 : 0;
export const advisorSaving = (g,skill) => advisorBoost(g.side ? g : {branch:activeBranch(g)},skill.id) ? 1 : 0;
export const controlSaving = (g,skill) => isControlTactic(skill.id) && hasRelic(g,'鬼谷子') ? 2 : 0;
export function tacticCost(g, skill, includeEquipment = true) {
  if (skill.cost <= 3) return skill.cost;
  const equipmentSaving = includeEquipment ? (hasRelic(g, '孙子兵法') ? 2 : 0) + controlSaving(g,skill) : 0;
  return Math.max(3, skill.cost - tacticSaving(g) - talentSaving(g,skill) - equipmentSaving - advisorSaving(g,skill) - fireSaving(g,skill));
}
export const loneDefense = g => potentialOf(g)==='bulwark' ? 20 : 0;
export const inquiryBonus = g => potentialOf(g)==='detect' ? 10 : 0;
export const civicBonus = g => potentialOf(g)==='benevolent' ? 2 : 0;
export const battleMaxMp = ({ force=0, intelligence=0, level=1, mastery }) =>
  Math.floor(intelligence*80/100) + Math.floor(Math.sqrt(force)/2) + level + (mastery==='insight'?8:0);

export const commandOf = g => (g.leadership??g.force??0) + trainingBonus(g,'command');
export const capacity = (level,leadership) => 500 + 110 * (level || 1) + 12 * leadership;

export const FOCUS_LIMIT = 3;
export const FOCUS_XP = 4;
export function focusRoster(game) {
  const active = game.ownedCities().flatMap(c=>game.generals(c.id));
  for (const order of game.orders) {
    const person = order.traveler;
    if (!order.resolved && person?.owner === game.player && person.status === 'active') active.push(person);
  }
  return [...new Map(active.filter(p=>p.focus).map(p=>[p.id,p])).values()];
}

export function train(game,cityId,id,path,replaceId) {
  const city = game.city(cityId);
  const g = city?.generals.find(p => p.id===id);
  if (!g || !game.player || game.state.winner || game.state.succession || game.state.rivalBattle || g.owner!==game.player || city.owner!==game.player || g.status!=='active' ||
      game.battle || game.state.pendingMonth || game.onExpedition(id)) throw new Error('此时无法调整培养');
  if (path==='focus') {
    if (replaceId != null) {
      const previous = game.ownedCities().flatMap(c=>game.generals(c.id)).find(p=>p.id===replaceId);
      if (g.focus || !previous?.focus || game.onExpedition(previous.id) || focusRoster(game).length!==FOCUS_LIMIT)
        throw new Error('培养名单已变化，请重新选择');
      previous.focus=false;
    } else if (!g.focus && focusRoster(game).length>=FOCUS_LIMIT) throw new Error('重点培养最多三人，请先撤下一人');
    g.focus=!g.focus;
    if(g.focus)careerEvent(game.state,g,'列为重点培养');
    return;
  }
  if (!Object.hasOwn(disciplines,path)) throw new Error('培养方向无效');
  if (g.path===path) return;
  if (game.orderFor(id) || g.trainedMonth===game.state.year*12+game.state.month) throw new Error('下月可调整培养');
  g.trainedMonth=game.state.year*12+game.state.month;
  g.path=path;
  careerEvent(game.state,g,'改修'+disciplines[path][0]);

}

export function setResearch(game,cityId,id,path){
  const city=game.city(cityId), g=city?.generals.find(p=>p.id===id);
  const state=game.state;
  if(!g || state.ruleset!=='baye2' || state.winner || state.succession || state.rivalBattle ||
    state.pendingMonth || game.battle || city.owner!==game.player || g.owner!==game.player ||
    g.status!=='active' || game.onExpedition(id))throw Error('此时无法调整研修');
  if(!Object.hasOwn(researchFields,path))throw Error('研修方向无效');
  if(researchUsed(g)>=researchLimit(g))throw Error('研修已满');
  if(researchPath(g)===path)return;
  g.researchPath=path;
  careerEvent(state,g,'研修'+researchFields[path][1]);
}
