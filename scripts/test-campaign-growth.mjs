import test from 'node:test';
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {createBattleRun} from '../src/game/BattleSimulation.js';
import {parseImport} from '../src/game/SaveStore.js';
import {monthIndex} from '../src/game/Recovery.js';
import {careerFor,civicDeed,creditGuard,creditImpact,takeAwakenings} from '../src/game/OfficerCareer.js';
import {damageExperience,experienceRemaining,experienceToNext,mentoringExperience,settleCampaignGrowth,monthlyCivicExperience,rivalTrainingExperience,validateGrowth} from '../src/game/CampaignGrowth.js';
import {artId,awakeningPlan,hasArt} from '../src/game/BattleArts.js';
import {garrisonBenefits} from '../src/game/CitySpecialties.js';

const data=await realCatalog();
const slot=state=>parseImport(JSON.stringify({format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state})).state;
const reload=game=>GameModel.restore(slot(game.state),data);
const find=(game,name)=>game.cities.flatMap(c=>c.generals).find(g=>g.name===name);
function fixture({level=1,levels={},targetLevel=level,xp=0,enemy=1200,remote=false,defense=false}={}){
  const game=new GameModel(data,2,remote?'孙权':defense?'曹操':'刘备',5601);
  const home=game.cities.find(c=>c.name==='江夏'),city=game.cities.find(c=>c.name==='襄阳');
  const side=defense?'enemy':'player';
  const people=['赵云','刘备','诸葛亮','关羽','周仓','张飞'].map(n=>find(game,n));
  for(const person of people)Object.assign(person,{troops:900,level:levels[person.name]??level,experience:xp});
  const opposition=game.battleDefenders(city);
  for(const [i,g] of opposition.entries())Object.assign(g,{troops:i?0:enemy,level:targetLevel,experience:xp});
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

test('高等级经验逐级提高，战中升级保留溢出，满级只播报一次无双觉醒',()=>{
  assert.equal(experienceRemaining({level:20,experience:0}),870);
  for(const [index,cost] of [100,120,140,160,200,250].entries()){
    const level=19+index;
    const {game,s}=fixture({level,xp:cost-2});
    assert.equal(experienceToNext(level),cost);
    game.battleExperience(s,3);
    const g=game.battleGeneral(s);
    assert.equal(g.level,level+1);
    assert.equal(g.experience,level===24?0:1);
    assert.deepEqual([s.level,s.experience],[g.level,g.experience]);
    if(level===24)game.battleExperience(s,30);
    assert.deepEqual(takeAwakenings(game.state).map(x=>x.name),level===24?['赵云']:[]);
    assert.deepEqual(takeAwakenings(game.state),[]);
  }
});

test('战后历练最多补齐最后一级，玩家与对手同时满级只播报我军',()=>{
  const {game,s,t,impact,award}=fixture({level:24,xp:247});
  impact(s,t,576);
  assert.deepEqual(award(),[{name:'赵云',from:24,to:25,amount:3}]);
  for(const unit of [s,t]){
    const g=game.battleGeneral(unit);
    assert.deepEqual([g.level,g.experience],[25,0]);
  }
  assert.deepEqual(takeAwakenings(game.state).map(x=>x.name),['赵云']);
});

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
  assert.deepEqual(rows.map(r=>[r.name,r.amount]),[['赵云',60],['刘备',58],['诸葛亮',42],['关羽',42],['周仓',36]]);
  assert.equal(original.level,1);
  assert.equal(original.experience,60);
  assert.equal(game.battleGeneral(t).experience,42);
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
    assert.equal(game.battleGeneral(s).experience,60);
    assert.equal(game.battleGeneral(t).experience,44);
    if(mode.remote)assert.deepEqual(results,[]);
    else assert.deepEqual(results.map(r=>r.name),[mode.defense?t.name:s.name]);
  }
});

