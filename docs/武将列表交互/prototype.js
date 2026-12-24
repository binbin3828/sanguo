function skillRows(g, full) {
  let others = s.ids.includes(g.n) ? us() : [...us(), g],
    p = protection(g, others);
  const draw = (name, txt, i, type, shut) => {
    let content = glyph(i) + '<span><b>' + name + '</b><small>' + type + '</small></span>';
    return shut
      ? '<details class="learn"><summary>' +
          content +
          ic('down') +
          '</summary><p>' +
          txt +
          '</p></details>'
      : '<div class="skill">' +
          glyph(i) +
          '<div><strong>' +
          name +
          '</strong>　<small>' +
          type +
          '</small><p>' +
          txt +
          '</p></div></div>';
  };
  let html = seq(g.skills, ([name, txt, id, r]) => {
    let i =
      { finish: 6, snipe: 8, aim: 8, brawl: 7, flank: 2 }[id] ??
      { 突击: 0, 坚守: 1, 护卫: 1, 军师: 5, 医者: 4, 策应: 3 }[r];
    return draw(name, txt, i, '天生', !full && p.startsWith(name));
  });
  if (g.extra)
    html +=
      '<div class="' +
      (g.lv < 5 ? 'locked' : '') +
      '">' +
      draw(
        g.extra[0],
        g.extra[1],
        { vanguard: 2, command: 1, civil: 4, strategy: 5, envoy: 3 }[g.p] ?? 1,
        g.lv < 5 ? '5 级解锁' : '已习得',
        !full && g.lv < 5,
      ) +
      '</div>';
  return html;
}

const $ = (s) => document.querySelector(s),
  base = $('#base'),
  shade = $('#shade'),
  note = $('#note');
