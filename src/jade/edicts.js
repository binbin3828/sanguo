import {chapterBar, ledgerMark, positionSeal} from './commandBar.js';
import {administrationBonus} from '../game/Cultivation.js';
import { governanceSettings, policies, maxRecruitAmount } from '../game/Governance.js';
import { checkLead, searchReason } from '../game/Discovery.js';
import { audience, displaced } from '../game/Captivity.js';
import { cityFilters, citySequence, cityTasks, foodRisk, marchDestinations, stationedOfficers } from './campaignAgenda.js';
import { chapters as CHAPTERS, orderName } from './campaignLabels.js';
import { BANQUET_COST, BANQUET_STAMINA } from '../game/DomesticDelegation.js?v=20261212-delegation-rest';
export { cityTreasureCounts } from './campaignAgenda.js';

// Row-major slots on the three 4×4 hand-painted sheets. Keep a distinct
// silhouette per action. Cross-page shortcuts use the same mark as their target.
const artSheets = {
  civil: ['farm','trade','patrol','govern', 'exchange','transport','search','plough',
    'officers','move','items', 'treat-people','captives','disposal','lamp'],
  army: ['battle','tally','distribution','company', 'orders','supply','raid','archery',
    'outpost','talents','discoveries','atlas', 'gallery','mirror','brushes','pigeon'],
  seals: ['realm','hat','helmet','scroll', 'embassy','inbox','pacts','military',
    'induce','alienate','canvass','counterespionage', 'scout','rescue','routes','recruit']
};
const orderArt = new Map(Object.entries(artSheets).flatMap(([sheet,slots]) =>
  slots.map((type,i) => [type,{sheet, x:(i%4)*100/3, y:Math.floor(i/4)*100/3}])));
const lock = '<svg aria-hidden="true" width="13" height="16" viewBox="0 0 16 18" fill="none" stroke="currentColor" stroke-width="1.55"><path d="M4 8V5a4 4 0 0 1 8 0V8"/><rect x="1.5" y="7.5" width="13" height="9" rx="1.6"/><path d="M8 11v2" stroke-linecap="round"/></svg>';
const fmt = value => value.toLocaleString('zh-CN');

export const isEdictBook = group => Object.hasOwn(CHAPTERS, group);

export function edictIllustration(type) {
  const art = orderArt.get(type);
  if (!art) return '';
  return `<i class="edict-art" data-sheet="${art.sheet}" data-illustration="${type}" aria-hidden="true" style="background-position:${art.x}% ${art.y}%"></i>`;
}

export function automationSummary(city) {
  const d=governanceSettings(city);
  const tasks=[d.recruit && '募兵',d.replenish!=='off' && '补兵',d.routeId!=null && '运粮'].filter(Boolean);
  const policy=d.enabled?policies[d.policy][0]:'内政亲理';
  const military=tasks.length>1?`军务 ${tasks.length} 项`:tasks.length?'自动'+tasks[0]:'军务手动';
  if(d.paused)return {state:'paused',tag:'本月暂停',detail:(d.enabled?policy:military)+' · 下月恢复',action:'查看设置'};
  if(d.enabled)return {state:'active',tag:'托管中',policy,detail:policy+' · '+military,action:'调整策略'};
  if(tasks.length)return {state:'military',tag:'仅军务',detail:policy+' · '+military,action:'调整设置'};
  return {state:'off',tag:'未开启',detail:'内政亲理 · 军务手动',action:'设置托管'};
}

