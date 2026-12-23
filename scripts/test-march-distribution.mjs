import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameModel,battleFoodConsumption} from '../src/game/GameModel.js';
import {marchScout,recommendMarch,marchReview,marchTargets,marchVerdict} from '../src/game/MarchCouncil.js';
import {expandedCatalog} from '../src/game/ScenarioExpansion.js';
import {realCatalog} from './real-catalog.mjs';

const seed=5901;
const base=await realCatalog();
const data=expandedCatalog(base,seed);
function guandu(scoutFirst=true){
  const game=new GameModel(data,6,'曹操',seed,'standard');
  const city=game.cities.find(c=>c.name==='濮阳');
  const target=game.cities.find(c=>c.name==='南皮');
  const before=recommendMarch(game,city,target);
  const scout=marchScout(game,city,target,before.ids);
  if(scoutFirst)game.action(city.id,'scout',scout.id,{targetId:target.id});
  const draft={targetId:target.id,selectedIds:[]};
  return {game,city,target,draft,scout};
}

test('官渡濮阳侦察南皮后，自动补兵能让主力一起出战，留足兵粮',()=>{
  const {game,city,target,draft,scout}=guandu();
  const before=JSON.stringify(game.state);
  const total=game.totalTroops(city);
  const {rows,assigned,count,transferred,reserve}=game.distributionPlan(city.id,draft);
  assert.equal(JSON.stringify(game.state),before);
  const projected=rows.map(r=>r.person.troops+r.amount);
  assert.deepEqual(game.distributeAll(city.id,draft),{assigned,count,transferred,reserve});
  assert.deepEqual(rows.map(r=>r.person.troops),projected);
  assert.equal(transferred,0);
  assert.equal(game.totalTroops(city),total);
  const plan=recommendMarch(game,city,target);
  assert.ok(plan.ids.length>=2);
  assert.ok(plan.ids.includes(city.generals.find(p=>p.name==='张辽').id));
  assert.ok(!plan.ids.includes(scout.id));
  assert.ok(plan.review.combined>=1200);
  assert.ok(plan.review.remaining>=1 && plan.review.home>=plan.review.keep);
  assert.ok(plan.food+plan.review.homeFood<=city.food);
  assert.equal(plan.food,30*battleFoodConsumption(plan.review.combined)+1);
  assert.equal(game.distributionPlan(city.id,draft).assigned,0);
  const held=plan.review.home;
  game.queueExpedition(city.id,target.id,plan.ids,{food:plan.food});
  assert.equal(game.battleDefenders(city).reduce((sum,p)=>sum+p.troops,0),held);
});

test('城内自动补兵优先张辽，保住五将原兵且留足守军供多人出征',()=>{
  const {game,city,target,draft}=guandu();
  const total=game.totalTroops(city);
  const staff=game.generals(city.id);
  assert.deepEqual(staff.map(p=>p.troops),[100,100,100,100,100]);
  const before=JSON.stringify(game.state);
  const preview=game.distributionPlan(city.id);
  assert.equal(JSON.stringify(game.state),before);
  assert.equal(preview.assigned,1500);
  assert.equal(preview.transferred,0);
  assert.ok(preview.rows.every(r=>r.amount>=0));
  const expected=preview.rows.map(r=>r.person.troops+r.amount);
  const result=game.distributeAll(city.id);
  assert.equal(result.assigned,1500);
  assert.deepEqual(preview.rows.map(r=>r.person.troops),expected);
  assert.ok(staff.every(p=>p.troops>=100));
  assert.equal(city.troops,0);
  const after=JSON.stringify(game.state);
  assert.deepEqual(game.distributeAll(city.id,draft),{assigned:0,count:0,transferred:0,reserve:0});
  assert.equal(JSON.stringify(game.state),after);
  assert.equal(game.totalTroops(city),total);
  const plan=recommendMarch(game,city,target);
  assert.equal(plan.ids.length,2);
  assert.ok(plan.ids.includes(staff.find(p=>p.name==='张辽').id));
  assert.equal(staff.find(p=>p.name==='张辽').troops,1400);
  assert.equal(plan.review.combined,1500);
  assert.equal(plan.review.home,500);
  assert.ok(plan.review.home>=plan.review.keep);
  assert.equal(plan.review.rounds,30);
});

