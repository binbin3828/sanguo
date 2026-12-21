import test from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {assignPolicy} from '../src/game/Governance.js';
import {leads,localLegend,validateDiscovery,setTracking,investigateArea,searchReason,namedTreasureRumours,registerTreasureRumour,treasureAlternatives} from '../src/game/Discovery.js';
import {askInformant,informantReply} from '../src/jade/DiscoveryPanel.js';
import {rankOfficerOrder} from '../src/game/OfficerRosterOrder.js';
import {nextOfficer,orderMetric} from '../src/jade/orderRoster.js';
import {beginLedger} from '../src/game/TreasureLedger.js';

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
const guest=(city,patron='')=>city.generals.push({...city.generals[0],id:'guest',name:'访客',status:'free',owner:null,patron});
function clue(city) {
  city.items.push({name:'走舸',found:false,id:'boat'});
  city.inquiries=[{kind:'treasure',id:'boat',owner:city.owner,name:'走舸',progress:0}];
}

test('访贤依据交涉，寻宝依据可见机缘，浏览与推荐不改变存档或随机流',()=>{
  const game=fixture(),city=game.city(0);
  guest(city);
  const [first,second]=city.generals;
  second.intelligence=88;second.level=15;second.studies={mastery:{id:'eloquence',month:1}};
  assert.ok(game.intelligence(first)>game.intelligence(second));
  assert.ok(game.persuasion(first)<game.persuasion(second));
  const item={name:'白鸽',found:false,id:'bird',patron:'丁'};
  city.items.push(item);
  const saved=structuredClone(game.state);
  const draft={cityId:0,type:'search',selectedIds:[],direction:'talent'};
  const {ranked,hint}=rankOfficerOrder(game,draft);
  assert.equal(ranked[0].general,second);
  assert.match(orderMetric(game,draft,ranked[0],hint),/交涉 96/);
  draft.direction='treasure';
  const search=rankOfficerOrder(game,draft);
  assert.equal(search.ranked[0].general.name,'丁');
  assert.match(orderMetric(game,draft,search.ranked[0],search.hint),/得宝/);
  assert.ok(search.ranked.every(r=>!r.reason.includes(item.name)));
  assert.deepEqual(game.state,saved);
});

test('追查主办只算实际余量，无效协办不推荐，有效协办保留重点将与主力',()=>{
  const game=fixture(),city=game.city(0);
  clue(city);
  const lead=city.inquiries[0];
  const draft={cityId:0,type:'investigate',targetId:lead.id,selectedIds:[]};
  const rows=()=>rankOfficerOrder(game,draft).ranked;
  const next=()=>nextOfficer(game,draft,rows(),2,null,()=>'');
  lead.progress=90;
  assert.ok(rows().every(r=>r.reason==='主办 +10'));
  draft.selectedIds=['甲'];
  assert.equal(next().reason,'协办不再增加进度');
  assert.equal(rows().find(r=>r.general.id==='丁').reason,'协办无增益');
  lead.progress=60;
  assert.equal(rows().find(r=>r.general.id==='乙').reason,'协办 +5');
  assert.equal(next().person.id,'丁');
  city.generals[3].focus=true;
  assert.equal(next().person.id,'丙');
  assert.deepEqual(draft.selectedIds,['甲']);
  assert.equal(game.orders.length,0);
  lead.name=city.items[0].name='鬼谷子';
  lead.progress=0;
  draft.legendRoute='swift';
  assert.equal(next().reason,'协办不再增加进度');
  draft.legendRoute='pledge';
  assert.equal(next().person.id,'丙');
});

test('指定伯乐时仅其可主办，协办可亲选，撤下伯乐后推荐补回主办并保留协办',()=>{
  const game=fixture(),city=game.city(0);
  guest(city,'甲');
  city.inquiries=[{kind:'talent',name:'访客',id:'guest',owner:city.owner,progress:0}];
  const draft={cityId:0,type:'investigate',targetId:'guest',selectedIds:[]};
  const rows=()=>rankOfficerOrder(game,draft).ranked;
  assert.deepEqual(rows().filter(r=>r.available).map(r=>r.general.id),['甲']);
  assert.match(orderMetric(game,draft,rows()[0]),/交涉 92/);
  draft.selectedIds=['甲'];
  assert.equal(rows().filter(r=>r.available).length,4);
  draft.selectedIds=['乙'];
  const next=nextOfficer(game,draft,rows(),2,null,(_,preview)=>{
    assert.deepEqual(preview.selectedIds,['甲','乙']);
    return '';
  });
  assert.equal(next.person.id,'甲');
  assert.deepEqual(draft.selectedIds,['乙']);
  assert.throws(()=>game.issueOrders(0,'investigate',['乙','甲'],draft),/须请甲/);
  assert.equal(game.orders.length,0);
});

