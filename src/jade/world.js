import { WORLD_MAP_POSITIONS, EXPEDITION_ROUTES } from '../game/MapData.js';
import { playButtonSound } from '../game/InterfaceAudio.js?v=20261213-shanhe';
import { attachAtmosphere } from './worldMist.js';
import { regionPlan, regionalRoads, regionalCity } from './region.js';
import { layers, counts, inscription, attackRoutes } from './worldLayers.js';

// The ink wash is an atlas. Its text-free 853 × 1050 centre corresponds to
// the strategy board. Nudges space crests and seals without changing roads.
const width = 853, height = 1050;
const offsets = {
  寿春: [-15, 6], 晋阳: [-6, -26], 河内: [-26, 8], 长安: [1, 1], 汉中: [-6, -12],
  梓潼: [-2, -1], 棉竹: [4, -5], 襄阳: [-6, -18], 庐江: [7, -12], 江夏: [0, -8],
  武陵: [-3, -1], 建业: [-1, -10], 吴: [0, -8], 北平: [-7, 2], 襄平: [-1, 25],
  长沙: [1, 2], 平原: [-4, 0], 南皮: [4, 0], 下邳: [0, 3], 小沛: [-3, 2],
  桂阳: [4, 1], 许昌: [0, 8], 洛阳: [-3, 1], 云南: [24, -10], 零陵: [-1, 5], 豫章: [0, -3]
};
const points = Object.fromEntries(Object.entries(WORLD_MAP_POSITIONS).map(([name, [x, y]]) => {
  const [dx, dy] = offsets[name] || [0, 0];
  return [name, [Math.round(x * 2.266 + 14 + dx), Math.round(y * 3.48 - 18 + dy)]];
}));
const curves = { 许昌建业: -31, 晋阳长安: -51, 洛阳寿春: 32, 梓潼成都: 24 };
const roads = EXPEDITION_ROUTES.map(([a, b], i) => {
  const [x, y] = points[a], [u, v] = points[b], d = Math.hypot(x - u, y - v);
  const bend = curves[a + b] ?? (i % 2 ? -1 : 1) * Math.min(12, d * .08);
  const cx = Math.round((x + u) / 2 - (v - y) / d * bend);
  const cy = Math.round((y + v) / 2 + (u - x) / d * bend);
  return { a, b, cx, cy, length: d, path: `M${x} ${y}Q${cx} ${cy} ${u} ${v}` };
});
const factionColors = {
  马腾: '#1081ac', 曹操: '#234580', 公孙康: '#765490', 张鲁: '#3a7540', 刘璋: '#954970',
  刘备: '#8f5d24', 孙权: '#007c6c', 金旋: '#996520', 韩玄: '#6f3f94', 刘度: '#8b5638',
  赵范: '#7a6924', 袁绍: '#362d93', 袁术: '#805127', 吕布: '#9a315a', 董卓: '#4f2e69'
};
const seal = owner => /^(公孙|诸葛|司马|夏侯)/.test(owner) ? owner.slice(0, 2) : owner.charAt(0);

