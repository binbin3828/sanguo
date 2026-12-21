import assert from 'node:assert/strict';
import test from 'node:test';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {answerEnvoy,embassyOptions,proposeAI,sendEnvoy} from '../src/game/Diplomacy.js';
import {convoyRoute,deliverConvoy} from '../src/game/Convoy.js';
import {frontSupplyPlan} from '../src/game/FrontSupply.js';
import {train} from '../src/game/Cultivation.js';
import {studyOfficer,studyRoster} from '../src/game/OfficerStudy.js';
import {monthIndex} from '../src/game/Recovery.js';
import {reinforce} from '../src/game/Reinforcement.js';
import {rankOfficerOrder} from '../src/game/OfficerRosterOrder.js';
import {attackRoutes} from '../src/jade/worldLayers.js';
import {nextOfficer,orderMetric} from '../src/jade/orderRoster.js';
import {affiliation,campaignAgenda,cityFilters,citySequence,exchangeDefault,foodRisk,marchDestinations,marchOrigins,
  monthApproval,monthlyInstructions,orderCounts,setTransportTarget,supplyOrigins} from '../src/jade/campaignAgenda.js';
import {intelLabel} from '../src/jade/campaignPanels.js';

const catalog=await realCatalog();
const start=(ruler='曹操')=>new GameModel(catalog,2,ruler,53);
const city=(game,name)=>game.cities.find(c=>c.name===name);
const first=(game,c,type)=>game.availableGenerals(c.id,type)[0];
const keys=game=>campaignAgenda(game).map(r=>r.key);
const approval=game=>monthApproval(game,game.domesticDelegationPlans(),campaignAgenda(game));
const restore=game=>GameModel.restore(JSON.parse(JSON.stringify(game.state)),catalog);

// The page injects its executor message. Use real eligibility and distinctive
// messages so an incorrect order type or a dropped reason fails the test.
function executor(game,c,type) {
  assert.equal(c.owner,game.player);
  assert.ok(['battle','transport'].includes(type));
  if (first(game,c,type)) return '';
  return type==='battle'?'无带兵将':'无押运将';
}
const marches=(game,target)=>marchOrigins(game,target,executor);
const donors=(game,target)=>supplyOrigins(game,target,executor);
function letter(game,from,kind='gift') {
  assert.ok(proposeAI(game,{from,to:game.player,kind},[]));
  return game.state.diplomacy.inbox.at(-1);
}
function ship(game,from,to,food) {
  return game.action(from.id,'transport',first(game,from,'transport').id,
    {targetId:to.id,food,money:0,troops:0});
}

test('未侦察、当月侦报、过月旧报、易主：进军路线不查敌城实时数值',()=>{
  const game=start(), target=city(game,'建业'), source=city(game,'寿春');
  const check=(label)=>{
    const guarded=new Proxy(target,{get(obj,key){
      assert.ok(['id','owner','name'].includes(key),`读取了目标城的 ${String(key)}`);
      return obj[key];
    }});
    const index=game.cities.indexOf(target);
    game.cities[index]=guarded;
    try {
      assert.equal(intelLabel(game,guarded),label);
      assert.equal(affiliation(game,guarded),'敌城');
      assert.deepEqual(marches(game,guarded).map(r=>r.city.name).sort(),['寿春','许昌']);
    } finally { game.cities[index]=target; }
  };
  check('兵力未知');
  game.action(source.id,'scout',first(game,source,'scout').id,{targetId:target.id});
  const intel=game.currentCityIntel(target);
  const troops=intel.totalTroops.toLocaleString('zh-CN')+' 兵';
  target.troops+=9876;
  check('本月侦报 · '+troops);
  game.state.month++;
  assert.equal(game.currentCityIntel(target),null);
  check(`${intel.year} 年 ${intel.month} 月旧报 · ${troops}`);
  target.owner='刘备';
  check('兵力未知');
});

test('己城、无主、远城：侦察不受出征道路限制，无主城可沿路入驻',()=>{
  const game=start(), source=city(game,'徐州'), vacant=city(game,'小沛'), far=city(game,'吴');
  assert.equal(affiliation(game,source),'我方');
  assert.deepEqual(marches(game,source),[]);
  assert.equal(affiliation(game,vacant),'无主');
  assert.deepEqual(marches(game,vacant).map(r=>r.city.name),['徐州']);
  assert.deepEqual(donors(game,vacant),[]);
  assert.ok(!game.adjacent(source).includes(far));
  assert.deepEqual(marches(game,far),[]);
  for (const target of [far,vacant]) {
    assert.ok(!game.cityIntel(target));
    game.action(source.id,'scout',first(game,source,'scout').id,{targetId:target.id});
    assert.ok(game.currentCityIntel(target));
  }
  assert.equal(marches(game,vacant)[0].reason,'无带兵将');
});