test('按全名只提示己城的普通实物，登记不耗政令、资源、体力或随机数', () => {
  const game = fixture();
  const home = game.city(0), enemy = game.city(1);
  game.state.goods = ['古淀刀','绝影'].map(name => ({name,type:'装备'}));
  home.items.push({id:'local-blade',name:'古淀刀',found:false},{id:'local-horse',name:'绝影',found:false});
  enemy.items.push({id:'enemy-blade',name:'古淀刀',found:false});
  const snapshot = structuredClone(game.state);
  assert.deepEqual(namedTreasureRumours(game,'古淀'),[]);
  assert.deepEqual(namedTreasureRumours(game,'绝影'),[]);
  assert.doesNotMatch(informantReply(game,'绝影').actions,/inquiry-register/);
  assert.deepEqual(namedTreasureRumours(game,' 古淀刀 ').map(row => row.item.id),['local-blade']);
  const reply = informantReply(game,'古淀刀');
  assert.match(reply.text,/江夏 · 可登记传闻/);
  assert.doesNotMatch(reply.text+reply.actions,/洛阳|enemy-blade/);
  assert.deepEqual(game.state,snapshot);

  assert.throws(()=>registerTreasureRumour(game,1,'enemy-blade','古淀刀'),/无法登记/);
  assert.throws(()=>registerTreasureRumour(game,0,'local-horse','绝影'),/已失效/);
  assert.throws(()=>registerTreasureRumour(game,0,'local-blade','的卢'),/已失效/);
  assert.deepEqual(game.state,snapshot);

  const lead = registerTreasureRumour(game,0,'local-blade',' 古淀刀 ');
  assert.deepEqual(lead,{id:'local-blade',kind:'treasure',name:'古淀刀',owner:home.owner,progress:0});
  assert.equal(registerTreasureRumour(game,0,'local-blade','古淀刀'),lead);
  assert.deepEqual(leads(home),[lead]);
  assert.equal(home.items[0].found,false);
  assert.equal(home.money,1000);
  assert.equal(home.food,5000);
  assert.equal(home.generals[0].stamina,100);
  assert.deepEqual(game.orders,[]);
  assert.deepEqual(game.state.random,snapshot.random);
  assert.match(askInformant(game,'古淀刀'),/已有线索/);
  assert.doesNotMatch(informantReply(game,'古淀刀').actions,/inquiry-register/);
  assert.match(searchReason(game,home,'treasure'),/暂无新消息/);
});

test('具名线索仍须合适伯乐，按月追查原实例，可续档且重名宝物各自登记', () => {
  let game = fixture();
  const city = game.city(0);
  game.state.goods = [{name:'古淀刀',type:'装备',force:5}];
  city.items.push({id:'first',name:'古淀刀',found:false,patron:'甲'},{id:'second',name:'古淀刀',found:false});
  registerTreasureRumour(game,0,'first','古淀刀');
  assert.deepEqual(namedTreasureRumours(game,'古淀刀').map(row => row.item.id),['second']);
  assert.throws(()=>game.action(0,'investigate','乙',{targetId:'first'}),/须请甲/);
  assert.equal(city.generals[1].stamina,100);

  game.action(0,'investigate','甲',{targetId:'first',continueInquiry:true});
  for (let elapsed = 1; elapsed <= 3; elapsed++) {
    game.endMonth();
    game = GameModel.restore(game.state);
    game.runAI = ()=>{};
    if (elapsed < 3) assert.equal(leads(game.city(0))[0].progress,elapsed * 35);
  }
  const home = game.city(0);
  assert.deepEqual(home.items.map(item => [item.id,item.found]),[['first',true],['second',false]]);
  assert.match(home.items[0].origin,/江夏追查/);
  assert.deepEqual(leads(home),[]);
  assert.equal(home.tracking,undefined);
  home.owner = '曹操';
  assert.deepEqual(namedTreasureRumours(game,'古淀刀'),[]);
  assert.throws(()=>registerTreasureRumour(game,0,'second','古淀刀'),/无法登记/);
});

