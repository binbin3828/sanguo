import { scoutTranscript } from '../game/ScoutIntel.js';

// A city ledger shows only this month's issued orders. A scout's findings
// must describe the visit, even if the target's garrison has since moved.
export function scoutRecord(order, game) {
  if (order.scoutIntel) return order.scoutIntel;
  // Older saves kept the city's most recent sighting and the order's own
  // transcript. Only reuse the roster if the two still agree.
  const target = game.city(order.targetId);
  const record = target && game.currentCityIntel(target);
  return record && scoutTranscript(target.name, record) === order.result ? record : null;
}

function outcome(order, intel, fmt) {
  const detail = order.resultDetail || {};
  const first = detail.metrics?.[0];
  if (order.type === 'scout') {
    const troops = intel?.totalTroops ?? first?.value;
    return Number.isFinite(troops) ? '守军 ' + fmt(troops) : '查看侦报';
  }
  if (!order.resolved) return order.type === 'battle' ? '出征中' : '月末结算';
  if (detail.status === 'failure') return '未成';
  if (detail.status === 'skipped') return '未执行';
  if (first && Number.isFinite(first.before)) {
    const diff = first.value - first.before;
    return first.label + ' ' + (diff > 0 ? '+' : '') + fmt(diff);
  }
  if (order.type === 'recruit') return '+' + fmt(order.amount) + ' 兵';
  if (order.type === 'exchange' && first) return first.label.slice(0,2) + ' ' + fmt(first.value) + ' 粮';
  if (order.type === 'surrender' && detail.status === 'success') return '已归降';
  return '已办妥';
}

function intelligence(intel, target, {safe, fmt, renderDefender}) {
  const facts = [
    ['守军', intel.totalTroops], ['后备兵', intel.troops], ['金钱', intel.money], ['粮草', intel.food],
    ['农业', intel.farming], ['商业', intel.commerce], ['民忠', intel.loyalty], ['防灾', intel.disaster]
  ];
  return `<div class="ledger-scout">
    <div class="ledger-place"><strong>${safe(target)} · ${safe(intel.owner || '无主')}</strong><span>太守 ${safe(intel.governor || '无')}</span><span>人口 ${fmt(intel.population)}</span></div>
    <dl class="ledger-numbers">${facts.map(([k,v]) => `<div><dt>${k}</dt><dd>${fmt(v)}</dd></div>`).join('')}</dl>
    <div class="officer-roster" role="group" aria-label="侦察时守将">
      <div class="officer-roster-heading"><strong>守将 ${intel.defenders.length} 人</strong><span>侦察时记录</span></div>
      ${intel.defenders.map(renderDefender).join('')}
    </div>
  </div>`;
}

export function marchingOrders(game,city) {
  return game.orders.filter(o=>o.type==='battle' && !o.resolved && !o.ai && o.cityId===city.id);
}

export function cityOrderBook(game, city, view) {
  const {safe, fmt, reportTypeLabel, marchesOnly} = view;
  const orders = marchesOnly ? marchingOrders(game,city) : game.orders.filter(o => o.cityId === city.id && !o.ai);
  if (!orders.length) return '';
  const rows = orders.map(order => {
    const scout = order.type === 'scout';
    const intel = scout ? scoutRecord(order, game) : null;
    const destination = ['scout','battle','transport','move'].includes(order.type)
      ? game.city(order.targetId)?.name : order.targetName || order.resultDetail?.reply?.name;
    const name = order.personIds?.length > 1
      ? String(order.personName || '主将').split('、')[0] + '等' + order.personIds.length + '将' : order.personName;
    const action = reportTypeLabel(order.type) + (destination ? ' ' + destination : '');
    const supplies = order.type === 'battle' && !order.resolved && Number.isFinite(order.cargo?.food)
      ? `<small>军粮 ${fmt(order.cargo.food)}</small>` : '';
    const summary = `<strong>${safe(name)}</strong><span>${safe(action)}${supplies}</span>
      <b>${safe(outcome(order, intel, fmt))}</b>`;
    if (!order.result && !intel) return `<div class="ledger-line">${summary}</div>`;
    const lines = [order.personIds?.length > 1 ? order.personName : '', order.result].filter(Boolean);
    const body = intel ? intelligence(intel, destination, view) :
      `<p class="ledger-note">${safe(lines.join('\n')).replaceAll('、','、<wbr>')}</p>`;
    return `<details class="ledger-entry"><summary class="ledger-line">${summary}</summary>${body}</details>`;
  });
  const title=marchesOnly?'出征中':'本月政令';
  return `<section class="city-ledger" aria-label="${title}">
    <div class="officer-roster-heading"><strong>${title}</strong><span>${orders.length} ${marchesOnly?'路':'道'}</span></div>
    ${rows.join('')}
  </section>`;
}
