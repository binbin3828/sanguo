import test from 'node:test';
import assert from 'node:assert/strict';
import { recommendMarch } from '../src/game/MarchCouncil.js';
import { realCatalog } from './real-catalog.mjs';
import { GameModel } from '../src/game/GameModel.js';
import { createBattleRun } from '../src/game/BattleSimulation.js';
import { parseImport } from '../src/game/SaveStore.js';
import { perspective } from '../src/game/RivalCouncil.js';
import { assignPolicy, recruitDraft, recruitBudget, levyPerOfficer, resetAdministration } from '../src/game/Governance.js';
import { convoyRoute, deliverConvoy, incomingSupplies } from '../src/game/Convoy.js';
import { admitWounded, recoverySummary, recoverTroops } from '../src/game/Recovery.js';
import { investigateArea, inquiryGain, leads, followLead, searchChances, searchReason } from '../src/game/Discovery.js';
import { discoveryPanel, pursuitPreview } from '../src/jade/DiscoveryPanel.js';
import { edictDevelopment } from '../src/jade/edicts.js';

const catalog=await realCatalog();
const start=(id=2,ruler='曹操')=>new GameModel(catalog,id,ruler,5454);
const city=(game,name)=>game.cities.find(c=>c.name===name);
function reload(game) {
  const snapshot=parseImport(JSON.stringify({format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state:game.state})).state;
  assert.deepEqual(snapshot.random,game.state.random);
  return GameModel.restore(snapshot,catalog);
}

test('经营特色按现任归属即时生效，夏秋收成、季度税额和自然增户只结算一次',()=>{
  const game=start();
  game.state.month=5;
  game.runAI=()=>{};
  const cases=[
    ['南皮',112,100,50],['许昌',108,100,50],['成都',110,100,80],['桂阳',106,106,50],
    ['吴',100,108,50],['徐州',100,110,50],['会稽',100,106,50],['北海',100,105,50],
    ['平原',100,100,100],['武陵',100,100,70]
  ];
  for (const [name,food,gold] of cases) {
    const c=city(game,name);
    c.owner ||= game.player;
    Object.assign(c,{money:1000,food:2000,farming:403,commerce:201,population:30000,populationLimit:50000});
    const before=structuredClone(c);
    assert.equal(game.seasonalHarvest(c,6),food,name);
    assert.equal(game.seasonalHarvest(c,10),food,name);
    assert.equal(game.seasonalHarvest(c,9),0);
    assert.equal(game.seasonalHarvest(c,10,30000),0);
    assert.equal(game.quarterlyTax(c,6),gold,name);
    assert.equal(game.quarterlyTax(c,7),0);
    assert.equal(game.quarterlyTax({...c,money:29999},9),1);
    assert.equal(game.seasonalHarvest({...c,owner:null},6),100);
    assert.equal(game.quarterlyTax({...c,owner:null},6),100);
    assert.deepEqual(c,before);
  }
  const plans=cases.map(([name])=>game.nextFoodLedger(city(game,name)).forecast);
  game.endMonth();
  assert.equal(game.state.month,6);
  for (const [i,[name,,gold,growth]] of cases.entries()) {
    const c=city(game,name);
    assert.equal(c.food,plans[i],name);
    assert.equal(c.money,1000+gold,name);
    assert.equal(c.population,30000+growth,name);
  }
});

test('汉中、寿春、襄阳按月减免驻军粮耗，守军不满一百时不倒贴粮，AI 预估相同',()=>{
  const game=start();
  for (const [name,expected] of [['汉中',88],['寿春',85],['襄阳',92]]) {
    const c=city(game,name);
    c.owner ||= '张鲁';
    const view=perspective(game,c.owner);
    assert.equal(game.garrisonFoodConsumption(c,10099),expected);
    assert.equal(view.garrisonFoodConsumption(c,10099),expected);
    assert.equal(view.garrisonFoodConsumption(c,99),0);
    assert.equal(view.garrisonFoodConsumption(c,100),1);
    assert.equal(view.garrisonFoodConsumption({...c,owner:null},10099),0);
    assert.equal(view.nextFoodLedger(c).upkeep,game.garrisonFoodConsumption(c));
  }
});