for (const [kind,label] of [['alliance','同盟'],['truce','停战']]) {
  test(`${label}期间不能进军，仍可侦察；到期恢复道路`,()=>{
    const game=start('刘备'), source=city(game,'江夏'), target=city(game,'庐江');
    assert.equal(marches(game,target).length,1);
    answerEnvoy(game,letter(game,'孙权',kind).id,true);
    assert.equal(affiliation(game,target),label);
    assert.deepEqual(marches(game,target),[]);
    game.action(source.id,'scout',first(game,source,'scout').id,{targetId:target.id});
    assert.ok(game.currentCityIntel(target));
    const pact=game.state.diplomacy.treaties[0];
    game.state.month+=pact.until-monthIndex(game.state);
    assert.equal(affiliation(game,target),'敌城');
    assert.equal(marches(game,target)[0].city,source);
  });
}

test('进军按可执行性排序，分别提示缺兵、缺粮',()=>{
  const game=start(), target=city(game,'建业'), a=city(game,'寿春'), b=city(game,'许昌');
  for (const row of marches(game,target)) {
    assert.ok(row.route.name && row.route.tactic);
    assert.equal(row.reason,'');
    game.checkExpedition(row.city.id,target.id,[row.generals[0].id]);
  }
  for (const g of game.generals(a.id)) g.troops=0;
  assert.deepEqual(marches(game,target).map(r=>[r.city.name,r.reason]),[['许昌',''],['寿春','无带兵将']]);
  b.food=0;
  assert.equal(marches(game,target).find(r=>r.city===b).reason,'粮草不足');
});

test('正式合讨邀军后占用另一路名额，读档仍保留阻因',()=>{
  const game=start('刘备'), home=city(game,'江夏'), target=city(game,'襄阳');
  const option=embassyOptions(game,home,'韩玄').find(o=>o.kind==='campaign' && o.p.target==='曹操');
  assert.ok(option.accepted && !option.reason);
  sendEnvoy(game,home,'韩玄',option.key);
  assert.ok(attackRoutes(game,home).has(target.name));
  assert.ok(marchDestinations(game,home).includes(target));
  game.queueExpedition(home.id,target.id,[first(game,home,'battle').id],{food:100,invited:'韩玄'});
  assert.equal(marches(game,target).length,1);
  assert.ok(marches(game,target).every(r=>r.reason.includes('邀军')));
  const loaded=restore(game);
  assert.match(marches(loaded,loaded.city(target.id))[0].reason,/邀军/);
  assert.ok(loaded.expeditionTargets(loaded.city(home.id)).includes(loaded.city(target.id)));
  assert.ok(!marchDestinations(loaded,loaded.city(home.id)).includes(loaded.city(target.id)));
  assert.ok(!attackRoutes(loaded,loaded.city(home.id)).has(target.name));
});

test('未达到综合实力门槛时，侦察前后均不能推荐或手选劝降使者',()=>{
  const game=start('刘备'), home=city(game,'江夏'),target=city(game,'襄阳');
  const draft={type:'induce',cityId:home.id,targetOwner:'曹操',selectedIds:[]};
  const check=()=>{
    const {ranked,hint}=rankOfficerOrder(game,draft);
    assert.ok(ranked.every(r=>!r.available));
    assert.match(orderMetric(game,draft,ranked[0],hint),/未达 60 ∶ 40/);
    const advice=nextOfficer(game,draft,ranked,Infinity,null,()=>{throw Error('城数不足不可推荐');});
    assert.match(advice.reason,/未达 60 ∶ 40/);
    assert.equal(advice.person,undefined);
  };
  check();
  game.recordCityIntel(target);
  check();
  assert.deepEqual(draft.selectedIds,[]);
  assert.equal(game.orders.length,0);
});

