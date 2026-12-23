import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture, routes, pairs } from './balance/siege.mjs';
import { GameModel } from '../src/game/GameModel.js';
import { planAutoBattleAction } from '../src/game/AutoBattle.js';
import { createBattleRun, executeAutoOrder } from '../src/game/BattleSimulation.js';
import { alive, canAct, distance, movementCost, reachableTiles, tileAt, makeBattleMap } from '../src/game/BattleCore.js';
import { survey, incomingFire, key, reinforcements, forceRatio, shortRations } from '../src/game/SiegeIntel.js';
import { commandTier, updateFront, validateCommand } from '../src/game/SiegeCommand.js';
import { siegeOrder } from '../src/game/SiegeOrders.js';
import { difficulties } from '../src/game/Difficulty.js';
import { realCatalog } from './real-catalog.mjs';
import { frontPractice } from '../src/game/FrontPractice.js';
import { parseImport } from '../src/game/SaveStore.js';

const allRoads=[...routes,...pairs,...pairs.map(({from,to,flank})=>({from:flank,to,flank:from}))];
const chengdu={from:'梓潼',to:'成都',n:5};
const team=(b,side)=>b.units.filter(u=>u.side===side&&alive(u));
const xy=({x,y})=>({x,y});
const move=(u,x,y)=>Object.assign(u,{x,y});
const sides=b=>[team(b,'player'),team(b,'enemy')];

test('38 城 108 单路与 250 种合围主副顺序 × 四难度，守核、接应、可行阵位和实战编制一致',()=>{
  const counts=new Map();
  let count=0;
  for(const {id} of difficulties)for(const options of allRoads){
    const size=options.flank?10:5;
    const game=fixture({...options,columnSize:5,guardSize:size,difficulty:id});
    const b=game.battle;
    const [army,guards]=sides(b);
    const name=b.map.name+id;
    validateCommand(game.state);
    assert.equal(b.command.difficulty,id,name);
    counts.set(options.to,survey(b.map).gates.length);
    assert.equal(guards.length,size);
    assert.deepEqual(xy(guards[0]),b.map.objective,name);
    assert.deepEqual(guards.map(xy),b.map.defenderSpawns.slice(0,size),name);
    assert.deepEqual(b.map.defenderDeployments.flatMap(d=>d.spawns),b.map.defenderSpawns,name);
    assert.equal(new Set(b.units.map(key)).size,b.units.length,name);
    for(const u of guards){
      assert.ok(Number.isFinite(movementCost(u,tileAt(b,u.x,u.y),b)),name);
      assert.ok(army.every(v=>distance(u,v)>=3),name);
      assert.ok(!b.tactics.sites.some(p=>distance(u,p)===0),name);
      if(u.y>=b.map.court.height)assert.ok(guards.some(a=>a!==u&&distance(u,a)<=2),name);
    }
    assert.equal(commandTier(b,'player'),2);
    assert.ok(b.command.notice.text);
    assert.ok(b.command.notice.text.length<=12,b.command.notice.text);
    if(['吴','武陵','零陵'].includes(options.to))assert.doesNotMatch(b.command.notice.text,/各门/);
    count++;
  }
  assert.equal(count,1432);
  assert.equal(counts.get('汉中'),3,'正门两道与东偏门应各有独立阵位');
  assert.deepEqual([0,1,2,3,4].map(k=>[...counts.values()].filter(n=>n===k).length),[3,3,10,14,8]);
});

test('金牛古道守军两人接应，一两将不远出，南皮攻濮阳沿用双渡手绘阵位',()=>{
  const b=fixture(chengdu).battle;
  const guards=team(b,'enemy');
  assert.match(b.command.notice.text,/东门.*西门/);
  assert.deepEqual(guards.slice(1,3).map(xy),[{x:10,y:9},{x:10,y:8}]);
  assert.equal(guards[2].armsType,'弓兵');
  for(const n of [1,2,3]){
    const c=fixture({...chengdu,guardSize:n}).battle;
    for(const u of team(c,'enemy'))assert.ok(distance(u,c.map.objective)<=3);
  }
  const p=fixture({from:'南皮',to:'濮阳'}).battle;
  assert.deepEqual(p.map.defenderSpawns,makeBattleMap(p.fromId,p.toId).defenderSpawns);
  assert.deepEqual(survey(p.map).gates.map(g=>g.name),['南门','东门']);
});