test('吴买粮、徐州卖粮单价贯穿最大数量、实扣、回执和导入，不可倒卖套利',()=>{
  for(const [name,direction,unit] of [['吴','buy',4],['徐州','sell',3]]) {
    const game=start(2,name==='吴'?'孙权':'曹操');
    const c=city(game,name), actor=game.generals(c.id)[0];
    const buy=direction==='buy';
    c.money=buy ? 40 : 29970;
    const food=c.food;
    assert.equal(game.grainPrice(c,direction),unit);
    assert.equal(game.exchangeLimit(c,direction),10);
    const before=structuredClone(game.state);
    assert.throws(()=>game.action(c.id,'exchange',actor.id,{direction,amount:11}),buy?/4 金/:/30000/);
    assert.deepEqual(game.state,before);
    const order=game.action(c.id,'exchange',actor.id,{direction,amount:10});
    assert.equal(order.resultDetail.metrics[1].value,10*unit);
    assert.equal(c.food,food+(buy?10:-10));
    assert.equal(c.money,buy?0:30000);
    assert.equal(game.exchangeLimit(c,direction),0);
    const copy=reload(game);
    assert.equal(copy.city(c.id).money,c.money);
    assert.equal(copy.city(c.id).food,c.food);
    assert.equal(copy.grainPrice(copy.city(c.id),direction),unit);
    assert.ok(Math.min(...game.cities.map(c=>game.grainPrice(c,'buy'))) >
      Math.max(...game.cities.map(c=>game.grainPrice(c,'sell'))));
  }
});

test('AI 在吴缺粮且只剩四金时可以买一粮，使用相同城市与武将开销',()=>{
  const game=start();
  const c=city(game,'吴');
  c.money=4;c.food=0;c.troops=1000;
  game.runAI([]);
  const o=game.orders.find(o=>o.type==='exchange' && o.cityId===c.id);
  assert.equal(o?.quantity,1);
  assert.equal(o.owner,'孙权');
  assert.equal(c.money,0);
  assert.equal(c.food,1);
});

test('安定允许换将再征，旧档不刷新已用武将，人口照常增长',()=>{
  const game=start(0,'马腾'), c=city(game,'安定');
  const [a,b]=game.availableGenerals(c.id,'recruit');
  c.drafted=910;
  game.action(c.id,'recruit',a.id,{recruitTotal:910});
  const copy=reload(game), next=copy.city(c.id);
  assert.throws(()=>copy.action(c.id,'recruit',a.id,{recruitTotal:10}));
  copy.action(c.id,'recruit',b.id,{recruitTotal:160});
  assert.deepEqual([next.population,next.money,next.troops],[22969,0,2570]);
  copy.runAI=()=>{};
  for(let month=0;month<12;month++)copy.endMonth();
  assert.equal(next.population,23569);
});

test('小沛动员按将加成，手动委任一致，切换策略不提高上限',()=>{
  const game=start(1,'刘备'), c=city(game,'小沛');
  const [a,b]=game.generals(c.id);
  Object.assign(c,{money:3000,population:20000,loyalty:80,food:8000});
  assert.equal(levyPerOfficer(c),1840);
  assert.equal(levyPerOfficer({...c,domesticDelegation:{enabled:true,policy:'military'}}),1840);
  game.action(c.id,'recruit',a.id,{recruitAmount:1840});
  const copy=reload(game), next=copy.city(c.id);
  assert.throws(()=>copy.action(c.id,'recruit',b.id,{recruitAmount:1850}),/民忠/);
  next.troops=0;
  for(const person of copy.generals(c.id)) person.troops=0;
  assignPolicy(copy,c.id,{recruit:true});
  assert.equal(copy.domesticDelegationPlans().find(p=>p.cityId===c.id).orders[0].amount,1840);
  copy.applyDomesticDelegation();
  assert.equal(next.troops,1840);
  next.owner='曹操';
  resetAdministration(copy,next);
  assert.equal(levyPerOfficer(next),1840);
});

test('下邳治水在防灾预览与实际治理中同增三点，满值和解灾仍按原规则',()=>{
  for(const [before,roll,expected] of [[60,0,64],[60,.99,67],[98,.99,100]]) {
    const game=start(1,'刘备'),c=city(game,'下邳'),actor=game.generals(c.id)[0];
    c.disaster=before;c.calamity='flood';
    const preview=edictDevelopment(game,c,{type:'govern',selectedIds:[actor.id]},'');
    assert.match(preview,before===60?/预计增加 4～7/:/预计增加 2/);
    game.random=()=>roll;
    game.action(c.id,'govern',actor.id);
    assert.equal(c.disaster,expected);
    assert.equal(c.calamity,undefined);
  }
});

