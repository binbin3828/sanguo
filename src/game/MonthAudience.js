import { playButtonSound } from './InterfaceAudio.js?v=20261211-skill-wagang-heal';
import { chooseDialogue, DISASTER_DIALOGUE, OFFICER_DIALOGUE } from './OfficerDialogue.js';

const valley = 'scenarios/225.webp';
const fort = 'dispatch/tent.webp';
const army = 'dispatch/campaign.webp';
const artRoot = './src/assets/images/';
const officerPortraits = new Set(['糜竺', '太史慈', '关羽']);
const autoplayKey = 'sanguo-baye-month-autoplay';
let autoplayPreference = false;

function monthAutoplay() {
  try { return localStorage.getItem(autoplayKey) === '1'; }
  catch { return autoplayPreference; }
}

function rememberMonthAutoplay(enabled) {
  autoplayPreference = enabled;
  try { localStorage.setItem(autoplayKey, enabled ? '1' : '0'); }
  catch { /* Keep the preference for the current session. */ }
}

const orderLandscapes = { search: valley, investigate: valley, move: valley, transport: valley, raid: army };
export function monthDisasters(world) {
  return (world.events || []).filter(event => event.type === 'calamity' || event.type === 'famine');
}

export function monthWorldEvents(world) {
  return (world.events || []).filter(event => {
    if (event.playerBattle) return false;
    if (event.type === 'diplomacy' || event.type === 'military') return true;
    if (event.type !== 'capture') return false;
    const text = event.text || '';
    if (event.ruler === world.ruler && event.ruler && text.startsWith(event.ruler + '进驻')) return false;
    // Older saves also archived player battle capture notices.
    if (event.ruler && text.startsWith(event.ruler + '攻占')) {
      return !/^(?:[^。：]+。|[^。：]+：我军粮草耗尽，守城失利。)$/.test(text.slice(event.ruler.length + 2));
    }
    return true;
  });
}

function orderResult(report) {
  const detail = report.resultDetail || {};
  const metrics = [...(detail.metrics || []), ...(detail.impacts || [])];
  if (report.type === 'search' && report.result && detail.label === '寻得物资') {
    return { line: [report.result, detail.summary].filter(Boolean).join(''), metrics: [] };
  }
  if ((detail.summary || (!report.result && detail.label)) && metrics.length && !detail.fullText) {
    const outcome = ['battle', '守城'].includes(report.type) ? detail.label : '';
    return { line: [outcome, detail.summary || detail.label].filter(Boolean).join(' · '), metrics };
  }
  return { line: report.result || detail.summary || detail.label || '暂无结算结果。', metrics: report.result ? [] : metrics };
}

export function raidReportDetail(report) {
  const detail = report.resultDetail;
  if (detail?.metrics?.length && detail.impacts?.length) return detail;
  const fields = /^获得\s*([\d,]+)\s*金、\s*([\d,]+)\s*粮；\s*民忠\s*([\d,]+)\s*→\s*([\d,]+)，\s*农业\s*([\d,]+)\s*→\s*([\d,]+)，\s*商业\s*([\d,]+)\s*→\s*([\d,]+)。$/.exec(report.result);
  if (!fields) return null;
  const [money, food, loyalty, newLoyalty, farming, newFarming, commerce, newCommerce] =
    fields.slice(1).map(value => Number(value.replaceAll(',', '')));
  return { status: 'warning', label: '城池受损',
    metrics: [{ label: '入库金钱', value: money }, { label: '入库粮草', value: food }],
    impacts: [{ label: '民忠', before: loyalty, value: newLoyalty }, { label: '农业', before: farming, value: newFarming },
      { label: '商业', before: commerce, value: newCommerce }] };
}

