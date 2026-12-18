import { citySpecialty, specialtyGroups, garrisonBenefits } from '../game/CitySpecialties.js';
import { WORLD_MAP_POSITIONS, EXPEDITION_ROUTES, CITY_POSITIONS } from '../game/MapData.js';
import { campaignFronts } from '../game/BattleFronts.js';
import { marchTerrain } from '../game/MarchTerrain.js';
import { MAX_GENERAL_LEVEL } from '../game/BattleCore.js';
import { levyQuota } from '../game/Governance.js';
import { recoverySummary } from '../game/Recovery.js';
import { leads } from '../game/Discovery.js';
import { stationedOfficers } from './campaignAgenda.js';

const safe = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const frames = Object.keys(CITY_POSITIONS);
const emblems = {
  training: 'M6 21V3M6 4c4-4 9 4 15 0l-3 5 3 4c-6 4-11-4-15 0M3 21h6',
  defense: 'M3 21h18M5 21l1-9h12l1 9M4 12h16V6h-3v3h-3V6h-4v3H7V6H4zM10 21v-3a2 2 0 0 1 4 0v3',
  supply: 'M2 6h11l3 8H5L2 6Zm14 8 3-10h3M3 10h11M8 6v8M6 19a2 2 0 1 0 4 0 2 2 0 0 0-4 0m7 0a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
  produce: 'M12 21V7m0 0C9 6 10 3 12 2c2 1 3 4 0 5ZM12 12C8 12 6 10 5 6c4 1 6 3 7 6Zm0 0c4 0 6-2 7-6-4 1-6 3-7 6Zm0 6c-4 0-7-3-8-6 4 0 6 2 8 6Zm0 0c4 0 7-3 8-6-4 0-6 2-8 6Z',
  commerce: 'M21.5 12A9.5 9.5 0 1 0 2.5 12a9.5 9.5 0 1 0 19 0ZM9 9h6v6H9zM12 5v1m0 12v1M5 12h1m12 0h1',
  talent: 'M12 7C8 4 6 4 2 4v14c4 0 6 0 10 3 4-3 6-3 10-3V4c-4 0-6 0-10 3Zm0 0v14M5 8l4 1.3M5 12l4 1.3M19 8l-4 1.3M19 12l-4 1.3'
};

// The adjustable labels and the roads share the same coordinate table.
// Only the compact layout separates close neighbours by a few extra pixels.
const points = {
  ...WORLD_MAP_POSITIONS,
  河内:[113,74], 晋阳:[154,48], 汉中:[89,148], 平原:[197,59], 天水:[74,92],
  寿春:[239,173], 巴郡:[104,256], 棉竹:[78,220], 成都:[39,222], 武陵:[146,247],
  庐江:[251,209], 柴桑:[279,245], 长沙:[221,248], 徐州:[298,115], 北海:[313,78],
  建业:[293,199], 会稽:[337,241], 江夏:[207,210], 襄阳:[159,211], 濮阳:[251,101]
};
const roads = EXPEDITION_ROUTES.map(([a,b]) => ({a,b, path:'M'+points[a]+'L'+points[b]}));
const seal = s => `<i class="ca-seal" aria-hidden="true">${safe(s.icon)}</i>`;

export function cityAtlasEntry(game,city,archive=false) {
  if (game.state.ruleset !== 'baye2') return '';
  const s = citySpecialty(city);
  if (!s) return '';
  return `<button type="button" class="${archive?'ca-archive':'ca-open'}" data-action="${archive?'open-atlas':'city-tab'}" data-id="atlas"
    data-city="${city.id}" data-kind="${s.group}" aria-haspopup="dialog"
    aria-label="${archive?'各城特色':'城池特色'}，${safe(city.name)}，${safe(s.title)}">
    ${seal(s)}<span>${archive?'<strong>'+safe(s.title)+'</strong><small>'+safe(s.benefits.join('，'))+'</small>':safe(s.title)}</span>
    <b aria-hidden="true">›</b></button>`;
}

