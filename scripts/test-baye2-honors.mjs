import {stories,storyShots,battleStoryRecorder,validMemories} from '../src/game/BondStories.js';
import {monthAudienceEntries} from '../src/game/MonthAudience.js';
import {campaignSummary} from '../src/game/CampaignChronicle.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {officers} from '../src/game/OfficerDefinitions.js';
import {honorsFor,honors} from '../src/game/OfficerHonors.js';
import {attackBondFactor,openBonds,bonds,refreshBonds,studentFor,teamBonds} from '../src/game/OfficerBonds.js';
import {careerFor,civicDeed,validCareer} from '../src/game/OfficerCareer.js';
import {recordCampaignBattle} from '../src/game/CampaignChronicle.js';
import {skillDamage,normalAttackDamage} from '../src/game/BattleCore.js';
import {CITY_POSITIONS} from '../src/game/MapData.js';

const cityId=n=>Object.keys(CITY_POSITIONS).indexOf(n);
function campaign(names=['刘备','关羽','张飞']){
  const city=(name,owner,people)=>({id:cityId(name),name,owner,items:[],troops:200,money:500,food:3000,
    population:2000,loyalty:80,farming:500,commerce:200,generals:people.map(nameOf=>({
      name:nameOf,id:nameOf,cityId:cityId(name),owner,status:'active',force:80,intelligence:88,leadership:80,
      level:12,stamina:100,loyalty:90,armsType:'步兵',equipment:[]
    }))});
  const cities=[city('宛城','刘备',names),city('襄阳','曹操',['曹操','许褚','典韦'])];
  return new GameModel({scenarios:[{year:208,rulers:['刘备','曹操'],cities}],goods:[]},0,'刘备',1);
}

function board(names,foes=['曹操']){
  const unit=(name,i,side)=>({name,side,personId:name,id:side+'-'+i,x:side==='player'?2:3,y:2+i,
    level:12,leadership:85,troops:2000,initialTroops:2000,force:90,intelligence:90,mp:50,maxMp:60,
    resolve:28,status:{},armsType:'步兵'});
  const units=[...names.map((n,i)=>unit(n,i,'player')),...foes.map((n,i)=>unit(n,i,'enemy'))];
  const battle={units,cityDefense:true,mode:'attack',weather:'晴',turn:1,turnLimit:30,log:[],
    map:{width:9,height:9,tiles:Array.from({length:9},()=>Array(9).fill('plain')),objective:{x:8,y:8}},
    supplies:{player:500,enemy:500}};
  openBonds(battle,()=>{});
  return battle;
}

test('全部羁绊引用在册人物，桃园两人入场只加一次，实际部署与恢复一致',()=>{
  assert.equal(bonds.length,12);
  for(const b of bonds)for(const n of b.names)assert.ok(Object.hasOwn(officers,n),n);
  const game=campaign(),[from,to]=game.cities;
  game.openAttackBattle(from,to,from.generals,500,0);
  const b=game.battle,u=b.units[0];
  assert.equal(u.resolve,44);
  const next=GameModel.restore(game.state);
  openBonds(next.battle,()=>assert.fail('读档不能重复触发'));
  assert.equal(next.battle.units[0].resolve,44);
  u.mp=u.maxMp-1;
  refreshBonds(b,()=>{});
  assert.equal(u.mp,u.maxMp);
  b.units[1].status.rout=1;
  b.units[2].status.rout=1;
  u.mp-=3;
  refreshBonds(b,()=>{});
  assert.equal(u.mp,u.maxMp-3);
  assert.deepEqual(teamBonds([{name:'关羽'},{name:'刘备'}],false).map(x=>x.id),['peach']);
  b.bondRules=2;
  assert.throws(()=>GameModel.restore(game.state),/羁绊/);
});

