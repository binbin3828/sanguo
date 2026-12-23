import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { campaignFronts } from '../src/game/BattleFronts.js';
import { CITY_POSITIONS, EXPEDITION_NEIGHBORS } from '../src/game/MapData.js';
import { battleGallery } from '../src/jade/battle/gallery.js';

test('天下战图保留每一条来路的战术简图、说明和主副攻操作', () => {
  for (const [target, roads] of Object.entries(EXPEDITION_NEIGHBORS)) {
    const solo = battleGallery(target);
    assert.match(solo, /role="radiogroup" aria-label="来路预览方式"/);
    assert.match(solo, /class="front-key".*村 \+10%.*营 \+20%/s);
    if(target==='北海'){
      const key=solo.match(/class="front-key"[^>]*>(.*?)<\/div>/s)[1];
      assert.match(key,/>海</);
      assert.doesNotMatch(key,/>[门墙桥]</);
    }
    assert.equal(solo.match(/type="radio" name="front-view"/g).length, 2);
    assert.equal(solo.match(/class="front-thumbnail"/g).length, roads.length);
    assert.equal(solo.match(/<svg aria-hidden="true"/g).length, roads.length);
    assert.equal(solo.match(/data-action="front-practice"/g).length, roads.length);
    assert.ok(!solo.includes('<img') && !solo.includes('.webp'), '不能预载所有来路');
    for (const from of roads) {
      assert.ok(solo.includes('data-origin="' + from + '"'));
      assert.ok(solo.includes(campaignFronts[target].roads[from].tactic));
    }
    if (roads.length > 1) {
      const pair = battleGallery(target, { first: roads[0] });
      assert.ok(pair.includes('data-from="' + roads[0] + '" aria-pressed="true"'));
      assert.ok(pair.includes(roads[0] + '军主攻'));
      assert.equal(pair.match(/<b>合围<\/b>/g).length, roads.length - 1);
    }
  }
});

