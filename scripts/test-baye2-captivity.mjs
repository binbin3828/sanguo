import test from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {perspective} from '../src/game/RivalCouncil.js';
import {audience,displaced,envoys,offers,rescueDraft,recoverOfficer} from '../src/game/Captivity.js';
function fixture() {
  const people=['甲','乙','丙','丁'].map((name,i)=>({id:name,name,status:'active',owner:'刘备',cityId:0,
    equipment:[],level:1,experience:0,leadership:80,intelligence:92-i*10,stamina:100,charisma:82,
    force:80,loyalty:90,path:'strategy',troops:100}));
  const city={id:0,name:'江夏',owner:'刘备',governor:'甲',money:1000,food:5000,troops:40,loyalty:80,disaster:80,
    farming:200,farmingLimit:200,commerce:200,commerceLimit:200,population:20000,populationLimit:100000,items:[],generals:people};
  const game=GameModel.restore({ruleset:'baye2',version:8,year:208,month:1,scenarioId:2,player:'刘备',goods:[],
    cities:[city,{...city,id:1,name:'洛阳',owner:'曹操',generals:[]}],itemSystemInitialized:true,messages:[]});
  game.runAI=()=>{};
  return game;
}

function war() {
  const game=fixture(), [home,jail]=game.cities;
  const target=home.generals.at(-1);
  const rival={...target,id:'戊',name:'戊',cityId:1,owner:jail.owner,loyalty:66,tier:4,equipment:[]};
  jail.generals.push(rival);
  target.tier=0;
  game.captureGeneral(target);
  game.stationExpedition(home,jail,[target]);
  game.captureGeneral(rival);
  game.stationExpedition(jail,home,[rival]);
  const draft=(i=0)=>({...rescueDraft(game,home,target,offers(game,home,target)[i]),envoyId:envoys(game,home)[0]?.id});
  return {game,home,jail,target,rival,draft};
}

test('电脑势力同样可立即劝降，失败后本月无法重复、下月恢复',()=>{
  const {game,home,jail,target}=war();
  const actor={...home.generals[0],name:'使者',id:'使者',owner:jail.owner,cityId:jail.id};
  jail.generals.push(actor);
  const view=perspective(game,jail.owner);
  assert.ok(view.surrenderChance(actor,target)>0);
  view.roll=()=>99;
  view.action(jail.id,'surrender',actor.id,{targetId:target.id});
  assert.equal(view.surrenderChance(actor,target),0);
  game.state.month++;
  assert.ok(perspective(game,jail.owner).surrenderChance(actor,target)>0);
});

test('新俘虏当月可劝，旧主是否失势只影响成功率',()=>{
  const {game,jail,rival}=war();
  const action=()=>game.action(0,'surrender','甲',{targetId:rival.id});
  const chance=game.surrenderChance(game.generals(0)[0],rival);
  assert.ok(chance>0);
  const owner=jail.owner;
  jail.owner=null;
  assert.ok(game.surrenderChance(game.generals(0)[0],rival)>chance);
  jail.owner=owner;
  game.roll=()=>0;
  assert.match(action().result,/接受招降/);
  assert.equal(rival.capturedAt,undefined);
  assert.equal(rival.owner,game.player);
});

test('一次至多两使，失败只加一次意愿，下月再劝，有上限，成功即停',()=>{
  const {game,rival}=war();
  game.state.month=3;
  const order=ids=>game.issueOrders(0,'surrender',ids,{targetId:rival.id});
  assert.throws(()=>order(['甲','乙','丙']),/最多/);
  game.roll=()=>99;
  for(const n of [8,16,24,24]) {
    assert.equal(order(['甲','乙']).length,2);
    assert.equal(rival.parley.will,n);
    assert.throws(()=>order(['丙']),/本月劝降未成/);
    assert.equal(game.generals(0)[2].stamina,100);
    game.state.month++;game.state.orders=[];
    assert.equal(audience(game,rival).reason,'');
  }
  const odds=game.surrenderChance(game.generals(0)[0],rival);
  game.roll=max=>max===100?odds-1:0;
  assert.equal(order(['甲','丙']).length,1);
  assert.equal(game.generals(0)[2].stamina,100);
  assert.equal(rival.parley,undefined);
  assert.equal(rival.status,'active');
});