test('兵力、等级与克制影响预判。双方资源和真实属性不受难度影响，主防方向每轮最多改一次',()=>{
  const army=[];
  for(const {id} of difficulties){
    const game=fixture({...chengdu,difficulty:id});
    const b=game.battle,[a,d]=sides(b);
    army.push([b.units.map(u=>[u.id,u.troops,u.level,u.armsType,u.mp,u.force,u.intelligence]),b.supplies,b.turnLimit]);
    const ratio=forceRatio(b,d,a);
    assert.equal(ratio,1);
    a.forEach((u,i)=>{u.level=24;move(u,2+i,10);});
    assert.ok(forceRatio(b,d,a)<ratio);
    b.turn=3;
    updateFront(game);
    assert.equal(b.command.main,0);
    a.forEach((u,i)=>move(u,9+i,10));
    updateFront(game);
    assert.equal(b.command.main,0);
    b.turn++;
    updateFront(game);
    assert.equal(b.command.main,1);
    assert.deepEqual(army.at(-1),army[0]);
  }
});

test('受压时按实际行军回援，城核空出优先补位，动不了的援军不算在内',()=>{
  const g=fixture(chengdu),b=g.battle;
  const [a,d]=sides(b);
  const before=d.map(xy);
  b.turn=4;
  a.forEach((u,i)=>move(u,1+i,10));
  updateFront(g);
  assert.deepEqual(d.map(xy),before);
  assert.ok(Object.values(b.command.posts).includes(0));
  const core=b.map.objective;
  d[0].troops=0;
  move(d[1],core.x+1,core.y);
  assert.deepEqual(xy(siegeOrder(b,d[1],a)),core);
  d[1].status.bind=true;
  assert.notEqual(siegeOrder(b,d[1],a).type,'move');
  move(a[0],4,4);move(d[2],5,4);
  assert.ok(reinforcements(b,[d[2]],a[0],d[1]).length);
  d[2].acted=true;
  assert.equal(reinforcements(b,[d[2]],a[0],d[1]).length,0);
  d[2].acted=false;
  d[2].status.stone=true;
  assert.equal(reinforcements(b,[d[2]],a[0],d[1]).length,0);
});

test('威胁按真实行动格去重，弓手可越墙，步兵不能隔墙互援，满战意群攻确实可达才计入',()=>{
  const b=fixture(chengdu).battle,[a,d]=sides(b);
  const [hero,left,right]=a, [guard,wing,third]=d;
  b.units=[hero,left,right,guard,wing,third];
  for(const [i,v] of [guard,wing,third].entries())move(v,5+i,10);
  Object.assign(hero,{name:'吕布',level:25,resolve:100,x:6,y:11,armsType:'骑兵'});
  const ready=incomingFire(b,guard,[hero],2);
  assert.equal(ready.count,1);
  assert.equal(ready.area,3);
  hero.resolve=99;
  assert.equal(incomingFire(b,guard,[hero],2).area,0);
  hero.resolve=100;
  hero.status.confusion=true;
  assert.equal(incomingFire(b,guard,[hero],2).loss,0);
  hero.status={};
  move(hero,6,18);
  assert.equal(incomingFire(b,guard,[hero],2).area,0);
  b.map.tiles=Array.from({length:14},()=>Array(12).fill('wall'));
  Object.assign(b.map,{width:12,height:14,objective:{x:1,y:1}});
  for(const [x,y] of [[4,5],[5,5],[6,5],[5,4]])b.map.tiles[y][x]='plain';
  move(guard,5,4);move(left,4,5);move(right,6,5);
  b.units=[left,right,guard];
  // Cavalry must share the single straight attack square. Infantry can
  // attack diagonally from both of the original cells.
  Object.assign(left,{armsType:'骑兵',mp:0});
  Object.assign(right,{armsType:'骑兵',mp:0});
  assert.equal(incomingFire(b,guard,[left,right],1).count,1);
  b.map.tiles[5][5]='wall';
  move(left,5,6);b.map.tiles[6][5]='plain';
  left.armsType='步兵';
  assert.equal(incomingFire(b,guard,[left],1).count,0);
  left.armsType='弓兵';
  assert.equal(incomingFire(b,guard,[left],1).count,1);
});