test('前线守粮读入本月已确定的自动补兵，同执行后兵力口径一致且不重复计兵',()=>{
  const game=start(), home=city(game,'北平');
  home.food=141;
  assert.equal(foodRisk(game,home).rounds,14);
  home.replenish='strength';
  const before=structuredClone(game.state);
  const preview=foodRisk(game,home);
  assert.equal(preview.reinforcement,1500);
  assert.equal(preview.rounds,6);
  assert.equal(preview.gap,230);
  assert.ok(campaignAgenda(game).some(r=>r.key==='food:'+home.id && r.urgent));
  assert.deepEqual(game.state,before);
  assert.equal(reinforce(game,home),1500);
  const after=foodRisk(game,home);
  for(const field of ['cost','rounds','gap','needed','urgent'])assert.equal(preview[field],after[field]);
});

test('己城筛选：无待命、托管暂停、灾情、前线与缺粮独立判断',()=>{
  const game=start(), rear=city(game,'晋阳'), front=city(game,'襄阳');
  const has=(filter,c)=>citySequence(game,filter).includes(c);
  assert.deepEqual(citySequence(game,'owned'),game.ownedCities());
  assert.ok(has('ready',rear) && has('manual',rear));
  game.setDomesticDelegation(rear.id,true);
  assert.ok(!has('manual',rear));
  rear.domesticDelegation.paused=true;
  assert.ok(has('manual',rear));
  for (const g of game.generals(rear.id)) g.stamina=0;
  assert.ok(!has('ready',rear));
  assert.ok(!has('front',rear) && has('front',front));
  rear.calamity='flood';
  rear.food=game.garrisonFoodConsumption(rear)+1;
  const risk=foodRisk(game,rear);
  assert.ok(risk.shortage && !risk.defense && !risk.urgent);
  assert.equal(risk.gap,game.foodOutlook(rear).needed);
  assert.ok(has('disaster',rear) && has('short',rear));
  front.food=game.foodOutlook(front,0).needed;
  const watch=foodRisk(game,front);
  assert.ok(!watch.shortage && watch.defense && watch.urgent && watch.gap>0);
  assert.ok(has('short',front));
  for (const filter of Object.keys(cityFilters)) {
    const list=citySequence(game,filter);
    assert.deepEqual(list,game.ownedCities().filter(c=>list.includes(c)));
  }
});

test('内政买粮补足缺口，守粮充足时保留半额默认，现钱不足不超买',()=>{
  const game=start(),home=city(game,'晋阳');
  assert.equal(exchangeDefault(game,home,'buy'),21);
  home.food=60;
  assert.equal(exchangeDefault(game,home,'buy'),13);
  assert.equal(exchangeDefault(game,home,'sell'),30);
  home.money=11;
  assert.equal(exchangeDefault(game,home,'buy'),2);
  home.money=0;
  assert.equal(exchangeDefault(game,home,'buy'),0);
});

test('地图调运不预支本城口粮，不给手选物资额外加粮',()=>{
  const game=start(),source=city(game,'邺'),target=city(game,'晋阳'),front=city(game,'襄阳');
  source.food=game.foodOutlook(source,0).needed+7;
  target.food=front.food=0;
  const before=structuredClone(game.state);
  const draft={cityId:source.id,targetId:null,food:0,money:0,troops:0};
  for(const choice of [{money:13},{troops:210},{foodManual:true},{food:6,foodManual:true}]){
    const request={...draft,...choice};
    setTransportTarget(game,request,target);
    setTransportTarget(game,request,front);
    assert.equal(request.food,choice.food??0);
  }
  setTransportTarget(game,draft,target);
  assert.equal(draft.food,7);
  assert.deepEqual(game.state,before);
});

test('押运排序、前线调粮、预览与读档后结算都按研修后的统率',()=>{
  const game=start(),source=city(game,'邺'),target=city(game,'襄阳');
  for(const c of game.ownedCities())c.food=0;
  source.food=10000;
  const escort=first(game,source,'transport');
  escort.leadership=79;
  const route=()=>convoyRoute(game,source.id,target.id,escort);
  const base=route();
  escort.research={command:36};
  const planned=route();
  assert.equal(planned.risk,base.risk-1);
  assert.equal(planned.loss,base.loss-1);
  const draft={type:'transport',cityId:source.id,targetId:target.id};
  const {ranked,hint}=rankOfficerOrder(game,draft);
  assert.equal(ranked[0].general,escort);
  assert.match(orderMetric(game,draft,ranked[0],hint),new RegExp('统 82.*遇劫 '+planned.risk+'%'));
  const column=frontSupplyPlan(game).flatMap(r=>r.columns).find(c=>c.to===target.id);
  assert.equal(column.personId,escort.id);
  assert.equal(column.risk,planned.risk);
  game.action(source.id,'transport',escort.id,{targetId:target.id,food:100,money:0,troops:0});
  const loaded=restore(game);
  assert.deepEqual(loaded.orders[0].convoy,planned);
  loaded.roll=()=>0;
  assert.equal(deliverConvoy(loaded,loaded.orders[0]).lost.food,planned.loss);
});

