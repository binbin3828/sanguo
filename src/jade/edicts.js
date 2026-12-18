// The illustrated pages share the same commands and availability rules as the
// original map. The numbers below are positions in the 5 by 5 illustration atlas.
const CHAPTERS = { domestic: '内政', personnel: '人事', military: '军备', diplomacy: '外交' };
const ORDER_ART = {
  farm: 0, trade: 1, govern: 2, patrol: 3, search: 4, investigate: 4, exchange: 5,
  transport: 6, captives: 7, surrender: 7, move: 8, execute: 9, banish: 10,
  'treat-people': 11, items: 12, scout: 13, recruit: 14, distribution: 15, raid: 16,
  embassy: 21, rescue: 7, battle: 17, alienate: 18, canvass: 19, counterespionage: 20, induce: 21
};
const lock = '<svg aria-hidden="true" width="13" height="16" viewBox="0 0 16 18" fill="none" stroke="currentColor" stroke-width="1.55"><path d="M4 8V5a4 4 0 0 1 8 0V8"/><rect x="1.5" y="7.5" width="13" height="9" rx="1.6"/><path d="M8 11v2" stroke-linecap="round"/></svg>';
const chevron = '<svg aria-hidden="true" width="11" height="17" viewBox="0 0 10 17" fill="none"><path d="M2 2L8 8.5 2 15" stroke="currentColor" stroke-width="1.85"/></svg>';
const inkMark = '<svg aria-hidden="true" viewBox="0 0 45 6"><path fill="currentColor" d="M0 4Q11 -1 42 2L38 3L45 4Q31 3 4 6L10 4Z"/></svg>';
const needIntel = '本月先侦察敌城，才能离间、招揽或策反。';
const fmt = value => value.toLocaleString('zh-CN');

export const isEdictBook = group => Object.hasOwn(CHAPTERS, group);

function edictIllustration(type) {
  const index = ORDER_ART[type];
  if (index == null) return '';
  return `<i class="edict-art" data-illustration="${index}" aria-hidden="true" style="background-position:${index % 5 * 25}% ${Math.floor(index / 5) * 25}%"></i>`;
}

function resources(game, city, group) {
  const cash = ['金钱', city.money], food = ['粮草', city.food];
  const ready = ['待命', game.availableCount(city.id), '将'];
  switch (group) {
    case 'personnel':
      return [cash, ready, ['俘虏', city.generals.filter(g => g.status === 'captive').length, '人'],
        ['库藏', city.items.filter(item => item.found).length, '件']];
    case 'military':
      return [['总兵力', game.totalTroops(city)], ['后备兵', city.troops], food, cash];
    case 'diplomacy':
      return [cash, ready, ['我方城池', game.ownedCities().length, '座'],
        ['相邻敌城', game.expeditionTargets(city).filter(other => other.owner).length, '座']];
    default:
      return [cash, food, ['民忠', city.loyalty], ready];
  }
}

