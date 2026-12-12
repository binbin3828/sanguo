import { CITY_POSITIONS, expeditionApproach } from './MapData.js';
import { buildCityBattlefield } from './CityBattlefields.js';
import { CLASSIC_TERRAIN_ROWS } from './ClassicBattleMaps.js';
import { showcaseRoutes, shapeShowcase } from './ShowcaseMaps.js';

export const MAP_NAMES = ['北方开阔', '西北关隘', '荆南林谷', '大河争桥', '江淮水网', '海港登陆', '都城纵深'];
export const MAX_BATTLE_GENERALS = 10;
const CITY_GROUPS = [
  '北平 南皮 邺 平原 濮阳 许昌 小沛',
  '西凉 安定 天水 晋阳 河内 汉中 梓潼 棉竹 巴郡 云南',
  '襄平 武陵 零陵 桂阳',
  '徐州 下邳 寿春 襄阳 江夏 柴桑 长沙 豫章',
  '庐江 建业',
  '北海 吴 会稽',
  '洛阳 长安 宛城 成都'
].map(names => new Set(names.split(' ')));
const CLASSIC_BASE = [4, 6, 1, 0, 3, 5, 4];
const TERRAIN = { P: 'plain', G: 'grass', C: 'city', V: 'village', F: 'forest', M: 'mountain', W: 'river', K: 'camp' };
const SIZE = 32;
const key = (x, y) => `${x},${y}`;
const ATTACK_CENTERS = {
  N: [16, 2], NE: [29, 4], E: [29, 16], SE: [29, 29],
  S: [16, 29], SW: [4, 29], W: [4, 16], NW: [2, 2]
};
const LEAD_OFFSETS = [[0, 0], [-1, 0], [0, 1], [1, 0], [0, -1]];
const ATTACK_OFFSETS = [...LEAD_OFFSETS, [-2, 1], [2, -1], [-1, -2], [1, 2], [2, 1]];
const DEFENSE_OFFSETS = [...LEAD_OFFSETS, [-1, 1], [1, 1], [-1, -1], [1, -1], [0, 2]];

// Leave sea between the outlying islands and the city so staging still requires a crossing.
const BEIHAI_ISLANDS = [
  { x: 12, y: 11, rows: [
    'WWWWGWWWWWW',
    'WWWWPGPWWWW',
    'WWWPPPGPWWW',
    'WWMGFGPMMWW',
    'WWMGVMGGMWW',
    'WWMGPPCFMWW',
    'WWPGPPGMFWW',
    'WWGPPGMMWWW',
    'WWGPGPWWWWW',
    'WWWPPGWWWWW'
  ] },
  { x: 11, y: 7, rows: ['MP', 'GM'] },
  { x: 23, y: 8, rows: ['WMP', 'GMM'] },
  { x: 8, y: 22, rows: ['WMM', 'GPM', 'WPM'] }
];

function beihaiTerrain() {
  const tiles = Array.from({ length: SIZE }, () => Array(SIZE).fill('river'));
  for (const { x, y, rows } of BEIHAI_ISLANDS) {
    rows.forEach((row, dy) => {
      for (const [dx, terrain] of [...row].entries()) tiles[y + dy][x + dx] = TERRAIN[terrain];
    });
  }
  return tiles;
}

// Keep the regional terrain, but give each city a stable layout of its own.
// The seed depends only on the destination, never on the attacker or game RNG.
function cityTerrain(tiles, cityName, template) {
  let seed = 2166136261;
  for (const char of cityName) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  // Preserve the coastline's geographic orientation, while rotating inland maps.
  const turns = template === 5 ? 0 : Math.floor(random() * 4);
  for (let i = 0; i < turns; i++) tiles = tiles[0].map((_, x) => tiles.map(row => row[x]).reverse());
  // Keep Xiliang's existing ridges and leave more open ground between them.
  const features = cityName === '西凉' ? ['plain', 'grass', 'forest', 'plain', 'plain']
    : template === 1 ? ['mountain', 'grass', 'forest']
    : template === 2 ? ['forest', 'forest', 'grass']
    : ['grass', 'forest', 'grass'];
  for (let i = 0; i < 12; i++) {
    const cx = 2 + Math.floor(random() * 28), cy = 2 + Math.floor(random() * 28);
    const rx = 2 + Math.floor(random() * 4), ry = 2 + Math.floor(random() * 3);
    const terrain = features[Math.floor(random() * features.length)];
    for (let y = Math.max(0, cy - ry); y <= Math.min(31, cy + ry); y++) {
      for (let x = Math.max(0, cx - rx); x <= Math.min(31, cx + rx); x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1) continue;
        if (['plain', 'grass', 'forest'].includes(tiles[y][x])) tiles[y][x] = terrain;
      }
    }
  }
  return tiles;
}

