import test from 'node:test';
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {createBattleRun} from '../src/game/BattleSimulation.js';
import {parseImport} from '../src/game/SaveStore.js';
import {monthIndex} from '../src/game/Recovery.js';
import {careerFor,civicDeed,creditGuard,creditImpact} from '../src/game/OfficerCareer.js';
import {settleCampaignGrowth,monthlyCivicExperience,rivalTrainingExperience,validateGrowth} from '../src/game/CampaignGrowth.js';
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
  assert.deepEqual(rows.map(r=>[r.name,r.amount]),[['赵云',48],['刘备',48],['诸葛亮',30],['关羽',30],['周仓',30]]);
  assert.equal(original.level,1);
  assert.equal(original.experience,48);
  assert.equal(game.battleGeneral(t).experience,30);
  assert.equal(game.battleGeneral(t).level,1);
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
    assert.equal(game.battleGeneral(s).experience,48);
    assert.equal(game.battleGeneral(t).experience,32);
    if(mode.remote)assert.deepEqual(results,[]);
    else assert.deepEqual(results.map(r=>r.name),[mode.defense?t.name:s.name]);
  }
});

test('逐次复算和反复救治不能突破单将月限，低兵力按入场值折算，等级与单场贡献均有上限',()=>{
  const {game,s,t,award,impact}=fixture({enemy:100});
  impact(s,t,80);
  for(let i=0;i<60;i++)creditGuard(game.state,s);
  assert.equal(s.fieldPractice,72);
  assert.deepEqual(award(),[{name:s.name,amount:12,from:1,to:1}]);
  assert.deepEqual(award(),[]);
  const g=game.battleGeneral(s);
  g.owner='孙权';
  assert.deepEqual(award(),[]);
  assert.equal(g.experience,12);
  for(const [level,xp,amount,to,after] of [[20,0,12,20,12],[24,94,6,25,0],[25,0,0,25,0]]){
    const trial=fixture({level,xp});
    trial.impact(trial.s,trial.t,600);
    const [entry]=trial.award(),hero=trial.game.battleGeneral(trial.s);
    assert.equal(entry?.amount||0,amount);
    assert.equal(hero.level,to);
    assert.equal(hero.experience,after);
    assert.equal(monthlyCivicExperience(trial.game.state,hero),0);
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
  for(const [level,pattern] of [[11,/习得七进七出/],[17,/特性精通/],[19,/七进七出觉醒/]]){
    const {game,s,t,impact}=fixture({level,xp:52});
    const g=game.battleGeneral(s);
    impact(s,t,576);
    assert.equal(g.level,level);
    game.finishBattle('player','敌军粮草耗尽');
    const after=reload(game);
    const row=after.state.lastBattleReport.growth.find(r=>r.name===s.name);
    assert.deepEqual(row,{name:s.name,from:level,to:level+1,amount:48});
    assert.equal(find(after,s.name).level,level+1);
    const events=careerFor(after.state,g.id).events;
    assert.equal(events.filter(e=>pattern.test(e.text)).length,1);
    const [next]=after.battleUnits([find(after,s.name)],'player',[{x:2,y:2}],after.player);
    assert.equal(hasArt(next),true);
    assert.equal(artId(next),'dragonPass');
    assert.equal(!!awakeningPlan({units:[next]},next,'dragonPass',next),level===19);
    after.finishBattle('player','重复结束');
    assert.equal(find(after,s.name).level,level+1);
    after.acknowledgeBattleReport();
    assert.deepEqual(reload(after).state.lastBattleReport.growth,[row]);
  }
});

test('战后不再发驻训经验，有效内政仅当月发一次，跨年读档不重发',()=>{
  const {game,s,t,impact}=fixture();
  game.state.month=12;
  impact(s,t,600);
  game.finishBattle('player','守军全军失能');
  game.acknowledgeBattleReport();
  game.runAI=()=>{};
  const g=find(game,s.name),city=game.city(g.cityId);
  const v=find(game,'糜竺');
  assert.equal(g.reviewMonth,monthIndex(game.state));
  assert.equal(monthlyCivicExperience(game.state,g),0);
  assert.equal(monthlyCivicExperience(game.state,v),0);
  civicDeed(game.state,v,'','administration');
  civicDeed(game.state,v,'','administration');
  civicDeed(game.state,g,'','administration');
  assert.equal(monthlyCivicExperience(game.state,g),16);
  assert.equal(monthlyCivicExperience(game.state,v),16);
  assert.equal(monthlyCivicExperience(game.state,{...g,status:'captive'}),0);
  assert.equal(monthlyCivicExperience(game.state,{...v,level:20}),4);
  const total=g=>100*(g.level-1)+(g.experience||0);
  let prior=total(g);
  for(const xp of [16,0,0,0]){
    assert.equal(monthlyCivicExperience(game.state,g),xp);
    assert.equal(monthlyCivicExperience(game.state,find(reload(game),g.name)),xp);
    game.endMonth();
    const local=garrisonBenefits(city,g).experience;
    assert.equal(total(g)-prior,xp+8+local);
    prior=total(g);
    assert.equal(monthlyCivicExperience(game.state,v),0);
  }
});

test('其他势力自主培养按武将品级或实际武力取一档，升至 12 级后停止',()=>{
  const game=new GameModel(data,0,'刘备',5601);
  const normal=find(game,'袁绍'),elite=find(game,'曹操'),ss=find(game,'张郃');
  const bonus=g=>rivalTrainingExperience(game,g);
  assert.equal(bonus(normal),6);
  assert.equal(bonus(ss),16);
  assert.equal(bonus(elite),16);
  assert.equal(bonus({...elite,force:109}),16);
  assert.equal(bonus({...normal,force:108,equipment:[]}),6);
  assert.equal(bonus({...normal,force:109,equipment:[]}),16);
  assert.equal(bonus(find(game,'关羽')),0);
  assert.equal(bonus({...elite,status:'captive'}),0);
  assert.equal(bonus({...elite,owner:'刘备'}),0);
  assert.equal(bonus({...normal,level:12}),0);
  game.state.practice=true;
  assert.equal(bonus(elite),0);
  delete game.state.practice;
  game.runAI=()=>{};
  game.settleMonthlyAIGrowth=()=>{};
  Object.assign(elite,{level:11,experience:90,equipment:[]});
  const local=garrisonBenefits(game.city(elite.cityId),elite).experience;
  game.endMonth();
  assert.equal(elite.level,12);
  assert.equal(elite.experience,90+8+16+local-100);
  assert.equal(bonus(elite),0);
  const prior=elite.experience;
  game.endMonth();
  assert.equal(elite.experience-prior,8+local);
});

test('旧档中两级共 200 经验的历史战报仍可读取，不重新发奖',()=>{
  const {game,s,t,impact}=fixture();
  impact(s,t,576);
  game.finishBattle('player','守军全军失能');
  const old={name:s.name,from:1,to:3,amount:200};
  game.state.lastBattleReport.growth=[old];
  Object.assign(find(game,s.name),{level:3,experience:0});
  const restored=reload(game),general=find(restored,s.name);
  assert.deepEqual(restored.state.lastBattleReport.growth,[old]);
  assert.equal(general.level,3);
  assert.equal(general.experience,0);
  assert.equal(monthlyCivicExperience(restored.state,general),0);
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
