import { portraitStyle, itemPicture } from './art.js';
import { mountTreasury } from './treasury.js';
import { treasuryFor } from '../game/Treasury.js';
import { officerLevel } from './officerLevel.js';
import { memoryButtons } from './officerLegacy.js';
import { roles, equipmentRatingChanges } from './armyTraining.js';
import { grades, civilTalent, commandOf, tacticCost } from '../game/Cultivation.js';
import { garrisonBenefits, citySpecialty } from '../game/CitySpecialties.js';
import { BATTLE_SKILLS as SK, skillLearningPath, MAX_GENERAL_LEVEL } from '../game/BattleCore.js';
import { artId, awakenings, ART_LEVEL, AWAKEN_LEVEL } from '../game/BattleArts.js';
import { mastery } from '../game/Unrivaled.js';
import { schoolText } from '../game/ArtTactics.js';
import {
  branches,
  branchOptions,
  activeBranch,
  armyTitle,
  promoteArmy,
  branchError,
  BRANCH_LEVEL
} from '../game/ArmyBranches.js';
import {
  alternateArmies,
  armyName,
  drillPreview,
  switchError,
  switchUnlockedArmy,
  branchPreview,
  equipmentBattlePreview,
  officerMovement
} from '../game/ArmyTraining.js';
import { loadoutOptions, loadoutReason, loadoutWishlist } from '../game/LoadoutCouncil.js';
import { relicRank } from '../game/Relics.js';
import { combatRatings } from '../game/CombatRatings.js';
import { officerTalents } from '../game/OfficerPaths.js';
import { TRAIT_LEVEL, liveTraitText } from '../game/OfficerTraits.js';
import { bondsFor } from '../game/OfficerBonds.js';
import { titleOf } from '../game/Saga.js';
import { generalIntroduction } from '../game/GeneralProfiles.js';
import { experienceToNext } from '../game/CampaignGrowth.js';

const num = (n) => Number(n).toLocaleString('en-US');
const pages = ['总览', '战法计谋', '兵种装备', '羁绊'];
const paintings = {
  dragonPass: ['赵云', '贯穿敌军，移至阵后', 0],
  eightGates: ['诸葛亮', '布阵困敌，削弱物攻', 1],
  crescent: ['关羽', '重击敌军，直线击退', 2]
};
const artHints = {
  hawkWatch: '随身布阵，反制敌计',
  tenVictories: '标记一敌，鼓励集火',
  weiBanner: '提振物攻，减轻兵损',
  riverWall: '水边列阵，守中带攻',
  benevolence: '救治友军，解除异常'
};
function artHint(id, art) {
  if (paintings[id]) return paintings[id][1];
  if (artHints[id]) return artHints[id];
  const first = art.description?.split(/[，。、；]/, 1)[0];
  if (first && first.length >= 4 && first.length <= 10) return first;
  if (art.target === 'none') return '无需指定目标';
  const target = art.target === 'ally' ? '我军' : '敌军';
  return (art.area ? '范围生效' : '单体施展') + ' · ' + target;
}
const glyphs = {
  break: 0,
  finish: 6,
  brawl: 7,
  flank: 2,
  snipe: 8,
  aim: 8,
  ward: 4,
  seal: 5,
  volley: 8,
  breakFormation: 0,
  assault: 2,
  surround: 3,
  deathmatch: 7
};
const roleGlyph = { 坚守: 1, 突击: 0, 军师: 5, 策应: 3, 医者: 4, 护卫: 1 };
const pathGlyph = { vanguard: 2, command: 1, civil: 4, strategy: 5, envoy: 3 };
function btn(label, doit, cls = '', off = false, attr = '') {
  return `<button type="button" data-go="${doit}" class="${cls}" ${off ? 'disabled' : ''} ${attr}>${label}</button>`;
}
const h = (t, r = '') => `<h3><span>${t}</span>${r}</h3>`,
  tip = (t) => `<div class="tip">${t}</div>`,
  line = (x, y) => `<div class="line"><span>${x}</span><b>${y}</b></div>`;
const fold = (t, s, open = false) =>
  `<details ${open ? 'open' : ''}><summary>${t}</summary><div>${s}</div></details>`;
function sprite(spec, cls = '') {
  if (!spec) return '';
  let [n, c, i] = spec;
  return `<i aria-hidden="true" class="sprite sheet-${n} ${cls}" style="background-size:${100 * c}% ${100 * c}%;background-position:${((i % c) * 100) / (c - 1)}% ${(Math.floor(i / c) * 100) / (c - 1)}%"></i>`;
}
function grid(mask, kind = 'hit', extra = '', label = '范围示意') {
  const n = mask.length;
  return `<div role="img" aria-label="${label}" class="grid ${extra}" style="--n:${n}">${mask
    .flatMap((r, y) =>
      Array.from(r, (c, x) => {
        let center = x === y && x === (n - 1) / 2,
          v = c === true || c === '1';
        return `<i class="${center ? 'self' : v ? kind : ''}">${center ? '将' : v ? '·' : ''}</i>`;
      })
    )
    .join('')}</div>`;
}
function footer(label, go, msg = '', off = false, back = '取消') {
  return `<footer>${msg ? '<div>' + msg + '</div>' : ''}<div class="buttons">${btn(back, 'back', 'plate')}${btn(label, go, 'primary', off)}</div></footer>`;
}
function pathDemo(s) {
  const dirs = [7, 13, 17, 11],
    ends = [2, 14, 22, 10];
  return (
    `<div class="grid demo" style="--n:5;--dir:${s.aim * 90}deg">${Array.from({ length: 25 }, (_, i) => (i === 12 ? '<i class="self">将</i>' : dirs.includes(i) ? btn('敌', 'aim:' + dirs.indexOf(i), 'enemy ' + (dirs[s.aim] === i ? 'aimed' : '')) : i === ends[s.aim] ? `<i class="${s.block ? 'block' : 'hit'}">${s.block ? '阻' : '落'}</i>` : '<i></i>')).join('')}</div><p class="legend">点四邻敌军切换方向　·　落字为穿阵终点</p>` +
    btn(s.block ? '恢复空地' : '模拟落点被占', 'block', 'plate wide') +
    (s.block ? tip('无法穿阵，目标背后的格子已被占用。') : '')
  );
}
const attrs = {
  统率: '每点增加 12 带兵上限。主要提高物防，也影响谋防和两项攻击。达到 80 时治理、出巡额外 +1。',
  武力: '主要提高物攻，增强普攻与冲锋等招式，也提高两项防御。',
  智力: '主要提高谋攻和谋防。影响物防、计谋点、开垦、招商、交涉和寻访。',
  物攻: [10, 90, 0],
  物防: [55, 30, 15],
  谋攻: [10, 0, 90],
  谋防: [30, 10, 60]
};