function addCapitalDefense(tiles, city) {
  for (let y = city.y - 4; y <= city.y + 4; y++) {
    for (let x = city.x - 4; x <= city.x + 4; x++) {
      if (x < 1 || y < 1 || x >= 31 || y >= 31) continue;
      if (Math.abs(x - city.x) === 4 || Math.abs(y - city.y) === 4) {
        tiles[y][x] = x === city.x && Math.abs(y - city.y) === 4 ? 'bridge' : 'river';
      }
    }
  }
  for (const x of [city.x - 8, city.x + 8]) if (x > 0 && x < 31) tiles[city.y][x] = 'camp';
}

// Make the cheapest landward path passable. Rivers crossed by it become explicit bridges.
function connectLandRoute(tiles, start, end) {
  const pending = [{ ...start, cost: 0 }];
  const best = new Map([[key(start.x, start.y), 0]]), previous = new Map();
  while (pending.length) {
    pending.sort((a, b) => a.cost - b.cost);
    const point = pending.shift(), position = key(point.x, point.y);
    if (point.cost !== best.get(position)) continue;
    if (point.x === end.x && point.y === end.y) break;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x = point.x + dx, y = point.y + dy;
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
      const next = key(x, y);
      const cost = point.cost + (tiles[y][x] === 'river' ? 8 : tiles[y][x] === 'mountain' ? 2 : 1);
      if (cost >= (best.get(next) ?? Infinity)) continue;
      best.set(next, cost); previous.set(next, position); pending.push({ x, y, cost });
    }
  }
  const origin = key(start.x, start.y);
  let position = key(end.x, end.y);
  while (position !== origin && previous.has(position)) {
    const [x, y] = position.split(',').map(Number);
    if (tiles[y][x] === 'river') tiles[y][x] = 'bridge';
    position = previous.get(position);
  }
}

function approachSide(from, to) {
  const dx = from[0] - to[0], dy = from[1] - to[1];
  if (Math.abs(dx) > Math.abs(dy) * 1.5) return dx < 0 ? 'W' : 'E';
  if (Math.abs(dy) > Math.abs(dx) * 1.5) return dy < 0 ? 'N' : 'S';
  return `${dy < 0 ? 'N' : 'S'}${dx < 0 ? 'W' : 'E'}`;
}

const shift = ({ x, y }, [dx, dy]) => ({ x: x + dx, y: y + dy });
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const isDry = (tiles, { x, y }) => !['river', 'wall'].includes(tiles[y][x]);

function formationBox({ x, y }, halfWidth, above, below) {
  const points = [];
  for (let row = y - above; row <= y + below; row++) {
    for (let column = x - halfWidth; column <= x + halfWidth; column++) points.push({ x: column, y: row });
  }
  return points;
}

function closestCenters(anchor, padding) {
  const centers = [];
  for (let y = padding; y < SIZE - padding; y++) {
    for (let x = padding; x < SIZE - padding; x++) centers.push({ x, y });
  }
  return centers.sort((a, b) => distance(a, anchor) - distance(b, anchor));
}

function fillFormation(center, lead, offsets, candidates) {
  const open = candidates.filter(point => !lead.some(unit => distance(unit, point) === 0));
  const spawns = [...lead];
  for (const offset of offsets.slice(lead.length)) {
    const preferred = shift(center, offset);
    open.sort((a, b) => distance(a, preferred) - distance(b, preferred));
    spawns.push(open.shift());
  }
  return spawns;
}

function placeDefenders(tiles, objective) {
  const dry = point => isDry(tiles, point);
  const candidates = formationBox(objective, 1, 1, 2).filter(dry);
  const flanks = [[-1, 0], [1, 0]].map(offset => shift(objective, offset));
  const ranks = [[0, 1], [0, -1]].map(offset => shift(objective, offset));
  const flank = flanks.find(dry), rank = ranks.find(dry);
  if (candidates.length >= MAX_BATTLE_GENERALS && flank && rank) {
    return fillFormation(objective, [objective, flank, rank], DEFENSE_OFFSETS, candidates);
  }
  // If the moat surrounds the core, keep one guard inside and group the rest on shore.
  for (const center of closestCenters(objective, 1)) {
    const guards = formationBox(center, 1, 1, 1);
    if (guards.every(point => distance(point, objective) > 0 && dry(point))) {
      return [objective, ...guards.sort((a, b) => distance(a, objective) - distance(b, objective))];
    }
  }
  throw new Error('战场没有足够的守城布阵位置');
}

function placeFlankDefenders(tiles, objective, entry, count, used) {
  const anchor = {
    x: Math.round(objective.x + (entry.x - objective.x) * .45),
    y: Math.round(objective.y + (entry.y - objective.y) * .45)
  };
  const available = point => !used.has(key(point.x, point.y)) && distance(point, objective) >= 4 && isDry(tiles, point);
  for (const center of closestCenters(anchor, 2)) {
    if (!available(center)) continue;
    const candidates = formationBox(center, 2, 2, 2).filter(available);
    if (candidates.length >= count) return fillFormation(center, [center], DEFENSE_OFFSETS.slice(0, count), candidates);
  }
  throw new Error('战场没有足够的侧翼守军布阵位置');
}

