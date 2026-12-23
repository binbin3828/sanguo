import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { makeBattleMap } from '../src/game/BattleCore.js';
import { campaignFronts } from '../src/game/BattleFronts.js';
import { CITY_POSITIONS, EXPEDITION_NEIGHBORS } from '../src/game/MapData.js';
import { battlefieldAtlas } from '../src/jade/battle/atlas.js';
import { frontArt, frontRect, paintedFront } from '../src/jade/battle/frontArt.js';
import { mapInset } from '../src/jade/battle/overview.js';
import { cameraFor } from '../src/jade/battle/projection.js';
import { puyangRect, reedbeds } from '../src/jade/battle/puyang.js';
import { scrollHash } from '../src/jade/battle/scrollHash.js';
import { scrollIndex } from '../src/jade/battle/scrollIndex.js';

const cities = Object.keys(CITY_POSITIONS);
const id = name => cities.indexOf(name);
const targets = cities.filter(c => !['徐州', '濮阳'].includes(c));
const path = (city, from) => 'scrolls/' + id(city) + '/' + (from ? id(from) : 'court') + '.webp';
function battle(city, ...origins) {
  const columns = origins.map(from => ({ sourceId: id(from), count: 4 }));
  return makeBattleMap(columns[0].sourceId, id(city), columns);
}

