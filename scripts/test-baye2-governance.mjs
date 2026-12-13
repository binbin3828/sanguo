import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../src/game/GameModel.js';
import { assignPolicy, levyQuota, troopVacancy, resetAdministration } from '../src/game/Governance.js';
import { convoyRoute, deliverConvoy, incomingSupplies } from '../src/game/Convoy.js';
import { reinforcementPlan } from '../src/game/Reinforcement.js';

function fixture(count=3) {
  const ruler='刘备';
  const home={id:0,name:'成都',owner:ruler,governor:'甲',generals:[],troops:400,money:2000,food:3000,
    farming:100,farmingLimit:2000,commerce:100,commerceLimit:2000,disaster:100,
    population:100000,populationLimit:200000,loyalty:80,items:[]};
  for (let i=0;i<count;i++) {
    const name='甲乙丙丁戊己庚辛壬癸'[i];
    home.generals.push({id:name,name,cityId:0,status:'active',owner:ruler,level:1,leadership:80,
      intelligence:95-10*i,force:70,charisma:50+15*i,politics:70,stamina:100,equipment:[],troops:100,loyalty:90,experience:0});
  }
  const game=GameModel.restore({ruleset:'baye2',version:8,scenarioId:2,year:208,month:1,player:ruler,goods:[],
    cities:[home,{...home,id:1,name:'汉中',generals:[]},{...home,id:2,name:'洛阳',owner:'曹操',generals:[]}],
    itemSystemInitialized:true,messages:[]});
  game.runAI=()=>{};
  game.searchCity=()=>({text:'寻访未有所获。',detail:{status:'empty',label:'无所得'}});
  return game;
}

test('均衡发展在单人城也跨月轮换，关开不重置，预览不改状态',()=>{
  let game=fixture(1);
  game.setDomesticDelegation(0,true);
  for(const expected of ['search','farm','search','trade','search']) {
    const snapshot=JSON.stringify(game.state);
    const [p]=game.domesticDelegationPlans();
    assert.equal(p.orders[0].type,expected);
    assert.equal(JSON.stringify(game.state),snapshot);
    game.endMonth();
    game=GameModel.restore(game.state);
    game.runAI=()=>{};
    game.searchCity=()=>({text:'寻访未有所获。',detail:{status:'empty',label:'无所得'}});
    game.setDomesticDelegation(0,false);
    game.setDomesticDelegation(0,true);
  }
});

test('追查锁定本城真实目标，手动已派则不重复，魅力与智力影响访贤人选',()=>{
  const game=fixture();
  const city=game.city(0);
  city.items.push({name:'赤兔',id:'horse',found:false,treasureLeads:{刘备:'heard'}});
  assignPolicy(game,0,{enabled:true,policy:'talent'});
  const [investigate,search]=game.domesticDelegationPlans()[0].orders;
  assert.equal(investigate.type,'investigate');
  assert.equal(investigate.personId,'甲');
  assert.equal(investigate.targetId,'horse');
  assert.equal(search.personId,'丙');
  game.action(0,'investigate','乙',{targetId:'horse'});
  assignPolicy(game,0,{treasures:true});
  const remaining=game.domesticDelegationPlans()[0].orders;
  assert.equal(remaining[0].personId,'甲');
  assert.ok(remaining.every(o=>o.type==='search'&&o.personId!=='乙'));
});

test('募兵与补兵独立授权，预览与结算一致，暂停仅一月，设置随档',()=>{
  const game=fixture();
  assignPolicy(game,0,{recruit:true,replenish:'focus',paused:true});
  const city=game.city(0);
  assert.equal(game.domesticDelegationPlans().length,0);
  assert.deepEqual(reinforcementPlan(game,city),[]);
  game.endMonth();
  assert.equal(city.troops,400);
  const copy=GameModel.restore(game.state);
  copy.runAI=()=>{};
  const plan=copy.domesticDelegationPlans()[0];
  assert.deepEqual(plan.orders.map(o=>o.type),['recruit']);
  const stock=copy.city(0).money;
  const total=copy.totalTroops(copy.city(0));
  copy.endMonth();
  assert.equal(copy.city(0).troops,plan.orders[0].amount);
  assert.equal(copy.totalTroops(copy.city(0)),total+plan.orders[0].amount);
  assert.equal(copy.city(0).money,stock-plan.cost+50);
  assert.equal(copy.city(0).drafted,undefined);
});

