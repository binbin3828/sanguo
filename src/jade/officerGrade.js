import {grades} from '../game/Cultivation.js';
import {officers} from '../game/OfficerDefinitions.js';
import {extraCast} from '../game/ScenarioPeople.js';

const letters=['SSS','SS','S','A','B'];

// Old scout reports lack a tier. Only consult the static cast, never live enemy data.
export function officerGrade(person,scouted=false){
  const tier=person.tier ?? (scouted ? (officers[person.name] ?? extraCast[person.name])?.[0] : undefined);
  if(!Number.isInteger(tier) || !letters[tier]) return '';
  return `<span class="roster-grade t${tier}" title="${letters[tier]} · ${grades[tier]}"><span class="officer-roster-a11y">品级</span>${letters[tier]}</span>`;
}
