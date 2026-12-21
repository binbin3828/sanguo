import assert from 'node:assert/strict';
import test from 'node:test';
import {monthAudienceEntries} from '../src/game/MonthAudience.js';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {strengthBalance,diplomaticForces,induceBalance,knownContacts,knownDefender} from '../src/game/Envoy.js';
import {isProtected} from '../src/game/Treaties.js';
import {perspective} from '../src/game/RivalCouncil.js';
import {rankOfficerOrder} from '../src/game/OfficerRosterOrder.js';
import {orderMetric} from '../src/jade/orderRoster.js';

const catalog=await realCatalog();
test('招降、招揽、策反与劝降按实际交涉值显示使者能力，情报不足时不伪造成功率',()=>{
  const {game,home,actors}=setup();
  const general=actors.find(g=>game.persuasion(g)!==game.intelligence(g));
  assert.ok(general);
  const row={general,available:true,score:.45};
  const expected='交涉 '+game.persuasion(general);
  assert.ok(orderMetric(game,{cityId:home.id,type:'surrender'},row).startsWith(expected));
  assert.match(orderMetric(game,{cityId:home.id,type:'alienate'},row,'按交涉能力（情报不足）'),/交涉 .*情报不足/);
  for (const type of ['canvass','counterespionage','induce']) {
    const show=hint=>orderMetric(game,{cityId:home.id,type},row,hint);
    assert.ok(show('按预计成功率').startsWith(expected));
    assert.match(show('按预计成功率'),/成功率低于 1%/);
    assert.ok(show('按交涉能力（情报不足）').startsWith(expected));
    assert.doesNotMatch(show('按交涉能力（情报不足）'),/%/);
  }
});
function setup(){
  const game=new GameModel(catalog,2,'刘备',5901);
  const home=game.ownedCities()[0];
  const city=game.cities.find(c=>c.generals.some(p=>p.name==='张辽'));
  const target=city.generals.find(p=>p.name==='张辽');
  const opts={targetId:target.id,targetOwner:city.owner,targetCityId:city.id};
  const actors=game.availableGenerals(home.id,'alienate');
  home.money=1000;
  return {game,home,city,target,opts,actors};
}

test('旧报跨年可离间、招揽，策反和战场仍须当月侦察，电脑看不到玩家名单',()=>{
  const {game,home,city,target,opts,actors}=setup();
  game.state.month=12;
  const report=game.recordCityIntel(city);
  const before=structuredClone(report);
  game.state.year++;
  game.state.month=1;
  target.loyalty=32;
  assert.equal(game.currentCityIntel(city),null);
  assert.equal(knownDefender(game,city,target.id,'counterespionage'),undefined);
  assert.equal(knownDefender(game,city,target.id,'alienate').loyalty,91);
  assert.equal(knownContacts(perspective(game,'孙权'),isProtected).length,0);
  const draft={...opts,type:'canvass',cityId:home.id};
  assert.equal(rankOfficerOrder(game,draft).hint,'按预计成功率');
  assert.throws(()=>game.action(home.id,'counterespionage',actors[0].id,opts),/本月情报/);
  game.action(home.id,'alienate',actors[0].id,opts);
  game.action(home.id,'canvass',actors[1].id,opts);
  assert.deepEqual(report,before);
});

test('旧档按城报回填，调离只显示原城，重侦后按人物 ID 去重',()=>{
  const {game,home,city,target,opts,actors}=setup();
  game.recordCityIntel(city);
  delete game.state.officerIntel;
  const other=game.cities.find(c=>c!==city && c.owner===city.owner);
  city.generals.splice(city.generals.indexOf(target),1);
  other.generals.push(target);
  target.cityId=other.id;
  target.loyalty=73;
  game.state.month++;
  game.recordCityIntel(city);
  const rows=()=>knownContacts(game,isProtected).filter(t=>t.person.id===target.id);
  assert.equal(rows()[0].cityId,city.id);
  assert.equal(rows()[0].person.loyalty,91);
  assert.match(rows()[0].reason,/去向有变/);
  assert.throws(()=>game.action(home.id,'alienate',actors[0].id,opts),/去向有变/);
  game.recordCityIntel(other);
  assert.equal(rows().length,1);
  assert.equal(rows()[0].cityId,other.id);
  assert.equal(rows()[0].person.loyalty,73);
  assert.equal(knownDefender(game,city,target.id,'canvass'),undefined);
});

