import {compareOfficerNames, generalCombatScore} from '../game/OfficerRosterOrder.js';
import {commandOf, grades} from '../game/Cultivation.js';
import {officers} from '../game/OfficerDefinitions.js';
import {extraCast} from '../game/ScenarioPeople.js';

const letters=['SSS','SS','S','A','B'];

// Old scout reports lack a tier. Only consult the static cast, never live enemy data.
export const scoutTier=person=>person.tier ?? (officers[person.name] ?? extraCast[person.name])?.[0];
export function officerGrade(person,scouted=false){
  const tier=scouted?scoutTier(person):person.tier;
  if(!Number.isInteger(tier) || !letters[tier]) return '';
  return `<span class="roster-grade t${tier}" title="${letters[tier]} · ${grades[tier]}"><span class="officer-roster-a11y">品级</span>${letters[tier]}</span>`;
}

// These descriptions follow the current five-attribute campaign and battle rules.
export function attributeGuide(){
  return `<details class="officer-attribute-guide"><summary>属性作用</summary>
    <dl><dt>统率</dt><dd>每点增加 12 带兵上限，影响普攻与防御。太守统率还影响募兵额度。</dd>
    <dt>武力</dt><dd>普攻属性中占 75%，普通防御属性中占 30%。其余由统率决定。</dd>
    <dt>智力</dt><dd>影响计谋点、部分计谋的成功与抵抗，也有助于寻访和交涉。</dd>
    <dt>政治</dt><dd>影响开垦、招商的收益。</dd>
    <dt>魅力</dt><dd>影响招揽人才与劝降俘虏。</dd></dl>
  </details>`;
}

// Display order only. AI, battle deployment and reinforcement use their own rankings.
export const rosterHint='统＋武＋智＋等级×5';
export function sortRoster(game,people){
  const score=g=>generalCombatScore(game,g)+(g.leadership==null?0:commandOf(g));
  return [...people].sort((a,b)=>score(b)-score(a) || compareOfficerNames(a,b));
}