test('押运候选只含可达己城，按缺口、余粮和可用将给出建议',()=>{
  const game=start(), target=city(game,'晋阳'), source=city(game,'平原');
  target.food=0;
  const rows=donors(game,target);
  assert.ok(rows.length>1);
  for (const row of rows) {
    assert.notEqual(row.city,target);
    assert.deepEqual(row.route,convoyRoute(game,row.city.id,target.id));
    assert.ok(row.amount<=row.city.food && row.amount<=foodRisk(game,target).gap);
    assert.ok(game.foodOutlook(row.city,row.city.food-row.amount).minimum>=1);
  }
  const from=()=>donors(game,target).find(r=>r.city===source);
  const escort=first(game,source,'transport');
  escort.troops=0;
  assert.equal(from().reason,'');
  escort.stamina=0;
  assert.equal(from().reason,'无押运将');
  assert.equal(donors(game,target).at(-1).city,source);
  source.food=0;
  assert.equal(from().reason,'没有存粮');
  assert.equal(from().amount,0);
  for (const c of game.adjacent(target)) c.owner=null;
  assert.deepEqual(donors(game,target),[]);
});

test('腹地押运按在途粮解除断粮，险路押运不抵消前线急务',()=>{
  const game=start(), source=city(game,'邺'), rear=city(game,'晋阳'), front=city(game,'襄阳');
  rear.food=front.food=0;
  const rearGap=foodRisk(game,rear).gap, frontGap=foodRisk(game,front).gap;
  assert.ok(foodRisk(game,rear).urgent && foodRisk(game,front).urgent);
  const safe=ship(game,source,rear,rearGap);
  const exposed=ship(game,source,front,frontGap);
  assert.equal(safe.convoy.risk,0);
  assert.ok(exposed.convoy.risk>0);
  assert.equal(rear.food,0);
  assert.equal(foodRisk(game,rear).gap,0);
  assert.ok(!keys(game).includes('food:'+rear.id));
  const watch=foodRisk(game,front);
  assert.equal(watch.transit,frontGap);
  assert.equal(watch.gap,frontGap);
  assert.equal(watch.additional,0);
  assert.ok(donors(game,front).every(r=>r.amount===0));
  assert.ok(watch.urgent);
  assert.equal(keys(game).filter(k=>k==='food:'+front.id).length,1);
  assert.deepEqual(orderCounts(game),{total:2,due:2,complete:0,convoys:2,marches:0});
});

test('险路已有部分在途时，默认调粮只填未派的部分',()=>{
  const game=start(),source=city(game,'邺'),front=city(game,'襄阳');
  front.food=0;
  const gap=foodRisk(game,front).gap;
  const shipment=ship(game,source,front,gap-13);
  assert.ok(shipment.convoy.risk>0);
  const watch=foodRisk(game,front);
  assert.equal(watch.gap,gap);
  assert.equal(watch.additional,13);
  const offers=donors(game,front);
  assert.equal(offers[0].amount,13);
  assert.ok(offers.every(r=>r.amount<=13));
  const draft={cityId:offers[0].city.id,targetId:null,food:0,money:0,troops:0};
  setTransportTarget(game,draft,front);
  assert.equal(draft.food,13);
});

test('指定国书按 ID 失效：排除过期、非我方、发信方灭亡，保留其他来信',()=>{
  const game=start('刘备'), a=letter(game,'孙权'), b=letter(game,'曹操');
  const list=()=>campaignAgenda(game).filter(r=>r.kind==='letter').map(r=>[r.letter.id,r.urgent]);
  a.until=monthIndex(game.state)+1;
  assert.deepEqual(list(),[[a.id,true],[b.id,false]]);
  game.state.month++;
  assert.deepEqual(list(),[[b.id,false]]);
  assert.throws(()=>answerEnvoy(game,a.id,true),/离去/);
  b.to='孙权';
  assert.deepEqual(list(),[]);
  b.to=game.player;
  for (const c of game.cities) if (c.owner===b.from) c.owner=null;
  assert.deepEqual(list(),[]);
});

