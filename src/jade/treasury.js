import { stockCounts, inventory as owned, equipped as holders, startTab, treasuryFor } from '../game/Treasury.js';
import { knownHoldings } from '../game/TreasureLedger.js';
import { relicRank, relicText } from '../game/Relics.js';
import { roleOf, traitsFor } from '../game/OfficerTraits.js';
import { armyName, alternateArmies, switchError, switchUnlockedArmy } from '../game/ArmyTraining.js';
import { armyTitle, branchOptions, branches, BRANCH_LEVEL } from '../game/ArmyBranches.js';
import { capacity } from '../game/Cultivation.js';
import { loadoutOptions, loadoutReason, loadoutWishlist } from '../game/LoadoutCouncil.js';
import { portraitStyle, itemPicture } from './art.js';
import { officerLevel } from './officerLevel.js';
import { cityPicker } from './campaignPanels.js';
import { backCaption, mapBackCaption } from './page.js';
import { playRewardSound } from '../game/InterfaceAudio.js?v=20261213-shanhe';

const short = {
  方天画戟: '普攻波及目标左右，各受主伤 35%',
  青龙刀: '普攻击退后，追击相邻一敌，造成主伤的 50%',
  丈八矛: '近身普攻可贯穿后一格，造成主伤的 35%',
  三尖刀: '近身夹击时，普攻与物理绝技无视 15% 物防',
  青虹剑: '普攻与物理绝技无视 20% 物防',
  望月枪: '普攻与物理绝技对骑兵增伤 20%',
  古淀刀: '兵力不超过入场一半时，普攻与物理绝技增伤 20%',
  孙子兵法: '普通计谋最多少耗 2 点计谋点',
  墨子: '守城驻城池或城门，受到的主动普攻伤害减少 15%',
  鬼谷子: '定身、咒封、流言、石阵少耗计谋点',
  三略: '习得绝技后，开战额外获得 12 点战意',
  赤兔: '本次位移至少 3 格，普攻与物理绝技增伤 15%',
  的卢: '每进一格山地或森林少耗 1 点，最低 1 点',
  绝影: '每场首次因兵损即将退场时保留 1 兵',
  爪黄飞电: '骑兵直行至少 2 格，正前方普攻与物理绝技增伤 12%',
  火药弹: '限弓兵，普攻改为环形射程',
  骠骑玄铁枪: '限骑兵、极兵，改变普攻范围',
  孟德新书: '在职时，每月额外获得 4 点经验',
  护心镜: '每场首次受到普攻时，兵损减少三分之一',
  诸葛连弩: '限弓兵。未移动时，普攻可额外打到正上下左右第 3 格',
  白羽扇: '每回合首次成功施计，最多返还 2 点计谋点',
  青囊书: '月末额外恢复 4 点体力，治疗计谋恢复量提高 20%',
  走舸: '仅水军。从河流格起步，本回合移动力 +2',
  铁骑兵符: '转为极兵，武力需达到 90',
  太玄兵符: '转为玄兵，智力需达到 90',
  水战兵符: '转为水军，无武力或智力门槛'
};

function itemCopy(itemData, category) {
  function attribute(i) {
    const d = itemData(i);
    return [
      [d.force, '武力'],
      [d.intelligence, '智力'],
      [d.leadership, '统率'],
      [d.speed, '移动力']
    ]
      .filter(([v]) => v)
      .map(([v, l]) => l + ' +' + v)
      .join('、');
  }
  function brief(i) {
    const name = i.name,
      d = itemData(i);
    if (d.armyType)
      return (
        (name === '太玄兵符' ? '智力需 90 · ' : name === '铁骑兵符' ? '武力需 90 · ' : '') +
        '转' +
        armyName(d.armyType)
      );
    if (name === '火药弹') return '弓兵 · 武力 +3<br>普攻改为环形';
    return [attribute(i), short[name]].filter(Boolean).join(' · ');
  }
  function effect(i) {
    const d = itemData(i);
    if (d.armyType) return short[i.name] + '。永久解锁此兵种，每将每月限用一枚新兵符。';
    if (d.type === '使用')
      return (
        '永久增加' +
        attribute(i).replace(' +', ' ') +
        ' 点。' +
        (d.leadership
          ? '带兵上限同时提高 ' + (capacity(1, d.leadership) - capacity(1, 0)) + '，当前兵力不变。'
          : '')
      );
    const text = ['孟德新书', '护心镜', '诸葛连弩', '白羽扇', '青囊书', '走舸', '火药弹', '骠骑玄铁枪'].includes(
      i.name
    )
      ? esc(d.description)
      : '';
    return [text, relicText[i.name]].filter(Boolean).join(' ');
  }
  function effectFull(i) {
    const a = attribute(i),
      e = effect(i);
    return category(i) === '装备' && a && (!e || !e.replaceAll(' ', '').includes(a.replaceAll(' ', '')))
      ? [a, e].filter(Boolean).join(' · ')
      : e || a;
  }

  return { attribute, brief, effect, effectFull };
}

const fmt = (x) => (typeof x === 'number' ? x.toLocaleString('en-US') : x);
const esc = (x) =>
  String(x).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const rank = ['SSS', 'SS', 'S', 'A', 'B'];
