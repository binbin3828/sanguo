import test from 'node:test';
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {createBattleRun} from '../src/game/BattleSimulation.js';
import {parseImport} from '../src/game/SaveStore.js';
import {monthIndex} from '../src/game/Recovery.js';
import {careerFor,civicDeed,creditGuard,creditImpact} from '../src/game/OfficerCareer.js';
import {settleCampaignGrowth,monthlyDrill,validateGrowth} from '../src/game/CampaignGrowth.js';
import {artId,awakeningPlan,hasArt} from '../src/game/BattleArts.js';
import {garrisonBenefits} from '../src/game/CitySpecialties.js';

const data=await realCatalog();
const slot=state=>parseImport(JSON.stringify({format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state})).state;
const reload=game=>GameModel.restore(slot(game.state),data);
const find=(game,name)=>game.cities.flatMap(c=>c.generals).find(g=>g.name===name);
function fixture({level=1,xp=0,enemy=1200,remote=false,defense=false}={}){
  const game=new GameModel(data,2,remote?'孙权':defense?'曹操':'刘备',5601);
  const home=game.cities.find(c=>c.name==='江夏'),city=game.cities.find(c=>c.name==='襄阳');
  const side=defense?'enemy':'player';
  const people=['赵云','刘备','诸葛亮','关羽','周仓','张飞'].map(n=>find(game,n));
  for(const person of people)Object.assign(person,{troops:900,level,experience:xp});
  const opposition=game.battleDefenders(city);
  for(const [i,g] of opposition.entries())Object.assign(g,{troops:i?0:enemy,level,experience:xp});
  city.food=1400;
  if(remote)game.openJointAttackBattle(city,[{source:home,attackers:people}],950,0,true);
  else if(defense){
    game.startDefenseBattle(home,city,people,950);
    game.deployDefenders([opposition[0].id]);
  }else game.openAttackBattle(home,city,people,950,0);
  const b=game.battle;
  const [s,doctor,staff,guard,partner,idle]=people.map(g=>b?.units.find(u=>u.personId===g.id));
  const t=b?.units.find(u=>u.side!==side);
  const award=(winner='player')=>settleCampaignGrowth(game,winner,'全军失能',false);
  const impact=(from,to,n,cleansed=false)=>{
    const before=to.troops;
    to.troops+=to.side===from.side?n:-n;
    creditImpact(game.state,from,to,before,cleansed);
  };
  return {game,home,city,b,s,t,doctor,staff,guard,partner,idle,award,impact};
}

test('实战贡献覆盖伤敌、承伤、控场、护卫、相邻督战和救治，实物和随机流保持不变',()=>{
  const {game,s,t,doctor,staff,guard,partner,idle,award,impact}=fixture();
  const before=structuredClone(game.state.random);
  const original=game.battleGeneral(s);
  const equipment=structuredClone(original.equipment);
  impact(s,t,576);
  t.status.bind=1;
  impact(staff,t,0);
  creditGuard(game.state,guard);
  partner.supportTurn=1;
  s.troops-=288;
  impact(doctor,s,288,true);
  impact(idle,idle,0,true);
  assert.equal(idle.fieldPractice,undefined);
  const rows=award();
  assert.deepEqual(rows.map(r=>[r.name,r.amount]),[['赵云',200],['刘备',200],['诸葛亮',164],['关羽',164],['周仓',164]]);
  assert.equal(original.level,3);
  assert.equal(original.experience,0);
  assert.equal(game.battleGeneral(t).experience,64);
  assert.equal(game.battleGeneral(t).level,2);
  assert.equal(game.battleGeneral(idle).level,1);
  assert.deepEqual(original.equipment,equipment);
  assert.deepEqual(game.state.random,before);
  assert.deepEqual(award(),[]);
  assert.equal(original.reviewMonth,monthIndex(game.state));
});

