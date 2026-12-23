import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture, routes, pairs, simulate, rosters } from './balance/siege.mjs';
import { executeAutoOrder } from '../src/game/BattleSimulation.js';
import { planAutoBattleAction } from '../src/game/AutoBattle.js';
import { canAttack, makeBattleMap, reachableTiles } from '../src/game/BattleCore.js';
import { defenseLine } from '../src/game/DefenseLine.js';
import { assaultLeader, commanderScreen, holdOutpost, takeOpenCore } from '../src/game/SiegeTactics.js';
import { EXPEDITION_NEIGHBORS } from '../src/game/MapData.js';

const road = {from:'小沛', to:'徐州'};
const formation = (battle,side) => battle.units.filter(u => u.side === side);
const at = (unit, x, y) => Object.assign(unit, {x,y});

// These legacy helpers apply to ongoing battles opened before the gate
// commander existed. Restore their exact original observation posts.
function legacyPosts(options){
  const game=fixture(options), b=game.battle;
  delete b.command;
  b.map=makeBattleMap(b.fromId,b.toId);
  formation(b,b.mode==='attack'?'enemy':'player').forEach((u,i)=>Object.assign(u,b.map.defenderSpawns[i]));
  return game;
}
test('对照阵容覆盖所有可出征来路，互换操作者不改变军队、粮草和布阵', () => {
  assert.equal(Object.keys(EXPEDITION_NEIGHBORS).length,38);
  assert.deepEqual(routes.map(r => r.from+'→'+r.to).sort(),
    Object.entries(EXPEDITION_NEIGHBORS).flatMap(([from, towns])=>towns.map(to=>from+'→'+to)).sort());
  assert.equal(routes.length,108);
  assert.equal(pairs.length,125);
  const troops = army => army.map(({x,y,force,leadership,intelligence,armsType,troops,mp,level})=>
    ({x,y,force,leadership,intelligence,armsType,troops,mp,level}));
  for (const att of Object.keys(rosters)) {
    const a=fixture({...road,att}).battle, d=fixture({...road,mode:'defend',att}).battle;
    assert.deepEqual(a.supplies,{player:2500,enemy:2500});
    assert.deepEqual(a.supplies,d.supplies);
    assert.equal(a.turnLimit,30);
    assert.equal(d.turnLimit,a.turnLimit);
    assert.equal(formation(a,'player').map(u=>u.armsType[0]).join(''),rosters[att]);
    assert.deepEqual(troops(formation(a,'player')),troops(formation(d,'enemy')));
    assert.deepEqual(troops(formation(a,'enemy')),troops(formation(d,'player')));
  }
});
test('能合法夺取空城时，优先于身边可攻击目标和已移动友军的后续指令', () => {
  const game=fixture(road), b=game.battle;
  const [leader,escort]=formation(b,'player'), [guard]=formation(b,'enemy');
  at(leader,6,4); at(guard,6,5);
  b.turn=b.turnLimit;
  escort.moved=true;
  assert.ok(canAttack(b,leader,guard));
  const before=structuredClone(b);
  const plan=planAutoBattleAction(b,escort.id);
  assert.deepEqual(b,before);
  assert.equal(plan.type,'move');
  assert.equal(plan.unitId,leader.id);
  assert.deepEqual(plan.path.at(-1),b.map.objective);
  let result;
  game.finishBattle=(winner,reason)=>{result={winner,reason};};
  executeAutoOrder(game,plan);
  assert.deepEqual(result,{winner:'player',reason:'攻占城池核心'});
});
test('受缚、已移动、城核有人和旧战场均不触发抢占', () => {
  const b=fixture(road).battle;
  const [leader]=formation(b,'player'), [guard]=formation(b,'enemy');
  at(leader,6,4);
  assert.equal(takeOpenCore(b,[leader]),undefined);
  at(guard,6,5);
  for(const status of ['bind','dread','stone','confusion']){
    leader.status={[status]:true};
    assert.equal(takeOpenCore(b,[leader]),undefined,status);
  }
  leader.status={}; leader.moved=true;
  assert.equal(takeOpenCore(b,[leader]),undefined);
  leader.moved=false; b.cityDefense=false;
  assert.equal(takeOpenCore(b,[leader]),undefined);
});
test('旧战场两种攻守视角前哨均能持守，短粮、敌近、失守或到第三天可撤防', () => {
  for(const mode of ['attack','defend']) {
    const b=legacyPosts({...road,mode}).battle;
    const side=mode==='attack'?'enemy':'player';
    const [guard,outpost]=formation(b,side), invaders=b.units.filter(u=>u.side!==side);
    const hold=()=>Boolean(holdOutpost(b,outpost,defenseLine(b,side),invaders));
    assert.ok(hold());
    b.turn=2; assert.ok(hold());
    b.turn=3; assert.ok(!hold());
    b.turn=1; b.supplies[side]=1; assert.ok(!hold());
    b.supplies[side]=2500; guard.troops=0; assert.ok(!hold());
    guard.troops=1000; at(invaders[0],outpost.x,outpost.y+2); assert.ok(!hold());
  }
});
test('主将避开交叉火力，末段、孤军、可直接夺城均允许冲锋，合围两路各认主将', () => {
  for(const mode of ['attack','defend']) {
    const game=legacyPosts({...road,mode}), b=game.battle;
    const side=mode==='attack'?'player':'enemy';
    const [leader,...other]=formation(b,side), foes=b.units.filter(u=>u.side!==side);
    at(leader,6,5);
    const dangerous={x:6,y:4};
    const screen=()=>commanderScreen(b,leader,foes,[dangerous]);
    assert.ok(screen()(leader));
    assert.ok(!screen()(dangerous));
    b.turn=b.turnLimit-1; assert.equal(screen(),null);
    b.turn=1; other.forEach(u=>{u.troops=0;}); assert.equal(screen(),null);
    if(mode==='defend'){
      at(foes[0],4,4); at(leader,6,4);
      assert.ok(reachableTiles(b,leader).some(p=>p.x===6&&p.y===3));
      game.moveEnemy(b,leader,foes);
      assert.deepEqual([leader.x,leader.y],[6,3]);
    }
  }
  const b=fixture(pairs[0]).battle;
  assert.deepEqual(b.units.filter(u=>assaultLeader(b,u)).map(u=>u.id),b.attackCommanderIds);
  assert.equal(b.attackCommanderIds.length,2);
});
test('同一种子、同一来路的快算可复放，切换视角、编成和等级互不影响', () => {
  const options={from:'桂阳',to:'长沙',seed:1709,mode:'attack'};
  const first=simulate(options);
  const defense=simulate({...options,mode:'defend',att:'水',level:7});
  assert.deepEqual(simulate(options),first);
  for (const row of [first,defense]) {
    assert.ok(row.days>0 && row.days<=30);
    assert.ok(row.reach && row.reach<=row.days && row.stall<=row.blocked);
    assert.ok([0,1].includes(row.win));
  }
});

