import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../src/game/GameModel.js';
import { CITY_POSITIONS } from '../src/game/MapData.js';
import { stepRivalBattle } from '../src/game/RivalBattle.js';
import { parseImport } from '../src/game/SaveStore.js';
import { monthIndex } from '../src/game/Recovery.js';
import { relation } from '../src/game/Treaties.js';

const names=Object.keys(CITY_POSITIONS);
const [west,east,city]=['宛城','江夏','襄阳'].map(n=>names.indexOf(n));
const [lead,ally,enemy]=['刘备','孙权','曹操'];
const owners={宛城:lead,江夏:ally,襄阳:enemy,长沙:enemy,成都:'刘璋'};
function fixture(player=lead,count=2,guards=2) {
  const cities=names.map((name,id)=>{
    const owner=owners[name]||null;
    const length=[west,east].includes(id)?count+1:id===city?guards:owner?1:0;
    const generals=Array.from({length},(_,i)=>({name:name+i,id:name+i,owner,cityId:id,status:'active',
      armsType:'步兵',troops:500,force:65,intelligence:60,stamina:100,experience:0,level:1,loyalty:80,
      leadership:80,charisma:65,politics:70,equipment:[]}));
    return {name,id,owner,generals,items:[],food:2000,money:200,loyalty:80,troops:0,population:5000,
      populationLimit:10000,disaster:80,farming:1000,farmingLimit:2000,commerce:50,commerceLimit:1000};
  });
  const game=GameModel.restore({version:8,ruleset:'baye2',year:208,month:1,player,scenarioId:2,
    cities,goods:[],itemSystemInitialized:true,messages:[]});
  const now=monthIndex(game.state);
  game.state.diplomacy.treaties.push({a:lead,b:ally,kind:'alliance',until:now+8,target:enemy,campaignUntil:now+4});
  for (const [i,id] of [west,east].entries()) {
    const src=game.city(id);
    const order=game.orderExpedition(src,game.city(city),src.generals.slice(0,count),300+i*100,20+i*10);
    if (!order.ai) order.delegate=true;
  }
  game.state.pendingMonth={before:[],events:[],reports:[],year:208,month:1};
  return game;
}
function mobilize(game) {
  game.state.pendingMonth.reports.push(...game.resolveOrders(game.state.pendingMonth.events));
  return game;
}
function restore(game) {
  const raw=JSON.stringify({format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state:game.state});
  return GameModel.restore(parseImport(raw).state);
}

test('同盟合讨按两条真实来路入阵，主攻得城，盟军保留归属和按比例余粮',()=>{
  const start=mobilize(fixture(lead,10,21));
  assert.equal(start.battle.delegate,true);
  assert.deepEqual(start.battle.attackCommanderIds,['player-0','player-10']);
  assert.deepEqual(start.battle.attackSourceIds,[west,east]);
  assert.equal(start.battle.units.length,40);
  assert.equal(new Set(start.battle.units.map(u=>u.x+','+u.y)).size,40);
  assert.ok(start.orders.every(o=>o.resolved));
  assert.equal(relation(start,lead,enemy).relation,-15);
  assert.equal(relation(start,ally,enemy).relation,-15);
  assert.equal(relation(start,lead,ally).relation,0);
  assert.deepEqual(start.battle.contingents.map(c=>c.food),[300,400]);
  const g=restore(start);
  const flank=g.battle.units.find(u=>u.id==='player-10');
  g.battleExperience(flank,12);
  flank.troops-=100;
  g.battle.supplies.player=350;
  g.battle.supplies.enemy=800;
  g.finishBattle('player','攻占城池核心');
  assert.equal(g.city(city).owner,lead);
  assert.equal(g.generals(city).length,10);
  assert.equal(g.generals(east).length,11);
  const officer=g.generals(east).find(p=>p.id===flank.personId);
  assert.equal(officer.experience,12);
  assert.equal(officer.owner,ally);
  assert.equal(officer.troops,400);
  assert.equal(g.city(east).food,1800);
  assert.equal(g.city(east).money,200);
  assert.equal(g.city(city).food,950);
  assert.equal(g.city(city).money,210);
  assert.deepEqual(g.state.lastBattleReport.returned,{cityId:east,ruler:ally,food:200,money:30});
  assert.deepEqual(g.state.lastBattleReport.contingents.map(c=>c.losses),[0,100]);
  assert.equal(g.state.pendingMonth.reports.length,1);
  assert.ok(g.city(east).recovery && !g.city(west).recovery);
  assert.equal(restore(g).state.lastBattleReport.returned.food,200);
});

