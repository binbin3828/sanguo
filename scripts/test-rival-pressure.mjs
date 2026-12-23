import test from 'node:test';
import assert from 'node:assert/strict';
import {GameModel,battleFoodConsumption} from '../src/game/GameModel.js';
import {perspective,runRivalCouncil} from '../src/game/RivalCouncil.js';
import {fieldPlan,rivalTargets,rememberMarch,rearSupport} from '../src/game/RivalStrategy.js';
import {counterWindow,expectedDefense} from '../src/game/StrategicPressure.js';
import {monthIndex} from '../src/game/Recovery.js';
import {realCatalog} from './real-catalog.mjs';
import {parseImport} from '../src/game/SaveStore.js';

const catalog=await realCatalog();
const tiers=['novice','standard','veteran','expert'];
function town(id,name,owner,staff) {
  const generals=staff.map((troops,i)=>({cityId:id,id:name+i,name:name+i,owner,troops,
    stamina:100,status:'active',armsType:'步兵',loyalty:90,equipment:[],level:1,experience:0,
    force:80,intelligence:80,leadership:85,politics:65,charisma:70}));
  return {id,name,owner,generals,governor:generals[0]?.name || '',money:1000,food:2000,troops:0,
    items:[],farming:2000,farmingLimit:2000,commerce:1000,commerceLimit:1000,disaster:80,
    population:100000,populationLimit:100000,loyalty:80};
}
// A single exposed capital, or a second army on a different road to the same power.
function field(difficulty,{rear=false,parallel=false,defense=300}={}) {
  const cities=[town(0,'徐州','曹操',[700,500]),town(1,'下邳','刘备',[defense])];
  const edges=[[0,1]];
  if(rear){cities.push(town(2,'北海','曹操',[700,500]));edges.push([0,2]);}
  if(parallel){
    cities.push(town(2,'濮阳','曹操',[700,500]),town(3,'小沛','刘备',[300]));
    edges.push([2,1],[2,3]);
  }
  const g=GameModel.restore({ruleset:'baye2',version:8,difficulty,scenarioId:2,
    year:208,month:1,scenarioStartYear:208,player:'刘备',goods:[],cities,itemSystemInitialized:true,messages:[]});
  g.adjacent=c=>edges.filter(e=>e.includes(c.id)).map(e=>g.city(e[0]===c.id?e[1]:e[0]));
  const city=g.city(0),target=g.city(1);
  const view=()=>perspective(g,'曹操');
  const plan=()=>fieldPlan(view(),city,battleFoodConsumption,10);
  const run=(roll=0)=>{
    const decisions=[];
    g.onCouncil=e=>decisions.push(e.decision);
    g.roll=()=>roll;
    runRivalCouncil(g,[],battleFoodConsumption,10);
    return decisions;
  };
  return {g,city,target,view,plan,run};
}

test('四档敌军按将征兵，旧兵额不影响扣费和补给',()=>{
  for(const tier of tiers)for(const drafted of [0,150,800]){
    const {g,city,run}=field(tier,{defense:5000});
    city.population=20000;
    city.drafted=drafted;
    run(99);
    const orders=g.orders.filter(o=>o.ai && o.cityId===city.id && o.type==='recruit');
    const left=Math.floor(Math.min(1600,g.generals(city.id).reduce((n,p)=>n+g.maxTroops(p),0)-1200)/10)*10;
    assert.deepEqual(orders.map(o=>o.amount),left?[left]:[],tier);
    assert.deepEqual([city.drafted,city.money,city.troops,city.population,g.totalTroops(city)],[drafted,1000-left/10,0,20000,1200+left],tier);
  }
});

test('四档不改变城市账、已知兵力和场上属性，升级的是出兵时机与情报利用',()=>{
  const plans=tiers.map(id=>{
    const {g,plan,target}=field(id);
    const before=structuredClone(g.state),p=plan();
    assert.deepEqual(g.state,before);
    for(const key of ['food','troops','generals','money'])Object.defineProperty(target,key,{
      get:()=>assert.fail('未侦察不得读对方'+key)
    });
    g.orders.push({type:'battle',owner:'刘备',get targetId(){assert.fail('敌方未公开军令');}});
    assert.equal(plan().pace,p.pace);
    return p;
  });
  assert.deepEqual(plans.map(p=>p.strength),[700,700,700,700]);
  assert.ok(plans.every(p=>p.food===plans[0].food && p.remaining===500 && p.scout!==p.party[0]));
  assert.ok(plans.every((p,i)=>!i || p.pace>plans[i-1].pace));
  assert.ok(plans[0].ratio>plans[1].ratio);
  assert.equal(field(undefined).plan().pace,plans[1].pace);
});