const art = `<defs>
<linearGradient id="jw-facade" x2=".1" y2="1"><stop stop-color="#ffe3a8"/><stop offset=".55" stop-color="#e1c290"/><stop offset="1" stop-color="#907453"/></linearGradient>
<linearGradient id="jw-tiles" x2="0" y2="1"><stop stop-color="#162b32"/><stop offset=".7" stop-color="#43656b"/><stop offset=".8" stop-color="#14282b"/><stop offset="1" stop-color="#071f2a"/></linearGradient>
<linearGradient id="jw-fold"><stop stop-color="#170f04" stop-opacity=".4"/><stop offset=".13" stop-color="#fff0ab" stop-opacity=".32"/><stop offset=".35" stop-color="#fffcd1" stop-opacity=".04"/><stop offset=".65" stop-color="#260b07" stop-opacity=".27"/><stop offset=".84" stop-color="#fff0c4" stop-opacity=".15"/><stop offset="1" stop-color="#341d07" stop-opacity=".26"/></linearGradient>
<linearGradient id="jw-wash" x2=".08" y2="1"><stop stop-color="#f5dc95" stop-opacity=".17"/><stop offset=".38" stop-color="#fff8e2" stop-opacity="0"/><stop offset=".94" stop-color="#170e01" stop-opacity=".32"/></linearGradient>
<radialGradient id="jw-ground"><stop stop-color="#242713" stop-opacity=".78"/><stop offset="1" stop-color="#34260e" stop-opacity="0"/></radialGradient>
<g id="jw-roof">
<path d="M-13 -10 Q-12 -8 -6 -8 H7 Q13 -8 13 -10 Q11 -7 18 -4 Q23 -2 26 -5 Q24 1 18 1 H-17 Q-25 0 -26 -5 Q-18 0 -13 -10" fill="url(#jw-tiles)" stroke="#191f1b" stroke-width="1.25"/>
<path d="M-26 -5Q-24 -1 -16 -1H16 Q23 -1 26 -5M-14 -10Q-11 -8 -7 -8H7Q12 -8 14 -10" fill="none" stroke="#e0b26a" stroke-width="1.3"/>
<path d="M-11 -7L-16 -2M-7 -7L-10 -2M-4 -7L-5 -2M0 -7V-2M4 -7L5 -2M7 -7L10 -2M11 -7L16 -2" stroke="#c0d7c3" stroke-width=".85" opacity=".6"/>
</g>
<g id="jw-tower">
<path d="M-17 0H17V9H-17Z" fill="#964320" stroke="#352b1f"/>
<path d="M-14 1H14V7H-14Z" fill="#211915"/>
<path d="M-14 1V8M-8 1V8M0 1V8M8 1V8M14 1V8 M-18 7H18" stroke="#e4af62" stroke-width="1.35"/>
<use href="#jw-roof"/>
</g>
<g id="jw-fort">
<ellipse cy="11" rx="42" ry="9" fill="url(#jw-ground)"/>
<path d="M-31 8L-26 -5L-14 -10H16L29 -3L32 10Z" fill="#413523" stroke="#eed6a8" stroke-width="2"/>
<use href="#jw-tower" transform="translate(-22 -3) scale(.48)"/>
<use href="#jw-tower" transform="translate(22 -3) scale(.48)"/>
<use href="#jw-tower" transform="translate(0 -14) scale(.69)"/>
<use href="#jw-tower" transform="translate(0 -7) scale(.93)"/>
<path d="M-31 10L-30 -1L-9 1L-9 0L9 0L9 1L30 -1L31 10L10 12H-10Z" fill="url(#jw-facade)" stroke="#37281a" stroke-width="1.4"/>
<path d="M-30 2L-10 4M30 2L10 4" stroke="#251f1a" stroke-dasharray="2.5 2" stroke-width="2.7"/>
<path d="M-31 9L-10 11M31 9L10 11M-30 5L-10 7M30 5L10 7" stroke="#6a5034" opacity=".8" stroke-width="1"/>
<path d="M-11 12L-10 0H10L11 12H5V7A5 5 0 0 0 -5 7V12Z" fill="#ffe0a6" stroke="#594935" stroke-width="1.4"/>
<path d="M-4 12V7A4 4 0 0 1 4 7V12Z" fill="#201b16"/>
<path d="M-12 -1H12M-31 -2L-10 0M31 -2L10 0" stroke="#191e1b" stroke-width="2"/>
</g>
<path id="jw-cloth" d="M0 0C12 -6 19 6 34 0L28 8L34 15C21 21 13 10 0 16Z"/>
<path id="jw-patch" d="M-38 -10L-33 -11L-37 -13Q-14 -16 23 -15L34 -14L29 -13L39 -13L36 -10L41 -9L36 -7L38 -6L35 -3L40 -4L36 2L38 1L36 7L41 8L34 10L38 12L26 13L34 14Q2 14 -18 16L-35 15L-28 13L-40 13L-36 9L-41 10L-36 5L-37 2L-41 2L-37 -2L-38 -5L-34 -8L-41 -7Z"/>
</defs>`;