test('同一套规则在玩家进攻、玩家防守和诸侯互战中生效，守军和远端部队不泄露入我军战报',()=>{
  for(const mode of [{},{defense:true},{remote:true}]){
    const {game,s,t,award,impact}=fixture(mode);
    impact(s,t,640);
    const results=award();
    assert.equal(game.battleGeneral(s).level,3);
    assert.equal(game.battleGeneral(t).experience,68);
    if(mode.remote)assert.deepEqual(results,[]);
    else assert.deepEqual(results.map(r=>r.name),[mode.defense?t.name:s.name]);
  }
});

test('逐次复算和反复救治不能突破单将月限，低兵力按入场值折算，等级与单场贡献均有上限',()=>{
  const {game,s,t,award,impact}=fixture({enemy:100});
  impact(s,t,80);
  for(let i=0;i<60;i++)creditGuard(game.state,s);
  assert.equal(s.fieldPractice,72);
  assert.deepEqual(award(),[{name:s.name,amount:50,from:1,to:1}]);
  assert.deepEqual(award(),[]);
  const g=game.battleGeneral(s);
  g.owner='孙权';
  assert.deepEqual(award(),[]);
  assert.equal(g.experience,50);
  for(const [level,xp,amount,to,after] of [[20,0,50,20,50],[24,94,6,25,0],[25,0,0,25,0]]){
    const trial=fixture({level,xp});
    trial.impact(trial.s,trial.t,600);
    const [entry]=trial.award(),hero=trial.game.battleGeneral(trial.s);
    assert.equal(entry?.amount||0,amount);
    assert.equal(hero.level,to);
    assert.equal(hero.experience,after);
    assert.equal(monthlyDrill(trial.game.state,hero),to===25?0:9);
  }
});

test('演练、撤军、旧战、未接战、未选守和缺粮不发历练，不能在空城刷经验',()=>{
  for(const edit of [
    ({game})=>game.state.practice=true,
    ({game})=>game.state.artPractice=true,
    ({b})=>delete b.growthRules,
    ({b})=>b.initialSupplies.enemy=0,
    ({b})=>b.deployment={selectedIds:[]},
    ({b})=>b.units=b.units.filter(u=>u.side==='player')
  ]){
    const f=fixture(),g=f.game.battleGeneral(f.s);
    edit(f);
    f.impact(f.s,f.t,430);
    assert.deepEqual(f.award(),[]);
    assert.equal(g.reviewMonth,undefined);
  }
  const f=fixture();
  assert.deepEqual(f.award(),[]);
  f.impact(f.s,f.t,400);
  assert.deepEqual(settleCampaignGrowth(f.game,'enemy','主动撤军',true),[]);
  const empty=fixture({enemy:0});
  assert.equal(empty.game.battle,null);
  assert.equal(empty.game.state.lastBattleReport.growth,undefined);
  assert.equal(find(empty.game,'赵云').level,1);
});

test('战后新达 12 级可于下一战施放战法，跨越 18、20 级的生涯事件只记一次',()=>{
  for(const [level,pattern] of [[10,/习得七进七出/],[16,/特性精通/],[18,/七进七出觉醒/]]){
    const {game,s,t,impact}=fixture({level});
    const g=game.battleGeneral(s);
    impact(s,t,576);
    assert.equal(g.level,level);
    game.finishBattle('player','敌军粮草耗尽');
    const after=reload(game);
    const row=after.state.lastBattleReport.growth.find(r=>r.name===s.name);
    assert.deepEqual(row,{name:s.name,from:level,to:level+2,amount:200});
    assert.equal(find(after,s.name).level,level+2);
    const events=careerFor(after.state,g.id).events;
    assert.equal(events.filter(e=>pattern.test(e.text)).length,1);
    const [next]=after.battleUnits([find(after,s.name)],'player',[{x:2,y:2}],after.player);
    assert.equal(hasArt(next),true);
    assert.equal(artId(next),'dragonPass');
    assert.equal(!!awakeningPlan({units:[next]},next,'dragonPass',next),level===18);
    after.finishBattle('player','重复结束');
    assert.equal(find(after,s.name).level,level+2);
    after.acknowledgeBattleReport();
    assert.deepEqual(reload(after).state.lastBattleReport.growth,[row]);
  }
});