test('前线输送只取发运地加成，实际劫损与押送预览、存档路线一致',()=>{
  const game=start(2,'孙权'),source=city(game,'庐江'),target=city(game,'建业');
  const escort=game.generals(source.id)[0];
  escort.leadership=80;
  const planned=convoyRoute(game,source.id,target.id,escort);
  // Compare the same player, treaties, road and escort with no local benefits.
  const baseline=Object.create(game);
  baseline.localBenefit=()=>0;
  const raw=convoyRoute(baseline,source.id,target.id,escort);
  assert.ok(raw.risk>3);
  assert.deepEqual(planned,{road:raw.road,risk:raw.risk-3,loss:raw.loss-6});
  assert.deepEqual(convoyRoute(game,target.id,source.id,escort),convoyRoute(baseline,target.id,source.id,escort));
  const before=target.food;
  game.action(source.id,'transport',escort.id,{targetId:target.id,food:100,money:0,troops:0});
  const copy=reload(game);
  assert.deepEqual(copy.orders[0].convoy,planned);
  assert.equal(incomingSupplies(copy,copy.city(target.id)).uncertain,100);
  copy.roll=()=>planned.risk-1;
  const result=deliverConvoy(copy,copy.orders[0]);
  assert.equal(result.lost.food,planned.loss);
  assert.equal(copy.city(target.id).food,before+100-planned.loss);
  assert.throws(()=>deliverConvoy(copy,copy.orders[0]),/已经结算/);
});

test('邺出使提高招揽系数 12 点，单次判定与忠诚门槛一致',()=>{
  const game=start(0,'韩馥'), home=city(game,'邺');
  const officer=game.generals(home.id)[0];
  const rival={intelligence:game.persuasion(officer),loyalty:60,character:0,equipment:[]};
  assert.equal(game.diplomacyChance(officer,rival,'canvass'),28);
  game.random=()=>.28;
  assert.equal(game.rollDiplomacy(officer,rival,'canvass'),false);
  game.random=()=>.279;
  assert.ok(game.rollDiplomacy(officer,rival,'canvass'));
  rival.loyalty=100;
  assert.equal(game.diplomacyChance(officer,rival,'canvass'),0);
  assert.equal(game.rollDiplomacy(officer,rival,'canvass'),false);
  home.owner='曹操';
  rival.loyalty=60;
  assert.equal(game.diplomacyChance(officer,rival,'canvass'),25);
});

test('洛阳、北海只增加实存人物或宝物线索的权重，不额外抽签，不产生空线索',()=>{
  for (const [name,kind,chance,roll] of [['洛阳','talent',25.9,28],['北海','treasure',37.5,25]]) {
    const game=start(0,name==='洛阳'?'董卓':'孔融'),c=city(game,name),actor=game.generals(c.id)[0];
    const rng=structuredClone(game.state.random);
    assert.equal(searchChances(game,c,actor)[kind==='talent'?1:3],chance);
    const html=discoveryPanel(game,c,{type:'search',selectedIds:[actor.id]});
    assert.match(html,name==='洛阳'?/人物线索 25.9%/:/宝物线索 37.5%/);
    assert.deepEqual(game.state.random,rng);
    const draws=[];
    game.roll=n=>{draws.push(n);return draws.length===1?roll:0;};
    const result=investigateArea(game,c,actor);
    assert.equal(result.detail.status,'lead');
    assert.equal(leads(c)[0].kind,kind);
    assert.equal(draws.length,2);
    assert.match(searchReason(game,c,kind),/暂无新消息/);
    assert.equal(investigateArea(game,c,actor,kind),null);
    assert.equal(draws.length,2);
  }
});