test('侦察、出征和军议后的本城补给估算不读取敌方军令目的地',()=>{
  for(const id of tiers) {
    const {g,run}=field(id);
    g.orders.push({type:'battle',owner:'刘备',get targetId(){assert.fail('敌方未公开军令');}});
    run();
    assert.ok(g.orders.some(o=>o.type==='battle' && o.owner==='曹操'));
  }
});

test('内政仍识别正在途中但未失联的引荐人，不能读取他的目的地或替他发出追查令',()=>{
  const {g,city,run}=field('standard');
  city.generals.push({...city.generals[0],name:'访客',id:'guest',status:'free',owner:null,patron:'杨秋'});
  city.inquiries=[{kind:'talent',id:'guest',name:'访客',owner:city.owner,progress:0}];
  g.orders.push({type:'move',owner:'刘备',traveler:{name:'杨秋'},get targetId(){assert.fail('敌方未公开调动');}});
  run(99);
  assert.ok(!g.orders.some(o=>o.type==='investigate'));
});

test('初入乱世首年放缓对孤城的进军，首次失利减速，两次失利让同路修整三个月',()=>{
  const {g,city,target,plan}=field('novice');
  const early=plan().pace;
  g.state.year++;
  const normal=plan().pace;
  assert.ok(normal>early);
  rememberMarch(g,city,target,city.owner,false);
  g.state.month++;
  assert.ok(plan().pace<normal);
  rememberMarch(g,city,target,city.owner,false);
  g.state.month+=3;
  assert.equal(plan().blocked,'暂缓进军');
  g.state.month++;
  assert.equal(plan().pace,normal);
});

test('先遣侦察耗金、体力、当月指令，已掌握军情或缺少地方预算时不重复花费',()=>{
  for(const id of tiers){
    const {g,city,run}=field(id);
    g.state.month=6; // a patrol slot for both advanced councils
    const log=run(99),order=g.orders.find(o=>o.type==='scout');
    assert.equal(!!order,['veteran','expert'].includes(id));
    if(!order)continue;
    assert.equal(log[0],'先遣侦察');
    const who=city.generals.find(p=>p.id===order.personId);
    assert.equal(who.stamina,100-g.rules.scout.stamina);
    const domestic=g.orders.filter(o=>o!==order).reduce((n,o)=>
      n+(o.type==='recruit'?o.amount/10:g.rules[o.type].money),0);
    assert.equal(1000-city.money-domestic,g.rules.scout.money);
    assert.equal(city.recon.troops,300);
    assert.ok(!g.orders.some(o=>o.type==='battle'));
    g.state.orders=[];
    g.state.month+=2;
    run(99);
    assert.ok(!g.orders.some(o=>o.type==='scout'));
  }
  const poor=field('expert');
  poor.g.state.month=6;
  poor.city.money=poor.g.rules.scout.money;
  poor.run(99);
  assert.ok(!poor.g.orders.some(o=>o.type==='scout'));
});

test('危城初探敌我相近先守，重探不无限等候，反击须发生真实守城胜利且限同敌同路两个月',()=>{
  const {g,city,target,run,plan}=field('expert',{defense:680});
  assert.deepEqual(run(),['据险待敌']);
  assert.equal(g.orders.some(o=>o.type==='battle'),false);
  assert.equal(city.food,2000);
  g.state.orders=[];
  g.state.month++;
  const normal=plan().pace;
  assert.ok(plan().known);
  assert.notEqual(run()[0],'据险待敌');
  assert.ok(g.orders.some(o=>o.type==='battle'));
  const f=field('expert',{defense:680});
  f.g.state.battle={growthRules:1};
  rememberMarch(f.g,f.target,f.city,f.target.owner,true);
  assert.equal(f.city.repelled,undefined);
  rememberMarch(f.g,f.target,f.city,f.target.owner,false);
  f.g.state.battle=null;
  assert.equal(counterWindow(f.city,f.target,monthIndex(f.g.state)),false);
  f.g.state.month++;
  assert.equal(f.plan().reason,'乘胜反击');
  assert.ok(f.plan().pace>normal);
  const rival=f.target.owner;
  f.target.owner='孙权';
  assert.notEqual(f.plan().reason,'乘胜反击');
  f.target.owner=rival;
  f.g.state.month=3;
  assert.equal(f.plan().reason,'乘胜反击');
  f.g.state.month=4;
  assert.notEqual(f.plan().reason,'乘胜反击');
});