// Read dimensions from the three valid WebP headers without a native codec.
function dimensions(data) {
  assert.equal(data.toString('ascii', 0, 4), 'RIFF');
  assert.equal(data.readUInt32LE(4) + 8, data.length);
  assert.equal(data.toString('ascii', 8, 12), 'WEBP');
  switch (data.toString('ascii', 12, 16)) {
    case 'VP8X': return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
    case 'VP8L': {
      assert.equal(data[20], 0x2f);
      const packed = data.readUInt32LE(21);
      return [(packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1];
    }
    case 'VP8 ': return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
    default: assert.fail('未知 WebP 格式');
  }
}

test('36 座内城和 100 条外场的画卷尺寸、地形版本与文件内容', () => {
  const seen = new Map();
  assert.deepEqual(Object.keys(scrollIndex).sort(), [...targets].sort());
  assert.equal(targets.length, 36);
  for (const city of targets) {
    const design = campaignFronts[city], index = scrollIndex[city];
    assert.deepEqual(Object.keys(index.roads).sort(), [...EXPEDITION_NEIGHBORS[city]].sort(), city);
    for (const from of [null, ...EXPEDITION_NEIGHBORS[city]]) {
      const rows = from ? design.roads[from].rows : design.court;
      const name = path(city, from);
      assert.equal(scrollHash(rows), from ? index.roads[from] : index.court, name);
      const data = readFileSync(new URL('../src/assets/jade/battle/' + name, import.meta.url));
      assert.deepEqual(dimensions(data), [rows[0].length * 80, rows.length * 58], name);
      const digest = createHash('sha256').update(data).digest('hex');
      assert.ok(!seen.has(digest), name + ' 重复使用了 ' + seen.get(digest));
      seen.set(digest, name);
    }
  }
  assert.equal(seen.size, 136);
});

// Keep registration tests independent of image decoding. Record the exact
// canvas operations used by the GPU texture and by the overview.
function canvasRecorder(t) {
  const draws = [];
  const ctx = {
    drawImage: (...args) => draws.push(args),
    createLinearGradient: () => ({ addColorStop() {} }),
    save() {}, restore() {}, scale() {}, translate() {}, transform() {}, fillRect() {},
    beginPath() {}, closePath() {}, rect() {}, clip() {}, stroke() {}, fill() {},
    moveTo() {}, lineTo() {}, arc() {}
  };
  globalThis.document = { createElement() {
    const fills = [];
    const brush = { ...ctx, fillRect: (...args) => fills.push(args) };
    return { fills, getContext: () => brush };
  } };
  t.after(() => { delete globalThis.document; });
  return draws;
}

function partsFor(map) {
  return [map.court, ...map.fronts].map(part => ({
    name: path(map.cityName, part.sourceName),
    width: map.court.width * 80, height: part.height * 58,
    x: part.x * 80, y: part.y * 58
  }));
}

test('单路与合围都只加载当场所需分片，入城道路、城门和核心逐格对齐', async t => {
  const draws = canvasRecorder(t);
  let singles = 0, pairs = 0;
  for (const city of targets) {
    const origins = EXPEDITION_NEIGHBORS[city];
    for (const [i, first] of origins.entries()) {
      for (const second of [null, ...origins.slice(i + 1)]) {
        const map = battle(city, ...[first, second].filter(Boolean));
        const parts = partsFor(map), loaded = [];
        const label = city + ' · ' + first + (second ? '、' + second : '');
        assert.ok(paintedFront(map), label);
        draws.length = 0;
        const panorama = await frontArt(map, name => {
          loaded.push(name);
          return parts.find(part => part.name === name);
        });
        assert.deepEqual(loaded, parts.map(part => part.name), label);
        assert.deepEqual(frontRect(map), [0, 0, panorama.width, panorama.height], label);
        assert.deepEqual(puyangRect(map), [0, 0, map.width * 80, map.height * 58], label);
        const expected=parts.map((p,j)=>{
          if(!j||!second||!map.offshore)return [p,p.x,p.y];
          const cut=campaignFronts[city].seaSplit*80;
          const x=j===1?0:cut, w=j===1?cut:p.width-cut;
          return [p,x,0,w,p.height,x,p.y,w,p.height];
        });
        assert.deepEqual(draws.slice(0,parts.length),expected,label);
        const court = parts[0];
        const seam = draws.slice(parts.length);
        if(map.offshore)assert.deepEqual(seam,[],label+' 海湾不能填补土路');
        if (second) {
          const wing = court.x, y = court.height - 58;
          assert.equal(wing * 2 + court.width, panorama.width, label);
          const filled = new Set();
          for (const [page,sx,sy,sw,sh,tx,ty,tw,th] of seam.splice(0, 2*map.court.x)) {
            assert.equal(page, court, label);
            const source = Math.floor(sx / 80);
            assert.equal(campaignFronts[city].court.at(-1)[source], '.', label);
            assert.notEqual(campaignFronts[city].court.at(-2)[source], '+', label);
            assert.ok(sx + sw <= (source+1)*80 && sy >= y && sy + sh <= y+58);
            assert.ok(tx < wing || tx >= wing + court.width);
            assert.deepEqual([ty,tw,th], [y,80,58]);
            filled.add(tx);
          }
          assert.equal(filled.size, 2*map.court.x, label);
          pairs++;
        } else singles++;
        for (const [road, sx, sy, sw, sh, x, y, w, h] of seam) {
          assert.ok(y >= court.height - 10 && y < court.height, label);
          assert.deepEqual([x, y, w, h, sh], [road.x + sx, court.height - 1 - sy, sw, 1, 1], label);
          for (let col = x / 80; col < (x + w) / 80; col++) {
            assert.ok(['plain', 'grass'].includes(map.tiles[map.court.height][col]), label);
            assert.ok(['plain', 'grass'].includes(map.tiles[map.court.height-1][col]), label+' 勿覆盖濠桥');
          }
        }
      }
    }
  }
  assert.deepEqual([singles, pairs], [100, 113]);
});

test('旧档、异版地形、错位、越界和不匹配的画卷退回真实地形', async () => {
  const base = battle('建业', '许昌', '庐江');
  assert.ok(paintedFront(base));
  const changes = [
    m => { delete m.scene; }, m => { delete m.court; }, m => { delete m.fronts; },
    m => m.court.x++, m => m.objective.x++, m => m.fronts[0].x++,
    m => m.fronts[0].sourceId++, m => m.fronts[0].height--,
    m => { m.tiles[m.objective.y][m.objective.x] = 'plain'; },
    m => { m.tiles[m.court.height][m.court.width] = 'plain'; },
    m => { m.tiles[m.court.height][0] = 'city'; }
  ];
  for (const change of changes) {
    const map = structuredClone(base);
    change(map);
    assert.equal(paintedFront(map), false);
    assert.equal(await frontArt(map, () => assert.fail('旧地图不能加载新画卷')), null);
  }
  const index = scrollIndex.建业.roads, current = index.庐江;
  try {
    index.庐江 = 's0-00000000';
    assert.equal(paintedFront(base), false);
    assert.ok(paintedFront(battle('建业', '许昌')));
  } finally { index.庐江 = current; }
  const parts = partsFor(base);
  await assert.rejects(frontArt(base, name => {
    const p = parts.find(part => part.name === name);
    return p === parts[2] ? { ...p, width: p.width - 1 } : p;
  }), /尺寸/);
});

test('缩放、全图与复位保留同一张画卷，不重绘小地图底图', async t => {
  const draws = canvasRecorder(t);
  const map = battle('成都', '云南', '巴郡'), parts = partsFor(map);
  const panorama = await frontArt(map, name => parts.find(p => p.name === name));
  const camera = cameraFor(map, 390, 550);
  const ground = {}, verge = {};
  const atlas = { panorama, verge, from: () => ({ source: {} }),
    terrain: Array.from({ length: 12 }, () => ({ source: { resource: {} }, frame: {} })) };
  const overview = mapInset(map, ground, atlas);
  const root = { style: { setProperty() {} }, querySelectorAll: () => [] };
  draws.length = 0;
  overview.layout(root, camera);
  assert.deepEqual(draws[0], [panorama, ...frontRect(map), 0, 0, map.width, map.height]);
  assert.equal(draws[1][0], verge);
  draws.length = 0;
  camera.zoomAt({x:100,y:100},1.22);
  overview.layout(root, camera);
  camera.view(camera.middle,camera.fit);
  overview.layout(root, camera);
  camera.openReedbeds(map.attackerSpawns[0]);
  overview.layout(root, camera);
  assert.equal(draws.length,0);
  const flags = [];
  const sprite = { texture: { source: {} }, position: { set() {} }, scale: { set() {} } };
  const sheet = reedbeds({ Sprite: class {} }, atlas, { floor: { addChild: () => sprite } }, map);
  sheet.align(camera.plane, flags);
  assert.deepEqual(flags, []);
});

test('缺来路图回退到基础地形，单缺边缘画卷时只遮蔽不可进入区域', async t => {
  canvasRecorder(t);
  const map = battle('洛阳', '长安', '邺'), parts = partsFor(map);
  let missingRoad = true;
  globalThis.Image = class {
    async decode() {
      const part = parts.find(p => this.src.endsWith(p.name));
      if (missingRoad && part === parts[2]) throw new Error('missing scroll');
      if (this.src.endsWith('front-verge.png')) throw new Error('missing verge');
      this.width = part?.width ?? 1254;
      this.height = part?.height ?? 1254;
    }
  };
  t.after(() => { delete globalThis.Image; });
  const warning = t.mock.method(console, 'warn', () => {});
  class Texture {
    constructor(data) { Object.assign(this, data); }
    static from(resource) { return new Texture({ source: resource }); }
    destroy() {}
  }
  const PIXI = { Texture, Rectangle: class {} };
  const atlas = await battlefieldAtlas(PIXI, [], map, 1);
  assert.equal(atlas.panorama, null);
  assert.equal(atlas.terrain.length, 12);
  assert.ok(warning.mock.calls.some(c => c.arguments[1]?.message === 'missing scroll'));
  atlas.dispose();
  missingRoad = false;
  const fallback = await battlefieldAtlas(PIXI, [], map, 1);
  assert.ok(fallback.panorama);
  const { verge } = fallback, cell = verge.width / map.width;
  assert.deepEqual(verge.fills, map.tiles.flatMap((row, y) =>
    row.flatMap((tile, x) => tile === null ? [[x * cell, y * cell, cell, cell]] : [])));
  fallback.dispose();
});

test('逐城底画分配唯一，每扇门都有与门楼方向相符的前后落点', async () => {
  const { segments } = await import('./scrolls/index.mjs');
  const { design } = await import('./scrolls/designs.mjs');
  const used = new Set();
  let gates = 0;
  const open = tile => Boolean(tile) && !' #~'.includes(tile);
  for (const spec of segments) {
    const { sheet, col, row, rows: height } = design(spec);
    const key = [sheet, col, row].join('/');
    assert.ok(!used.has(key), key);
    assert.ok(col >= 0 && col < 2 && row >= 0 && row < height, key);
    used.add(key);
    for (const [y, line] of spec.rows.entries()) for (const {index: x} of line.matchAll(/\+/g)) {
      const where = spec.city + ' ' + spec.name + ' 门 ' + x + ',' + y;
      const across = line[x-1] !== '#' && line[x+1] !== '#';
      const up = spec.rows[y-1]?.[x], down = spec.rows[y+1]?.[x];
      assert.equal(across, up === '#' || down === '#', where);
      if(across&&(x===0||x===line.length-1)){
        // The road turns below the side doorway and follows the outside
        // of the wall to the city apron.
        assert.equal(up,'#',where);
        assert.ok(open(line[x===0?1:x-1]),where);
        assert.ok(spec.rows.slice(y+1).every(row=>open(row[x])),where);
      }else assert.ok(across ? open(line[x-1]) && open(line[x+1]) : open(up) && open(down), where);
      gates++;
    }
  }
  assert.equal(gates, 136);
  assert.equal(used.size, 136);
});