const tabs = { store: '库存', army: '己方装备', prison: '俘虏携带' };
const filters = ['全部', '装备', '果实', '兵符'];
const svg = {
  city: '<path d="M2 19h20M4 19V11h16v8M2 11l4-3h12l4 3M5 7h14L12 3 5 7M8 7v1m8-1v1M10 19v-4a2 2 0 0 1 4 0v4"/>',
  book: '<path d="M2 5c4-1 7-1 10 1 3-2 6-2 10-1v14c-4-1-7-1-10 1-3-2-6-2-10-1zM12 6v14M6 9v5m12-5v5"/>',
  up: '<path d="m5 9 7 7 7-7"/>',
  close: '<path d="m5 5 14 14m0-14L5 19"/>',
  tick: '<path d="m3 12 6 6L21 5"/>',
  sword: '<path d="M5 19 19 5M9 19l-4-4m4-1L17 3h4v4L10 16M3 21l3-3"/>',
  box: '<path d="M3 10V6l3-2h12l3 2v14H3zM3 10h18m-11 0v4h4v-4M6 4v16M18 4v16"/>',
  flag: '<path d="M5 22V3m0 1h15l-4 5 4 5H5"/>',
  arrow: '<path d="M2 12h19m-7-7 7 7-7 7"/>'
};
function ico(key) {
  return `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${svg[key]}</svg>`;
}
function art(n, person = false) {
  if (!person) return itemPicture(n) || ico('box');
  const style = portraitStyle(n);
  return style ? '<i class="pic" aria-hidden="true" style="' + style + '"></i>' : ico('flag');
}
function face(g) {
  return (
    '<span class="face">' +
    art(g.name, true) +
    (rank[g.tier] ? '<b class="t' + g.tier + '">' + rank[g.tier] + '</b>' : '') +
    '</span>'
  );
}
function grade(i) {
  let t = relicRank[i.name] || '道具';
  return `<span class="quality q${t}">${t}</span>`;
}
function btn(action, label, cl = '', extra = '') {
  return `<button type="button" data-do="${esc(action)}" class="${cl}" ${extra}>${label}</button>`;
}
const a11y = (label) => 'aria-label="' + esc(label.replace(/<[^>]+>/g, '')) + '"';
const plaque = (title) => '<span class="plate">' + title + '</span>';
const nameTag = (g) =>
  `<span class="name">${esc(g.name)}</span> <b class="lv">${officerLevel(g.level)}</b> <span class="arms">${armyTitle(g)}</span>`;
const avatarBtn = (g) => btn('person:' + g.id, face(g), 'avatar', a11y('查看' + g.name + '详情'));
const line = (a, b, c = '') => `<div class="row ${c}"><span>${a}</span><strong>${b}</strong></div>`;
const txt = (t, c = '') => `<p class="${c}">${t}</p>`;
const sub = (t) => `<h3>${t}</h3>`;
const note = (t) => txt(t, 'notice');
const warn = (t) => txt(t, 'warn');
function delta(a, b) {
  if (a === b) return `<b class="unchanged">${fmt(a)} 不变</b>`;
  return `<span class="delta">${fmt(a)} <b class="${b < a ? 'loss' : 'gain'}">→ ${fmt(b)} ${b < a ? '↓' : '↑'}</b></span>`;
}
function stats(g) {
  const info = attrSummary(g);
  return `<div class="stats">${['统率', '武力', '智力', '忠诚'].map((k) => `<div>${k}<strong>${info[k]}</strong></div>`).join('')}</div>`;
}
function empty(title, text, action = '') {
  return `<div class="empty">${ico('box')}<strong>${title}</strong>${txt(text)}${action}</div>`;
}
const details = (label, body, open = false) =>
  `<details ${open ? 'open' : ''}><summary>${label}${ico('up')}</summary>${body}</details>`;