test('历练后的三个月结算驻训，文武兼任取高，未生效政令与被俘不计，跨年读档不重发',()=>{
  const {game,s,t,impact}=fixture();
  game.state.month=12;
  impact(s,t,600);
  game.finishBattle('player','守军全军失能');
  game.acknowledgeBattleReport();
  game.runAI=()=>{};
  const g=find(game,s.name),city=game.city(g.cityId);
  const v=find(game,'糜竺');
  assert.equal(monthlyDrill(game.state,v),0);
  civicDeed(game.state,v,'','administration');
  civicDeed(game.state,v,'','administration');
  civicDeed(game.state,g,'','administration');
  assert.equal(monthlyDrill(game.state,g),36);
  assert.equal(monthlyDrill(game.state,v),16);
  assert.equal(monthlyDrill(game.state,{...g,status:'captive'}),0);
  assert.equal(monthlyDrill(game.state,{...v,level:20}),4);
  const total=g=>100*(g.level-1)+(g.experience||0);
  let prior=total(g);
  for(const xp of [36,36,36,0]){
    assert.equal(monthlyDrill(game.state,g),xp);
    assert.equal(monthlyDrill(game.state,find(reload(game),g.name)),xp);
    game.endMonth();
    const local=garrisonBenefits(city,g).experience;
    assert.equal(total(g)-prior,xp+8+local);
    prior=total(g);
    assert.equal(monthlyDrill(game.state,v),0);
  }
});

test('参战贡献可在正式存档中途恢复，并与连续交战的行动、战果、月限与随机进度一致',()=>{
  const {game}=fixture();
  const run=createBattleRun(game);
  while(!run.finished && !game.battle.units.some(u=>u.fieldPractice))run.step();
  assert.ok(!run.finished);
  const restored=reload(game);
  const replay=createBattleRun(restored,run.selectedId);
  while(!replay.finished && !run.finished)assert.deepEqual(replay.step(),run.step());
  assert.ok(run.finished && replay.finished);
  assert.ok(game.state.lastBattleReport.growth?.length);
  assert.deepEqual(game.state.lastBattleReport,restored.state.lastBattleReport);
  assert.deepEqual(game.state.random,restored.state.random);
  assert.deepEqual(game.cities,restored.cities);
  assert.deepEqual(game.state.chronicle,restored.state.chronicle);
});

test('拒收篡改的历练版本、跨月时间、战场积分与战报奖励',()=>{
  const {game,s,t,impact}=fixture();
  impact(s,t,75);
  const raw=slot(game.state);
  for(const edit of [
    (b)=>b.growthRules=2,
    (b,u)=>u.fieldPractice=0,
    (b,u)=>u.fieldPractice=73,
    (b,u)=>u.fieldPractice=.5,
    (b,u)=>u.reviewMonth=1,
    (b,u,g)=>g.civicPracticeMonth=monthIndex(raw)+1,
    (b,u,g)=>g.reviewMonth=monthIndex(raw)+1,
    (b,u,g)=>g.fieldPractice=36,
    b=>delete b.growthRules
  ]){
    const next=structuredClone(raw),b=next.battle,u=b.units[0];
    edit(b,u,next.cities.flatMap(c=>c.generals).find(g=>g.id===u.personId));
    assert.throws(()=>slot(next),/损坏|不兼容/);
  }
  game.finishBattle('player','敌军粮草耗尽');
  const state=slot(game.state),row=state.lastBattleReport.growth[0];
  for(const edit of [{amount:201},{name:'虚构'}, {to:25},{from:0},{from:2.5},{amount:0}]){
    const bad=structuredClone(state);
    Object.assign(bad.lastBattleReport.growth[0],edit);
    assert.throws(()=>slot(bad),/损坏|不兼容/);
  }
  state.lastBattleReport.growth.push(row);
  assert.throws(()=>validateGrowth(state),/战报历练/);
});
