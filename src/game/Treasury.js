import { equipmentRanges, drillPreview, equipmentRestriction, armyName, switchError } from './ArmyTraining.js';
import { combatRatings } from './CombatRatings.js';
import { compareOfficerCombat } from './OfficerRosterOrder.js';
import { applyFruitBonuses, commandOf } from './Cultivation.js';
import { loadoutOptions } from './LoadoutCouncil.js';

export const inventory = (c) => c.items.filter((i) => i.found);
export const equipped = (c, tab) =>
  c.generals.filter(
    (g) =>
      g.equipment.length &&
      (tab === 'prison' ? g.status === 'captive' : g.status === 'active' && g.owner === c.owner)
  );
export function stockCounts(city) {
  const count = (tab) => equipped(city, tab).reduce((n, g) => n + g.equipment.length, 0);
  return { store: inventory(city).length, army: count('army'), prison: count('prison') };
}
export function startTab(city) {
  const t = stockCounts(city);
  return t.store ? 'store' : t.prison ? 'prison' : t.army ? 'army' : 'store';
}

// Only inspect the player's current city and known items. Drafts never mutate the campaign.
export function treasuryFor(game, city) {
  const getPerson = (id) => city.generals.find((g) => g.id === id);
  const stored = (id) => city.items.find((i) => i.found && i.id === id);
  const itemData = (i) => game.good(i.name);
  const category = (i) => (itemData(i)?.armyType ? '兵符' : itemData(i)?.type === '使用' ? '果实' : '装备');
  const canTake = (g) => (city.acted ? '本城本月已行动' : game.orderFor(g.id) ? '已领命，暂不能没收' : '');
  function eligibility(g, i) {
    const d = itemData(i),
      replace = game.equipmentReplacements(city, g, d);
    if (!d) return { g, reason: '道具配置缺失', replace: [] };
    let reason = replace.length ? '' : game.itemUseError(g, d);
    const busy = game.orderFor(g.id);
    if (d.type === '装备' && !equipmentRestriction(i.name, g.armsType)) {
      if (g.equipment.some((x) => x.name === i.name)) reason = '已装备同名道具';
      else if (reason && busy) reason = (busy.type === 'farm' ? '已领开垦令' : '本月已领命') + '，暂不能换装';
      else if (reason && city.acted) reason = '本城本月已行动，暂不能换装';
    }
    if (reason === '需要智力至少 90') reason = '智力 ' + game.intelligence(g) + '，需 90';
    if (reason === '需要武力至少 90') reason = '武力 ' + game.force(g) + '，需 90';
    return { g, reason, replace };
  }
  function options(i) {
    return game
      .itemTargets(city, 'give')
      .map((g) => eligibility(g, i))
      .sort((a, b) => Number(!!a.reason) - Number(!!b.reason) || compareOfficerCombat(game, a.g, b.g));
  }
  function fits(g) {
    const seen = new Set();
    return loadoutOptions(game, city, g).filter((o) => {
      if (seen.has(o.item.id)) return false;
      seen.add(o.item.id);
      return true;
    });
  }
  function attrSummary(g) {
    return {
      统率: commandOf(g),
      武力: game.force(g),
      智力: game.intelligence(g),
      带兵上限: game.maxTroops(g),
      忠诚: g.loyalty
    };
  }
  function battleStats(g) {
    const [unit] = game.battleUnits([g], 'player', [{ x: 4, y: 4 }], city.owner);
    const range = equipmentRanges(unit),
      base = attrSummary(g);
    const data = {
      ...base,
      计谋点: unit.maxMp,
      平原移动力: range.plainMove,
      水面起步移动力: range.riverMove,
      ...combatRatings({ leadership: commandOf(g), force: base.武力, intelligence: base.智力 })
    };
    return { range, data };
  }
  function draft(g, i, oldId, kind = 'give') {
    const p = { ...g, equipment: [...g.equipment] };
    const d = itemData(i);
    let drill,
      removed = [];
    if (kind === 'take') {
      p.equipment = p.equipment.filter((k) => k.id !== i.id);
      if (g.name !== game.player) p.loyalty = Math.max(0, g.loyalty - 20);
      removed = [i];
    } else if (kind === 'switch' || d.armyType) {
      const type = kind === 'switch' ? i.name : armyName(d.armyType);
      drill = drillPreview(game, city, g, type);
      p.armsType = type;
      removed = p.equipment.filter((k) => drill.returned.includes(k.name));
      p.equipment = p.equipment.filter((k) => !removed.includes(k));
    } else if (d.type === '使用') {
      applyFruitBonuses(p, d);
    } else if (oldId) {
      removed = p.equipment.filter((k) => k.id === oldId);
      p.equipment = p.equipment.map((k) => (k.id === oldId ? i : k));
    } else p.equipment.push(i);
    if (kind === 'give' && !oldId) p.loyalty = game.loyaltyAfterItemGrant(city, g);
    // Compare the actual threshold before/after a removal, including other gear.
    const lostSeal =
      removed.length &&
      !drill &&
      inventory(city).find((k) => {
        const seal = itemData(k);
        if (!seal?.armyType || game.itemUseError(g, seal)) return false;
        return /需要(智力|武力)至少/.test(game.itemUseError(p, seal));
      });
    return { p, drill, removed, lostSeal };
  }

  function validate(g, i, kind, oldId) {
    const s = game.state;
    if (
      game.city(city.id) !== city ||
      city.owner !== game.player ||
      s.battle ||
      s.pendingMonth ||
      s.rivalBattle ||
      s.winner ||
      s.succession
    )
      return '当前无法管理该城道具';
    const take = kind === 'take';
    if (!g || !game.itemTargets(city, take ? 'confiscate' : 'give').includes(g))
      return '武将已离开本城，请重新选择';
    if (take) return !g.equipment.includes(i) ? '装备已变动，请返回重选' : canTake(g);
    if (kind === 'switch') return switchError(game, g, i.name);
    if (!i || stored(i.id) !== i) return '此物已不在本城府库';
    const { reason, replace } = eligibility(g, i);
    if (reason) return reason;
    if ((replace.length || oldId != null) && !replace.some((k) => k.id === oldId)) return '请重新选择换下的装备';
    return '';
  }
  return {
    getPerson,
    stored,
    itemData,
    category,
    canTake,
    eligibility,
    options,
    fits,
    attrSummary,
    battleStats,
    draft,
    validate
  };
}