// The wet end leaves a pool of red pigment. The two fine arcs run out of ink
// before they reach the starting point, like the edge of a brush.
const selectBrush = `<g transform="translate(0 -1) rotate(-7)"><g class="jw-selection">
  <ellipse rx="53" ry="32" fill="#ffdf83" fill-opacity=".48" stroke="#fff5d2" stroke-width="7"/>
  <path d="M-29 28C-67 16 -65 -18 -20 -31C18 -42 59 -23 56 3C54 20 32 32 6 33C38 28 53 10 49 -4C44 -26 10 -34 -20 -27C-60 -18 -58 11 -29 28Z" fill="#b52e14"/>
  <path d="M-43 24C-71 7 -57 -23 -20 -32M-17 -34Q14 -41 39 -26M57 -4Q63 14 34 28" fill="none" stroke="#df6b23" stroke-width="1.6"/>
  <path d="M-52 6C-57 -13 -30 -29 0 -29C27 -29 52 -16 52 1" class="jw-rim" fill="none" stroke="#ffd97a" stroke-width="1.8"/>
  <circle cx="-50" cy="21" r="2" fill="#ae3312"/><circle cx="-54" cy="17" r="1.2" fill="#ae3312"/>
</g></g>`;

const siegeIcon = `<g transform="translate(-25 -27)" stroke="#fff0bf" stroke-width="2">
  <circle r="16" fill="#922410"/><path fill="#ffde86" stroke="none" d="M0 -13Q10 -6 6 1L11 -2Q15 12 0 13Q-14 13 -10 -3L-6 2Q-1 -2 0 -13"/>
  <path fill="#bd3218" stroke="none" d="M0 11Q-7 10 0 1Q7 10 0 11"/></g>`;
const alertIcon = `<g transform="translate(-26 -24)">
  <path d="M-3 -11Q0 -16 3 -11L14 9Q16 13 10 13H-10Q-16 13 -14 9Z" fill="#aa2714" stroke="#fff2b4" stroke-width="2.4"/>
  <path d="M0 -4V3" stroke="#fffdea" stroke-width="3.2" stroke-linecap="round"/><circle r="1.7" cy="8" fill="#fffdea"/>
</g>`;

export function cityUnderSiege(game, city) {
  if (city.owner !== game.player) return false;
  if (game.battle?.mode === 'defend' && game.battle.toId === city.id && !game.battle.winner) return true;
  return game.state.pendingSieges?.some(siege => siege.targetId === city.id &&
    siege.owner !== game.player && game.city(siege.sourceId)?.owner === siege.owner);
}

function cityFlag(c, color, active, escape, now) {
  if (!c.owner) return '';
  const period = 3100 + (c.id * 17 % 41) * 30;
  const phase = (c.id * 29 + 11) % 67 / 67;
  const delay = -Math.floor((now + period * phase) % period);
  const name = seal(c.owner);
  return `<g class="jw-standard" transform="translate(-7 -46) scale(${active ? 1.42 : 1})">
    <path d="M0 -2V26" stroke="#1e140d" stroke-width="3"/><path d="M0 -2V26" stroke="#e5ae58" stroke-width="1.3"/>
    <circle r="2.3" cy="-3" fill="#ffe3a1" stroke="#74410d"/>
    <g class="jw-pennon" style="--period:${period}ms;--delay:${delay}ms">
      <use href="#jw-cloth" fill="${color}" stroke="#fff1be" stroke-width="1.6"/>
      <use href="#jw-cloth" fill="url(#jw-fold)"/>
      <path d="M3 .4V14.3" stroke="#ffd282" stroke-width="1" opacity=".85"/>
      ${active ? `<text x="14" y="12" text-anchor="middle" fill="#fffbe7" font-size="${name.length === 1 ? 13 : 10}">${escape(name)}</text>` : ''}
    </g></g>`;
}