test('接管原藏城后才提示原物离库，查问不追踪敌将或泄露敌方所在地', () => {
  let game=fixture();
  game.state.goods=[{name:'爪黄飞电',type:'装备',speed:1},{name:'的卢',type:'装备',speed:2}];
  const [home,source]=game.cities;
  const original={id:'relic',name:'爪黄飞电',found:false};
  source.items.push(original);
  home.items.push({id:'alternative',name:'的卢',found:true});
  const catalog={scenarios:{2:{year:208,cities:structuredClone(game.cities)}}};
  beginLedger(game.state);
  source.items=[];
  game.cities.push({...source,id:2,name:'宛城',generals:[{...home.generals[0],id:'enemy',name:'敌方持有者',
    cityId:2,owner:'曹操',equipment:[original]}]});
  game=GameModel.restore(game.state,catalog);
  assert.doesNotMatch(informantReply(game,'爪黄飞电').text,/洛阳|原藏|宛城|敌方持有者/);
  game.city(1).owner=game.player;
  const snapshot=structuredClone(game.state);
  const reply=informantReply(game,'爪黄飞电');
  assert.match(reply.text,/洛阳 · 原藏已不在本城，去向待查/);
  assert.doesNotMatch(reply.text+reply.actions+reply.alternatives,/宛城|敌方持有者|data-id="relic"/);
  assert.match(reply.alternatives,/的卢/);
  assert.deepEqual(game.state,snapshot);

  // A newly introduced catalog item does not become a missing original in an old save.
  const old=structuredClone(snapshot);
  old.treasureIndex=old.treasureIndex.filter(([id])=>id!=='relic');
  old.cities[2].generals[0].equipment=[];
  assert.doesNotMatch(askInformant(GameModel.restore(old,catalog),'爪黄飞电'),/洛阳|原藏/);
});

test('在押宝物按实例确认没收，重名副本的离库提示与登记互不覆盖', () => {
  let game=fixture();
  game.state.goods=[{name:'爪黄飞电',type:'装备',speed:1}];
  const [home,source]=game.cities;
  home.items.push({id:'copy',name:'爪黄飞电',found:false});
  const original={id:'relic',name:'爪黄飞电',found:false};
  source.items.push(original);
  const catalog={scenarios:{2:{year:208,cities:structuredClone(game.cities)}}};
  beginLedger(game.state);
  source.owner=game.player;
  source.items=[];
  source.generals.push({...home.generals[0],id:'prisoner',name:'关羽',cityId:source.id,
    status:'captive',owner:null,formerOwner:'曹操',equipment:[original]});
  game=GameModel.restore(game.state,catalog);
  const reply=informantReply(game,'爪黄飞电');
  assert.match(reply.text,/洛阳 · 关羽携带，可没收/);
  assert.doesNotMatch(reply.text,/原藏|去向待查/);
  assert.match(reply.actions,/inquiry-register[^>]+data-id="copy"/);
  assert.match(reply.actions,/review-confiscate-item[^>]+data-id="relic"[^>]+data-city="1"[^>]+data-person="prisoner"/);
  game.city(1).acted=true;
  assert.doesNotMatch(informantReply(game,'爪黄飞电').actions,/review-confiscate-item/);
  game.city(1).acted=false;
  game.manageItem(1,'prisoner','relic','confiscate');
  const stored=informantReply(GameModel.restore(game.state,catalog),'爪黄飞电');
  assert.match(stored.text,/洛阳 · 可赏赐/);
  assert.doesNotMatch(stored.text+stored.actions,/原藏|关羽携带|review-confiscate-item/);
});