test('五虎按实际站位且不叠加，敌我不能组队，防守羁绊与普通攻击预览一致',()=>{
  const b=board(['关羽','张飞','赵云'],['许褚','典韦']);
  const [u,a,p,t,g]=b.units;
  assert.equal(attackBondFactor(b,u,t),1.08*.88);
  a.status.stone=1;
  p.side='enemy';
  assert.equal(attackBondFactor(b,u,t),.88);
  g.troops=0;
  assert.equal(attackBondFactor(b,u,t),1);
  a.status={};
  assert.equal(attackBondFactor(b,{...u,x:7},t),1);
  const game=Object.create(GameModel.prototype);
  game.state={cities:[],battle:b};
  game.finishBattleIfNeeded=()=>false;
  const before=t.troops,plan=game.battleStrikePreview(u,t);
  assert.match(plan.note,/五虎协击/);
  assert.equal(plan.losses,normalAttackDamage(b,u,t));
  game.battleAttack(u,t);
  assert.equal(before-t.troops,plan.losses);
});

test('河北夹击必须分处敌军两侧，合肥三将限守方，父子、夏侯与南中按距离生效',()=>{
  const b=board(['颜良','文丑'],['张辽','乐进']);
  const [u,p,t]=b.units;
  assert.equal(attackBondFactor(b,u,t),.9);
  Object.assign(p,{x:4,y:2});
  assert.equal(attackBondFactor(b,u,t),1.18*.9);
  b.mode='defend';
  assert.equal(attackBondFactor(b,u,t),1.18);
  for(const [a,d,ratio] of [[['夏侯惇','夏侯渊'],['孟获','祝融夫人'],1.08*.92],[['曹操'],['关羽','关平'],.9]]){
    const map=board(a,d);
    assert.equal(attackBondFactor(map,map.units[0],map.units[a.length]),ratio);
  }
});

test('卧龙凤雏、江东双璧只增强对应的计谋与普攻，脱离范围即失效',()=>{
  for(const [names,skill] of [[['诸葛亮','庞统'],'fire'],[['周瑜','孙策'],'redCliffs']]){
    const b=board(names),[u,a,t]=b.units;
    const boosted=skillDamage(b,u,t,skill);
    if(skill==='redCliffs')assert.equal(attackBondFactor(b,a,t),1.1);
    a.y=7;
    const plain=skillDamage(b,u,t,skill);
    assert.ok(plain>0);
    assert.equal(boosted,Math.round(plain*1.12));
    a.side='enemy'; a.y=3;
    assert.equal(skillDamage(b,u,t,skill),plain);
  }
});

test('二乔解围每轮仅一种异常，双方均受控或友军已退场时无效',()=>{
  const b=board(['大乔','小乔']),[u,a]=b.units;
  u.status={stone:1,bind:1};u.stoneSource='enemy-0';
  a.status.silence=1;
  refreshBonds(b,()=>assert.fail());
  a.status={};
  refreshBonds(b,()=>{});
  assert.deepEqual(u.status,{bind:1});
  assert.equal(u.stoneSource,undefined);
  a.troops=0;
  refreshBonds(b,()=>assert.fail());
  assert.equal(u.status.bind,1);
});

test('同城授业只按月初结算前等级判断，不因武将遍历顺序重复授业',()=>{
  const game=campaign(['刘备','诸葛亮','姜维']),city=game.cities[0];
  const [,teacher,pupil]=city.generals;
  game.runAI=()=>{};
  teacher.level=14;
  pupil.experience=0;
  assert.equal(studentFor(city),pupil);
  game.endMonth();
  assert.equal(pupil.experience,4+6+1,'本月在职经验、授业与宛城步兵驻训各一次');
  assert.equal(city.generals[0].experience,4+1,'同城非弟子只获在职经验与驻训');
  assert.equal(careerFor(game.state,pupil.id).companions.mentor,1);
  teacher.level=pupil.level;
  assert.equal(studentFor(city),null);
  teacher.level=15;teacher.status='captive';
  assert.equal(studentFor(city),null);
});