function brushRoads(selected, attacks, region) {
  const normal = [], linked = [], attack = [];
  for (const road of region?.roads || roads) {
    const { a = road.start, b = road.end, path } = road;
    if (selected.name !== a && selected.name !== b) {
      normal.push(path);
      continue;
    }
    const canAttack = attacks.has(a === selected.name ? b : a);
    (canAttack ? attack : linked).push(path);
  }
  const draw = (list, cls) => !list.length ? '' : `<g class="jw-road ${cls}">
    <path class="rim" d="${list.join(' ')}"/><path d="${list.join(' ')}"/></g>`;
  return `<svg class="world-map-art" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
    ${art}${region ? regionalRoads(region, selected.name) : draw(normal, '') + draw(linked, 'linked')}${draw(attack, 'attack')}
  </svg>`;
}

// Roads and terrain are fixed. Reuse their layout for the SVG and the light
// trails, but build each city's colours and alerts from the current game.
const regions = new Map();
function regionFor(name) {
  if (!regions.has(name)) regions.set(name, regionPlan(name));
  return regions.get(name);
}

export function worldMap(game, selected, order, rulers, targetLabel, escape) {
  if (currentGame !== game || currentState !== game.state) {
    currentGame = game;
    currentState = game.state;
    browse = { local: false, layer: 'realm' };
    picker = null;
  }
  const key = order && `${order.type}:${selected.id}`;
  if (!order) picker = null;
  else if (picker?.key !== key) picker = { key, layer: browse.layer };
  const { local, layer } = picker || browse;
  // Scouting and transport can reach beyond the painted neighbourhood.
  const region = local ? regionFor(selected.name) : null;
  const targets = new Set(order?.targets.map(c => c.id));
  const recent = new Set(game.worldHistory[0]?.events.filter(e => e.type === 'capture').map(e => e.cityId));
  const factions = [...new Set([...rulers, ...game.cities.map(c => c.owner).filter(Boolean)])];
  const flags = new Map(factions.map((owner, i) => [
    owner, owner === game.player ? '#ce240b' : factionColors[owner] || `hsl(${35 + i * 137.508 % 270} 55% 36%)`
  ]));
  const now = performance.now();
  const cities = region ? game.cities.filter(c => region.positions.has(c.name)) : game.cities;
  const nodes = cities.map(c => {
    const [x, y] = region ? region.positions.get(c.name) : points[c.name];
    const neutral = !c.owner, friendly = c.owner === game.player;
    const info = inscription(game, c, layer);
    const own = friendly ? 'friendly' : info.side;
    const active = selected.id === c.id, available = targets.has(c.id);
    const besieged = cityUnderSiege(game, c);
    const warning = besieged ? '被围攻' : friendly && (c.calamity || c.famine) ? '有灾情' : '';
    const warningArt = besieged ? siegeIcon : warning ? alertIcon : '';
    const role = !order ? '' : available ? 'move-target' : active ? 'move-source' : 'move-unavailable';
    const ink = available ? '#006557' : friendly && active ? '#b6250e' : neutral ? '#694f2b' : friendly ? '#922b18' :
      own === 'ally' ? '#006d59' : own === 'truce' ? '#63407c' : '#123535';
    const desc = available ? targetLabel : c.owner || '无主城';
    const scale = active ? 1.19 : available ? 1.06 : 1;
    const color = flags.get(c.owner);
    const town = region
      ? regionalCity(c, active, color, c.owner ? seal(c.owner) : '', ink, warningArt, escape, now)
      : `<svg viewBox="-50 -50 100 100" aria-hidden="true">
        ${active ? selectBrush : available ? '<ellipse class="jw-target" rx="47" ry="30"/>' : ''}
        <g class="jw-town" transform="scale(${active ? 1.21 : neutral ? .82 : .91})">${cityFlag(c, color, active, escape, now)}<use href="#jw-fort"/></g>
        ${warningArt}
        <g class="jw-label" transform="translate(0 ${active ? 33 : 28}) scale(${scale})">
          <g transform="scale(${c.name.length === 1 ? .65 : 1} 1.12)">
            <use class="jw-plaque" href="#jw-patch" fill="${ink}"/>
            <use href="#jw-patch" fill="url(#jw-wash)"/>
            <path d="M-36 -14Q-19 -16 28 -15L18 -14L31 -14L-25 -13ZM-29 15L34 12L24 14L-21 16Z" fill="#ffdfa0" opacity="${active ? .95 : .5}"/>
          </g>
          <text class="jw-name" y="9" text-anchor="middle" font-size="28.5">${escape(c.name)}</text></g>
      </svg>`;
    // Keep the full report date in the city card and the layer readout.
    // A floating date can cover another city's label and its touch target.
    return `<button type="button" class="map-city ${own} ${active ? 'selected' : ''} ${recent.has(c.id) ? 'recent' : ''} ${warning ? 'jw-warning' : ''} ${role}"
      data-action="city" data-id="${c.id}" data-city="${escape(c.name)}" style="left:${x / width * 100}%;top:${y / height * 100}%"
      aria-label="${escape(c.name)}，${escape(desc)}，${escape(info.text)}${warning ? '，' + warning : ''}"
      ${order ? (!available ? 'disabled' : '') : `aria-pressed="${active}"`}>${town}
      <span aria-hidden="true" class="jw-mark ${info.side}${info.unknown ? ' unknown' : ''}${info.shortage ? ' shortage' : info.defense ? ' defense' : ''}">${escape(info.mark)}</span></button>`;
  }).join('');
  const routes = brushRoads(selected, attackRoutes(game, selected, order, targets), region);
  const title = region ? `${escape(selected.name)}周边局部图` : '天下地图';
  return `<div class="jade-map-window"><div class="map-surface jade-atlas${region ? ' jr-local' : ''}${order ? ' choosing-move-target' : ''}${targets.size > 6 ? ' many-targets' : ''}"
    data-layer="${layer}" ${region ? `data-region="${region.landscape}"` : ''} data-action="map-pick" role="group" aria-label="${title}，${layers[layer][0]}，${cities.length}座城池${order ? '，选择目标城池' : ''}">
    <div class="jw-sky" aria-hidden="true"></div>
    ${routes}${nodes}
  </div></div>`;
}

