import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { officers, treasures } from '../src/jade/folio.js';
import { battleArt, itemPicture, portraitStyle } from '../src/jade/art.js';
import { CITY_POSITIONS } from '../src/game/MapData.js';
import { citadels, nativeTerrain, regionFrame } from '../src/jade/battle/regions.js';

const xml = readFileSync(new URL('../data/dat.xml', import.meta.url), 'utf8');
const names = (source, tag) => new Set([...source.matchAll(new RegExp('<' + tag + '\\s[^>]*?名称="([^"]+)"', 'g'))].map(m => m[1]));
const sizes = new Map();

function size(sheet) {
  if (!sizes.has(sheet)) {
    assert.match(sheet, /^(face|unit|item)-\d+$/);
    const file = readFileSync(new URL('../src/assets/jade/folio/' + sheet + '.webp', import.meta.url));
    assert.equal(file.toString('ascii', 8, 12), 'WEBP');
    const kind = file.toString('ascii', 12, 16);
    assert.ok(kind === 'VP8X' || kind === 'VP8 ', sheet + ' image header');
    const [w, h] = kind === 'VP8X' ? [file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1]
      : [file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff];
    assert.equal(w, h, sheet);
    sizes.set(sheet, w);
  }
  return sizes.get(sheet);
}

function checkSquare([sheet, columns, index], used) {
  const key = sheet + '/' + index;
  assert.ok(size(sheet) / columns >= 230, key);
  assert.ok(index >= 0 && index < columns * columns && !used.has(key), key);
  used.add(key);
}

test('每位武将都有独立头像与战场形象，含后续登场者', () => {
  const people = names(xml, '人物');
  assert.deepEqual(new Set(officers.keys()), people);
  const cells = new Set(), sprites = new Set();
  for (const name of people) {
    const { face, unit } = officers.get(name);
    checkSquare(face, cells);
    assert.ok(portraitStyle(name).includes(face[0] + '.webp'));
    const { x, y, width, height, url } = battleArt(name);
    const edge = size(unit[0]);
    assert.ok(url.endsWith(unit[0] + '.webp'));
    assert.ok(x >= 0 && y >= 0 && width >= 160 && height >= 160 && x + width <= edge && y + height <= edge, name);
    const key = [url, x, y].join(':');
    assert.ok(!sprites.has(key), name);
    sprites.add(key);
  }
  assert.equal(battleArt('未知人物'), null);
});

test('道具清单与图片一一对应', () => {
  const items = names(xml.match(/<道具清单>([\s\S]+?)<\/道具清单>/)[1], '道具');
  assert.deepEqual(new Set(treasures.keys()), items);
  const cells = new Set();
  for (const name of items) {
    const entry = treasures.get(name);
    checkSquare(entry, cells);
    assert.ok(itemPicture(name).includes(entry[0] + '.webp'));
  }
  assert.equal(itemPicture('未知物品'), '');
});

test('战场四角使用带透明通道的四象纹章图集', () => {
  const data = readFileSync(new URL('../src/assets/jade/battle/guardians.webp', import.meta.url));
  assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8X');
  assert.ok(data[20] & 16);
  const side = data.readUIntLE(24, 3) + 1;
  assert.equal(data.readUIntLE(27, 3) + 1, side);
  assert.ok(side % 2 === 0 && side >= 512);
});

test('38 座城楼互不复用，区域树木和山峰在透明图集范围内', () => {
  assert.deepEqual(new Set(citadels.keys()), new Set(Object.keys(CITY_POSITIONS)));
  const regions = new Map(), used = new Set();
  function check(page, index) {
    if (!regions.has(page)) {
      const data = readFileSync(new URL('../src/assets/jade/battle/' + page + '.webp', import.meta.url));
      assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8X');
      assert.ok(data[20] & 16, page + ' requires alpha');
      regions.set(page, [data.readUIntLE(24,3)+1, data.readUIntLE(27,3)+1]);
    }
    const [w,h] = regions.get(page);
    const [x,y,width,height] = regionFrame(page, index);
    assert.ok(x>=0 && y>=0 && width>270 && height>270 && x+width<=w && y+height<=h, page + '/' + index);
  }
  for (const [cityName,{page,index}] of citadels) {
    check(page,index);
    const slot = page + '/' + index;
    assert.ok(!used.has(slot), cityName);
    used.add(slot);
    for (const month of [1,4,7,10]) {
      const {tree,crags} = nativeTerrain({cityName}, month);
      assert.ok(tree>=6 && tree<=11);
      check('coast',tree);
      if (crags !== null) {
        assert.ok(crags>=12 && crags<=15);
        check('coast',crags);
      }
    }
  }
});
