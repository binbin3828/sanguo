import {marchReview,marchScout,recommendMarch,marchTargets,supportingMarch} from '../src/game/MarchCouncil.js';
import {battleFoodConsumption} from '../src/game/BattleCore.js';
import {frontSupplyPlan,dispatchFrontSupply,grainWatch,defenseRounds} from '../src/game/FrontSupply.js';
import {tellOrders} from '../src/jade/orderStories.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../src/game/GameModel.js';
import { assignPolicy, automationOn, toggleAutomation, recruitDraft, recruitBudget, toggleRecruit, levyPerOfficer, maxRecruitAmount, troopVacancy, resetAdministration } from '../src/game/Governance.js';
import { convoyRoute, deliverConvoy, incomingSupplies } from '../src/game/Convoy.js';
import { companyRoll, saveCompany } from '../src/game/Companies.js';
import { reinforce, reinforcementPlan } from '../src/game/Reinforcement.js';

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
  game.city(0).generals.push({...game.city(0).generals[0],name:'访客',id:'vis',status:'free',owner:null});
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

test('开垦和招商按各自体力门槛派将，宴请和任务须能一同支付，开发满后不再宴请',()=>{
  for(const [stamina,money,expected] of [[5,100,['farm']],[6,200,['farm']],[7,300,['farm']],
    [4,200,[]],[4,299,[]],[4,300,['banquet','farm']],[0,2000,['banquet','farm']]]){
    const game=fixture(6),city=game.city(0);
    city.generals=game.generals(0);
    city.money=money;
    city.farming=city.farmingLimit-1;
    city.commerce=city.commerceLimit;
    for(const g of city.generals)g.stamina=stamina;
    assignPolicy(game,0,{enabled:true,policy:'balanced'});
    const before=structuredClone(game.state);
    const [p]=game.domesticDelegationPlans();
    assert.deepEqual(p.orders.map(o=>o.type),expected);
    assert.deepEqual(game.state,before);
    if(expected.length===2)assert.equal(p.orders[0].personId,p.orders[1].personId);
    game.applyDomesticDelegation();
    assert.equal(city.money,p.balance);
    assert.ok(city.money>=Math.ceil(money/2));
    assert.equal(city.farming,city.farmingLimit-Number(!expected.length));
  }
});

test('只有明确授权的寻访方针优先为指定方向恢复体力，仍给城库留钱',()=>{
  for(const treasures of [true,false]){
    const game=fixture(1),city=game.city(0);
    city.money=200;
    city.items=[{id:'fruit',name:'智力果',found:false}];
    city.generals[0].stamina=6;
    assignPolicy(game,0,{enabled:true,policy:'talent',treasures});
    const [plan]=game.domesticDelegationPlans();
    assert.deepEqual(plan.orders.map(o=>o.type),['banquet','search']);
    assert.equal(plan.orders[1].direction,treasures?'treasure':'talent');
    assert.equal(plan.balance,100);
    city.money=100;
    assert.deepEqual(game.domesticDelegationPlans()[0].orders.map(o=>o.type),['farm']);
  }
});

test('追查锁定本城真实目标，手动已派则不重复，交涉能力影响访贤人选',()=>{
  const game=fixture();
  const city=game.city(0);
  city.items.push({name:'赤兔',id:'horse',found:false,treasureLeads:{刘备:'heard'}});
  assignPolicy(game,0,{enabled:true,policy:'talent'});
  const [investigate,search]=game.domesticDelegationPlans()[0].orders;
  assert.equal(investigate.type,'investigate');
  assert.equal(investigate.personId,'甲');
  assert.equal(investigate.targetId,'horse');
  assert.equal(search.personId,'乙');
  game.action(0,'investigate','乙',{targetId:'horse'});
  assignPolicy(game,0,{treasures:true});
  const remaining=game.domesticDelegationPlans()[0].orders;
  assert.ok(remaining.some(o=>o.personId==='甲'));
  assert.equal(remaining.filter(o=>o.type==='search').length,0);
  assert.ok(remaining.every(o=>o.personId!=='乙' && ['farm','trade'].includes(o.type)));
  assert.equal(search.direction,'talent');
});