test('重点培养只列可修习的待命将，多个节点合并，接令或完成后消失',()=>{
  const game=start('刘备'), home=game.ownedCities()[0];
  const [a,b,c]=game.generals(home.id);
  a.level=b.level=c.level=15;
  for (const g of [a,b]) train(game,home.id,g.id,'focus');
  const studies=()=>campaignAgenda(game).filter(r=>r.kind==='study');
  const focused=()=>assert.deepEqual(studyRoster(game,{focusOnly:true}),studyRoster(game).filter(r=>r.g.focus));
  focused();
  assert.deepEqual(studies().map(r=>r.g.id),[a.id,b.id]);
  game.action(home.id,'scout',b.id,{targetId:city(game,'襄阳').id});
  focused();
  const [row]=studies();
  assert.equal(studies().length,1);
  assert.equal(row.g,a);
  assert.equal(row.urgent,false);
  assert.deepEqual(Object.keys(row.choices),['foundation','mastery']);
  studyOfficer(game,home.id,a.id,row.choices);
  assert.deepEqual(studies(),[]);
  focused();
});

test('有实际托管人选的灾情保留在其他事项，缺粮、暂停、余金不足和手动抢令实时复核',()=>{
  const game=start(),home=city(game,'晋阳');
  home.food=0;home.calamity='flood';home.money=150;
  game.setDomesticDelegation(home.id,true);
  for(const g of game.generals(home.id))g.stamina=4;
  const risk=()=>campaignAgenda(game).find(r=>r.city===home && r.kind==='disaster');
  const plan=()=>game.domesticDelegationPlans().find(p=>p.cityId===home.id);
  const before=structuredClone(game.state);
  assert.equal(risk().urgent,false);
  assert.equal(risk().steward.id,plan().orders.find(o=>o.type==='govern').personId);
  assert.ok(campaignAgenda(game).some(r=>r.city===home && r.kind==='food' && r.urgent));
  assert.deepEqual(game.state,before);
  home.domesticDelegation.paused=true;
  assert.equal(risk().urgent,true);
  home.domesticDelegation.paused=false;
  home.money=149;
  assert.equal(risk().urgent,true);
  home.money=150;
  for(const g of game.generals(home.id))game.orders.push({type:'farm',cityId:home.id,personId:g.id,resolved:true});
  assert.equal(risk().urgent,true);
  assert.equal(plan().untreated,true);
  assert.equal(monthlyInstructions(game).plans[0].cityId,home.id);
});

test('粮荒与灾害各一项，临期来信排在其间；答复、治理、补粮后逐项移除',()=>{
  const game=start(), home=city(game,'晋阳'), mail=letter(game,'孙权');
  home.food=0;
  home.famine=true;
  home.calamity='drought';
  mail.until=monthIndex(game.state)+1;
  const urgent=()=>campaignAgenda(game).filter(r=>r.urgent).map(r=>r.key);
  const food='food:'+home.id, disaster='disaster:'+home.id;
  assert.deepEqual(urgent(),[food,'letter:'+mail.id,disaster]);
  assert.deepEqual(urgent(),[food,'letter:'+mail.id,disaster]);
  answerEnvoy(game,mail.id,false);
  assert.deepEqual(urgent(),[food,disaster]);
  game.action(home.id,'govern',first(game,home,'govern').id);
  assert.deepEqual(urgent(),[food]);
  ship(game,city(game,'平原'),home,foodRisk(game,home).gap);
  assert.deepEqual(urgent(),[]);
  assert.deepEqual(keys(game),[]);
});

test('混合局面反复投影不改存档、命令或随机流；读档重建同一结果',()=>{
  const game=start(), target=city(game,'建业'), depot=city(game,'邺'), rear=city(game,'晋阳');
  const student=first(game,rear,'farm');
  student.level=5;
  train(game,rear.id,student.id,'focus');
  rear.food=0;
  letter(game,'孙权');
  game.action(depot.id,'scout',first(game,depot,'scout').id,{targetId:target.id});
  ship(game,depot,rear,10);
  const source=city(game,'许昌');
  game.queueExpedition(source.id,target.id,[first(game,source,'battle').id],{food:80});
  assert.deepEqual(orderCounts(game),{total:3,complete:1,due:2,marches:1,convoys:1});
  function project(g) {
    return {
      rows:campaignAgenda(g).map(r=>[r.key,r.urgent,r.watch?.gap,r.choices,r.letter?.left]),
      filters:Object.keys(cityFilters).map(f=>citySequence(g,f).map(c=>c.id)),
      cities:g.cities.map(c=>[affiliation(g,c),intelLabel(g,c)]),
      marches:marches(g,g.city(target.id)).map(r=>[r.city.id,r.generals.map(p=>p.id),r.reason,r.route.name]),
      donors:donors(g,g.city(rear.id)).map(r=>[r.city.id,r.route,r.reason,r.spare,r.amount]),
      approval:approval(g)
    };
  }
  const before=structuredClone(game.state);
  const projected=project(game);
  assert.deepEqual(project(game),projected);
  assert.deepEqual(game.state.random,before.random);
  assert.deepEqual(game.state,before);
  const loaded=restore(game);
  assert.deepEqual(project(loaded),projected);
  assert.deepEqual(loaded.state.random,before.random);
  assert.equal(game.roll(10000),loaded.roll(10000));
});