test('己城备选按真实可用装备和有效追查月数排序，保留同名最快的一件', () => {
  const game = fixture();
  const home = game.city(0), annex = game.city(1);
  annex.owner = home.owner;
  annex.generals = [{...home.generals[0],id:'支城甲',name:'支城甲',cityId:1,equipment:[]}];
  game.state.goods = [
    {name:'绝影',type:'装备',speed:2},{name:'赤兔',type:'装备',speed:3},
    {name:'的卢',type:'装备',speed:2},{name:'白鸽',type:'装备',speed:1},
    {name:'惊帆',type:'装备',speed:1},{name:'六韬',type:'装备',intelligence:9}
  ];
  home.items.push({id:'hidden-only',name:'赤兔',found:false},
    {id:'stock',name:'白鸽',found:true,origin:'江夏府库'},
    {id:'slow',name:'的卢',found:false},
    {id:'wrong-stat',name:'六韬',found:true},
    {id:'blocked',name:'惊帆',found:false,patron:'失约名士'});
  annex.items.push({id:'fast',name:'的卢',found:false});
  game.state.arrivals = [{year:220,general:{name:'失约名士'}}];
  registerTreasureRumour(game,0,'slow','的卢');
  registerTreasureRumour(game,1,'fast','的卢').progress = 70;
  registerTreasureRumour(game,0,'blocked','惊帆');

  const before = structuredClone(game.state);
  const routes = treasureAlternatives(game,'绝影');
  assert.deepEqual(routes.map(({item,city,months})=>[item.id,city.id,months]),[['stock',0,0],['fast',1,1]]);
  const {text,alternatives} = informantReply(game,'绝影', name=>[name==='的卢'?'移动力 +2 · 山林更省力':'移动力 +1']);
  assert.match(text,/尚无确切消息/);
  assert.match(alternatives,/白鸽.*府库可赏赐.*的卢.*支城甲主办约 1 次有效追查/);
  assert.match(alternatives,/inquiry-award[^>]+data-id="stock"/);
  assert.match(alternatives,/pursue-treasure[^>]+data-city="1" data-person="支城甲"/);
  assert.doesNotMatch(alternatives,/赤兔|惊帆|六韬/);
  assert.equal(informantReply(game,'白鸽').alternatives,'');
  const waiting = informantReply(game,'惊帆');
  assert.match(waiting.text,/本月暂无主办/);
  assert.match(waiting.alternatives,/白鸽/);
  assert.deepEqual(game.state,before);
  // Losing access to the quicker of two copies brings back the slower route.
  annex.owner = '曹操';
  assert.deepEqual(treasureAlternatives(game,'绝影').map(route=>route.item.id),['stock','slow']);
  game.manageItem(home.id,home.generals[0].id,'stock','give');
  assert.equal(home.items.some(item=>item.id==='stock'),false);
  assert.equal(home.generals[0].equipment.find(item=>item.id==='stock').origin,'江夏府库');
});

test('暂无可受赏武将、城已派追查或目标不是装备时，不提示可立即执行的备选', () => {
  const game = fixture();
  const city = game.city(0);
  game.state.goods = [
    {name:'青虹剑',type:'装备',force:8},{name:'丈八矛',type:'装备',force:8},
    {name:'火药弹',type:'装备',force:3},{name:'三尖刀',type:'装备',force:3},
    {name:'武力果',type:'使用',force:2}
  ];
  city.items.push({id:'arrow',name:'火药弹',found:true},{id:'lead',name:'三尖刀',found:false},
    {id:'on-hand',name:'丈八矛',found:true});
  registerTreasureRumour(game,city.id,'lead','三尖刀');
  assert.deepEqual(treasureAlternatives(game,'青虹剑').map(route=>route.item.id),['on-hand','lead']);
  assert.deepEqual(treasureAlternatives(game,'武力果'),[]);
  for (const general of city.generals) general.equipment = [{name:'青虹剑'},{name:'青虹剑'}];
  assert.deepEqual(treasureAlternatives(game,'青虹剑').map(route=>route.item.id),['on-hand','lead']);
  city.acted = true;
  assert.deepEqual(treasureAlternatives(game,'青虹剑'),[]);
  city.acted = false;
  city.generals[0].equipment = [];
  game.action(city.id,'investigate','甲',{targetId:'lead'});
  assert.deepEqual(treasureAlternatives(game,'青虹剑').map(route=>route.item.id),['on-hand']);
});

