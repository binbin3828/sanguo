import assert from 'node:assert/strict';
import test from 'node:test';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {recommendMarch} from '../src/game/MarchCouncil.js';
import {checkpoint,readCheckpoint,readSlot,writeSlot,parseImport,exportSlot} from '../src/game/SaveStore.js';
import {advanceDiplomacy,answerEnvoy,canCombine,embassyOptions,foreignOffice,isProtected,
  potentialAllies,proposeAI,recordConflict,relation,sendEnvoy} from '../src/game/Diplomacy.js';
import {warnCoalition,adjust} from '../src/game/Treaties.js';
import {monthIndex} from '../src/game/Recovery.js';
import {convoyRoute} from '../src/game/Convoy.js';

const catalog=await realCatalog();
const records=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)
}});
const start=()=>new GameModel(catalog,2,'刘备',53);
const office=g=>g.state.diplomacy;
const home=g=>g.ownedCities()[0];
const ally='孙权', enemy='曹操';
const option=(g,kind,to=ally,field)=>embassyOptions(g,home(g),to).find(o=>
  o.kind===kind && (!field || o.p.target===field || o.p.resource===field));
function sign(g,kind='alliance',to=ally,field) {
  const o=option(g,kind,to,field);
  assert.equal(o.reason,'',o.title);
  assert.equal(o.accepted,true,o.response);
  return sendEnvoy(g,home(g),to,o.key);
}
// Advance the court calendar independently to exercise exact dates without
// random capture, changing treasuries or accepting other AI initiatives.
function tick(g,n=1) {
  const events=[];
  for(let i=0;i<n;i++) {
    if(++g.state.month===13){g.state.month=1;g.state.year++;}
    g.state.orders=[];
    advanceDiplomacy(g,events);
  }
  return events;
}
function reload(g) {
  writeSlot(1,g.state);
  const copy=parseImport(exportSlot(1)).state;
  assert.deepEqual(copy.diplomacy,office(g));
  assert.deepEqual(copy.random,g.state.random);
  return GameModel.restore(copy,catalog);
}

test('四剧本按真实版图建档，旧存档迁移和浏览诸侯不消耗行动或随机流',()=>{
  for(const s of catalog.scenarios) {
    const g=new GameModel(catalog,s.id,s.rulers[0],1234);
    const old=structuredClone(g.state);
    delete old.diplomacy;
    const migrated=GameModel.restore(old,catalog);
    assert.deepEqual(office(migrated),office(g));
    const original=structuredClone(migrated.state);
    const view=foreignOffice(migrated);
    assert.equal(view.size,Math.max(...s.rulers.map(n=>s.cities.filter(c=>c.owner===n).length)));
    assert.equal(view.rulers.length,s.rulers.length);
    assert.equal(office(g).stage,[6,13,23].filter(n=>n<=view.size).length);
    for(const r of view.rulers)embassyOptions(migrated,home(migrated),r.name);
    assert.deepEqual(migrated.state,original);
    reload(migrated);
  }
});

test('天下阶段依最大势力连续两月判断，短暂易手不触发，跨年读档保留待定月份',()=>{
  const g=start();
  g.state.month=11;
  const lead=g.cities.filter(c=>c.owner===enemy);
  for(const c of lead.slice(12))c.owner=null;
  tick(g);
  assert.equal(office(g).stage,2);
  assert.equal(office(g).pending,1);
  const h=GameModel.restore(g.state);
  assert.equal(office(h).pending,1);
  h.city(lead[12].id).owner=enemy;
  tick(h);
  assert.equal(office(h).pending,null);
  const events=tick(g);
  assert.equal(g.state.month,1);
  assert.equal(office(g).stage,1);
  assert.ok(events.some(e=>e.text.includes('诸侯争霸')));
  for(const [count,stage] of [[5,0],[6,1],[13,2],[23,3]]) {
    g.cities.forEach((c,i)=>{c.owner=i<count?enemy:null;});
    tick(g,2);
    assert.equal(office(g).stage,stage);
  }
});

test('停战签约立刻撤销旧出征，退粮金不退行动。到期后开放，守信有回报',()=>{
  let g=start();
  const c=home(g),target=g.city(28),who=g.availableGenerals(c.id,'battle')[0];
  const initial={food:c.food,money:c.money,stamina:who.stamina};
  const q=g.queueExpedition(c.id,target.id,[who.id],{food:222,money:41});
  sign(g,'truce');
  assert.equal(q.resolved,true);
  assert.match(q.result,/订约/);
  assert.equal(c.food,initial.food);
  assert.equal(c.money,initial.money-20);
  assert.equal(who.stamina,initial.stamina-20);
  assert.ok(!g.availableGenerals(c.id,'battle').includes(who));
  assert.ok(!g.expeditionTargets(c).includes(target));
  assert.throws(()=>g.queueExpedition(c.id,target.id,[who.id]),/条约/);
  assert.throws(()=>g.orderExpedition(target,c,target.generals.slice(0,1),10),/条约/);
  const officer=g.availableGenerals(c.id,'induce')[0];
  assert.throws(()=>g.action(c.id,'induce',officer.id,{targetOwner:ally}),/条约/);
  assert.deepEqual(g.resolveOrders(),[]);
  g=reload(g);
  tick(g,2);
  assert.equal(foreignOffice(g).treaties[0].left,1);
  assert.ok(isProtected(g,ally,g.player));
  tick(g);
  assert.equal(relation(g,g.player,ally).trust,9);
  assert.ok(g.expeditionTargets(home(g)).includes(g.city(target.id)));
});