test('手动集中兵力后，出征分配不得拆主力给副将或留守',()=>{
  const {game,city,draft}=guandu();
  const staff=game.generals(city.id);
  const [one,two]=game.availableGenerals(city.id,'battle');
  draft.selectedIds=[one.id,two.id];
  for(const reserve of [0,50,200]){
    for(const p of staff)p.troops=100;
    one.troops=1250;
    city.troops=reserve;
    const before=staff.map(p=>p.troops);
    const plan=game.distributionPlan(city.id,draft);
    assert.ok(plan.rows.every(r=>r.amount>=0));
    const result=game.distributeAll(city.id,draft);
    assert.equal(result.transferred,0);
    assert.equal(result.assigned,reserve-city.troops);
    assert.ok(staff.every((p,i)=>p.troops>=before[i]));
    const guards=staff.filter(p=>!draft.selectedIds.includes(p.id));
    const home=guards.reduce((n,p)=>n+p.troops,0);
    assert.equal(home,Math.min(300+reserve,Math.ceil((1650+reserve)/4)));
    assert.equal(home+one.troops+two.troops+city.troops,1650+reserve);
  }
  for(const p of staff)p.troops=p===one?1200:0;
  city.troops=0;
  const snapshot=JSON.stringify(game.state);
  assert.equal(game.distributeAll(city.id,{...draft,selectedIds:[]}).assigned,0);
  assert.equal(JSON.stringify(game.state),snapshot);
});

test('出征分配不动已出征部队，不改变手选阵容、粮量或已派的侦察令',()=>{
  const {game,city,target,draft,scout}=guandu();
  const [sent,one,two]=game.availableGenerals(city.id,'battle');
  const order=game.queueExpedition(city.id,target.id,[sent.id],{food:100});
  const orders=JSON.stringify(game.orders),food=city.food;
  const before=game.totalTroops(city,true);
  Object.assign(draft,{selectedIds:[two.id,one.id],food:117,foodManual:true});
  const manual=JSON.stringify(draft);
  const amount=sent.troops;
  game.distributeAll(city.id,draft);
  assert.equal(sent.troops,amount);
  assert.equal(game.totalTroops(city,true),before);
  assert.equal(city.food,food);
  assert.equal(JSON.stringify(game.orders),orders);
  assert.equal(JSON.stringify(draft),manual);
  assert.ok(game.orderFor(scout.id));
  assert.ok(one.troops && two.troops);
  const check=marchReview(game,city,target,draft.selectedIds,draft.food);
  assert.equal(check.combined,one.troops+two.troops+amount);
  assert.equal(check.rounds,Math.min(30,Math.floor((117+order.cargo.food)/battleFoodConsumption(check.combined))));
});

test('出征预览按三十回合和守城粮限制补兵，第二次分配不会追加调拨',()=>{
  const {game,city,target,draft}=guandu();
  city.food=700;
  const plan=game.distributionPlan(city.id,draft);
  assert.ok(plan.foodLimited && plan.assigned>0 && plan.reserve>0);
  game.distributeAll(city.id,draft);
  const advice=recommendMarch(game,city,target);
  assert.equal(advice.review.rounds,30);
  assert.ok(advice.food+advice.review.homeFood<=city.food);
  assert.equal(game.distributionPlan(city.id,draft).assigned,0);
  assert.equal(marchVerdict(game,city,target,advice).label,'先增兵');
  const manual=marchReview(game,city,target,advice.ids,city.food);
  assert.equal(marchVerdict(game,city,target,{...advice,review:manual,food:city.food}).label,'先补粮');
});

test('出征分配只使用己方和已有侦报，目标真实库存与兵力变化不影响试算',()=>{
  const {game,city,target,draft}=guandu();
  const snapshot=()=>game.distributionPlan(city.id,draft).rows.map(r=>[r.person.id,r.amount]);
  const first=snapshot();
  target.food=0;
  target.troops=0;
  for(const p of target.generals)p.troops=0;
  assert.deepEqual(snapshot(),first);
});

test('待命武将不足时不误报缺粮，不额外分兵',()=>{
  const {game,city,draft}=guandu();
  for(const officer of game.generals(city.id))officer.stamina=0;
  const plan=game.distributionPlan(city.id,draft);
  assert.equal(plan.foodLimited,false);
  assert.equal(plan.assigned,0);
});