function actions(game, city, group, { rules, executorReason, exchangeLimit, knownDiplomacyTargets, disposalActions }) {
  const benefit = key => game.localBenefit(city,key);
  const funds = amount => city.money < amount ? '金币不足' : '';
  const executor = type => executorReason(game, city, type);
  const ownReason = city.owner !== game.player && '非己方城池';
  const noRoutes = () => game.transportTargets(city.id).length ? '' : '无可达城池';
  const entry = (key, detail, { action = 'menu-order', cost, label, blocked, caution, showCost = true } = {}) => {
    const rule = rules[key];
    const name = label || rule.label;
    const reason = ownReason || blocked;
    const gold = cost ?? (showCost && rule ? (rule.money ? `${rule.money} 金` : '免费') : '');
    const price = /^\d+ 金$/.test(gold) ? '' : 'is-quantity';
    const subtitle = rule?.stamina ? `<span>${rule.stamina} 体力</span>` : '';
    const summary = reason && reason !== needIntel ? `<small>${reason}</small>` :
      (gold ? `<b class="${price}">${gold}</b>` : '') + subtitle;
    return `<button type="button" class="edict-action${caution ? ' is-caution' : ''}" data-id="${key}" data-action="${action}"${reason ? ' disabled' : ''}>
      ${edictIllustration(key)}
      <span class="edict-label"><strong>${name}</strong><span>${detail}</span></span>
      ${summary ? `<span class="edict-price">${summary}</span>` : ''}${reason ? lock : chevron}
    </button>`;
  };
  const order = (key, detail, blocked, extra) => entry(key, detail, {
    ...extra, blocked: blocked || funds(rules[key].money) || executor(key)
  });
  const scout = () => entry('scout', '查明他城守军、物资与城防', {
    action: 'start-map-order', blocked: funds(rules.scout.money) || executor('scout') ||
      (!game.cities.some(target => target.id !== city.id && target.owner !== game.player) && '无侦察目标')
  });
  if (group === 'domestic') return [
    order('farm', benefit('food') ? `提升农业，夏秋收粮 +${benefit('food')}%` : '提升农业', city.farming >= city.farmingLimit ? '农业已满' : ''),
    order('trade', benefit('money') ? `提升商业，季度商税 +${benefit('money')}%` : '提升商业', city.commerce >= city.commerceLimit ? '商业已满' : ''),
    order('govern', benefit('disaster') ? `平息灾情，防灾额外 +${benefit('disaster')}` : '提升防灾，平息灾情', city.disaster >= 100 && !city.calamity && !city.famine && '防灾已满'),
    order('patrol', benefit('population') ? `安民增户，月增人口另 +${benefit('population')}` : '提升民忠，增加人口', city.loyalty >= 100 && city.population >= city.populationLimit && '民忠人口已满'),
    order('search', '月末寻访人才、宝物或物资'),
    entry('exchange', `每粮买 ${game.grainPrice(city,'buy')} 金，卖 ${game.grainPrice(city,'sell')} 金`, {
      action: 'open-economy', showCost: false,
      blocked: executor('exchange') || (exchangeLimit(city,'buy') < 1 && exchangeLimit(city, 'sell') < 1 && '无可交易资源')
    }),
    entry('transport', '运送物资至己方城池', {
      action: 'open-economy', showCost: false,
      blocked: executor('transport') || noRoutes() || (![city.food, city.money, city.troops].some(Boolean) && '无可送物资')
    })
  ];
  if (group === 'personnel') {
    const canTreat = game.generals(city.id).some(person => !game.treatTargetReason(city, person));
    const equipped = city.generals.reduce((count, person) => count + person.equipment.length, 0);
    const sub = (key, label, detail, blocked, options) => entry(key, detail, { action: 'open-command', label, blocked, ...options });
    const disposal = (kind, detail) => sub(kind, disposalActions[kind].label, detail,
      !game.disposalTargets(city.id, kind).length && disposalActions[kind].empty, { caution: true });
    return [
      sub('treat-people', '宴请', '体力 +40，非君主忠诚 +1', funds(100) || (!canTreat && '无可宴请武将'), { cost: '100 金' }),
      sub('items', '道具', '赏赐道具或没收装备', '', { cost: `已装备 ${fmt(equipped)} 件` }),
      entry('move', '转往己方城池，月末抵达', { action: 'start-map-order', blocked: noRoutes() || executor('move'), showCost: false }),
      sub('captives', '招降俘虏', game.state?.ruleset==='baye2'?'最多派两将依次劝降':'可派多将依次劝降',
        !city.generals.some(g => g.status === 'captive') ? '无俘虏' : executor('surrender'), { cost: `每将 ${rules.surrender.stamina} 体力` }),
      disposal('banish', '放逐俘虏或待命武将，君主除外'),
      disposal('execute', '永久处决本城俘虏')
    ];
  }
  if (group === 'military') {
    const neighbors = game.expeditionTargets(city);
    const ready = game.availableGenerals(city.id, 'battle').length;
    // Keep the map accessible even when no troops are ready. It offers a
    // shortcut to the troop allocator in that case.
    const target = !neighbors.length ? '无相邻敌城或无主城' : ready ? `可攻打 ${neighbors.length} 座相邻城池` : executor('battle');
    return [
      scout(),
      order('recruit', benefit('levy') ? `本城月兵额 +${benefit('levy')}%` : '新兵编入本城后备兵', funds(1) || (city.loyalty < 1 && '民忠不足'), { cost: '10 兵 1 金' }),
      entry('distribution', '手动调整或智能分配', {
        label: '分配兵力', action: 'open-command', cost: `后备 ${fmt(city.troops)}`,
        blocked: !city.generals.some(g => g.owner === game.player && g.status === 'active') && '无可用武将'
      }),
      entry('battle', target, { action: 'start-map-order', cost: `可出征 ${ready} 将` }),
      order('raid', '月末得金粮。每次掠夺均使民忠、农业和商业减半', '', { caution: true, showCost: false })
    ];
  }
  const hasIntel = game.cities.some(other => other.owner && other.owner !== game.player && game.currentCityIntel(other)?.defenders.length);
  const diplomacy = (type, detail) => {
    const blocked = funds(rules[type].money) || executor(type) ||
      (!knownDiplomacyTargets(game, type).length && (type === 'induce' ? '无可劝降势力' : hasIntel ? '暂无合适目标' : needIntel));
    return entry(type, detail, { action: 'diplomacy-action', blocked });
  };
  const letters=game.state?.diplomacy?.inbox.length||0;
  return [
    game.state?.diplomacy && entry('embassy',letters?'使者候见，议定条约或援助':'察看诸侯关系、议和结盟与联合讨伐',
      {action:'open-embassy',label:'天下外交',cost:letters?letters+' 封来书':'舆图 · 盟约'}),
    scout(),
    game.state?.ruleset==='baye2' && entry('rescue','交换俘虏或支付赎金，接回旧部',{action:'open-command',label:'换俘赎将',cost:rules.surrender.stamina+' 体力'}),
    !hasIntel && `<p class="edict-callout">${lock}${needIntel}</p>`,
    diplomacy('alienate', '成功后，敌将忠诚降低 4 点'),
    diplomacy('canvass', benefit('canvass') ? `招揽首道智谋判定 +${benefit('canvass')}` : '说服敌方武将归顺我方'),
    diplomacy('counterespionage', '游说敌方太守在该城自立'),
    diplomacy('induce', '劝降整个势力，需我方城池数至少为对方的两倍')
  ];
}