test('逐次复算和反复救治不能突破单将月限，低兵力按入场值折算，等级与单场贡献均有上限',()=>{
  const {game,s,t,award,impact}=fixture({enemy:100});
  impact(s,t,80);
  for(let i=0;i<60;i++)creditGuard(game.state,s);
  assert.equal(s.fieldPractice,72);
  assert.deepEqual(award(),[{name:s.name,amount:15,from:1,to:1}]);
  assert.deepEqual(award(),[]);
  const g=game.battleGeneral(s);
  g.owner='孙权';
  assert.deepEqual(award(),[]);
  assert.equal(g.experience,15);
  for(const [level,xp,amount,to,after] of [[20,0,15,20,15],[24,244,6,25,0],[25,0,0,25,0]]){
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
    const f=fixture({levels:{赵云:10}}),g=f.game.battleGeneral(f.s);
    edit(f);
    f.impact(f.s,f.t,430);
    assert.deepEqual(f.award(),[]);
    assert.equal(g.reviewMonth,undefined);
  }
  const f=fixture({levels:{赵云:10}});
  assert.deepEqual(f.award(),[]);
  f.impact(f.s,f.t,400);
  assert.deepEqual(settleCampaignGrowth(f.game,'enemy','主动撤军',true),[]);
  const empty=fixture({enemy:0});
  assert.equal(empty.game.battle,null);
  assert.equal(empty.game.state.lastBattleReport.growth,undefined);
  assert.equal(find(empty.game,'赵云').level,1);
});

