import {compareRoster} from '../game/OfficerRosterOrder.js';
import {grades} from '../game/Cultivation.js';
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

// These descriptions follow the current three-attribute campaign and battle rules.
export function attributeGuide({iconOnly=false}={}){
  const label=iconOnly
    ? '<summary aria-label="属性作用" title="属性作用"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7v.4"/></svg></summary>'
    : '<summary>属性作用</summary>';
  return `<details class="officer-attribute-guide">${label}
    <dl><dt>统率</dt><dd>每点增加 12 带兵上限，主要提高物防，也影响谋防和两项攻击。统率达到 80 时治理、出巡额外 +1。</dd>
    <dt>武力</dt><dd>主要提高物攻，增强普攻与冲锋等招式，也提高两项防御。</dd>
    <dt>智力</dt><dd>主要提高谋攻和谋防，也影响物防、计谋点、开垦、招商、交涉和寻访。能吏、辩才等特长另有加成。</dd>
    <dt>物攻</dt><dd>武力 90% ＋ 统率 10%</dd>
    <dt>物防</dt><dd>统率 55% ＋ 武力 30% ＋ 智力 15%</dd>
    <dt>谋攻</dt><dd>智力 90% ＋ 统率 10%</dd>
    <dt>谋防</dt><dd>智力 60% ＋ 统率 30% ＋ 武力 10%</dd></dl>
  </details>`;
}

export {rosterHint} from '../game/OfficerRosterOrder.js';
export function sortRoster(game,people){
  return [...people].sort((a,b)=>compareRoster(game,a,b));
}
