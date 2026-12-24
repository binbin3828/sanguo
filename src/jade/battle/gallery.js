import { backCaption } from '../page.js';
import { buildFrontMap, campaignFronts } from '../../game/BattleFronts.js';
import { CITY_POSITIONS, expeditionApproach } from '../../game/MapData.js';
import { frontArt } from './frontArt.js';
import { difficulties } from '../../game/Difficulty.js';

const provinces=[
  ['北地','西凉 北平 襄平 安定 晋阳 平原 南皮 北海 天水 河内'],
  ['中原','徐州 濮阳 长安 邺 洛阳 许昌 小沛 下邳 宛城 寿春'],
  ['巴蜀','汉中 梓潼 成都 棉竹 云南 巴郡'],
  ['荆楚','襄阳 江夏 武陵 长沙 零陵 桂阳'],
  ['江东','建业 吴 庐江 会稽 柴桑 豫章']
].map(([region,cities])=>({region,cities:cities.split(' ')}));
const bearings={N:'北',S:'南',W:'西',E:'东',NW:'西北',NE:'东北',SW:'西南',SE:'东南'};
const ink={'.':'#e5c78c',g:'#aabc70',F:'#3b714c',M:'#887666',V:'#ffdf68',K:'#c45622',
  '~':'#287c95',f:'#79c1b3',b:'#f5ba67','#':'#494539','+':'#ffe7aa',C:'#b01916'};
const terrainKey=[['V','村 +10%'],['K','营 +20%'],['~','水'],['f','滩'],['b','桥'],['+','门'],['#','墙']];
const cities = Object.keys(CITY_POSITIONS);
let view = 'scroll';
let shelf;

// Use the small canvas itself. Each successive wash recedes into the void
// along playable edges, leaving bridge ends, walls and land untouched.
function shadeOutside(brush, tiles, dx, dy) {
  const edge = Math.min(dx, dy) * .09;
  for (const [inset, color] of [[0, '#102c24a6'], [edge, '#102c245c'], [edge * 2, '#102c245c']]) {
    brush.beginPath();
    tiles.forEach((row, y) => row.forEach((tile, x) => {
      if (tile !== null) return;
      const left = row[x - 1] ? inset : 0, right = row[x + 1] ? inset : 0;
      const top = tiles[y - 1]?.[x] ? inset : 0, bottom = tiles[y + 1]?.[x] ? inset : 0;
      brush.rect(x * dx + left, y * dy + top, dx - left - right, dy - top - bottom);
    }));
    brush.fillStyle = color;
    brush.fill();
  }
}

// A single city's thumbnails survive a mode change or a first-column pick.
// Keep only its shared source sheets, never the full-size composite canvases.
function previewShelf(city) {
  const images = new Map(), cards = new Map();
  function load(name) {
    if (images.has(name)) return images.get(name);
    const image = new Image();
    image.decoding = 'async';
    image.src = new URL('../../assets/jade/battle/' + name, import.meta.url).href;
    const decoded = image.decode().then(() => image).catch(error => {
      images.delete(name);
      throw error;
    });
    if (name.endsWith('.png') || name.endsWith('/court.webp')) images.set(name, decoded);
    return decoded;
  }
  async function preview(from) {
    const columns = [{sourceId: cities.indexOf(from), count: 1}];
    const map = buildFrontMap(cities.indexOf(city), columns, null, 0, 1);
    const page = await frontArt(map, load);
    if (!page) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 288;
    canvas.height = Math.round(page.height * canvas.width / page.width);
    const brush = canvas.getContext('2d');
    brush.imageSmoothingQuality = 'high';
    brush.drawImage(page, 0, 0, canvas.width, canvas.height);
    page.width = page.height = 0;
    const x = canvas.width / map.width, y = canvas.height / map.height;
    shadeOutside(brush, map.tiles, x, y);
    // Carry the same red-and-gold objective through both views.
    brush.beginPath();
    brush.arc((map.objective.x + .5) * x, (map.objective.y + .5) * y, x * .49, 0, Math.PI * 2);
    brush.fillStyle = '#b12e19';
    brush.fill();
    brush.strokeStyle = '#fff5ac';
    brush.lineWidth = 3;
    brush.stroke();
    return canvas;
  }
  return { city, card(from) {
    if (!cards.has(from)) cards.set(from, preview(from).catch(() => {
      cards.delete(from);
      return null;
    }));
    return cards.get(from);
  }};
}

