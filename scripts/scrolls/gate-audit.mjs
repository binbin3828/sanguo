// node scripts/scrolls/gate-audit.mjs [--json]
// Static lower bounds, NOT simulated siege durations. Every officer marches
// alone from an actual opening slot, with no gear, enemy control or combat.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { ARMY_ORDER } from '../../src/game/Balance16BattleData.js';
import { battleMovementBudget, makeBattleMap, movementCost, reachableTiles } from '../../src/game/BattleCore.js';
import { CITY_POSITIONS, EXPEDITION_NEIGHBORS } from '../../src/game/MapData.js';

const cities = Object.keys(CITY_POSITIONS);
const median = values => {
  const a = [...values].sort((a,b)=>a-b);
  return (a[Math.floor((a.length-1)/2)] + a[Math.floor(a.length/2)]) / 2;
};

function survey(map) {
  const { width:w, court } = map, tiles = map.tiles.flat();
  const id = ({x,y}) => y*w+x;
  const xy = i => [i%w, Math.floor(i/w)];
  const neighbors = tiles.map((_,i)=>[i-1,i+1,i-w,i+w]
    .filter(j=>j>=0 && j<tiles.length && Math.abs(i%w-j%w)<=1));
  // Do not count field passes or inner walls as alternate entries.
  // Puyang has an east-facing gate, offset from its south wall.
  const entries = [];
  for (const [i,tile] of tiles.entries()) {
    const [x,y] = xy(i);
    if (tile==='gate' && y<court.height &&
        (y===court.height-2 || x===court.x || x===court.x+court.width-1)) entries.push(i);
  }
  const starts = map.attackerSpawns.slice(0,6).map(id);
  const guards = map.defenderSpawns.slice(1,6).map(id);
  assert.equal(starts.length,6);
  assert.equal(guards.length,5);
  if(map.posts){
    assert.equal(entries.length,0,map.name+' 开放防线不应有外围城门');
    assert.ok(map.posts.length,map.name+' 缺防守点');
  }else assert.ok(entries.length, map.name+' 缺外围城门');
  return {map, tiles, id, xy, neighbors, entries, starts, guards, core:id(map.objective)};
}

// Delete one vertex at a time along a witness path. Any tile whose removal
// disconnects ALL six origins from the core must belong to that path.
function necessaryTiles(board, costs, avoidDeepWater) {
  const {tiles,neighbors,starts,core,xy} = board;
  const open = costs.map((n,i)=>Number.isFinite(n) && !(avoidDeepWater && tiles[i]==='river'));
  function path(exclude) {
    const back = new Int32Array(tiles.length).fill(-1);
    const queue = [core];
    back[core] = core;
    for (const n of queue) {
      if (starts.includes(n)) {
        const chain = [];
        for (let p=n;p!==core;p=back[p]) chain.push(p);
        return chain;
      }
      for (const p of neighbors[n]) {
        if (!open[p] || p===exclude || back[p]!==-1) continue;
        back[p]=n;
        queue.push(p);
      }
    }
    return null;
  }
  const first=path();
  return first && first.filter(i=>!path(i)).map(i=>[...xy(i),tiles[i]]);
}

// Pack the longest possible suffix into each day's movement. A step charges
// the tile entered in the forward direction. A shorter suffix cannot improve
// any earlier leg. Unused points do not carry to tomorrow.
function daysTo(board,costs,points,goals) {
  const best = new Float64Array(costs.length).fill(Infinity);
  const queue = [[...goals]];
  for (const n of goals) best[n]=0;
  for (let time=0;time<queue.length;time++) {
    if (!queue[time]) continue;
    for (const i of queue[time]) {
      if (time!==best[i] || !Number.isFinite(costs[i])) continue;
      const left = points - time%points;
      const next = time + (costs[i]>left ? left : 0) + costs[i];
      for (const n of board.neighbors[i]) {
        if (!Number.isFinite(costs[n]) || next>=best[n]) continue;
        best[n]=next;
        (queue[next]??=[]).push(n);
      }
    }
  }
  return n=>Math.ceil(best[n]/points);
}