test('同盟合围战败各自逃往本势力或被俘，余粮金仅入守城一次',()=>{
  const g=restore(mobilize(fixture()));
  const dice=[0,0,99,99,0,0];
  g.roll=()=>dice.shift();
  g.retreat();
  const {escaped,captured,returned}=g.state.lastBattleReport;
  assert.deepEqual(escaped.map(p=>p.cityId),[west,east]);
  assert.deepEqual(captured,['宛城1','江夏0']);
  assert.deepEqual(g.city(city).generals.filter(p=>p.status==='captive').map(p=>p.formerOwner),[lead,ally]);
  assert.equal(returned,null);
  assert.equal(g.city(city).food,2700);
  assert.equal(g.city(city).money,240);
  assert.equal(g.city(east).money,170);
  assert.equal(g.city(west).money,180);
  assert.deepEqual(g.resolveOrders(),[]);
  assert.equal(g.state.pendingMonth.reports.length,1);
  restore(g);
});

test('玩家遭两军夹击，布阵存档可读，守军按所选实际人数分队，两路主将全败才退',()=>{
  for (const count of [1,12,20]) {
    let g=mobilize(fixture(enemy,10,21));
    assert.equal(g.battle.mode,'defend');
    assert.equal(g.battle.supplies.enemy,700);
    const ids=g.battleDefenders(g.city(city)).map(p=>p.id);
    assert.throws(()=>g.deployDefenders(ids),/20/);
    g.battle.deployment.selectedIds=ids.slice(0,count);
    g=restore(g);
    g.deployDefenders(g.battle.deployment.selectedIds);
    g=restore(g);
    const b=g.battle;
    assert.deepEqual(b.attackCommanderIds,['enemy-0','enemy-10']);
    assert.equal(b.units.length,count+20);
    assert.equal(b.units[0].x,b.map.objective.x);
    assert.equal(b.units[0].y,b.map.objective.y);
    assert.equal(new Set(b.units.map(u=>u.x+','+u.y)).size,b.units.length);
    if(count>1) {
      const groups=b.map.defenderDeployments.map(c=>c.spawns.length);
      assert.equal(groups.length,2);
      assert.ok(groups.every(n=>n>0 && n<=10));
      assert.equal(groups[0]+groups[1],count);
    }
    for (const [i,id] of b.attackCommanderIds.entries()) {
      b.units.find(u=>u.id===id).troops=0;
      assert.equal(g.finishBattleIfNeeded(),i===1);
    }
    assert.equal(g.state.lastBattleReport.winner,'player');
    assert.match(g.state.lastBattleReport.reason,/各路主将/);
    restore(g);
  }
});

test('守城立即陷落也只给主攻方驻军，第二路金粮回原城',()=>{
  const g=mobilize(fixture(enemy,3,0));
  assert.equal(g.battle,null);
  assert.equal(g.city(city).owner,lead);
  assert.equal(g.generals(city).length,3);
  assert.equal(g.generals(east).length,4);
  assert.equal(g.city(city).food,2300);
  assert.equal(g.city(east).food,2000);
  assert.equal(g.city(east).money,200);
  assert.equal(g.state.lastBattleReport.winner,'enemy');
  restore(g);
});

test('诸侯间两路合围走真实后台快算，存档续算与一次跑完同结果',()=>{
  const run=fixture('刘璋');
  run.deferRivalBattles=true;
  mobilize(run);
  assert.equal(run.battle,null);
  assert.deepEqual(run.state.rivalBattle.attackSourceIds,[west,east]);
  stepRivalBattle(run,0);
  const copy=restore(run);
  for (const g of [run,copy]) {
    while(g.state.rivalBattle)stepRivalBattle(g,Infinity);
    assert.ok(!g.state.lastBattleReport);
    assert.equal(g.state.pendingMonth.events.filter(e=>e.battleOutcome).length,1);
    assert.match(g.state.pendingMonth.events.find(e=>e.battleOutcome).text,/刘备、孙权/);
    assert.ok(g.city(city).generals.every(p=>p.status!=='active' || p.owner===g.city(city).owner));
  }
  assert.deepEqual(JSON.parse(JSON.stringify(run.state)),JSON.parse(JSON.stringify(copy.state)));
});