test('武陵、云南、会稽实际追查、进度预估和导入保持一致，改查其他类型不叠加',()=>{
  for(const [id,ruler,name,kind,bonus] of [[2,'金旋','武陵','talent',10],[3,'孟获','云南','talent',6],[0,'董卓','会稽','treasure',10]]) {
    const game=start(id,ruler),c=city(game,name);
    if(!c.owner) {
      const source=city(game,'洛阳'),person=game.generals(source.id)[0];
      source.generals.splice(source.generals.indexOf(person),1);
      c.owner=ruler;person.cityId=c.id;c.generals.push(person);
    }
    const actor=game.generals(c.id)[0];
    const target=kind==='talent'?c.generals.find(p=>p.status==='free'&&!p.owner):c.items.find(i=>!i.found);
    delete target.patron;
    c.inquiries=[{kind,id:target.id,owner:c.owner,name:target.name,progress:0}];
    const lead=leads(c)[0], baseline=Object.create(game);
    baseline.localBenefit=()=>0;
    const gain=inquiryGain(baseline,actor,lead)+bonus;
    assert.equal(inquiryGain(game,actor,lead),gain);
    assert.equal(game.localBenefit(c,kind==='talent'?'treasure':'talent'),0);
    const pending={type:'investigate',targetId:lead.id,selectedIds:[actor.id]};
    assert.equal(pursuitPreview(game,c,pending),'预计 0 → '+gain);
    assert.match(discoveryPanel(game,c,pending),new RegExp('每月另加 '+bonus));
    followLead(game,c,actor,pending);
    assert.equal(lead.progress,gain);
    assert.equal(leads(reload(game).city(c.id))[0].progress,gain);
  }
});

test('零陵战中读档沿用开战时的收治比例，旧战归队 15 人，新战归队 23 人',()=>{
  const game=start(2,'刘度'),home=city(game,'零陵'),target=city(game,'桂阳');
  game.openAttackBattle(home,target,game.battleDefenders(home).slice(0,2),900,0);
  const first=createBattleRun(game);
  first.step();
  for(const legacy of [false,true]) {
    if(legacy)delete game.battle.cityRules;
    const restored=reload(game),run=createBattleRun(restored,first.selectedId);
    while(!run.finished)run.step();
    const wounded=restored.state.lastBattleReport.wounded.find(w=>w.cityId===home.id);
    assert.equal(wounded.count,legacy?15:23);
    assert.equal(wounded.extra,legacy?undefined:8);
    assert.deepEqual(Object.values(restored.city(home.id).recovery),legacy?[5,5,5]:[7,7,9]);
  }
});

test('零陵仅对实际归城的净战损提高收治比例，伤兵按原排期归队，不能重复领取',()=>{
  for(const [winner,retreat,expected] of [['player',false,480],['enemy',true,380],['enemy',false,230]]) {
    const game=start(2,'刘度'),c=city(game,'零陵'),[a,b]=game.generals(c.id);
    const armies={player:[a,b].map(general=>({general,unit:{initialTroops:700,troops:200}})),enemy:[]};
    const [admission]=admitWounded(game,armies,winner,retreat);
    assert.equal(admission.count,expected);
    assert.equal(admission.extra,80);
    const copy=reload(game), next=copy.city(c.id);
    assert.deepEqual(recoverySummary(next,copy.state),{total:expected,due:0});
    const before=next.troops;
    for(let i=0;i<admission.duration;i++) {
      copy.state.month++;
      recoverTroops(next,copy.state);
      assert.equal(recoverTroops(next,copy.state),0);
    }
    assert.equal(next.troops,before+expected);
    assert.equal(next.recovery,undefined);
  }
});

test('经典规则不套用 2.0 城池特色，空城不会预支经营加成',()=>{
  const game=start();
  delete game.state.ruleset;
  assert.equal(game.grainPrice(city(game,'吴'),'buy'),5);
  assert.equal(game.grainPrice(city(game,'徐州'),'sell'),2);
  assert.equal(game.garrisonFoodConsumption(city(game,'汉中'),10000),100);
  for(const c of game.cities){
    assert.equal(game.seasonalHarvest(c,6,0),Math.floor(c.farming/4));
    assert.equal(game.localBenefit(c,'levy'),0);
  }
});

test('四剧本实库小沛按民忠加成，空城不加成',()=>{
  for (const [id,ruler,cash] of [[0,'陶谦',81],[1,'刘备',59],[2,'曹操',69],[3,'曹丕',96]]) {
    const game=start(id,ruler), c=city(game,'小沛');
    const oldQuota=c.loyalty*20,newQuota=Math.floor(c.loyalty*23/10)*10;
    assert.equal(levyPerOfficer({...c,owner:null}),oldQuota);
    if(id>=2) {
      // No occupying governor in the last two scenarios. Test the public
      // limits for a fresh occupation before making any appointments.
      assert.equal(c.owner,null);
      assert.equal(levyPerOfficer(c),oldQuota);
      assert.equal(levyPerOfficer({...c,owner:ruler}),newQuota);
    } else {
      assert.equal(levyPerOfficer(c),newQuota);
      const user=game.generals(c.id)[0];
      const amount=Math.min(c.money*10,newQuota);
      game.action(c.id,'recruit',user.id,{recruitAmount:amount});
      assert.equal(levyPerOfficer(c),newQuota);
      assert.equal(c.money,cash-amount/10);
    }
  }
});