const glyph = (i) => sprite(['glyph', 3, i], 'newGlyph');
const art = (n) => itemPicture(n) || glyph(1);
const ic = (i, n = 'army', cls = '') => sprite([n, 4, i], cls);
const soldier = (t) => ic({ 骑兵: 0, 步兵: 1, 弓兵: 2, 水军: 4, 极兵: 5, 玄兵: 6 }[t], 'units', 'soldier');
const maskLegend = '<p class="legend">金色为自身　青色为可攻击格</p>';

// Keep navigation, trial outfits and unconfirmed amounts local to the open book.
export function mountOfficerBook(
  root,
  game,
  session,
  { safe, reportTypeLabel, skillDetails, skillMask, experienceTopics, equipmentEffects, save, exit }
) {
  const { roster, backLabel, directPromotion } = session;
  const $ = (sel) => root.querySelector(sel),
    el = (id) => $('#' + id);
  root.innerHTML =
    '<div id="book-base"></div><div id="book-layers"></div><div id="book-toast" role="status"></div>';
  const stack = [],
    scrolls = new Map(),
    drafts = new Map();
  let idx = session.index,
    tab = directPromotion ? 2 : 0,
    timer,
    city,
    g,
    plan,
    caster,
    active,
    traveling;
  let type, types, kit, skillsList, signature, bondsList, level, limits, values, rat, army, civil, branchIds;
  let opts, wishlist;
  function resolve(index) {
    const entry = roster[index],
      place = game.city(entry.cityId);
    if (!place || place.owner !== game.player) throw Error('该城已非我方所有');
    const traveler = game.orders.find(
      (o) => !o.resolved && o.cityId === place.id && o.traveler?.id === entry.id
    )?.traveler;
    const person = traveler || game.generals(place.id).find((p) => p.id === entry.id);
    if (!person) throw Error('武将已离开本城，请重新选择');
    return { place, person, traveler };
  }
  function select(index) {
    const { place, person, traveler } = resolve(index);
    idx = index;
    city = place;
    g = person;
    traveling = !!traveler;
    plan = officerTalents(g);
    caster = game.localBenefit(city, 'fire') ? { ...g, fieldOrigin: city.name } : g;
    active = activeBranch(g);
    army = armyTitle(g);
    type = armyName(g.armsType);
    types = alternateArmies(game.state, g);
    branchIds = branchOptions(type);
    kit = g.equipment.map((i) => i.name);
    opts = wishlist = null;
    signature = artId(g);
    skillsList = [...skillLearningPath({ ...g, isRuler: g.name === city.owner })]
      .sort((a, b) => a[1] - b[1])
      .map(([id, l]) => ({ id, l, cost: tacticCost(caster, SK[id]) }));
    bondsList = bondsFor(g.name);
    level = g.level || 1;
    limits = { xp: experienceToNext(level), troops: game.maxTroops(g) };
    values = { 统率: commandOf(g), 武力: game.force(g), 智力: game.intelligence(g) };
    rat = combatRatings({ leadership: values.统率, force: values.武力, intelligence: values.智力 });
    const t = civilTalent(g);
    civil = t ? t.name + '　' + (t.speech ? '交涉 +' + t.speech : '开垦、招商能力 +' + t.administration) : '';
  }
  const face = (n = g.name, cls = '') =>
    `<i aria-hidden="true" class="sprite face ${cls}" style="${portraitStyle(n)}"></i>`;
  const picker = () => {
    if (roster.length < 2) return '';
    const arrow = (step) =>
      btn(
        '',
        'switch:' + step,
        'arrow ' + (step < 0 ? 'prev' : ''),
        false,
        `aria-label="${step < 0 ? '上一将' : '下一将'}"`
      );
    return `<div class="picker">${arrow(-1)}<span>${idx + 1} / ${roster.length}</span>${arrow(1)}</div>`;
  };
  function toast(t) {
    clearTimeout(timer);
    el('book-toast').textContent = t;
    el('book-toast').className = 'visible';
    timer = setTimeout(() => (el('book-toast').className = ''), 2200);
  }

  function xp() {
    const full = level >= MAX_GENERAL_LEVEL;
    return `<div class="xp"><strong>经验</strong><progress aria-label="升级进度" max="${limits.xp}" value="${full ? limits.xp : g.experience || 0}"></progress><span>${full ? '已满级' : (g.experience || 0) + '/' + limits.xp}</span></div>`;
  }
  function hero() {
    const grade = grades[g.tier],
      title = g.name === game.player && game.state.saga ? titleOf(game.state) : plan.role;
    return `<div class="hero">${face(g.name, 'portrait')}<div class="identity">
   <div class="row"><h1 class="${g.name.length > 3 ? 'long-name' : ''}">${safe(g.name)}</h1>${grade ? `<span class="grade-seal">${grade}<small>${['SSS', 'SS', 'S', 'A', 'B'][g.tier]}</small></span>` : ''}</div>
   <div class="level">${army}　${officerLevel(level)} <span class="specialty">· ${safe(title)}</span></div>${xp()}
   <div class="links">${btn('人物生平', 'bio', 'link')}${btn('查看成长', 'growth', 'link')}</div></div></div>`;
  }
  function render(keep = false) {
    let root = el('book-base'),
      old = $('#book-base .body'),
      y = keep && old ? old.scrollTop : 0;

    root.innerHTML = `<header>${btn('<i class="chev"></i>' + backLabel, 'back', 'back')}<strong class="title">武将详情</strong>${picker()}</header>
 <div class="body"><div class="paperhead">${hero()}</div><nav>${pages.map((n, i) => btn(n, 'tab:' + i, tab === i ? 'sel' : '', false, `aria-pressed="${i === tab}"`)).join('')}</nav>
 <div class="content tab${tab}">${[overview, skills, arms, bonds][tab]()}</div></div>`;
    const body = $('#book-base .body'),
      title = $('.title'),
      small = () => {
        let compact = body.scrollTop >= $('.paperhead').offsetHeight * 0.47;
        if (title.classList.contains('compact') !== compact) {
          title.classList.toggle('compact', compact);
          title.innerHTML = compact
            ? face() + `<span>${safe(g.name)}<small>${army} · ${officerLevel(level)}</small></span>`
            : '武将详情';
        }
      };
    body.onscroll = small;
    body.scrollTop = y || 0;
    small();
  }

  function talentGlyph(i) {
    const t = plan.traits[i];
    return glyph(t ? (glyphs[t.id] ?? roleGlyph[t.role] ?? 4) : (pathGlyph[g.path] ?? 2));
  }
  function training() {
    const { stamina, experience } = garrisonBenefits(city, g, game.orderFor(g.id));
    const gain = [
      experience && level < MAX_GENERAL_LEVEL && '经验 +' + experience,
      stamina && '体力恢复 +' + stamina
    ]
      .filter(Boolean)
      .join(' · ');
    return gain && !traveling ? tip(citySpecialty(city).title + ' · 月末仍在本城，' + gain) : '';
  }
  function overview() {
    const assigned = game.orderFor(g.id);
    const status = traveling
      ? '调动途中'
      : assigned
        ? (assigned.resolved ? '已执行' : '已接令') + ' · ' + reportTypeLabel(assigned.type)
        : city.acted
          ? '本月不可接令'
          : '本月未接令';
    const { plainMove, riverMove, mountGain } = officerMovement(game, city, g);
    const rangeText = riverMove
      ? '　水面起步 ' + riverMove + ' 格'
      : mountGain
        ? '（含坐骑 +' + mountGain + '）'
        : '';
    const talents = [...plan.traits, ...(plan.ability ? [{ name: plan.ability[0] }] : [])];
    const first = plan.traits[0];
    const play = first && !first.skill ? liveTraitText(first, caster) : plan.advice;
    const blocked = traveling ? '调动途中' : game.onExpedition(g.id) ? '已出征' : '';
    return `<div class="stats">${Object.entries(values)
      .map(([k, v], i) => `<div>${[ic(2), ic(0), ic(3, 'seals')][i]}<span>${k}<b>${v}</b></span></div>`)
      .join('')}</div>
 <div class="rates">${Object.entries(rat)
   .map(([k, v]) => `<span>${k} <b>${v}</b></span>`)
   .join('')}${btn('说明', 'stats', 'info', false, 'aria-label="属性说明"')}</div>
 ${civil ? '<p class="special">' + civil + '</p>' : ''}
 ${h('军情', '<small class="ready">' + safe(city.name) + '　·　' + safe(status) + '</small>')}
 <div class="bars">${[
   ['体力', g.stamina],
   ['忠诚', g.loyalty]
 ]
   .map(([n, x]) => `<div>${n}<span class="track"><i style="width:${x}%"></i></span><b>${x}</b></div>`)
   .join('')}</div>
 <div class="troop">${soldier(type)}<div>带兵　<b>${num(g.troops)}</b> / ${num(limits.troops)}<small>平原移动 ${plainMove} 格${rangeText}</small></div>${btn(blocked || '分配兵力', 'troop', 'plate', !!blocked)}</div>
 ${h('用兵与天赋', '<small>点选查看详情</small>')}<div class="advice">${safe(play)}</div>
 <div class="talents">${talents.map((t, i) => btn(talentGlyph(i) + `<b>${t.name}</b><small>${i === plan.traits.length ? (level >= 5 ? '被动 · 已习得' : '5 级解锁') : level >= TRAIT_LEVEL ? '天生 · 已精通' : '天生'}</small>`, 'trait:' + i, 'tal ' + (i === plan.traits.length && level < 5 ? 'locked' : ''))).join('')}</div>
 ${training()}`;
  }

  function painting() {
    const picture = paintings[signature];
    if (picture?.[0] === g.name) return `<i class="paint painting${picture[2]}" aria-hidden="true"></i>`;
    return `<i class="paint landscape" aria-hidden="true">${face()}</i>`;
  }
  function skills() {
    const list = skillsList.filter((s) => s.id !== signature),
      learned = list.filter((s) => s.l <= level),
      future = list.filter((s) => s.l > level);
    const cards = (arr) =>
      '<div class="skillgrid">' +
      arr
        .map((s) => {
          let t = SK[s.id],
            lv = s.l > level,
            m =
              t.target === 'ally'
                ? 15
                : /火|烈/.test(t.name)
                  ? 6
                  : /陷阱|石阵|流言|咒封|围攻/.test(t.name)
                    ? 10
                    : /箭|连珠|飞矢/.test(t.name)
                      ? 7
                      : /水|海|洪|雷/.test(t.name)
                        ? 12
                        : 0;
          return btn(
            (glyphs[s.id] != null ? glyph(glyphs[s.id]) : ic(m)) +
              `<span><b>${t.name}</b><small>${lv ? s.l + ' 级习得' : s.cost + ' 计谋点'}</small></span>`,
            'skill:' + s.id,
            'sk ' + (lv ? 'locked' : ''),
            false,
            `aria-label="${t.name} · ${s.l} 级习得${lv ? '' : ' · 消耗 ' + s.cost + ' 计谋点'}" data-level="${s.l}"`
          );
        })
        .join('') +
      '</div>';

    const art = SK[signature];
    return (
      (art
        ? h('专属战法') +
          btn(
            `<small>${level < ART_LEVEL ? '12 级习得' : level >= MAX_GENERAL_LEVEL && mastery(g, signature) ? '无双 · 战意 100' : '战意 100'}</small><b>${art.name}</b><span>${safe(artHint(signature, art))}</span>${painting()}`,
            'skill:' + signature,
            'signature'
          )
        : '') +
      h('已习得计谋', '<small>共 ' + learned.length + ' 项</small>') +
      (learned.length ? cards(learned) : tip('暂无已习得计谋')) +
      (future.length ? fold('后续 ' + future.length + ' 项 · ' + future[0].l + ' 级起', cards(future)) : '') +
      '<p class="muted">点选招式查看范围与条件。实战还受地形和状态影响。</p>'
    );
  }
  function slots(kit, click = true) {
    return (
      '<div class="pair">' +
      [0, 1]
        .map((i) => {
          let n = kit[i];
          let inner = n
            ? art(n) + `<div><b>${safe(n)}</b><small>${brief(n)}</small></div>`
            : '<span class="empty">空装备栏</span>';
          return click && n ? btn(inner, 'item:' + i, 'slot') : `<div class="slot">${inner}</div>`;
        })
        .join('') +
      '</div>'
    );
  }

  function brief(n) {
    const t = game.good(n);
    return t?.force
      ? '武力 +' + t.force
      : t?.speed
        ? '移动 +' + t.speed
        : t?.intelligence
          ? '智力 +' + t.intelligence
          : relicRank[n] || '装备';
  }
  function desc(n) {
    const details = equipmentEffects(game, n);
    return safe(details.join(' · ') || game.good(n)?.description || brief(n));
  }
  function options() {
    return (opts ??= loadoutOptions(game, city, g));
  }
  function arms() {
    const { plainMove, riverMove, stationary } = equipmentBattlePreview(game, city, g);
    const count = new Set(options().map((o) => o.item.id)).size;
    return (
      h('现役兵种', btn('兵符说明', 'seal', 'link')) +
      `<div class="army">${soldier(type)}<div><h2>${army}</h2>平原移动 ${plainMove} 格<small>${riverMove ? '水面起步 ' + riverMove + ' 格' : '平原原地普攻范围'}</small></div>${grid(stationary)}</div>` +
      (traveling
        ? tip('调动途中，仅可查看资料。')
        : `<div class="buttons">${btn(level < BRANCH_LEVEL ? '预览进阶 · 10 级可选' : active ? '查看进阶' : '兵种进阶', 'branch', 'plate')}${types.length ? btn('切换兵种', 'drill', 'plate') : ''}</div>`) +
      (active ? tip(branches[active].text) : '') +
      h('随身装备', `<small>${kit.length} / 2</small>`) +
      slots(kit) +
      (traveling
        ? ''
        : btn(ic(7, 'seals') + '推荐配装', 'gear', 'plate wide') +
          `<p class="muted">${count ? '可试装 ' + count + ' 件府库宝物，核对后再赏赐。' : safe(loadoutReason(game, city, g, opts)) + '，可查看搭配参考。'}</p>`)
    );
  }
  function bonds() {
    const team = new Set(game.generals(city.id).map((x) => x.name));
    const memories = memoryButtons(game.state.chronicle?.officers?.[g.id]?.memories);
    return (
      (bondsList
        .map(
          (b, j) =>
            h(b.title) +
            `<div class="fellows">${b.names.map((n) => `<div class="${n === g.name ? 'me' : ''}">${face(n)}<b>${n}</b><small>${n === g.name ? '本人' : !traveling && team.has(n) ? '同城' : ''}</small></div>`).join('')}</div><p>${b.rule}</p>` +
            btn('看条件', 'bond:' + j, 'plate bondmore')
        )
        .join('') || tip('这名武将暂无专属羁绊。')) + (memories ? h('同袍往事') + memories : '')
    );
  }
  function bond(i) {
    const b = bondsList[i];
    if (b.id === 'mentor')
      return tip('月底授业 · 无需上阵') + b.rule + line('人物', b.names.join('、')) + line('结算时间', '每月末');
    if (b.id === 'hebei')
      return tip(b.rule) + line('左右夹击', '颜良　敌军　文丑') + '也可以上下夹击。两人须与同一敌军相邻。';
    const r = {
      tigers: 2,
      phoenix: 3,
      peach: 1,
      guan: 1,
      guards: 1,
      jade: 3,
      hefei: 2,
      qiao: 2,
      xiahou: 2,
      south: 2
    }[b.id];
    const mask = Array.from({ length: r * 2 + 1 }, (_, y) =>
      Array.from({ length: r * 2 + 1 }, (_, x) => Math.abs(y - r) + Math.abs(x - r) <= r)
    );
    return (
      grid(mask, 'hit', 'medium') +
      `<p class="legend">青色格内有同袍 · 距离按上下左右计算</p>` +
      tip(b.rule) +
      (b.names.length > 2 ? '至少两人即可触发。' : '') +
      '协助者须在场，未混乱或陷入石阵。多人满足同一羁绊时只生效一次。'
    );
  }
  function stats() {
    return (
      tip(
        Object.entries(values)
          .map(([k, v]) => k + ' ' + v)
          .join('　')
      ) +
      Object.entries(attrs)
        .map(([k, d]) =>
          fold(
            k + '　' + (values[k] || rat[k]),
            typeof d === 'string'
              ? d
              : d
                  .map((x, i) =>
                    x ? Object.keys(values)[i] + ' ' + Object.values(values)[i] + ' × ' + x + '%' : ''
                  )
                  .filter(Boolean)
                  .join(' ＋ ') +
                  ' ≈ ' +
                  rat[k]
          )
        )
        .join('') +
      h('装备加成') +
      (kit.map((n) => line(safe(n), desc(n))).join('') || '当前未装备宝物') +
      (civil ? tip(civil) : '')
    );
  }

  function growth() {
    const awake = awakenings[signature],
      perk = mastery(g, signature);
    const nodes = [
      plan.ability && [5, plan.ability[0] + ' · 被动'],
      [BRANCH_LEVEL, '可选兵种进阶'],
      plan.traits.length && [TRAIT_LEVEL, '天生特性精通'],
      awake && [AWAKEN_LEVEL, awake.name + ' · 战法觉醒'],
      [MAX_GENERAL_LEVEL, perk ? '百战 · 无双' : '百战 · 开战战意 +12'],
      ...skillsList.filter((x) => x.l > 1).map((x) => [x.l, SK[x.id].name + (x.id === signature ? ' · 战法' : '')])
    ]
      .filter(Boolean)
      .sort((a, b) => a[0] - b[0]);
    const next = nodes.find((n) => n[0] > level);
    return (
      xp() +
      tip(
        next
          ? `距 ${level + 1} 级还差 ${limits.xp - (g.experience || 0)} 点经验<br>下次解锁　${next[0]} 级 · ${nodes
              .filter((n) => n[0] === next[0])
              .map((n) => n[1])
              .join('、')}`
          : '已满级　百战 · 开战战意 +12'
      ) +
      h('成长历程') +
      `<div class="timeline">${nodes.map(([l, n]) => `<div class="${level >= l ? 'lit' : ''}"><strong>${officerLevel(l)}</strong>${n}${l === 10 && level >= 10 && !active ? '（待选）' : ''}</div>`).join('')}</div>` +
      h('如何获得经验') +
      experienceTopics()
        .map((r) => fold(...r))
        .join('')
    );
  }

  function talent(i) {
    const t = plan.traits[i];
    if (!t) return tip(level >= 5 ? '被动 · 已习得' : '被动 · 5 级解锁') + plan.ability[1];
    const skill = SK[t.skill],
      cost = (unit) => tacticCost(unit, skill);
    const text = skill
      ? `出战可用「${t.label}」，计谋点消耗 ${skill.cost} → ${cost(caster)}。`
      : liveTraitText(t, caster);
    const upgrade = skill ? '消耗降至 ' + cost({ ...caster, level: TRAIT_LEVEL }) + ' 点。' : t.plus;
    return (
      tip(level >= TRAIT_LEVEL ? '天生特性 · 已精通' : '天生特性 · 已生效') +
      h('触发与效果') +
      safe(text) +
      (level < TRAIT_LEVEL ? h('15 级精通') + safe(upgrade) + ' 精通效果替代原有效果。' : '')
    );
  }
  function skill(s) {
    const x = skillsList.find((x) => x.id === s.id),
      art = s.id === signature;
    const t = { ...SK[s.id], id: s.id, level: x.l };
    const { effects, costText, conditions, awakening, perk } = skillDetails(t, caster);
    const rows = skillMask(t, caster);
    const ally = t.target === 'ally' && t.id !== 'hawkWatch';
    const area =
      t.id === 'eightGates'
        ? '可选阵心'
        : t.id === 'hawkWatch'
          ? '敌方施计格'
          : (t.area ? '波及' : '可选') + (ally ? '我军' : '敌军');
    const center = rows && Math.floor(rows.length / 2);
    const diagram =
      t.id === 'dragonPass'
        ? pathDemo(s)
        : !rows
          ? tip('无需选择目标')
          : grid(rows, ally ? 'hit' : 'enemy', 'medium') +
            `<p class="legend">金色为自身　${ally ? '青色' : '朱色'}为${area}${rows[center][center] === '1' ? '，含自身' : ''}</p>`;
    return (
      `<div class="row spread"><strong>${level >= x.l ? '已习得' : x.l + ' 级习得'}</strong><b>${art ? '战意 100' : x.cost + ' 计谋点'} · 消耗本次行动</b></div>` +
      (art ? '<div class="panorama">' + painting() + '</div>' : '') +
      h('施展示意', `<small>${art ? '专属战法' : '计谋'}</small>`) +
      diagram +
      h('效果') +
      safe(effects) +
      (s.id === 'eightGates'
        ? fold(
            '阵心周围两格',
            grid(['00100', '01110', '11111', '01110', '00100'], 'enemy', 'medium').replace('>将<', '>阵<') +
              '朱色为阵法影响区域。'
          )
        : '') +
      h('施展条件') +
      '<ul>' +
      conditions.map((x) => '<li>' + safe(x) + '</li>').join('') +
      '</ul>' +
      fold('消耗与回充', safe(costText)) +
      (art && active ? tip('兵种联动 · ' + schoolText(active)) : '') +
      (awakening
        ? fold(
            (level >= AWAKEN_LEVEL ? '已觉醒' : '20 级自动觉醒') + ' · ' + awakening.name,
            awakening.description,
            level >= AWAKEN_LEVEL
          )
        : '') +
      (perk ? fold('25 级无双', perk.text, level >= MAX_GENERAL_LEVEL) : '') +
      `<div class="skillturn">${btn('上一招', 'turn:-1', 'plate')}${btn('下一招', 'turn:1', 'plate')}</div>`
    );
  }
  function branch(s) {
    const list = branchIds.map((i) => {
      const { move, mask } = branchPreview(game, city, g, i);
      return { i, ...branches[i], move, mask };
    });
    const b = list[s.choice],
      error = branchError(game, g, b.i);
    const note = branchError(game, g, list.find((v) => v.i !== active).i);
    return {
      body:
        tip(
          level < BRANCH_LEVEL
            ? '当前仅可预览 · 10 级开放进阶'
            : note
              ? note
              : '进阶免费，不占武将令。每月仅可选一次。'
        ) +
        h(type + '进阶', `<small>${type === '水军' ? '水面' : '平原'}原地普攻 · 含装备</small>`) +
        `<div class="pair branch">${list.map((v, i) => btn(`<div class="branchName">${soldier(type)}<b>${v.name}</b></div><small>${v.i === active ? '现役 · ' : ''}${v.title}</small>${grid(v.mask)}<strong>移动 ${v.move}</strong><p>${v.text}</p><em>${i === s.choice ? '◉ 已选预览' : '○ 预览'}</em>`, 'choose:' + i, s.choice === i ? 'chosen' : '', false, 'aria-pressed="' + (s.choice === i) + '"')).join('')}</div>` +
        maskLegend +
        (signature
          ? h(SK[signature].name + ' × ' + b.name) +
            tip(schoolText(b.i)) +
            (level < ART_LEVEL ? '12 级习得战法后生效。' : '')
          : '') +
        '转兵后保留本路线，转回自动生效。',
      bottom: note ? '' : footer('选定' + b.name, 'promote', error || '选定后本月不可更改', !!error)
    };
  }

  function drill(s) {
    const t = types[s.choice];
    const { before, after, returned, lost, gained, future, canReturn } = drillPreview(game, city, g, t);
    const diff = (arr, late = false) => arr.map((x) => (late ? x.level + ' 级 ' : '') + x.name).join('、') || '无';
    const error = switchError(game, g, t);
    const buttons =
      types.length > 1
        ? '<div class="pair">' +
          types
            .map((v, i) =>
              btn(
                v + (v === g.drill?.original ? ' · 原兵种' : ''),
                'choose:' + i,
                'plate ' + (v === t ? 'chosen' : ''),
                false,
                'aria-pressed="' + (v === t) + '"'
              )
            )
            .join('') +
          '</div>'
        : '';
    return {
      body:
        buttons +
        tip(roles[t]) +
        h('切换前后', '<small>平原原地普攻</small>') +
        `<div class="pair duel">${[before, after].map((v, i) => `<div><small>${i ? '切换后' : '当前'}</small><h2>${v.title}</h2>${grid(v.mask)}移动 ${v.move} 格</div>`).join('')}</div>` +
        maskLegend +
        (canReturn ? '' : '<p class="warn">当前' + type + '由旧版训练获得，切换后无法再转回。</p>') +
        (returned.length
          ? '<p class="warn">' + safe(returned.join('、')) + ' 将退回' + safe(city.name) + '府库。</p>'
          : '') +
        (before.force !== after.force ? line('武力', before.force + ' → ' + after.force) : '') +
        (before.intelligence !== after.intelligence
          ? line('智力', before.intelligence + ' → ' + after.intelligence)
          : '') +
        line('不再可用', diff(lost)) +
        line('新习得', diff(gained)) +
        line('后续解锁', diff(future, true)) +
        '<p>保留等级、兵力、专属战法与各自的进阶路线。</p>',
      bottom: footer('切换为' + after.title, 'change', error || '免费切换 · 不耗兵符和武将令', !!error)
    };
  }

  function slotOf(d) {
    return d.replace ? g.equipment.indexOf(d.replace) : kit.length;
  }
  function gear() {
    if (traveling) return { body: tip('调动途中，仅可查看随身装备。') + slots(kit) };
    const pool = options(),
      ref =
        h('搭配参考', '<small>仅供选装</small>') +
        (wishlist ??= loadoutWishlist(game, g))
          .map(
            (v) => `<div class="wish">${art(v.name)}<div><b>${safe(v.name)}</b><br>${safe(v.reason)}</div></div>`
          )
          .join('');
    if (!pool.length)
      return { body: h('随身装备') + slots(kit) + tip(safe(loadoutReason(game, city, g, pool))) + ref };
    const last = drafts.get(g.id);
    const d = pool.find((o) => o.item === last?.item && o.replace === last.replace) || pool[0];
    drafts.set(g.id, d);
    const slot = slotOf(d),
      old = d.replace?.name,
      name = d.item.name;
    const changes = [...d.changes, ...equipmentRatingChanges(game, g, d.after)];
    if (g.loyalty !== d.after.loyalty) changes.push('忠诚 ' + g.loyalty + ' → ' + d.after.loyalty);
    const ranges = [g, d.after].map((person) => equipmentBattlePreview(game, city, person));
    const diagrams = ['stationary', 'moved']
      .map((key, i) =>
        JSON.stringify(ranges[0][key]) === JSON.stringify(ranges[1][key])
          ? ''
          : h('平原' + (i ? '移动后' : '原地') + '普攻范围') +
            `<div class="pair duel"><div>换装前${grid(ranges[0][key])}</div><div>换装后${grid(ranges[1][key])}</div></div>`
      )
      .join('');
    const risk = treasuryFor(game, city).draft(g, d.item, d.replace?.id).lostSeal;
    const digest =
      (risk ? '<p class="warn">换装后暂不能使用库中的' + safe(risk.name) + '。</p>' : '') +
      h('实战变化') +
      (changes
        .map((x) => {
          const [k, b, , v, u] = x.split(' ');
          return line(
            k,
            `${b} → <span class="${+v < +b ? 'loss' : 'gain'}">${v}${u ? ' ' + u : ''} ${+v < +b ? '↓' : '↑'}</span>`
          );
        })
        .join('') || '基础数值不变。') +
      (old ? `<p class="warn">失去${safe(old)}的效果　${desc(old)}</p>` : '') +
      diagrams;
    const info = `<div class="wish">${art(name)}<div><b>${safe(name)}</b>　${relicRank[name] || '宝物'}<br>${desc(name)}${source(d.item)}</div></div>`;
    const items = [...new Set(pool.map((o) => o.item))];
    return {
      body:
        h('府库试装', '<small>仅预览 · 尚未赏赐</small>') +
        `<div class="pair">${items.map((item) => btn(art(item.name) + `<div><b>${safe(item.name)}</b><small>${item === pool[0].item && pool[0].score > 0 ? '推荐' : brief(item.name)}</small></div>`, 'try:' + pool.findIndex((o) => o.item === item), 'slot ' + (d.item === item ? 'chosen' : ''), false, 'aria-pressed="' + (d.item === item) + '"')).join('')}</div>` +
        h(old ? '选一件换下' : '放入空位') +
        `<div class="pair">${[0, 1]
          .map((i) => {
            let n = kit[i];
            return btn(
              (n ? art(n) : '') +
                `<div><b>${safe(n) || '空装备栏'}</b><small>${slot === i ? (old ? '✓ 将退库' : '✓ 放入此处') : n ? '保留' : '空位'}</small></div>`,
              'replace:' + i,
              'slot ' + (slot === i ? 'chosen' : ''),
              !pool.some((o) => o.item === d.item && slotOf(o) === i),
              'aria-pressed="' + (slot === i) + '"'
            );
          })
          .join('')}</div>` +
        tip((d === pool[0] && d.score > 0 ? '推荐　' : d.score <= 0 ? '收益偏低　' : '') + safe(d.reason)) +
        info +
        digest +
        ref,
      bottom: footer(
        '核对赏赐',
        'confirm',
        old ? '换下' + safe(old) + '　装上' + safe(name) : '装上' + safe(name),
        false,
        '退出试装'
      )
    };
  }
  function source(item) {
    return [item.origin, item.recovered]
      .filter(Boolean)
      .map((s) => '<br>得自' + safe(s))
      .join('');
  }
  function troop(s) {
    let max = Math.min(limits.troops, city.troops + g.troops);
    return {
      body:
        line('当前带兵 / 武将上限', num(g.troops) + ' / ' + num(limits.troops)) +
        line(safe(city.name) + '后备兵', num(city.troops)) +
        `<div class="amount">目标带兵<div class="row">${btn('−', 'delta:-1', 'plate')}<input id="qty" type="number" min="0" step="1" max="${max}" value="${s.qty}" inputmode="numeric" aria-label="目标带兵">${btn('＋', 'delta:1', 'plate')}</div></div><input id="range" type="range" aria-label="拖动分配兵力" min="0" max="${max}" value="${s.qty}"><div class="buttons">${btn('全部归还', 'amount:0', 'plate')}${btn('补至上限 ' + num(max), 'amount:' + max, 'plate')}</div>`,
      bottom: footer('确认分配', 'assign', '<div id="sum" aria-live="polite"></div>')
    };
  }
  function quantity(x, editing = false) {
    let s = stack.at(-1),
      max = Math.min(limits.troops, city.troops + g.troops);
    s.qty = Math.min(max, Math.max(0, Math.floor(+x || 0)));
    let rem = city.troops + g.troops - s.qty;
    let bad = editing && (x === '' || +x !== s.qty);
    if (!editing) el('qty').value = s.qty;
    el('range').value = s.qty;
    el('sum').innerHTML = bad
      ? '请输入 0 至 ' + max + ' 的整数'
      : `带兵 ${num(g.troops)} → ${num(s.qty)}　后备兵剩余 <b class="${rem === 0 ? 'loss' : ''}">${num(rem)}</b><br>${!rem && s.qty !== g.troops ? '<span class="loss">本城后备兵将用尽</span> · ' : ''}不消耗本月行动`;
    $('[data-go=assign]').disabled = bad || s.qty === g.troops;
  }

  function page(s) {
    const i = Number(s.id),
      item = g.equipment[i];
    const title = {
      bio: '人物生平',
      growth: '成长与经验',
      stats: '属性说明',
      trait: plan.traits[i]?.name || plan.ability?.[0],
      troop: '分配兵力',
      bond: bondsList[i]?.title,
      skill: SK[s.id]?.name,
      branch: '兵种进阶',
      drill: '切换兵种',
      gear: '推荐配装',
      item: item?.name,
      seal: '兵符说明'
    }[s.kind];
    const obj = {
      bio: () =>
        `<div class="scene bio">${face(g.name, 'actor')}<h2>${safe(g.name)}</h2></div>` +
        safe(generalIntroduction(game, g)) +
        h('用兵建议') +
        safe(plan.advice) +
        tip(
          '现役 · ' + army + '　' + safe(plan.role) + (signature && level < ART_LEVEL ? '　战法 12 级习得' : '')
        ),
      growth,
      stats,
      trait: () => '<div class="traitart">' + talentGlyph(i) + '</div>' + talent(i),
      bond: () => bond(i),
      skill: () => skill(s),
      branch: () => branch(s),
      drill: () => drill(s),
      gear: () => gear(),
      troop: () => troop(s),
      item: () =>
        `<div class="itemhero">${art(title)}<h2>${safe(title)}</h2><span>${relicRank[title] || '宝物'} · ${brief(title)}</span></div>` +
        tip(desc(title)) +
        source(item),
      seal: () =>
        tip('兵符可永久解锁新兵种，每名武将每月可使用一枚。') +
        line('水战兵符', '水军') +
        line('铁骑兵符', '极兵 · 武力至少 90') +
        line('太玄兵符', '玄兵 · 智力至少 90') +
        '在人事的道具管理中赏赐。未接令时可免费切回原兵种或已解锁兵种。' +
        line('可切换', types.join('、') || '暂无')
    }[s.kind]();
    const full = ['gear', 'skill', 'branch', 'drill'].includes(s.kind);
    return `<section role="dialog" aria-modal="true" aria-label="${safe(title)}" class="book-panel ${full ? 'full' : ''} sheet-${s.kind}"><header>${full ? btn('<i class="chev"></i>返回', 'back', 'back') : ''}<h2>${safe(title)}</h2>${!full ? btn('×', 'back', 'close', false, 'aria-label="关闭"') : s.kind === 'gear' ? picker() : ''}</header><div class="sub">${face()}<span>${safe(g.name)}　${army} · ${officerLevel(level)}</span><small>${safe(city.name)}</small></div><div class="body">${obj.body || obj}</div>${obj.bottom || ''}</section>`;
  }
  function draw(preserve = false) {
    const s = stack.at(-1),
      layers = el('book-layers'),
      old = $('.book-panel .body');
    const y = preserve && old ? old.scrollTop : s?.y || 0;
    const focus = preserve ? document.activeElement?.dataset.go : null;
    el('book-base').inert = !!s;
    layers.innerHTML = s ? page(s) : '';
    if (s) {
      const control = focus && layers.querySelector('[data-go="' + CSS.escape(focus) + '"]');
      (control || $('.book-panel header button')).focus({ preventScroll: true });
      $('.book-panel .body').scrollTop = y;
      if (s.kind === 'troop') quantity(s.qty);
    }
  }
  function open(kind, id) {
    const top = stack.at(-1);
    if (top) top.y = $('.book-panel .body').scrollTop;
    el('book-toast').className = '';
    stack.push({
      kind,
      id,
      qty: g.troops,
      choice: kind === 'branch' ? Math.max(0, branchIds.indexOf(active)) : 0,
      aim: 1,
      block: false,
      focus: document.activeElement
    });
    draw();
  }
  function back() {
    const s = stack.pop();
    if (!s || directPromotion) return exit();
    if (s.kind === 'gear') drafts.clear();
    draw();
    if (s.focus?.isConnected) s.focus.focus({ preventScroll: true });
    else if (!stack.length) $('#book-base nav .sel').focus({ preventScroll: true });
  }
  function commit(action, s) {
    const { place, person, traveler } = resolve(idx);
    if (city !== place || g !== person || traveler) throw Error('武将已离开本城，请重新选择');
    switch (action) {
      case 'assign':
        game.distribute(city.id, g.id, s.qty);
        return '带兵 ' + num(g.troops) + '　' + city.name + '余兵 ' + num(city.troops);
      case 'promote':
        return promoteArmy(game, city.id, g.id, branchIds[s.choice]);
      case 'change':
        return switchUnlockedArmy(game, city.id, g.id, types[s.choice]);
    }
  }
  // Preserve the selected officer, recommendation and scroll while the shared review is open.
  function reviewGear() {
    const draft = drafts.get(g.id);
    const current = loadoutOptions(game, city, g).find(o => o.item === draft?.item && o.replace === draft.replace);
    if (!current) throw Error('装备或指令已改变，请重选');
    const host = document.createElement('div');
    host.className = 'command-overlay strategy-command-overlay vault-overlay';
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-modal', 'true');
    root.parentElement.after(host);
    root.inert = true;
    const entry = {page:'review',kind:'give',personId:g.id,itemId:current.item.id,oldId:current.replace?.id,fromOfficer:true};
    function close(done,oldId) {
      host.remove();
      root.inert = false;
      if (done) {
        stack.length = 0;
        drafts.clear();
        select(idx);
        draw();
        render(true);
        $('#book-base nav .sel').focus({preventScroll:true});
      } else {
        const change=options().find(o=>o.item===current.item && o.replace?.id===oldId);
        if(change)drafts.set(g.id,change);
        draw(true);
        $('[data-go="confirm"]').focus({preventScroll:true});
      }
    }
    try {
      mountTreasury(host,game,city,entry,{save,exit:close,backLabel:'返回修改'});
    } catch (error) {
      close(false);
      throw error;
    }
  }
  function switchTo(i) {
    const direction = i < idx ? -1 : 1;
    const folded = $('#book-base .body').scrollTop >= $('.paperhead').offsetHeight - 10;
    select((i + roster.length) % roster.length);
    render();
    if (folded) $('#book-base .body').scrollTop = $('.paperhead').offsetHeight;
    if (stack.at(-1)?.kind === 'gear') {
      stack.at(-1).y = 0;
      draw();
    }
    const current = stack.length ? el('book-layers') : el('book-base');
    current.querySelector('header [data-go="switch:' + direction + '"]')?.focus({ preventScroll: true });
  }
  function dispatch(action) {
    const [k, id] = action.split(':'),
      n = Number(id),
      s = stack.at(-1);
    switch (k) {
      case 'tab': {
        const b = $('#book-base .body'),
          folded = b.scrollTop >= $('.paperhead').offsetHeight - 10;
        scrolls.set(idx + '/' + tab, b.scrollTop);
        if (tab === n) return;
        tab = n;
        render();
        $('#book-base nav .sel').focus({ preventScroll: true });
        $('#book-base .body').scrollTop =
          scrolls.get(idx + '/' + tab) ?? (folded ? $('.paperhead').offsetHeight : 0);
        break;
      }
      case 'switch':
        switchTo(idx + n);
        break;
      case 'back':
        back();
        break;
      case 'turn': {
        const ids = [signature, ...skillsList.filter((x) => x.id !== signature).map((x) => x.id)].filter(Boolean);
        s.id = ids[(ids.indexOf(s.id) + n + ids.length) % ids.length];
        s.aim = 1;
        s.block = false;
        draw();
        break;
      }
      case 'aim':
        s.aim = n;
        draw(true);
        break;
      case 'block':
        s.block = !s.block;
        draw(true);
        break;
      case 'choose':
        s.choice = n;
        draw(true);
        break;
      case 'try':
        drafts.set(g.id, options()[n]);
        draw(true);
        break;
      case 'replace':
        drafts.set(
          g.id,
          options().find((o) => o.item === drafts.get(g.id).item && slotOf(o) === n)
        );
        draw(true);
        break;
      case 'delta':
        quantity(s.qty + n);
        break;
      case 'amount':
        quantity(n);
        break;
      case 'confirm':
        return reviewGear();
      case 'promote':
      case 'change':
      case 'assign': {
        const msg = commit(k, s);
        save();
        if (directPromotion) return exit(msg);
        stack.length = 0;
        drafts.clear();
        select(idx);
        draw();
        render(true);
        $('#book-base nav .sel').focus({ preventScroll: true });
        toast(msg);
        break;
      }
      default:
        open(k, id);
    }
  }
  root.addEventListener('input', (e) => {
    if (['range', 'qty'].includes(e.target.id)) quantity(e.target.value, e.target.id === 'qty');
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-go]');
    if (!b && e.target !== el('book-layers')) return;
    e.stopPropagation();
    try {
      if (!b) back();
      else if (!b.disabled) dispatch(b.dataset.go);
    } catch (error) {
      toast(error.message);
      console.error(error);
    }
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      const scope = stack.length ? el('book-layers') : el('book-base');
      const controls = [...scope.querySelectorAll('button:enabled,input,summary')].filter((n) => n.offsetHeight);
      if (document.activeElement === controls.at(e.shiftKey ? 0 : -1)) {
        e.preventDefault();
        controls.at(e.shiftKey ? -1 : 0)?.focus();
      }
    }
    if (e.target.id === 'qty' && e.key === 'Enter') e.target.blur();
    if (e.target.matches('input')) return;
    if (!stack.length && roster.length > 1 && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      switchTo(idx + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  select(idx);
  render();
  if (directPromotion) open('branch');
  else $('header button').focus({ preventScroll: true });
}