function renderOrderLine(element, line, name) {
  const quantity = /\d[\d,]*(?:\s*[→/＋-]\s*\d[\d,]*)?(?:\s*(?:后备兵|座城池|点体力|回合|[金粮兵名人石]))?/;
  const escapedName = name?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(escapedName ? escapedName + '|' + quantity.source : quantity.source, 'g');
  element.replaceChildren();
  let start = 0;
  for (const match of line.matchAll(pattern)) {
    const value = document.createElement('strong');
    value.className = 'aud-highlight';
    value.textContent = match[0];
    const change = /^([\d,]+)\s*→\s*([\d,]+)/.exec(match[0]);
    if (change && Number(change[2].replaceAll(',', '')) < Number(change[1].replaceAll(',', ''))) value.dataset.loss = '';
    element.append(line.slice(start, match.index), value);
    start = match.index + match[0].length;
  }
  element.append(line.slice(start));
}

function renderOrderMetrics(element, metrics) {
  element.hidden = !metrics.length;
  element.replaceChildren(...metrics.map(({ label, before, value, unit }) => {
    const item = document.createElement('span');
    const amount = document.createElement('span');
    const range = before == null ? '' : before + ' → ';
    renderOrderLine(amount, range + value + (unit || ''));
    item.append(label + ' ', amount);
    return item;
  }));
}

function renderRaid(gains, impacts, detail) {
  gains.replaceChildren('缴获 ');
  for (const [index, { label, value, unit }] of detail.metrics.entries()) {
    const resource = document.createElement('strong');
    resource.className = 'aud-highlight';
    const resourceUnit = label === '入库粮草' ? '粮食' : unit || '金';
    resource.textContent = value.toLocaleString('zh-CN') + ' ' + resourceUnit;
    if (index) gains.append('，');
    gains.append(resource);
  }
  gains.append('。');
  const losses = detail.impacts.filter(({ before, value }) => value < before).map(({ label }) => label);
  impacts.hidden = !losses.length;
  impacts.textContent = losses.length ? '城池' + losses.join('、') + '大幅受损。' : '';
}

function orderHeadline(report, kind, destination) {
  const detail = report.resultDetail || {};
  const text = report.result || '';
  const summary = detail.summary || text;
  const cancelled = ['cancelled', 'skipped'].includes(detail.status);
  const succeeded = legacyPattern => detail.status ? detail.status === 'success' : legacyPattern.test(text);
  switch (report.type) {
    case 'search': {
      if (cancelled) return '寻访中止';
      if (detail.label === '访得线索') return detail.label;
      if (detail.status === 'empty' || text === '寻访未有所获。') return '寻访无果';
      if (detail.status === 'lead' || text.startsWith('打听到')) return detail.dialogue ? '尚未招入' : '打听到线索';
      if (detail.joinedName || /^寻得.+，已招入麾下。/.test(text)) return '寻得贤才';
      if (detail.label === '寻得道具' || /已入.+道具库/.test(text)) return '寻得道具';
      if (detail.metrics?.some(m => m.label === '寻得金钱') || /^寻得\s*[\d,]+\s*金/.test(text)) return '寻得金钱';
      if (detail.metrics?.some(m => m.label === '寻得粮草') || /^寻得\s*[\d,]+\s*粮/.test(text)) return '寻得粮草';
      return detail.label || '寻访回报';
    }
    case 'investigate':
      return cancelled ? '追查中止' : detail.itemName ? '寻得' + detail.itemName : detail.label || '追查回报';
    case 'transport':
      if (succeeded(/^(抵达|物资已送达)/)) return '物资送达';
      if (detail.label === '途中遇劫' || /途中遭劫/.test(text)) return '途中遭劫';
      return '输送中止';
    case 'move': {
      if (cancelled) return '移动中止';
      const rerouted = /改往([^。]+)。(?:随行|$)/.exec(summary);
      if (rerouted) return '改赴' + rerouted[1];
      const arrived = /^已抵达([^。]+)。(?:随行|$)/.exec(summary);
      if (arrived?.[1] || (detail.status === 'success' && destination)) return '已抵达' + (arrived?.[1] || destination);
      return detail.status === 'success' ? '已抵达' : '移动中止';
    }
    case 'raid':
      return cancelled || detail.status === 'failure' || text.includes('而中断') ? '掠夺中止' : '掠得金粮';
    case 'alienate':
      return succeeded(/^离间成功/) ? '离间成功' : '离间失败';
    case 'canvass': {
      if (!succeeded(/^招揽成功/)) return '招揽失败';
      const name = detail.joinedName || /^招揽成功：(.+?)离开/.exec(text)?.[1];
      return name ? name + '来投' : '招揽成功';
    }
    case 'surrender': {
      if (cancelled) return '招降中止';
      const name = detail.joinedName || /^(.+)接受招降，/.exec(text)?.[1];
      return succeeded(/接受招降，/) ? (name ? name + '归降' : '招降成功') : '招降失败';
    }
    case 'counterespionage': {
      if (!succeeded(/^策反成功/)) return '策反失败';
      const name = /^策反成功：(.+?)反叛/.exec(text)?.[1];
      return name ? name + '自立' : '太守自立';
    }
    case 'induce':
      return succeeded(/接受劝降，/) ? '劝降成功' : '劝降失败';
    case 'battle': {
      if (cancelled || /出征.*中止/.test(text)) return '出征中止';
      const deployed = /^已(增援|进驻(?:无主城池)?)([^。]+)。/.exec(summary);
      if (deployed) return (deployed[1] === '增援' ? '增援' : '进驻') + deployed[2];
      return detail.label || /^(攻城获胜|攻城失利|已撤军)/.exec(text)?.[1] || '出征回报';
    }
    case '守城':
      return detail.label || /^(守城成功|城池失守|已撤军)/.exec(text)?.[1] || '守城回报';
    default:
      return detail.label || kind + '回报';
  }
}