test('每城募兵共用人口额度，批量超额原子拒绝，手动先扣，按整十补缺',()=>{
  const game=fixture();
  const city=game.city(0);
  city.population=5000;
  assert.equal(levyQuota(city).remaining,100);
  assert.throws(()=>game.issueOrders(0,'recruit',['甲','乙'],{recruitAmount:60}),/可募兵额/);
  assert.equal(city.troops,400);
  game.action(0,'recruit','甲',{recruitAmount:60});
  assert.equal(levyQuota(GameModel.restore(game.state).city(0)).remaining,40);
  assignPolicy(game,0,{recruit:true});
  assert.equal(game.domesticDelegationPlans()[0].orders[0].amount,40);
  city.troops+=troopVacancy(game,city)-57;
  city.recovery={[208*12+1]:35};
  assert.equal(game.domesticDelegationPlans()[0].orders[0].amount,20);
  city.food=1;
  assert.equal(game.domesticDelegationPlans()[0].orders.length,0);
  assert.match(game.domesticDelegationPlans()[0].levyReason,/粮草/);
});

test('分城方针适用范围与新占城隔离，军务不会随城继承',()=>{
  const game=fixture();
  game.expeditionTargets=c=>c.id===0?[game.city(2)]:[];
  assignPolicy(game,'front',{enabled:true,policy:'frontier'});
  assignPolicy(game,'rear',{enabled:true,policy:'commerce'});
  assert.equal(game.city(0).domesticDelegation.policy,'frontier');
  assert.equal(game.city(1).domesticDelegation.policy,'commerce');
  assert.equal(game.city(2).domesticDelegation,undefined);
  assert.throws(()=>assignPolicy(game,2,{enabled:true}));
  assert.throws(()=>assignPolicy(game,0,{policy:'broken'}));
  assignPolicy(game,'new',{policy:'farming'});
  const city=game.city(2);
  city.owner=game.player;
  city.replenish='focus';
  city.domesticDelegation={enabled:true,recruit:true};
  resetAdministration(game,city);
  assert.equal(city.domesticDelegation.policy,'farming');
  assert.equal(city.domesticDelegation.recruit,undefined);
  assert.equal(city.replenish,undefined);
  city.drafted=-1;
  assert.throws(()=>GameModel.restore(game.state),/征兵记录/);
});

function convoyFixture(border=false) {
  const game=fixture();
  game.adjacent=c=>c.id===0 ? [game.city(1)] : c.id===1 ? [game.city(0),...(border?[game.city(2)]:[])] : [];
  game.action(0,'transport','甲',{targetId:1,food:200,money:50,troops:100});
  return game;
}

test('腹地押送不会遇劫，出城即扣，预估不入账，结算一次',()=>{
  const game=convoyFixture();
  assert.equal(game.city(0).food,2800);
  assert.deepEqual(incomingSupplies(game,game.city(1)),{food:200,troops:100,reserve:100,uncertain:0});
  assert.equal(game.city(1).food,3000);
  const restored=GameModel.restore(game.state);
  game.random=()=>{throw Error('腹地不判定遇劫')};
  assert.equal(game.resolveOrders([])[0].resultDetail.status,'success');
  assert.equal(game.city(1).food,3200);
  assert.equal(game.city(1).troops,500);
  assert.equal(game.city(1).money,2050);
  assert.equal(game.resolveOrders([]).length,0);
  assert.equal(incomingSupplies(game,game.city(1)).food,0);
  assert.throws(()=>deliverConvoy(game,game.orders[0]),/已经结算/);
  assert.deepEqual(restored.orders[0].convoy,game.orders[0].convoy);
});

test('前线押送按统率减损，实际损失与预览上限一致，风险物资不预支',()=>{
  const game=convoyFixture(true);
  const route=game.orders[0].convoy;
  assert.equal(route.loss,24);
  assert.ok(route.risk<convoyRoute(game,0,1).risk);
  assert.equal(incomingSupplies(game,game.city(1)).uncertain,200);
  game.random=()=>0;
  const result=deliverConvoy(game,game.orders[0]);
  assert.equal(result.status,'warning');
  assert.deepEqual(result.lost,{food:48,money:12,troops:24});
  assert.equal(game.city(1).food,3152);
});

test('新风险不擅自接受，目的地易主或道路被切断时原路退运',()=>{
  for(const fault of ['front','lost','blocked']){
    const game=convoyFixture();
    if(fault==='lost')game.city(1).owner='曹操';
    if(fault==='blocked')game.adjacent=()=>[];
    if(fault==='front')game.adjacent=c=>c.id===0?[game.city(1),game.city(2)]:[game.city(0)];
    game.resolveOrders([]);
    assert.equal(game.city(0).food,3000);
    assert.equal(game.city(0).money,2000);
    assert.equal(game.city(0).troops,400);
    assert.equal(game.city(1).food,3000);
  }
});
