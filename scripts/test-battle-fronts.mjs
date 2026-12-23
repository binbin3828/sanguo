import assert from 'node:assert/strict';
import { ARMY_ORDER } from '../src/game/Balance16BattleData.js';
import { makeBattleMap, MAX_BATTLE_GENERALS, movementCost } from '../src/game/BattleCore.js';
import { campaignFronts } from '../src/game/BattleFronts.js';
import { CITY_POSITIONS, EXPEDITION_NEIGHBORS, expeditionApproach } from '../src/game/MapData.js';
import { terrainGroups,footprintAt } from '../src/game/TerrainShapes.js';
import { terrainVisual } from '../src/game/TerrainVisuals.js';
import { barrierAt,gateHouses,gateLane,isRiverTile } from '../src/game/TerrainKinds.js';

const cities = Object.keys(CITY_POSITIONS);
const legend = {
  ' ': null, '#': 'wall', '+': 'gate', C: 'city', '.': 'plain', g: 'grass',
  F: 'forest', M: 'mountain', V: 'village', K: 'camp', '~': 'river', f: 'ford', b: 'bridge'
};
const landmarkTerrain = {
  桥: 'bridge', 滩: 'ford', 营: 'camp', 寨: 'camp', 村: 'village', 庄: 'village',
  门: 'gate', 关: 'gate', 林: 'forest', 岭: 'mountain', 峰: 'mountain'
};
const key = ({ x, y }) => x + ',' + y;
const at = (map, p) => map.tiles[p.y]?.[p.x];
const inside = (r, p) => p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;
const open = tile => !!tile && tile !== 'wall';
const dry = tile => open(tile) && !isRiverTile(tile);
const roads = new Map(), courts = new Map();

// Ignore cosmetic grass changes and left/right mirroring when comparing designs.
function uniqueLayout(seen, rows, label) {
  const normal = rows.join('\n').replaceAll('g', '.');
  const mirror = rows.map(row => [...row].reverse().join('')).join('\n').replaceAll('g', '.');
  const signature = normal < mirror ? normal : mirror;
  assert.ok(!seen.has(signature), label + ' 与 ' + seen.get(signature) + ' 地形重复');
  seen.set(signature, label);
}

function flood(map, allowed) {
  const queue = [map.objective], reached = new Set([key(map.objective)]);
  for (const { x, y } of queue) {
    for (const p of [{ x: x - 1, y }, { x: x + 1, y }, { x, y: y - 1 }, { x, y: y + 1 }]) {
      if (reached.has(key(p)) || !allowed(at(map, p), p)) continue;
      reached.add(key(p));
      queue.push(p);
    }
  }
  return reached;
}

// A bridge may include a short ramp on dry ground. Its complete span must
// be straight, cross water and meet a walkable bank at both ends.
function checkBridge(map, deck, label) {
  const {left,right,top,bottom,cells}=deck;
  const tile=(x,y)=>map.tiles[y]?.[x];
  const dx=right-left+1,dy=bottom-top+1;
  assert.equal(cells.length,dx*dy,label+' 桥面有缺口');
  const cross=vertical=>{
    const width=vertical?dx:dy, length=vertical?dy:dx;
    const at=(i,j)=>vertical?tile(left+i,top+j):tile(left+j,top+i);
    if(width>2)return false;
    for(let i=0;i<width;i++){
      if(!dry(at(i,-1))||!dry(at(i,length)))return false;
    }
    for(let j=0;j<length;j++){
      if(isRiverTile(at(-1,j))&&isRiverTile(at(width,j)))return true;
    }
    return false;
  };
  assert.notEqual(cross(true),cross(false),label+' 桥身或桥头异常 '+left+','+top);
  for(const p of cells){
    assert.equal(terrainVisual(map,p.x,p.y),cross(true)?'bridge-v':'bridge-h',label+' 桥栏方向');
  }
}