test('指定方向无候选及越权重复寻访均原子拒绝，钱粮充足也不空跑',()=>{
  const g=fixture(), c=g.city(0);
  guest(c);
  assert.throws(()=>g.action(0,'search','甲',{direction:'treasure'}),/暂无/);
  assert.throws(()=>g.issueOrders(0,'search',['甲','乙']),/一名/);
  assert.equal(c.generals[0].stamina,100);
  g.action(0,'search','甲',{direction:'talent'});
  assert.throws(()=>g.action(0,'search','乙'),/已派/);
  assignPolicy(g,0,{enabled:true});
  assert.equal(g.domesticDelegationPlans()[0].orders.length,0);
  assert.equal(c.generals[1].stamina,100);
});

test('三方向互斥抽样符合策划，第三次保护指向本城真实线索，已知目标不再抽取',()=>{
  for(const [direction,expected] of Object.entries({balanced:[8,17,5,20,10,40],talent:[12,28,2,8,10,40],treasure:[3,7,8,32,10,40]})) {
    const freq=[0,0,0,0,0,0];
    for(let x=0;x<100;x++) {
      const g=fixture(), c=g.city(0);
      guest(c);
      c.items.push({name:'走舸',found:false,id:'boat'});
      let first=true;
      g.roll=()=>{if(!first)return 0;first=false;return x};
      const {detail:d}=investigateArea(g,c,c.generals[0],direction);
      freq[d.joinedName?0:d.itemName?2:d.status==='lead'?leads(c)[0].kind==='talent'?1:3:d.label==='乡里解纷'?4:5]++;
    }
    assert.deepEqual(freq,expected);
    const g=fixture(), c=g.city(0);
    guest(c);
    c.items.push({name:'走舸',found:false,id:'boat'});
    g.roll=n=>n-1;
    for(let i=0;i<3;i++) investigateArea(g,c,c.generals[0],direction);
    assert.equal(leads(c).length,1);
    assert.equal(leads(c)[0].id,direction==='talent'?'guest':'boat');
    assert.equal(c.searchMisses[direction],0);
    assert.match(searchReason(g,c,leads(c)[0].kind),/暂无/);
  }
});

test('主办与协办只推进一次，读档保留逐月委派，暂停、手动抢令、恢复与入库',()=>{
  let g=fixture();
  clue(g.city(0));
  g.issueOrders(0,'investigate',['甲','乙'],{targetId:'boat',continueInquiry:true});
  assert.equal(g.city(0).generals[1].stamina,92);
  assert.equal(g.domesticDelegationPlans()[0].orders.length,0);
  g.endMonth();
  g=GameModel.restore(g.state);g.runAI=()=>{};
  const c=g.city(0);
  assert.equal(leads(c)[0].progress,45);
  validateDiscovery(c);
  setTracking(g,c,'pause');
  assert.equal(g.domesticDelegationPlans().length,0);
  setTracking(g,c,'resume');
  guest(c);
  g.action(0,'search','甲');
  assert.equal(g.domesticDelegationPlans()[0].orders.length,0);
  g.endMonth();
  assert.equal(leads(c)[0].progress,45);
  g.endMonth();
  assert.equal(leads(c)[0].progress,80);
  g.endMonth();
  assert.equal(c.items[0].found,true);
  assert.match(c.items[0].origin,/江夏追查/);
  assert.equal(c.tracking,undefined);
  assert.ok(!leads(c).some(l=>l.id==='boat'));
});

test('神器有独立乡野事件，传世不直取，线索失效返还主协办体力',()=>{
  const g=fixture(), c=g.city(0);
  c.items.push({id:'mount',name:'赤兔',found:false});
  assert.ok(searchReason(g,c,'treasure'));
  localLegend(g,c);localLegend(g,c);
  assert.equal(leads(c).length,1);
  g.issueOrders(0,'investigate',['甲','乙'],{targetId:'mount',continueInquiry:true});
  c.items[0].found=true;
  g.resolveOrders();
  assert.deepEqual(c.generals.slice(0,2).map(p=>p.stamina),[100,100]);
  assert.equal(c.tracking,undefined);
  c.items.push({id:'ancient',name:'古淀刀',found:false});
  g.roll=()=>0;
  assert.equal(investigateArea(g,c,c.generals[0]).detail.status,'lead');
  assert.equal(c.items[1].found,false);
});