test('优先寻宝给最后一名待命武将留出寻访，救灾、缺粮、安民和已有追查仍优先',()=>{
  const cases=[
    {expected:'search'},
    {expected:'search', city:{disaster:100}},
    {expected:'govern', city:{calamity:'flood'}},
    {expected:'farm', city:{food:0,troops:12000}},
    {expected:'patrol', city:{loyalty:45}},
    {expected:'investigate', onLead:true},
    {expected:'govern', treasures:false},
    {expected:'govern', noTreasure:true}
  ];
  for(const {expected,city:overrides,onLead,treasures=true,noTreasure} of cases) {
    const game=fixture(1);
    const city=game.city(0);
    Object.assign(city,{disaster:35},overrides);
    game.state.goods=[{name:'的卢',type:'装备'},{name:'快航',type:'装备'}];
    if(!noTreasure) city.items.push({name:'的卢',id:'dilu',found:false},{name:'快航',id:'sail',found:false});
    if(onLead) city.inquiries=[{kind:'treasure',id:'dilu',name:'的卢',owner:game.player,progress:25}];
    assignPolicy(game,0,{enabled:true,policy:'talent',treasures,recruit:true});
    const snapshot=JSON.stringify(game.state);
    const [plan]=game.domesticDelegationPlans();
    assert.equal(JSON.stringify(game.state),snapshot);
    assert.deepEqual(plan.orders.map(order=>order.type),[expected]);
    if(expected==='search') assert.equal(plan.orders[0].direction,'treasure');
    if(expected==='investigate') assert.equal(plan.orders[0].targetId,'dilu');
    const world=game.endMonth();
    assert.deepEqual(world.reports.filter(report=>report.cityId===0).map(report=>report.type),[expected]);
  }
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
  assert.equal(copy.city(0).troops,0);
  assert.equal(copy.totalTroops(copy.city(0)),total+plan.orders[0].amount);
  assert.equal(copy.city(0).money,stock-plan.cost+50);
  assert.equal(copy.city(0).drafted,undefined);
});