test('不同带兵量、余粮和后备兵下，不削弱原阵容，不重复调兵',()=>{
  const {game,city,target,draft}=guandu(false);
  const staff=game.generals(city.id);
  let state=5901;
  const random=n=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return Math.floor(state*2**-32*n);
  };
  for(let i=0;i<4000;i++){
    for(const p of staff)p.troops=random(4)?random(game.maxTroops(p)+1):0;
    city.food=100+random(2200);
    city.troops=random(4)?random(2300):0;
    const before=recommendMarch(game,city,target);
    const total=game.totalTroops(city);
    const reserve=city.troops,initial=staff.map(p=>p.troops);
    const details=[i,reserve,city.food,...initial].join(' ');
    const result=game.distributeAll(city.id,draft);
    assert.equal(result.transferred,0,details);
    assert.equal(result.assigned,reserve-city.troops,details);
    assert.ok(staff.every((p,j)=>p.troops>=initial[j] && p.troops<=game.maxTroops(p)),details);
    const after=recommendMarch(game,city,target);
    assert.equal(game.totalTroops(city),total,details);
    assert.equal(game.distributionPlan(city.id,draft).assigned,0,details);
    if(!before.ids)continue;
    assert.ok(after.ids?.length>=Math.min(2,before.ids.length),details);
    assert.ok(after.review.combined>=before.review.combined,details);
    if(before.food+before.review.homeFood<=city.food)assert.ok(after.food+after.review.homeFood<=city.food,details);
  }
});

test('九剧本各城自动补兵与预览一致，不抽调原兵，重复执行无变化',()=>{
  let cities=0;
  for(const s of data.scenarios)for(const ruler of s.rulers){
    const game=new GameModel(s.id>=4?data:base,s.id,ruler,seed,'standard');
    for(const city of game.ownedCities()){
      const detail=[s.id,ruler,city.name].join(' ');
      const reserve=city.troops;
      const initial=game.generals(city.id).map(p=>[p,p.troops]);
      const {rows,assigned,count}=game.distributionPlan(city.id);
      assert.ok(rows.every(r=>Number.isInteger(r.amount) && r.amount>=0 && r.amount<=r.vacancy),detail);
      assert.equal(rows.reduce((n,r)=>n+r.amount,0),assigned,detail);
      assert.ok(assigned<=reserve,detail);
      const expected=rows.map(r=>r.person.troops+r.amount);
      assert.deepEqual(game.distributeAll(city.id),{assigned,count,transferred:0,reserve:reserve-assigned},detail);
      assert.deepEqual(rows.map(r=>r.person.troops),expected,detail);
      assert.ok(initial.every(([p,n])=>p.troops>=n),detail);
      assert.equal(city.troops,reserve-assigned,detail);
      assert.equal(game.distributeAll(city.id).assigned,0,detail);
      cities++;
    }
  }
  assert.equal(cities,285);
});

test('九剧本逐路核对自动补兵，原可多人出战时不降为单将，不增加城粮风险',()=>{
  let checks=0;
  for(const s of data.scenarios)for(const ruler of s.rulers){
    const fresh=()=>new GameModel(s.id>=4?data:base,s.id,ruler,seed,'standard');
    const game=fresh();
    for(const city of game.ownedCities())for(const {plan,target} of marchTargets(game,city)){
      if(!target.owner || !plan.ids)continue;
      const scout=marchScout(game,city,target,plan.ids);
      if(!scout)continue;
      const g=fresh(),c=g.city(city.id),t=g.city(target.id);
      g.action(c.id,'scout',scout.id,{targetId:t.id});
      const original=recommendMarch(g,c,t);
      if(!original.ids)continue;
      const draft={targetId:t.id,selectedIds:[]};
      const detail=[s.id,ruler,c.name,t.name].join(' ');
      const troops=g.totalTroops(c);
      const reserve=c.troops,initial=new Map(g.generals(c.id).map(p=>[p.id,p.troops]));
      const result=g.distributeAll(c.id,draft);
      assert.equal(result.transferred,0,detail);
      assert.equal(result.assigned,reserve-c.troops,detail);
      const after=recommendMarch(g,c,t);
      assert.ok(after.ids?.length>=Math.min(2,original.ids.length),detail);
      assert.ok(after.review.home>=after.review.keep,detail);
      if(original.food+original.review.homeFood<=c.food)assert.ok(after.food+after.review.homeFood<=c.food,detail);
      assert.equal(g.totalTroops(c),troops,detail);
      assert.equal(g.distributionPlan(c.id,draft).assigned,0,detail);
      for(const p of g.generals(c.id))assert.ok(Number.isSafeInteger(p.troops) && p.troops>=initial.get(p.id) && p.troops<=g.maxTroops(p),detail);
      checks++;
    }
  }
  assert.equal(checks,296);
});
