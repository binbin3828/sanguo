import test from 'node:test';
import assert from 'node:assert/strict';
import { realCatalog } from './real-catalog.mjs';
import { GameModel } from '../src/game/GameModel.js';
import { monthAudienceEntries, monthDisasters } from '../src/game/MonthAudience.js';
import { campaignHint, tellOrders } from '../src/jade/orderStories.js';
import { advanceDiplomacy, answerEnvoy, embassyOptions, proposeAI, sendEnvoy } from '../src/game/Diplomacy.js';
import { diplomacyAction, diplomacySheet } from '../src/jade/diplomacy.js';
import { campaignAgenda } from '../src/jade/campaignAgenda.js';

const catalog = await realCatalog();
const start = (player = '刘备') => new GameModel(catalog, 2, player, 53);
const city = (g, name) => g.cities.find(c => c.name === name);
const scenes = (g, world) => monthAudienceEntries(world, g, type => type).flat();
const disasters = (g, world) => scenes(g, world).filter(s => s.category === '城池灾情');
const replay = (g, report) => scenes(g, {reports:[report], month:report.month, year:report.year});

for (const [player, home] of [['刘备','江夏'], ['曹操','襄阳'], ['孙权','建业']]) {
  test(`${player}月报仅播报本方饥荒，敌城照常结算，读档重播不改变状态`, () => {
    const g = start(player);
    g.runAI = () => {};
    const towns = ['江夏','襄阳','建业'].map(name => city(g, name));
    for (const c of towns) c.food = 0;
    const world = g.endMonth();
    assert.ok(towns.every(c => c.famine));
    assert.equal(world.events.filter(e => e.type === 'famine').length, 3);
    const visible = monthDisasters(world);
    assert.ok(visible.every(e => e.ruler === player));
    const famines = visible.filter(e => e.type === 'famine');
    assert.deepEqual(famines.map(e => e.cityId), [city(g, home).id]);
    const loaded = GameModel.restore(structuredClone(g.state), catalog);
    const before = structuredClone(loaded.state);
    const expected = disasters(g, world);
    assert.deepEqual(expected.map(s => s.place), visible.map(e => g.city(e.cityId).name));
    const hunger = expected.filter(s => s.kind === '饥荒');
    assert.deepEqual(hunger.map(s => s.place), [home]);
    assert.equal(hunger[0].speaker, famines[0].governor);
    assert.match(hunger[0].result, /粮草耗尽/);
    assert.deepEqual(disasters(loaded, loaded.worldHistory[0]), expected);
    assert.deepEqual(disasters(loaded, loaded.worldHistory[0]), expected);
    assert.deepEqual(loaded.state, before);
  });
}

test('按结算时城主过滤，得失城、继位和之后的侦察均不改变旧月报', () => {
  const g = start();
  const lost = city(g, '江夏'), gained = city(g, '襄阳');
  const world = {ruler:'刘备', events:[
    {type:'famine', ruler:'曹操', cityId:lost.id, governor:'敌将'},
    {type:'calamity', ruler:'刘备', cityId:gained.id, governor:'关羽', calamity:'flood'},
    {type:'famine', ruler:'刘备', cityId:gained.id, governor:'关羽'},
    {type:'calamity', ruler:'曹操', cityId:lost.id, governor:'敌将', calamity:'drought'}
  ]};
  g.recordCityIntel(gained);
  g.state.player = '刘禅';
  assert.deepEqual(monthDisasters(world).map(e => e.governor), ['关羽','关羽']);
  assert.deepEqual(disasters(g, world).map(s => [s.place,s.kind]), [['襄阳','水灾'],['襄阳','饥荒']]);
});

test('早期月报缺失君主时用玩家身份，饥荒归属不明时不按当前城主推断', () => {
  const g = start(), home = city(g, '江夏');
  const world = {events:[
    {type:'famine', ruler:g.player, cityId:home.id},
    {type:'famine', ruler:'曹操', cityId:home.id},
    {type:'famine', cityId:home.id},
    {type:'calamity', cityId:home.id, calamity:'drought'}
  ]};
  assert.deepEqual(monthDisasters(world, g.player), [world.events[0],world.events[3]]);
  assert.deepEqual(disasters(g, world).map(s => s.kind), ['饥荒','旱灾']);
  assert.deepEqual(monthDisasters({events:[{type:'famine'}]}), []);
});