function atlas(game,current,group) {
  const open = roads.filter(r => [r.a,r.b].includes(current.name));
  const nodes = game.cities.map(c => {
    const s = citySpecialty(c), [x,y] = points[c.name];
    const active = c===current;
    const style = `left:${x / 3.6}%;top:${y / 3.08}%`;
    if (group && group!==s.group) return `<i class="ca-point" style="${style}"></i>`;
    return `<button type="button" class="ca-node" style="${style}" data-kind="${s.group}"
      data-ca-city="${c.id}" data-own="${c.owner===game.player}" aria-pressed="${active}"
      aria-label="${safe([c.name, s.title, specialtyGroups[s.group], c.owner||'无主'].join('，'))}">
      ${seal(s)}<span>${safe(c.name)}</span></button>`;
  }).join('');
  const lines = list => list.map(r=>r.path).join('');
  return `<div class="ca-map" role="group" aria-label="天下战略资源图">
    <svg viewBox="0 0 360 308" preserveAspectRatio="none" aria-hidden="true">
      <path d="${lines(roads)}"/><path d="${lines(open)}"/><path d="${lines(open)}"/>
    </svg>${nodes}</div>`;
}

function gazetteer(game,cities,current) {
  return `<div class="ca-list" role="group" aria-label="城池名录">${cities.map(c=>{
    const s = citySpecialty(c);
    return `<button type="button" data-ca-city="${c.id}" data-kind="${s.group}" aria-pressed="${c===current}">
      ${seal(s)}<span><strong>${safe(c.name)} · ${safe(s.title)}</strong> <em>${safe(c.owner===game.player?'我方':c.owner||'无主')}</em>
      <small>${safe(s.benefits.join('，'))}</small></span><b aria-hidden="true">›</b></button>`;
  }).join('')}</div>`;
}

// Quote today's holdings at the next collection date. Never project the
// outcome of pending orders, future disasters, an unscouted stock or a battle.
export function cityOutlook(game,city) {
  if (!city?.owner || city.owner!==game.player || game.state.ruleset!=='baye2') return '';
  const e = citySpecialty(city)?.effects;
  if (!e) return '';
  const lines = [], month = game.state.month;
  if (e.food) {
    const harvest = month<6 || month>=10 ? 6 : 10;
    lines.push(harvest+' 月收粮 '+game.seasonalHarvest(city,harvest));
  }
  if (e.money) {
    const tax = month===12 ? 3 : month + 3 - month%3;
    lines.push(tax+' 月商税 '+game.quarterlyTax(city,tax)+' 金');
  }
  if (e.buy || e.sell) lines.push((e.buy?'买':'卖')+'粮每份 '+game.grainPrice(city,e.buy?'buy':'sell')+' 金');
  if (e.population) lines.push('人口 '+city.population+' / '+city.populationLimit);
  if (e.disaster) lines.push('防灾 '+city.disaster+' / 100');
  if (e.upkeep) lines.push('驻军每月耗粮 '+game.garrisonFoodConsumption(city));
  if (e.levy) {
    const quota = levyQuota(city);
    lines.push('本月剩余兵额 '+quota.remaining+' / '+quota.limit);
  }
  if (e.recovery) {
    const {total,due} = recoverySummary(city,game.state);
    lines.push('伤兵休养 '+total+' 人，本月底归队 '+due+' 人');
  }
  if (e.risk || e.loss) lines.push('输送可达 '+game.transportTargets(city.id).length+' 座己城');
  if (e.experience || e.stamina) {
    const officers = stationedOfficers(game,city);
    if (e.experience) {
      const ready = officers.filter(g=>g.level<MAX_GENERAL_LEVEL && garrisonBenefits(city,g).experience);
      lines.push(ready.length ? ready.slice(0,2).map(g=>g.name).join('、')+
        (ready.length>2?'等 '+ready.length+' 将':'')+'可受训' : '暂无符合条件的未满级驻将');
    } else lines.push('体力未满的驻将 '+officers.filter(g=>g.stamina<100).length+' 人');
  }
  if (e.talent || e.talentLead || e.treasure || e.treasureLead) {
    const kind = e.talent || e.talentLead ? 'talent' : 'treasure';
    lines.push('已知'+(kind==='talent'?'人才':'宝物')+'线索 '+leads(city).filter(l=>l.kind===kind).length+' 条');
  }
  if (e.canvass) lines.push('招揽需 '+game.rules.canvass.money+' 金，体力足够的待命将有 '+game.availableGenerals(city.id,'canvass').length+' 人');
  if (e.ridge || e.pass || e.watch) {
    const guards = game.battleDefenders(city).length;
    lines.push('带兵驻将 '+guards+' 人');
    if (e.watch) lines.push(guards && game.expeditionTargets(city).some(c=>c.owner) ? '烽台可报信' : '暂无可用烽报');
  }
  return lines.join(' · ');
}