test('守胜后重查战前侦测，仍须照价侦察，只在对手确实削弱后才反攻',()=>{
  for(const id of ['veteran','expert'])for(const defense of [300,1800]){
    const f=field(id,{defense});
    const {g,city,target}=f;
    city.recon={ruler:city.owner,target:target.id,enemy:target.owner,
      month:monthIndex(g.state),troops:1800,arms:['步兵']};
    assert.equal(f.plan().blocked,'增兵再议');
    g.state.battle={growthRules:1};
    rememberMarch(g,target,city,target.owner,false);
    g.state.battle=null;
    g.state.month++;
    assert.equal(f.plan().reason,'乘胜反击');
    assert.ok(!f.plan().known);
    const [decision]=f.run();
    assert.equal(decision,defense===300?'乘胜反击':'敌众暂缓');
    const scout=g.orders.find(o=>o.type==='scout'),order=g.orders.find(o=>o.type==='battle');
    assert.equal(scout.scoutIntel.totalTroops,defense);
    assert.equal(!!order,defense===300);
    assert.equal(city.food+(order?.cargo.food||0),2000);
    assert.ok(city.money<=1000-g.rules.scout.money);
  }
});

test('守军只剩一将，乱世枭雄可从己方另一邻城付费复查后反攻，诸侯争霸只考虑本城',()=>{
  for(const id of ['veteran','expert']){
    const f=field(id,{parallel:true});
    const {g,city,target}=f;
    city.generals.pop();
    g.state.battle={growthRules:1};
    rememberMarch(g,target,city,target.owner,false);
    g.state.battle=null;
    g.state.month++;
    const other=g.city(2);
    const plan=fieldPlan(f.view(),other,battleFoodConsumption,10);
    assert.equal(plan.pressure.counter,id==='expert');
    if(id!=='expert')continue;
    assert.equal(plan.target,target);
    assert.equal(plan.support,0);
    assert.deepEqual(f.run(),['须留守将','乘胜反击']);
    const [scout,attack]=g.orders.filter(o=>['scout','battle'].includes(o.type));
    assert.equal(scout.cityId,other.id);
    assert.equal(scout.targetId,target.id);
    assert.equal(attack.cityId,other.id);
    assert.equal(attack.targetId,target.id);
    assert.equal(other.food+attack.cargo.food,2000);
    assert.equal(city.food,2000);
  }
});

test('乱世枭雄协调两路真实军令，分别支付两份粮草，另一战线兵力不算作同场援军',()=>{
  const {g,run}=field('expert',{parallel:true});
  const decisions=run();
  const orders=g.orders.filter(o=>o.type==='battle');
  assert.deepEqual(orders.map(o=>o.targetId),[1,3]);
  assert.equal(decisions[1],'分路牵制');
  for(const order of orders){
    const c=g.city(order.cityId);
    assert.equal(c.food+order.cargo.food,2000);
    assert.equal(g.battleDefenders(c).length,1);
    assert.equal(order.invited,undefined);
  }
  const attempt=field('expert',{parallel:true});
  attempt.g.city(3).generals[0].troops=1250;
  attempt.run();
  assert.equal(attempt.g.orders.filter(o=>o.type==='battle').length,1);
});

test('腹地预运军粮优先保住本城粮期，只在有路可达的己方城间调拨',()=>{
  for(const id of tiers){
    const {g,city,view}=field(id,{rear:true});
    city.food=300;
    city.acted=true;
    const rear=g.city(2);
    rear.generals.pop(); // one governor can escort grain but cannot abandon the town
    const plan=()=>rearSupport(view(),rear);
    if(['expert','veteran'].includes(id)){
      const aid=plan();
      assert.equal(aid.reason,'前置军粮');
      assert.ok(aid.options.food>0 && aid.options.food<=rear.food/2);
      assert.ok(g.foodOutlook(rear,rear.food-aid.options.food).minimum>0);
      rear.food=20;
      assert.ok(!plan()?.options.food);
    }else assert.notEqual(plan()?.reason,'前置军粮');
    g.adjacent=()=>[];
    assert.equal(plan(),undefined);
  }
});