function checkTerrain(map, label) {
  const { tiles, court, objective } = map;
  assert.equal(tiles.length, map.height, label);
  assert.equal(tiles.flat().filter(t => t === 'city').length, 1, label);
  assert.equal(at(map, objective), 'city', label);
  assert.ok(inside(court, objective), label);
  // Inner palace gates and passes in the exterior remain open. Only the
  // perimeter can isolate the city, including Puyang's east-facing gate.
  const outsideGate = (t, p) => t === 'gate' && inside(court, p) &&
    (p.y === court.height - 2 || p.x === court.x || p.x === court.x + court.width - 1);
  assert.ok(map.terrainGuide,label+' 缺少地形标示');
  for(const deck of terrainGroups(tiles,['bridge']))checkBridge(map,deck,label);
  const houses=gateHouses(map), names=new Set();
  const sealed = flood(map, (t, p) => open(t) && !outsideGate(t, p));
  const land = flood(map, dry), all=flood(map,open);
  const shallows = flood(map,t=>open(t)&&t!=='river');
  const accessible = p=>map.offshore?all:map.fronts.some(f=>f.wade&&inside(f,p))?shallows:land;
  for (const p of map.attackerSpawns) {
    assert.ok(accessible(p).has(key(p)), label + ' 进攻布阵点无法进城 ' + key(p));
    if(map.fronts.some(f=>f.wade&&inside(f,p)))assert.ok(!land.has(key(p)),label+' 渡江队伍误在北岸出发');
  }
  for(const p of map.defenderSpawns)assert.ok(land.has(key(p)),label+' 守军没有归路');
  assert.equal(map.hasWalls,tiles.some(row=>row.includes('wall')),label+' 墙体标记与地形不符');
  if(map.posts){
    assert.equal(houses.length,0,label+' 开放战场不设城门');
    assert.ok(map.posts.length>=2);
    for(const p of map.posts)assert.ok(land.has(key(p)),label+' 防线不通 '+p.name);
    assert.ok(map.attackerSpawns.every(p=>sealed.has(key(p))),label+' 断墙不能封死进路');
  }else assert.ok(houses.length,label+' 缺少外围门楼');
  for (const [y, row] of tiles.entries()) {
    assert.equal(row.length, map.width, label);
    for (const [x, t] of row.entries()) {
      if (!map.posts && y >= court.height - 1) assert.ok(!sealed.has(key({ x, y })), label + ' 城门封闭后仍能绕墙进城');
      if (t === 'gate') assert.ok(land.has(key({ x, y })), label + ' 城门不通');
      if (map.fronts.length === 1 && outsideGate(t, { x, y })) {
        const pass = flood(map, (tile, p) => dry(tile) && (!outsideGate(tile, p) || (p.x === x && p.y === y)));
        assert.ok(tiles[court.height - 1].some((_, i) => pass.has(key({ x: i, y: court.height - 1 }))),
          label + ' 单独开启城门仍无法进城 ' + x + ',' + y);
      }
      if(open(t))assert.ok(all.has(key({x,y})),label+' 孤立地格 '+x+','+y);
      if(t==='village'||t==='camp'){
        assert.ok(accessible({x,y}).has(key({x,y})),label+' 村营没有进路 '+x+','+y);
        assert.ok(footprintAt(map,x,y).cells.some(p=>p.x===x&&p.y===y),label+' 村营缺格');
      }
      const name=gateLane(map,x,y);
      if(outsideGate(t,{x,y})){
        assert.ok(name&&!names.has(name),label+' 城门名重复或缺失 '+name);
        names.add(name);
      }else assert.equal(name,undefined,label+' 内门、外关误标为城门');
      if(t===null){
        const f=map.fronts.find(f=>inside(f,{x,y}));
        const coast=f?.barrier==='礁岩'&&tiles.slice(y-1,y+2).some(row=>row.slice(Math.max(x-1,0),x+2).some(isRiverTile));
        const expected=f?.barrier==='礁岩'&&!coast?'绝壁':f?.barrier;
        assert.equal(barrierAt(map,x,y),expected,label+' 不可通行区域归属有误');
      }
    }
  }
  assert.equal(names.size,houses.reduce((n,g)=>n+(g.pair?2:1),0),label+' 门楼与通道不符');
  for (const [name, x, y] of map.routes) {
    const p = { x, y }, t = at(map, p);
    assert.ok(name && Number.isInteger(x) && Number.isInteger(y), label + ' 地标坐标异常');
    const expected = landmarkTerrain[name.at(-1)];
    if (expected) assert.equal(t, expected, label + ' 地标与地形不符 ' + name);
    assert.ok(accessible(p).has(key(p)) || (isRiverTile(t) && all.has(key(p))), label + ' 地标无法到达 ' + name);
  }
}