export function cityAtlasDetail(game,city,expanded=null) {
  const s = citySpecialty(city);
  if (!s) return '';
  const inline=expanded===null;
  const yours = city.owner===game.player;
  const holding = yours ? '我方 · '+game.player : city.owner ? city.owner+'所领' : '无主城';
  const neighbors = game.adjacent(city);
  const outlook = cityOutlook(game,city);
  return `<article class="ca-detail" data-kind="${s.group}" data-city="${city.id}" tabindex="0" aria-label="${safe(city.name)}特色">
    <div class="ca-folio">
      <img alt="" src="./src/assets/jade/battle/previews/${frames.indexOf(city.name)}.webp">
      ${seal(s)}<div aria-live="polite" aria-atomic="true">
        <h3>${safe(city.name)}<span>${safe(s.title)}</span></h3>
        <strong>${safe(holding)}　${specialtyGroups[s.group]}</strong>
      </div>
      ${inline?'':`<button type="button" data-ca-expand aria-expanded="${expanded}" aria-controls="ca-copy">${expanded?'收起':'详览'}</button>`}
    </div>
    <div ${inline?'':'id="ca-copy"'} class="ca-copy">
      <section class="ca-yield"><h4>${yours?'本城收益':'占领收益'}</h4>
      <ul>${s.benefits.map(b=>`<li>${safe(b)}</li>`).join('')}</ul></section>
      ${outlook?`<p class="ca-outlook"><strong>按现况估算</strong>${safe(outlook)}</p>`:''}
      <p class="ca-story">${safe(s.story)}</p>
      <h4>用兵与经营</h4><p>${safe(s.tip)}</p>
      ${s.arms.length?`<p class="ca-arms">宜配　${safe(s.arms.join(' · '))}</p>`:''}
      <h4>通往${safe(city.name)}的道路 <small>${neighbors.length} 路</small></h4>
      ${neighbors.map(c=>{
        const route = campaignFronts[city.name]?.roads[c.name];
        const terrain = marchTerrain(c,city);
        return `<details class="ca-road"><summary><b>${safe(c.name)}</b>${safe(route?.name)}
          <small>${safe(c.owner===game.player?'我方':c.owner||'无主')}</small></summary>
          <p><strong>宜用${safe(terrain?.focus)}　</strong>${safe(route?.tactic)}</p>
          <button type="button" ${inline?'data-action="open-atlas" data-city="'+c.id+'"':'data-ca-neighbor="'+c.id+'"'}>查看${safe(c.name)} · ${safe(citySpecialty(c).title)} ›</button>
        </details>`;
      }).join('')}
    </div>
  </article>`;
}

