import { generalCombatScore } from '../game/OfficerRosterOrder.js';
import { commandOf, administrationBonus } from '../game/Cultivation.js';
import { convoyRoute } from '../game/Convoy.js';
import { checkLead, leads } from '../game/Discovery.js';

// Removing a patron can leave a selected helper who cannot take over. Keep
// that selection and put the next eligible sponsor in the vacant first slot.
export function needsInvestigator(game,draft){
  if(!draft.selectedIds.length)return true;
  const city=game.city(draft.cityId);
  const lead=leads(city).find(l=>l.id===draft.targetId);
  const actor=city.generals.find(p=>p.id===draft.selectedIds[0]);
  return !!checkLead(game,city,lead,actor);
}

// Only estimate actual charges. issueOrders still requires funds for every selection.
export function maxExecutingCount(game, { type, cityId, selectedIds }) {
  const count = selectedIds.length;
  if (!count || !['farm','trade','govern','patrol'].includes(type)) return count;
  const city = game.city(cityId);
  if (type === 'govern' || type === 'patrol') {
    const govern=type==='govern', selected=new Set(selectedIds);
    const minimum=1+(govern?game.localBenefit(city,'disaster'):0);
    let remaining=100-(govern?city.disaster:city.loyalty), executed=0;
    const required=govern ? Number(!!(city.calamity || city.famine)) : Math.ceil((city.populationLimit-city.population)/100);
    for(const {general} of game.rankedGenerals(cityId,type)){
      if(remaining<=0 && executed>=required)break;
      if(!selected.has(general.id))continue;
      remaining-=minimum+(game.state.ruleset==='baye2'?administrationBonus(general):0);
      executed++;
    }
    return executed;
  }
  // Submission uses the engine's tie-breaks, not click order or roster name order.
  const field = type === 'farm' ? 'farming' : 'commerce';
  let room = city[field+'Limit'] - city[field], executed = 0;
  const selected = new Set(selectedIds);
  for (const { general } of game.rankedGenerals(cityId, type)) {
    if (room <= 0) break;
    if (!selected.has(general.id)) continue;
    room -= game.developmentGain(general, 2);
    executed++;
  }
  return executed;
}

// Draft-only filters. A recommendation appends one officer, never replaces a
// commander, an investigator or an envoy the player already picked.
export function nextOfficer(game, draft, ranked, limit, maxRecruitAmount, submitReason) {
  const { type, selectedIds, cityId } = draft;
  const city = game.city(cityId);
  const count = selectedIds.length + 1;
  if (count > limit) return { reason: '已选满' };
  const free = ranked.filter(row => row.available && !selectedIds.includes(row.general.id));
  if (!free.length) return { reason: ranked[0]?.blocked || '没有其他可用武将' };
  const eligible = free.filter(row => draft.includeFocus || !row.general.focus);
  if (!eligible.length) return { reason: '余下皆为重点将' };
  const inquiry=type==='investigate' && game.state.ruleset==='baye2';
  const needsMain=inquiry && needsInvestigator(game,draft);
  const assisting=inquiry && !needsMain;
  if(assisting){
    if(eligible[0].assistGain===0)return {reason:'协办不再增加进度'};
    // All assistants add the same progress. Preserve the strongest officers.
    eligible.sort((a,b)=>generalCombatScore(game,a.general)-generalCombatScore(game,b.general) ||
      b.general.stamina-a.general.stamina);
  }
  const candidate = eligible.find(row => !needsMain || row.score > 0);
  if (!candidate) return { reason: '暂无可推荐的主办' };
  if (['alienate','canvass','counterespionage','induce'].includes(type) && candidate.score === 0)
    return { reason: candidate.reason || '暂无合适使者' };
  const preview = { ...draft, selectedIds: needsMain?[candidate.general.id,...selectedIds]:[...selectedIds,candidate.general.id] };
  if (maxExecutingCount(game, preview) < count) return { reason: '预计已达上限' };
  if(type==='recruit' && draft.recruitTotal!=null) {
    if(draft.recruitTotal>maxRecruitAmount(city,limit)) return {reason:'征兵超限'};
    if(count<limit) return {person:candidate.general};
  } else if (type === 'recruit') {
    const max = maxRecruitAmount(city, count);
    preview.recruitAmount = draft.recruitManual ? Math.min(draft.recruitAmount, max) : max;
  }
  const reason = submitReason(game, preview);
  return reason ? { reason } : { person: candidate.general };
}

