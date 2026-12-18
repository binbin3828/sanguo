import { talentSaving } from './OfficerTraits.js';
import { fireSaving } from './CityService.js';
import { careerEvent } from './OfficerCareer.js';
import { officers } from './OfficerDefinitions.js';
import { hasRelic, openingResolveBonus } from './Relics.js';

export const grades = ['绝世','传奇','名将','良将','骁将'];
export const disciplines = {
  vanguard: ['先锋','武力','普攻与突击'],
  command: ['统军','统率','部队防御与带兵'],
  strategy: ['谋略','智力','计谋与寻访'],
  civil: ['经略','政治','开垦与招商'],
  envoy: ['游说','魅力','交涉与招降']
};

export function prepareOfficer(person) {
  const stats = officers[person.name];
  if (!stats) throw new Error('缺少人物配置 ' + person.name);
  const [tier, leadership, force, intelligence, politics, charisma] = stats;
  const path = force >= intelligence ? 'vanguard' : 'strategy';
  return Object.assign(person, {tier, leadership, force, intelligence, politics, charisma, path, focus:false});
}

export const pathBonus = g => 2 + Math.floor((g.level || 1) / 5) * 2;
export const trainingBonus = (g,path) => (g.path===path ? pathBonus(g) : 0) +
  (g.level>=5 && g.studies?.foundation?.id===path ? 3 : 0);
export const masteryOf = g => g?.level>=15 ? g.studies?.mastery?.id : undefined;
export const POTENTIAL_LEVEL = 25;
// Officers own the selection. Combatants carry only its deployed id.
export const potentialOf = g => g?.level===POTENTIAL_LEVEL ? g.studies?.potential?.id ?? g.potential : undefined;
export function openingResolve(g, includeEquipment = true) {
  const base = potentialOf(g) === 'initiative' ? 52 : 28;
  return base + (includeEquipment ? openingResolveBonus(g) : 0);
}
export const tacticSaving = g => potentialOf(g)==='frugal' ? 3 : 0;
export function tacticCost(g, skill, includeEquipment = true) {
  if (skill.cost <= 3) return skill.cost;
  const equipmentSaving = includeEquipment && hasRelic(g, '孙子兵法') ? 2 : 0;
  return Math.max(3, skill.cost - tacticSaving(g) - talentSaving(g,skill) - equipmentSaving - fireSaving(g,skill));
}
export const loneDefense = g => potentialOf(g)==='bulwark' ? 20 : 0;
export const inquiryBonus = g => potentialOf(g)==='detect' ? 10 : 0;
export const civicBonus = g => potentialOf(g)==='benevolent' ? 2 : 0;
export const battleMaxMp = ({ force=0, intelligence=0, level=1, mastery }) =>
  Math.floor(intelligence*80/100) + Math.floor(Math.sqrt(force)/2) + level + (mastery==='insight'?8:0);

export const commandOf = g => g.leadership + trainingBonus(g,'command');
export const politicsOf = g => (g.politics ?? g.intelligence) + trainingBonus(g,'civil');
export const charismaOf = g => (g.charisma ?? g.intelligence) + trainingBonus(g,'envoy');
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
  const extra=Math.max(0,g.troops-game.maxTroops(g));
  if(extra){g.troops-=extra;city.troops+=extra;}
}