test('无约、仅有同盟、合讨期满、途中易主、友军停战和失去兵力时均不强行并队',()=>{
  for (const change of [
    g=>g.state.diplomacy.treaties=[],
    g=>Object.assign(g.state.diplomacy.treaties[0],{target:null,campaignUntil:0}),
    g=>g.state.diplomacy.treaties[0].campaignUntil=monthIndex(g.state),
    g=>{g.city(city).owner='刘璋';g.city(city).generals.forEach(p=>p.owner='刘璋');},
    g=>g.city(east).owner='刘璋',
    g=>g.orders[1].invited='刘璋',
    g=>g.state.diplomacy.treaties.push({a:ally,b:enemy,kind:'truce',until:monthIndex(g.state)+1}),
    g=>g.city(east).generals.forEach(p=>p.troops=0)
  ]) {
    const g=fixture();
    change(g);
    mobilize(g);
    assert.equal(g.battle.mode,'attack');
    assert.ok(!g.battle.contingents);
    assert.equal(g.battle.supplies.player,300);
    assert.equal(g.orders[1].resolved,false);
  }
});

test('本方合围与邀请盟军不能混用，在第一路扣费前拒绝',()=>{
  const g=fixture();
  delete g.state.pendingMonth;
  g.state.orders=[];
  g.city(east).owner=lead;
  g.city(east).generals.forEach(p=>p.owner=lead);
  const before=structuredClone(g.state);
  const orders=[west,east].map(id=>({cityId:id,ids:[g.generals(id)[0].id],food:50,money:10}));
  orders[1].invited=ally;
  assert.throws(()=>g.queueJointExpedition(city,...orders),/邀请盟军/);
  assert.deepEqual(g.state,before);
});

test('指定联合讨伐的盟军享有第二路席位，另一同盟先到也不能冒领邀约',()=>{
  const g=fixture();
  const third=g.city(names.indexOf('武陵')),rear=g.city(names.indexOf('成都'));
  third.owner=rear.owner;
  g.stationExpedition(rear,third,[rear.generals[0]]);
  g.orderExpedition(third,g.city(city),third.generals,120);
  g.orders.splice(1,0,g.orders.pop());
  g.orders[0].invited=ally;
  const now=monthIndex(g.state);
  g.state.diplomacy.treaties.push({a:lead,b:third.owner,kind:'alliance',until:now+8,target:enemy,campaignUntil:now+4});
  mobilize(g);
  assert.deepEqual(g.battle.contingents.map(c=>c.ruler),[lead,ally]);
  assert.deepEqual(g.orders.map(o=>o.resolved),[true,false,true]);
  assert.equal(restore(g).battle.supplies.player,700);
});

test('拒绝合围存档篡改各路金粮、出发地、将领、已付军令、主将或协议',()=>{
  for (const player of [lead,enemy,'刘璋']) {
    const g=fixture(player);
    g.deferRivalBattles=true;
    mobilize(g);
    const original=structuredClone(g.state);
    for (const mutate of [
      (s,b)=>b.contingents[1].food++,
      (s,b)=>b.contingents[1].cityId=west,
      (s,b)=>b.contingents[1].ruler='刘璋',
      (s,b)=>b.units.find(u=>u.originCityId===east).originCityId=west,
      (s,b)=>b.attackCommanderIds[1]=b.attackCommanderIds[0],
      (s,b)=>delete b.contingents,
      s=>s.orders[1].prepaid=false,
      s=>s.diplomacy.treaties=[]
    ]) {
      g.state=structuredClone(original);
      mutate(g.state,g.battle||g.state.rivalBattle);
      assert.throws(()=>restore(g));
    }
  }
});