test('高级军议从已付费快照评估上场上限，保留原始侦察数字并按联军规模扩容',()=>{
  const intel={defenders:[{troops:700,leadership:80,level:1},{troops:300,leadership:70,level:1}],totalTroops:9000};
  const copy=structuredClone(intel);
  const p=field('expert').plan();
  assert.equal(expectedDefense(p,intel,1),1570);
  assert.equal(expectedDefense({...p,support:300},intel,1),3020);
  assert.equal(expectedDefense(field('standard').plan(),intel,1),9000);
  assert.deepEqual(intel,copy);
});

test('实战守住玩家单路进攻后可读档反攻，易主清除，旧战不追补，拒收未来月份',()=>{
  for(const id of tiers){
    const g=new GameModel(catalog,2,'刘备',56,id);
    const from=g.cities.find(c=>c.name==='江夏'),to=g.cities.find(c=>c.name==='襄阳');
    g.openAttackBattle(from,to,g.battleDefenders(from).slice(0,2),900,0);
    g.finishBattle('enemy','我军主动撤退',{retreated:true});
    const advanced=['veteran','expert'].includes(id);
    assert.equal(!!to.repelled,advanced);
    if(!advanced)continue;
    const read=()=>parseImport(JSON.stringify({format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state:g.state})).state;
    const loaded=GameModel.restore(read(),catalog);
    loaded.state.month++;
    const routes=rivalTargets(perspective(loaded,to.owner),loaded.city(to.id));
    assert.ok(routes.find(c=>c.target.id===from.id)?.pressure.counter);
    to.repelled.month++;
    assert.throws(read,/战况|损坏|不兼容/);
    to.repelled.month--;
    g.occupyCity(to,[{source:from,attackers:g.battleDefenders(from).slice(0,1)}],g.battleDefenders(to));
    assert.equal(to.repelled,undefined);
  }
  const f=field('expert');
  f.g.state.battle={buildRules:1};
  rememberMarch(f.g,f.target,f.city,f.target.owner,false);
  assert.equal(f.city.repelled,undefined);
});

test('四剧本同种子开局的四档城市、武将、收入和兵粮完全相同，侦察和出征令可按实物复核',()=>{
  const totals=[];
  for(const difficulty of tiers) {
    let scouts=0,patrols=0,sorties=0;
    for(const s of catalog.scenarios) for(const seed of [56,52053,426,20261218]) {
      const g=new GameModel(catalog,s.id,s.rulers[0],seed,difficulty);
      const ref=new GameModel(catalog,s.id,s.rulers[0],seed,'standard');
      assert.deepEqual(g.cities,ref.cities);
      assert.deepEqual(g.state.random,ref.state.random);
      for(const city of g.cities.filter(c=>c.owner)){
        const other=ref.city(city.id);
        assert.equal(g.quarterlyTax(city,4),ref.quarterlyTax(other,4));
        assert.equal(g.seasonalHarvest(city,6,city.food),ref.seasonalHarvest(other,6,other.food));
        assert.equal(g.garrisonFoodConsumption(city),ref.garrisonFoodConsumption(other));
      }
      g.onCouncil=({cityId,decision,orders})=>{
        const city=g.city(cityId);
        const scout=orders.find(o=>o.type==='scout');
        if(scout){
          scouts++;
          assert.equal(scout.owner,city.owner);
          assert.equal(city.recon.target,scout.targetId);
          assert.equal(city.recon.troops,scout.scoutIntel.totalTroops);
        }
        if(decision==='先遣侦察') {
          patrols++;
          assert.ok(scout && orders.every(o=>o.type!=='battle'));
        }
        for(const o of orders.filter(o=>o.type==='battle')){
          sorties++;
          assert.ok(o.prepaid && o.owner===city.owner && o.cargo.food>0);
          assert.ok(g.battleDefenders(city).length);
          if(g.city(o.targetId).owner)assert.equal(scout.targetId,o.targetId);
          assert.ok(o.personIds.every(id=>g.orderFor(id)===o));
        }
      };
      g.runAI([]);
    }
    totals.push({difficulty,scouts,patrols,sorties});
  }
  assert.ok(!totals[0].patrols && !totals[1].patrols && totals[2].patrols && totals[3].patrols);
  assert.ok(totals[0].scouts<totals[1].scouts && totals[2].scouts>totals[1].scouts && totals[3].scouts>totals[1].scouts);
  console.log('四剧本各四个开局种子的军议',JSON.stringify(totals));
});