export function worldScaleButton() {
  return `<button type="button" class="jw-layers" aria-haspopup="dialog" aria-label="地图图层与图例">
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/></svg><span>图层</span></button>
    <dialog class="jw-layer-panel" aria-label="地图图层与图例"></dialog>
    <button type="button" class="jw-scale" aria-pressed="false">
    <svg viewBox="0 0 50 26" width="25" height="17" aria-hidden="true">
      <path fill="currentColor" d="M0 24 12 5q2-4 5 0l5 7 6-10q2-3 4 0l7 9 3-4 8 16-9-7 4 7-11-9-4-8-7 10-5-5 4 9-9-10z"/>
      <path d="m8 24 5-10 6 10-6-6zm7 0-2-4v4zm9 0 6-13 10 13-10-8z" fill="currentColor"/>
    </svg><span>局部</span></button>`;
}

export function worldLegend(game) {
  return `<section class="jw-guide" aria-label="天下形势">
    <h2>天下形势</h2>
    <div>${counts(game)}</div>
  </section>`;
}

// Pan and zoom the complete sheet as one object, including the city buttons.
// Keeping the buttons in the DOM preserves keyboard selection and touch targets.
let currentGame = null;
let currentState = null;
let browse, picker;
let unmount = null;

export function mountWorld(root, game, render, locateCity=false) {
  unmount?.();
  unmount = null;
  const layer = root.querySelector('.jade-atlas');
  const view = layer?.parentElement;
  const toggle = root.querySelector('.jw-scale');
  if (!view) { currentGame = currentState = browse = picker = null; return; }
  const state = picker || browse;
  const opener = root.querySelector('.jw-layers');
  const panel = root.querySelector('.jw-layer-panel');
  view.after(toggle);
  const active = layer.querySelector('.map-city.selected');
  const name = active.dataset.city;
  const region = layer.dataset.region ? regionFor(name) : null;
  const picking = layer.classList.contains('choosing-move-target');
  const layerSlot = root.querySelector('[data-layer-slot]');
  if (layerSlot) {
    opener.classList.add('ink-key');
    layerSlot.replaceWith(opener);
  } else if (!picking) toggle.after(opener);
  // A zoom in the target picker must never crop a new regional scene.
  let focus = state.focus?.region === region ? state.focus : null;
  const changed = name !== state.city;
  if (changed || locateCity) active.classList.add('jw-landing');
  state.city = name;
  const [title, hint] = layers[state.layer];
  opener.dataset.current = state.layer;
  opener.querySelector('span').textContent = state.layer === 'realm' ? '图层' : state.layer === 'trait' ? '特色' : title.slice(0, 2);
  opener.setAttribute('aria-label', `地图图层与图例，当前${title}`);
  opener.onclick = event => {
    if (event.isTrusted) playButtonSound(opener);
    panel.innerHTML = `<header><strong>地图图层</strong><button type="button" aria-label="关闭图层">关闭</button></header>
      <div class="jw-layer-options">${Object.entries(layers).map(([id, [label]]) =>
        `<button type="button" data-layer="${id}" aria-pressed="${state.layer === id}">${label}</button>`).join('')}</div>
      <p>${hint}${['grain','army','officers'].includes(state.layer) ? '「？」未知，「旧」为过月情报。点城后在城卡或图例查看年月。' : ''}</p>
      <p class="jw-readout"></p>${worldLegend(game)}`;
    panel.querySelector('.jw-readout').textContent = active.getAttribute('aria-label');
    panel.showModal();
    panel.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  };
  panel.onkeydown = event => { if (event.key === 'Escape') event.stopPropagation(); };
  panel.onclose = () => {
    if (panel.open) return;
    panel.replaceChildren();
    opener.focus({preventScroll:true});
  };
  panel.onclick = event => {
    const button = event.target.closest('button');
    if (!button && event.target !== panel) return;
    if (button && event.isTrusted) playButtonSound(button);
    const next = button?.dataset.layer;
    panel.close();
    if (next && next !== state.layer) {
      state.layer = next;
      render();
      root.querySelector('.jw-layers')?.focus({preventScroll:true});
    }
  };
  const eligible = new Set([...layer.querySelectorAll('.move-target')].map(city => city.dataset.city));
  const trails = region ? region.roads.filter(r => r.start === name).map(({ cx, cy, length, end }) =>
    ({ cx, cy, length, end: region.positions.get(end) })) : roads.flatMap(({ a, b, cx, cy, length }) => {
    const other = name === a ? b : name === b ? a : null;
    if (!other || (picking && !eligible.has(other))) return [];
    return [{ cx, cy, length, end: points[other] }];
  });
  const scene = { city: region ? region.positions.get(name) : points[name], region: region?.landscape ?? null,
    trails, month: game.state.month, shiftX: 0, shiftY: 0 };
  const detach = attachAtmosphere(view.querySelector('.jw-sky'), scene);
  const choices = root.querySelector('.jw-order-choices');
  if (choices) {
    const mark = e => {
      const key = e.target.closest('.world-map-row, .map-city.move-target')?.dataset.id;
      if (!key) return;
      const enabled = e.type === 'focusin' || e.type === 'pointerover';
      for (const parent of [choices, view]) {
        parent.querySelector(`[data-id="${key}"]`)?.classList.toggle('jw-highlight', enabled);
      }
    };
    for (const parent of [choices, view]) {
      for (const event of ['focusin', 'focusout', 'pointerover', 'pointerout']) parent.addEventListener(event, mark);
    }
  }
  const pins = new Map();
  const fit = { x: .5, y: .5, z: 1 };
  let start = null;
  let suppressClick = false;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const apply = position => {
    const z = clamp(position.z, 1, 2.8);
    const margin = .5 / z;
    focus = z === 1 ? null : { x: clamp(position.x, margin, 1 - margin), y: clamp(position.y, margin, 1 - margin), z, region };
    state.focus = focus;
    const { x, y } = focus || fit;
    scene.shiftX = (0.5 - x) * 74;
    scene.shiftY = (0.5 - y) * 83;
    layer.style.transform = `translate(${(0.5 - x) * z * 100}%,${(0.5 - y) * z * 100}%) scale(${z})`;
    view.classList.toggle('is-local', !!focus);
    toggle.setAttribute('aria-pressed', String(!!region || !!focus));
    toggle.querySelector('span').textContent = region || focus ? '全图' : picking ? '放大' : '局部';
  };
  const zoom = (z, x, y) => {
    const old = focus || fit;
    const factor = 1 / old.z - 1 / z;
    apply({ x: old.x + (x - .5) * factor, y: old.y + (y - .5) * factor, z });
  };
  const center = (button, z) => {
    apply({ x: parseFloat(button.style.left) / 100, y: parseFloat(button.style.top) / 100, z });
  };
  // The player can pan the selected city off screen before opening its details.
  if (focus && locateCity) center(active, focus.z);
  else if (focus && changed) {
    const x = parseFloat(active.style.left) / 100, y = parseFloat(active.style.top) / 100;
    if (Math.abs(focus.x - x) * focus.z > .46 || Math.abs(focus.y - y) * focus.z > .46) center(active, focus.z);
  }
  apply(focus || fit);
  toggle.onclick = event => {
    if (event.isTrusted) playButtonSound(toggle);
    if (region || (!picking && !focus)) {
      state.local = !region;
      state.focus = null;
      render();
      if (!event.detail) root.querySelector('.jw-scale')?.focus({ preventScroll: true });
      return;
    }
    layer.classList.add('jw-transition');
    if (focus) apply(fit);
    else center(active, 2);
  };
  layer.addEventListener('transitionend', event => {
    if (event.target === layer) layer.classList.remove('jw-transition');
  });
  view.addEventListener('wheel', event => {
    if (!event.deltaY) return;
    layer.classList.remove('jw-transition');
    event.preventDefault();
    const r = view.getBoundingClientRect();
    zoom(clamp((focus?.z || 1) * Math.exp(-event.deltaY / 550), 1, 2.8),
      (event.clientX - r.x) / r.width, (event.clientY - r.y) / r.height);
  }, { passive: false });
  // Keep browser focus from scrolling a transformed child out of its viewport.
  view.addEventListener('focusin', e => {
    if (focus && e.target.matches('.map-city:focus-visible')) center(e.target, focus.z);
  });
  const midpoint = () => {
    const [a, b = a] = pins.values();
    const r = view.getBoundingClientRect();
    return { x: ((a.x + b.x) / 2 - r.x) / r.width, y: ((a.y + b.y) / 2 - r.y) / r.height,
      span: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  const begin = () => { start = pins.size ? { ...midpoint(), state: focus || fit } : null; };
  // A two-finger gesture belongs to the atlas. Cancel the browser's synthetic
  // pinch so the first tap immediately afterwards still reaches the controls.
  view.addEventListener('touchstart', e => {
    if (e.cancelable && e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  view.addEventListener('pointerdown', e => {
    if (e.button !== 0 || pins.size === 2) return;
    layer.classList.remove('jw-transition');
    if (!pins.size) suppressClick = false;
    pins.set(e.pointerId, e);
    if (pins.size === 2) suppressClick = true;
    // Capture at the actual target so a tap still invokes the city button.
    e.target.setPointerCapture(e.pointerId);
    begin();
  });
  view.addEventListener('pointermove', e => {
    if (!start || !pins.has(e.pointerId)) return;
    pins.set(e.pointerId, e);
    const p = midpoint(), old = start.state;
    if (Math.hypot((p.x - start.x) * view.clientWidth, (p.y - start.y) * view.clientHeight) > 5) suppressClick = true;
    if (!suppressClick || (!focus && pins.size === 1)) return;
    const z = clamp(old.z * p.span / start.span, 1, 2.8);
    apply({ z, x: old.x + (start.x - .5) / old.z - (p.x - .5) / z, y: old.y + (start.y - .5) / old.z - (p.y - .5) / z });
  });
  function finish(e) { if (pins.delete(e.pointerId)) begin(); }
  view.addEventListener('pointerup', finish);
  view.addEventListener('pointercancel', finish);
  view.addEventListener('click', event => {
    if (event.detail && suppressClick) event.stopPropagation();
  }, true);
  unmount = () => { detach(); pins.clear(); };
}