test('征兵按将限制，批量超额原子拒绝，手动先扣，按整十补缺',()=>{
  const game=fixture();
  const city=game.city(0);
  city.population=5000;
  city.drafted=200;
  assert.throws(()=>game.issueOrders(0,'recruit',['甲','乙'],{recruitAmount:1610}),/民忠上限/);
  assert.deepEqual([city.troops,city.money,game.orders.length],[400,2000,0]);
  game.action(0,'recruit','甲',{recruitAmount:60});
  assert.equal(GameModel.restore(game.state).availableGenerals(0,'recruit').length,2);
  assignPolicy(game,0,{recruit:true});
  assert.equal(game.domesticDelegationPlans()[0].orders[0].amount,1600);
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

test('旧档自动取消指定太守，君主优先，调离后由在城智者代理',()=>{
  const game=fixture();
  const city=game.city(0);
  city.generals[1].leadership=98;
  city.domesticDelegation={enabled:true,governor:'person:乙'};
  city.governor='乙';
  const quota=levyPerOfficer(city);
  const loaded=GameModel.restore(game.state);
  const home=loaded.city(0);
  assert.equal(home.governor,'甲');
  assert.equal(home.domesticDelegation.governor,undefined);
  assert.equal(levyPerOfficer(home),quota);
  const ruler=home.generals[2];
  ruler.name=home.owner;
  loaded.updateGovernors();
  assert.equal(home.governor,home.owner);
  loaded.adjacent=c=>c.id===0?[loaded.city(1)]:[];
  loaded.action(0,'move',ruler.id,{targetId:1});
  assert.equal(home.governor,'甲');
  loaded.runAI=()=>{};
  loaded.endMonth();
  assert.equal(loaded.city(1).governor,home.owner);
});

test('编队实名与顺序随档，离城和体力不足不自动补位，守城只看可战人员',()=>{
  const game=fixture(4);
  const city=game.city(0);
  saveCompany(game,city,'river',['丙','乙','甲'],'guard');
  assignPolicy(game,0,{replenish:'company',company:'river'});
  assert.equal(reinforcementPlan(game,city)[0].person.name,'甲');
  const restored=GameModel.restore(game.state);
  const home=restored.city(0);
  home.generals[1].stamina=19;
  restored.action(0,'search','甲');
  const roll=companyRoll(restored,home,'river');
  assert.deepEqual(roll.selectedIds,['丙']);
  assert.deepEqual(roll.absent.map(p=>p.reason),['体力不足','已接令']);
  assert.equal(roll.reserves[0].name,'丁');
  assert.deepEqual(companyRoll(restored,home,'river',true).selectedIds,['丙','乙','甲']);
  assert.equal(roll.tactic,'guard');
  assert.throws(()=>saveCompany(restored,home,'main',['乙']),/无法到阵/);
  restored.state.companies.river.members.push({name:'甲',id:'甲'});
  assert.throws(()=>GameModel.restore(restored.state),/编队/);
});

test('普通政令扣五体力，休整与参战恢复不同，宴请上限四十',()=>{
  const game=fixture();
  const [a,b,c]=game.generals(0);
  for(const p of [a,b,c])p.stamina=30;
  c.foughtThisMonth=true;
  game.action(0,'farm','甲');
  assert.equal(a.stamina,25);
  game.endMonth();
  assert.deepEqual([a.stamina,b.stamina,c.stamina],[33,50,38]);
  game.treatGeneral(0,b.id);
  assert.equal(b.stamina,90);
});

test('远征两军同样预付兵粮体力，失效只退一次物资，禁止越额发令',()=>{
  const game=fixture();
  const home=game.city(0), target=game.city(2);
  const general=home.generals[0];
  home.owner='曹操';
  for(const p of home.generals)p.owner=home.owner;
  const food=home.food;
  const order=game.orderExpedition(home,target,[general],150);
  assert.equal(home.food,food-150);
  assert.equal(general.stamina,80);
  assert.throws(()=>game.orderExpedition(home,target,[general],100),/不足/);
  general.troops=0;
  game.resolveOrders([]);
  game.resolveOrders([]);
  assert.equal(home.food,food);
  assert.ok(order.resolved);
});

test('运粮单独授权，限安全道路和真实缺口，多源不重复补足，风险升高自动暂停',()=>{
  const game=fixture(3);
  const orig=game.city(0), target=game.city(1);
  const other=game.city(2);
  other.owner=orig.owner;
  const officer=orig.generals.pop();
  officer.cityId=2;
  other.generals=[officer];
  game.adjacent=c=>c.id===1?[orig,other]:[target];
  target.food=2;
  target.troops=1000;
  const needed=game.foodOutlook(target).needed;
  assert.ok(needed>0);
  assignPolicy(game,0,{routeId:1});
  assignPolicy(game,2,{routeId:1});
  const before=orig.food;
  const plans=game.domesticDelegationPlans();
  assert.equal(plans[0].orders[0].food,needed);
  assert.equal(plans[1].orders.length,0);
  assert.equal(orig.food,before);
  other.owner='曹操';
  assert.equal(game.domesticDelegationPlans()[0].orders.length,0);
  other.owner=orig.owner;
  game.applyDomesticDelegation();
  assert.equal(orig.food,before-needed);
  game.resolveOrders([]);
  assert.equal(target.food,2+needed);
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

function frontier(){
  const game=fixture();
  game.adjacent=c=>c.id===0?[game.city(1)]:c.id===1?[game.city(0),game.city(2)]:[game.city(1)];
  game.city(1).food=5;
  game.city(1).generals=[{...game.city(0).generals[0],cityId:1,name:'将',id:'将',troops:4000}];
  game.city(0).generals[1].leadership=95;
  return game;
}

test('前线筹粮只预览，指定安全线仍不走险道，确认后占用真实武将和资源',()=>{
  const game=frontier();
  assignPolicy(game,0,{routeId:1});
  assert.equal(frontSupplyPlan(game)[0].columns.length,0);
  assert.equal(game.domesticDelegationPlans()[0].orders.length,0);
  assignPolicy(game,0,{routeId:null});
  const before=JSON.stringify(game.state);
  const [f]=frontSupplyPlan(game),[c]=f.columns;
  assert.equal(JSON.stringify(game.state),before);
  assert.equal(c.person,'乙');
  assert.equal(f.reserve,31*24+1);
  assert.equal(c.food,f.need);
  assert.ok(c.risk>0);
  dispatchFrontSupply(game,[c]);
  assert.equal(game.city(0).food,3000-c.food);
  assert.equal(game.city(1).food,5);
  assert.equal(game.city(0).generals[1].stamina,92);
  assert.equal(game.orderFor('乙').type,'transport');
  assert.equal(frontSupplyPlan(game)[0].need,0);
  assert.throws(()=>dispatchFrontSupply(game,[c]),/变化/);
  assert.equal(game.orders.length,1);
  assert.deepEqual(GameModel.restore(game.state).orders[0].convoy,game.orders[0].convoy);
  game.random=()=>0;
  const reports=game.resolveOrders([]);
  assert.equal(game.city(1).food,5+c.food-Math.floor(c.food*c.loss/100));
  assert.equal(reports[0].resultDetail.status,'warning');
  assert.match(tellOrders(reports,game,()=> '输送')[0][0].line,/遇劫/);
});

test('筹粮排除灾城、暂停、追查者和已接令者，保留腹地自身口粮',()=>{
  const game=frontier(),city=game.city(0);
  const plan=()=>frontSupplyPlan(game)[0].columns;
  city.famine=true;
  assert.equal(plan().length,0);
  delete city.famine;
  assignPolicy(game,0,{paused:true});
  assert.equal(plan().length,0);
  assignPolicy(game,0,{paused:false});
  city.tracking={actor:'乙'};
  game.action(0,'farm','甲');
  assert.equal(plan()[0].person,'丙');
  city.food=100;
  const [offer]=plan();
  assert.ok(offer.food<=50);
  assert.ok(game.foodOutlook(city,city.food-offer.food).minimum>game.garrisonFoodConsumption(city));
  city.food=1;
  assert.equal(plan().length,0);
});

test('多城调运整批复核，过期、重复、改量均不扣资源，正常到货合报',()=>{
  const game=frontier();
  const second=structuredClone(game.city(0));
  second.id=3;second.name='棉竹';second.food=600;
  second.generals=[{...second.generals[0],id:'丁',name:'丁',cityId:3}];
  game.city(0).food=800;
  game.cities.push(second);
  game.adjacent=c=>c.id===1?[0,2,3].map(i=>game.city(i)):[game.city(1)];
  const cols=frontSupplyPlan(game)[0].columns;
  assert.equal(cols.length,2);
  const before=JSON.stringify(game.state);
  for(const selection of [[...cols,cols[0]],[cols[0],{...cols[1],food:5000}]]){
    assert.throws(()=>dispatchFrontSupply(game,selection),/变化/);
    assert.equal(JSON.stringify(game.state),before);
  }
  second.famine=true;
  assert.throws(()=>dispatchFrontSupply(game,cols),/变化/);
  assert.equal(game.orders.length,0);
  delete second.famine;
  dispatchFrontSupply(game,cols);
  game.random=()=>0.99;
  const results=game.resolveOrders([]);
  assert.equal(results.length,2);
  const stories=tellOrders(results,game,()=> '输送');
  assert.equal(stories.length,1);
  assert.match(stories[0][0].line,/700 粮/);
  assert.equal(game.city(1).food,705);
});

test('在途粮抵扣筹粮缺口但不预付，重复打开不再要求同一笔粮',()=>{
  const game=frontier();
  const gap=frontSupplyPlan(game)[0].need;
  game.action(0,'transport','甲',{targetId:1,food:150,money:0,troops:0});
  const [front]=frontSupplyPlan(game);
  assert.equal(front.need,gap-150);
  assert.equal(front.stock,5);
  assert.equal(front.transit,150);
  assert.equal(front.columns.length,0);
  assert.equal(front.garrison+front.reserve,front.need+front.stock+front.transit);
});

test('前线筹粮不在战中、月结、终局和旧规则下发令，无通路不借用敌城',()=>{
  const game=frontier();
  const chosen=frontSupplyPlan(game)[0].columns;
  for(const key of ['battle','pendingMonth','winner','succession']){
    game.state[key]={};
    assert.deepEqual(frontSupplyPlan(game),[]);
    assert.throws(()=>dispatchFrontSupply(game,chosen),/变化/);
    delete game.state[key];
  }
  game.adjacent=c=>c.id===1?[game.city(2)]:[];
  assert.equal(frontSupplyPlan(game)[0].columns.length,0);
  game.state.ruleset='classic';
  assert.deepEqual(frontSupplyPlan(game),[]);
  assert.equal(game.orders.length,0);
});

test('供粮城仅派一队，多路同时确认后不会把途中遇劫合入平安回报',()=>{
  const game=frontier();
  const normal={type:'transport',destinationId:1,personName:'甲',resultDetail:{frontSupply:true,status:'success',arrived:240}};
  const raided={...normal,resultDetail:{frontSupply:true,status:'warning',arrived:70,summary:'途中遇劫，损失 30 粮。'}};
  const scenes=tellOrders([normal,raided,normal],game,()=> '输送');
  assert.equal(scenes.length,2);
  assert.match(scenes[0][0].line,/480 粮/);
  assert.match(scenes[1][0].line,/损失 30 粮/);
});

function campaign(count=3) {
  const g=fixture(count);
  g.adjacent=c=>c.id===2?[g.city(0),g.city(1)]:[g.city(2)];
  return g;
}

test('出征参谋只读已知情报，侦报隔月提示、易主失效',()=>{
  const g=campaign(),c=g.city(0),t=g.city(2);
  const before=JSON.stringify(g.state),plan=recommendMarch(g,c,t);
  assert.equal(JSON.stringify(g.state),before);
  assert.equal(plan.review.intel,null);
  t.troops=18000;
  t.food=1;
  assert.deepEqual(recommendMarch(g,c,t),plan);
  const scout=marchScout(g,c,t,plan.ids);
  assert.ok(scout && !plan.ids.includes(scout.id));
  g.action(0,'scout',scout.id,{targetId:2});
  assert.equal(marchScout(g,c,t,[]),undefined);
  t.troops=10;
  const review=()=>marchReview(g,c,t,plan.ids);
  assert.equal(review().intel.totalTroops,18000);
  assert.ok(review().risks.includes('兵力居劣'));
  g.state.month++;
  assert.ok(review().risks.includes('侦报已过月'));
  assert.ok(!review().risks.includes('兵力居劣'));
  t.owner='孙权';
  assert.equal(review().intel,null);
});

test('出征参谋为孤城多留兵，后备兵不抵守军，仍允许手动倾巢出击',()=>{
  const g=campaign(8),c=g.city(0),t=g.city(2);
  assert.equal(recommendMarch(g,c,t).review.keep,120);
  g.city(1).owner='孙权';
  const plan=recommendMarch(g,c,t);
  assert.equal(plan.review.keep,200);
  assert.equal(plan.review.remaining,2);
  assert.equal(plan.ids.length,6);
  const ids=g.generals(0).map(p=>p.id);
  const review=marchReview(g,c,t,ids,c.food);
  assert.equal(review.home,0);
  assert.ok(review.risks.includes('无人守城'));
  assert.ok(review.risks.includes('本城恐断粮'));
  assert.equal(g.queueExpedition(0,2,ids,{food:c.food}).personIds.length,8);
});

test('合围按两路兵力合计耗粮，扣除友军已带粮草，已出征者不计留守',()=>{
  const g=campaign(),c=g.city(0),t=g.city(2);
  g.city(1).generals.push({...g.generals(0)[0],name:'援',id:'援',cityId:1,troops:700});
  g.queueExpedition(1,2,['援'],{food:100});
  const plan=recommendMarch(g,c,t);
  assert.equal(plan.review.combined,900);
  assert.equal(plan.food,30*battleFoodConsumption(900)+1-100);
  assert.equal(plan.review.rounds,30);
  assert.equal(plan.review.joined,true);
  g.queueExpedition(0,2,plan.ids,{food:plan.food});
  assert.equal(marchReview(g,c,t,[],1).home,100);
  assert.match(recommendMarch(g,c,t).reason,/分兵/);
});

test('出征默认携带三十回合军粮，库存不足时按现有量，手动选择不被覆盖',()=>{
  const g=campaign(),c=g.city(0),t=g.city(2);
  const ids=['甲','乙'];
  const full=30*battleFoodConsumption(200)+1;
  c.food=full;
  assert.equal(marchReview(g,c,t,ids).suggested,full);
  assert.equal(recommendMarch(g,c,t).food,full);
  const cost=battleFoodConsumption(200);
  for(const days of [13,14,20,29,30]){
    c.food=days*cost;
    const review=marchReview(g,c,t,ids);
    assert.equal(review.rounds,days);
    assert.equal(review.risks.includes('军粮偏少'),days<14);
    assert.equal(review.risks.includes('军粮不足 30 回合'),days>=14 && days<30);
    assert.equal(review.suggested,c.food);
  }
  c.food=47;
  const low=marchReview(g,c,t,ids);
  assert.equal(low.suggested,47);
  assert.ok(low.risks.includes('本城恐断粮'));
  assert.equal(marchReview(g,c,t,ids,14).rounds,2);
  c.food=0;
  assert.equal(marchReview(g,c,t,ids).suggested,0);
});

test('缺粮时提醒，不自动抽空粮仓，无主城只派轻兵',()=>{
  const g=campaign(),c=g.city(0),t=g.city(2);
  c.food=1;
  assert.match(recommendMarch(g,c,t).reason,/补粮/);
  assert.ok(marchReview(g,c,t,['甲'],1).risks.includes('军粮偏少'));
  c.food=3000;
  g.generals(0)[1].troops=25;
  t.owner=null;
  assert.deepEqual(recommendMarch(g,c,t).ids,['乙']);
  assert.equal(marchScout(g,c,t,[]),undefined);
});

function pincer(){
  const g=campaign(4),city=g.city(0),target=g.city(2);
  const ally=g.city(1);
  ally.generals=g.generals(0).map(p=>({...p,id:'援'+p.id,name:'援'+p.name,cityId:1}));
  target.troops=500;
  return {g,city,target,ally};
}

test('选城参谋不探查敌城库存，过月不作强弱判断，侦报确认后才建议合围',()=>{
  const {g,city,target,ally}=pincer();
  const choice=()=>marchTargets(g,city)[0];
  const first=choice();
  assert.equal(first.action,'scout');
  target.troops=12000;
  target.food=10;
  assert.equal(choice().label,first.label);
  assert.equal(choice().intel,null);
  target.troops=500;
  g.recordCityIntel(target);
  target.troops=10000;
  const {action,support,plan}=choice();
  assert.equal(action,'joint');
  assert.equal(support.source,ally);
  assert.equal(support.troops,600);
  assert.equal(support.food+plan.food,30*battleFoodConsumption(600)+1);
  g.state.month++;
  assert.equal(choice().action,'scout');
  g.recordCityIntel(target);
  assert.equal(choice().action,'hold');
  g.state.month++;
  assert.equal(choice().label,'旧报兵多');
  g.state.month+=2;
  assert.equal(choice().action,'scout');
  target.owner='孙权';
  assert.equal(choice().intel,null);
  ally.food=1;
  assert.equal(choice().support,null);
});

test('确认合围先复核两城，第二路缺粮或重复出发时第一路不扣令、不扣粮',()=>{
  const {g,city,target,ally}=pincer();
  const {plan,support}=marchTargets(g,city)[0];
  const a={cityId:city.id,ids:plan.ids,food:plan.food,money:20,delegate:true};
  const b={cityId:ally.id,ids:support.ids,food:support.food,delegate:true};
  const before=JSON.stringify(g.state);
  assert.throws(()=>g.queueJointExpedition(2,a,{...b,food:ally.food+1}),/粮食/);
  assert.throws(()=>g.queueJointExpedition(2,a,a),/不同/);
  assert.throws(()=>g.queueJointExpedition(2,a,{...b,ids:['离队']}),/无法出征/);
  assert.equal(JSON.stringify(g.state),before);
  g.queueJointExpedition(2,a,b);
  assert.equal(g.orders.length,2);
  assert.equal(city.food+ally.food,6000-plan.food-support.food);
  assert.equal(city.money,1980);
  assert.ok(g.orders.every(o=>o.delegate && o.targetId===2));
  assert.equal(g.battleDefenders(city).length,1);
  assert.equal(g.battleDefenders(ally).length,1);
  assert.equal(supportingMarch(g,city,target,recommendMarch(g,city,target)),null);
  const paid=JSON.stringify(g.state);
  assert.throws(()=>g.queueJointExpedition(2,a,b));
  assert.equal(JSON.stringify(g.state),paid);
});

test('空城带足初期防守粮，已有进驻令时不重复建议，敌情明确后减少不必要的出兵',()=>{
  const {g,city,target}=pincer();
  target.owner=null;
  const row=marchTargets(g,city)[0];
  assert.equal(row.action,'occupy');
  assert.equal(row.support,null);
  assert.ok(row.plan.food>=14*battleFoodConsumption(100)+1);
  assert.ok(marchReview(g,city,target,row.plan.ids,10).risks.includes('进驻粮少'));
  g.queueExpedition(0,2,row.plan.ids,{food:row.plan.food});
  assert.equal(marchTargets(g,g.city(1))[0].action,'hold');
  const other=campaign(8);
  for(const p of other.generals(0))p.troops=1200;
  other.recordCityIntel(other.city(2));
  const pick=marchTargets(other,other.city(0))[0];
  assert.equal(pick.action,'attack');
  assert.equal(pick.plan.ids.length,2);
});

function twoFronts(){
  const g=frontier();
  g.adjacent=c=>g.cities.filter(other=>other!==c);
  return g;
}

test('前线互济只补急缺，不靠在途粮转手，送出后保留一月口粮和出战粮',()=>{
  const g=twoFronts(),city=g.city(0),target=g.city(1);
  const before=JSON.stringify(g.state);
  const [request]=frontSupplyPlan(g);
  assert.equal(JSON.stringify(g.state),before);
  const [c]=request.columns;
  assert.equal(c.front,true);
  assert.equal(request.isolated,false);
  assert.equal(c.food,request.relief);
  assert.equal(c.food+target.food,request.garrison+request.cost*defenseRounds);
  assert.ok(c.food<=Math.floor(city.food/3));
  assert.ok(g.foodOutlook(city,city.food-c.food).minimum>grainWatch(g,city).reserve+g.garrisonFoodConsumption(city));
  dispatchFrontSupply(g,[c]);
  assert.equal(g.orders.length,1);
  assert.equal(target.food,5);
  const next=frontSupplyPlan(g).find(f=>f.id===target.id);
  assert.equal(next.relief,0);
  assert.equal(next.urgent,true);
  assert.equal(next.rounds,0);
  assert.equal(frontSupplyPlan(g).flatMap(f=>f.columns).length,0);
  assert.throws(()=>dispatchFrontSupply(g,[c]),/变化/);
  g.random=()=>0.99;
  g.resolveOrders([]);
  assert.equal(target.food,5+c.food);
  assert.equal(grainWatch(g,target).urgent,false);
});

test('前线只出三分之一，留守不足、非急缺、无令或路线改变时不派粮',()=>{
  const g=twoFronts(),city=g.city(0),target=g.city(1);
  const plan=()=>frontSupplyPlan(g).flatMap(f=>f.columns);
  city.food=900;
  assert.equal(plan()[0].food,300);
  target.food=500;
  assert.ok(grainWatch(g,target).need>0);
  assert.equal(plan().length,0);
  target.food=5;
  const chosen=plan();
  city.food=180;
  assert.equal(plan().length,0);
  assert.throws(()=>dispatchFrontSupply(g,chosen),/变化/);
  city.food=900;
  for(const p of g.generals(0))p.stamina=0;
  assert.equal(plan().length,0);
  for(const p of g.generals(0))p.stamina=100;
  g.adjacent=c=>c.id===2?[city,target]:[g.city(2)];
  assert.equal(plan().length,0);
  assert.throws(()=>dispatchFrontSupply(g,chosen),/变化/);
  assert.equal(g.orders.length,0);
});

test('后方能补足缺口时不抽调前线，后方不足才补差额',()=>{
  const g=twoFronts(),rear=structuredClone(g.city(0));
  rear.id=3;rear.name='后方';
  rear.generals=[{...rear.generals[0],name:'押',id:'押',cityId:3}];
  g.cities.push(rear);
  g.adjacent=c=>c===rear?[g.city(1)]:g.cities.filter(t=>t!==c && (t!==rear || c.id===1));
  const offers=()=>frontSupplyPlan(g).find(f=>f.id===1);
  assert.deepEqual(offers().columns.map(c=>c.from),[3]);
  rear.food=400;
  const request=offers();
  assert.deepEqual(request.columns.map(c=>c.from),[3,0]);
  assert.equal(request.columns.reduce((s,c)=>s+c.food,0),request.relief);
  dispatchFrontSupply(g,request.columns);
  assert.equal(g.orders.length,2);
});

test('孤城口粮未断仍提示守城粮，十四回合边界留一粮，空城不虚报战耗',()=>{
  const g=frontier(),city=g.city(1);
  g.adjacent=()=>[g.city(2)];
  const watch=()=>grainWatch(g,city);
  city.food=31*defenseRounds;
  assert.equal(watch().isolated,true);
  assert.equal(watch().needed,0);
  assert.equal(watch().shortDefense,true);
  assert.equal(watch().rounds,13);
  city.food++;
  assert.equal(watch().urgent,false);
  city.food=59;
  assert.equal(watch().rounds,1);
  assert.equal(watch().firstShortage,3);
  city.generals[0].troops=0;
  assert.equal(watch().rounds,null);
  assert.equal(watch().urgent,false);
  city.food=1;
  assert.equal(watch().urgent,true);
  assert.equal(watch().firstShortage,2);
});

test('征兵量不超过单将上限时只用首将，额外武将保留体力和政令',()=>{
  for(const [population,amount] of [[16250,650],[32500,1300]])for(const ids of [['甲'],['甲','乙'],['甲','乙','丙']]){
    const g=fixture(),c=g.city(0);
    c.population=population;
    const orders=g.issueOrders(0,'recruit',ids,{recruitTotal:amount});
    assert.deepEqual(orders.map(o=>[o.amount,o.cost]),[[amount,amount/10]]);
    assert.deepEqual([c.troops,c.money],[400+amount,2000-amount/10]);
    assert.deepEqual(c.generals.filter(p=>p.status==='active').map(p=>p.stamina),[88,100,100]);
    assert.deepEqual(new Set(g.availableGenerals(0,'farm').map(p=>p.id)),new Set(['乙','丙']));
  }
});

test('单将上限 1600，超过才占用第二道政令',()=>{
  for(const [total,shares] of [[1600,[1600]],[1610,[810,800]],[1840,[920,920]]]){
    const g=fixture();
    const orders=g.issueOrders(0,'recruit',['甲','乙','丙'],{recruitTotal:total});
    assert.deepEqual(orders.map(o=>o.amount),shares);
    assert.equal(g.city(0).money,2000-total/10);
  }
});

test('总数征兵遵守金币、单将民忠和最低份额，拒绝时不扣钱兵',()=>{
  const g=fixture(),c=g.city(0),ids=['甲','乙'];
  c.money=65;
  assert.equal(maxRecruitAmount(c,2),650);
  for(const recruitTotal of [0,655,660]){
    assert.throws(()=>g.issueOrders(0,'recruit',ids,{recruitTotal}));
  }
  assert.deepEqual([c.money,c.troops,g.orders.length],[65,400,0]);
  c.money=2000;
  assert.equal(maxRecruitAmount(c,1),1600);
  assert.equal(maxRecruitAmount(c,2),3200);
  assert.throws(()=>g.issueOrders(0,'recruit',['甲'],{recruitTotal:1610}));
  assert.deepEqual(g.issueOrders(0,'recruit',ids,{recruitTotal:10}).map(o=>o.amount),[10]);
});

test('立即与月末自动补兵按驻城综合战力降序，兼容旧模式',()=>{
  const game=fixture(5), city=game.city(0);
  const stats=[[80,90,90,2],[80,90,90,3],[80,90,91,1],[80,91,50,1],[81,50,50,1]];
  game.generals(0).forEach((p,i)=>{
    const [leadership,force,intelligence,level]=stats[i];
    Object.assign(p,{leadership,force,intelligence,level});
    p.troops=game.maxTroops(p)-10;
  });
  city.troops=43;
  const expected=[['乙',10],['甲',10],['丙',10],['丁',10],['戊',3]];
  const amounts=rows=>rows.map(r=>[r.person.name,r.amount]);
  assert.deepEqual(amounts(game.distributionPlan(0).rows),expected);
  assert.deepEqual(reinforcementPlan(game,city),[]);
  for(const mode of ['strength','company','focus','fair']){
    city.replenish=mode;
    assert.deepEqual(amounts(reinforcementPlan(game,city)),expected);
  }
  const other=GameModel.restore(structuredClone(game.state));
  assert.equal(reinforce(game,city),43);
  assert.equal(other.distributeAll(0).assigned,43);
  assert.deepEqual(game.generals(0).map(p=>p.troops),other.generals(0).map(p=>p.troops));
});

test('地图托管开关关闭后跨月保留策略，读档恢复原有军务和粮道',()=>{
  const game=fixture(), city=game.city(0);
  toggleAutomation(game,city);
  assert.equal(city.domesticDelegation.policy,'balanced');
  assignPolicy(game,0,{enabled:false,policy:'talent',recruit:true,replenish:'strength',
    routeId:1,targetFood:2700,reserveFood:600,allowRisk:true});
  toggleAutomation(game,city);
  assert.equal(automationOn(city),false);
  game.endMonth();
  const copy=GameModel.restore(game.state), home=copy.city(0);
  assert.equal(automationOn(home),false);
  toggleAutomation(copy,home);
  assert.equal(automationOn(home),true);
  assert.equal(home.replenish,'strength');
  assert.equal(home.domesticDelegation.enabled,false);
  assert.equal(home.domesticDelegation.recruit,true);
  assert.equal(home.domesticDelegation.routeId,1);
  assert.equal(home.domesticDelegation.targetFood,2700);
  assert.equal(home.domesticDelegation.reserveFood,600);
  assert.equal(home.domesticDelegation.allowRisk,true);
});

test('本月暂停不撤销本城授权，跨月自动恢复内政和军务',()=>{
  const game=fixture(), city=game.city(0);
  assignPolicy(game,0,{enabled:true,policy:'frontier',recruit:true,replenish:'strength',paused:true});
  assert.equal(automationOn(city),false);
  game.endMonth();
  assert.equal(automationOn(city),true);
  assert.equal(city.domesticDelegation.policy,'frontier');
  assert.equal(city.domesticDelegation.recruit,true);
  assert.equal(city.replenish,'strength');
});

test('预选只用能征满的闲将，避开出征草稿、重点武将和主力，余额可手动追加',()=>{
  const g=fixture(5), c=g.city(0);
  c.money=297;
  c.loyalty=44;
  c.generals[3].focus=true;
  const draft=recruitDraft(g,c,['戊']);
  assert.deepEqual(draft.selectedIds,['丙','乙']);
  assert.deepEqual(recruitBudget(g,draft),{cap:880,total:1760,balance:121,next:880});
  const orders=g.issueOrders(0,'recruit',draft.selectedIds,draft);
  assert.deepEqual(orders.map(o=>o.amount),[880,880]);
  const second=recruitDraft(g,c);
  assert.equal(second.selectedIds.length,0);
  toggleRecruit(g,second,'丙');
  assert.equal(second.selectedIds.length,0);
  toggleRecruit(g,second,'丁');
  toggleRecruit(g,second,'戊');
  assert.deepEqual(second.recruitAmounts,{'丁':880,'戊':330});
  g.issueOrders(0,'recruit',second.selectedIds,second);
  assert.equal(c.money,0);
  assert.equal(c.troops,3370);
  const lone=fixture(1);
  assert.equal(recruitDraft(lone,lone.city(0)).selectedIds.length,0);
  c.loyalty=0;
  c.money=999;
  assert.equal(maxRecruitAmount(c,5),0);
});

test('逐将征兵不足额时用余金，取消、换将、手调不改动其他武将，按 ID 结算',()=>{
  const g=fixture(5),c=g.city(0);
  c.money=270;
  c.loyalty=52;
  const before=structuredClone(g.state);
  const draft=recruitDraft(g,c);
  assert.deepEqual(draft.recruitAmounts,{'戊':1040,'丁':1040});
  toggleRecruit(g,draft,'丙');
  assert.equal(draft.recruitAmounts.丙,620);
  toggleRecruit(g,draft,'乙');
  assert.equal(draft.selectedIds.length,3);
  toggleRecruit(g,draft,'戊');
  assert.deepEqual(draft.recruitAmounts,{'丁':1040,'丙':620});
  toggleRecruit(g,draft,'乙');
  draft.recruitAmounts.丙=120;
  assert.deepEqual(recruitBudget(g,draft),{cap:1040,total:2200,balance:50,next:500});
  assert.deepEqual(g.state,before);
  const orders=g.issueOrders(0,'recruit',['乙','丁','丙'],draft);
  assert.deepEqual(orders.map(o=>[o.personId,o.amount,o.cost]),[['乙',1040,104],['丁',1040,104],['丙',120,12]]);
  assert.deepEqual([c.money,c.troops],[50,2600]);
  assert.deepEqual(g.generals(0).map(p=>p.stamina),[100,88,88,88,100]);
});

test('每将金额独立核验，少人、多报、超限或资金不足时整批拒绝',()=>{
  const g=fixture(),c=g.city(0);
  c.money=100;
  const before=structuredClone(g.state);
  for(const amounts of [{甲:10},{甲:10,丙:10},{甲:10,乙:10,丙:10},null,[],...[0,-10,15,'10',NaN,1610,1000].map(乙=>({甲:10,乙}))]){
    assert.throws(()=>g.issueOrders(0,'recruit',['甲','乙'],{recruitAmounts:amounts}));
    assert.deepEqual(g.state,before);
  }
  const orders=g.issueOrders(0,'recruit',['甲','乙'],{recruitAmounts:{甲:10,乙:10}});
  assert.deepEqual(orders.map(o=>o.amount),[10,10]);
  assert.equal(c.money,98);
});

test('军事重镇可用两将，自动补兵单独授权，当月仅分新增兵力',()=>{
  for(const replenish of ['off','strength']){
    const g=fixture(5), c=g.city(0);
    assignPolicy(g,0,{policy:'military',recruit:true,replenish});
    const plan=g.domesticDelegationPlans()[0];
    assert.deepEqual(plan.orders.map(o=>o.amount),[1600,1600]);
    g.applyDomesticDelegation();
    assert.equal(c.money,1680);
    assert.equal(g.totalTroops(c),4100);
    assert.equal(c.troops,replenish==='off'?3600:400);
  }
});