test('月末确认随方案、库存、急务及月份变化，重复查看保持一致',()=>{
  const game=start(), c=city(game,'晋阳'), initial=approval(game);
  assert.equal(approval(game),initial);
  game.setDomesticDelegation(c.id,true);
  assert.ok(game.domesticDelegationPlans().length);
  assert.notEqual(approval(game),initial);
  game.setDomesticDelegation(c.id,false);
  assert.equal(approval(game),initial);
  c.money--;
  assert.notEqual(approval(game),initial);
  c.money++;
  c.calamity='flood';
  assert.notEqual(approval(game),initial);
  delete c.calamity;
  game.state.month++;
  assert.notEqual(approval(game),initial);
});

test('同将同粮改攻另一座城，应重新核定月末确认',()=>{
  const plan=name=>{
    const game=start('刘备'), source=city(game,'江夏');
    game.queueExpedition(source.id,city(game,name).id,[first(game,source,'battle').id],{food:50});
    return approval(game);
  };
  assert.notEqual(plan('襄阳'),plan('庐江'));
});

test('地图把断粮与前线守粮分开标记，不读取未侦察外城的守粮', async()=>{
  const {inscription}=await import('../src/jade/worldLayers.js');
  const g=start('孙权'),home=city(g,'建业'),enemy=city(g,'寿春');
  home.food=150;
  assert.ok(g.nextFoodLedger(home).forecast>0);
  assert.ok(foodRisk(g,home).defense);
  assert.equal(inscription(g,home,'grain').mark,'守150');
  assert.match(inscription(g,home,'grain').text,/前线守粮不足/);
  home.food=0;
  assert.equal(inscription(g,home,'grain').mark,'缺0');
  home.food=4000;
  assert.equal(inscription(g,home,'grain').mark,'4000');
  assert.equal(inscription(g,enemy,'realm').mark,'敌');
  assert.equal(inscription(g,enemy,'ties').mark,'可战');
  assert.equal(inscription(g,enemy,'grain').mark,'？');
  assert.equal(inscription(g,enemy,'grain').defense,false);
});

test('本月政令按人区分已派、托管和待命，补兵宴请另列且参与确认复核',()=>{
  const game=start();
  const c=game.ownedCities().find(c=>game.availableGenerals(c.id).length>=4);
  const [a,b,d,e]=game.availableGenerals(c.id);
  const view=Object.create(game);
  view.ownedCities=()=>[c];
  c.replenish='fair';
  c.troops=1300;
  d.troops=0;
  view.state={...game.state,orders:[
    {type:'battle',cityId:c.id,personIds:[a.id,b.id],personName:a.name+'、'+b.name},
    {type:'farm',cityId:c.id,personId:'rival',ai:true}
  ]};
  const banquet={type:'banquet',personId:e.id,personName:e.name,cost:30};
  const duty={type:'farm',personId:d.id,personName:d.name,cost:50};
  const source=[banquet,duty];
  view.domesticDelegationPlans=()=>[{cityId:c.id,orders:source,cost:80}];
  const preview=monthlyInstructions(view);
  const [p]=preview.plans;
  assert.equal(p.issued.length,1);
  assert.deepEqual(p.orders,[duty]);
  assert.equal(p.cost,50);
  assert.equal(p.banquetCost,30);
  assert.ok(p.idleNames.includes(e.name));
  for(const officer of [a,b,d]) assert.ok(!p.idleNames.includes(officer.name));
  assert.deepEqual(preview.support[0].banquets,[banquet]);
  assert.ok(preview.support[0].troops.some(r=>r.id===d.id));
  assert.equal(source.length,2);
  const key=monthApproval(view,preview,[]);
  c.replenish='off';
  assert.notEqual(monthApproval(view,monthlyInstructions(view),[]),key);
});