function placeAttackers(tiles, side, objective, used, offshore) {
  if (offshore) {
    // Keep Beihai's deployment centers out to sea.
    const [x, y] = side.startsWith('N') ? [objective.x, 2] : [2, 23];
    for (const center of closestCenters({ x, y }, 2)) {
      const spawns = ATTACK_OFFSETS.map(offset => shift(center, offset));
      if (spawns.every(point => !used.has(key(point.x, point.y)) && tiles[point.y][point.x] === 'river')) return spawns;
    }
    throw new Error('战场没有足够的水上布阵位置');
  }
  const [x, y] = ATTACK_CENTERS[side];
  const available = point => !used.has(key(point.x, point.y)) && isDry(tiles, point);
  // Shift the whole group to the nearest patch that can fit it on land.
  for (const center of closestCenters({ x, y }, 2)) {
    const lead = ATTACK_OFFSETS.slice(0, 3).map(offset => shift(center, offset));
    if (!lead.every(available)) continue;
    const candidates = formationBox(center, 2, 2, 2).filter(available);
    if (candidates.length >= MAX_BATTLE_GENERALS) return fillFormation(center, lead, ATTACK_OFFSETS, candidates);
  }
  throw new Error('战场没有足够的陆地布阵');
}

export function makeLargeBattleMap(fromId, toId, attackColumns = [{ sourceId: fromId, count: MAX_BATTLE_GENERALS }], defenseColumns = null) {
  const names = Object.keys(CITY_POSITIONS);
  const toName = names[toId];
  const template = Math.max(0, CITY_GROUPS.findIndex(group => group.has(toName)));
  const isBeihai = toName === '北海';
  const layout = buildCityBattlefield(toName);
  let tiles = layout?.tiles;
  if (!tiles) {
    tiles = isBeihai ? beihaiTerrain() : CLASSIC_TERRAIN_ROWS[CLASSIC_BASE[template]].map(row => [...row].map(code => TERRAIN[code]));
    if (!isBeihai) tiles = cityTerrain(tiles, toName || '', template);
  }
  let objective;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (tiles[y][x] === 'city') objective = { x, y };
  if (!objective) objective = { x: 16, y: 16 };
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (tiles[y][x] === 'city') tiles[y][x] = 'plain';
  if (!layout && template === 6) addCapitalDefense(tiles, objective);
  tiles[objective.y][objective.x] = 'city';
  if (showcaseRoutes[toName]) shapeShowcase(toName, tiles, objective);
  const mainSpawns = placeDefenders(tiles, objective).slice(0, defenseColumns?.[0].count ?? MAX_BATTLE_GENERALS);
  const used = new Set(mainSpawns.map(point => key(point.x, point.y)));
  const deployments = attackColumns.map(({ sourceId, count }) => {
    const fromName = names[sourceId];
    const side = expeditionApproach(fromName, toName)
      ?? approachSide(CITY_POSITIONS[fromName] || [0, 0], CITY_POSITIONS[toName] || [1, 0]);
    const spawns = [];
    while (spawns.length < count) {
      const next = placeAttackers(tiles, side, objective, used, isBeihai).slice(0, count - spawns.length);
      for (const point of next) used.add(key(point.x, point.y));
      spawns.push(...next);
    }
    return { sourceId, side, spawns };
  });
  const attackerSpawns = deployments.flatMap(({ spawns }) => spawns);
  let defenderDeployments = [{ spawns: mainSpawns }];
  if (defenseColumns) {
    const [main, flank] = defenseColumns;
    const approach = deployments.find(({ sourceId }) => sourceId === flank.againstSourceId);
    const flankSpawns = placeFlankDefenders(tiles, objective, approach.spawns[0], flank.count, used);
    defenderDeployments = [{ ...main, spawns: mainSpawns }, { ...flank, spawns: flankSpawns }];
  }
  const defenderSpawns = defenderDeployments.flatMap(({ spawns }) => spawns);
  if (!layout && !showcaseRoutes[toName]) {
    for (const spawn of [...attackerSpawns, ...defenderSpawns]) connectLandRoute(tiles, spawn, objective);
  }
  return {
    width: SIZE, height: SIZE, template, hasWalls: layout?.hasWalls ?? (toName === '洛阳'), showcase: !!showcaseRoutes[toName],
    cityName: toName, name: `${toName}·${layout?.name ?? MAP_NAMES[template]}`,
    sourceMapId: (layout || isBeihai) ? null : CLASSIC_BASE[template], approach: deployments[0].side,
    tiles, objective, attackerSpawns, defenderSpawns, deployments, defenderDeployments
  };
}