test('粮期以己方和可见情报为准。换随机流、未公开军粮、指令和委派开关不改变敌令',()=>{
  for(const {id:difficulty} of difficulties){
    const game=fixture({...chengdu,difficulty}),b=game.battle;
    const [a,d]=sides(b);
    a.forEach((u,i)=>move(u,8+i,10));
    b.turn=5;
    const base=structuredClone(b);
    const plan=siegeOrder(b,d[1],a);
    assert.deepEqual(b,base);
    b.rngState=0;b.delegate=true;b.supplies.player=1;b.tactic='charge';
    assert.deepEqual(siegeOrder(b,d[1],a),plan);
    assert.equal(shortRations(b,'enemy',d,3),false);
    b.supplies.enemy=1;
    updateFront(game);
    assert.equal(b.command.urgent,true);
    b.turn=b.turnLimit;
    assert.equal(shortRations(b,'enemy',d,3),false);
  }
});

test('我军自动采用稳定策略，主将断后、移动后接管撤销、空核直取、推演不写随机或战报',()=>{
  const starts=[];
  for(const {id:difficulty} of difficulties){
    const g=fixture({...chengdu,difficulty}), b=g.battle;
    const [a,d]=sides(b);
    b.command.difficulty=difficulty;
    const original=structuredClone(b);
    const act=planAutoBattleAction(b);
    assert.notEqual(act.unitId,a[0].id);
    assert.equal(act.type,'move');
    starts.push(act.unitId);
    GameModel.previewCommanderTroops(b,act);
    assert.deepEqual(b,original);
    executeAutoOrder(g,act);
    assert.notEqual(planAutoBattleAction(b,act.unitId).type,'move');
    const actor=a.find(u=>u.id===act.unitId);
    const before=original.units.find(u=>u.id===act.unitId);
    g.battleUndoMove(actor.id);
    assert.deepEqual(xy(actor),xy(before));
    d[0].troops=0;
    const {x,y}=b.map.objective;
    move(a[2],x-1,y);
    const claim=planAutoBattleAction(b);
    assert.deepEqual(xy(claim),b.map.objective);
    assert.ok(reachableTiles(b,a[2]).some(p=>distance(p,claim)===0));
  }
  assert.equal(new Set(starts).size,1);
});

const catalog=await realCatalog();
const reload=g=>GameModel.restore(parseImport(JSON.stringify({
  format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state:g.state
})).state,catalog);

test('演练按选择的四档难度开战，正式旧战加载不重排，新战读档不重置当前行动',()=>{
  for(const {id} of difficulties){
    const practice=frontPractice(catalog,'成都','梓潼',null,id);
    assert.equal(practice.battle.command.difficulty,id);
    assert.ok(practice.state.practice);
    const g=new GameModel(catalog,0,'曹操',98,id);
    const a=g.cities.find(c=>c.name==='宛城'),d=g.cities.find(c=>c.name==='襄阳');
    g.openAttackBattle(a,d,g.battleDefenders(a).slice(0,4),2200,0);
    const b=g.battle;
    const run=createBattleRun(g);
    const plan=run.step();
    assert.equal(plan.type,'move');
    const current=reload(g);
    assert.deepEqual(current.battle.command,b.command);
    assert.deepEqual(current.battle.units.map(xy),b.units.map(xy));
    assert.equal(canAct(current.battle.units.find(u=>u.id===plan.unitId)),true);
    assert.deepEqual(createBattleRun(current,plan.unitId).step(),run.step());
    const c=b.command;
    c.main=99;
    assert.throws(()=>reload(g));
    c.main=0;
    c.difficulty='other';
    assert.throws(()=>reload(g));
    delete b.command;
    delete g.state.difficulty;
    const old=reload(g);
    assert.equal(old.state.difficulty,'standard');
    assert.equal(old.battle.command,undefined);
    assert.deepEqual(old.battle.units.map(xy),b.units.map(xy));
  }
});

test('双路来犯时推荐阵保留两路编制，关掉推荐采用原阵位，主守仍由玩家首选',()=>{
  for(const {id:difficulty} of difficulties){
    const setup={...chengdu,flank:'棉竹',mode:'defend',columnSize:5,guardSize:10,difficulty};
    const custom=fixture({...setup,recommend:false});
    const auto=fixture(setup);
    const [old]=sides(custom.battle),[guards,foes]=sides(auto.battle);
    assert.equal(foes.length,10);
    assert.equal(auto.battle.contingents.length,2);
    assert.equal(auto.battle.attackCommanderIds.length,2);
    assert.equal(commandTier(auto.battle,'player'),2);
    assert.deepEqual(guards.map(u=>u.personId),old.map(u=>u.personId));
    assert.deepEqual(guards.map(u=>u.againstSourceId),old.map(u=>u.againstSourceId));
    assert.deepEqual(xy(old[0]),auto.battle.map.objective);
    assert.deepEqual(xy(guards[0]),auto.battle.map.objective);
    assert.notDeepEqual(guards.map(xy),old.map(xy));
    assert.equal(new Set(auto.battle.units.map(key)).size,20);
    validateCommand(auto.state);
    validateCommand(custom.state);
  }
});