test('旧军令所攻之城中途转入盟友，两路均不得误击，敌方旧围城也不会绕过停战',()=>{
  const g=start(),c=home(g);
  sign(g);
  const initial=c.food;
  const generals=g.availableGenerals(c.id,'battle');
  for(let i=0;i<2;i++)g.queueExpedition(c.id,26,[generals[i].id],{food:10});
  g.city(26).owner=ally;
  g.state.pendingSieges.push({sourceId:28,targetId:c.id,owner:ally,generalIds:[g.generals(28)[0].id]});
  assert.equal(g.startNextSiege(),null);
  const reports=g.resolveOrders();
  assert.equal(reports.length,2);
  assert.ok(reports.every(r=>r.resultDetail.status==='cancelled'));
  assert.equal(c.food,initial);
  assert.equal(g.battle,null);
});

test('国书预览与结果一致，拒绝只扣出使费用，重复提交没有副作用',()=>{
  const g=start();
  const c=home(g),o=option(g,'campaign',ally,'韩玄');
  assert.equal(o.accepted,false);
  const before=c.money;
  assert.match(sendEnvoy(g,c,ally,o.key),/婉拒/);
  assert.equal(c.money,before-20);
  assert.equal(office(g).treaties.length,0);
  const state=structuredClone(g.state);
  assert.throws(()=>sendEnvoy(g,c,ally,o.key));
  assert.deepEqual(g.state,state);
  assert.equal(relation(g,ally,g.player).retry,monthIndex(g.state)+3);
});

test('正式合讨可邀邻路同盟，越权邀军无扣费，中途议和取消讨伐但保留同盟',()=>{
  let g=start();
  const partner='韩玄', t=g.city(26);
  const c=home(g), ids=[g.availableGenerals(c.id,'battle').at(-1).id];
  sign(g,'campaign',partner,enemy);
  assert.deepEqual(potentialAllies(g,t),[partner]);
  const before=structuredClone(g.state);
  assert.throws(()=>g.queueExpedition(c.id,t.id,ids,{food:100,invited:ally}),/不能邀请/);
  assert.deepEqual(g.state,before);
  const order=g.queueExpedition(c.id,t.id,ids,{food:100,invited:partner});
  assert.equal(order.invited,partner);
  g=reload(g);
  assert.equal(g.orders.find(o=>o.type==='battle').invited,partner);
  sign(g,'truce',enemy);
  assert.equal(canCombine(g,g.player,partner,enemy),false);
  assert.ok(isProtected(g,g.player,partner));
  assert.ok(g.orders.find(o=>o.type==='battle').resolved);
  assert.equal(relation(g,partner,g.player).treaty.target,null);
  reload(g);
});

test('援兵、粮与金均按实际库存双向原子交割，分别校验上限、粮道与三月间隔',()=>{
  for(const kind of ['request','give'])for(const [resource,amount] of [['troops',300],['food',100],['money',100]]) {
    const g=start();
    sign(g);
    tick(g);
    const c=home(g), o=option(g,kind,ally,resource);
    const remote=g.city(o.p.otherId);
    assert.equal(o.reason,'',resource);
    const beforeA=c[resource], beforeB=remote[resource];
    sign(g,kind,ally,resource);
    const n=kind==='give'?-amount:amount;
    assert.equal(c[resource],beforeA+n-(resource==='money'?20:0));
    assert.equal(remote[resource],beforeB-n);
    assert.match(option(g,kind,ally,resource).reason,/3 个月/);
    reload(g);
  }
  const g=start();
  sign(g,'alliance','马腾');
  tick(g);
  assert.match(option(g,'request','马腾','food').reason,/粮道/);
  sign(g);
  tick(g);
  home(g).food=65500;
  assert.match(option(g,'request',ally,'food').reason,/已满/);
  home(g).money=110;
  assert.match(option(g,'give',ally,'money').reason,/不足/);
});