test('访贤不泄露将来地点，伯乐不能绕过，达标不再随机拒绝',()=>{
  const g=fixture(), c=g.city(0);
  guest(c,'乙');
  g.state.arrivals=[{year:220,general:{name:'未来人',cityId:0}}];
  assert.equal(askInformant(g,'未来人'),'未来人尚未登场，请待来日再问。');
  g.roll=()=>0;
  investigateArea(g,c,c.generals[0],'talent');
  assert.throws(()=>g.action(0,'investigate','甲',{targetId:'guest'}),/须请乙/);
  c.inquiries[0].progress=80;
  g.action(0,'investigate','乙',{targetId:'guest'});
  g.roll=n=>n-1;
  g.resolveOrders();
  assert.equal(c.generals.at(-1).owner,'刘备');
  assert.equal(leads(c).length,0);
  c.searchMisses={talent:3};
  assert.throws(()=>validateDiscovery(c),/寻访/);
});

test('敌军优先高智追查，三个月达标后按适配度赏赐，玩家看不到敌方线索',()=>{
  const g=fixture(), c=g.city(1);
  delete g.runAI;
  g.expeditionTargets=()=>[];
  c.generals=g.city(0).generals.slice(0,2).reverse().map(p=>({...p,owner:c.owner,cityId:1,
    name:'敌'+p.name,id:'敌'+p.id,armsType:'水兵'}));
  g.state.goods=[{name:'走舸',type:'装备',speed:2,force:0,intelligence:0}];
  clue(c);
  for(let turn=1;turn<=3;turn++) {
    g.runAI([]);
    const investigator=g.orders.find(o=>o.type==='investigate');
    assert.equal(investigator.personId,'敌甲');
    assert.equal(investigator.owner,'曹操');
    assert.equal(g.treasureInvestigator(c),undefined);
    assert.deepEqual(g.resolveOrders(),[]);
    g.settleMonthlyAIGrowth();
    if(turn<3) assert.equal(leads(c)[0].progress,turn*35);
    g.state.orders=[];
  }
  assert.equal(c.items.length,0);
  assert.equal(c.generals.flatMap(p=>p.equipment).filter(i=>i.id==='boat').length,1);
  assert.equal(g.reports.length,0);
});

test('伯乐已失联才可请乡老引见，低交涉非太守不能主办，出仕仍需完成追查',()=>{
  const g=fixture(),city=g.city(0);
  guest(city,'亡者');
  g.roll=()=>0;
  investigateArea(g,city,city.generals[0],'talent');
  assert.match(askInformant(g,'访客'),/乡老/);
  const lead=leads(city)[0];
  city.generals[1].intelligence=55;
  assert.throws(()=>g.action(0,'investigate','乙',{targetId:lead.id}),/乡老/);
  g.action(0,'investigate','甲',{targetId:lead.id});
  g.resolveOrders();
  assert.equal(lead.progress,20);
  assert.equal(city.generals.at(-1).status,'free');
  lead.progress=90;
  g.state.orders=[];
  g.action(0,'investigate','甲',{targetId:lead.id});
  g.resolveOrders();
  assert.equal(city.generals.at(-1).status,'active');
  assert.equal(leads(city).length,0);
});

test('未登场、在路上和在押的伯乐不能冒名替代，互为伯乐可解',()=>{
  const g=fixture(),city=g.city(0);
  guest(city,'高人');
  const target=city.generals.at(-1);
  g.roll=()=>0;
  investigateArea(g,city,city.generals[0],'talent');
  const issue=()=>g.action(0,'investigate','甲',{targetId:target.id});
  const person={...target,id:'ref',name:'高人',patron:'访客'};
  g.state.arrivals=[{general:person,year:218}];
  assert.throws(issue,/尚未登场/);
  g.state.arrivals=[];
  g.orders.push({type:'move',traveler:person});
  assert.throws(issue,/正在途中/);
  g.orders.pop();
  person.status='captive';
  city.generals.push(person);
  assert.throws(issue,/被俘/);
  person.status='free';
  assert.match(askInformant(g,'访客'),/相互推托/);
  issue();
  assert.equal(g.orders.length,1);
});