export function edictBook(game, city, group, options) {
  const entries = actions(game, city, group, options).filter(Boolean).join('');
  const summary = resources(game, city, group).map(([label, value, unit = '']) =>
    `<div><dt>${label}</dt><dd${value >= 100000 ? ' class="long"' : ''}>${fmt(value)}<small>${unit}</small></dd></div>`).join('');
  const tabs = Object.entries(CHAPTERS).map(([key, title]) =>
    `<button type="button" data-action="open-command" data-id="${key}" aria-pressed="${key === group}">${title}${key === group ? inkMark : ''}</button>`).join('');
  return `<div class="command-overlay strategy-command-overlay"><section class="edict-book" role="dialog" aria-modal="true" aria-labelledby="command-title" data-chapter="${group}">
    <header><h2 id="command-title"><span>${CHAPTERS[group]}</span><b>${options.safe(city.name)}</b></h2></header>
    <dl class="edict-resources">${summary}</dl>
    <div class="command-body edict-actions" data-command-menu="${city.id}-${group}">${entries}</div>
    <footer><nav aria-label="选择政令类别">${tabs}</nav><button class="button primary edict-return" data-action="close-command">返回地图</button></footer>
  </section></div>`;
}

// This preview never rolls the game's RNG. It uses the lowest and highest
// multiplier from GameModel.developmentGain, capped by the actual city limit.
export function edictDevelopment(game, city, pending, reason) {
  const { type, selectedIds } = pending;
  const fields = {
    farm: ['农业', city.farming, city.farmingLimit], trade: ['商业', city.commerce, city.commerceLimit],
    patrol: ['民忠', city.loyalty, 100], govern: ['防灾', city.disaster, 100]
  };
  if (!fields[type]) return '';
  const [name, current, limit] = fields[type];
  const people = game.generals(city.id).filter(person => selectedIds.includes(person.id));
  const byIntelligence = type === 'farm' || type === 'trade';
  const gain = high => {
    if (reason) return 0;
    const value = byIntelligence
      ? people.reduce((sum, person) => sum + game.developmentGain(person, high ? 5 : 2), 0)
      : people.length * ((high ? 4 : 1)+(type==='govern' ? game.localBenefit(city,'disaster') : 0));
    return Math.max(0, Math.min(value, limit - current));
  };
  const min = gain(false), max = gain(true);
  const ratio = value => Math.max(0, Math.min(100, 100 * value / Math.max(1, limit)));
  let preview = `预计增加 ${fmt(min)}${max > min ? '～' + fmt(max) : ''}`;
  if (people.length && reason) preview = `本城现有 ${fmt(city.money)} 金`;
  else if (!people.length) preview = byIntelligence ? '智力越高，增幅越大' : '选择武将预估增幅';
  else if (type === 'govern' && current === limit) preview = '可解除本城灾情';
  else if (type === 'patrol' && current === limit) preview = `人口增加 ${fmt(Math.min(people.length * 100, city.populationLimit - city.population))}`;
  return `<section class="edict-development" aria-label="${name}预计变化">
    <div><strong>${name} <b>${fmt(current)}</b> <small>/ ${fmt(limit)}</small></strong>
      <em>${preview}</em></div>
    <div class="edict-meter" aria-hidden="true"><i style="width:${ratio(current + max)}%"></i><i style="width:${ratio(current + min)}%"></i><i style="width:${ratio(current)}%"></i></div>
  </section>`;
}