test('战后新达 12 级可于下一战施放战法，跨越 15、20 级的生涯事件只记一次',()=>{
  for(const [level,pattern] of [[11,/习得七进七出/],[14,/特性精通/],[19,/七进七出觉醒/]]){
    const {game,s,t,impact}=fixture({level,xp:52});
    const g=game.battleGeneral(s);
    impact(s,t,576);
    assert.equal(g.level,level);
    game.finishBattle('player','敌军粮草耗尽');
    const after=reload(game);
    const row=after.state.lastBattleReport.growth.find(r=>r.name===s.name);
    assert.deepEqual(row,{name:s.name,from:level,to:level+1,amount:60});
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

test('月末待命获得 3 点经验，有效开垦共获 5 点，20 级起共获 4 点',()=>{
  const game=new GameModel(data,0,'刘备',5601);
  game.runAI=()=>{};
  const city=game.ownedCities()[0];
  city.money=200;
  const [junior,senior,idle]=game.generals(city.id);
  for(const g of [junior,senior,idle])Object.assign(g,{experience:0,equipment:[]});
  junior.level=19;
  senior.level=20;
  game.action(city.id,'farm',junior.id);
  game.action(city.id,'farm',senior.id);
  game.endMonth();
  assert.deepEqual([idle.experience,junior.experience,senior.experience],[3,5,4]);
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
  assert.equal(monthlyCivicExperience(game.state,g),2);
  assert.equal(monthlyCivicExperience(game.state,v),2);
  assert.equal(monthlyCivicExperience(game.state,{...g,status:'captive'}),0);
  assert.equal(monthlyCivicExperience(game.state,{...v,level:20}),1);
  const total=g=>100*(g.level-1)+(g.experience||0);
  let prior=total(g);
  for(const xp of [2,0,0,0]){
    assert.equal(monthlyCivicExperience(game.state,g),xp);
    assert.equal(monthlyCivicExperience(game.state,find(reload(game),g.name)),xp);
    game.endMonth();
    const local=garrisonBenefits(city,g).experience;
    assert.equal(total(g)-prior,xp+3+local);
    prior=total(g);
    assert.equal(monthlyCivicExperience(game.state,v),0);
  }
});

test('诸侯成长按难度和品级分档，装备不会改变经验，升至 12 级后停止',()=>{
  const game=new GameModel(data,0,'刘备',5601);
  const normal=find(game,'袁绍'),elite=find(game,'曹操'),ss=find(game,'张郃');
  const bonus=g=>rivalTrainingExperience(game,g);
  for(const [difficulty,base,high] of [['novice',0,0],['standard',2,6],['veteran',2,8],['expert',4,10]]){
    game.state.difficulty=difficulty;
    assert.equal(bonus(normal),base);
    assert.equal(bonus(ss),high);
    assert.equal(bonus(elite),high);
    assert.equal(bonus({...normal,force:109,equipment:[{name:'方天画戟'}]}),base);
  }
  game.state.difficulty='standard';
  assert.equal(bonus(find(game,'关羽')),0);
  assert.equal(bonus({...elite,status:'captive'}),0);
  assert.equal(bonus({...elite,owner:'刘备'}),0);
  assert.equal(bonus({...normal,level:12}),0);
  game.state.practice=true;
  assert.equal(bonus(elite),0);
  delete game.state.practice;
  game.runAI=()=>{};
  game.settleMonthlyAIGrowth=()=>{};
  Object.assign(elite,{level:11,experience:91,equipment:[]});
  const local=garrisonBenefits(game.city(elite.cityId),elite).experience;
  game.endMonth();
  assert.equal(elite.level,12);
  assert.equal(elite.experience,91+3+6+local-100);
  assert.equal(bonus(elite),0);
  const prior=elite.experience;
  game.endMonth();
  assert.equal(elite.experience-prior,3+local);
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
  const {game}=fixture({levels:{赵云:10}});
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
    (b,u)=>u.mentorMonth=1,
    (b,u)=>u.initialLevel=u.level+1,
    (b,u)=>u.initialLevel=0,
    (b,u,g)=>g.mentorMonth=monthIndex(raw)+1,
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
  for(const edit of [{amount:201},{mentoring:21},{mentoring:0},{mentoring:1.5},{amount:5,mentoring:6},{name:'虚构'}, {to:25},{from:0},{from:2.5},{amount:0}]){
    const bad=structuredClone(state);
    Object.assign(bad.lastBattleReport.growth[0],edit);
    assert.throws(()=>slot(bad),/损坏|不兼容/);
  }
  state.lastBattleReport.growth.push(row);
  assert.throws(()=>validateGrowth(state),/战报历练/);
});

test('随军收益随等级差递增并逐渐放缓，只认同势力的入场等级，不叠加多位老将',()=>{
  assert.deepEqual([-4,0,1,4,9,16,24].map(mentoringExperience),[0,0,4,8,12,16,20]);
  for(const reverse of [false,true]){
    const {game,b,s,t,doctor,staff,guard,partner,idle,impact,award}=fixture({
      levels:{赵云:10,刘备:10,诸葛亮:6,关羽:25,周仓:9},targetLevel:25
    });
    game.battleGeneral(guard).owner='孙权';
    impact(s,t,300);
    game.battleExperience(s,100);
    if(reverse)b.units.reverse();
    const rows=award();
    const bonus=u=>rows.find(row=>row.name===u.name)?.mentoring;
    assert.deepEqual([s,doctor,staff,guard,partner,idle].map(bonus),[undefined,undefined,8,undefined,4,12]);
    assert.equal(game.battleGeneral(idle).experience,12);
    assert.equal(game.battleGeneral(idle).reviewMonth,undefined);
    assert.deepEqual(award(),[]);
    impact(idle,t,300);
    const personal=award();
    assert.equal(personal.length,1);
    assert.equal(personal[0].name,idle.name);
    assert.ok(personal[0].amount>12);
    assert.equal(personal[0].mentoring,undefined);
    assert.deepEqual(award(),[]);
  }
});

test('满级老将可带新将，跨月累计能升级，攻守和诸侯互战一致',()=>{
  for(const mode of [{},{defense:true},{remote:true}]){
    const {game,s,t,idle,award,impact}=fixture({...mode,levels:{赵云:25}});
    const junior=game.battleGeneral(idle);
    for(let i=1;i<=5;i++){
      game.state.month=i;
      impact(s,t,100);
      const rows=award();
      assert.equal(junior.mentorMonth,monthIndex(game.state));
      assert.equal(junior.experience,i*20%100);
      assert.equal(junior.level,i===5?2:1);
      assert.equal(junior.reviewMonth,undefined);
      assert.equal(rows.some(r=>r.name===idle.name),!mode.remote && !mode.defense);
      assert.deepEqual(award(),[]);
    }
  }
});

test('随军按双方实兵和起始等级折算，未出战和未接战不发，个人与随军共用满级上限',()=>{
  for(const [senior,junior,opposition,expected] of [[900,900,200,6],[900,50,400,6],[25,900,400,3],[1,900,400,0],[900,0,400,0]]){
    const {s,t,idle,award,impact}=fixture({levels:{赵云:10},enemy:opposition});
    s.initialTroops=senior;
    idle.initialTroops=junior;
    assert.deepEqual(award(),[]);
    impact(s,t,20);
    assert.equal(award().find(r=>r.name===idle.name)?.mentoring??0,expected);
  }
  const {game,s,t,idle,impact,award}=fixture({level:24,xp:249,levels:{赵云:25}});
  impact(s,t,40);
  assert.deepEqual(award().find(r=>r.name===idle.name),{name:idle.name,amount:1,mentoring:1,from:24,to:25});
  assert.equal(game.battleGeneral(idle).experience,0);
});

test('同一战随军加成与个人贡献合并展示，中途和战报读档均不重复结算',()=>{
  const {game,s,t,idle,impact}=fixture({levels:{赵云:10},xp:50});
  impact(idle,t,576);
  const restored=reload(game);
  for(const model of [game,restored])model.finishBattle('player','敌军粮草耗尽');
  const after=reload(restored);
  const [entry]=after.state.lastBattleReport.growth.filter(r=>r.name===idle.name);
  assert.equal(entry.mentoring,12);
  assert.ok(entry.amount>entry.mentoring);
  assert.equal(entry.to,2);
  const g=find(after,idle.name);
  assert.equal(g.experience,entry.amount-50);
  assert.equal(g.mentorMonth,monthIndex(after.state));
  assert.equal(g.reviewMonth,g.mentorMonth);
  assert.equal(find(after,s.name).mentorMonth,undefined);
  assert.deepEqual(after.state.lastBattleReport.growth,game.state.lastBattleReport.growth);
});

test('主动伤敌按实损和越级差计奖，群攻按伤兵加权且不受顺序或击溃数量影响',()=>{
  const hit=(level,losses=100,routed=false)=>({level,losses,routed});
  assert.deepEqual([1,6,11,21].map(level=>damageExperience(1,[hit(level)])),[10,15,20,30]);
  assert.equal(damageExperience(1,[hit(25,0,true)]),0);
  assert.equal(damageExperience(1,[hit(25,1,true)]),1);
  assert.equal(damageExperience(1,[hit(1,100,true)]),26);
  assert.equal(damageExperience(20,[hit(20)]),5);
  const area=[hit(1,150,true),hit(21,50,true)];
  assert.equal(damageExperience(1,area),14+5+24);
  assert.equal(damageExperience(1,area.reverse()),14+5+24);
  assert.equal(damageExperience(1,[hit(25,5000,true)]),92);
});

test('普攻与火攻按实际伤兵即时发经验，越级出手一次和个人贡献合计高于只随军',()=>{
  for(const spell of [false,true]){
    const {game,b,s,t,staff,award,idle}=fixture({level:6,levels:{刘备:22},targetLevel:16});
    const a=spell?staff:s;
    Object.assign(a,{x:3,y:3,armsType:'步兵',equipmentNames:[]});
    Object.assign(t,{x:4,y:3});
    b.weather='晴';
    b.map.tiles[3][3]=b.map.tiles[3][4]='plain';
    const before=t.troops;
    const preview=game.battleStrikePreview(a,t,spell?'fire':null);
    game.beginBattleEffects();
    if(spell)game.battleSkill(a.id,'fire',t.id);
    else game.battleAttack(a,t);
    const losses=before-t.troops;
    assert.ok(losses>0 && t.troops>0);
    assert.equal(losses,preview.losses);
    const xp=damageExperience(6,[{level:16,losses}]);
    assert.equal(game.takeBattleEffects().find(e=>e.experience)?.experience.gained,xp);
    assert.equal(a.experience,xp);
    const rows=award(),active=rows.find(r=>r.name===a.name),passive=rows.find(r=>r.name===idle.name);
    assert.equal(passive.amount,16);
    assert.equal(active.mentoring,passive.amount);
    assert.ok(xp+active.amount-active.mentoring>passive.amount);
  }
});

test('同一护卫同时分担和吃到溅射，击溃奖励按合计实损只算一次',()=>{
  const {game,b,s,t}=fixture({level:6});
  Object.assign(s,{x:3,y:3,armsType:'步兵',equipmentNames:['方天画戟']});
  Object.assign(t,{x:4,y:3});
  const guard={...t,id:'guard',personId:null,x:4,y:4,level:16,guarding:t.id,
    initialTroops:50,troops:50,status:{},equipmentNames:[]};
  b.units=[s,t,guard];
  b.map.tiles[3][3]=b.map.tiles[3][4]=b.map.tiles[4][4]='plain';
  const before=t.troops;
  const preview=game.battleStrikePreview(s,t);
  assert.deepEqual(preview.secondary.map(row=>row.losses),[49,1]);
  game.battleAttack(s,t);
  assert.equal(guard.troops,0);
  assert.equal(before-t.troops,preview.losses);
  assert.equal(s.experience,damageExperience(6,[{level:t.level,losses:preview.losses},{level:16,losses:50,routed:true}]));
});