function checkSection(map, rect, lines, label) {
  assert.equal(rect.height, lines.length, label);
  for (const [i, line] of lines.entries()) {
    assert.equal(line.length, rect.width, label + ' 第 ' + i + ' 行宽度');
    for (const [j, symbol] of [...line].entries()) {
      assert.ok(Object.hasOwn(legend, symbol), label + ' 未定义地形 ' + symbol);
      // Joining the approach roads may widen the apron outside the walls.
      const widened = rect === map.court && i === lines.length - 1 && symbol === ' ' && map.fronts.length > 1;
      assert.equal(map.tiles[rect.y + i][rect.x + j], widened ? 'plain' : legend[symbol], label + ' 地形错位 ' + j + ',' + i);
    }
  }
}

function checkDeployment(to, sources) {
  const city = campaignFronts[to], label = sources.join('+') + '→' + to;
  const count = MAX_BATTLE_GENERALS;
  const attack = sources.map(name => ({ sourceId: cities.indexOf(name), count }));
  const defense = attack.length > 1 ? attack.map(({ sourceId }) => ({ againstSourceId: sourceId, count })) : null;
  const map = makeBattleMap(attack[0].sourceId, cities.indexOf(to), attack, defense);
  assert.equal(map.cityName, to, label);
  assert.equal(map.fronts.length, sources.length, label);
  assert.equal(map.deployments.length, sources.length, label);
  assert.equal(map.defenderDeployments.length, sources.length, label);
  assert.deepEqual(map.defenderSpawns[0], map.objective, label + ' 主将脱离城核');
  checkSection(map, map.court, city.court, label);
  if (defense) {
    const [left, right] = [...map.fronts].sort((a, b) => a.x - b.x);
    const gap = left.x + left.width;
    if(city.seaSplit){
      assert.equal(map.width,city.court[0].length);
      assert.equal(gap,city.seaSplit);
      assert.equal(gap,right.x);
      assert.ok(map.tiles.slice(map.court.height).some(row=>row[gap-1]==='river'&&row[gap]==='river'));
    }else assert.ok(gap < right.x && map.tiles.slice(map.court.height).every(row => row[gap] === null),
      label + ' 两路在抵达城下前意外连通');
  }
  const routes = [];
  for (const f of map.fronts) {
    assert.equal(f.sourceName, cities[f.sourceId], label);
    assert.equal(f.side, expeditionApproach(f.sourceName, to), label);
    const road = city.roads[f.sourceName];
    assert.ok(road.rows.every(line=>line.length===city.court[0].length),label+' 来路图宽度');
    const crop=defense&&city.seaSplit?f.x:0;
    checkSection(map, f, road.rows.map(row=>row.slice(crop,crop+f.width)), label);
    assert.equal(!!f.wade,!!road.wade,label);
    assert.equal(f.barrier,road.barrier,label);
    assert.ok(['绝壁','密林','礁岩'].includes(f.barrier)&&road.rows.some(row=>row.includes(' ')),label+' 外场边界');
    for(const [x,y,n] of road.avenues??[]){
      assert.ok(n>=2&&y>=0&&y+n<=f.height,label+' 道路长度');
      for(let j=y;j<y+n;j++)assert.equal(road.rows[j].slice(x,x+2),'..',label+' 并行道路被阻');
    }
    assert.ok(road.routes.length >= 2 && road.tactic.trim(), label + ' 战术信息不足');
    assert.equal(new Set(road.routes.map(([, x, y]) => key({ x, y }))).size, road.routes.length, label + ' 地标重叠');
    for (const [name, x, y] of road.routes) {
      assert.ok(x>=crop && x<crop+f.width && y>=0 && y<f.height, label + ' 地标越界 ' + name);
      routes.push([name, f.x + x-crop, f.y + y]);
    }
  }
  assert.deepEqual(map.routes, routes, label + ' 地标偏移');
  for (const [i, { sourceId }] of attack.entries()) {
    const front = map.fronts.find(f => f.sourceId === sourceId);
    const attackers = map.deployments[i], defenders = map.defenderDeployments[i];
    assert.equal(attackers.sourceId, sourceId, label);
    assert.equal(attackers.spawns.length, count, label);
    assert.equal(defenders.spawns.length, count, label);
    if (defense) assert.equal(defenders.againstSourceId, sourceId, label);
    for (const p of attackers.spawns) {
      assert.ok(inside(front, p), label + ' 攻军超出本路 ' + key(p));
      assert.equal(isRiverTile(at(map, p)), to === '北海', label + ' 水陆部署不符');
    }
    for (const p of defenders.spawns) {
      assert.ok(dry(at(map, p)), label + ' 守军落点异常');
      assert.ok(inside(front, p) || ((!i||map.offshore) && inside(map.court, p)), label + ' 守军错路 ' + key(p));
    }
  }
  assert.deepEqual(map.attackerSpawns, map.deployments.flatMap(d => d.spawns), label);
  assert.deepEqual(map.defenderSpawns, map.defenderDeployments.flatMap(d => d.spawns), label);
  const occupied = [...map.attackerSpawns, ...map.defenderSpawns].map(key);
  assert.equal(new Set(occupied).size, 2 * sources.length * count, label + ' 满编重叠');
  checkTerrain(map, label);
  return map;
}