test('跨年重试兼容旧存档的两月期限，意愿不丢失',()=>{
  const {game,rival}=war();
  game.state.month=12;
  game.roll=()=>99;
  game.action(0,'surrender','甲',{targetId:rival.id});
  const {retry,failedAt}=rival.parley;
  assert.equal(retry,failedAt+1);
  assert.match(audience(game,rival).reason,/1 月 可再劝/);
  rival.parley={owner:game.player,will:8,retry:failedAt+2};
  assert.match(audience(game,rival).reason,/本月劝降未成/);
  game.state.year++;game.state.month=1;game.state.orders=[];
  assert.equal(audience(game,rival).reason,'');
  assert.equal(audience(game,rival).will,8);
  game.roll=()=>0;
  assert.match(game.action(0,'surrender','甲',{targetId:rival.id}).result,/接受招降/);
});

test('预览和实际判定使用同一百分制阈值，城情、性格、旧识生效',()=>{
  const {game,rival,home}=war();
  game.state.month=3;
  const actor=game.generals(0)[0], odds=()=>game.surrenderChance(actor,rival);
  const nominal=odds();
  rival.patron=actor.name;
  assert.equal(odds(),nominal+12);
  home.famine=true;
  rival.character=4;
  assert.ok(odds()<nominal);
  const threshold=odds();
  game.roll=()=>threshold;
  assert.ok(!game.attemptSurrender(actor,rival));
  game.roll=()=>threshold-1;
  assert.ok(game.attemptSurrender(actor,rival));
});

for(const index of [0,1]) test(index?'换俘结清差价，装备随人':'赎将按原价交割，钱粮守恒',()=>{
  const {game,home,jail,target,rival,draft}=war();
  target.equipment=[{name:'青龙刀'}];
  const deal=draft(index);
  const messenger=envoys(game,home)[0];
  const report=recoverOfficer(game,deal);
  assert.equal(report.resultDetail.reply.name,target.name);
  assert.equal(deal.gold,index?260:370);
  assert.equal(home.money,1000-deal.gold);
  assert.equal(jail.money,1000+deal.gold);
  assert.equal(target.equipment[0].name,'青龙刀');
  assert.equal(messenger.stamina,90);
  assert.equal(game.orders.length,1);
  assert.equal(target.cityId,home.id);
  assert.equal(target.loyalty,95);
  assert.equal(target.owner,game.player);
  assert.equal(target.troops,0);
  assert.equal(displaced(game).length,0);
  assert.equal(rival.status,index?'active':'captive');
  assert.equal(rival.cityId,index?jail.id:home.id);
  assert.throws(()=>recoverOfficer(game,deal));
  assert.equal(game.orders.length,1);
});

test('任一方条件变化、伪造报价或战中不能成交，不发生部分扣款或人员丢失',()=>{
  for(const change of [
    x=>x.home.money=0,x=>x.jail.money=30000,x=>x.jail.owner='孙权',
    x=>x.rival.formerOwner=null,x=>x.target.status='free',x=>x.deal.gold=0,
    x=>x.game.state.battle={}, x=>x.home.acted=true,x=>x.deal.envoyId='无'
  ]) {
    const w=war();w.deal=w.draft(1);
    change(w);
    const before=JSON.stringify(w.game.state);
    assert.throws(()=>recoverOfficer(w.game,w.deal));
    assert.equal(JSON.stringify(w.game.state),before);
  }
});

test('继位后可接回旧主，城池易主清除旧意愿，解救给予忠诚',()=>{
  const {game,home,jail,target,rival}=war();
  game.state.month=3;
  game.roll=()=>99;
  game.action(0,'surrender','甲',{targetId:rival.id});
  game.installSuccessor(game.player,home.generals[1]);
  assert.equal(displaced(game)[0],target);
  assert.equal(audience(game,rival).will,8);
  home.owner='孙权';game.changeCustody(home);
  assert.equal(audience(game,rival).will,0);
  jail.owner=game.player;game.changeCustody(jail);
  assert.equal(target.loyalty,95);
  assert.equal(target.status,'active');
  assert.equal(target.capturedAt,undefined);
});
