import test from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {newStreams} from '../src/game/CampaignRandom.js';
import {stepRivalBattle,validateRivalBattle} from '../src/game/RivalBattle.js';

function city(id,name,owner,staff) {
  const generals=staff.map((troops,i)=>({
    id:name+i,name:name+i,owner,cityId:id,status:'active',armsType:'步兵',troops,stamina:100,
    level:1,loyalty:90,experience:0,leadership:85,force:75,charisma:65,intelligence:85,politics:70,equipment:[]
  }));
  return {id,name,owner,governor:generals[0]?.name||'',generals,items:[],food:2000,money:1000,troops:0,
    farming:2000,farmingLimit:2000,commerce:1000,commerceLimit:1000,disaster:80,
    population:100000,populationLimit:100000,loyalty:80};
}

function war(defer=true,defenders=[460],chain=false){
  const cities=[city(0,'西凉','刘备',[300]),city(1,'北平','曹操',[980,640,200]),city(2,'襄平','袁绍',defenders)];
  const g=GameModel.restore({ruleset:'baye2',version:8,year:208,month:1,scenarioId:2,player:'刘备',goods:[],
    cities,itemSystemInitialized:true,messages:[],random:newStreams(916)});
  g.state.lastBattleReport={cityId:0,reason:'上月守城'};
  g.deferRivalBattles=defer;
  const source=g.city(1);
  g.orderExpedition(source,g.city(2),source.generals.slice(0,2),150,10);
  if(chain)g.orderExpedition(source,g.city(0),[source.generals[2]],100);
  g.state.pendingMonth={year:208,month:1,events:[],reports:[],before:[...g.worldSnapshot()]};
  g.resolveOrders(g.state.pendingMonth.events);
  return g;
}

test('诸侯交战逐行动中断与整场演算同果，兵粮、伤兵、经验及后续随机流相同',()=>{
  const reference=war(false);
  let g=war(), count=0;
  assert.throws(()=>g.endMonth());
  while(g.state.rivalBattle) {
    assert.equal(g.battle,null);
    assert.equal(g.finishPendingMonth(),null);
    validateRivalBattle(g.state);
    stepRivalBattle(g,0);
    if(++count===1 || count===9)g=GameModel.restore(structuredClone(g.state));
    assert.ok(count<240);
  }
  assert.ok(count>9);
  for(const field of ['cities','random','pendingMonth'])assert.deepEqual(g.state[field],reference.state[field]);
  assert.equal(g.state.pendingMonth.events.filter(e=>e.battleOutcome).length,1);
  assert.equal(g.state.pendingMonth.reports.length,0);
  assert.equal(g.state.lastBattleReport.reason,'上月守城');
});

test('诸侯交战不允许伪装成可接管的玩家战场、无军令交战或伪造参战人员',()=>{
  const g=war();
  for(const mutate of [
    s=>{s.battle=s.rivalBattle;delete s.rivalBattle},
    s=>{s.rivalBattle.rival.steps=-1},
    s=>{s.rivalBattle.rival.selectedId='enemy-0'},
    s=>{s.rivalBattle.units[0].personId=s.cities[0].generals[0].id},
    s=>{s.orders[0].resolved=false},
    s=>{s.player=s.rivalBattle.rival.ruler}
  ]){
    const s=structuredClone(g.state);
    mutate(s);
    assert.throws(()=>validateRivalBattle(s));
  }
});

test('空城直接处理，下一场玩家守城仅在前一场结算后进入',()=>{
  const empty=war(true,[]);
  assert.ok(!empty.state.rivalBattle && !empty.battle);
  assert.equal(empty.city(2).owner,'曹操');
  assert.equal(empty.state.pendingMonth.events.filter(e=>e.battleOutcome).length,1);
  const g=war(true,[460],true);
  assert.ok(g.state.rivalBattle);
  assert.equal(g.orders[1].resolved,false);
  while(g.state.rivalBattle)stepRivalBattle(g,Infinity);
  g.finishPendingMonth();
  assert.equal(g.battle?.mode,'defend');
  assert.equal(g.battle.toId,0);
  assert.equal(g.state.pendingMonth.events.filter(e=>e.battleOutcome).length,1);
});