test('来使的物资承诺不预扣，答复时检查余粮、收发地易主和有效期，不能重复领取',()=>{
  let g=start();
  sign(g);
  tick(g);
  const offer={kind:'give',from:ally,to:g.player,resource:'food'};
  assert.ok(proposeAI(g,offer,[]));
  const p=office(g).inbox[0];
  assert.equal(proposeAI(g,offer,[]),false);
  g=reload(g);
  const initial=g.city(p.cityId).food;
  assert.equal(home(g).food,707);
  for(const change of [h=>h.city(p.cityId).food=0,h=>h.city(p.otherId).owner=enemy,h=>h.city(p.cityId).owner=enemy]) {
    const h=GameModel.restore(g.state);
    change(h);
    const before=structuredClone(h.state);
    assert.throws(()=>answerEnvoy(h,p.id,true));
    assert.deepEqual(h.state,before);
  }
  const expired=GameModel.restore(g.state);
  tick(expired,3);
  assert.equal(office(expired).inbox.length,0);
  assert.throws(()=>answerEnvoy(expired,p.id,true));
  assert.equal(expired.city(p.cityId).food,initial);
  answerEnvoy(g,p.id,true);
  assert.equal(home(g).food,807);
  assert.equal(g.city(p.cityId).food,initial-100);
  assert.throws(()=>answerEnvoy(g,p.id,true));
  assert.equal(home(g).food,807);
});

test('背约对他国可见，真实盟友与旁观者信任分别扣减，重复毁约无效',()=>{
  const g=start();
  sign(g);
  const btn=option(g,'break');
  assert.match(btn.detail,/−45/);
  sign(g,'break');
  assert.equal(relation(g,g.player,ally).trust,-37);
  assert.equal(relation(g,g.player,enemy).trust,-12);
  assert.equal(relation(g,ally,enemy).trust,0);
  assert.equal(relation(g,g.player,ally).retry,monthIndex(g.state)+6);
  assert.throws(()=>sendEnvoy(g,home(g),ally,btn.key));
  assert.equal(relation(g,g.player,enemy).trust,-12);
  assert.ok(g.expeditionTargets(home(g)).some(c=>c.owner===ally));
  reload(g);
});

test('继位延续条约和好感，旧国书撤销，灭国清理缔约与目标，史实不改名',()=>{
  const g=start();
  sign(g,'campaign',ally,enemy);
  assert.ok(proposeAI(g,{from:enemy,to:g.player,kind:'truce'},[]));
  const heir=g.generals(27).find(p=>p.name==='诸葛亮');
  g.installSuccessor(g.player,heir);
  assert.equal(office(g).inbox.length,0);
  assert.ok(canCombine(g,'诸葛亮',ally,enemy));
  assert.ok(office(g).history.some(h=>h.text.includes('刘备')));
  assert.equal(relation(g,g.player,ally).relation,12);
  for(const c of g.cities)if(c.owner===enemy)c.owner=null;
  tick(g);
  assert.equal(relation(g,g.player,ally).treaty.target,null);
  for(const c of g.cities)if(c.owner===ally)c.owner=null;
  tick(g);
  assert.equal(office(g).treaties.length,0);
  assert.ok(!office(g).pairs.some(p=>[p.a,p.b].includes(ally)));
});

test('关系有上下界，同月交战只记一次，外交记事定长，旧驿路随停战转为安全',()=>{
  const g=start();
  recordConflict(g,g.player,enemy);
  recordConflict(g,g.player,enemy);
  assert.equal(relation(g,g.player,enemy).relation,-15);
  adjust(g,g.player,enemy,-150,-180);
  assert.equal(relation(g,g.player,enemy).trust,-100);
  adjust(g,g.player,enemy,300,300);
  assert.equal(relation(g,g.player,enemy).relation,100);
  for(let i=0;i<100;i++){tick(g);recordConflict(g,g.player,enemy);}
  assert.equal(office(g).history.length,96);
  const k=start();
  k.city(33).owner=k.player;
  const route=()=>convoyRoute(k,27,33);
  assert.ok(route().risk>0);
  sign(k,'truce',ally);
  sign(k,'truce',enemy);
  assert.ok(route().risk>0,'长沙仍有桂阳的威胁');
  sign(k,'truce','赵范');
  assert.equal(route().risk,0);
});

