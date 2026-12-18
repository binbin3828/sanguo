import {commandOf} from './Cultivation.js';
import {induceBalance} from './Envoy.js';
import {projectedContact,alienationPreview,knownDefender} from './Envoy.js';
import { leads, inquiryGain, checkLead } from './Discovery.js';
const intelligenceOrders = new Set(['search', 'investigate', 'farm', 'trade']);
const diplomaticOrders = new Set(['alienate', 'canvass', 'counterespionage', 'induce']);
const routineOrders = new Set(['govern', 'patrol', 'recruit', 'exchange', 'transport', 'scout']);

export const COMBAT_ORDER_HINT = '按综合分（武＋智＋等级×5）';
export const compareOfficerNames = (a, b) => a.name.localeCompare(b.name, 'zh-CN') || a.id.localeCompare(b.id);
export const generalCombatScore = (game, general) =>
  game.force(general) + game.intelligence(general) + (general.level || 1) * 5;
export const compareOfficerCombat = (game, a, b) =>
  generalCombatScore(game, b) - generalCombatScore(game, a) || compareOfficerNames(a, b);
export const compareOfficerTroops = (game, a, b) =>
  b.troops - a.troops || compareOfficerCombat(game, a, b);

export {induceBalance};

export function rankOfficerOrder(game, { cityId, type, targetId, targetCityId, targetOwner, legendRoute }) {
  const ranked = game.rankedGenerals(cityId, type, { targetId, targetCityId, targetOwner });
  let hint = COMBAT_ORDER_HINT;
  let compare = (a, b) => compareOfficerCombat(game, a.general, b.general);
  const byScore = (a, b) => b.score - a.score || compareOfficerNames(a.general, b.general);
  if (type === 'battle') {
    hint = '按当前兵力';
    compare = (a, b) => compareOfficerTroops(game, a.general, b.general);
  } else if(type==='investigate' && game.state?.ruleset==='baye2') {
    const city=game.city(cityId);
    const lead=leads(city).find(l=>l.id===targetId);
    hint='按主办进度';
    for(const row of ranked) if(lead) {
      const reason=checkLead(game,city,lead,row.general);
      const gain=inquiryGain(game,row.general,lead,false,legendRoute);
      row.score=reason?0:gain;
      if(row.available) row.reason=reason?'仅可协办':'主办 +'+gain;
    }
    compare=byScore;
  } else if (intelligenceOrders.has(type)) {
    hint = ['farm','trade'].includes(type) ? '按预计开发收益' : '按实际智力';
    compare = byScore;
  } else if (type === 'raid') {
    hint = '按武力＋智力';
    compare = byScore;
  } else if (type === 'surrender') {
    hint = '按预计成功率';
    const captive = game.city(cityId).generals.find(person => person.id === targetId && person.status === 'captive');
    const chance = ({ general }) => captive ? game.surrenderChance(general, captive) : 0;
    compare = (a, b) => chance(b) - chance(a) ||
      (chance(a) === 0 ? game.intelligence(b.general) - game.intelligence(a.general) : 0) ||
      compareOfficerNames(a.general, b.general);
  } else if (diplomaticOrders.has(type)) {
    const targetCity = game.city(targetCityId);
    const known = type === 'induce'
      ? game.cities.filter(city => city.owner === targetOwner).flatMap(city => game.currentCityIntel(city)?.defenders || [])
        .find(person => person.name === targetOwner)
      : knownDefender(game,targetCity,targetId,type);
    const target=type==='canvass'?projectedContact(game,known,targetCityId):known;
    const shortage = type==='induce' && induceBalance(game,targetOwner).reason;
    const modern=game.state.ruleset==='baye2';
    hint = target || shortage ? '按预计成功率' : modern?'按交涉能力（情报不足）':'按实际智力（目标情报不足）';
    for (const item of ranked) {
      if(target && type==='alienate' && game.state.ruleset==='baye2'){
        const preview=alienationPreview(game,item.general,target);
        item.score=preview.loss;
        if(item.available)item.reason=preview.text;
        hint='按预计降忠幅度';
        continue;
      }
      if(shortage && modern){
        item.available=false;
        item.blocked=shortage;
        item.reason=shortage;
      }
      item.projected=!!target?.projected;
      item.score = shortage ? 0 : target ? game.diplomacyChance(item.general, target, type) : modern?game.persuasion(item.general):game.intelligence(item.general);
      if (item.available && (target || shortage)) item.reason = shortage || `预计成功率 ${item.score}%`;
    }
    compare = byScore;
  } else if (type==='transport' && game.state?.ruleset==='baye2') {
    hint='按统率从高到低';
    compare=(a,b)=>(b.general.leadership || 0)-(a.general.leadership || 0) || compareOfficerNames(a.general,b.general);
  } else if(game.state.ruleset==='baye2' && (type==='govern'||type==='patrol')){
    hint='统率 80 起额外 +1';
    compare=(a,b)=>commandOf(b.general)-commandOf(a.general);
  } else if (routineOrders.has(type)) {
    hint = '综合分低者优先';
    compare = (a, b) => generalCombatScore(game, a.general) - generalCombatScore(game, b.general) ||
      compareOfficerNames(a.general, b.general);
  }
  ranked.sort((a, b) => Number(b.available) - Number(a.available) || compare(a, b));
  return { ranked, hint };
}

export function bestOfficerChance(officers, chance) {
  return officers.reduce((best, officer) => Math.max(best, chance(officer)), 0);
}
