import { columnAdvice } from '../game/OfficerPaths.js';
import { citySpecialty } from '../game/CitySpecialties.js';
import { marchTerrain } from '../game/MarchTerrain.js';
import { normalizeArmy } from '../game/ArmyBranches.js';

export function conquestLabel(target) {
  const city = citySpecialty(target);
  return city ? `<small class="march-prize">${city.icon} · ${city.title}</small>` : '';
}

// Public local rules only. Do not estimate a cash prize from unscouted stores.
export function conquestPreview(target, invited) {
  const city = citySpecialty(target);
  if (!city) return '';
  return `<button class="march-conquest" data-action="open-atlas" data-city="${target.id}" data-kind="${city.group}" aria-haspopup="dialog">
    <i class="ca-seal" aria-hidden="true">${city.icon}</i>
    <span><b>${city.title}</b><small>占领后</small>
      ${city.benefits.map(text=>`<em>${text}</em>`).join('')}
      ${invited ? '<em>若与盟军会师，由先发一方得城。</em>' : ''}</span>
    <span aria-hidden="true">›</span></button>`;
}

export function routeAdvice(city, target, party, safe, proposed = false, columns = null) {
  const route = marchTerrain(city, target);
  if (!route || !target.owner) return '';
  const {focus,name} = route;
  const metric = {
    水军:'水域 '+route.water+' 格'+(route.bridges?' · 桥面 '+route.bridges+' 格':''),
    骑兵:'平地与草地 '+route.open+' 格',
    弓兵:'山地 '+route.mountain+' 格',
    步兵:'林地 '+route.forest+' 格'
  }[focus];
  const byArm = arm => party.find(p=>normalizeArmy(p.armsType)===arm);
  const vanguard = byArm(focus);
  const local = citySpecialty(target)?.arms.map(byArm).find(Boolean);
  const task = {水军:'抢渡',骑兵:'迂回',弓兵:'登高',步兵:'穿林'}[focus];
  const alternate = {
    水军:route.bridges?'沿桥推进':'先抢滩头',骑兵:'步步为营',弓兵:'抢占险地',步兵:'绕开密林'
  }[focus];
  const text = !party.length ? '宜用'+focus+task :
    vanguard ? safe(vanguard.name)+'领'+focus+task : '无'+focus+'，'+alternate;
  const lineup=columnAdvice(party);
  const lead = party.length ? (proposed ? '建议 · ' : '本阵 · ') : '';
  const hold = local ? ' · '+(local===vanguard?'夺城后留驻':safe(local.name)+'宜留驻') : '';
  return `<aside class="march-route-advice"><button type="button" class="ft-open" data-action="tactic-map" data-from="${city.id}" data-to="${target.id}" data-columns="${safe(JSON.stringify(columns))}" aria-haspopup="dialog">战术图</button><b>${name}</b> ${metric}
    <small>${lead}${text}${hold}</small>${lineup?`<small class="march-lineup">${safe(lineup)}</small>`:''}</aside>`;
}