test('主将离开旧格后会露出长枪射线，屏护判断清空旧格但不修改战场', () => {
  const b=fixture(road).battle;
  const [leader]=formation(b,'player'), [pike]=formation(b,'enemy');
  at(pike,4,4); pike.branch='pike';
  at(leader,5,4); leader.troops=400;
  const before=structuredClone(b);
  const forward={x:6,y:4}, safe={x:7,y:5};
  const allow=commanderScreen(b,leader,[pike],[forward,safe]);
  assert.ok(!allow(forward));
  assert.ok(allow(safe));
  assert.deepEqual(b,before);
});

test('洛阳内门被守军顶住时后队能绕宫墙，濮阳南门的主将可转东门', () => {
  const court=simulate({from:'许昌',to:'洛阳',mode:'defend',seed:3989});
  const south=simulate({from:'邺',to:'濮阳',mode:'attack',seed:1709,def:'步'});
  assert.ok(court.innerJam<3 && court.days<30);
  assert.ok(south.jam<3 && south.enter>0);
});

test('单将混编只替换第二位，达到兵符门槛，守军采用相同属性', () => {
  const b=fixture({...road,att:'单玄',def:'单水',level:7,ability:90}).battle;
  assert.equal(formation(b,'player').map(u=>u.armsType[0]).join(''),'步玄弓骑弓骑');
  assert.equal(formation(b,'enemy').map(u=>u.armsType[0]).join(''),'步水弓骑弓骑');
  assert.ok(b.units.every(u=>u.level===7 && u.intelligence===90 && u.force===90 && u.leadership===80));
});

test('渡江、海上出兵和长途来路按本路集结，合围另一翼不改变出发位', () => {
  const deployed=new Map([
    ['北平→北海',[4,21]], ['建业→寿春',[9,21]], ['庐江→柴桑',[10,23]],
    ['许昌→建业',[8,22]], ['成都→云南',[6,21]], ['徐州→北海',[13,21]], ['许昌→洛阳',[8,24]],
    ['会稽→柴桑',[8,23]], ['寿春→建业',[10,24]]
  ]);
  for(const r of routes){
    const label=r.from+'→'+r.to;
    const map=fixture(r).battle.map;
    const first=map.attackerSpawns[0];
    if(deployed.has(label))assert.deepEqual([first.x,first.y],deployed.get(label),label);
  }
  for(const r of [...pairs,...pairs.map(r=>({from:r.flank,flank:r.from,to:r.to}))]){
    const map=fixture(r).battle.map;
    for(const {sourceId,spawns} of map.deployments){
      const f=map.fronts.find(v=>v.sourceId===sourceId);
      const label=f.sourceName+'→'+r.to;
      // The shared apron can change equal-cost ordering among the escorts.
      if(deployed.has(label))assert.deepEqual([spawns[0].x-f.x+(f.cropX??0),spawns[0].y],deployed.get(label),label);
    }
  }
});

test('旧战场双渡口守军守桥到第五天，遇敌仍可提前行动，其他方向沿用原时机', () => {
  for(const [from,to] of [['建业','寿春'],['庐江','柴桑']]){
    const b=legacyPosts({from,to}).battle;
    const invaders=formation(b,'player'), post=formation(b,'enemy')[1];
    const watch=()=>!!holdOutpost(b,post,defenseLine(b,'enemy'),invaders);
    b.turn=5; assert.ok(watch());
    b.turn=6; assert.ok(!watch());
    b.turn=4; at(invaders[0],post.x,post.y+2); assert.ok(!watch());
    const other=routes.find(r=>r.to===to&&r.from!==from);
    assert.equal(fixture(other).battle.map.watchTurns,undefined);
    assert.equal(fixture({from,to,flank:other.from}).battle.map.watchTurns,undefined);
  }
});
