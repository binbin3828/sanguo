import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './balance/siege.mjs';
import { planAutoBattleAction } from '../src/game/AutoBattle.js';
import { createBattleRun, executeAutoOrder } from '../src/game/BattleSimulation.js';
import { GameModel } from '../src/game/GameModel.js';
import { reachableTiles } from '../src/game/BattleCore.js';

// 寿春内城。伤兵主将夹在城守和侧翼之间，弓手和步兵刚刚结束行动。
function surrounded() {
  const game = fixture({from:'建业',to:'寿春',n:3,at:2000,dt:2000,level:8});
  const battle = game.battle;
  const [leader,guard,bow,city,wing,reserve] = battle.units;
  const {x,y} = battle.map.objective;
  Object.assign(leader,{x:x+1,y,troops:150,mp:0});
  Object.assign(guard,{x:x+2,y:y+1,acted:true});
  Object.assign(bow,{x,y:y+3,acted:true});
  Object.assign(city,{x,y,mp:0});
  Object.assign(wing,{x:x+2,y,troops:800,mp:0});
  reserve.troops=0;
  battle.turn=13;
  return {game,battle,leader,guard,bow,city,wing};
}

test('委派攻城最后一名主将会避开致命夹击，试算不改变战场、战功或随机流',()=>{
  const {game,battle,leader,wing}=surrounded();
  const before=structuredClone(game.state);
  const attack={type:'attack',unitId:leader.id,targetId:wing.id};
  assert.equal(GameModel.previewCommanderTroops(battle,attack),0);
  const order=planAutoBattleAction(battle);
  assert.equal(order.type,'move');
  assert.ok(reachableTiles(battle,leader).some(p=>p.x===order.x && p.y===order.y));
  assert.ok(GameModel.previewCommanderTroops(battle,order)>0);
  assert.deepEqual(planAutoBattleAction(battle),order);
  assert.deepEqual(game.state,before);
  const run=createBattleRun(game);
  while (battle.turn===13 && !run.finished) run.step();
  assert.equal(battle.turn,14);
  assert.ok(leader.troops>0);
});

test('手动移动后不再换位，行军中接管可撤回',()=>{
  const {game,battle,leader}=surrounded();
  const start=[leader.x,leader.y];
  const order=planAutoBattleAction(battle);
  executeAutoOrder(game,order);
  assert.ok(leader.moved && !leader.acted);
  assert.notEqual(planAutoBattleAction(battle,leader.id).type,'move');
  game.battleUndoMove(leader.id);
  assert.deepEqual([leader.x,leader.y],start);
  assert.ok(!leader.moved && !leader.acted);
});

test('可占领城核、追击残敌时保留制胜行动',()=>{
  const {battle,city,wing}=surrounded();
  wing.troops=0;
  city.troops=1;
  assert.equal(planAutoBattleAction(battle).type,'attack');
  city.troops=0;
  wing.troops=800;
  const capture=planAutoBattleAction(battle);
  assert.equal(capture.type,'move');
  assert.deepEqual([capture.x,capture.y],[city.x,city.y]);
});

test('合围另一主将尚在、援军耗尽、缺粮、最后两轮和旧规则仍按原计划出手',()=>{
  for (const [label,arrange] of [
    ['双主将',({battle,leader,guard})=>battle.attackCommanderIds=[leader.id,guard.id]],
    ['援军伤重',({guard})=>guard.troops=300],
    ['孤军',({guard,bow})=>guard.troops=bow.troops=0],
    ['粮尽',({battle})=>battle.supplies.player=1],
    ['最后两轮',({battle})=>battle.turn=battle.turnLimit-1],
    ['旧战场',({battle})=>delete battle.buildRules]
  ]) {
    const setup=surrounded();
    arrange(setup);
    assert.equal(planAutoBattleAction(setup.battle).type,'attack',label);
  }
});