function demand(g, targetOwner) {
  const source = g.ownedCities().find(c => g.availableGenerals(c.id,'induce').length);
  const envoy = g.availableGenerals(source.id,'induce')[0];
  return g.action(source.id, 'induce', envoy.id, {targetOwner});
}

function orderBeforeSetback(g) {
  const home=city(g,'江夏');
  const {money,food,troops}=home;
  Object.assign(home,{money:1000000,food:1000000,troops:1000000});
  const order=demand(g,'曹操');
  Object.assign(home,{money,food,troops});
  return order;
}

test('劝降遭拒时只在答复后展示月末实力比，回放不泄露君主位置且不按现状重算',()=>{
  const g=start('曹操');
  g.rollDiplomacy=()=>false;
  demand(g,'刘备');
  const [report]=g.resolveOrders();
  const summary=report.resultDetail.summary;
  assert.match(summary,/综合实力对比/);
  const [opening,answer]=replay(g,report);
  assert.equal(opening.result,'');
  assert.equal(answer.result,summary);
  assert.doesNotMatch(JSON.stringify([opening,answer]),/江夏/);
  city(g,'江夏').troops+=20000;
  assert.equal(replay(g,report)[1].result,summary);
});

test('未侦察劝降：未达标不扣令，月末失去资格不暴露君主位置',()=>{
  const g=start();
  const before=structuredClone(g.state);
  assert.throws(()=>demand(g,'曹操'),/60 ∶ 40/);
  assert.deepEqual(g.state,before);
  const order=orderBeforeSetback(g);
  const [report]=g.resolveOrders();
  assert.equal(report.resultDetail.status,'cancelled');
  assert.match(report.result,/实力对比/);
  assert.doesNotMatch(JSON.stringify(replay(g,report)),/襄阳/);
  assert.doesNotMatch(JSON.stringify(tellOrders([order],g,t=>t)),/襄阳/);
  assert.deepEqual(g.state.diplomacy.history,before.diplomacy.history);
});

test('旧档已付费劝降：领命、城数不足、拒绝、取消与旧档回放都不暴露君主位置', () => {
  const original=start();
  delete orderBeforeSetback(original).envoyRules;
  const g=GameModel.restore(structuredClone(original.state),catalog), order=g.orders[0];
  assert.equal(g.city(order.targetCityId).name, '襄阳');
  assert.equal(g.cityIntel(g.city(order.targetCityId)), null);
  assert.doesNotMatch(JSON.stringify(tellOrders([order],g,t=>t)), /襄阳/);
  const [report] = g.resolveOrders();
  assert.equal(report.destinationId, order.targetCityId);
  const before = structuredClone(g.state);
  const [failure] = replay(g, report);
  assert.match(failure.result, /两倍/);
  assert.deepEqual(failure.metrics.map(m => m.value), [1,15]);
  for (const r of [report, order, {...report,resultDetail:undefined},
    {...report,result:'劝降曹操失败。',resultDetail:{status:'failure'}},
    {...report,result:'双方已订约，本次游说中止。',resultDetail:{status:'cancelled'}}]) {
    const shots = replay(g, r);
    assert.ok(shots.length && shots.every(s => s.place === '江夏'));
    assert.doesNotMatch(JSON.stringify(shots), /襄阳/);
  }
  assert.deepEqual(g.state, before);
});

test('劝降回报仅采用与政令同年月、同势力且确实见到君主的侦报', () => {
  const g = start(), target = city(g,'襄阳');
  const intel = g.recordCityIntel(target);
  orderBeforeSetback(g);
  const [report] = g.resolveOrders();
  g.state.month++;
  const place = () => replay(g, report)[0].place;
  assert.equal(place(), '襄阳');
  assert.equal(replay(g, {...report,result:'劝降曹操失败。'})[0].place, '襄阳');
  for (const fields of [{month:intel.month+1}, {year:intel.year-1}, {owner:'孙权'},
    {defenders:intel.defenders.filter(p => p.name !== '曹操')}]) {
    g.state.cityIntel[target.id] = {...intel,...fields};
    assert.equal(place(), '江夏');
  }
  g.state.cityIntel[target.id] = intel;
  target.owner = '孙权';
  assert.equal(place(), '江夏');
});