function orderShots(report, game, orderLabel, variation) {
  const detail = report.resultDetail || {};
  const kind = orderLabel(report.type);
  const land = orderLandscapes[report.type] || fort;
  const city = report.cityId == null ? '' : game.city(report.cityId)?.name || '';
  const destination = report.destinationId == null ? '' : game.city(report.destinationId)?.name || '';
  const redirected = report.type === 'move' && detail.status !== 'success';
  const place = !redirected && destination ? destination : city;
  const title = orderHeadline(report, kind, destination);
  const { line, metrics } = orderResult(report);
  const found = report.type === 'search' ? /^(?:寻得([^，。]+)，|打听到([^，。]+)在本城)/.exec(line) : null;
  const recruited = ['canvass', 'surrender'].includes(report.type) &&
    (detail.status ? detail.status === 'success' : /^(?:招揽成功：|.+接受招降，)/.test(report.result || ''));
  const importantResult = recruited || report.type === 'search' && ['寻得道具', '寻得贤才', '访得线索'].includes(title)
    || report.type === 'investigate' && detail.status === 'success';
  const shot = { title, land, place, kind, category: '武将回报', speaker: report.personName || '传令官',
    personId: report.personId, line, metrics, importantResult, result: detail.nextStep || '', highlight: detail.joinedName || detail.itemName || found?.[1] || found?.[2],
    raid: report.type === 'raid' ? raidReportDetail(report) : null };
  if (report.type === 'search' && detail.reply?.line) {
    const reply = { ...shot, speaker: detail.reply.name, personId: null, line: detail.reply.line, result: line,
      importantResult: !detail.dialogue || importantResult };
    return detail.dialogue ? [{ ...shot, line: detail.dialogue }, reply] : [reply];
  }
  if (report.type === 'surrender' && detail.dialogue && detail.reply?.line) {
    return [
      { ...shot, line: detail.dialogue, metrics: [] },
      { ...shot, speaker: detail.reply.name, personId: null, line: detail.reply.line, result: line }
    ];
  }
  if (['canvass', 'surrender'].includes(report.type) && detail.joinedName && detail.status === 'success') {
    return [
      { ...shot, line: '已与' + detail.joinedName + '谈妥。' },
      { ...shot, speaker: detail.joinedName, personId: null, line: detail.reply?.line || chooseDialogue(OFFICER_DIALOGUE.join, variation) }
    ];
  }
  if (report.type === 'transport' && title === '物资送达') shot.land = 'dispatch/wharf.webp';
  return [shot];
}