test('主将仅剩一击时让仍有战力的护军收尾，临近时限或能取胜时可以亲自突击',()=>{
  const g=fixture({from:'安定',to:'天水',n:5}),b=g.battle;
  const [a,d]=sides(b),{x,y}=b.map.objective;
  for(const u of d.slice(1))u.troops=0;
  d[0].troops=260;
  const pos=[[-2,0],[0,1],[-1,1],[1,0],[0,2]];
  [2,460,90,900,1000].forEach((value,i)=>{
    a[i].troops=value;
    a[i].mp=0;
    a[i].acted=i>0;
    move(a[i],x+pos[i][0],y+pos[i][1]);
  });
  b.turn=16;
  const leader=a[0];
  const order=planAutoBattleAction(b);
  assert.equal(order.unitId,leader.id);
  if(order.type==='move')assert.ok(distance(order,d[0])>=2);
  else assert.equal(order.type,'wait');
  assert.ok(GameModel.previewCommanderTroops(b,order)>0);
  d[0].troops=1;
  const finish=planAutoBattleAction(b);
  assert.equal(finish.type,'move');
  assert.equal(finish.follow?.type,'attack');
  assert.equal(finish.follow?.targetId,d[0].id);
});

test('援军必须实际到场才报军情，撤销移动不触发，突破和战报不重复',()=>{
  const g=fixture(chengdu),b=g.battle,[a]=sides(b);
  const initial=b.command.notice.text;
  assert.ok(b.log.some(r=>r.text===initial));
  assert.ok(!b.tactics.events.some(r=>r.text===initial));
  const start=structuredClone(b.command);
  const plan=planAutoBattleAction(b);
  executeAutoOrder(g,plan);
  g.battleUndoMove(plan.unitId);
  assert.deepEqual(b.command,start);
  b.turn=4;
  const core=b.map.objective;
  move(a[1],core.x-1,core.y);
  updateFront(g);
  updateFront(g);
  assert.match(b.command.notice.text,/我军已入城/);
  assert.equal(b.command.breach,4);
  assert.equal(b.tactics.events.filter(e=>e.text.includes('我军已入城')).length,1);
  assert.equal(b.log.filter(e=>e.text.includes('我军已入城')).length,1);
});

test('海上出兵时水军掩护本路陆军，先头部队不独自压门。陆路河桥不触发抢滩集结',()=>{
  assert.equal(survey(fixture(chengdu).battle.map).landing,false);
  assert.equal(survey(fixture({from:'南皮',to:'濮阳'}).battle.map).landing,false);
  const g=frontPractice(catalog,'北海','徐州',null,'standard');
  const b=g.battle;
  b.rngState=1709;b.forecast='晴';
  const [a]=sides(b);
  assert.equal(survey(b.map).landing,true);
  assert.equal(a[1].armsType,'水军');
  const run=createBattleRun(g);
  while(!run.finished&&b.turn<=4)run.step();
  assert.equal(b.turn,5);
  assert.ok(a.every(u=>u.troops===u.initialTroops));
  assert.ok(a[1].y>b.map.court.height);
  assert.ok(a.some(u=>u.armsType!=='水军'&&!['river','ford'].includes(tileAt(b,u.x,u.y))));
  while(!run.finished && b.turn<=11)run.step();
  assert.ok(b.command.lastContact>0,'陆军能上岸后必须按时接战');
});

test('诸侯互战不借用玩家难度或日志，双方均用标准策略',()=>{
  for(const {id} of difficulties){
    const g=new GameModel(catalog,0,'刘备',98,id);
    const source=g.cities.find(c=>c.name==='宛城');
    const target=g.cities.find(c=>c.name==='襄阳');
    g.openJointAttackBattle(target,[{source,attackers:g.battleDefenders(source).slice(0,4)}],2200,0,true);
    const b=g.battle;
    assert.equal(b.command.difficulty,'standard');
    assert.equal(commandTier(b,'player'),1);
    assert.equal(commandTier(b,'enemy'),1);
    assert.equal(b.command.notice,undefined);
    validateCommand(g.state);
  }
});
