import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { officers, treasures } from '../src/jade/folio.js';
import { battleArt, itemPicture, portraitStyle } from '../src/jade/art.js';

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