export function showCityAtlas(app,game,city,onLocate) {
  if (game.state.ruleset!=='baye2' || !city || !citySpecialty(city)) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'ca-sheet';
  dialog.setAttribute('aria-labelledby','ca-heading');
  const filters = [['','全部'], ...Object.entries(specialtyGroups)];
  let group = '', current = city, list = false, expanded = false;
  const matches = () => game.cities.filter(c=>!group || citySpecialty(c).group===group);
  dialog.innerHTML = `<header><h2 id="ca-heading">各城特色</h2>
    <span class="ca-count">我方 <span></span></span><button type="button" data-ca-mode></button>
    <button type="button" data-ca-close aria-label="关闭各城特色" autofocus>×</button></header>
    <nav aria-label="筛选城池特色">${filters.map(([key,name])=>`
    <button type="button" data-ca-group="${key}" data-kind="${key}">
      ${key?`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${emblems[key]}"/></svg>`:''}${name}
    </button>`).join('')}</nav>
    <div class="ca-body"><div class="ca-viewport"></div><div class="ca-page"></div></div>
    <footer><button type="button" data-ca-step="-1" aria-label="上一城">‹</button>
      <select aria-label="按城名选择特色"></select>
      <button type="button" data-ca-step="1" aria-label="下一城">›</button>
      ${onLocate?'<button type="button" data-ca-locate>地图定位</button>':''}</footer>`;
  const find = selector => dialog.querySelector(selector);
  function draw(rebuild=false) {
    const cities = matches();
    if (!cities.includes(current)) current = cities[0];
    find('.ca-count span').textContent = cities.filter(c=>c.owner===game.player).length+' / '+cities.length+' 城';
    find('[data-ca-mode]').textContent = list?'看舆图':'看名录';
    dialog.querySelectorAll('[data-ca-group]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.caGroup===group));
    const viewport = find('.ca-viewport');
    dialog.classList.toggle('ca-expanded',expanded);
    if (!list) viewport.innerHTML = atlas(game,current,group);
    else {
      if (rebuild) viewport.innerHTML = gazetteer(game,cities,current);
      viewport.querySelectorAll('[data-ca-city]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.caCity)===current.id));
      find('[data-ca-city][aria-pressed=true]').scrollIntoView({block:'nearest'});
    }
    find('.ca-page').innerHTML = cityAtlasDetail(game,current,expanded);
    const picker = find('select');
    if (rebuild) picker.innerHTML = cities.map(c=>`<option value="${c.id}">${safe(c.name)} · ${safe(citySpecialty(c).title)}</option>`).join('');
    picker.value = String(current.id);
    if (onLocate) find('[data-ca-locate]').setAttribute('aria-label','地图定位：'+current.name);
  }
  dialog.addEventListener('change',e=>{
    if (!e.target.matches('select')) return;
    current = game.city(e.target.value);
    draw();
  });
  dialog.addEventListener('click',e=>{
    e.stopPropagation();
    const button = e.target.closest('button');
    if (e.target===dialog || button?.hasAttribute('data-ca-close')) return dialog.close();
    if (!button) return;
    const {caMode,caGroup,caStep,caCity,caNeighbor,caLocate,caExpand} = button.dataset;
    if (caLocate!==undefined) {
      dialog.close();
      onLocate(current.id);
      return;
    }
    if (caExpand!==undefined) expanded=!expanded;
    if (caMode!==undefined || caGroup!==undefined) expanded=false;
    if (caMode!==undefined) list=!list;
    if (caGroup!==undefined) group=caGroup;
    if (caStep) {
      const cities = matches();
      current = cities[(cities.indexOf(current)+Number(caStep)+cities.length)%cities.length];
    }
    if (caCity || caNeighbor) {
      current = game.city(caCity || caNeighbor);
      if (caNeighbor && citySpecialty(current).group!==group) group='';
    }
    draw(caGroup!==undefined || caMode!==undefined || caNeighbor!==undefined);
    if (e.detail===0 && (caCity || caNeighbor || caExpand!==undefined)) {
      find(expanded || caExpand!==undefined ? '[data-ca-expand]' : '[data-ca-city][aria-pressed=true]').focus({preventScroll:true});
    }
  });
  // Keep Escape within this native layer so the underlying city file stays open.
  dialog.addEventListener('keydown',e=>{if (e.key==='Escape') e.stopPropagation();});
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  draw(true);
  app.append(dialog);
  dialog.showModal();
}
