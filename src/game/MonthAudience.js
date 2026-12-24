import { backCaption, mapBackCaption } from '../jade/page.js';
import { playButtonSound, playRewardSound } from './InterfaceAudio.js?v=20261213-shanhe';
import { chooseDialogue, DISASTER_DIALOGUE } from './OfficerDialogue.js';

import {storyShots,validMemories} from './BondStories.js';
import { tellOrders } from '../jade/orderStories.js';
import { itemPicture } from '../jade/art.js';
import { officerLevel } from '../jade/officerLevel.js';

const valley = 'scenarios/225.webp';
const fort = 'dispatch/tent.webp';
const army = 'dispatch/campaign.webp';
const autoplayKey = 'sanguo-baye2-month-autoplay';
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

export function monthDisasters(world, player) {
  // Ownership at settlement survives conquest and succession. Early archives
  // omitted world.ruler; only calamities were already player-only at source.
  const ruler = world.ruler || player;
  return (world.events || []).filter(event => {
    if (event.type !== 'calamity' && event.type !== 'famine') return false;
    if (ruler && event.ruler) return event.ruler === ruler;
    return event.type === 'calamity';
  });
}

export function monthWorldEvents(world) {
  return (world.events || []).filter(event => {
    if (event.playerBattle) return false;
    if (event.type==='saga') return typeof event.title==='string'&&typeof event.text==='string';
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

function worldBulletin(event, game, ruler) {
  // These announcements are public, but their saved city is a ruler's
  // private posting, not the site of a publicly reported battle.
  const court = event.type==='diplomacy' && /接任.+继掌其余城池/.test(event.text) ||
    event.type==='military' && /年冬辞世。诸将共议继任/.test(event.text);
  const place = event.cityId == null || (court && event.ruler!==ruler) ? '' : game.city(event.cityId)?.name || '';
  if(event.type==='saga')return {place,category:'天下纪事',kind:'大事',land:fort,title:event.title,result:event.text};
  const diplomatic = event.type === 'diplomacy';
  const shot = { place, category: '天下纪事', kind: diplomatic ? '外交动向' : '军事动向',
    land: diplomatic ? 'dispatch/envoys.webp' : army };
  let text = event.text?.trim() || '';
  if (diplomatic) {
    if(event.alienatedId){
      return {...shot,title:'我方武将遭离间',result:text,alienatedId:event.alienatedId,cityId:event.cityId};
    }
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
  return { place, result, reward: 'unrest', category: '城池灾情', kind, title:place + (flood ? '水急' : kind), land:landscape[kind] || valley, rain:flood,
    speaker:event.governor || '报信使', role:place + (event.governor ? '太守' : '来使'),
    line: chooseDialogue(DISASTER_DIALOGUE[kind], variation) };
}

export function monthAudienceEntries(world, game, orderLabel, {history = false} = {}) {
  const month = Number(world.month) || 0;
  // Manual banquets are immediate. Only delegated banquets enter the monthly
  // queue. Keep their receipts and dialogue available when reading the archive.
  const orders = world.reports || [];
  const reports = tellOrders(history ? orders : orders.filter(r => r?.type !== '宴请'), game, orderLabel, month);
  const tuition=(world.events||[]).filter(e=>e.type==='tuition' && validMemories([e.memory]) && !e.memory.turn)
    .map(e=>storyShots(e.memory));
  return [...reports, ...tuition, ...monthDisasters(world, game.player).map((event, index) => [disasterShot(event, game, month + index)]),
    ...monthWorldEvents(world).map(event => [worldBulletin(event, game, world.ruler || game.player)])];
}

/** A report is read once and rendered as a short conversation, with a single set of controls. */
export function monthAudienceDialog() {
  return `<dialog class="dispatch-report month-dispatch story-scroll" aria-labelledby="audience-name" aria-describedby="audience-words">
    <div class="story-scene">
      <div class="story-view" aria-hidden="true"></div>
      <div class="story-caption"><span class="story-place"></span><time class="story-date"></time></div>
      <div class="story-bust" aria-hidden="true"></div>
      <div class="story-prop" aria-hidden="true"></div>
    </div>
    <div class="story-paper" aria-live="polite" aria-atomic="true">
      <h2 id="audience-name" class="story-name"></h2>
      <p id="audience-words" class="story-words"></p>
      <p class="story-result"></p>
      <div class="story-gains"></div>
      <details class="story-transcript" hidden><summary>查阅原文</summary><p></p></details>
    </div>
    <footer class="story-choices">
      <button type="button" class="aud-rewind" data-action="previous-world-report" data-month-previous aria-label="上一幕">‹</button>
      <span class="story-index" data-month-position></span>
      <button type="button" class="aud-auto" data-action="toggle-world-playback">连播</button>
      <button type="button" class="story-skip" data-action="skip-banquet" hidden>全部跳过</button>
      <button type="button" class="story-distribute" data-action="recruit-report-distribute" hidden>分配兵力</button>
      <button type="button" class="story-award" data-action="inquiry-award" data-world-award="true" hidden>去赏赐</button>
      <button type="button" class="aud-next" data-month-next autofocus></button>
    </footer>
  </dialog>`;
}

const settings = {
  farm:0, trade:1, govern:2, patrol:3, exchange:1,
  search:4, investigate:5, give:6, confiscate:5, treat:7, banquet:7, 宴请:7, 赏赐:6, 换装:6, 没收:5, 流放:12, 处斩:13, 守城:11,
  recruit:8, transport:9, canvass:10, induce:10, battle:11, raid:11,
  move:12, exile:12, release:12, surrender:13, execute:13, alienate:14, counterespionage:14
};
const plates = ['village','people','host','fate'];

function setView(view, shot) {
  const disaster = shot.category === '城池灾情';
  const tile = shot.type === 'search' && itemPicture(shot.highlight)
    ? 5 : settings[shot.kind] ?? settings[shot.type] ?? (shot.kind === '外交动向' ? 10 : shot.kind === '军事动向' ? 15 : 11);
  const sheet = plates[Math.floor(tile/4)];
  view.style.backgroundImage = 'url("' + (disaster ? './src/assets/images/' + shot.land : './src/assets/jade/scenes/' + sheet + '.webp') + '")';
  view.style.backgroundSize = disaster ? 'cover' : '201% 201%';
  view.style.backgroundPosition = disaster ? 'center' : (tile % 2 ? '100%' : '0') + ' ' + (tile & 2 ? '100%' : '0');
}

function writeLine(target, text, highlight) {
  const start = highlight ? text.indexOf(highlight) : -1;
  if (start < 0) { target.textContent = text; return; }
  const mark = document.createElement('strong');
  mark.textContent = highlight;
  target.replaceChildren(text.slice(0, start), mark, text.slice(start + highlight.length));
}

function writeMetrics(target, metrics) {
  const fmt = n => typeof n === 'number' ? n.toLocaleString('zh-CN') : n;
  target.hidden = !metrics.length;
  target.replaceChildren(...metrics.map(({label, before, value, unit}) => {
    const item = document.createElement('span');
    const valueText = document.createElement('b');
    const changed = before != null && before !== value;
    if (unit === '级') {
      valueText.innerHTML = (changed ? officerLevel(before) + ' → ' : '') + officerLevel(value);
    } else {
      valueText.textContent = (changed ? fmt(before) + ' → ' : '') + fmt(value) + (unit ? ' ' + unit : '');
    }
    if (before != null && value < before) valueText.dataset.loss = '';
    item.append(label + ' ', valueText);
    return item;
  }));
}

export function mountMonthAudience(dialog, { world, game, orderLabel, catalog, renderPortrait, history, onClose, resume, memory, immediate = false, returnsToMap = true }) {
  const entries = memory ? [storyShots(memory)] : immediate ? tellOrders(world.items, game, orderLabel, game.state.month) : monthAudienceEntries(world, game, orderLabel, {history});
  const scenes = entries.flatMap((entry, entryIndex) => entry.map((shot, part) => ({ ...shot, entryIndex, part })));
  if (!scenes.length) scenes.push({speaker:'主簿', kind:'行营', line:immediate ? '主公，事情已办妥。' : '主公，各城来信已看过，本月无事。'});
  const pick = name => dialog.querySelector('.story-' + name);
  const prev = dialog.querySelector('.aud-rewind'), auto = dialog.querySelector('.aud-auto'), next = dialog.querySelector('.aud-next');
  const paper = pick('paper'), view = pick('view'), bust = pick('bust'), words = pick('words');
  const scenario = !memory && catalog.scenarios[game.state.scenarioId];
  const officers = memory ? [] : [...game.cities.flatMap(city => city.generals), ...(scenario?.cities.flatMap(city => city.generals) || []),
    ...(scenario?.arrivals.map(({general}) => general) || [])];
  const city = immediate && world.kind === 'recruit' && game.city(world.items[0].cityId);
  const distribute = city && city.owner === game.player && game.generals(city.id).some(person => !game.onExpedition(person.id));
  const same = resume?.world === world;
  const heardRewards = same ? resume.heardRewards : new Set();
  let index = same ? Math.min(resume.index, scenes.length - 1) : 0;
  let timer, running = same ? resume.running : !immediate && !history && monthAutoplay();
  const single = scenes.length === 1;
  const batchBanquet = immediate && world.kind === 'banquet' && !single;
  const skip = pick('skip');
  pick('date').textContent = history ? world.year + ' 年 ' + world.month + ' 月' :
    batchBanquet ? `共 ${world.items.length} 人 · ${world.spent.toLocaleString('zh-CN')} 金` : '';
  dialog.classList.toggle('is-series', !single);
  prev.hidden = auto.hidden = pick('index').hidden = single;
  const updateAuto = () => {
    auto.textContent = running ? '暂停' : '连播';
    auto.setAttribute('aria-pressed', String(running));
  };

  function show(animate) {
    clearTimeout(timer);
    const shot = scenes[index], last = index === scenes.length - 1;
    if (!history && shot.reward && !heardRewards.has(index)) {
      heardRewards.add(index);
      playRewardSound(shot.reward);
    }
    const bulletin = shot.category === '天下纪事';
    const speaker = shot.speaker || '传令官';
    const officer = shot.story ? {name:speaker,owner:game?.player} : !bulletin && (officers.find(p => p.name === speaker) ||
      (shot.personId != null && officers.find(p => p.id === shot.personId)));
    const reply = shot.story ? shot.part%2===1 : !!shot.part;
    dialog.classList.toggle('is-reply', reply);
    dialog.classList.toggle('has-face', !!officer);
    dialog.classList.toggle('is-news', bulletin);
    dialog.dataset.orderType = shot.type || '';
    pick('place').textContent = [...new Set([shot.place, shot.kind].filter(Boolean))].join('　·　');
    setView(view, shot);
    pick('prop').innerHTML = itemPicture(shot.highlight);
    bust.innerHTML = officer ? renderPortrait(officer, officer.owner === game?.player ? 'player' : 'enemy') : '';
    pick('name').textContent = bulletin ? shot.title : speaker;
    const line = bulletin ? shot.result : shot.line || shot.title;
    writeLine(words, line || '', shot.highlight);
    words.hidden = !line;
    const result = pick('result');
    result.hidden = bulletin || !shot.result || shot.result === line;
    result.textContent = result.hidden ? '' : shot.result;
    writeMetrics(pick('gains'), shot.metrics || []);
    const transcript = pick('transcript');
    transcript.hidden = !history || !last || !world.transcript;
    transcript.open = false;
    transcript.querySelector('p').textContent = transcript.hidden ? '' : world.transcript;
    pick('index').textContent = (index + 1) + ' / ' + scenes.length;
    pick('distribute').hidden = !last || !distribute;
    const award = pick('award');
    const recipient=!history && !immediate && shot.alienatedId &&
      game.grantOptions(shot.cityId,shot.alienatedId).length;
    award.hidden = !recipient && (history || immediate || !shot.award || !game.awardableItem(shot.award.cityId, shot.award.itemId));
    if (!award.hidden) {
      award.dataset.action=recipient?'loyalty-award':'inquiry-award';
      award.dataset.city=recipient?shot.cityId:shot.award.cityId;
      award.dataset.id=recipient?shot.alienatedId:shot.award.itemId;
    }
    paper.scrollTop = 0;
    prev.disabled = index === 0;
    skip.hidden = !batchBanquet || last;
    if (last && (memory || (!immediate && history))) next.innerHTML = backCaption;
    else if (last && immediate && distribute) next.innerHTML = returnsToMap ? mapBackCaption : backCaption;
    else if (last) next.textContent = immediate ? '知道了' : '进入下月';
    else next.textContent = '继续';
    next.dataset.action = last ? (immediate ? 'close-report' : 'close-world-report') : 'next-world-report';
    if (last && (immediate || history)) running = false;
    auto.disabled = last && (immediate || history);
    updateAuto();
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const enter = (node, from, duration) => {
        node.getAnimations().forEach(a => a.cancel());
        node.animate([from, {opacity:1,transform:'none'}], {duration, easing:'ease-out'});
      };
      if (!reply) enter(view, {opacity:.6, transform:'scale(1.025)'}, 500);
      if (officer) enter(bust, {opacity:0, transform:'translateX(' + (reply ? 18 : -18) + 'px)'}, 270);
      enter(words, {opacity:.1, transform:'translateY(4px)'}, 190);
    }
    schedule();
  }

  function schedule() {
    clearTimeout(timer);
    if (!running || document.hidden) return;
    const shot = scenes[index];
    const chars = (shot.line || shot.title || '').length + (shot.result || '').length;
    const delay = Math.max(shot.importantResult ? 4800 : 2400, Math.min(11000, chars * 135 + (shot.metrics?.length || 0) * 450));
    timer = setTimeout(advance, delay);
  }
  function advance() {
    if (index === scenes.length - 1) { onClose(); return; }
    index++;
    show(true);
  }
  prev.onclick = event => {
    event.stopPropagation();
    if (!index) return;
    playButtonSound(prev);
    running = false;
    index--;
    show(true);
  };
  next.onclick = event => { event.stopPropagation(); playButtonSound(next); advance(); };
  if (batchBanquet) skip.onclick = event => {
    event.stopPropagation();
    clearTimeout(timer);
    playButtonSound(skip);
    onClose();
  };
  pick('scene').onclick = () => next.click();
  auto.onclick = event => {
    event.stopPropagation();
    playButtonSound(auto);
    running = !running;
    if (!memory && !immediate) rememberMonthAutoplay(running);
    updateAuto();
    schedule();
  };
  document.addEventListener('visibilitychange', schedule);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (history || immediate) onClose();
    else { running = false; clearTimeout(timer); updateAuto(); }
  });
  show(false);
  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', schedule);
    return { world, index, running, heardRewards };
  };
}

export function replayMemory(app,memory,renderPortrait){
  if(!validMemories([memory]) || app.querySelector('.memory-replay[open]'))return;
  const template=document.createElement('template');
  template.innerHTML=monthAudienceDialog();
  const dialog=template.content.firstElementChild;
  dialog.classList.add('memory-replay');
  const back=document.createElement('button');
  back.type='button';
  back.className='memory-close';
  back.setAttribute('aria-label','退出回忆');
  back.textContent='×';
  back.onclick=e=>{e.stopPropagation();dialog.close()};
  dialog.querySelector('.story-scene').append(back);
  app.append(dialog);
  const world={year:Math.floor(memory.when/12),month:memory.when%12+1};
  const release=mountMonthAudience(dialog,{world,memory,renderPortrait,history:true,onClose:()=>dialog.close()});
  dialog.addEventListener('close',()=>{release();dialog.remove()},{once:true});
  dialog.showModal();
}