function worldBulletin(event, game) {
  const place = event.cityId == null ? '' : game.city(event.cityId)?.name || '';
  const diplomatic = event.type === 'diplomacy';
  const shot = { place, category: '天下纪事', kind: diplomatic ? '外交动向' : '军事动向',
    land: diplomatic ? 'dispatch/envoys.webp' : army };
  let text = event.text?.trim() || '';
  if (diplomatic) {
    const prefix = event.ruler + ' · ';
    if (text.startsWith(prefix)) text = text.slice(prefix.length);
    text = text.replace(/^(离间|招揽|策反)成功：/, '');
    const surrender = /^(.+)接受劝降，(.+)归顺([^。]+)。$/.exec(text);
    if (surrender) {
      const [, surrendering, terms, victor] = surrender;
      return { ...shot, title: surrendering + '归顺' + victor, result: terms + '一并归顺。' };
    }
    const recruited = /^(.+)离开(.+)，加入(.+)，忠诚 (\d+)。$/.exec(text);
    if (recruited) return { ...shot, title: recruited[1] + '加入' + recruited[3],
      result: '原属' + recruited[2] + '，忠诚 ' + recruited[4] + '。' };
    const breakaway = /^(.+)反叛(.+)，在(.+)自立。(.+)$/.exec(text);
    if (breakaway) return { ...shot, title: breakaway[1] + '在' + breakaway[3] + '自立',
      result: '原属' + breakaway[2] + '。' + breakaway[4] };
  } else {
    const captured = /^(.+)从(.+)出兵，夺取(.+)（原属(.+)）。$/.exec(text);
    if (captured) {
      const [, attacker, source, target, defender] = captured;
      return { ...shot, title: attacker + '夺取' + target, result: '从' + source + '出兵，城池原属' + defender + '。' };
    }
    const defended = /^(.+守住[^，]+)，(.+)。$/.exec(text);
    if (defended) return { ...shot, title: defended[1], result: defended[2] + '。' };
  }
  const [title, ...sentences] = text.split('。');
  return { ...shot, title: title || shot.kind, result: sentences.join('。').trim() };
}

function disasterShot(event, game, variation) {
  const place = event.cityId == null ? '' : game.city(event.cityId)?.name || '';
  const result = event.text || '';
  const calamity = event.calamity || (event.type === 'famine' ? 'famine' : '');
  const flood = calamity === 'flood' || result.includes('水灾');
  const drought = calamity === 'drought' || result.includes('旱灾');
  const uprising = calamity === 'rebellion' || result.includes('暴动');
  const kind = flood ? '水灾' : drought ? '旱灾' : uprising ? '暴动' : calamity === 'famine' ? '饥荒' : '灾情';
  const landscape = { 水灾:'dispatch/flood.webp', 旱灾:'dispatch/dry-fields.webp', 饥荒:'dispatch/dry-fields.webp', 暴动:'dispatch/market-unrest.webp' };
  return { place, result, category: '城池灾情', kind, title:place + (flood ? '水急' : kind), land:landscape[kind] || valley, seal:'灾', rain:flood,
    speaker:event.governor || '报信使', role:place + (event.governor ? '太守' : '来使'),
    line: chooseDialogue(DISASTER_DIALOGUE[kind], variation) };
}

export function monthAudienceEntries(world, game, orderLabel) {
  const month = Number(world.month) || 0;
  const reports = (world.reports || []).map((report, index) => orderShots(report, game, orderLabel, month + index));
  return [...reports, ...monthDisasters(world).map((event, index) => [disasterShot(event, game, month + index)]),
    ...monthWorldEvents(world).map(event => [worldBulletin(event, game)])];
}