function automationEntry(city,blocked) {
  const {state,tag,detail,action}=automationSummary(city);
  return `<button type="button" class="edict-action is-wide has-cta automation-entry" data-state="${state}"
    data-id="${city.id}" data-action="realm-edit" ${blocked?'disabled':''}>
    ${edictIllustration('realm')}
    <span class="automation-title"><strong>自动托管</strong><b>${tag}</b></span>
    <span class="edict-detail">${blocked||detail}</span>
    <span class="order-cta ink-key${state==='off'?' campaign-primary-key':''}"><span class="campaign-key-copy">${action}</span></span>
  </button>`;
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

// Each chapter has room for one stamp. Keep every matching entry marked inside it.
function reminders(game,city) {
  const tasks=cityTasks(game,city);
  const {counts}=tasks;
  const grain=foodRisk(game,city);
  const marks={};
  const add=(id,label,count,unit,urgent=false)=>{
    if(!count)return;
    const text=id==='inbox'?count:unit==='处'||id==='distribution'?label:label+count;
    marks[id]=`<b class="${id==='inbox'?'envoy-count':'city-reminder'}${urgent?'':' is-opportunity'}" aria-label="${label} ${count} ${unit}">${text}</b>`;
  };
  add('govern','救灾',city.calamity||city.famine?1:0,'处',true);
  add('exchange','缺粮',grain.shortage?1:0,'处',true);
  add('search','线索',counts.talent+counts.treasure,'条');
  add('captives','招降',counts.captives,'人');
  add('items','宝物',counts.items,'件');
  add('officers','进阶',counts.promotion,'将');
  add('supply','缺粮',grain.defense?1:0,'处',true);
  add('distribution','待配兵',counts.distribution,'人');
  add('inbox','来使',game.state.diplomacy?.inbox.length,'封',true);
  add('rescue','被俘',displaced(game).length,'人',true);
  return {marks,grain,...tasks};
}

export function cityCommandBar(game,city,group=null,{marks}=reminders(game,city)) {
  const first={
    domestic:marks.govern || marks.exchange || marks.search,
    personnel:marks.captives || marks.items || marks.officers,
    military:marks.supply || marks.distribution,
    diplomacy:marks.inbox || marks.rescue
  };
  return chapterBar(group,id=>first[id] || '');
}

function captiveWait(game,captives) {
  const delayed=captives.map(p=>audience(game,p)).filter(a=>a.availableAt!=null);
  if(!delayed.length)return {detail:'本月已安排劝降',date:'待结算'};
  const next=Math.min(...delayed.map(a=>a.availableAt));
  const year=Math.floor((next-1)/12);
  const month=(next-1)%12+1;
  return {detail:'本月劝降未成',date:`${year===game.state.year?'下月':'明年'}（${month} 月）可再劝`};
}

function actions(game, city, group, options, {marks,counts,grain,known,review,items}) {
  const { executorReason, exchangeLimit, knownDiplomacyTargets } = options;
  const rules = game.rules || options.rules;
  const modern = game.state.ruleset === 'baye2';
  const bonus = (key, label, unit = '') => {
    const value = game.localBenefit(city, key);
    return value ? ` · ${label} +${value}${unit}` : '';
  };
  const funds = amount => city.money < amount ? `还差 ${amount - city.money} 金` : '';
  const executor = type => executorReason(game, city, type);
  const ownReason = city.owner !== game.player && '非己方城池';
  const section = title => `<h3>${title}</h3>`;
  const entry = (key, detail, { action = 'menu-order', cost, label, blocked, wide, caution, highlight, tab, rule = rules[key] } = {}) => {
    const reason = ownReason || blocked;
    const price = cost ?? (rule?.money ? `${rule.money} 金` : '');
    const stamina = rule?.stamina ? `${rule.stamina} 体力` : '';
    const summary = reason || [price, stamina].filter(Boolean).join(' · ');
    const cta = !reason && ({battle:'选目标城',raid:'查看代价',disposal:'查看处置',officers:'查看名册',pacts:'查看盟约'})[tab || key];
    const classes = ['edict-action', cta && 'has-cta', wide && 'is-wide', caution && 'is-caution', highlight && 'is-priority'].filter(Boolean).join(' ');
    return `<button type="button" class="${classes}" data-id="${key}" data-action="${action}"${tab ? ` data-tab="${tab}"` : ''}${reason ? ' disabled' : ''}>
      ${edictIllustration(tab || key)}${marks[tab || key] || ''}<strong>${label || orderName(key,rule?.label)}</strong>${reason ? lock : ''}
      <span class="edict-detail">${detail}</span>
      ${summary ? `<span class="edict-price">${summary}</span>` : ''}
      ${cta ? caution ? `<span class="order-cta ink-key">${cta}</span>`
        : `<span class="order-cta ink-key campaign-primary-key"><span class="campaign-key-copy">${cta}</span></span>` : ''}
    </button>`;
  };
  const order = (key, detail, blocked, extra) => entry(key, detail, {
    ...extra, blocked: blocked || funds(rules[key].money) || executor(key)
  });
  const scout = (shortcut = false) => entry('scout', shortcut ? '侦察目标城池' : '查守军与城防', {
    action: 'start-map-order', label: shortcut ? '侦察敌城' : '侦察',
    blocked: !game.cities.some(target => target.id !== city.id && target.owner !== game.player) ? '无侦察目标' :
      funds(rules.scout.money) || executor('scout')
  });
  if (group === 'domestic') {
    const clues = [counts.talent && `人物线索 ${counts.talent} 条`, counts.treasure && `宝物线索 ${counts.treasure} 条`].filter(Boolean);
    const assigned = known.length && game.treasureInvestigator(city);
    const ready = known.length && !assigned && !city.acted && game.availableGenerals(city.id, 'investigate')
      .some(person => known.some(lead => !checkLead(game,city,lead,person)));
    const routes = game.transportTargets(city.id).length;
    const relief = city.calamity || city.famine;
    const development = (key, name, room, extra) => order(key, room > 0 ? `${name}还可增 ${fmt(room)}${extra}` : `提升${name}`, room <= 0 && `${name}已满`);
    const search=known.length ? entry('search', clues.join(' · '), {
      wide:true, highlight:true, label:rules.search.label, rule:null, cost:assigned ? '本月追查中' : ready ? '可追查' : '查看线索'
    }) : order('search', modern ? '每城每月一次，月末回报' : '本城寻访，月末回报', modern && searchReason(game, city), { wide: true });
    return [
      known.length && search,
      modern && automationEntry(city,ownReason),
      section('城池发展'),
      development('farm', '农业', city.farmingLimit - city.farming, bonus('food', '夏秋收粮', '%')),
      development('trade', '商业', city.commerceLimit - city.commerce, bonus('money', '季度商税', '%')),
      order('patrol', city.loyalty < 100 ? `民忠还可增 ${100 - city.loyalty}${bonus('population', '月增人口')}` : `人口还可增 ${fmt(Math.max(0, city.populationLimit - city.population))}`,
        city.loyalty >= 100 && city.population >= city.populationLimit && '民忠人口已满'),
      relief ? order('govern', city.famine ? '急需解除饥荒' : '急需平息灾情', '', { highlight: true }) :
        development('govern', '防灾', 100 - city.disaster, bonus('disaster', '治理额外')),
      section('物资调度'),
      entry('exchange', (grain.gap ? `缺 ${fmt(grain.gap)} 粮 · ` : '')+`每粮买 ${game.grainPrice(city,'buy')} 金，卖 ${game.grainPrice(city,'sell')} 金`, {
        action: 'open-economy', highlight:!!grain.gap, blocked: executor('exchange') || (!exchangeLimit(city,'buy') && !exchangeLimit(city,'sell') && '无可交易资源')
      }),
      entry('transport', `可运往 ${routes} 座己城`, {
        action: 'open-economy', blocked: !routes ? '无可达城池' : executor('transport') || (![city.food, city.money, city.troops].some(Boolean) && '无可送物资')
      }),
      !known.length && section('人才与宝物'),
      !known.length && search
    ];
  }
  if (group === 'personnel') {
    const {stored,captured} = items;
    const ready=city.items.filter(i=>i.found && game.awardableItem(city.id,i.id)).length;
    const worn=game.generals(city.id).reduce((n,g)=>n+g.equipment.length,0);
    const holdings = [stored && `库存 ${stored} 件`, captured && `俘虏携带 ${captured} 件`,
      worn && `己方装备 ${worn} 件`,ready && `可赏赐 ${ready} 件`].filter(Boolean);
    const people = game.generals(city.id);
    const canTreat = people.some(person => !game.treatTargetReason(city, person));
    const {captives,willing,count,chance,promotions}=review;
    const wait=modern && captives.length && !willing.length ? captiveWait(game,captives) : null;
    const canDispose = ['banish', 'execute'].some(kind => game.disposalTargets(city.id, kind).length);
    return [
      entry('officers', promotions.length ? `可进阶 ${promotions.length} 将` : `本城驻将 ${stationedOfficers(game,city).length} 人`, { action: 'city-tab', label:'武将名册', wide:true, highlight:true }),
      section('武将管理'),
      entry('move', '转城，月末抵达', { action: 'start-map-order', blocked: !game.transportTargets(city.id).length ? '无可达城池' : executor('move') }),
      entry('items', holdings.join(' · ') || '赏赐或没收道具', { action: 'open-command', label: '道具管理', highlight:!!(ready||captured) }),
      entry('treat-people', `体力 +${modern ? BANQUET_STAMINA : 50}，臣将忠诚 +1`, { action: 'open-command', label: '宴请武将',
        blocked: funds(BANQUET_COST) || (!canTreat && '无可宴请武将'), cost: `每人 ${BANQUET_COST} 金` }),
      entry('captives', wait ? wait.detail : captives.length ? `可劝降 ${count}/${captives.length} 人` : modern ? '最多两将依次劝降' : '多将依次劝降', {
        action: 'open-command', label: '招降俘虏', wide:true, highlight:count,
        blocked: !captives.length ? '无俘虏' : wait?.date || (!willing.length ? '本月已安排劝降' : executor('surrender')),
        cost: count ? `单将最高 ${chance}%` : `每将 ${rules.surrender.stamina} 体力` }),
      section('特殊处置'),
      entry('disposal', '流放俘虏或待命臣将。处斩仅限俘虏，无法撤销', {
        action: 'open-disposal', label: '流放与处斩', wide: true, caution: true, blocked: !canDispose && '无可处置对象'
      })
    ];
  }
  if (group === 'military') {
    const assigned=counts.distribution;
    const neighbors = marchDestinations(game,city);
    const ready = game.availableGenerals(city.id, 'battle').length;
    // Keep the map accessible even when no troops are ready. It offers a
    // shortcut to the troop allocator in that case.
    const target = !neighbors.length ? (game.expeditionTargets(city).length ? '已有邀军令' : '无可攻打的邻城')
      : !ready ? executor('battle') : !city.food ? '请先补粮' : '';
    const max = maxRecruitAmount(city,1,modern);
    const marches = game.orders.filter(o => o.type === 'battle' && !o.resolved && !o.ai && o.cityId === city.id);
    return [
      entry('battle', `可出征 ${ready} 将 · 目标 ${neighbors.length} 城`, { action: 'start-map-order', wide: true, highlight: !target, cost: target, rule: target ? null : rules.battle, label: '出征' }),
      section('整军备战'),
      scout(),
      order('recruit', `单将上限 ${fmt(max)} 兵${bonus('levy', '单将', '%')}`, city.loyalty < 1 ? '民忠不足' : funds(1), { cost: '10 兵 1 金' }),
      entry('distribution', assigned ? `可补 ${fmt(assigned)} 兵` : '手动配兵或自动补兵', {
        label: '分配兵力', wide:true, action: 'open-command', highlight:assigned, blocked: !stationedOfficers(game,city).length && '无在城武将'
      }),
      section('行军补给'),
      entry('orders', `本城已派 ${marches.length} 路`, { action: 'city-tab', label: '出征部队' }),
      entry('supply', grain.defense ? `守城缺 ${fmt(grain.gap)} 粮` : '跨城调运粮草', { action: 'front-supply', label: '前线补给', highlight:grain.defense }),
      section('特殊军令'),
      order('raid', '月末得金粮，每次本城民忠、农业、商业减半', '', { caution: true, wide: true })
    ];
  }
  const peers = knownDiplomacyTargets(game, 'induce');
  const hasIntel = game.cities.some(other => peers.some(p => p.owner === other.owner) && game.currentCityIntel(other)?.defenders.length);
  const diplomacy = (type, detail) => {
    const induce = type === 'induce';
    const missing = !induce && !knownDiplomacyTargets(game, type).length;
    const blocked = !peers.length ? '无可交涉敌方' : missing ? (hasIntel?'暂无合适目标':'请先侦察敌城')
      : funds(rules[type].money) || executor(type);
    return entry(type, detail, { action: 'diplomacy-action', blocked });
  };
  const office = game.state.diplomacy;
  const letters = office?.inbox.length || 0;
  const lost = modern ? displaced(game).length : 0;
  const embassy = (label, detail, tab) => office && entry('embassy', detail, { action: 'open-embassy', label, tab, wide:tab==='pacts', highlight:tab==='pacts'||(tab==='inbox' && letters) });
  return [
    embassy('盟约管理', '查看条约与期限', 'pacts'),
    section('诸侯往来'),
    embassy('诸侯交涉', '选诸侯，遣使议约'),
    embassy('外交来书', `${letters} 封国书待复`, 'inbox'),
    embassy('军事合作', '盟友互援与合讨', 'military'),
    diplomacy('induce', modern?'综合实力对比达到 60 ∶ 40 即可派使':'我方城数须至少为对方两倍'),
    section('对敌谋略'),
    diplomacy('alienate', modern?'降低忠诚 4～10 点，每将每月一次':'敌将忠诚 −4'),
    diplomacy('canvass', `招揽敌将归顺${bonus('canvass', modern?'招揽系数':'首关智谋')}`),
    diplomacy('counterespionage', '劝敌太守自立'),
    scout(true),
    modern && section('俘虏交涉'),
    modern && entry('rescue', `换俘或赎回旧部 · 被俘 ${lost} 人`, {
      action: 'open-command', label: '换俘赎将', wide: true, highlight:lost, cost: `${rules.surrender.stamina} 体力`
    })
  ];
}

export function edictBook(game, city, group, options) {
  const current=reminders(game,city);
  const entries = actions(game, city, group, options, current).filter(Boolean).join('');
  const summary = resources(game, city, group).map(([label, value, unit = '']) =>
    `<div><dt>${ledgerMark(label)}${label}</dt><dd${value >= 100000 ? ' class="long"' : ''}>${fmt(value)}<small>${unit}</small></dd></div>`).join('');
  const {safe, filter='owned', backLabel='返回地图'}=options;
  const sequence=citySequence(game,filter);
  const next=sequence.length && (sequence.length>1 || !sequence.includes(city));
  return `<div class="command-overlay strategy-command-overlay"><section class="edict-book" role="dialog" aria-modal="true" aria-labelledby="command-title" data-chapter="${group}">
    <header class="task-head"><div class="task-banner">
      <h2 id="command-title" tabindex="-1">${safe(city.name)} · ${CHAPTERS[group]}${positionSeal(game,city)}</h2>
      <small>太守 ${safe(city.governor || '暂缺')} · 待命 ${game.availableCount(city.id)} 将</small>
    </div></header>
    <dl class="edict-resources">${summary}</dl>
    <div class="command-body edict-actions" data-command-menu="${city.id}-${group}">${entries}</div>
    <footer>
      ${cityCommandBar(game,city,group,current)}
      <div class="chapter-steps" role="group" aria-label="切换己方城池，当前${cityFilters[filter]}">
        <button class="ink-key" data-action="filter-city" aria-haspopup="dialog">${ledgerMark('换城')}换城</button>
        <button class="ink-key" data-action="step-city" data-id="1" ${next?'':'disabled'}>下一城${filter!=='owned'?`<small>${cityFilters[filter]}</small>`:''}</button>
        <button class="ink-key campaign-primary-key task-back" data-action="close-command" aria-label="${safe(backLabel)}">
          <span class="campaign-key-copy">${backLabel==='返回地图'?'回地图':safe(backLabel)}</span>
        </button>
      </div>
    </footer>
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
  const byOfficer = type === 'farm' || type === 'trade';
  const gain = high => {
    if (reason) return 0;
    const value = byOfficer
      ? people.reduce((sum, person) => sum + game.developmentGain(person, high ? 5 : 2), 0)
      : people.reduce((total,p)=>total+(high?4:1)+(type==='govern'?game.localBenefit(city,'disaster'):0)+(game.state.ruleset==='baye2'?administrationBonus(p):0),0);
    return Math.max(0, Math.min(value, limit - current));
  };
  const min = gain(false), max = gain(true);
  const ratio = value => Math.max(0, Math.min(100, 100 * value / Math.max(1, limit)));
  let preview = `预计增加 ${fmt(min)}${max > min ? '～' + fmt(max) : ''}`;
  if (people.length && reason) preview = `本城现有 ${fmt(city.money)} 金`;
  else if (!people.length) preview = byOfficer ? '按单将预计收益排列' : '选择武将预估增幅';
  else if (type === 'govern' && current === limit && (city.calamity || city.famine)) preview = '可解除本城灾情';
  else if (type === 'patrol' && current === limit) preview = `人口增加 ${fmt(Math.min(people.length * 100, city.populationLimit - city.population))}`;
  return `<section class="edict-development" aria-label="${name}预计变化">
    <div><strong>${name} <b>${fmt(current)}</b> <small>/ ${fmt(limit)}</small></strong>
      <em>${preview}</em></div>
    <div class="edict-meter" aria-hidden="true"><i style="width:${ratio(current + max)}%"></i><i style="width:${ratio(current + min)}%"></i><i style="width:${ratio(current)}%"></i></div>
  </section>`;
}