// One instance per open city or direct award. Only actual commits go through GameModel.
export function mountTreasury(host, game, city, entry, { exit, save, changeCity, backLabel }) {
  host.innerHTML =
    '<div class="vault-shell"><section class="vault-screen"></section><div class="vault-toast" role="status"></div><dialog></dialog></div>';
  const root = host.firstElementChild;
  root.classList.toggle('large', parseFloat(getComputedStyle(document.documentElement).fontSize) >= 18);
  const $ = (s) => root.querySelector(s);
  const main = $('.vault-screen'),
    modal = $('dialog');
  const {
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
  } = treasuryFor(game, city);
  const { attribute, brief, effect, effectFull } = itemCopy(itemData, category);
  let route,
    trail = [],
    popup,
    lock = false,
    toastId,
    committed = false;

  function toast(msg) {
    const el = $('.vault-toast');
    el.textContent = msg;
    clearTimeout(toastId);
    toastId = setTimeout(() => (el.textContent = ''), 2900);
  }
  const vault = (tab = startTab(city), filter = '全部') => ({ page: 'vault', tab, filter });
  const titles = {
    vault: '府库',
    people: '选武将',
    person: '武将详情',
    gear: '推荐配装',
    book: '宝物簿',
    month: '月报赏赐'
  };
  function remember() {
    if (!route) return;
    route.y = $('.scroll')?.scrollTop || 0;
    route.unfolded = [...main.querySelectorAll('details[open]')].map(
      (x) => x.querySelector('summary').textContent
    );
  }
  function go(next, save = true) {
    if (popup) closeSheet();
    if (save) {
      remember();
      trail.push(route);
    }
    route = next;
    render();
  }
  function back() {
    if (popup) return closeSheet();
    if (route.page === 'receipt') return finish();
    if (!trail.length) return exit(committed, route.oldId);
    route = trail.pop();
    render();
  }
  function exitBtn(text) {
    const prev = trail.at(-1);
    const label = text || (prev ? '返回' + titles[prev.page] : backLabel) || '返回';
    return btn('back', label === '返回地图' ? mapBackCaption : backCaption, 'plate', a11y(label));
  }
  function head(title, cls = '') {
    return `<header class="leaf ${cls}"><h1 tabindex="-1">${esc(title)}</h1></header>`;
  }
  function crest(title) {
    return `<header class="crest"><h1 tabindex="-1">${esc(title)}</h1><div>${esc(game.player)} <i></i> ${game.state.year} 年 ${game.state.month} 月</div></header>`;
  }
  function frame(top, body, foot, cls = '', caption = '') {
    return `<div class="page ${cls}">${top}<div class="scroll">${body}</div><footer>${caption ? '<div class="summary">' + caption + '</div>' : ''}<div class="actions">${foot}</div></footer></div>`;
  }
  function showSheet(title, html, buttons = '', kind = '') {
    if (!popup) popup = { returnTo: document.activeElement };
    modal.className = kind;
    modal.innerHTML = `<div class="sheet"><div class="sheetTop"><h2>${esc(title)}</h2>${btn('close', ico('close'), 'close', a11y('关闭'))}</div><div class="sheetBody">${html}</div>${buttons ? '<div class="sheetFoot">' + buttons + '</div>' : ''}</div>`;
    modal.setAttribute('aria-label', title);
    if (!modal.open) modal.showModal();
    main.inert = true;
    modal.querySelector('.close')?.focus({ preventScroll: true });
  }
  function closeSheet() {
    if (!popup) return;
    const trigger = popup.returnTo;
    popup = null;
    main.inert = false;
    modal.close();
    modal.innerHTML = '';
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  }
  function render(restore = true) {
    const view = views[route.page]();
    main.innerHTML = view;
    main.dataset.page = route.page;
    host.setAttribute('aria-label', main.querySelector('h1')?.textContent || '道具管理');
    if (restore && route.unfolded)
      main.querySelectorAll('details').forEach((d) => {
        if (route.unfolded.includes(d.querySelector('summary').textContent)) d.open = true;
      });
    const el = $('.scroll');
    el.scrollTop = restore ? route.y || 0 : 0;
    let remembered =
      restore &&
      route.last &&
      Array.from(main.querySelectorAll('[data-do]')).find((e) => e.dataset.do === route.last && !e.disabled);
    if (!remembered && restore && route.rowIndex >= 0) {
      const rows = el.querySelectorAll('.itemRow .choose,.piece .take:enabled');
      remembered = rows[Math.min(route.rowIndex, rows.length - 1)];
    }
    const target = remembered || main.querySelector('h1') || el;
    target.focus({ preventScroll: true });
    if (remembered && el.contains(target)) {
      const tr = target.getBoundingClientRect(),
        rect = el.getBoundingClientRect();
      if (tr.top < rect.top || tr.bottom > rect.bottom) target.scrollIntoView({ block: 'nearest' });
    }
  }
  function card(i, act, label, secondary = '', summary = brief(i), read = 'detail') {
    const kind = category(i),
      suffix = kind === '兵符' ? '一次性 · 不占装备格' : kind === '果实' ? '用后消耗' : '';
    return `<div class="itemRow">
   ${btn(read + ':' + i.id, art(i.name) + '<span>详情</span>', 'inspect', a11y('查看' + i.name + '详情'))}
   ${btn(act + ':' + i.id, `<span class="itemInfo"><span><strong>${esc(i.name)}</strong>${grade(i)}</span><span class="brief">${summary}</span>${suffix ? '<small>' + suffix + '</small>' : ''}</span><span class="next">${plaque(label)}${secondary ? '<small>' + secondary + '</small>' : ''}</span>`, 'choose', a11y(i.name + ' · ' + label + (secondary ? ' · ' + secondary : '')))}
  </div>`;
  }
  function filterBar(keys, current, action) {
    return `<div class="filters">${keys.map((k) => btn(action + ':' + k, k, '', `aria-pressed="${k === current}"`)).join('')}</div>`;
  }
  function vaultView() {
    const t = stockCounts(city);
    const tab = route.tab;
    const tabsHtml = `<div class="tabs">${Object.entries(tabs)
      .map(([k, label]) =>
        btn('tab:' + k, `<strong>${label}</strong><span>${t[k]} 件</span>`, '', `aria-pressed="${tab === k}"`)
      )
      .join('')}</div>`;
    const top =
      crest(city.name + '府库') + tabsHtml + (tab === 'store' ? filterBar(filters, route.filter, 'filter') : '');
    let body = '';
    if (tab === 'store') {
      // Each copy has its own ID and history, but the same eligibility for this render.
      const people = game.itemTargets(city, 'give');
      const counts = new Map();
      const count = (i) => {
        if (!counts.has(i.name)) counts.set(i.name, people.filter((g) => !eligibility(g, i).reason).length);
        return counts.get(i.name);
      };
      const rows = owned(city)
        .filter((i) => route.filter === '全部' || category(i) === route.filter)
        .map((i) => ({ i, n: count(i) }))
        .sort((a, b) => Number(!a.n) - Number(!b.n));
      body = rows
        .map(({ i, n }) => card(i, 'pick', n ? '选武将' : '看条件', n ? '<b>' + n + '</b> 人可用' : '无人可用'))
        .join('');
      if (!body)
        body = t.store
          ? empty('暂无' + route.filter, '当前分类中没有物品。', btn('filter:全部', '查看全部', 'plate'))
          : empty(
              '府库暂空',
              '内政寻访有机会找到宝物。',
              t.prison
                ? btn('tab:prison', '查看俘虏携带', 'plate')
                : t.army
                  ? btn('tab:army', '查看己方装备', 'plate')
                  : btn('town', '查看其他城池', 'plate')
            );
    } else {
      const gs = holders(city, tab);
      body =
        gs.map(holder).join('') ||
        empty(
          tab === 'prison' ? '暂无俘虏携宝' : '无人装备道具',
          '本城没有可收回的装备。',
          btn('tab:store', '查看库存', 'plate')
        );
    }
    return frame(
      top,
      body,
      exitBtn() + btn('town', ico('city') + '换城', 'plate') + btn('book', ico('book') + '宝物簿', 'plate'),
      'vault'
    );
  }
  function intro(g, tail = '', active = true) {
    return `<div class="personLine">${active ? avatarBtn(g) : face(g)}<div><div>${nameTag(g)}</div><small>${g.status === 'captive' ? '<b class="loss">俘虏</b>' : roleOf(g)}　忠诚 ${g.loyalty}</small></div>${tail}</div>`;
  }
  function holder(g) {
    const lock = canTake(g),
      prison = g.status === 'captive';
    return `<section class="holder">${intro(g, prison ? '' : btn('gear:' + g.id, '查看配装', 'plate compact'))}
    <div class="gearList">${g.equipment
      .map(
        (
          i
        ) => `<div class="piece">${btn('worn:' + encodeURIComponent(g.id) + ':' + i.id, art(i.name) + `<span><strong>${esc(i.name)}</strong>${grade(i)}<small>${brief(i)}</small></span>`, 'pieceInfo', a11y('查看' + i.name + '详情'))}
    ${btn('take:' + encodeURIComponent(g.id) + ':' + i.id, '没收', 'plate compact take', a11y('没收' + g.name + '的' + i.name) + (lock ? ' disabled' : ''))}</div>`
      )
      .join('')}</div>
   ${lock ? txt(lock, 'loss small') : ''}</section>`;
  }
  function itemSheet(i, ctx = {}) {
    const d = itemData(i),
      isSeal = d.armyType,
      usable = category(i) !== '装备';
    const knows = ctx.g || ctx.read || ctx.inspect;
    let actions = '';
    if (!knows) {
      const has = game.itemTargets(city, 'give').some((g) => !eligibility(g, i).reason);
      actions = btn((ctx.select || 'pick') + ':' + i.id, ctx.action || (has ? '选武将' : '看条件'), 'plate wide');
    } else if (ctx.g && !ctx.read) {
      const g = ctx.g;
      actions =
        g.status === 'captive'
          ? canTake(g)
            ? warn(canTake(g))
            : btn('take:' + encodeURIComponent(g.id) + ':' + i.id, '核对没收', 'plate wide')
          : btn('gear:' + g.id, '查看配装', 'plate wide');
    }
    showSheet(
      '宝物详情',
      `<div class="exhibit">${art(i.name)}<div><strong>${esc(i.name)}</strong>${grade(i)}<p>${isSeal ? '一次性 · 不占装备格' : usable ? '用后消耗 · 不占装备格' : '随身装备'}</p></div></div>` +
        note(effectFull(i)) +
        (isSeal ? txt('每次使用后兵符消失。转兵时仅退回不兼容的装备，保留各条进阶路线。') : '') +
        line('去向', ctx.location || esc(city.name + ' · ' + (ctx.g ? ctx.g.name + '随身' : '府库'))) +
        line('来历', esc(i.origin || '暂无记录')) +
        (i.recovered ? line('收缴记录', esc(i.recovered)) : ''),
      actions
    );
  }

  function avatarSheet(g) {
    const member = roleOf(g);
    const skills = traitsFor(g)
      .map((t) => txt('<b>' + t.name + '</b>　' + t.text))
      .join('');
    const kit = g.equipment
      .map(
        (i) =>
          `<div class="kit">${art(i.name)}<span><strong>${esc(i.name)}</strong><small>${brief(i)}</small></span></div>`
      )
      .join('');
    showSheet(
      g.name + ' · ' + member,
      intro(g, '', false) +
        stats(g) +
        (skills || '') +
        line('兵力 / 上限', fmt(g.troops) + ' / ' + fmt(game.maxTroops(g))) +
        (kit || txt('未装备道具', 'muted')),
      btn('close', backCaption, 'plate wide')
    );
  }
  function choiceInfo(g, i, replacing) {
    const d = itemData(i),
      base = attrSummary(g);
    if (replacing) return g.equipment.map((i) => esc(i.name)).join('、') + ' · 需替换';
    const after = d.armyType ? { 忠诚: game.loyaltyAfterItemGrant(city, g) } : attrSummary(draft(g, i, null).p);
    const parts = [];
    if (d.armyType) {
      const type = armyName(d.armyType);
      parts.push(armyTitle(g) + ' → ' + type);
      if (type === '玄兵') parts.push('智力 ' + base.智力 + ' / 90');
      if (type === '极兵') parts.push('武力 ' + base.武力 + ' / 90');
    } else {
      for (const k of ['统率', '武力', '智力', '带兵上限']) {
        if (base[k] !== after[k]) parts.push(k + ' ' + fmt(base[k]) + ' → ' + fmt(after[k]));
      }
      if (!parts.length) parts.push(d.speed ? '移动力 +' + d.speed : '可直接装备');
    }
    if (base.忠诚 !== after.忠诚) parts.push('忠诚 ' + base.忠诚 + ' → ' + after.忠诚);
    return (
      '<span class="changes">' +
      parts
        .map((part) => '<span>' + part.replace(/([\d,]+ → [\d,]+)/, '<span class="delta">$1</span>') + '</span>')
        .join('') +
      '</span>'
    );
  }
  function candidate(o, i) {
    const { g, reason, replace } = o,
      d = itemData(i);
    const action = d.armyType ? '预览转兵' : d.type === '使用' ? '看收益' : replace.length ? '看替换' : '试装';
    const openSwitch = reason?.startsWith('已解锁');
    const info = reason || choiceInfo(g, i, replace.length);
    return `<div class="candidate ${reason ? 'blocked' : ''}">${avatarBtn(g)}
    ${btn(
      (openSwitch ? 'drillpage:' : 'review:') + g.id,
      `<span class="who"><span>${nameTag(g)}</span><small>${info}</small></span>${!reason ? plaque(action) : openSwitch ? plaque('去切换') : ''}`,
      'candidateBtn',
      a11y(g.name + ' · ' + (reason || action)) + (reason && !openSwitch ? ' disabled' : '')
    )}</div>`;
  }
  function selectedItem(i, extra = '') {
    const type = category(i);
    return `<div class="selectedItem">${btn('inspect:' + i.id, art(i.name) + '<small>详情</small>', 'inspect', a11y('查看' + i.name + '详情'))}
   <div><div><strong>${esc(i.name)}</strong>${grade(i)}</div><small>${type === '装备' ? brief(i).replace('<br>', ' · ') : type === '果实' ? attribute(i) + ' · 用后消耗' : '一次性 · 不占装备格<br>' + brief(i)}</small></div>${extra}</div>`;
  }
  function peopleView() {
    const i = stored(route.itemId);
    if (!i) return invalid('这件道具已不在府库');
    const rows = options(i);
    const yes = rows.filter((o) => !o.reason),
      no = rows.filter((o) => o.reason);
    const top =
      head('选择受赏武将') + selectedItem(i, '<strong class="usable">' + yes.length + ' 人可用</strong>');
    let body = yes.map((o) => candidate(o, i)).join('');
    if (!yes.length) body += warn('本城暂无可用武将。' + (rows.length ? '可查看下方原因。' : '可先返回换城。'));
    if (no.length)
      body += details(
        yes.length ? '其余 ' + no.length + ' 人及原因' : '查看 ' + no.length + ' 人及原因',
        no.map((o) => candidate(o, i)).join(''),
        !yes.length
      );
    return frame(top, body, exitBtn(), 'people');
  }
  function personView() {
    const g = getPerson(route.personId);
    const skills = traitsFor(g)
      .map((t) => txt('<b>' + t.name + '</b>　' + t.text))
      .join('');
    const types = alternateArmies(game.state, g);
    const kit = g.equipment
      .map((i) =>
        btn(
          'selfitem:' + i.id,
          art(i.name) + '<span>' + esc(i.name) + '<small>' + brief(i) + '</small></span>',
          'pieceInfo'
        )
      )
      .join('');
    const buttons = types
      .map((t) => {
        const reason = switchError(game, g, t);
        return btn(
          'switch:' + t,
          (reason ? '暂不能切换' : '切换为' + t) + (reason ? '<small>' + reason + '</small>' : ''),
          'plate wide',
          reason ? 'disabled' : ''
        );
      })
      .join('');
    return frame(
      head('武将详情'),
      intro(g, '', false) +
        stats(g) +
        skills +
        sub('随身装备　' + g.equipment.length + '/2') +
        (kit || txt('未装备', 'muted')) +
        line('兵力 / 上限', fmt(g.troops) + ' / ' + fmt(game.maxTroops(g))) +
        (types.length ? sub('已解锁兵种') + note('不消耗兵符，切回时恢复原进阶路线。') + buttons : ''),
      exitBtn() + btn('gear:' + g.id, '推荐配装', 'plate'),
      'review person'
    );
  }
  function gearView() {
    const g = getPerson(route.personId);
    if (!g) return invalid('武将已离开本城');
    const list = fits(g);
    const wishlist = loadoutWishlist(game, g)
      .map(
        (v) =>
          '<div class="kit">' +
          art(v.name) +
          '<span><strong>' +
          esc(v.name) +
          '</strong><small>' +
          esc(v.reason) +
          '</small></span></div>'
      )
      .join('');
    const rows = list
      .map((v, j) =>
        card(
          v.item,
          'fit',
          v.replace ? '看替换' : '试装',
          j === 0 && v.score > 0 ? '推荐' : '',
          v.reason || brief(v.item),
          'fitdetail'
        )
      )
      .join('');
    return frame(
      head('推荐配装') + intro(g),
      note(
        '随身装备　' + (g.equipment.map((k) => esc(k.name)).join('、') || '空') + '　' + g.equipment.length + '/2'
      ) +
        (rows || txt(esc(loadoutReason(game, city, g, list)), 'muted')) +
        (wishlist ? details('搭配参考', wishlist, !rows) : ''),
      exitBtn(),
      'gear'
    );
  }
  const maskCount = (mask) => mask.flat().filter(Boolean).length;
  function grid(mask, when, title) {
    const cells = mask.flatMap((r, y) =>
      r.map((hit, x) => (x === 3 && y === 3 ? '<b>将</b>' : hit ? '<i></i>' : '<span></span>'))
    );
    return `<div><div class="mask" aria-label="${when}${title}可攻击 ${maskCount(mask)} 格" role="img">${cells.join('')}</div>${when} · ${maskCount(mask)} 格</div>`;
  }
  function ranges(a, b, force) {
    const diff = (x, y) => JSON.stringify(x) !== JSON.stringify(y);
    const pair = (x, y, title) =>
      sub(title) +
      '<div class="grids">' +
      grid(x, '当前', title) +
      ico('arrow') +
      grid(y, '预计', title) +
      '</div>';
    const same = !diff(a.stationary, a.moved) && !diff(b.stationary, b.moved);
    let html = '';
    if (force || diff(a.stationary, b.stationary))
      html += pair(a.stationary, b.stationary, same ? '平原普攻范围' : '平原原地普攻范围');
    if (!same && (force || diff(a.moved, b.moved))) html += pair(a.moved, b.moved, '平原移动后普攻范围');
    return html ? html + txt('「将」为自身，带点的格子可攻击。', 'legend') : '';
  }
  function statComparison(g, p, drill) {
    const a = battleStats(g),
      b = battleStats(p);
    const changed = Object.keys(a.data).filter(
      (k) => a.data[k] !== b.data[k] && a.data[k] != null && b.data[k] != null
    );
    const score = (k) => line(k, delta(a.data[k], b.data[k]));
    const prime = changed.filter((k) => !['物攻', '谋攻', '物防', '谋防'].includes(k));
    const other = changed.filter((k) => !prime.includes(k));
    const secondary = other.map(score).join('');
    const direct =
      prime.map(score).join('') + (secondary && changed.length > 4 ? details('攻防变化', secondary) : secondary);
    return (direct ? sub('实战变化') + direct : '') + ranges(a.range, b.range, !!drill);
  }
  function swapLine(g, i, old, all) {
    const ok = all.some((k) => old.id === k.id),
      selected = route.oldId === old.id;
    const { p, lostSeal } = draft(g, i, old.id);
    const after = attrSummary(p);
    const change = Object.entries(attrSummary(g)).filter(([k, v]) => v !== after[k]);
    const deltaLine = change
      .map(([k, v]) => '<span class="changeLine">' + k + ' ' + delta(v, after[k]) + '</span>')
      .join('');
    const downside = short[old.name] || effect(old);
    const main = selected ? '✓ 将退库' : route.oldId ? '保留' : '选这件';
    return btn(
      'swap:' + old.id,
      `<span class="swapTitle">${art(old.name)}<span>${esc(old.name)}<b>${!ok ? '须保留' : main}</b></span></span>
    ${
      ok
        ? `<span>${deltaLine || '基础属性不变'}</span>${downside ? '<span class="loss">失去 · ' + downside + '</span>' : ''}
    ${lostSeal && !selected ? '<span class="loss">换下后无法使用' + esc(lostSeal.name) + '</span>' : ''}`
        : '<span>只能更换原坐骑</span>'
    }`,
      'swapChoice',
      a11y('换下' + old.name) + ' aria-pressed="' + selected + '" ' + (!ok ? 'disabled' : '')
    );
  }
  function sourceItem() {
    const g = getPerson(route.personId);
    if (!g) return;
    if (route.kind === 'switch') return { name: route.target };
    if (route.kind === 'take') return g.equipment.find((i) => i.id === route.itemId);
    return stored(route.itemId);
  }
  function drillBlock(plan) {
    const list = (items) => items.map((s) => s.name).join('、');
    const paths = branchOptions(plan.type)
      .map((id) => {
        const path = branches[id];
        return txt('<b>' + path.name + ' · ' + path.title + '</b>　' + path.text);
      })
      .join('');
    return (
      (plan.returned.length
        ? warn('自动退回' + esc(city.name) + '府库　' + plan.returned.join('、') + '（新兵种不能装备）')
        : note('现有装备全部保留')) +
      (plan.canReturn
        ? txt('可在武将详情免费切回已解锁的兵种，进阶路线保留。', 'muted')
        : warn('当前兵种来自旧版训练，切换后不能转回。')) +
      line('兵种', plan.before.title + ' → ' + plan.after.title) +
      (plan.lost.length ? line('不再可用', list(plan.lost), 'loss') : '') +
      (plan.gained.length ? line('新习得', list(plan.gained), 'gain') : '') +
      (plan.future.length
        ? details('后续计谋', txt(plan.future.map((s) => s.level + ' 级 ' + s.name).join('　')))
        : '') +
      (paths ? details(plan.type + '进阶路线 · ' + BRANCH_LEVEL + ' 级可选', paths) : '')
    );
  }
  function swapControls(g, swaps) {
    return (
      '<div class="swapControls">' +
      g.equipment
        .map((item) => {
          const valid = swaps.some((o) => o.id === item.id);
          const selected = route.oldId === item.id;
          const label = !valid ? '须保留' : selected ? '✓ 将退库' : route.oldId ? '保留' : '选这件';
          return btn(
            'quickSwap:' + item.id,
            '<b>' + esc(item.name) + '</b><small>' + label + '</small>',
            'quick',
            a11y('对比换下' + item.name) + ' aria-pressed="' + selected + '" ' + (valid ? '' : 'disabled')
          );
        })
        .join('') +
      '</div>'
    );
  }
  function invalid(message) {
    return frame(head('道具管理'), warn(message), exitBtn(), 'review');
  }
  function signature(g, i, oldId) {
    return JSON.stringify([
      city.id,
      g.id,
      g.level,
      g.armsType,
      g.branches,
      g.troops,
      attrSummary(g),
      g.equipment.map((x) => [x.id, x.name]),
      i.id,
      i.name,
      oldId
    ]);
  }
  function reviewView() {
    const i = sourceItem(),
      g = getPerson(route.personId);
    if (!i || !g) return invalid('道具或武将已变动，请返回重选。');
    const isSwitch = route.kind === 'switch',
      take = route.kind === 'take';
    const type = isSwitch ? '兵符' : category(i);
    const swaps = route.kind === 'give' ? eligibility(g, i).replace : [];
    const old = swaps.find((o) => o.id === route.oldId);
    route.signature = signature(g, i, route.oldId);
    const seal = type === '兵符',
      fruit = type === '果实';
    const ready = !swaps.length || old;
    if (ready) {
      const error = validate(g, i, route.kind, route.oldId);
      if (error) return invalid(esc(error));
    }
    const title = take
      ? '确认没收'
      : isSwitch
        ? '切换兵种'
        : seal
          ? '使用兵符'
          : fruit
            ? '使用果实'
            : swaps.length
              ? '确认换装'
              : '确认赏赐';
    const action = seal
      ? (isSwitch ? '切换为' : '确认转为') + armyName(isSwitch ? i.name : itemData(i).armyType)
      : fruit
        ? '确认使用'
        : title;
    const { p, drill, lostSeal } = ready ? draft(g, i, route.oldId, route.kind) : {};
    let introText = '',
      risk = '',
      body = '';
    if (take) {
      introText = i.name + '归入' + city.name + '府库';
      risk = '忠诚 ' + (g.loyalty === p.loyalty ? '不变' : g.loyalty + ' → ' + p.loyalty);
      body += warn('没收后失去　' + effectFull(i));
    } else if (seal) {
      introText = isSwitch ? '免费切换' : '消耗' + i.name + ' 1 枚';
      risk = drill.returned.length
        ? '退库　' + drill.returned.join('、')
        : isSwitch
          ? '不耗兵符'
          : '永久解锁' + drill.type;
      if (!isSwitch) {
        const key = drill.type === '玄兵' ? '智力' : drill.type === '极兵' ? '武力' : '';
        body += note(
          (key ? key + ' ' + attrSummary(g)[key] + '，已达到 90。' : '') +
            '使用后永久解锁' +
            drill.type +
            '，本月不能再用新兵符。'
        );
      }
      body += drillBlock(drill);
    } else if (fruit) {
      introText = '消耗' + i.name + ' 1 枚';
      risk = '永久' + attribute(i);
      body += note(effect(i));
    } else if (swaps.length) {
      introText = old ? old.name + '退回' + city.name + '府库，装上' + i.name : '请选择换下的装备';
      body +=
        sub('选择换下的装备') +
        '<div class="swaps">' +
        g.equipment.map((k) => swapLine(g, i, k, swaps)).join('') +
        '</div>';
      risk = old ? (lostSeal ? '暂不能使用库中的' + lostSeal.name : '忠诚不变') : '';
      if (!old) body += txt('先比较两件装备。选好后可查看攻防与射程变化。', 'muted');
    } else {
      introText = '装上' + i.name;
      risk = '装备 ' + g.equipment.length + '/2 → ' + p.equipment.length + '/2';
      body += note('放入空装备位，现有装备保留。');
    }
    if (ready) {
      if (lostSeal && take)
        body += warn(
          (itemData(lostSeal).armyType === '玄兵' ? '智力' : '武力') +
            '将低于 90，暂不能使用库中的' +
            esc(lostSeal.name) +
            '。'
        );
      if (old && effect(old) && short[old.name] !== effect(old))
        body += details('查看' + esc(old.name) + '原有效果', txt(effectFull(old)));
      if ((old || take || seal) && p.equipment.length)
        body +=
          sub('确认后的装备') +
          `<div class="kept">${p.equipment.map((k) => '<span>' + art(k.name) + esc(k.name) + '</span>').join('')}</div>`;
      body += statComparison(g, p, drill);
    }
    const top = head(title) + intro(g, swaps.length ? swapControls(g, swaps) : '');
    const object = isSwitch
      ? ''
      : `<div class="target ${take ? 'retire' : ''}">${art(i.name)}<div><strong>${esc(i.name)}</strong>${grade(i)}<small>${take ? '当前装备' : type === '装备' ? effectFull(i) : '一次性 · 不占装备格'}</small></div></div>`;
    const tone =
      lostSeal || (take && g.loyalty !== p.loyalty)
        ? 'cost'
        : fruit || (!take && !old && !drill?.returned.length)
          ? 'bonus'
          : '';
    const caption = `<span>${esc(g.name)} · ${esc(introText)}</span>${risk ? '<small class="' + tone + '">' + esc(risk) + '</small>' : ''}`;
    return frame(
      top,
      object + body,
      exitBtn('返回修改') + btn('confirm', action, 'plate primary', ready ? '' : 'disabled'),
      'review check ' + (take ? 'confiscate' : ''),
      caption
    );
  }

  function commit() {
    if (lock || route.page !== 'review') return;
    lock = true;
    try {
      const i = sourceItem(),
        g = getPerson(route.personId),
        { kind, oldId } = route;
      if (!i || !g) throw Error('道具或武将已变动，请返回重选');
      const problem = validate(g, i, kind, oldId);
      if (problem) throw Error(problem);
      if (entry.page === 'month' && !game.grantOptions(city.id, g.id).includes(i))
        throw Error('赏赐选项已变动，请重新选择');
      if (
        (entry.fromOfficer || trail.at(-1)?.page === 'gear') &&
        !loadoutOptions(game, city, g).some((o) => o.item === i && o.replace?.id === oldId)
      )
        throw Error('装备或指令已改变，请重选');
      if (route.signature !== signature(g, i, oldId)) throw Error('装备或属性已变化，请返回重新核对');
      const { drill, removed } = draft(g, i, oldId, kind);
      const before = attrSummary(g);
      if (kind === 'switch') switchUnlockedArmy(game, city.id, g.id, i.name);
      else game.manageItem(city.id, g.id, i.id, kind === 'take' ? 'confiscate' : 'give', oldId);
      committed = true;
      save();
      const after = attrSummary(g);
      const changes = Object.keys(before)
        .filter((k) => before[k] !== after[k])
        .map((k) => line(k, delta(before[k], after[k])))
        .join('');
      let title, summary;
      if (kind === 'take') {
        title = '已没收';
        summary = i.name + '已入' + city.name + '府库。';
      } else if (drill) {
        title = '已转为' + armyTitle(g);
        summary =
          (kind === 'give' ? i.name + '已消耗，永久解锁' + drill.type + '。' : '已免费切换兵种。') +
          (removed.length
            ? removed.map((k) => k.name).join('、') + '已退回' + city.name + '府库。'
            : '装备未变动。');
      } else if (category(i) === '果实') {
        title = '已使用' + i.name;
        summary = '消耗 1 枚，永久' + attribute(i) + '。';
      } else {
        title = oldId ? '已换装' : '已赏赐';
        summary = '已装备' + i.name + '。' + (oldId ? removed[0].name + '已退回' + city.name + '府库。' : '');
      }
      while (trail.length && trail.at(-1).page === 'people') trail.pop();
      const prev = trail.at(-1);
      if (
        prev?.page === 'vault' &&
        prev.filter !== '全部' &&
        !owned(city).some((k) => category(k) === prev.filter)
      )
        prev.filter = '全部';
      go(
        {
          page: 'receipt',
          item: i,
          personId: g.id,
          kind,
          title,
          summary,
          changes,
          again: kind === 'take' && prev?.page === 'vault'
        },
        false
      );
      playRewardSound('treasure');
    } catch (e) {
      toast(e.message);
    } finally {
      lock = false;
    }
  }
  function receiptView() {
    const { title, summary, kind, changes, item, personId, again } = route;
    const g = getPerson(personId);
    const extra = again
      ? btn(
          'again',
          game.itemTargets(city, 'give').some((g) => !eligibility(g, item).reason) ? '继续分配' : '看条件',
          'plate primary'
        )
      : '';
    return frame(
      head(title),
      `<div class="celebrate">${face(g)}${kind === 'switch' ? '' : art(item.name)}</div>
    <div class="result">${nameTag(g)}${g.status === 'captive' ? ' · 俘虏' : ''}${txt(esc(summary))}${changes || note('忠诚不变')}</div>`,
      btn('finish', '完成', extra ? 'plate' : 'plate primary') + extra,
      'review receipt'
    );
  }
  function finish() {
    if (!trail.length || entry.page === 'month') return exit(committed);
    route = trail.pop();

    render();
  }
  function townsSheet() {
    const picker = cityPicker('府库 · ' + city.name, game.ownedCities(), city.id, (c) => {
      const counts = stockCounts(c);
      const amount = (key) => `${tabs[key]} ${counts[key]} 件`;
      return { detail: amount('store'), hints: [amount('army'), amount('prison')] };
    });
    // Keep the shared campaign controls outside the vault's button and dialog styles.
    host.insertAdjacentHTML('beforeend', picker);
    const dialog = host.lastElementChild;
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    dialog.addEventListener('click', (event) => {
      event.stopPropagation();
      const button = event.target.closest('button');
      if (!button && event.target !== dialog) return;
      dialog.close();
      if (button?.dataset.action === 'switch-city') {
        const id = Number(button.dataset.id);
        if (id !== city.id) changeCity(id, route.tab);
      }
    });
    dialog.showModal();
  }
  function bookRows() {
    const groups = { stored: '库存', worn: '己方装备', captive: '俘虏携带', used: '已用' };
    const grades = ['神器', '传世', '珍宝', '精品', '良品'];
    return knownHoldings(game)
      .sort((a, b) => grades.indexOf(a.rank) - grades.indexOf(b.rank) || a.name.localeCompare(b.name, 'zh-CN'))
      .map((r) => ({
        i: { name: r.name, id: r.itemId, origin: r.origin },
        group: groups[r.group],
        place: esc(r.location)
      }));
  }
  function bookView() {
    const all = bookRows();
    const list = all.filter((x) => x.group === route.filter);
    return frame(
      head('宝物簿') + filterBar(['库存', '己方装备', '俘虏携带', '已用'], route.filter, 'filter'),
      txt('各城合计 ' + list.length + ' 件', 'muted') +
        (list.map((x) => card(x.i, 'record', '查详情', '', x.place, 'record')).join('') ||
          empty('尚无记录', '此处只列出已知宝物。')),
      exitBtn(),
      'context'
    );
  }
  function monthView() {
    const g = getPerson(entry.personId);
    if (!g) return invalid('这名武将已离开本城。');
    const available = game.grantOptions(city.id, g.id);
    return frame(
      head('月报赏赐') + intro(g),
      note('给' + esc(g.name) + '赏赐道具，可直接使用的物品如下。') +
        (available
          .map((i) => card(i, 'monthpick', category(i) === '装备' ? '试装' : '看收益', '', brief(i), 'monthinfo'))
          .join('') || empty('暂无合适道具', '本城没有可直接赏赐给' + esc(g.name) + '的物品。')),
      exitBtn(),
      'gear'
    );
  }
  const views = {
    vault: vaultView,
    people: peopleView,
    person: personView,
    gear: gearView,
    review: reviewView,
    receipt: receiptView,
    book: bookView,
    month: monthView
  };
  function setGroup(field, value) {
    Object.assign(route, { [field]: value, y: 0, unfolded: null, last: null, rowIndex: -1 });
    if (field === 'tab') route.filter = '全部';
    render();
    const key = field + ':' + value;
    main.querySelector('[data-do="' + key + '"]')?.focus({ preventScroll: true });
  }
  function handle(action) {
    const [key, val, ...rest] = action.split(':'),
      extra = rest.join(':'),
      id = action.slice(key.length + 1);
    const review = (personId, itemId, kind = 'give') => go({ page: 'review', kind, personId, itemId });
    const active = route.personId;
    switch (key) {
      case 'close':
        return closeSheet();
      case 'back':
        return back();
      case 'town':
        return townsSheet();
      case 'book':
        return go({ page: 'book', filter: '库存' });
      case 'tab':
        return setGroup('tab', val);
      case 'filter':
        return setGroup('filter', val);
      case 'detail':
        return itemSheet(stored(id));
      case 'inspect':
        return itemSheet(stored(id), { inspect: true });
      case 'fitdetail':
        return itemSheet(stored(id), { select: 'fit', action: '试装' });
      case 'monthinfo':
        return itemSheet(stored(id), { select: 'monthpick', action: '核对赏赐' });
      case 'worn':
        return itemSheet(
          getPerson(decodeURIComponent(val)).equipment.find((k) => k.id === extra),
          { g: getPerson(decodeURIComponent(val)) }
        );
      case 'selfitem':
        return itemSheet(
          getPerson(active).equipment.find((k) => k.id === id),
          { g: getPerson(active), read: true }
        );
      case 'record': {
        const x = bookRows().find((x) => x.i.id === id);
        return itemSheet(x.i, { location: x.place, read: true });
      }
      case 'pick':
        return go({ page: 'people', itemId: id });
      case 'person':
        return avatarSheet(getPerson(id));
      case 'officer':
      case 'drillpage':
        return go({ page: 'person', personId: id });
      case 'gear':
        return go({ page: 'gear', personId: id });
      case 'switch':
        return go({ page: 'review', kind: 'switch', personId: active, target: val });
      case 'fit':
        return review(active, id);
      case 'monthpick':
        return review(entry.personId, id);
      case 'take':
        return review(decodeURIComponent(val), extra, 'take');
      case 'review':
        return review(id, route.itemId);
      case 'quickSwap':
      case 'swap':
        remember();
        route.oldId = id;
        route.last = action;
        return render();
      case 'confirm':
        return commit();
      case 'finish':
        return finish();
      case 'again': {
        const itemId = route.item.id;
        trail.pop();
        const source = vault('store');
        source.last = 'pick:' + itemId;
        trail.push(source);
        return go({ page: 'people', itemId }, false);
      }
    }
  }
  function click(e) {
    const b = e.target.closest('button[data-do]');
    if (!b || b.disabled || lock || (popup && !modal.contains(b))) return;
    // Touch tap counts can carry over to a different button on the receipt.
    if (route.page === 'receipt' && e.pointerType === 'mouse' && e.detail > 1) return;
    if (!b.isConnected) return;
    if (main.contains(b) && route) {
      route.last = b.dataset.do;
      const row = b.closest('.itemRow,.piece');
      route.rowIndex = row ? [...main.querySelectorAll('.itemRow,.piece')].indexOf(row) : -1;
    }
    try {
      handle(b.dataset.do);
    } catch (err) {
      console.error(err);
      toast('请返回重新选择。' + err.message);
    }
  }
  root.addEventListener('click', (e) => {
    e.stopPropagation();
    click(e);
  });
  modal.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeSheet();
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeSheet();
  });
  root.addEventListener('keydown', (e) => {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    if (e.key === 'Tab' && !popup) {
      const keys = [...main.querySelectorAll('button:enabled,summary')].filter((b) => b.offsetHeight);
      if (keys.length && document.activeElement === keys.at(e.shiftKey ? 0 : -1)) {
        e.preventDefault();
        keys.at(e.shiftKey ? -1 : 0).focus();
      }
    }
  });
  host.vaultBack = back;
  route = entry.page === 'vault' ? vault(entry.tab) : { ...entry };
  render();
}