test('按需复用画卷，108 条来路的缩略图只遮蔽图外区域，濮阳徐州保留专属底图', async t => {
  const names = Object.keys(CITY_POSITIONS), urls = [];
  let Survey, active, missing = '';
  globalThis.customElements = { get: () => Survey, define(tag, ctor) { Survey = ctor; } };
  globalThis.HTMLElement = class {};
  globalThis.IntersectionObserver = class {
    constructor(callback) { this.callback = callback; this.slots = new Set(); }
    observe(slot) { this.slots.add(slot); }
    unobserve(slot) { this.slots.delete(slot); }
    disconnect() { this.slots.clear(); }
    async show(slot) {
      assert.ok(this.slots.has(slot));
      this.callback([{ target: slot, isIntersecting: true }], this);
      await setImmediate();
    }
  };
  globalThis.Image = class {
    async decode() {
      const file = this.src.split('/battle/').at(-1);
      urls.push(file);
      if (file === missing) throw new Error('缺图');
      if (file.endsWith('.png')) {
        [this.width, this.height] = file === 'puyang.png' ? [941, 1672] :
          file === 'xuzhou-court.png' ? [1774, 887] : [1254, 1254];
      } else {
        const [, city, source] = file.slice(0, -5).split('/');
        const design = campaignFronts[names[city]];
        const rows = source === 'court' ? design.court : design.roads[names[source]].rows;
        this.width = rows[0].length * 80;
        this.height = rows.length * 58;
      }
    }
  };
  globalThis.document = {
    querySelector: () => active,
    createElement() {
      const c = {
        save() {}, restore() {}, scale() {}, fillRect() {}, drawImage() {},
        masks: [], beginPath() { this.boxes = []; },
        rect(...box) { this.boxes.push(box); },
        arc(x, y) { this.core = [x, y]; },
        fill() { if (this.boxes.length) this.masks.push(this.boxes); }, stroke() {}
      };
      return { getContext: () => c };
    }
  };
  t.after(() => {
    for (const key of ['customElements', 'HTMLElement', 'IntersectionObserver', 'Image', 'document']) delete globalThis[key];
  });
  const { battleGallery: render } = await import('../src/jade/battle/gallery.js?test-gallery');
  async function mount(city) {
    if (active) {
      active.isConnected = false;
      active.disconnectedCallback();
    }
    const slots = EXPEDITION_NEIGHBORS[city].map(origin => ({
      isConnected: true, dataset: { origin }, classList: { add() {} },
      append(canvas) { this.canvas = canvas; }
    }));
    active = new Survey();
    active.dataset = { city, view: 'scroll' };
    active.isConnected = true;
    active.querySelectorAll = () => slots.filter(s => !s.canvas);
    active.connectedCallback();
    await setImmediate();
    return slots;
  }
  const choices = await mount('建业');
  assert.deepEqual(urls, []);
  await active.observer.show(choices[0]);
  assert.deepEqual(urls, ['scrolls/22/court.webp', 'scrolls/22/17.webp']);
  const first = choices[0].canvas;
  assert.ok(first.getContext('2d').core);
  active.onchange({ target: { name: 'front-view', value: 'terrain' } });
  assert.equal(active.observer.slots.size, 0);
  assert.ok(render('建业', { first: '小沛' }).includes('data-view="terrain"'));
  active.onchange({ target: { name: 'front-view', value: 'scroll' } });
  await active.observer.show(choices[1]);
  assert.deepEqual(urls.slice(2), ['scrolls/22/23.webp']);
  const rerendered = await mount('建业');
  await active.observer.show(rerendered[0]);
  assert.equal(rerendered[0].canvas, first);
  assert.equal(urls.length, 3);
  const other = rerendered[2];
  missing = 'scrolls/22/' + names.indexOf(other.dataset.origin) + '.webp';
  await active.observer.show(other);
  assert.equal(other.canvas, undefined);
  for (const [city, images] of [['濮阳', ['puyang.png', 'puyang-roads.png']], ['徐州', ['xuzhou-court.png', 'xuzhou-roads.png']]]) {
    const [first, second] = await mount(city);
    urls.length = 0;
    await active.observer.show(first);
    await active.observer.show(second);
    assert.ok(first.canvas && second.canvas);
    // The reed-bank drill crops both parts from one page. Load the
    // separate road painting only once another approach needs it.
    assert.deepEqual(urls, first.dataset.origin==='南皮'&&city==='濮阳'
      ? [images[0],'front-yards.png',images[1]] : [...images,'front-yards.png']);
  }
  missing = '';
  let count = 0;
  for (const city of names) {
    const design = campaignFronts[city];
    for (const slot of await mount(city)) {
      await active.observer.show(slot);
      const from = slot.dataset.origin, label = from + ' → ' + city;
      const rows = [...design.court, ...design.roads[from].rows];
      const { canvas } = slot;
      assert.ok(canvas, label + ' 未生成实景缩略图，请核对地形版本和图片尺寸');
      assert.equal(canvas.width, 288, label);
      const dx = canvas.width / rows[0].length, dy = canvas.height / rows.length;
      const outside = rows.flatMap((row, y) => [...row].flatMap((t, x) =>
        t === ' ' ? [[x * dx, y * dy, dx, dy]] : []));
      const { masks } = canvas.getContext('2d');
      assert.deepEqual(masks[0] ?? [], outside, label + ' 边缘不符合战棋地图');
      assert.equal(masks.length, outside.length ? 3 : 0, label);
      for (const layer of masks.slice(1)) {
        assert.equal(layer.length, outside.length, label);
        layer.forEach(([x, y, w, h], i) => {
          const [left, top] = outside[i];
          assert.ok(x >= left && y >= top && x + w <= left + dx + 1e-8 && y + h <= top + dy + 1e-8,
            label + ' 柔化层越过了可玩格边界');
          assert.ok(x <= left + dx / 2 && y <= top + dy / 2 && x + w >= left + dx / 2 && y + h >= top + dy / 2,
            label + ' 不可站人位置未遮蔽');
        });
      }
      count++;
    }
  }
  assert.equal(count, 108);
  assert.ok(!urls.some(file => file.includes('front-verge')), '缩略图不需加载全尺寸边缘图');
});