test('荣誉跨过门槛才记一次，单场峰值保留，离队后不能补得元勋，旧档不伪造日期',()=>{
  const game=campaign(),s=game.state,city=game.cities[0],z=city.generals[1];
  const c=careerFor(s,z.id);
  const b=board(['关羽','张飞']);b.mode='defend';
  const u=b.units[0];
  u.service={damage:500,healed:5000,routed:5,guards:0,rescues:1,arts:1,tactics:100};
  recordCampaignBattle(s,b,'player',city,[],'守住核心');
  assert.deepEqual(b.newHonors.find(h=>h.name===z.name).titles,['一骑当千','妙手回春','神机妙算','危城孤忠']);
  delete u.service;
  for(let i=1;i<100;i++){
    delete b.newHonors;
    if(i>=95){
      b.mode='attack';
      Object.assign(u,b.map.objective);
    }
    recordCampaignBattle(s,b,'player',city,[],i>=95?'攻占城池核心':'守住核心');
  }
  assert.equal(c.bestRout,5);
  assert.equal(c.companions.tigers,100);
  assert.equal(c.events.some(e=>e.result?.routed),false);
  for(let i=0;i<3;i++)civicDeed(s,z,'寻得宝物','find');
  for(let i=0;i<20;i++)civicDeed(s,z,'','administration');
  assert.equal(honorsFor(c,true).filter(h=>h.earned).length,honors.length);
  assert.ok(validCareer(c));
  const archived=structuredClone(c);
  game.captureGeneral(z);
  game.liberateCaptives(city,s.player);
  assert.ok(!honorsFor(c,true).find(h=>h.id==='founder').earned);
  assert.ok(honorsFor(archived,true).find(h=>h.id==='founder').earned);
  delete c.distinctions;
  civicDeed(s,z,'','administration');
  assert.equal(c.distinctions,undefined);
  c.distinctions={fake:2000};
  assert.ok(!validCareer(c));
});

test('敌城无粮不授战功，不增加个人参战数',()=>{
  const game=campaign(),[from,to]=game.cities;
  to.food=0;
  game.openAttackBattle(from,to,from.generals,300,0);
  const c=careerFor(game.state,'刘备');
  assert.equal(c.attacks,0);
  assert.equal(c.distinctions,undefined);
  assert.equal(game.state.lastBattleReport.newHonors,undefined);
});

test('守城由实际部署组成羁绊，预选、落单与非我方归属不触发',()=>{
  const game=campaign(),[home,enemy]=game.cities;
  game.startDefenseBattle(enemy,home,enemy.generals,500);
  assert.equal(game.battle.bondRules,undefined);
  game.deployDefenders(['关羽','张飞']);
  assert.equal(game.battle.units[0].resolve,44);
  game.finishBattle('player','守军坚守30回合');
  assert.equal(careerFor(game.state,'刘备').companions,undefined);
  assert.equal(careerFor(game.state,'关羽').companions.peach,1);
  assert.equal(careerFor(game.state,'张飞').companions.tigers,1);
  assert.equal(game.state.lastBattleReport.newHonors.length,2);
});

test('每组同袍按人物配对写独立故事，双方共用首遇记录',()=>{
  const pairs=bonds.flatMap(b=>b.names.flatMap((a,i)=>b.names.slice(i+1).map(n=>[b.id,...[a,n].sort()].join('/'))));
  assert.deepEqual(stories.map(e=>[e.bond,...e.names.slice().sort()].join('/')).sort(),pairs.sort());
  assert.equal(new Set(stories.map(e=>e.key)).size,pairs.length);
  for(const e of stories){
    const shots=storyShots({key:e.key,city:'宛城',turn:e.bond==='mentor'?0:1});
    assert.deepEqual(shots.map(x=>x.speaker),[...e.names,e.names[0]]);
    assert.ok(shots.every(x=>x.line && x.kind===e.title));
  }
});

