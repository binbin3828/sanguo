import { relation, isProtected } from '../game/Treaties.js';
import { citySpecialty, specialtyGroups } from '../game/CitySpecialties.js';
import { foodRisk, marchDestinations, stationedOfficers } from './campaignAgenda.js';

export const layers = {
  realm: ['天下形势', '旗色分诸侯。朱牌为我方，墨牌为敌城，盟、停、空另标。朱线为可出征道路，金线为其他相邻道路。'],
  army: ['军事态势', '驻城总兵力，含后备兵。'],
  grain: ['粮草供应', '城中存粮。「缺」为当前无粮或下月预计耗尽，「守」为前线守粮不足。'],
  trait: ['城池特色', '城印标出各城的主要特色类别。'],
  ties: ['外交关系', '盟约与停战期间不可交战。可交战仍须满足出征条件。'],
  officers: ['武将分布', '己城列在城武将数，外城列侦察守将数。']
};
const sides = {
  ours: ['我', '我方'], ally: ['盟', '同盟'], truce: ['停', '停战'],
  hostile: ['敌', '敌城'], neutral: ['空', '无主']
};

export function sideOf(game, city) {
  if (!city.owner) return 'neutral';
  if (city.owner === game.player) return 'ours';
  if (!isProtected(game, game.player, city.owner)) return 'hostile';
  return relation(game, game.player, city.owner).treaty.kind === 'alliance' ? 'ally' : 'truce';
}

export function counts(game) {
  const total = {};
  for (const c of game.cities) {
    const side = sideOf(game, c);
    total[side] = (total[side] || 0) + 1;
  }
  return Object.entries(sides).map(([key, [mark, title]]) =>
    `<div><span class="${key}">${mark}·${title}</span><b>${total[key] || 0}</b></div>`).join('');
}

// Only identity and static geography cross the border without an intelligence report.
export function inscription(game, city, layer) {
  const side = sideOf(game, city);
  const [mark, title] = sides[side];
  const own = side === 'ours';
  if (layer === 'realm' || layer === 'ties') {
    const bond = layer === 'ties' && city.owner && !own ? relation(game, game.player, city.owner) : null;
    const diplomaticMark = side === 'hostile' ? '可战' : title;
    return { side, mark: layer === 'ties' ? diplomaticMark : mark,
      text: title + (bond ? `，关系 ${bond.relation}，信任 ${bond.trust}` : '') };
  }
  if (layer === 'trait') {
    const trait = citySpecialty(city);
    return { side, mark: trait ? specialtyGroups[trait.group] : '—', text: `${title}，${trait?.title || '无特色'}` };
  }
  const report = own ? null : game.cityIntel(city);
  const old = report && !game.currentCityIntel(city);
  const stamp = report ? `${old ? '旧报' : '侦报'} ${report.year}年${report.month}月` : '';
  let value, label, shortage = false, defense = false;
  if (layer === 'army') {
    label = '总兵力';
    value = own ? game.totalTroops(city) : report?.totalTroops;
  } else if (layer === 'grain') {
    label = '存粮';
    value = own ? city.food : report?.food;
    shortage = own && (!value || game.nextFoodLedger(city).forecast <= 0);
    defense = own && game.state.ruleset === 'baye2' && foodRisk(game,city).defense;
  } else {
    label = '武将';
    value = own ? stationedOfficers(game,city).length : report?.defenders?.length;
  }
  const known = Number.isFinite(value);
  return { side, stamp, shortage, defense, unknown: !known,
    mark: known ? `${old ? '旧' : shortage ? '缺' : defense ? '守' : ''}${value}` : '？',
    text: [title, stamp, `${label} ${known ? value : '未知'}`, shortage && '缺粮预警', defense && '前线守粮不足'].filter(Boolean).join('，') };
}

export function attackRoutes(game, selected, order, targets) {
  if ((order && order.type !== 'battle') || selected.owner !== game.player ||
      selected.food < 1 || !game.availableGenerals(selected.id, 'battle').length) return new Set();
  return new Set(marchDestinations(game,selected).filter(c => !order || targets.has(c.id)).map(c => c.name));
}