test('九个月无公开战果才放宽出击，用实侦编队估兵，见到战果或缺粮即收手',()=>{
  const {g,plan,city,target,run}=field('standard',{defense:800});
  g.state.year++;
  target.troops=300;
  g.state.worldHistory=Array.from({length:8},()=>({events:[]}));
  const ordinary=plan();
  assert.equal(ordinary.front.quiet,false);
  g.state.worldHistory.push({events:[]});
  const probe=plan();
  assert.equal(probe.front.quiet,true);
  assert.ok(probe.pace>ordinary.pace && probe.ratio<ordinary.ratio);
  assert.equal(expectedDefense(probe,{defenders:[{troops:800}],troops:300,totalTroops:1100},10),845);
  g.state.worldHistory[0].events.push({battleOutcome:'defended'});
  assert.equal(plan().front.quiet,false);
  g.state.worldHistory[0].events=[{type:'capture'}];
  assert.equal(plan().front.quiet,false);
  g.state.worldHistory[0].events=[];
  city.food=1;
  assert.ok(plan().blocked);
  city.food=2000;
  run();
  assert.ok(g.orders.some(o=>o.type==='scout'));
  assert.ok(g.orders.some(o=>o.type==='battle' && o.prepaid && o.cargo.food>0));
});

test('决战仅剩一城且久无战果时，腹地可据新侦报越过一万二集结线，过期或无路不增援',()=>{
  const {g,city,target,view}=field('standard',{rear:true});
  for(let i=3;i<9;i++)g.cities.push(town(i,'腹地'+i,city.owner,[800]));
  const rear=g.city(2);
  city.generals=town(city.id,city.name,city.owner,[4000,4000,4000,4000]).generals;
  city.food=30000;
  const now=monthIndex(g.state);
  city.recon={ruler:city.owner,target:target.id,enemy:target.owner,month:now,arms:['步兵'],troops:20567};
  const plan=()=>rearSupport(view(),rear);
  assert.equal(plan(),undefined);
  g.state.worldHistory=Array.from({length:9},()=>({events:[]}));
  const order=plan();
  assert.equal(order.type,'move');
  assert.equal(order.reason,'集结援军');
  assert.equal(order.options.targetId,city.id);
  assert.ok(rear.generals.includes(order.actor));
  g.cities.at(-1).owner=target.owner;
  assert.equal(plan(),undefined);
  g.cities.at(-1).owner=city.owner;
  city.recon.month=now-5;
  assert.equal(plan(),undefined);
  city.recon.month=now;
  g.adjacent=()=>[];
  assert.equal(plan(),undefined);
});

test('薄弱前线按难度增派，归建首月和过期侦报不触发额外动员',()=>{
  function levy(tier,troops,{age,regroup=false}={}){
    const {g,city,target,run}=field(tier,{defense:5000});
    city.generals=town(0,'徐州','曹操',[0,0,0,0,0,0,0]).generals;
    city.troops=troops;
    if(regroup)city.regroupMonth=monthIndex(g.state);
    if(age!=null)city.recon={ruler:city.owner,enemy:target.owner,target:target.id,month:monthIndex(g.state)-age,troops:5000,arms:[]};
    run(99);
    return g.orders.filter(o=>o.cityId===city.id && o.type==='recruit').length;
  }
  assert.equal(levy('novice',500),1);
  for(const [tier,threshold] of [['standard',2200],['veteran',2800],['expert',3200]]){
    assert.equal(levy(tier,threshold),1,tier);
    assert.equal(levy(tier,threshold-1,{age:3}),2,tier);
    assert.equal(levy(tier,500,{regroup:true}),1,tier);
  }
  assert.equal(levy('expert',500,{age:1}),3);
});