function checkArmy(board,armsType,profiles) {
  const {map,tiles,entries,starts,guards,core,id} = board;
  const unit = {armsType,troops:1,side:'player'};
  // Match the campaign flags in GameModel.openJointAttackBattle. In
  // particular naval units pay the assault cost on plains and gates.
  const battle = {map,units:[],mode:'attack',cityDefense:true,rangeRule:'balance16'};
  const points = battleMovementBudget(battle,unit)-1;
  const costs = tiles.map(tile=>movementCost(unit,tile,battle)).map(n=>n<=points?n:Infinity);
  const passability=costs.map(n=>Number.isFinite(n)?'1':'0').join('');
  if (!profiles.has(passability)) {
    const required=necessaryTiles(board,costs,false);
    assert.ok(required,map.name+' '+armsType+' 失去进城通道');
    const dry=necessaryTiles(board,costs,true);
    profiles.set(passability,{
      required, // unavoidable even when a column is willing to wade
      // A ford counts as a crossing. A sea deployment has no land-only path.
      withoutDeepWater:dry && dry.filter(c=>!required.some(([x,y])=>c[0]===x&&c[1]===y))
    });
  }
  const gateDays = daysTo(board,costs,points,map.posts?.map(id)??entries);
  const coreDays = daysTo(board,costs,points,[core]);
  const gates = entries.map(g=>{
    const only=costs.slice();
    for(const other of entries) if(other!==g) only[other]=Infinity;
    const advance = daysTo(board,only,points,[g]);
    const march = daysTo(board,only,points,[core]);
    assert.ok(starts.every(i=>Number.isFinite(march(i))),map.name+' '+armsType+' 单独开启城门仍不可达 '+board.xy(g));
    return {at:board.xy(g), toGate:starts.map(advance), toCore:starts.map(march),
      firstGuard:Math.min(...guards.map(advance))};
  });
  for(const [j,n] of starts.entries()){
    const moves = reachableTiles(battle,{...unit,...map.attackerSpawns[j]});
    assert.ok(moves.length,map.name+' '+armsType+' 起点封死');
    for (const move of moves) {
      const cost = move.path.slice(1).reduce((sum, p)=>sum+costs[id(p)],0);
      assert.equal(cost,move.cost,map.name+' '+armsType+' 行军代价与战场寻路不符');
    }
    const positions = moves.map(id);
    for (const days of [gateDays,coreDays]) {
      assert.equal(days(n),1+Math.min(...positions.map(days)),map.name+' '+armsType+' 行军回合与实际可点击地格不符');
    }
    if(map.posts)assert.ok(Number.isFinite(coreDays(n))&&Number.isFinite(gateDays(n)),map.name+' 无法抵达防线或核心');
    else assert.equal(coreDays(n),Math.min(...gates.map(g=>g.toCore[j])),map.name+' 出现绕墙进城或跨门捷径');
  }
  // Penalize the loss of the best gate, choosing the next-best gate for
  // each officer separately. A single-entry city has no finite substitute.
  const extra=gates.length>1?starts.map((_,j)=>{
    const choices=gates.map(g=>g.toCore[j]).sort((a,b)=>a-b);
    return choices[1]-choices[0];
  }):null;
  return {[map.posts?'toPost':'toGate']:starts.map(gateDays),toCore:starts.map(coreDays),gates,extra,
    ...profiles.get(passability)};
}

export function gateAudit(){
  const routes=[];
  for (const to of cities) for(const from of EXPEDITION_NEIGHBORS[to]){
    // Match openJointAttackBattle: even a six-officer single column uses the
    // first six slots of the default full-size campaign formation.
    const map=makeBattleMap(cities.indexOf(from),cities.indexOf(to));
    const board=survey(map), profiles=new Map();
    const armies=Object.fromEntries(ARMY_ORDER.map(army=>[army,checkArmy(board,army,profiles)]));
    routes.push({from,to,name:map.fronts[0].name,armies});
  }
  assert.deepEqual([cities.length,routes.length],[38,108]);
  return routes;
}

function summary(routes){
  const label=r=>r.from+'→'+r.to;
  console.log('38 城，108 条来路。六个实际出兵位分别空场行军，回合数为六人中位数。');
  for (const army of ARMY_ORDER) {
    const rows=routes.map(r=>({label:label(r),...r.armies[army]}));
    const interval=key=>{
      const a=rows.filter(r=>r[key]).map(r=>median(r[key]));
      return [Math.min(...a),median(a),Math.max(...a)].join('/');
    };
    const backup=rows.filter(r=>r.extra).sort((a,b)=>median(b.extra)-median(a.extra));
    const slowest=backup.filter(r=>median(r.extra)===median(backup[0].extra));
    console.log(army,'到门 最快/中位/最慢',interval('toGate'),'到开放防线',interval('toPost'),'到核心',interval('toCore'),
      '改走次优门最大增量',median(backup[0].extra),'回合',slowest.map(r=>r.label).join('、'));
  }
  const base=routes.map(r=>({label:label(r),...r.armies.步兵}));
  const hard=base.filter(r=>r.required.length);
  console.log('步兵无论是否涉水均必经的格子，坐标从零起算');
  for(const r of hard) console.log(r.label,JSON.stringify(r.required));
  const dry=base.filter(r=>r.withoutDeepWater?.length);
  console.log('步兵避开深水新增必经格的来路',dry.length,'条',dry.map(r=>r.label+'('+r.withoutDeepWater.length+')').join('、'));
  console.log('海上出兵',base.filter(r=>!r.withoutDeepWater).map(r=>r.label).join('、'));
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const routes=gateAudit();
  if(process.argv.includes('--json')) console.log(JSON.stringify(routes));
  else summary(routes);
}