test('离间全境限一次，已付费的前令跨月保留原报，结算不掷骰',()=>{
  const {game,home,city,target,opts,actors}=setup();
  target.loyalty=100;
  const intel=game.recordCityIntel(city);
  const diplomat=actors.find(p=>p.name==='诸葛亮');
  const other=actors.find(p=>p!==diplomat);
  const loyalty=()=>knownDefender(game,city,target.id,'alienate').loyalty;
  assert.throws(()=>game.issueOrders(home.id,'alienate',[other.id,diplomat.id],opts),/一名/);
  game.action(home.id,'alienate',diplomat.id,opts);
  assert.equal(home.money,950);
  assert.equal(loyalty(),100);
  assert.throws(()=>game.action(home.id,'alienate',other.id,opts),/本月已/);
  game.random=()=>assert.fail('离间无需随机数');
  const [result]=game.resolveOrders();
  assert.equal(result.resultDetail.status,'success');
  assert.equal(target.loyalty,93);
  assert.equal(loyalty(),93);
  assert.equal(intel.defenders.find(p=>p.id===target.id).loyalty,100);
  assert.throws(()=>game.action(home.id,'alienate',other.id,opts),/本月已/);
  assert.equal(home.money,950);
});

test('满忠可离间、零忠不能重复离间，月末订约不扣关系',()=>{
  const {game,home,city,target,opts,actors}=setup();
  target.loyalty=0;
  game.recordCityIntel(city);
  assert.throws(()=>game.action(home.id,'alienate',actors[0].id,opts),/为零/);
  target.loyalty=100;
  game.recordCityIntel(city);
  game.action(home.id,'alienate',actors[0].id,opts);
  game.state.diplomacy.treaties.push({kind:'truce',a:game.player,b:city.owner,until:99999});
  assert.equal(knownContacts(game,isProtected).length,0);
  const count=game.state.diplomacy.history.length;
  assert.equal(game.resolveOrders()[0].resultDetail.status,'cancelled');
  assert.equal(game.state.diplomacy.history.length,count);
  assert.equal(target.loyalty,100);
});

test('电脑离间我方，月报标明受影响武将并仅提供可直接赏赐的物品',()=>{
  const {game,home,city,actors}=setup();
  const view=perspective(game,city.owner);
  const defender=actors.find(p=>p.name==='诸葛亮');
  defender.equipment=[];
  home.items.push({id:'award-test',name:'六韬',found:true});
  city.money=200;
  view.recordCityIntel(home);
  const order=view.action(city.id,'alienate',view.availableGenerals(city.id,'alienate')[0].id,
    {targetCityId:home.id,targetId:defender.id});
  order.ai=true;
  const events=[];
  game.resolveOrders(events);
  const shots=monthAudienceEntries({events,ruler:game.player},game,x=>x).flat();
  const shot=shots.find(s=>s.alienatedId===defender.id);
  assert.match(shot.result,/诸葛亮.*忠诚/);
  assert.ok(game.grantOptions(shot.cityId,shot.alienatedId).some(i=>i.id==='award-test'));
  assert.deepEqual(game.grantOptions(city.id,defender.id),[]);
});

test('张辽招揽曲线、满忠限制与先离间后招揽的预估一致',()=>{
  const {game,home,city,target,opts,actors}=setup();
  const envoy=actors.find(p=>p.name==='诸葛亮');
  const other=actors.find(p=>p!==envoy);
  assert.deepEqual([91,84,77,70,63,56,100].map(loyalty=>
    game.diplomacyChance(envoy,{...target,loyalty},'canvass')),[3,6,9,14,20,29,0]);
  target.loyalty=100;
  const report=game.recordCityIntel(city);
  assert.throws(()=>game.action(home.id,'canvass',other.id,opts),/先离间/);
  assert.throws(()=>game.issueOrders(home.id,'canvass',[envoy.id,other.id],opts),/一名使者/);
  game.action(home.id,'alienate',envoy.id,opts);
  const forecast=rankOfficerOrder(game,{type:'canvass',cityId:home.id,...opts}).ranked.find(i=>i.general===other);
  assert.ok(forecast.projected && forecast.score>0);
  assert.equal(forecast.score,game.diplomacyChance(other,{...target,loyalty:93},'canvass'));
  assert.equal(report.defenders.find(p=>p.id===target.id).loyalty,100);
  game.action(home.id,'canvass',other.id,opts);
  const third=actors.find(p=>p!==envoy && p!==other);
  assert.throws(()=>game.action(home.id,'canvass',third.id,opts),/本月已/);
  let rolls=0;
  game.random=()=>{rolls++;return forecast.score/100;};
  const results=game.resolveOrders();
  assert.equal(rolls,1);
  assert.equal(results[1].resultDetail.status,'failure');
  assert.equal(home.money,900);
  assert.equal(game.state.diplomacy.history.filter(h=>h.a===game.player && h.b===city.owner).length,1);
  assert.throws(()=>game.action(home.id,'canvass',third.id,opts),/本月已/);
});