for (const armsType of ARMY_ORDER) {
  assert.equal(movementCost({ armsType }, 'wall'), Infinity, armsType + ' 可穿墙');
  assert.equal(movementCost({ armsType }, null), Infinity, armsType + ' 可越界');
  assert.ok(Number.isFinite(movementCost({ armsType }, 'gate')), armsType + ' 无法过门');
}
assert.deepEqual(Object.keys(campaignFronts).sort(), [...cities].sort());
let pairs = 0;
for (const to of cities) {
  const city = campaignFronts[to], sources = EXPEDITION_NEIGHBORS[to];
  assert.deepEqual(Object.keys(city.roads).sort(), [...sources].sort(), to + ' 来路缺失');
  uniqueLayout(courts, city.court, to);
  for (const [i, from] of sources.entries()) {
    uniqueLayout(roads, city.roads[from].rows, from + '→' + to);
    checkDeployment(to, [from]);
    for (const flank of sources.slice(i + 1)) {
      const a = checkDeployment(to, [from, flank]), b = checkDeployment(to, [flank, from]);
      for (const field of ['tiles', 'fronts', 'court', 'objective', 'routes']) {
        assert.deepEqual(a[field], b[field], to + ' 互换主副军后 ' + field + ' 改变');
      }
      pairs++;
    }
  }
}
assert.deepEqual([courts.size, roads.size, pairs], [38, 108, 125]);
console.log(courts.size + ' 座内城，' + roads.size + ' 条独立来路，' + 2 * pairs + ' 种满编合围，地形、地标、城门及部署检查通过。');