const { sets, face, items, enemies, bonds } = DB;
const screens = {
  jiang: ['江夏出征襄阳', '江夏', 'march', '关羽领军 · 先看同袍羁绊', '关羽'],
  han: ['汉中出征天水', '汉中', 'march', '山地行军 · 找弓兵', '姜维 诸葛亮'],
  zang: ['徐州出征北海', '徐州', 'march', '臧霸、陶谦 · 同为步兵', ''],
  full: [
    '满编换人',
    '江夏',
    'march',
    '已选十将 · 预览换入换出',
    '关羽 赵云 张飞 刘备 诸葛亮 关平 周仓 廖化 刘封 孙乾',
  ],
  up: ['进阶军师', '江夏', 'march', '诸葛亮 Lv.12 · 兵种同名', '诸葛亮'],
  def: ['守城布阵', '江夏', 'defend', '改派核心 · 推荐布阵', '赵云'],
  city: ['本城驻将', '徐州', 'city', '徐州 · 待命与俘虏'],
  world: ['全军名册', '汉中', 'world', '按城查找 · 查看武将'],
  move: ['调动武将', '汉中', 'move', '调出兵力与留守'],
  troop: ['分配兵力', '江夏', 'troop', '手动调兵与自动补兵'],
  gift: ['赏赐道具', '江夏', 'gift', '火药弹 · 限弓兵'],
  take: ['没收装备', '江夏', 'take', '持有人及装备'],
  farm: ['开垦', '江夏', 'farm', '预计开发收益'],
  scout: ['侦察', '江夏', 'scout', '即时回报'],
  search: ['寻访', '江夏', 'search', '月底回报'],
  enemy: ['已知敌将', '江夏', 'enemy', '侦察记录与离间'],
  captive: ['劝降俘虏', '徐州', 'captive', '先后顺序与成功率'],
};
const n = (v) => (v ?? 0).toLocaleString('en-US'),
  esc = (x) =>
    String(x ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
const btn = (key, text, cl = 'key', off = false, label = '', state = null) =>
  `<button type="button" data-go="${key}" class="${cl}" ${off ? 'disabled' : ''} ${label ? 'aria-label="' + esc(label) + '"' : ''} ${state != null ? 'aria-pressed="' + state + '"' : ''}>${text}</button>`;
const icons = {
  close: 'M5 5l14 14M5 19 19 5',
  back: 'M15 5l-7 7 7 7',
  arrow: 'M2 12h20l-7-6m7 6-7 6',
  yes: 'M4 12l5 5L20 5',
  chain: 'M9 10l4-4a4.3 4.3 0 0 1 6 6l-4 4M15 14l-4 4a4.3 4.3 0 0 1-6-6l4-4M9 15l6-6',
  scroll: 'M4 4h14v16H6V6C6 4 2 4 2 6v13q0 1 2 1h2M10 8h5m-5 4h5m-5 4h4M18 4l3 2v13l-3 1',
  find: 'M16 16l6 6M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  flag: 'M5 22V2m1 2q4-3 8 0t7 0v10q-4 3-8 0t-7 0',
  步兵: 'M12 2l9 4-1 9q-2 5-8 8-6-3-8-8L3 6zM12 5v14M6 8l6-2 6 2',
  骑兵: 'M4 22h17l-3-2q-1-8 2-10L14 5l-2-3-2 4-4 2-3 6 3 2 6-4-2 5zM8 9h1m5-4 6-1',
  弓兵: 'M3 21 21 3m-5 1 5-1-1 5M3 4q16 1 17 17L3 4z',
  玄兵: 'M5 22 17 5m-3 5-4-1L8 15l3 1 6-1 5-11-4-2-6 3-2 4M4 17l3 3',
  水军: 'M2 16h20l-4 4H6zM11 16V2l8 11h-8M8 6 4 13h4z',
  军师: 'M12 2v19M5 6l7 11L19 6M2 10l10 9 10-9',
  all: 'M3 6h18M3 12h18M3 18h18',
  down: 'M5 9l7 7 7-7',
  up: 'M5 15l7-7 7 7',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  swap: 'M2 7h19l-5-4m6 14H3l5 4',
  undo: 'M4 4v7h7M4 11C8 1 22 4 21 14q-1 7-10 6',
};
const ic = (id, size = 17) =>
  `<svg aria-hidden="true" class="${id === 'chain' ? 'linksvg' : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${id === 'yes' ? 3.3 : id === 'chain' ? 2.4 : 1.9}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[id] || icons.flag}"/></svg>`;
const spr = (sp, cl = '', kids = '') => {
  let [key, cols, i] = sp;
  return `<i aria-hidden="true" class="sprite spr-${key} ${cl}" style="background-size:${cols * 100}% ${cols * 100}%;background-position:${((i % cols) * 100) / (cols - 1)}% ${(Math.floor(i / cols) * 100) / (cols - 1)}%">${kids}</i>`;
};
function person(value) {
  return typeof value === 'string' ? get(value) || enemies.find((g) => g.n === value) : value;
}
function badge(value) {
  const g = person(value);
  return g?.g
    ? '<i class="quality" data-grade="' + g.g + '" aria-label="品级 ' + g.g + '">' + g.g + '</i>'
    : '';
}
function level(value) {
  const g = person(value);
  return g?.lv != null ? '<span class="lv officer-level"><i>Lv.</i>' + g.lv + '</span>' : '';
}
function label(g) {
  return g.n + ' ' + (g.g ? '品级 ' + g.g + ' ' : '') + (g.lv != null ? g.lv + '级' : '');
}
function tagName(g) {
  return '<b class="nm">' + g.n + '</b>' + level(g);
}
function smallID(g) {
  return '<span class="short-id">' + badge(g) + '<b>' + g.n + '</b>' + level(g) + '</span>';
}
function portrait(value, flag = false) {
  const g = person(value);
  const info = '<span class="portrait-band">' + badge(g) + '</span>';
  const flagIcon = flag ? '<i class="flag">' + (defense ? '核' : '帅') + '</i>' : '';
  return spr(face[g.n], 'face', info + flagIcon).replace(
    'aria-hidden="true"',
    'role="img" aria-label="' + g.n + ' ' + g.g + '"',
  );
}

const glyph = (i) => spr(['talents', 3, i], 'talent'),
  treasure = (k) => spr(items[k].ico, 'object');
const mark = (on, one = false, x = '') =>
  `<i class="${one ? 'radio' : 'check'} ${on ? 'on' : ''}">${x || (on && !one && ic('yes', 18)) || ''}</i>`;
const h = (title, sm = '') => `<h3>${title}${sm ? '<small>' + sm + '</small>' : ''}</h3>`;
const fog = (s, green = false) => '<div class="fog ' + (green ? 'jade' : '') + '">' + s + '</div>';
const acts = (a, b = '') => '<div class="actions ' + (!b ? 'only' : '') + '">' + a + b + '</div>';
const empty = (t, b = '') => '<div class="empty">' + t + b + '</div>';
const seq = (ar, fn) => ar.map(fn).join('');
const stats = (g) =>
  '<span class="stats">' +
  seq(['统', '武', '智', '兵'], (k, i) => '<span>' + k + '<b>' + n(g.v[i]) + '</b></span>') +
  '</span>';
const keyarm = (g) => g.title || g.a;
function arm(g) {
  return '<span class="arm">' + ic(g.a, 15) + (keyarm(g) === g.r ? '进阶' : keyarm(g)) + '</span>';
}
let key,
  where,
  mode,
  s,
  team,
  defense,
  battle,
  db,
  stack = [],
  offset = 0,
  timer,
  temp = {},
  lastFocus = '',
  historyKey = 0;
const get = (name) => team.find((g) => g.n === name),
  us = () => s.ids.map(get).filter(Boolean);
const rival = () => enemies.find((p) => p.n === s.enemy);
const total = (arr, f) => arr.reduce((sum, g) => sum + f(g), 0);
const troops = (ar = us()) => total(ar, (g) => g.v[3]);
const calc = (ar = us()) => Math.min(db.food, Math.floor(Math.sqrt(troops(ar)) / 2) * 30 + 1),
  rice = () => s.food ?? calc();
const layer = () => stack.at(-1),
  road = () => db.routes[s.dest];
function init(id) {
  key = Object.hasOwn(screens, id) ? id : 'jiang';
  const [title, src, kind, hint, sel] = screens[key];
  where = src;
  mode = kind;
  db = sets[src];
  defense = kind === 'defend';
  battle = defense || kind === 'march';
  team = structuredClone(db.gang);
  if (key === 'up') {
    let g = team.find((g) => g.n === '诸葛亮');
    Object.assign(g, { lv: 12, title: '军师' });
    team = [g, ...team.filter((x) => x !== g)];
  }
  if (defense) team.sort((a, b) => b.v[3] - a.v[3] || b.v[1] + b.v[2] - a.v[1] - a.v[2]);
  if (key === 'jiang') get('糜竺').busy = '本月已接令';
  if (key === 'world') team = structuredClone(DB.world);
  s = {
    ids: sel ? sel.split(' ') : [],
    role: '',
    type: '',
    q: '',
    dest: db.target,
    open: false,
    sub: '驻将',
    clear: null,
    food: null,
    gold: 0,
    delegate: false,
    formation: true,
    tactic: '稳进',
    reserve: 1500,
    auto: false,
    enemy: '王威',
    sort: '招揽率',
    old: false,
    task: '离间',
    capt: '王威',
    stage: '',
    gift: '火药弹',
    title,
  };
  temp = {};
  stack = [];
  offset = 0;
  lastFocus = '';
  hideNote();
  render(true);
}
const has = (g, id) => g.skills.some((t) => t[2] === id);
function rel(ar = us()) {
  return bonds.filter(
    (b) =>
      b.id !== 'mentor' &&
      (defense || b.id !== 'hefei') &&
      ar.filter((g) => b.names.includes(g.n)).length > 1,
  );
}
const paired = (g, ar = us()) =>
  rel(ar.includes(g) ? ar : [...ar, g]).filter((b) => b.names.includes(g.n));
const ready = () => team.filter((g) => !g.busy);
const chk = (g, f = s) =>
  (!f.role || g.r === f.role) &&
  (!f.type || g.a === f.type || g.title === f.type) &&
  (!f.q || g.n.includes(f.q));
const filtered = () => s.role || s.type || s.q;
function groups() {
  const avail = ready().filter((g) => !s.ids.includes(g.n)),
    r = road();
  let list = {
    找同袍: avail.filter((g) => paired(g).length),
    能护主: avail.filter((g) => has(g, 'escort')),
    找弓兵: avail.filter((g) => g.a === '弓兵'),
    找掩护: avail.filter(
      (g) =>
        g.skills.some((k) => k[3] === '护卫') && (!has(g, 'formation') || us().some((t) => t.a !== g.a)),
    ),
    找救援: avail.filter((g) => g.skills.some((k) => k[3] === '医者')),
    擅山林: avail.filter((g) => has(g, 'ambush') || has(g, 'ridge')),
    找水军: avail.filter((g) => g.a === '水军'),
    守要地: avail.filter((g) => has(g, 'post') || g.r === '坚守'),
  };
  return Object.fromEntries(
    Object.entries(list).filter(([k, v]) => v.length && (k !== '擅山林' || r.tile[0] + r.tile[1] > 5)),
  );
}
function hint() {
  const b = rel(),
    m = groups(),
    r = road();
  if (!s.ids.length) return null;
  if (b.length) return ['bonds', '同袍', '羁绊 ' + b.length, 'chain'];
  if (m.找同袍) return ['options:找同袍', m.找同袍.length + ' 人可配', '找同袍', 'chain'];
  if (defense && m.守要地) return ['options:守要地', '核心要地', '守要地', 'flag'];
  if (r.tile[0] > 8 && m.找弓兵 && !us().some((g) => g.a === '弓兵'))
    return ['options:找弓兵', '山地多', '找弓兵', ''];
  if (r.tile[2] > 15 && m.找水军 && !us().some((g) => g.a === '水军'))
    return ['options:找水军', '水路多', '找水军', ''];
  if (m.找掩护) return ['options:找掩护', '相邻互保', '找掩护', ''];
  if (m.找救援) return ['options:找救援', '后援', '找救援', ''];
  return null;
}
function row(g) {
  const on = s.ids.includes(g.n),
    leader = s.ids[0] === g.n,
    busy = !!g.busy,
    name = g.n,
    link = !busy && !on && paired(g).length,
    full = s.ids.length >= 10 && !on;
  let left = btn('peek:' + name, portrait(name, leader), 'look', false, '查看' + label(g) + '天赋');
  let content =
    `<span><span class="row1">${tagName(g)}${arm(g)}<span class="role">${link ? ic('chain') : ''}${g.r}</span></span>${busy ? '<span class="reason">' + g.busy + '</span>' : stats(g)}</span>` +
    (busy ? '' : full ? '<i class="replace">换入</i>' : mark(on));
  return (
    '<div class="warrior ' +
    (on ? 'chosen ' : busy ? 'blocked ' : '') +
    '">' +
    left +
    btn(
      'pick:' + name,
      content,
      'bodybtn',
      busy,
      (leader ? (defense ? '核心' : '主帅') : on ? '移出' : full ? '换入' : '选入') +
        name +
        ' ' +
        g.g +
        ' ' +
        g.lv +
        '级 ' +
        g.r +
        (link ? ' 可结伴' : ''),
      on,
    ) +
    '</div>'
  );
}
function listBar(num, title, allow = true) {
  return (
    '<div class="bar"><strong>' +
    title +
    ' ' +
    num +
    '</strong>' +
    btn('filter', ic('find', 16) + (filtered() ? '筛选中' : '找将'), 'ink') +
    (allow && s.clear
      ? btn('restore', '撤销清空')
      : allow && s.ids.length > 1
        ? btn('clear', filtered() ? '清空全队' : '清空已选', 'key warn')
        : btn(
            'sort',
            [defense && !s.manualOrder ? '按兵力' : '综合排序', '按统率', '按武力', '按智力', '按兵力'][
              s.sortBy || 0
            ],
            'key order',
          )) +
    '</div>'
  );
}
function battleList() {
  let a = ready().filter((g) => chk(g)),
    b = team.filter((g) => g.busy && chk(g));
  if (s.sortBy) a.sort((a, b) => b.v[s.sortBy - 1] - a.v[s.sortBy - 1]);
  else if (s.manualOrder)
    a.sort((a, b) => db.gang.findIndex((g) => g.n === a.n) - db.gang.findIndex((g) => g.n === b.n));
  return (
    (defense
      ? defenseTools()
      : road().water
        ? fog(
            '水军 ' + us().filter((g) => g.a === '水军').length + ' 将　陆军涉水攻防降低，浅滩也算水面。',
            true,
          )
        : '') +
    listBar(
      filtered() ? a.length + '/' + ready().length : a.length + ' 将',
      filtered() ? '符合' : defense ? '可守城' : '可出征',
    ) +
    '<div class="list">' +
    (a.length ? seq(a, row) : empty('没有符合条件的武将', btn('unfilter', '清除筛选', 'ink'))) +
    (b.length
      ? btn('blocked', '不可出征 ' + b.length + ' 将' + ic(s.open ? 'up' : 'down'), 'group') +
        (s.open ? seq(b, row) : '')
      : '') +
    '</div>'
  );
}
function defenseTools() {
  return (
    '<div class="wrap settings">' +
    choice(['亲自指挥', '委派作战'], s.delegate ? '委派作战' : '亲自指挥', 'command') +
    (s.delegate ? choice(['稳进', '强袭', '守势'], s.tactic, 'tactic') : '') +
    '<div class="between">' +
    btn('formation', mark(s.formation) + '推荐布阵', 'key', false, '推荐布阵', s.formation) +
    btn('fill', s.ids.length >= 10 ? '已满 10 将' : '补至 10 将', 'key', s.ids.length >= 10) +
    '</div></div>'
  );
}
function battleDock() {
  let k = s.ids.length,
    hintBtn = hint();
  let a = k
    ? btn(
        'squad',
        '<strong>阵容 ' +
          k +
          '/10 ' +
          ic('up', 14) +
          '</strong><small>' +
          (defense ? '守核心 ' : '主帅 ') +
          s.ids[0] +
          '</small>',
        'leader',
      )
    : '<strong>已选 0/10</strong>';
  let mid = hintBtn
    ? btn(
        hintBtn[0],
        '<small>' +
          (hintBtn[3] ? ic(hintBtn[3], 15) : '') +
          hintBtn[1] +
          '</small><b>' +
          hintBtn[2] +
          '</b>',
        'prompt',
      )
    : '';
  let out = k
    ? '<div class="nums"><span>带兵 <b>' +
      n(troops()) +
      '</b></span><span>军粮 <b>' +
      n(defense ? db.food : rice()) +
      '</b></span></div>'
    : '<small>首位' + (defense ? '守核心' : '任主帅') + '</small>';
  return (
    '<div class="dockline">' +
    a +
    mid +
    out +
    '</div>' +
    (defense && k
      ? '<small>每回合耗粮 ' +
        cost() +
        '　预计 ' +
        Math.min(30, Math.floor(db.food / cost())) +
        ' 回合</small>'
      : '') +
    acts(
      btn(defense ? 'scenes' : 'destination', defense ? '切换场景' : '返回选城', 'ink'),
      btn(defense ? 'confirmDef' : 'review', defense ? '确认守城' : '核对军令', 'primary', !k),
    )
  );
}
const cost = () => Math.floor(Math.sqrt(troops()) / 2) || 1;

const choice = (opts, val, action) =>
  '<div class="choices">' +
  seq(opts, (t) => btn(action + ':' + t, t, 'tab' + (t === val ? ' active' : ''), false, t, t === val)) +
  '</div>';
const back = (label = '返回') => btn('back', label, 'ink');
const pairActions = (action, t, off = false, b = '返回') => acts(back(b), btn(action, t, 'primary', off));
const pane = (title, body, footer = '') => ({ title, body, footer });
const panelList = (ar, key, why, chosen = '', cls = '') =>
  seq(ar, (g) =>
    btn(
      key + ':' + g.n,
      portrait(g) +
        '<span class="who"><span class="row1">' +
        tagName(g) +
        arm(g) +
        '<span class="role">' +
        g.r +
        '</span></span><small>' +
        why(g) +
        '</small></span>' +
        (chosen ? mark(g.n === chosen, true) : ''),
      'option ' + cls,
    ),
  );
function scenes() {
  let groups = [
    ['出征与守城', 0, 6],
    ['名册与军备', 6, 12],
    ['内政与外交', 12, 17],
  ];
  return pane(
    '切换场景',
    seq(
      groups,
      ([t, a, b]) =>
        h(t) +
        '<div class="scenegrid">' +
        seq(Object.keys(screens).slice(a, b), (k) =>
          btn(
            'scene:' + k,
            '<b>' + screens[k][0] + '</b><small>' + screens[k][3] + '</small>',
            'scene ' + (k === key ? 'active' : ''),
          ),
        ) +
        '</div>',
    ) + fog('每个场景独立演示，不读写游戏存档。重新进入场景将还原初始状态。'),
    pairActions('scene:' + key, '重置本场景', false, '继续'),
  );
}
function bondLine(b, ar = us()) {
  return (
    '<div class="bond"><div class="between"><strong>' +
    ic('chain', 20) +
    ' ' +
    b.title +
    '</strong><small>' +
    ar
      .filter((g) => b.names.includes(g.n))
      .map((g) => g.n)
      .join('、') +
    '</small></div><p>' +
    b.rule +
    '</p></div>'
  );
}
function protection(g, ar) {
  let others = ar.filter((t) => t !== g);
  if (!others.length) return '';
  if (has(g, 'escort')) {
    let eligible = others.filter((t) => t === ar[0] || t.n === db.owner);
    if (eligible.length)
      return (
        '护主 · 与' + eligible.map((t) => t.n).join('或') + '上下左右相邻时，为其减免 12% 普攻伤害。'
      );
  }
  if (has(g, 'formation')) {
    let ok = others.filter((t) => t.a !== g.a),
      no = others.filter((t) => t.a === g.a);
    return ok.length
      ? '结阵 · 相邻可为' +
          ok.map((t) => t.n).join('、') +
          '减免 7% 普攻伤害。' +
          (no.length ? no.map((t) => t.n).join('、') + '同兵种，无法受益。' : '')
      : '结阵 · 队友兵种相同，暂不能相互掩护。';
  }
  if (has(g, 'rescue')) return '援护 · 掩护相邻且兵力不超过入场一半的友军。';
  if (has(g, 'guide'))
    return (
      '指挥 · ' +
      (others.find((t) => t.a === '弓兵') || others[0]).n +
      '与其相邻且本次未移动，普攻增伤 7%。'
    );
  if (has(g, 'banner')) return '督战 · 相邻友军本次已移动，普攻增伤 7%。';
  return '';
}
function insight(g, ar = us()) {
  let team = ar.includes(g) ? ar : [...ar, g],
    relatives = paired(g, team),
    intro = protection(g, team);
  let terrain = has(g, 'snipe')
    ? '神射要求相距至少三格。需确认射程，可用诸葛连弩原地直射第三格。'
    : has(g, 'post')
      ? '适合扼守要地。「扼守」只保护自己。'
      : has(g, 'ambush') && road().tile[0]
        ? '沿途有 ' + road().tile[0] + ' 格山地，可借山林发动伏击。'
        : '';
  return (
    seq(relatives, (x) => bondLine(x, team)) +
    (intro ? fog(intro, true) : '') +
    (terrain ? fog(terrain, true) : '')
  );
}
function peek(g, full = false) {
  const on = s.ids.includes(g.n),
    isFirst = on && s.ids[0] === g.n,
    filled = s.ids.length >= 10 && !on;
  const skills = skillRows(g, full);
  let meta =
    '<div class="bio">' +
    portrait(g) +
    '<div><div class="row1"><b>' +
    g.n +
    '</b>' +
    level(g) +
    (isFirst ? '<strong>' + (defense ? '核心' : '主帅') + '</strong>' : '') +
    '</div><div class="type">兵种 ' +
    keyarm(g) +
    '　定位 <strong>' +
    g.r +
    '</strong></div>' +
    stats(g) +
    '</div></div>';
  let desc = full
    ? '<p class="intro">' +
      g.intro +
      '</p><div class="between details"><span>体力 <b>' +
      g.st +
      '</b></span><span>忠诚 <b>' +
      g.loy +
      '</b></span><span>带兵上限 <b>' +
      n(g.m) +
      '</b></span></div>'
    : '';
  let coop = battle ? insight(g) : '';
  let equip = g.eq.length
    ? '<div class="equiplist">' + seq(g.eq, (t) => '<span>' + treasure(t) + t + '</span>') + '</div>'
    : '';
  let foot;
  if (full) {
    let ar = visibleTeam(),
      i = ar.indexOf(g);
    foot = acts(
      btn('prev:' + ar[(i - 1 + ar.length) % ar.length]?.n, '上一将', 'ink', ar.length < 2),
      btn('prev:' + ar[(i + 1) % ar.length]?.n, '下一将', 'ink', ar.length < 2),
    );
  } else if (g.busy) foot = acts(back('本月已接令 · 返回'));
  else
    foot = acts(
      (g.n === '赵云' || g.n === '关羽') && canTest(on ? us() : [...us(), g])
        ? btn('distance', '试站位', 'ink')
        : back(),
      btn(
        'direct:' + g.n,
        on ? '移出阵容' : filled ? '选择换入' : defense ? '选入守军' : '选入阵容',
        'primary',
      ),
    );
  return pane(
    full ? '武将详情' : '武将速览',
    meta +
      desc +
      equip +
      (coop
        ? h(
            !s.ids.length || (!paired(g).length && !protection(g, on ? us() : [...us(), g]))
              ? '用兵提示'
              : on
                ? '本阵配合'
                : '入阵后可配合',
          ) + coop
        : '') +
      h('用兵与天赋') +
      skills +
      (full
        ? h('羁绊') +
          (seq(
            bonds.filter((b) => b.names.includes(g.n)),
            (b) =>
              '<p class="rel"><b>' + b.title + '</b>　' + b.names.join('、') + '<br>' + b.rule + '</p>',
          ) || '<small>暂无同袍羁绊</small>')
        : '') +
      (g.lv >= 12 ? fog('军师进阶 · 运筹　援兵、援军、奇门等计谋少耗 1 点计谋点。', true) : '') +
      (g.busy ? fog(g.busy) : ''),
    foot,
  );
}
function squad() {
  let u = us(),
    friends = rel(),
    matches = u.map((g) => [g, protection(g, u)]).filter(([g, t]) => t);
  let html =
    '<div class="between"><strong>已选 ' +
    u.length +
    '/10　带兵 ' +
    n(troops()) +
    '</strong>' +
    btn('choose', ic('flag') + (defense ? '改派核心' : '更换主帅'), 'ink', u.length === 1) +
    '</div>' +
    '<div class="squad">' +
    seq(u, (g, i) =>
      btn(
        'peek:' + g.n,
        portrait(g, !i) +
          '<b>' +
          g.n +
          '</b><span class="slot-info">' +
          level(g) +
          '<small>' +
          g.r +
          '</small></span>',
        'slot',
      ),
    ) +
    '</div>';
  let all = [
    ...friends.map((b) => bondLine(b)),
    ...matches.map(([g, t]) => '<div class="bond"><strong>' + g.n + '</strong><p>' + t + '</p></div>'),
  ];
  if (all.length)
    html +=
      h('本阵配合', '按实际站位判定') +
      all.slice(0, temp.more ? 100 : 1).join('') +
      trialBtn() +
      (all.length > 1
        ? btn(
            'more',
            (temp.more ? '收起' : '查看全部 ' + all.length + ' 项') + ic(temp.more ? 'up' : 'down'),
            'key center',
          )
        : '');
  let m = groups();
  if (Object.keys(m).length)
    html +=
      h('可用人选', '按当前能力') +
      '<div class="finders">' +
      seq(Object.keys(m), (k) =>
        btn('options:' + k, (k === '找同袍' ? ic('chain') : '') + k + ' ' + m[k].length, 'ink'),
      ) +
      '</div>';
  return pane('阵容', html, acts(btn('dismiss', '返回选将', 'primary')));
}
function options(k) {
  const list = groups()[k] || [],
    full = s.ids.length >= 10;
  let desc = (g) => {
    if (k === '找同袍')
      return paired(g)
        .map((x) => x.title + ' · ' + x.names.filter((a) => s.ids.includes(a)).join('、'))
        .join('，');
    if (k === '能护主' || k === '找掩护') return protection(g, [...us(), g]) || g.skills[0][1];
    let t = k === '守要地' ? g.skills.find((t) => t[2] === 'post') || g.skills[0] : g.skills[0];
    return t[0] + ' · ' + t[1] + (has(g, 'snipe') ? ' 需确认射程。' : '');
  };
  return pane(
    k,
    '<small>点头像查条件，点姓名' +
      (full ? '选择换入' : '选入阵容') +
      '</small>' +
      seq(
        list,
        (g) =>
          '<div class="candidate">' +
          btn('peek:' + g.n, portrait(g), 'look', false, '查看' + label(g)) +
          btn(
            'direct:' + g.n,
            '<span class="row1">' +
              tagName(g) +
              arm(g) +
              '<span class="role">' +
              g.r +
              '</span></span><small>' +
              desc(g) +
              '</small>',
            'candbody',
          ) +
          btn('direct:' + g.n, full ? '换入' : '选入', 'key') +
          '</div>',
      ),
    acts(back('返回')),
  );
}
function chief() {
  const ar = us(),
    isSwap = layer().id === 'swap',
    incoming = get(layer().arg);
  let title = isSwap ? '换入' + incoming.n : defense ? '改派核心' : '更换主帅';
  let msg = isSwap
    ? '满编 10 将，请选择离队武将。'
    : defense
      ? '首位守核心，改派后其他人保留队内顺序。'
      : '主帅失能则出征失败。原主帅将留在队中。';
  let rows = panelList(
    ar,
    'radio',
    (g) =>
      (ar[0] === g ? (defense ? '守核心　' : '现任　') : '') +
      '统 ' +
      g.v[0] +
      '　武 ' +
      g.v[1] +
      '　兵 ' +
      n(g.v[3]),
    temp.choose || 'none',
  );
  let picked = get(temp.choose),
    out = '';
  if (picked && isSwap) {
    const draft = ar.map((g) => (g === picked ? incoming : g)),
      after = rel(draft),
      before = rel(),
      lost = before.filter((x) => !after.includes(x)),
      gain = after.filter((x) => !before.includes(x));
    out =
      '<div class="swapmsg"><div class="between">' +
      smallID(picked) +
      ic('arrow') +
      smallID(incoming) +
      '</div><p>' +
      (draft[0] === incoming
        ? '<em>新' + (defense ? '核心' : '主帅') + ' ' + incoming.n + '</em><br>'
        : '') +
      '兵 ' +
      n(troops()) +
      ' → ' +
      n(troops(draft)) +
      '　粮 ' +
      (defense ? db.food : rice()) +
      ' → ' +
      (defense ? db.food : (s.food ?? calc(draft))) +
      '</p>' +
      (lost.length ? '<em>失去 ' + lost.map((t) => t.title).join('、') + '</em> ' : '') +
      (gain.length ? '<strong>新增 ' + gain.map((t) => t.title).join('、') + '</strong>' : '') +
      (!lost.length && !gain.length ? '<small>羁绊不变</small>' : '') +
      '</div>';
  } else if (picked) {
    let t = picked.skills.find((t) => t[3] === '坚守') || picked.skills[0];
    out = fog(picked.n + ' · ' + t[0] + '　' + t[1], true);
  }
  return pane(
    title,
    (isSwap ? smallID(incoming) + '<br>' : '') + '<small>' + msg + '</small>' + rows,
    out +
      pairActions(
        isSwap ? 'swapOK' : 'leaderOK',
        isSwap ? '确认替换' : defense ? '改派核心' : '任为主帅',
        !picked || (!isSwap && ar[0] === picked),
        '取消',
      ),
  );
}
function filter() {
  let groups = [
    ['天赋定位', 'role', ['全部', '突击', '坚守', '护卫', '策应', '军师', '医者']],
    ['兵种', 'type', ['全部', ...new Set(team.flatMap((g) => (g.title ? [g.a, g.title] : [g.a])))]],
  ];
  let result = ready().filter((g) => chk(g, temp)).length;
  return pane(
    '找将',
    '<input id="q" class="search" placeholder="输入武将姓名" aria-label="武将姓名" value="' +
      esc(temp.q) +
      '" autocomplete="off">' +
      seq(
        groups,
        ([t, k, a]) =>
          h(t) +
          (k === 'role' ? '<small>按天赋定位查找，阵容里还可查能护主的人。</small>' : '') +
          '<div class="finders">' +
          seq(a, (v) =>
            btn(
              'facet:' + k + ':' + v,
              v,
              'tab ' + ((temp[k] || '全部') === v ? 'active' : ''),
              false,
              v,
              (temp[k] || '全部') === v,
            ),
          ) +
          '</div>',
      ),
    acts(btn('wipe', '清除筛选', 'ink'), btn('apply', '查看 ' + result + ' 将', 'primary')),
  );
}
function amount(action, t, val, low, high) {
  return `<div class="amount"><div class="between"><strong>${t}</strong><input aria-label="${t}" type=number inputmode=numeric min="${low}" max="${high}" value="${val}" data-field="${action}">${btn('max:' + action, '最大', 'ink')}</div><div class="line">${btn('step:' + action + ':-1', ic('minus'), 'key', false, t + '减一')}<input aria-label="调节${t}" type=range data-field="${action}" min="${low}" max="${high}" value="${val}">${btn('step:' + action + ':1', ic('plus'), 'key', false, t + '加一')}</div></div>`;
}
function supplyLine() {
  let r = rice(),
    left = team.length - s.ids.length;
  return (
    '约 ' +
    Math.min(30, Math.floor(r / cost())) +
    ' 回合　留守 ' +
    left +
    ' 将　余粮 ' +
    n(db.food - r) +
    (r < cost() * 30 + 1 ? '<br><em>军粮不足 30 回合</em>' : '') +
    (!left ? '<br><em>无人守城</em>' : '')
  );
}
function review() {
  let g = us()[0];
  return pane(
    '核对军令',
    '<div class="between"><span class="brush">' +
      where +
      ' → ' +
      s.dest +
      '</span><small>月底开战</small></div>' +
      h('出征部队', s.ids.length + ' 将 · ' + n(troops()) + ' 兵') +
      '<div class="between"><div class="line chiefname">' +
      portrait(g) +
      '<b>主帅 ' +
      g.n +
      '</b>' +
      level(g) +
      '</div>' +
      btn('choose', '更换主帅', 'ink', s.ids.length < 2) +
      '</div><div class="compact-roster">' +
      (s.ids.length > 1 ? '<small>随军</small>' + seq(us().slice(1), smallID) : '<em>孤军出战</em>') +
      '</div>' +
      h('随军辎重', '每将消耗 20 体力') +
      amount('food', '军粮', rice(), 1, db.food) +
      '<p id="foodTip">' +
      supplyLine() +
      '</p>' +
      amount('gold', '金钱', s.gold, 0, db.gold) +
      '<small id="goldTip">城中余金 ' +
      n(db.gold - s.gold) +
      '</small>' +
      fog('敌情未明。主帅失能则出征失败。'),
    pairActions('send', '确认出征', false, '返回选将'),
  );
}
function intel() {
  let r = road();
  return pane(
    '出征军情',
    '<div class="between"><span class="brush">' +
      where +
      ' → ' +
      s.dest +
      '</span><small>敌情未明</small></div>' +
      h(r.name, '路线地形') +
      '<div class="terrain terrain-' +
      r.id +
      '"></div><div class="between tiles">' +
      seq(['山地', '森林', '水面', '桥', '浅滩'], (t, i) =>
        r.tile[i] ? '<small>' + t + ' ' + r.tile[i] + ' 格</small>' : '',
      ) +
      '</div><p>' +
      r.t +
      '</p>' +
      fog(
        (r.water
          ? '陆军涉水攻防降低，浅滩也算水面。'
          : r.tile[0] > 10
            ? '山地较多，注意抢占险地。'
            : '留意桥头与渡口。') + (s.ids.length && hint() ? '可从阵容查看候选。' : ''),
        true,
      ),
    acts(
      back('返回选将'),
      s.ids.length ? btn('squad', '查看阵容', 'primary') : btn('destination', '选择目标', 'primary'),
    ),
  );
}

const one = () => ['envoy', 'scout', 'search'].includes(mode);
function visibleTeam() {
  let a = ready().filter((g) => chk(g));
  if (mode === 'world')
    a.sort((a, b) =>
      a.src === b.src
        ? total(b.v.slice(0, 3), (x) => x) - total(a.v.slice(0, 3), (x) => x)
        : DB.world.findIndex((g) => g.src === a.src) - DB.world.findIndex((g) => g.src === b.src),
    );
  if (s.sortBy)
    a.sort((g, h) =>
      mode === 'world' && g.src !== h.src
        ? DB.world.findIndex((i) => i.src === g.src) - DB.world.findIndex((i) => i.src === h.src)
        : h.v[s.sortBy - 1] - g.v[s.sortBy - 1],
    );
  return a;
}
function book() {
  let a = visibleTeam(),
    head =
      mode === 'city'
        ? '<div class="wrap">' + choice(['驻将', '待命', '俘虏'], s.sub, 'tab') + '</div>'
        : '';
  if (mode === 'city' && s.sub === '俘虏')
    return head + empty('徐州暂无俘虏', btn('scene:captive', '体验劝降', 'ink'));
  let row = (g) =>
    btn(
      'book:' + g.n,
      portrait(g) +
        '<span class="who"><span class="row1">' +
        tagName(g) +
        arm(g) +
        '<span class="role">' +
        g.r +
        '</span></span>' +
        stats(g) +
        '<span class="between"><small>体 ' +
        g.st +
        '　忠 ' +
        g.loy +
        '</small><span>' +
        seq(g.eq, (t) => treasure(t)) +
        '</span><small>待命</small></span></span>',
      'bookrow',
    );
  return (
    head +
    listBar(a.length + ' 将', filtered() ? '符合' : mode === 'city' ? '驻城' : '全军', false) +
    '<div class="list">' +
    (a.length
      ? mode === 'city'
        ? seq(a, row)
        : seq([...new Set(a.map((g) => g.src))], (src) => {
            let ar = a.filter((g) => g.src === src);
            return h(src, ar.length + ' 将') + seq(ar, row);
          })
      : empty('没有符合条件的武将', btn('unfilter', '清除筛选', 'ink'))) +
    '</div>'
  );
}
const canGive = (g) => s.gift !== '火药弹' || !g.kit;
const diff = (g) => g.m - g.v[3];
function enemyList() {
  const ar = enemies
    .slice()
    .sort((a, b) =>
      s.sort === '招揽率'
        ? b.ch - a.ch
        : s.sort === '忠诚'
          ? a.l - b.l
          : ['SSS', 'SS', 'S', 'A', 'B'].indexOf(a.g) - ['SSS', 'SS', 'S', 'A', 'B'].indexOf(b.g),
    );
  return (
    '<div class="wrap">' +
    choice(['品级', '忠诚', '招揽率'], s.sort, 'orders') +
    fog((s.old ? '旧报 · 资料可能已变' : '本月侦察') + '　招揽率按本城最佳使者估算。') +
    seq(ar, (p) =>
      btn(
        'enemy:' + p.n,
        portrait(p) +
          '<span class="who"><span class="row1">' +
          tagName(p) +
          '<span>' +
          p.a +
          '</span><span class="role">' +
          (s.old ? '旧报' : '襄阳') +
          '</span></span><small>忠诚 ' +
          p.l +
          '　预计招揽率 ' +
          p.ch +
          '%</small></span>',
        'option',
      ),
    ) +
    '</div>'
  );
}
function autoPlan() {
  let rest = s.reserve,
    ls = [];
  for (let g of team) {
    if (!rest) break;
    let add = Math.min(diff(g), rest);
    if (add) ls.push({ g, add });
    rest -= add;
  }
  return ls;
}
function taskList() {
  if (mode === 'enemy') return enemyList();
  if (['city', 'world'].includes(mode)) return book();
  let head = '',
    a = team.slice(),
    sel = ['farm', 'envoy', 'move', 'scout', 'search', 'captive'].includes(mode);
  switch (mode) {
    case 'farm':
      a.sort((x, y) => y.farm[1] - x.farm[1]);
      head =
        '<div class="between"><strong>农业 831 / 3,325</strong>' +
        btn('recommend', '推荐一将', 'ink') +
        '</div><small>每将 50 金 · 5 体力　按预计开发收益排序</small>';
      break;
    case 'envoy':
      a.sort((x, y) => rival().prev[y.n].loss - rival().prev[x.n].loss);
      head = fog('目标 ' + s.enemy + '　成功后降低忠诚，招揽率按同等使者估算。', true);
      break;
    case 'captive':
      a.sort((a, b) => DB.odds[b.n] - DB.odds[a.n]);
      head = fog('演示俘虏 · 王威　原属曹操。最多派两人，按选择顺序劝降，成功即停。');
      break;
    case 'move':
      head = fog('每位武将带兵调动，月末抵达。', true);
      break;
    case 'troop':
      head =
        '<div class="between"><b>后备兵 ' +
        n(s.reserve) +
        '</b>' +
        btn('auto', mark(s.auto) + '月底自动补兵', 'key') +
        '</div><small>默认按综合战力补兵 · 点武将手动分配</small>';
      break;
    case 'gift':
      head =
        choice(['火药弹', '护心镜'], s.gift, 'item') +
        '<div class="line equip">' +
        treasure(s.gift) +
        '<p>' +
        items[s.gift].description +
        '</p></div>';
      a.sort((x, y) => Number(canGive(y)) - Number(canGive(x)));
      break;
    case 'take':
      a = a.filter((g) => g.eq.length);
      head = h('持有装备的武将', a.length + ' 人');
      break;
    case 'scout':
    case 'search':
      head = fog(
        mode === 'scout'
          ? '选择一位执行武将，立即取得襄阳的侦察记录。'
          : '选择一位武将，月末呈报寻访结果。',
        true,
      );
      a.sort((x, y) => y.v[2] - x.v[2]);
      break;
  }
  const html = seq(a, (g) => {
    let index = s.ids.indexOf(g.n),
      yes = index >= 0,
      d = '',
      tag = '',
      off = false;
    if (mode === 'troop') {
      tag = diff(g) ? '缺 ' + n(diff(g)) : '已满';
      d = '兵力 ' + n(g.v[3]) + ' / ' + n(g.m);
      off = !diff(g) || !s.reserve;
    }
    if (mode === 'gift') {
      off = !canGive(g);
      tag = off ? '需弓兵' : g.eq.length === 2 ? '需替换' : '可赏赐';
      d = g.eq.join(' · ') || '未装备';
    }
    if (mode === 'take') d = g.eq.join(' · ');
    if (mode === 'move') d = g.r + '　统 ' + g.v[0] + '　兵 ' + n(g.v[3]);
    if (mode === 'farm')
      d = '智 ' + g.v[2] + '　体 ' + g.st + '　<strong>预计 +' + g.farm.join('～') + '</strong>';
    if (mode === 'envoy') d = s.enemy + '　' + rival().prev[g.n].text;
    if (mode === 'captive') d = '智力 ' + g.v[2] + '　<strong>预计成功率 ' + DB.odds[g.n] + '%</strong>';
    if (['scout', 'search'].includes(mode)) d = '智力 ' + g.v[2] + '　体力 ' + g.st;
    return btn(
      'task:' + g.n,
      portrait(g) +
        '<span class="who"><span class="row1">' +
        tagName(g) +
        arm(g) +
        '<span class="role ' +
        (off ? 'red' : '') +
        '">' +
        tag +
        '</span></span><small>' +
        d +
        '</small></span>' +
        (sel ? mark(yes, one(), mode === 'captive' && yes ? String(index + 1) : '') : ''),
      'option ' + (yes ? 'selected ' : off ? 'blocked' : ''),
      off,
      label(g) + ' ' + d.replace(/<[^>]+>/g, ''),
      sel ? yes : null,
    );
  });
  return '<div class="list task">' + head + html + '</div>';
}
function taskDock() {
  const k = s.ids.length;
  if (mode === 'city' || mode === 'world' || mode === 'take' || mode === 'gift')
    return acts(btn('scenes', '返回场景', 'ink'));
  if (mode === 'enemy')
    return acts(
      btn('scenes', '返回场景', 'ink'),
      btn('old', s.old ? '查看本月侦报' : '查看上月旧报', 'primary'),
    );
  if (mode === 'troop')
    return acts(
      btn('scenes', '返回场景', 'ink'),
      btn('refill', '自动补兵', 'primary', !autoPlan().length),
    );
  let t =
    {
      farm: '支出 ' + 50 * k + ' 金　余 ' + (db.gold - 50 * k) + ' 金',
      move: '调出 ' + troops() + ' 兵　留守 ' + (troops(team) - troops()) + ' 兵',
      envoy: '50 金 · 10 体力',
      captive: s.ids.join('、'),
    }[mode] || '';
  let sum =
    mode === 'farm' && k
      ? '<small>预计增加 ' +
        total(us(), (g) => g.farm[0]) +
        '～' +
        total(us(), (g) => g.farm[1]) +
        '　消耗 ' +
        k * 5 +
        ' 体力</small>'
      : '';
  return (
    '<div class="between"><strong>已选 ' +
    k +
    ' 将</strong><small>' +
    t +
    '</small></div>' +
    sum +
    acts(
      mode === 'envoy' ? btn('again', '重选目标', 'ink') : btn('scenes', '返回场景', 'ink'),
      btn(
        'order',
        '核对' +
          (mode === 'envoy' ? '离间' : mode === 'captive' ? '劝降' : mode === 'move' ? '调动' : s.title),
        'primary',
        !k,
      ),
    )
  );
}
function taskPane(id, v) {
  let g = get(v);
  if (id === 'allocate')
    return pane(
      '分配兵力',
      '<div class="line equip assign-name">' +
        portrait(v) +
        '<div><b>' +
        v +
        '</b> ' +
        level(g) +
        '<br><b>兵 ' +
        n(g.v[3]) +
        ' / ' +
        n(g.m) +
        '</b></div></div>' +
        amount('give', '补兵', temp.give, 0, Math.min(diff(g), s.reserve)) +
        '<p id="giveTip">' +
        giveTip(g) +
        '</p>',
      pairActions('allocateOK', '确认分配', !temp.give),
    );
  if (id === 'refill')
    return pane(
      '核对自动补兵',
      seq(
        autoPlan(),
        ({ g, add }) =>
          '<p class="intro">' +
          smallID(g) +
          '　' +
          n(g.v[3]) +
          ' → ' +
          n(g.v[3] + add) +
          '　仍缺 ' +
          n(diff(g) - add) +
          '</p>',
      ) + fog('按当前顺序分配，余后备兵 ' + n(s.reserve - total(autoPlan(), (p) => p.add)) + '。'),
      pairActions('refillOK', '确认补兵'),
    );
  if (id === 'equip') {
    let taking = mode === 'take',
      replace = g.eq.length >= 2,
      chooseItem = taking || replace;
    let p = chooseItem
      ? seq(g.eq, (it) =>
          btn(
            'selectItem:' + it,
            treasure(it) +
              '<span class="who">' +
              it +
              '<small>' +
              items[it].description +
              '</small></span>' +
              mark(it === temp.equip, true),
            'option',
          ),
        )
      : '';
    let before = temp.equip ? items[temp.equip] : {},
      after = taking ? {} : items[s.gift];
    let f = g.v[1] + (after.force || 0) - (before.force || 0),
      iq = g.v[2] + (after.intelligence || 0) - (before.intelligence || 0);
    return pane(
      taking ? '收回装备' : replace ? '核对换装' : '核对赏赐',
      '<div class="line equip">' +
        portrait(v) +
        '<b>' +
        v +
        '</b>' +
        level(g) +
        '<span>' +
        g.a +
        '</span></div>' +
        (taking ? '' : h('赏赐 ' + s.gift) + '<p>' + after.description + '</p>') +
        (chooseItem ? h(taking ? '选择收回的装备' : '选择换下的装备') + p : '') +
        (temp.equip || !chooseItem
          ? fog(
              '武力 ' +
                g.v[1] +
                ' → ' +
                f +
                '　智力 ' +
                g.v[2] +
                ' → ' +
                iq +
                (temp.equip ? '<br>收回' + temp.equip + '，原装备效果移除。' : ''),
              true,
            )
          : ''),
      pairActions(
        'equipOK',
        taking ? '确认没收' : replace ? '确认换装' : '确认赏赐',
        chooseItem && !temp.equip,
      ),
    );
  }
  if (id === 'enemy') {
    let e = enemies.find((t) => t.n === v);
    return pane(
      '敌将情报',
      h('曹操军 · 襄阳', s.old ? '上月旧报' : '本月侦察') +
        '<div class="line equip">' +
        portrait(e) +
        '<b>' +
        v +
        '</b>' +
        level(e) +
        '<span>' +
        e.a +
        '　忠诚 ' +
        e.l +
        '</span></div>' +
        fog('按本城最佳使者估算，招揽率 ' + e.ch + '%。' + (s.old ? '旧报仅供参考。' : '')),
      pairActions('envoy:' + v, '选择离间使者'),
    );
  }
  if (id === 'order')
    return pane(
      '核对军令',
      h(mode === 'envoy' ? '离间 ' + s.enemy : s.title) +
        seq(
          us(),
          (g, i) =>
            '<p class="intro">' +
            (i + 1) +
            '　' +
            smallID(g) +
            '　' +
            (mode === 'envoy'
              ? rival().prev[g.n].text
              : mode === 'farm'
                ? '预计 +' + g.farm.join('～')
                : mode === 'move'
                  ? g.v[3] + ' 兵 · 调往梓潼'
                  : mode === 'captive'
                    ? '劝降王威 · 预计 ' + DB.odds[g.n] + '%'
                    : '') +
            '</p>',
        ) +
        fog(mode === 'captive' ? '成功即停，尚未尝试者仍可接令。' : '本次演示只在原型中生效。'),
      pairActions('taskOK', '确认下令'),
    );
}
const giveTip = (g) =>
  '补后 ' +
  n(g.v[3] + temp.give) +
  ' 兵，仍缺 ' +
  n(diff(g) - temp.give) +
  '，余后备兵 ' +
  n(s.reserve - temp.give) +
  '。';

function canTest(ar = us()) {
  return ar.some((g) => g.n === '关羽') && ar.some((g) => g.n === '赵云') && ar[0].n === '关羽';
}
function trialBtn(ar = us()) {
  return canTest(ar) ? btn('distance', ic('chain', 19) + ' 试站位 · 关羽与赵云', 'ink trial') : '';
}
function warBoard() {
  const d = temp.dist;
  const dot = (g, k) => '<div class="man">' + portrait(g, k) + '<b>' + g + '</b>' + level(g) + '</div>';
  const cells = seq([1, 2, 3], (m) =>
    btn(
      'distanceSet:' + m,
      m === d ? dot('赵云', false) : '<span class="point"></span>',
      'cell ' + (m === d ? 'current' : ''),
      false,
      '相距' + m + '格',
      m === d,
    ),
  );
  const row = (i, title, on, txt) =>
    '<div class="skill distrow ' +
    (on ? '' : 'dormant') +
    '">' +
    glyph(i) +
    '<div><div class="between"><strong>' +
    title +
    '</strong><b>' +
    (on ? ic('yes', 17) + ' 距离符合' : '超出距离') +
    '</b></div><p>' +
    txt +
    '</p></div></div>';
  let grid = '<div class="field"><div class="cells">' + dot('关羽', true) + cells + '</div></div>';
  let opts =
    '<div class="choices">' +
    seq(['相邻一格', '相距两格', '相距三格'], (t, i) =>
      btn('distanceSet:' + (i + 1), t, 'tab ' + (d === i + 1 ? 'active' : ''), false, t, d === i + 1),
    ) +
    '</div>';
  return pane(
    '试站位',
    grid +
      opts +
      row(
        1,
        '护主',
        d === 1,
        d === 1
          ? '赵云紧邻主帅关羽。关羽所受普攻伤害降低 12%。'
          : '赵云需要站在关羽的上下左右一格内，才能保护主帅。',
      ) +
      row(
        6,
        '五虎协击',
        d <= 2,
        d <= 2 ? '两位五虎将在两格内，普攻伤害提高 8%。' : '距离超过两格。两人相互靠近一格即可配合。',
      ) +
      fog('仅演示距离条件。实战还要看武将状态和实际站位。'),
    acts(btn('back', '返回', 'primary')),
  );
}

function drawPanel({ id, arg }) {
  switch (id) {
    case 'distance':
      return warBoard();
    case 'scenes':
      return scenes();
    case 'peek':
      return peek(get(arg));
    case 'book':
      return peek(get(arg), true);
    case 'filter':
      return filter();
    case 'squad':
      return squad();
    case 'options':
      return options(arg);
    case 'bonds':
      return pane(
        '同袍羁绊',
        fog('按当前阵容预览，实际效果取决于入场和站位。', true) +
          seq(rel(), (x) => bondLine(x)) +
          trialBtn() +
          '<p class="intro">距离按上下左右计算。协助者须在场且未混乱或陷入石阵。同一羁绊满足多人时只生效一次。</p>',
        acts(back('返回选将')),
      );
    case 'choose':
    case 'swap':
      return chief();
    case 'review':
      return review();
    case 'intel':
      return intel();
    case 'sort':
      return pane(
        '名册排序',
        seq(['综合能力', '统率', '武力', '智力', '兵力'], (l, i) =>
          btn(
            'arrange:' + i,
            mark((s.sortBy || (defense && !s.manualOrder ? 4 : 0)) === i, true) + l,
            'option',
          ),
        ) + fog('综合能力按统率、武力、智力和等级 × 5 之和排列。'),
        acts(back()),
      );
    case 'destination':
      return pane(
        '选择出征目标',
        h(where + '出兵') +
          seq(Object.entries(db.routes), ([city, r]) =>
            btn(
              'target:' + city,
              '<span class="who">' +
                city +
                '<small>' +
                r.name +
                (r.water ? ' · 涉水' : '') +
                '</small></span>' +
                mark(city === s.dest, true),
              'option',
            ),
          ) +
          fog('同一目标保留选将。改换目标后重新核对可用武将和军粮。'),
        acts(btn('scenes', '场景', 'ink'), btn('dismiss', '返回选将', 'primary')),
      );
    case 'confirmDef':
      return pane(
        '核对守城',
        h('守核心　' + s.ids[0], s.ids.length + ' 将') +
          '<div class="compact-roster">' +
          seq(us(), smallID) +
          '</div>' +
          fog(
            (s.delegate ? '委派作战 · ' + s.tactic : '亲自指挥') +
              '　' +
              (s.formation ? '推荐布阵' : '自行布阵') +
              '<br>带兵 ' +
              n(troops()) +
              '　军粮 ' +
              n(db.food),
          ),
        pairActions('send', '确认守城'),
      );
    case 'done':
      return pane(
        '演示完成',
        h(temp.done) + fog('本次操作只在独立原型中演示，没有修改游戏或存档。', true),
        acts(btn('dismiss', '回到名单', 'ink'), btn('scenes', '切换场景', 'primary')),
      );
    default:
      return taskPane(id, arg);
  }
}
function heading() {
  let title = mode === 'march' ? '出征选将' : mode === 'envoy' ? '离间敌将' : s.title;
  let [label, cap, art] = {
    march: [where + ic('arrow', 23) + s.dest, '敌情未明 · 月底开战', 'commander'],
    defend: ['赵云守江夏', '孙权军 3 将 · 主将太史慈', 'realm'],
    city: ['徐州', '陶谦 · 本月待命 5 将', 'realm'],
    world: ['刘禅', '星落五丈原 · 六城', 'scholar'],
    move: ['汉中' + ic('arrow') + '梓潼', '调动部队', 'commander'],
    farm: ['江夏 · 刘备', '待命 14 将', 'harvest'],
    troop: ['江夏', '本城驻军 14 将', 'commander'],
    gift: ['江夏 · 刘备', '选择受赏武将', 'scholar'],
    take: ['江夏 · 刘备', '本城道具库', 'scholar'],
    enemy: ['江夏 · 刘备', '襄阳 · 曹操军', 'treaty'],
    envoy: ['江夏' + ic('arrow') + s.enemy, '选择执行武将', 'treaty'],
    scout: ['江夏' + ic('arrow') + '襄阳', '选择侦察武将', 'treaty'],
    search: ['江夏 · 刘备', '城内寻访', 'realm'],
    captive: ['徐州 · 陶谦', '选择劝降武将', 'scholar'],
  }[mode];
  if (defense) label = '守卫江夏';
  return (
    '<header><div class="nav">' +
    btn('scenes', '场景', 'ink') +
    '<h1>' +
    title +
    '</h1>' +
    (mode === 'march' ? btn('intel', '军情', 'ink') : btn('scene:' + key, '重置', 'key')) +
    '</div><div class="banner ' +
    art +
    '" style="--art:var(--' +
    art +
    ')"><div class="brush">' +
    label +
    '</div><small>' +
    cap +
    '</small></div></header>'
  );
}
function hideNote() {
  clearTimeout(timer);
  note.innerHTML = '';
}
function tell(text, undo = false) {
  hideNote();
  note.innerHTML = text + (undo ? btn('undo', '撤销', 'undo') : '');
  timer = setTimeout(hideNote, undo ? 3800 : 1850);
}
function drawFocus(el, k) {
  if (k) {
    const b = [...el.querySelectorAll('button')].find((b) => b.dataset.go === k);
    if (b && !b.disabled) {
      b.focus({ preventScroll: true });
      return;
    }
  }
  if (el === shade) el.querySelector('.panel')?.focus({ preventScroll: true });
}
function render(reset = false, focus = '') {
  let sc = base.querySelector('.scroll');
  if (reset) offset = 0;
  else if (sc) offset = sc.scrollTop;
  base.innerHTML =
    heading() +
    '<div class="scroll" id="people">' +
    (battle ? battleList() : taskList()) +
    '</div><footer>' +
    (battle ? battleDock() : taskDock()) +
    '</footer>';
  $('#people').scrollTop = offset;
  drawModal();
  if (!layer()) drawFocus(base, focus || lastFocus);
}
function drawModal(k = '') {
  base.inert = !!layer();
  if (!layer()) {
    shade.innerHTML = '';
    return;
  }
  const { title, body, footer } = drawPanel(layer());
  shade.innerHTML =
    '<div class="panel view-' +
    layer().id +
    '" role="dialog" aria-modal="true" tabindex="-1" aria-label="' +
    title +
    '"><div class="cap"><div class="line">' +
    (stack.length > 1 ? btn('back', ic('back') + '返回', 'back') : '') +
    '<h2>' +
    title +
    '</h2></div>' +
    btn(stack.length > 1 ? 'dismiss' : 'back', ic('close', 23), 'key', false, '关闭') +
    '</div><div class="scroll">' +
    body +
    '</div>' +
    (footer ? '<footer>' + footer + '</footer>' : '') +
    '</div>';
  shade.querySelector('.scroll').scrollTop = layer().offset || 0;
  drawFocus(shade, k);
}
function openPane(id, arg) {
  if (layer()) {
    layer().offset = shade.querySelector('.scroll').scrollTop;
    layer().focus = document.activeElement.dataset.go;
  }
  if (id === 'filter') temp = { role: s.role, type: s.type, q: s.q };
  if (id === 'squad') temp.more = false;
  if (id === 'swap' || id === 'choose') temp.choose = id === 'choose' ? s.ids[0] : '';
  if (id === 'equip') temp.equip = mode === 'take' && get(arg).eq.length === 1 ? get(arg).eq[0] : '';
  if (id === 'allocate') temp.give = Math.min(diff(get(arg)), s.reserve);
  stack.push({ id, arg, offset: 0 });
  drawModal();
}
function refresh(k) {
  if (layer()) {
    layer().offset = shade.querySelector('.scroll').scrollTop;
    drawModal(k);
  }
}
function closeAll(reset = false) {
  stack = [];
  render(reset);
}
function closePane() {
  if (!layer()) return;
  stack.pop();
  if (!layer()) {
    render();
  } else drawModal(layer().focus);
}
function change(next) {
  s.undo = [...s.ids];
  s.ids = next;
  s.clear = null;
}
function pick(v, direct = false) {
  let i = s.ids.indexOf(v),
    was = s.ids[0],
    msg = '';
  if (i < 0 && s.ids.length >= 10) return openPane('swap', v);
  if (i >= 0) {
    change(s.ids.filter((n) => n !== v));
    if (!i) msg = s.ids.length ? s.ids[0] + '接任' + (defense ? '核心' : '主帅') : '阵容已清空';
  } else {
    change([...s.ids, v]);
    if (direct) msg = v + '已入队';
  }
  lastFocus = 'pick:' + v;
  closeAll();
  if (msg) tell(msg, i === 0);
}
function finished(msg) {
  stack = [];
  temp.done = msg;
  openPane('done');
}
function handle(go) {
  const [id, v, x] = go.split(':');
  if (id !== 'undo') hideNote();
  if (!layer()) lastFocus = go;
  switch (id) {
    case 'scenes':
    case 'destination':
    case 'intel':
    case 'squad':
    case 'bonds':
    case 'peek':
    case 'filter':
    case 'options':
    case 'review':
    case 'choose':
    case 'sort':
    case 'confirmDef':
    case 'enemy':
    case 'order':
    case 'refill':
    case 'book':
      return openPane(id, v);
    case 'distance':
      temp.dist = 1;
      return openPane('distance');
    case 'distanceSet':
      temp.dist = Number(v);
      layer().offset = 0;
      return drawModal(go);
    case 'scene':
      return init(v);
    case 'back':
      return closePane();
    case 'dismiss':
      return closeAll();
    case 'pick':
    case 'direct':
      return pick(v, id === 'direct');
    case 'target':
      if (s.dest !== v) {
        s.dest = v;
        s.ids = s.ids.filter((t) => !get(t).busy);
        s.food = null;
        s.clear = null;
        s.gold = 0;
        tell('已按新目标重新核对阵容和军粮');
        return closeAll(true);
      }
      return closeAll();
    case 'command':
      s.delegate = v === '委派作战';
      break;
    case 'formation':
      s.formation = !s.formation;
      break;
    case 'tactic':
      s.tactic = v;
      break;
    case 'fill':
      change([...new Set([...s.ids, ...ready().map((g) => g.n)])].slice(0, 10));
      break;
    case 'more':
      temp.more = !temp.more;
      return refresh();
    case 'radio':
      temp.choose = v;
      return refresh(go);
    case 'leaderOK': {
      let old = s.ids[0];
      change([temp.choose, ...s.ids.filter((t) => t !== temp.choose)]);
      stack.pop();
      render();
      return tell(temp.choose + '接任' + (defense ? '核心' : '主帅'));
    }
    case 'swapOK': {
      let who = layer().arg;
      change(s.ids.map((t) => (t === temp.choose ? who : t)));
      closeAll();
      return tell(who + '替换' + temp.choose, true);
    }
    case 'clear':
      s.clear = s.ids;
      s.ids = [];
      break;
    case 'restore':
      s.ids = s.clear.filter((t) => !get(t).busy);
      s.clear = null;
      break;
    case 'undo':
      if (s.undo) s.ids = s.undo;
      hideNote();
      break;
    case 'blocked':
      s.open = !s.open;
      render();
      if (s.open) $('#people').scrollTop = $('#people').scrollHeight;
      return;
    case 'wipe':
      temp = { role: '', type: '', q: '' };
      return refresh();
    case 'facet':
      temp[v] = x === '全部' ? '' : x;
      return refresh(go);
    case 'apply':
      s.q = temp.q;
      s.type = temp.type;
      s.role = temp.role;
      return closeAll(true);
    case 'unfilter':
      s.q = s.type = s.role = '';
      return render(true);
    case 'arrange':
      s.sortBy = Number(v);
      s.manualOrder = true;
      return closeAll(true);
    case 'send':
      return finished(
        (defense ? '守卫江夏' : where + '出征' + s.dest) +
          ' · ' +
          s.ids.length +
          ' 将 ' +
          n(troops()) +
          ' 兵',
      );
    case 'tab':
      s.sub = v;
      return render(true);
    case 'old':
      s.old = !s.old;
      break;
    case 'orders':
      s.sort = v;
      return render(true);
    case 'enemyBack':
    case 'again':
      mode = 'enemy';
      s.ids = [];
      return closeAll(true);
    case 'envoy':
      s.enemy = v;
      mode = 'envoy';
      s.ids = [];
      return closeAll(true);
    case 'prev':
      layer().arg = v;
      layer().offset = 0;
      lastFocus = 'book:' + v;
      drawModal();
      base.querySelector('[data-go="book:' + v + '"]')?.scrollIntoView({ block: 'nearest' });
      return;
    case 'auto':
      s.auto = !s.auto;
      tell(s.auto ? '已开启月底自动补兵' : '已关闭月底自动补兵');
      break;
    case 'item':
      s.gift = v;
      return render(true);
    case 'task': {
      if (mode === 'troop') return openPane('allocate', v);
      if (mode === 'gift' || mode === 'take') return openPane('equip', v);
      const i = s.ids.indexOf(v);
      if (i >= 0) s.ids.splice(i, 1);
      else if (mode === 'farm' && (s.ids.length + 1) * 50 > db.gold)
        return tell('金钱不足，最多可选 3 将');
      else if (mode === 'captive' && s.ids.length >= 2) return tell('最多派两人劝降');
      else if (one()) s.ids = [v];
      else s.ids.push(v);
      break;
    }
    case 'recommend': {
      let g = team
        .slice()
        .sort((a, b) => b.farm[1] - a.farm[1])
        .find((g) => !s.ids.includes(g.n));
      if (g) return handle('task:' + g.n);
      return;
    }
    case 'max':
    case 'step': {
      const el = shade.querySelector('input[type=range][data-field="' + v + '"]');
      el.value = id === 'max' ? el.max : +el.value + +x;
      return input(el);
    }
    case 'allocateOK':
      get(layer().arg).v[3] += temp.give;
      s.reserve -= temp.give;
      closeAll();
      return tell('已分配 ' + n(temp.give) + ' 兵');
    case 'refillOK':
      for (let { g, add } of autoPlan()) {
        g.v[3] += add;
        s.reserve -= add;
      }
      closeAll();
      return tell('补兵完成');
    case 'selectItem':
      temp.equip = v;
      return refresh(go);
    case 'equipOK':
      return finished(layer().arg + ' · ' + (mode === 'take' ? '收回' + temp.equip : '获得' + s.gift));
    case 'taskOK':
      if (mode === 'scout') return init('enemy');
      return finished((mode === 'envoy' ? '离间' + s.enemy : s.title) + ' · ' + s.ids.join('、'));
  }
  render();
}
function input(el) {
  if (el.id === 'q') {
    temp.q = el.value.trim();
    shade.querySelector('[data-go=apply]').textContent =
      '查看 ' + ready().filter((g) => chk(g, temp)).length + ' 将';
    return;
  }
  const k = el.dataset.field;
  if (!k) return;
  let y = Math.min(+el.max, Math.max(+el.min, Math.round(Number(el.value) || 0)));
  if (k === 'give') {
    temp.give = y;
    $('#giveTip').textContent = giveTip(get(layer().arg));
    shade.querySelector('[data-go=allocateOK]').disabled = !y;
  } else if (k === 'food') {
    s.food = y;
    $('#foodTip').innerHTML = supplyLine();
  } else {
    s.gold = y;
    $('#goldTip').textContent = '城中余金 ' + n(db.gold - y);
  }
  for (let t of shade.querySelectorAll('[data-field="' + k + '"]')) if (t !== el) t.value = y;
}
document.addEventListener('input', (e) => input(e.target));
document.addEventListener('change', (e) => {
  if (e.target.type === 'number') {
    input(e.target);
    e.target.value = shade.querySelector(
      'input[type=range][data-field="' + e.target.dataset.field + '"]',
    ).value;
  }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]');
  if (b && !b.disabled) handle(b.dataset.go);
  else if (e.target === shade) closePane();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    if (layer()) closePane();
    else openPane('scenes');
  }
  if (e.key === 'Enter' && e.target.id === 'q') handle('apply');
  if (e.key === 'Tab' && layer()) {
    let a = [...shade.querySelectorAll('button:enabled,input,summary')];
    if (a.length && e.shiftKey && [a[0], shade.firstChild].includes(document.activeElement)) {
      e.preventDefault();
      a.at(-1).focus();
    } else if (!e.shiftKey && document.activeElement === a.at(-1)) {
      e.preventDefault();
      a[0].focus();
    }
  }
});
window.addEventListener('hashchange', () => init(location.hash.slice(1)));
init(location.hash.slice(1));