export function rosterControls(draft, next, safe) {
  const note = next.person ? `推荐：${next.person.name}` : next.reason;
  const toggle = (action, label, on) =>
    `<button type="button" data-action="${action}" aria-pressed="${!!on}">${label}</button>`;
  return `<div class="order-roster-tools">
    ${toggle('roster-ready','仅待命',draft.readyOnly)}
    ${toggle('roster-reserve','预留重点将',!draft.includeFocus)}
    <button type="button" data-action="roster-next" ${next.person ? `data-id="${safe(next.person.id)}"` : 'disabled'}>推荐一将</button>
  </div><p class="order-roster-tip">${safe(note)}${next.person ? ' · 每次一将' : ''} · 预留只影响推荐</p>`;
}

export function orderMetric(game, draft, row, hint) {
  const { general: g, available, reason, score } = row;
  if (!available) return reason || '当前不可选';
  const { type, cityId, targetId } = draft;
  const city = game.city(cityId);
  const stamina = `体 ${g.stamina}`;
  const combat = `综合 ${generalCombatScore(game, g)}`;
  const iq = `智 ${game.intelligence(g)}`;
  const envoy = () => game.state.ruleset==='baye2' ? '交涉 '+game.persuasion(g) : iq;
  switch (type) {
    case 'govern': case 'patrol': {
      if(game.state.ruleset!=='baye2')break;
      const bonus=administrationBonus(g)+(type==='govern'?game.localBenefit(city,'disaster'):0);
      return `统 ${commandOf(g)}　${stamina}　${type==='govern'?'防灾':'民忠'} +${1+bonus}～${4+bonus}`;
    }
    case 'farm':
    case 'trade': {
      const field = type === 'farm' ? 'farming' : 'commerce';
      const room = Math.max(0, city[field+'Limit'] - city[field]);
      const gain = n => Math.min(room, game.developmentGain(g,n));
      const low = gain(2), high = gain(5);
      const ability = iq;
      return `${ability}　${stamina}　预计 +${low}${high > low ? '～'+high : ''}`;
    }
    case 'battle': return `兵 ${g.troops}　${combat}　${stamina}`;
    case 'move': return `兵 ${g.troops}　${combat}`;
    case 'search': return game.state.ruleset==='baye2'?`${reason}　${stamina}`:`${iq}　${stamina}`;
    case 'investigate': return `${row.talent?envoy():iq}　${stamina}　${reason}`;
    case 'scout': return `${iq}　${stamina}　${combat}`;
    case 'transport': {
      if (game.state.ruleset !== 'baye2') break;
      const route = convoyRoute(game, cityId, targetId, g);
      return `统 ${commandOf(g)}　${stamina}　${route ? `遇劫 ${route.risk}%` : '道路不通'}`;
    }
    case 'surrender': {
      const captive = city.generals.find(p => p.id === targetId && p.status === 'captive');
      return `${envoy()}　${stamina}　招降 ${captive ? game.surrenderChance(g,captive)+'%' : '未知'}`;
    }
    case 'alienate':
      if(hint?.includes('情报不足'))return `${envoy()}　${stamina}　情报不足`;
      if(game.state.ruleset==='baye2')return reason;
      return `${iq}　${stamina}　成功率 ${score}%`;
    case 'canvass':
    case 'counterespionage': case 'induce': {
      if(hint!=='按预计成功率')return `${envoy()}　${stamina}　情报不足`;
      const chance=score>0 && score<1?'成功率低于 1%':`成功率 ${score}%`;
      return `${envoy()}　${stamina}　${row.projected?'前令后':''}${chance}`;
    }
    case 'raid': return `武智 ${score}　金 +${score*2}　粮 +${score*5}`;
  }
  return `${stamina}　${combat}`;
}

// Keep the shared portrait, gear fallback, level, arm and selection mark.
export function orderRow(html, metric, general, position, safe, source='') {
  const stats = '<span class="officer-roster-stats">';
  const number = position > 0 ? `<b class="order-roster-index">${position}</b>` : '';
  const focus = general.focus ? '<span class="order-roster-focus">重点</span>' : '';
  const record=source?`<span class="envoy-source">${safe(source)}</span>`:'';
  return html.replace(stats, () => `${stats}${record}<span class="order-roster-metric">${safe(metric)}</span>${number}${focus}`);
}