test('招揽太守只带走本人，移除旧名单且保留原侦报',()=>{
  const {game,home,city,target,opts,actors}=setup();
  city.governor=target.name;
  target.focus=true;
  const original=city.owner;
  const report=game.recordCityIntel(city);
  game.action(home.id,'canvass',actors[0].id,opts);
  game.random=()=>0;
  const [result]=game.resolveOrders();
  assert.equal(result.resultDetail.status,'success');
  assert.equal(city.owner,original);
  assert.notEqual(city.governor,target.name);
  assert.ok(home.generals.includes(target) && !city.generals.includes(target));
  assert.equal(target.focus,false);
  assert.equal(target.loyalty,40);
  assert.equal(game.state.officerIntel[target.id],undefined);
  assert.ok(report.defenders.find(p=>p.id===target.id));
});

test('实力门槛按精确分数判定，双方均无金粮时各半',()=>{
  const a={cities:1,troops:7000,money:0,food:0};
  const b={cities:1,troops:3000,money:0,food:0};
  assert.deepEqual(strengthBalance(a,b),{comparison:'60 ∶ 40',qualified:true});
  assert.deepEqual(strengthBalance({...a,troops:6999},b),{comparison:'59.99 ∶ 40.01',qualified:false});
  assert.equal(strengthBalance(b,a).qualified,false);
});

test('调动、运输和出征中的资产恰好统计一次',()=>{
  const {game,home}=setup();
  const original=game.worldSnapshot().get(game.player);
  home.troops-=10;
  home.money-=50;
  home.food-=50;
  game.orders.push({type:'transport',cargo:{money:20,food:30,troops:6}},
    {type:'move',traveler:{troops:4,owner:game.player}},
    {type:'battle',owner:game.player,prepaid:true,cargo:{food:20,money:30}},
    {type:'transport',resolved:true,cargo:{money:200,food:300,troops:60}});
  assert.deepEqual(diplomaticForces(game).get(game.player),original);
});

test('赤壁五城孙权可劝三城马腾，一方一月仅一使，拒绝不暴露君主性格或位置',()=>{
  const g=new GameModel(catalog,2,'孙权',5901);
  const c=g.ownedCities().find(c=>g.availableGenerals(c.id,'induce').length>=2);
  const [a,b]=g.availableGenerals(c.id,'induce');
  const opts={targetOwner:'马腾'};
  const plan=induceBalance(g,'马腾');
  assert.equal(plan.ours,5);
  assert.equal(plan.theirs,3);
  assert.equal(plan.reason,'');
  assert.throws(()=>g.issueOrders(c.id,'induce',[a.id,b.id],opts),/一名使者/);
  const order=g.action(c.id,'induce',a.id,opts);
  assert.throws(()=>g.action(c.id,'induce',b.id,opts),/本月已/);
  g.rollDiplomacy=()=>false;
  const [report]=g.resolveOrders();
  assert.equal(report.resultDetail.status,'failure');
  assert.ok(!report.result.includes('性格') && !report.result.includes(g.city(order.targetCityId).name));
  assert.throws(()=>g.action(c.id,'induce',b.id,opts),/本月已/);
});

test('劝降多城，原势力条约清除，预付出征资源归城且不重复出战',()=>{
  const g=new GameModel(catalog,2,'孙权',5901);
  const c=g.ownedCities().find(c=>g.availableGenerals(c.id,'induce').length);
  const seats=g.cities.filter(t=>t.owner==='马腾');
  const origin=seats[0],food=origin.food;
  origin.food-=10;
  const battle={type:'battle',cityId:origin.id,targetId:c.id,personIds:[],owner:'马腾',ai:true,prepaid:true,cargo:{food:10,money:0}};
  g.orders.push(battle);
  g.state.diplomacy.treaties.push({kind:'truce',a:'马腾',b:'曹操',until:99999});
  g.action(c.id,'induce',g.availableGenerals(c.id,'induce')[0].id,{targetOwner:'马腾'});
  g.rollDiplomacy=()=>true;
  assert.equal(g.resolveOrders()[0].resultDetail.status,'success');
  assert.ok(seats.every(t=>t.owner===g.player && t.generals.every(p=>p.status!=='active'||p.owner!== '马腾')));
  assert.equal(origin.food,food);
  assert.ok(battle.resolved);
  assert.ok(!g.state.diplomacy.treaties.some(t=>t.a==='马腾'||t.b==='马腾'));
});