test('劝降成功已得城，保留目标地；其他外交仍显示原目标', () => {
  const g = start('曹操');
  g.rollDiplomacy = () => true;
  const order = demand(g, '刘备');
  const [report] = g.resolveOrders();
  assert.equal(report.resultDetail.status, 'success');
  assert.equal(g.city(order.targetCityId).owner, g.player);
  assert.ok(replay(g, report).every(s => s.place === '江夏'));
  assert.equal(replay(g, {...report,resultDetail:undefined})[0].place, '江夏');
  assert.equal(replay(g, {...report,type:'alienate',resultDetail:{status:'cancelled'}})[0].place, '江夏');
});

test('君主辞世和继位公布人名，旧月报不暴露新旧君主的驻地，战事地点保留', () => {
  const g=start(), xiliang=city(g,'西凉');
  const world={year:208,month:12,ruler:g.player,events:[
    {type:'military',ruler:'马腾',cityId:xiliang.id,text:'马腾于208年冬辞世。诸将共议继任。'},
    {type:'diplomacy',ruler:'马玩',cityId:xiliang.id,text:'马玩接任马腾，继掌其余城池。'},
    {type:'military',ruler:'马玩',cityId:xiliang.id,text:'马玩守住西凉，敌军退走。'}
  ]};
  const before=structuredClone(world);
  for(const id of [xiliang.id,city(g,'安定').id,city(g,'天水').id]){
    world.events[1].cityId=id;
    const [death,heir,battle]=scenes(g,world);
    assert.equal(death.place,'');
    assert.equal(heir.place,'');
    assert.match(heir.title,/马玩接任马腾/);
    assert.equal(battle.place,'西凉');
    assert.equal(world.events[1].cityId,id);
  }
  world.events[1].cityId=xiliang.id;
  assert.deepEqual(world,before);
});

test('旧档寻访提示指向天下，回放不改原文',()=>{
  const g=start(), hint='军情 · 访贤问宝中可委派追查';
  const report={type:'search',result:'访得线索',resultDetail:{status:'lead',nextStep:hint}};
  assert.equal(replay(g,report)[0].result,'天下 · 访贤问宝中可委派追查');
  assert.equal(report.resultDetail.nextStep,hint);
  assert.equal(campaignHint('柴桑 · 云谷问道。可在军情「访贤问宝」追查。'),'柴桑 · 云谷问道。可在天下「访贤问宝」追查。');
});

const publicView={publicOnly:true};
const seat=g=>g.ownedCities()[0];
const sheet=(g,draft)=>diplomacySheet(g,seat(g),draft,{
  commandSheet:(_,title,body,{primary})=>title+body+primary,
  btn:(label,action,css,disabled)=>JSON.stringify({label,action,css,disabled})
});
const click=(g,draft,action)=>diplomacyAction(g,seat(g),draft,{dataset:{action}});
function ally(g,name){
  const treaty=embassyOptions(g,seat(g),name).find(o=>o.kind==='alliance');
  assert.ok(treaty.accepted && !treaty.reason);
  sendEnvoy(g,seat(g),name,treaty.key);
  g.state.month++;
  g.state.orders=[];
  advanceDiplomacy(g,[]);
}

test('遣使修好：未侦察的接收城库存不影响交涉和核定页面，满库时确认无扣费',()=>{
  const g=start(), target=city(g,'北平'),ruler=target.owner;
  const draft={profile:true,ruler};
  const option=()=>embassyOptions(g,seat(g),ruler,publicView).find(o=>o.kind==='gift');
  target.money=29900;
  const key=option().key;
  const visible=()=>[sheet(g,draft),sheet(g,{...draft,key})];
  const initial=visible();
  target.money++;
  assert.deepEqual(visible(),initial);
  assert.equal(option().reason,'');
  draft.key=key;
  const before=structuredClone(g.state);
  assert.deepEqual(click(g,draft,'embassy-dispatch'),{});
  assert.match(sheet(g,draft),/暂时无法交割/);
  assert.doesNotMatch(sheet(g,draft),/库存已满|暂无可调拨/);
  assert.deepEqual(g.state,before);
  click(g,draft,'embassy-back');
  assert.equal(draft.issue,undefined);
  target.money--;
  draft.key=key;
  assert.match(click(g,draft,'embassy-dispatch').message,/送礼 100 金/);
  assert.equal(target.money,30000);
  assert.equal(seat(g).money,before.cities[seat(g).id].money-120);
});