// The tactical SVG is always in the markup. It stays visible on older
// WebViews, while waiting for a sheet, and if any one segment cannot decode.
if (globalThis.customElements && !customElements.get('front-survey')) {
  customElements.define('front-survey', class extends HTMLElement {
    connectedCallback() {
      this.onchange = event => {
        if (event.target.name !== 'front-view') return;
        view = this.dataset.view = event.target.value;
        this.observeCards();
      };
      queueMicrotask(() => { if (this.isConnected) this.observeCards(); });
    }
    disconnectedCallback() {
      this.observer?.disconnect();
      queueMicrotask(() => {
        if (document.querySelector('front-survey')?.dataset.city !== shelf?.city) shelf = null;
      });
    }
    observeCards() {
      this.observer?.disconnect();
      if (this.dataset.view !== 'scroll') return;
      const city = this.dataset.city;
      if (shelf?.city !== city) shelf = previewShelf(city);
      const current = shelf;
      const show = async slot => {
        const canvas = await current.card(slot.dataset.origin);
        if (canvas && slot.isConnected) {
          slot.append(canvas);
          slot.classList.add('has-scroll');
        }
      };
      const slots = this.querySelectorAll('.front-thumbnail:not(.has-scroll)');
      if (!globalThis.IntersectionObserver) return slots.forEach(show);
      this.observer = new IntersectionObserver((entries, observer) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting || !target.isConnected || this.dataset.view !== 'scroll') continue;
          observer.unobserve(target);
          show(target);
        }
      });
      slots.forEach(slot => this.observer.observe(slot));
    }
  });
}

// Draw directly from the playable cells. One path per pigment keeps the
// actual silhouettes and crossings lightweight on older WebViews.
function miniature(rows) {
  const paths={};
  let core='';
  rows.forEach((row,y)=>[...row].forEach((t,x)=>{
    if(!ink[t])return;
    paths[t]=(paths[t]||'')+'M'+x+' '+y+'h1v1h-1Z';
    if(t==='C')core='<circle cx="'+(x+.5)+'" cy="'+(y+.5)+'" r="1.12" fill="#b12e19" stroke="#fff5ac" stroke-width=".36"/>';
  }));
  return '<svg aria-hidden="true" viewBox="0 0 '+rows[0].length+' '+rows.length+'">'+
    Object.entries(paths).map(([t,d])=>'<path shape-rendering="crispEdges" fill="'+ink[t]+'" d="'+d+'"/>').join('')+core+'</svg>';
}

export function battleGallery(name='徐州',pair=null,difficulty='standard') {
  const active=provinces.find(group=>group.cities.includes(name));
  const city=campaignFronts[name];
  const roads=Object.entries(city.roads);
  const kinds=new Set([...city.court,...roads.flatMap(([,road])=>road.rows)].join(''));
  const cards=roads.map(([from,road])=>`
    <button class="front-card" data-action="front-practice" data-from="${from}" ${pair?'aria-pressed="'+(pair.first===from)+'"':''}>
      <span class="front-thumbnail" data-origin="${from}" aria-hidden="true">${miniature([...city.court,...road.rows])}</span>
      <span class="front-copy"><small>${bearings[expeditionApproach(from,name)]}路 · 自${from}出兵</small>
        <strong>${road.name}</strong><span>${road.tactic}</span></span>
      <b>${!pair?'出战':!pair.first?'选定':pair.first===from?'主攻':'合围'}</b>
    </button>`).join('');
  return `<main class="battle-gallery">
    <header><button data-action="menu" aria-label="返回首页">${backCaption}</button><h1>天下战图</h1>
      <p>战场演练 · 独立于正式存档</p></header>
    <nav aria-label="选择地域">${provinces.map(p=>`<button data-action="front-city" data-city="${p.cities[0]}" aria-pressed="${p===active}">${p.region}</button>`).join('')}</nav>
    <section class="front-list">
      <div class="front-cities" role="group" aria-label="选择攻打的城池">${active.cities.map(n=>`<button data-action="front-city" data-city="${n}" aria-pressed="${n===name}">${n}</button>`).join('')}</div>
      <front-survey data-city="${name}" data-view="${view}">
      <div class="front-caption">
        <h2>${name} <span>· ${city.name}</span></h2>
        <div class="front-view" role="radiogroup" aria-label="来路预览方式">
          ${[['scroll','画卷'],['terrain','战术图']].map(([value,label])=>`<label><input type="radio" name="front-view" value="${value}" ${view===value?'checked':''}><span>${label}</span></label>`).join('')}
        </div>
      </div>
      <div class="front-difficulty" role="group" aria-label="演练难度">
        ${difficulties.map(level=>`<button data-action="front-difficulty" data-id="${level.id}" aria-pressed="${difficulty===level.id}">${level.name}</button>`).join('')}
      </div>
      <p class="front-difficulty-note">${difficulties.find(d=>d.id===difficulty).features[2]}</p>
      <div class="front-choices"><small>${roads.length} 条来路</small>
      ${roads.length>1?`<div class="front-mode">
        <button data-action="front-mode" data-mode="solo" aria-pressed="${!pair}">单路进攻</button>
        <button data-action="front-mode" data-mode="pair" aria-pressed="${!!pair}">两路合围</button></div>`:''}
      </div>
      ${pair&&roads.length>1?`<p role="status">${pair.first?pair.first+'军主攻，选另一条来路合围。再点主攻可取消。':'先选主攻来路，再选一路合围。两军共用粮草。'}</p>`:''}
      <div class="front-key" aria-label="战术图地形与防御加成">${terrainKey.filter(([t])=>kinds.has(t)).map(([t,label])=>
        `<span style="--swatch:${ink[t]}">${city.seaSplit&&t==='~'?'海':label}</span>`).join('')}</div>
      <div class="front-cards">${cards}</div>
      </front-survey>
    </section>
  </main>`;
}