test('预览不写生涯，实战仅记录参与者，双方保留同一份回忆并进入纪事',()=>{
  const names=['赵云','关羽','张飞'],g=campaign(['刘备',...names]),s=g.state;
  const b=s.battle=board(names,['典韦','许褚']);
  b.toId=g.cities[1].id;
  const [z,y,f,t]=b.units;
  g.finishBattleIfNeeded=()=>false;
  assert.match(g.battleStrikePreview(z,t).note,/五虎协击/);
  assert.equal(b.newStories,undefined);
  assert.equal(careerFor(s,z.name).memories,undefined);
  g.battleAttack(z,t);
  assert.deepEqual(b.newStories.map(m=>m.key),['flag']);
  b.turn=3;
  battleStoryRecorder(s)('tigers',y,z);
  assert.equal(b.newStories.length,1);
  const m=b.newStories[0];
  assert.equal(m.city,'襄阳');
  assert.equal(m.turn,1);
  assert.equal(careerFor(s,f.name).memories,undefined);
  for(const n of [z.name,y.name])assert.deepEqual(careerFor(s,n).memories,[m]);
  assert.ok(!validMemories([m,m]) && !validMemories([m],f.name));
  assert.ok(!validMemories([{...m,turn:0}]) && !validMemories([{...m,key:'none'}]));
  s.battle=null;
  const archive=campaignSummary(s);
  assert.deepEqual(archive.officers.find(o=>o.name===y.name).career.memories,[m]);
  careerFor(s,y.name).memories[0].key='unknown';
  assert.throws(()=>GameModel.restore(s),/生涯/);
});

test('桃园入场在读档和结算中保留，练习及敌军对战无记录',()=>{
  const g=campaign(),[from,to]=g.cities;
  g.openAttackBattle(from,to,from.generals,500,0);
  const memories=g.battle.newStories;
  assert.ok(memories.some(m=>m.key==='sandals'));
  const restored=GameModel.restore(g.state);
  assert.deepEqual(restored.battle.newStories,memories);
  assert.equal(battleStoryRecorder({...g.state,practice:true}),undefined);
  assert.equal(battleStoryRecorder({...g.state,battle:{...g.battle,rival:{}}}),undefined);
  restored.finishBattle('enemy','撤军');
  assert.deepEqual(restored.state.lastBattleReport.newStories,memories);
  assert.deepEqual(GameModel.restore(restored.state).state.lastBattleReport.newStories,memories);
});

test('二乔解除控制、父子护持在真实效果发生时触发',()=>{
  const names=['大乔','小乔','关羽','关平'],g=campaign(['刘备',...names]);
  const b=g.state.battle=board(names);
  b.toId=g.cities[0].id;
  const record=battleStoryRecorder(g.state);
  refreshBonds(b,()=>{},record);
  assert.equal(b.newStories,undefined);
  b.units[0].status.bind=1;
  refreshBonds(b,()=>{},record);
  attackBondFactor(b,b.units[4],b.units[2],[],record);
  assert.deepEqual(b.newStories.map(m=>stories.find(e=>e.key===m.key).bond),['qiao','guan']);
});

test('月末首次授业演出一次，次月仍获经验，读档可重温旧月',()=>{
  const g=campaign(['刘备','诸葛亮','姜维']),[,teacher,pupil]=g.cities[0].generals;
  g.runAI=()=>{};
  teacher.level=16;
  pupil.experience=0;
  g.endMonth();
  g.endMonth();
  const next=GameModel.restore(g.state);
  const [later,first]=next.worldHistory;
  const tuition=w=>monthAudienceEntries(w,next,()=>'' ).filter(group=>group[0].story);
  assert.equal(tuition(first).length,1);
  assert.equal(tuition(later).length,0);
  assert.equal(pupil.experience,2*(4+6+1),'宛城驻训和授业均按月结算');
  for(const n of ['诸葛亮','姜维'])assert.equal(careerFor(next.state,n).memories.length,1);
});

test('卧龙凤雏只有成功伤敌才会留下故事',()=>{
  const names=['诸葛亮','庞统'],g=campaign(['刘备',...names]);
  const b=g.state.battle=board(names),[u,,t]=b.units;
  b.toId=g.cities[1].id;
  u.specialty='火攻';
  g.finishBattleIfNeeded=()=>false;
  b.weather='雨';
  assert.throws(()=>g.battleSkillForSide(u.id,'fire',t.id,'player'),/天气/);
  assert.equal(b.newStories,undefined);
  b.weather='晴';
  g.battleSkillForSide(u.id,'fire',t.id,'player',()=>assert.fail('不应抽取命中率'));
  assert.equal(b.newStories[0].key,'chess');
});