test('旧令的八处发运地重算本地减免，未变路不返航，对向、过路和无主城不叠加',()=>{
  // Saved convoy figures from the previous rules. 190 豫章 has to occupy
  // neutral 柴桑 first, the other seven roads are available from day one.
  const cases=[
    [0,'马腾','安定','天水',12,29,7,29],
    [1,'李傕','河内','长安',17,29,17,17],
    [1,'刘璋','棉竹','梓潼',11,27,11,19],
    [2,'曹操','许昌','濮阳',11,27,7,27],
    [2,'曹操','濮阳','许昌',11,27,8,27],
    [2,'曹操','襄阳','宛城',12,21,9,21],
    [2,'孙权','庐江','建业',15,25,12,19],
    [0,'张邈','豫章','柴桑',14,31,8,31]
  ];
  for(const [id,ruler,from,to,oldRisk,oldLoss,risk,loss] of cases) {
    const game=start(id,ruler),source=city(game,from),target=city(game,to);
    if(from==='豫章') {
      assert.equal(target.owner,null);
      assert.equal(convoyRoute(game,source.id,target.id),null);
      target.owner=ruler;
    }
    const escort=game.generals(source.id)[0], before=target.food;
    const order=game.action(source.id,'transport',escort.id,{targetId:target.id,food:100,money:0,troops:0});
    assert.equal(order.convoy.risk,risk,from);
    assert.equal(order.convoy.loss,loss,from);
    Object.assign(order.convoy,{risk:oldRisk,loss:oldLoss});
    const copy=reload(game);
    assert.deepEqual(copy.orders[0].convoy,order.convoy);
    // Roll exactly on the new safety boundary, or force a raid where
    // the receiving city should see only the reduced loss.
    copy.roll=()=>oldRisk===risk?risk-1:risk;
    const result=deliverConvoy(copy,copy.orders[0]);
    assert.equal(result.status,oldRisk===risk?'warning':'success',from);
    assert.equal(result.lost.food,oldRisk===risk?loss:0,from);
    assert.equal(copy.city(target.id).food,before+100-result.lost.food,from);
    assert.throws(()=>deliverConvoy(copy,copy.orders[0]),/已经结算/);
  }
});

test('190 与 208 实库的城略收支可用原农业、商业、驻军数复核',()=>{
  for(const [id,ruler,harvestXuchang,harvestNanpi,upkeep,tax] of [
    [0,'陶谦',396,728,18,1463],[2,'曹操',571,682,19,1716]
  ]) {
    const game=start(id,ruler);
    assert.equal(game.seasonalHarvest(city(game,'许昌'),6),harvestXuchang);
    assert.equal(game.seasonalHarvest(city(game,'南皮'),10),harvestNanpi);
    assert.equal(game.garrisonFoodConsumption(city(game,'寿春')),upkeep);
    assert.equal(game.quarterlyTax(city(game,'徐州'),3),tax);
  }
});

test('建业、汉中、江夏按预选征兵后可当月分兵出征，征兵者留守',()=>{
  for(const [id,ruler,home,destination,amount] of [[2,'孙权','建业','寿春',1760],[3,'刘禅','汉中','天水',900],[2,'刘备','江夏','庐江',720]]){
    const game=new GameModel(catalog,id,ruler,5901,'standard');
    const c=city(game,home), target=city(game,destination);
    const draft=recruitDraft(game,c);
    const money=c.money;
    assert.equal(recruitBudget(game,draft).total,amount);
    game.issueOrders(c.id,'recruit',draft.selectedIds,draft);
    assert.equal(c.money,money-amount/10);
    game.distributeAll(c.id);
    const plan=recommendMarch(game,c,target);
    assert.ok(plan.ids.length>0,home);
    assert.ok(plan.ids.every(id=>!draft.selectedIds.includes(id)));
    game.queueExpedition(c.id,target.id,plan.ids,{food:plan.food});
  }
});