test('手动档与自动档、导入导出保留未答国书，拦截重复条约、伪造对象和畸形数值',()=>{
  const g=start();
  sign(g,'campaign',ally,enemy);
  assert.ok(proposeAI(g,{from:'韩玄',to:g.player,kind:'gift'},[]) ||
    proposeAI(g,{from:'马腾',to:g.player,kind:'gift'},[]));
  warnCoalition(g,'马腾','张鲁',enemy,[]);
  reload(g);
  assert.equal(checkpoint(g.state),true);
  const previous=readCheckpoint();
  const bad=[
    d=>d.stage=4,d=>d.pairs[0].trust=-101,d=>d.treaties.push({...d.treaties[0]}),
    d=>d.treaties[0].until+=120,d=>d.treaties[0].target=g.player,d=>d.treaties[0].a='已灭国',
    d=>d.inbox[0].resource='money',d=>d.inbox[0].otherId=28,d=>d.inbox.push({...d.inbox[0]}),
    d=>d.inbox[0].until++,d=>d.history[0].month++,d=>d.history[0].text={},d=>d.warnings[0].target=d.warnings[0].a
  ];
  for(const mutate of bad) {
    const copy=structuredClone(g.state);
    mutate(copy.diplomacy);
    assert.throws(()=>writeSlot(1,copy));
    assert.throws(()=>checkpoint(copy));
    assert.throws(()=>parseImport(JSON.stringify({...previous,state:copy,format:'sanguo-baye2-save',formatVersion:2})));
  }
  assert.deepEqual(readCheckpoint(),previous);
  assert.deepEqual(readSlot(1).state.diplomacy,office(g));
});

test('四剧本全部 33 名开局君主有可解释的政策，实际决策参数与界面对应',async()=>{
  const {rulerStyle}=await import('../src/game/RivalStrategy.js');
  const names=new Set(catalog.scenarios.flatMap(s=>s.rulers));
  assert.equal(names.size,33);
  const profiles=[...names].map(rulerStyle);
  assert.equal(new Set(profiles.map(p=>p.name)).size,names.size);
  assert.ok(profiles.every(p=>p.focus && p.weakness && p.guard>0 && p.guard<.5 && p.ratio>0 && p.pace>0));
  assert.ok(profiles.every(p=>p.name!==rulerStyle('后继君主').name));
  for(const r of foreignOffice(start()).rulers)assert.equal(r.policy,rulerStyle(r.name).focus);
});

test('208 年刘备实局邀金旋合围襄阳，双方真实出兵，战中导出恢复与快算完全一致',async()=>{
  const {createBattleRun}=await import('../src/game/BattleSimulation.js');
  const g=start();
  sign(g,'campaign','金旋',enemy);
  g.distributeAll(27);
  const {ids}=recommendMarch(g,g.city(27),g.city(26));
  assert.ok(ids?.length>=2);
  g.queueExpedition(27,26,ids,{food:380,invited:'金旋'});
  const game=reload(g);
  game.endMonth();
  assert.deepEqual(game.battle.contingents.map(c=>c.ruler),['刘备','金旋']);
  assert.equal(game.battle.toId,26);
  assert.ok(game.orders.some(o=>o.type==='scout' && o.owner==='金旋' && o.targetId===26));
  const run=createBattleRun(game);
  for(let n=0;n<8;n++)run.step();
  const other=reload(game), resume=createBattleRun(other,run.selectedId);
  for(const next of [run,resume])while(!next.finished)next.step();
  assert.deepEqual(game.state.lastBattleReport,other.state.lastBattleReport);
  assert.deepEqual(game.state.random,other.state.random);
  assert.deepEqual(JSON.parse(JSON.stringify(game.cities)),JSON.parse(JSON.stringify(other.cities)));
});

test('AI 发来求援不偷看玩家库存，缺粮时仅能婉拒，补足后可再核定',()=>{
  const g=start();
  sign(g);
  tick(g);
  home(g).food=0;
  assert.ok(proposeAI(g,{from:ally,to:g.player,kind:'request',resource:'food'},[]));
  const [p]=foreignOffice(g).inbox;
  assert.match(p.reason,/粮不足/);
  assert.throws(()=>answerEnvoy(g,p.id,true));
  assert.equal(home(g).food,0);
  home(g).food=130;
  assert.equal(foreignOffice(g).inbox[0].reason,'');
  answerEnvoy(g,p.id,true);
  assert.equal(home(g).food,30);
});

test('同月两封赠金国书逐封重核，前一封填满城库后，第二封不能溢出或偷偷交割',()=>{
  const g=start();
  home(g).money=29900;
  for(const from of [ally,enemy])assert.ok(proposeAI(g,{from,to:g.player,kind:'gift'},[]));
  const [first,second]=foreignOffice(g).inbox;
  assert.equal(first.reason,'');
  assert.equal(second.reason,'');
  answerEnvoy(g,first.id,true);
  assert.equal(home(g).money,30000);
  const before=structuredClone(g.state);
  assert.match(foreignOffice(g).inbox[0].reason,/库存已满/);
  assert.throws(()=>answerEnvoy(g,second.id,true),/库存已满/);
  assert.deepEqual(g.state,before);
  const resumed=reload(g);
  assert.match(foreignOffice(resumed).inbox[0].reason,/库存已满/);
  answerEnvoy(resumed,second.id,false);
  assert.equal(home(resumed).money,30000);
  assert.equal(foreignOffice(resumed).inbox.length,0);
});
