import test from 'node:test';
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {expandedCatalog} from '../src/game/ScenarioExpansion.js';
import {GameModel} from '../src/game/GameModel.js';
import {assignPolicy,governanceSettings} from '../src/game/Governance.js';
import {incomingSupplies} from '../src/game/Convoy.js';
import {grainScale} from '../src/jade/provisions.js';
import {reliefDraft,grainPreview} from '../src/jade/GovernancePanel.js';

const catalog=expandedCatalog(await realCatalog(),591);
function setup(){
  const g=new GameModel(catalog,8,'刘禅',591);
  const [from,to,via]=['云南','汉中','成都'].map(name=>g.ownedCities().find(c=>c.name===name));
  const set=patch=>assignPolicy(g,from.id,patch);
  const shipments=()=>g.domesticDelegationPlans().flatMap(p=>p.orders.filter(o=>o.type==='transport'));
  return {g,from,to,via,set,shipments};
}

test('新粮道按受援城预填存粮，默认允许走险路，预览不改变存档',()=>{
  const {g,from,to,via}=setup();
  const before=JSON.stringify(g.state);
  const front=reliefDraft(g,from,to);
  assert.equal(front.targetFood,3000);
  assert.equal(front.reserveFood,500);
  assert.equal(front.allowRisk,true);
  assert.match(grainPreview(g,{...front,allowRisk:false}).note,/险路未授权/);
  assert.equal(grainPreview(g,front).note,'预计送出 450 粮，云南余 500 粮');
  const rear=reliefDraft(g,from,via);
  assert.equal(rear.targetFood,1000);
  assert.equal(rear.reserveFood,500);
  // A front-line origin makes this road dangerous, but Chengdu is still inland.
  const reverse=reliefDraft(g,to,via);
  assert.equal(reverse.targetFood,1000);
  assert.equal(reverse.allowRisk,true);
  assert.equal(JSON.stringify(g.state),before);
});

test('同城续用草稿，换城时只沿用出发城的留粮，已存的零值不会被预填值覆盖',()=>{
  const {g,from,to,via,set}=setup();
  const draft={...reliefDraft(g,from,to),allowRisk:false,targetFood:2500,reserveFood:700};
  assert.deepEqual(reliefDraft(g,from,to,draft),draft);
  const changed=reliefDraft(g,from,via,draft);
  assert.equal(changed.targetFood,1000);
  assert.equal(changed.reserveFood,700);
  assert.equal(changed.allowRisk,true);
  assert.equal(reliefDraft(g,via,to,draft).reserveFood,500);
  set({routeId:to.id,allowRisk:true,targetFood:0,reserveFood:0});
  const loaded=GameModel.restore(JSON.parse(JSON.stringify(g.state)),catalog);
  const origin=loaded.city(from.id);
  const saved=reliefDraft(loaded,origin,loaded.city(to.id));
  assert.equal(saved.targetFood,0);
  assert.equal(saved.reserveFood,0);
  assert.equal(saved.allowRisk,true);
  assert.equal(reliefDraft(loaded,origin,loaded.city(via.id)).reserveFood,0);
});

test('星落五丈原 · 云南授权后按库存支援汉中，读档后仍由祝融夫人押送',()=>{
  const {g,from,to,set,shipments}=setup();
  set({routeId:to.id,targetFood:3000,reserveFood:700,allowRisk:false});
  const loaded=GameModel.restore(JSON.parse(JSON.stringify(g.state)),catalog);
  assert.equal(reliefDraft(loaded,loaded.city(from.id),loaded.city(to.id)).allowRisk,false);
  assert.deepEqual(shipments(),[]);
  set({allowRisk:true});
  assert.equal(shipments()[0].food,250);
  const restored=GameModel.restore(JSON.parse(JSON.stringify(g.state)),catalog);
  restored.applyDomesticDelegation();
  const order=restored.orders.find(o=>o.type==='transport');
  assert.equal(order.personName||from.generals.find(p=>p.id===order.personId).name,'祝融夫人');
  assert.equal(order.convoy.risk,9);
  assert.equal(restored.city(from.id).food,700);
  assert.equal(incomingSupplies(restored,restored.city(to.id)).uncertain,250);
  restored.roll=()=>99;
  restored.resolveOrders([]);
  assert.equal(restored.city(to.id).food,to.food+250);
});

test('口粮充足时目标为零不发送，断路暂停，复通续运，每月不超半仓',()=>{
  const {from,to,via,set,shipments}=setup();
  set({routeId:to.id,allowRisk:true});
  assert.deepEqual(shipments(),[]);
  set({targetFood:3000});
  via.owner='曹魏';
  assert.deepEqual(shipments(),[]);
  via.owner=from.owner;
  assert.equal(shipments()[0].food,475);
  set({reserveFood:950});
  assert.deepEqual(shipments(),[]);
  assert.throws(()=>set({reserveFood:-1}));
  assert.throws(()=>set({targetFood:1.1}));
  assert.throws(()=>set({allowRisk:'yes'}));
});

test('多城与在途险粮不重复补库存，缺粮预警保留至抵达',()=>{
  const {g,to,via,set,shipments}=setup();
  const policy={routeId:to.id,allowRisk:true,targetFood:to.food+120};
  set(policy);
  assignPolicy(g,via.id,policy);
  assert.equal(shipments().reduce((n,o)=>n+o.food,0),120);
  g.applyDomesticDelegation();
  assert.deepEqual(shipments(),[]);
  to.food=0;
  assignPolicy(g,to.id,{enabled:true});
  assert.ok(g.domesticDelegationPlans().find(p=>p.cityId===to.id).foodWarning);
});

test('未保存的粮道按月末顺序预估，不改武将、库存、方针或随机数',()=>{
  const {g,from,to,set,shipments}=setup();
  const before=JSON.stringify(g.state);
  const patch={routeId:to.id,allowRisk:true,targetFood:3000,reserveFood:500};
  const draft={...governanceSettings(from),scope:from.id,...patch};
  const preview=changes=>g.domesticDelegationPlans({...draft,...changes})
    .flatMap(p=>p.orders.filter(o=>o.type==='transport'));
  const expected=preview();
  assert.equal(expected.length,1);
  assert.equal(expected[0].targetId,to.id);
  assert.equal(expected[0].food,450);
  assert.deepEqual(preview({paused:true}),[]);
  assert.deepEqual(preview({allowRisk:false}),[]);
  assert.deepEqual(shipments(),[]);
  assert.equal(JSON.stringify(g.state),before);
  set(patch);
  assert.deepEqual(shipments(),expected);
});

test('自动运粮滑杆保留旧档精确值、零值与上限，常用库存小步调整',()=>{
  for(const [key,step,recommended] of [['targetFood',50,3000],['reserveFood',10,500]]){
    const bins=grainScale(key,recommended);
    assert.equal(bins[0],0);
    assert.equal(bins.at(-1),999999);
    assert.equal(bins[bins.indexOf(recommended)+1],recommended+step);
    for(const saved of [0,373,2648,4999,77777,999998,999999]){
      const current=grainScale(key,saved);
      assert.equal(current.filter(n=>n===saved).length,1);
      assert.ok(current.every((n,i)=>!i || n>current[i-1]));
      assert.ok(current.includes(recommended));
    }
  }
});