export function monthAudienceDialog() {
  const stage = `<div class="aud-stage"><img class="aud-land" alt="">
    <div class="aud-scene-text"><div class="aud-kicker"></div><h3 class="aud-subject"></h3></div></div>`;
  return `<dialog class="dispatch-report month-dispatch" aria-labelledby="audience-heading">
    <header class="aud-heading"><h2 id="audience-heading" tabindex="-1" autofocus></h2><small class="aud-period"></small></header>
    <div class="aud-pages">
      <article class="aud-bulletin" aria-live="polite" aria-atomic="true" hidden>
        ${stage}
        <p class="aud-bulletin-detail"></p>
      </article>
      <div class="aud-story">
        ${stage}
        <div class="aud-body" aria-live="polite" aria-atomic="true">
          <div class="aud-dialogue"><span class="aud-portrait" aria-hidden="true" hidden><img class="aud-face" alt="" hidden><span class="aud-order-face"></span></span><div class="aud-line"><div class="aud-signature"><em class="aud-speaker"></em><span class="aud-role"></span></div><p class="aud-quote"></p>
            <div class="aud-order-metrics" hidden></div><p class="aud-raid-gains" hidden></p><p class="aud-raid-impact" hidden></p>
          </div></div>
          <div class="aud-receipt"><span class="aud-seal"></span><span class="aud-result"></span></div>
        </div>
      </div>
    </div>
    <footer class="aud-controls"><button type="button" class="aud-rewind" data-month-previous data-action="previous-world-report" aria-label="上一幕">‹</button>
      <button type="button" class="aud-auto" data-action="toggle-world-playback" aria-pressed="false">连播</button><span class="aud-count" data-month-position></span><button type="button" class="aud-next" data-month-next></button></footer>
  </dialog>`;
}