test('请援：盟军库存、饥荒与守备不影响预览；确认时按真实守备要求重新核验',()=>{
  const g=start(), ruler='韩玄', target=city(g,'长沙');
  ally(g,ruler);
  const preview=()=>embassyOptions(g,seat(g),ruler,publicView);
  const key=preview().find(o=>o.kind==='request' && o.p.resource==='money').key;
  const draft={profile:true,ruler,key};
  const visible=()=>[preview(),sheet(g,{profile:true,ruler}),sheet(g,draft)];
  const initial=visible();
  for(const value of [0,99,100,199,200,30000]){
    Object.assign(target,{money:value,food:value,troops:value,famine:value===0});
    assert.deepEqual(visible(),initial);
  }
  target.money=100;
  const before=structuredClone(g.state);
  click(g,draft,'embassy-dispatch');
  assert.match(draft.issue,/未扣除/);
  assert.deepEqual(g.state,before);
  target.money=200;
  click(g,draft,'embassy-back');
  draft.key=key;
  assert.match(click(g,draft,'embassy-dispatch').message,/拨付 100 金/);
  assert.equal(target.money,100);
  assert.equal(seat(g).money,before.cities[seat(g).id].money+80);
});

test('多城盟军缺货改道：对方可调拨城与路线只在实际交割时确定',()=>{
  const g=start(), ruler='孙权';
  ally(g,ruler);
  const request=(opts)=>embassyOptions(g,seat(g),ruler,opts).find(o=>o.kind==='request' && o.p.resource==='food');
  const offer=request(publicView), draft={profile:true,ruler,key:offer.key};
  const view=sheet(g,draft);
  const nearest=g.city(offer.p.otherId);
  for(const c of g.cities.filter(c=>c.owner===ruler))c.food=c===nearest?0:5000;
  const actual=request();
  assert.ok(!actual.reason);
  assert.notEqual(actual.p.otherId,nearest.id);
  assert.deepEqual(request(publicView),offer);
  assert.equal(sheet(g,draft),view);
  const other=g.city(actual.p.otherId);
  const result=click(g,draft,'embassy-dispatch');
  assert.ok(result.message.includes(other.name));
  assert.equal(nearest.food,0);
  assert.equal(other.food,4900);
  assert.equal(g.orders.filter(o=>!o.ai).length,1);
});

test('来书交割：对方库存变化不改变待办和国书，核验失败可返回，己方满库仍先提示',()=>{
  const g=start(), ruler='孙权';
  ally(g,ruler);
  assert.ok(proposeAI(g,{from:ruler,to:g.player,kind:'give',resource:'food'},[]));
  const letter=g.state.diplomacy.inbox[0];
  const draft={tab:'inbox',letterId:letter.id};
  const visible=()=>[sheet(g,draft),campaignAgenda(g).find(r=>r.kind==='letter').letter];
  const before=visible(),source=g.city(letter.cityId),stock=source.food;
  source.food=0;
  assert.deepEqual(visible(),before);
  draft.reply={id:String(letter.id),accept:true};
  const unchanged=structuredClone(g.state);
  click(g,draft,'embassy-answer');
  assert.match(draft.issue,/暂时无法交割/);
  assert.deepEqual(g.state,unchanged);
  click(g,draft,'embassy-back');
  assert.deepEqual(visible(),before);
  source.food=stock;
  const dest=g.city(letter.otherId),ownStock=dest.food;
  dest.food=65535;
  assert.match(sheet(g,draft),/库存已满/);
  dest.food=ownStock;
  draft.reply={id:String(letter.id),accept:true};
  assert.match(click(g,draft,'embassy-answer').message,/拨付 100 粮/);
  assert.equal(source.food,stock-100);
  assert.equal(dest.food,ownStock+100);
  assert.equal(g.state.diplomacy.inbox.length,0);
});