export function mountMonthAudience(dialog, { world, game, orderLabel, catalog, renderPortrait, history, onClose, resume }) {
  const entries = monthAudienceEntries(world, game, orderLabel);
  const scenes = entries.flatMap((entry, entryIndex) => entry.map((shot, part) => ({
    ...shot, entryIndex,
    count:(entryIndex+1) + ' / ' + entries.length + ' 件' + (entry.length === 2 ? (part ? ' · 下' : ' · 上') : '')
  })));
  if (!scenes.length) scenes.push({ title:'本月无事', speaker:'主簿', role:'行营', land:fort, seal:'报', category:'月末回报', kind:'',
    line:'主公，本月各城来文已清点完毕。', result:'本月没有新的武将回报或天下纪事。', count:'' });
  const q = (name, scope = dialog) => scope.querySelector('.aud-' + name);
  const prev = q('rewind'), auto = q('auto'), next = q('next');
  const story = q('story'), bulletinPage = q('bulletin');
  const painted = new Set([...catalog.scenarios.flatMap(scenario => scenario.rulers), ...officerPortraits]);
  const scenario = catalog.scenarios[game.state.scenarioId];
  const officers = [...game.cities.flatMap(city => city.generals),
    ...(scenario?.cities.flatMap(city => city.generals) || []),
    ...(scenario?.arrivals.map(({ general }) => general) || [])];
  q('period').textContent = world.year + ' 年 ' + world.month + ' 月';
  const heading = q('heading').querySelector('h2');
  const same = resume?.world === world;
  let index = same ? Math.min(resume.index, scenes.length-1) : 0;
  let timer, running = same ? resume.running : !history && monthAutoplay();
  function updateAutoplayButton() {
    auto.textContent = running ? '暂停' : '连播';
    auto.setAttribute('aria-pressed', String(running));
  }
  function show(animate) {
    clearTimeout(timer);
    const s = scenes[index], last = index === scenes.length-1;
    heading.textContent = s.category;
    q('pages').scrollTop = 0;
    const bulletin = s.category === '天下纪事';
    bulletinPage.hidden = !bulletin;
    story.hidden = bulletin;
    const page = bulletin ? bulletinPage : story;
    const land = q('land', page), subject = q('subject', page);
    land.src = artRoot + s.land;
    q('kicker', page).textContent = [!bulletin && s.kind === s.title ? '' : s.kind, s.place].filter(Boolean).join('　/　');
    subject.textContent = s.title;
    const orderReport = s.category === '武将回报';
    const officer = orderReport
      ? (s.personId == null ? null : officers.find(person => person.id === s.personId)) ||
        officers.find(person => person.name === s.speaker)
      : null;
    const hasPortrait = !bulletin && !orderReport && painted.has(s.speaker);
    q('portrait').hidden = !hasPortrait && !orderReport;
    const face = q('face');
    const orderFace = q('order-face');
    orderFace.innerHTML = officer ? renderPortrait(officer, officer.owner === game.player ? 'player' : 'enemy') : '';
    face.hidden = !hasPortrait;
    if (hasPortrait) face.src = artRoot + 'rulers/' + encodeURIComponent(s.speaker) + '.webp';
    else face.removeAttribute('src');
    if (bulletin) {
      q('bulletin-detail').textContent = s.result;
      q('bulletin-detail').hidden = !s.result;
    } else {
      q('speaker').textContent = s.speaker;
      q('role').textContent = s.role || '';
      q('role').hidden = !s.role;
      q('quote').hidden = !!s.raid;
      q('raid-gains').hidden = !s.raid;
      renderOrderMetrics(q('order-metrics'), s.raid ? [] : s.metrics || []);
      if (s.raid) {
        renderRaid(q('raid-gains'), q('raid-impact'), s.raid);
      } else {
        q('raid-impact').hidden = true;
        if (s.category === '武将回报') renderOrderLine(q('quote'), s.line, s.highlight);
        else q('quote').textContent = s.line;
      }
      q('seal').textContent = s.seal || '';
      q('result').textContent = s.result;
      q('receipt').hidden = !s.result;
    }
    q('count').textContent = s.count;
    dialog.dataset.weather = s.rain ? 'rain' : '';
    prev.disabled = index === 0;
    auto.disabled = last && history;
    if (last) next.textContent = history ? '返回军情' : '进入下月';
    else next.textContent = scenes[index+1].entryIndex === s.entryIndex ? '听他答话 →' : '下一件 →';
    next.dataset.action = last ? 'close-world-report' : 'next-world-report';
    if (last && history) running = false;
    updateAutoplayButton();
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const enter = (node, frames, duration, delay=0) => {
        node.getAnimations().forEach(a => a.cancel());
        node.animate(frames, {duration, delay, easing:'ease-out', fill:'backwards'});
      };
      if (bulletin) {
        enter(subject, [{opacity:.4,transform:'translateY(3px)'},{opacity:1,transform:'none'}], 180);
      } else {
        enter(land, [{transform:'scale(1.035)'},{transform:'none'}], 650);
        if (hasPortrait || officer) enter(officer ? orderFace : face, [{opacity:.15,transform:'translateX(15px)'},{opacity:1,transform:'none'}], 270);
        enter(q('line'), [{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}], 220, 60);
        enter(q('seal'), [{opacity:0,transform:'scale(1.3) rotate(-7deg)'},{opacity:1,transform:'none'}], 210, 150);
      }
    }
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    if (!running || document.hidden) return;
    const shot = scenes[index];
    const characters = (shot.line || shot.title).length + shot.result.length;
    const delay = shot.importantResult ? 2200 : Math.min(1800, Math.max(1200, characters * 45));
    timer = setTimeout(advance, delay);
  }
  function advance() {
    if (index === scenes.length-1) { onClose(); return; }
    index++;
    show(true);
  }
  prev.onclick = event => {
    event.stopPropagation(); playButtonSound(prev);
    index--; show(true);
  };
  next.onclick = event => {
    event.stopPropagation();
    playButtonSound(next);
    advance();
  };
  auto.onclick = event => {
    event.stopPropagation();
    playButtonSound(auto);
    running = !running;
    rememberMonthAutoplay(running);
    updateAutoplayButton();
    schedule();
  };
  document.addEventListener('visibilitychange', schedule);
  dialog.addEventListener('cancel', event => { event.preventDefault(); if (history) onClose(); });
  show(false);
  return () => {
    const state = { world, index, running };
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', schedule);
    return state;
  };
}
