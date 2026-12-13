import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../src/game/GameModel.js';
import { officers } from '../src/game/OfficerDefinitions.js';
import { artId, arts, awakenings, awakeningPlan, validateResolve } from '../src/game/BattleArts.js';
import {schools,artOutcome} from '../src/game/ArtTactics.js';
import {branches} from '../src/game/ArmyBranches.js';
import { skillDamage, skillRecipients, normalAttackDamage, skillLearningPath, skillError, availableSkills } from '../src/game/BattleCore.js';
import { bestSkill } from '../src/game/BattleActionScores.js';
import { planAdvancedAutoBattleAction } from '../src/game/AdvancedAutoBattle.js';

function board(name,side='player'){
  const g=Object.create(GameModel.prototype);
  const u={id:side+'-0',side,name,x:2,y:3,force:90,leadership:80,intelligence:85,mp:20,maxMp:60,
    resolve:100,troops:2200,initialTroops:2200,level:20,armsType:'步兵',status:{}};
  const enemy=side==='player'?'enemy':'player';
  const v={...u,id:enemy+'-0',side:enemy,name:'韩当',x:3,status:{}};
  const a={...u,id:side+'-1',name:'李典',y:4,status:{},acted:true};
  const map={width:9,height:9,hasWalls:true,objective:{x:8,y:8},tiles:Array.from({length:9},()=>Array(9).fill('plain'))};
  const b={mode:'attack',units:[u,v,a],map,turn:5,turnLimit:30,supplies:{enemy:300,player:300},initialSupplies:{enemy:360,player:360},weather:'晴',log:[]};
  g.state={battle:b,cities:[]};
  g.beginBattleEffects();
  const cast=t=>g.battleSkillForSide(u.id,artId(u),t.id,side,()=>{throw Error('不应掷骰')});
  return {b,g,u,v,a,cast};
}

test('全名册每人一门战法，12级解锁，换装转兵不改变，守军不学',()=>{
  const seen=new Set();
  for(const name of Object.keys(officers)){
    const {b,u,v}=board(name);
    const id=artId(u);
    seen.add(id);
    assert.ok(arts[id] && awakenings[id],name);
    assert.equal(skillLearningPath(u).get(id),12);
    assert.equal(availableSkills(b,u).filter(s=>s.resolveCost).length,1);
    assert.equal(artId({...u,force:0,intelligence:120,armsType:'玄兵'}),id);
    assert.match(skillError(b,{...u,level:11},id),/12/);
    assert.equal(skillError(b,{...u,level:12},id),null);
    assert.equal(awakeningPlan(b,{...u,level:19},id,v),null);
    assert.ok(awakeningPlan(b,u,id,v)?.note);
    assert.ok(!artId({...u,personId:null}));
  }
  assert.deepEqual(seen,new Set(Object.keys(arts)));
});

test('陷阵突击受墙阻隔，敌我同规则，回锋在落点固守，战意仅扣一次',()=>{
  for(const side of ['player','enemy']){
    const {g,b,u,v,cast}=board('廖化',side);
    v.x=4;
    b.map.tiles[3][3]='wall';
    assert.throws(()=>cast(v),/范围/);
    assert.equal(u.resolve,100);
    b.map.tiles[3][3]='plain';
    const before=structuredClone(b);
    const p=g.battleStrikePreview(u,v,'breakingRanks');
    const choice=bestSkill(b,u,{signatureOnly:true});
    assert.equal(choice.skillId,'breakingRanks');
    assert.deepEqual(b,before);
    cast(v);
    assert.equal(u.holding,true);
    assert.equal(u.mp,20);
    assert.equal(u.resolve,0);
    assert.equal(v.troops,2200-p.losses);
    assert.deepEqual(g.takeBattleEffects()[0].awakening,p.awakening);
    assert.throws(()=>cast(v),/无法行动/);
  }
});

test('同袍相济不救无伤者，聚策按缺口挑三人，截断溢出，保留奇门',()=>{
  const {g,b,u,a,cast}=board('孙乾');
  assert.throws(()=>cast(a),/无需救治/);
  assert.equal(bestSkill(b,u,{signatureOnly:true}),null);
  a.troops-=700;
  a.status={ward:1,silence:1};
  a.mp=58;
  const ally=(id,x,y,mp)=>({...a,id,x,y,mp,troops:2200,status:{}});
  const c=ally('c',1,3,35),d=ally('d',2,2,59),far=ally('f',0,0,0),lost=ally('l',1,2,0);
  lost.troops=0;
  b.units.push(c,d,far,lost);
  const p=g.battleStrikePreview(u,a,'fieldAid');
  assert.match(p.awakening.note,/3 队.*14/);
  assert.equal(bestSkill(b,u,{signatureOnly:true}).targetId,a.id);
  cast(a);
  assert.equal(a.troops,2150);
  assert.deepEqual(a.status,{ward:1});
  assert.deepEqual([u,a,c,d,far,lost].map(x=>x.mp),[26,60,41,59,0,0]);
  assert.equal(u.resolve,0);
  assert.equal(a.resolve,100);
});

test('同袍相济允许为满兵被控者解围，自动作战能使用，预演不写回',()=>{
  const {b,u,a,g,cast}=board('孙乾');
  u.moved=true;
  b.units[1].x=7;
  a.troops--;
  assert.notEqual(planAdvancedAutoBattleAction(b)?.skillId,'fieldAid');
  assert.equal(bestSkill(b,u,{signatureOnly:true}),null);
  a.troops++;
  a.status={stone:1};
  const before=structuredClone(b);
  const choice=planAdvancedAutoBattleAction(b);
  assert.equal(choice.skillId,'fieldAid');
  assert.deepEqual(b,before);
  cast(a);
  assert.deepEqual(a.status,{});
  assert.equal(a.troops,2200);
  assert.equal(g.takeBattleEffects()[0].skillId,'reinforcements');
});

test('断策不透支也不追扣退场者，预览与实战一致',()=>{
  for (const [troops,mp,remaining] of [[2200,20,8],[2200,5,0],[2200,0,0],[1,20,20]]){
    const {b,g,u,v,cast}=board('关羽');
    b.units.push({...v,id:'reserve',x:6});
    Object.assign(v,{troops,mp});
    const p=g.battleStrikePreview(u,v,'crescent');
    assert.equal(Boolean(p.awakening),mp!==remaining);
    cast(v);
    assert.equal(v.mp,remaining);
    assert.equal(u.mp,20);
  }
});

test('施展当次从19升20不会提前觉醒，下次施展才生效',()=>{
  const {g,u,v,cast}=board('廖化');
  u.level=19;
  g.battleExperience=unit=>{unit.level++};
  cast(v);
  assert.equal(u.level,20);
  assert.ok(!u.holding);
  Object.assign(u,{acted:false,resolve:100});
  cast(v);
  assert.equal(u.holding,true);
});

test('阵法可恢复计谋点，不重置行动，拒绝非法战意或固守存档',()=>{
  const {g,u,a,cast}=board('曹操');
  const p=g.battleStrikePreview(u,u,'weiBanner');
  cast(u);
  assert.equal(u.mp,26);
  assert.equal(a.mp,26);
  assert.equal(u.acted,true);
  assert.deepEqual(g.takeBattleEffects()[0].awakening,p.awakening);
  validateResolve(u);
  for (const invalid of [{resolve:101},{hitsTaken:3},{holding:'true'}])
    assert.throws(()=>validateResolve({...u,...invalid}),/战意/);
});

test('真实施放按友军实得记一次救援，技能预览不写战绩',()=>{
  const {g,u,a,cast}=board('孙乾');
  u.personId='孙乾';
  g.state.chronicle={officers:{孙乾:{career:{serving:true}}}};
  a.troops-=240;
  a.status={silence:1};
  g.battleStrikePreview(u,a,'fieldAid');
  assert.equal(u.service,undefined);
  cast(a);
  assert.deepEqual([u.service.healed,u.service.arts,u.service.rescues],[240,1,1]);
});

test('新战法双方可用，预览无副作用，实际只消耗一次战意',()=>{
  for(const name of '庞统 陆逊 甘宁 许褚 姜维 邓艾 貂蝉 大乔 小乔 孙尚香 黄月英 甄姬 蔡文姬 祝融夫人 鲍三娘'.split(' ')){
    for(const side of ['player','enemy']){
      const {b,g,u,v,a,cast}=board(name,side);
      if(name==='孙尚香')v.x++;
      a.troops-=600;
      const id=artId(u);
      assert.ok(!['breakingRanks','fieldAid'].includes(id));
      const t=arts[id].target==='enemy'?v:name==='黄月英'?u:a;
      const before=structuredClone(b);
      const p=g.battleStrikePreview(u,t,id);
      assert.ok(p,name);
      assert.equal(bestSkill(b,u,{signatureOnly:true,autoBattle:true})?.skillId,id,name);
      assert.deepEqual(b,before);
      cast(t);
      const fx=g.takeBattleEffects()[0];
      assert.equal(fx.artId,id);
      assert.equal(fx.impacts.length,1+p.additionalTargets);
      assert.equal(t.troops,before.units.find(z=>z.id===t.id).troops+p.healing-p.losses,name);
      assert.deepEqual(fx.awakening??null,p.awakening);
      assert.deepEqual([u.acted,u.resolve],[true,0]);
      validateResolve(u);
    }
  }
});

test('连环只传相邻三队，首队退场仍按出手瞬间结算；火烧连营只烧四邻陆军',()=>{
  for(const [name,count] of [['庞统',3],['陆逊',2]]){
    const {b,g,u,v,cast}=board(name);
    const far={...v,id:'far',x:5}, mid={...v,id:'mid',x:4};
    b.units.push(far,mid,{...v,id:'apart',x:1});
    const id=artId(u);
    v.troops=1;
    assert.deepEqual(skillRecipients(b,u,id,v).map(z=>z.id),[v.id,'mid','far'].slice(0,count));
    b.map.tiles[3][4]='wall';
    assert.equal(skillRecipients(b,u,id,v).length,1);
    if(name==='陆逊'){
      b.map.tiles[3][4]='ford';
      assert.equal(skillRecipients(b,u,id,v).length,1);
      b.weather='雨';
      assert.throws(()=>cast(v),/天气/);
      b.weather='晴';
    }
    b.map.tiles[3][4]='plain';
    const plan=bestSkill(b,u,{signatureOnly:true});
    if(name==='陆逊')assert.equal(plan.targetId,mid.id);
    const p=g.battleStrikePreview(u,v,id);
    const before=b.units.reduce((sum,z)=>sum+z.troops,0);
    cast(v);
    assert.equal(before-b.units.reduce((sum,z)=>sum+z.troops,0),p.combinedLoss);
    assert.ok(mid.troops<2200);
    assert.equal(far.troops<2200,count===3);
  }
});

test('枭姬移动后追射，烈焰飞刀命中上限三队；同距按行列稳定选择',()=>{
  for(const name of ['孙尚香','祝融夫人']){
    const {b,u,v}=board(name);
    v.x=4;
    b.units.push({...v,x:3,y:4,id:'south'},{...v,x:3,y:2,id:'north'},{...v,x:0,id:'west'});
    const targets=()=>skillRecipients(b,u,artId(u),v).map(z=>z.id);
    assert.equal(targets().length,name==='孙尚香'?1:3);
    u.moved=true;
    const ids=targets();
    assert.deepEqual(ids,name==='孙尚香'?[v.id,'north']:[v.id,'north','south']);
    b.units.reverse();
    assert.deepEqual(targets(),ids);
  }
});

test('地形、行军、计谋点改变战法，易伤只保留至下次己方行动',()=>{
  for(const name of ['甘宁','邓艾','姜维','鲍三娘']){
    const {b,u,v,cast}=board(name);
    u.mp=u.maxMp;
    const normal=skillDamage(b,u,v,artId(u));
    if(name==='甘宁')b.map.tiles[v.y][v.x]='ford';
    if(name==='邓艾')b.map.tiles[u.y][u.x]='forest';
    if(name==='姜维')u.mp=0;
    Object.assign(u,{moved:true,moveDistance:2});
    assert.ok(skillDamage(b,u,v,artId(u))>normal,name);
    cast(v);
    if(name==='姜维')assert.equal(u.mp,22);
    if(name==='鲍三娘')assert.ok(u.holding);
  }
  const {b,g,u,v,cast}=board('许褚');
  const attacker=structuredClone(v);
  const hit=()=>normalAttackDamage(b,attacker,u);
  const base=hit();
  cast(v);
  g.beginCombatSide('enemy');
  assert.equal(hit(),Math.round(base*1.3));
  g.beginCombatSide('player');
  assert.equal(hit(),base);
});

test('奇门抵御牵制，不覆盖既有状态，胡笳保留奇门',()=>{
  for(const name of ['貂蝉','甄姬','大乔']){
    const {u,v,cast}=board(name);
    v.status={ward:1};
    assert.throws(()=>cast(v),/奇门/);
    assert.equal(u.resolve,100);
    v.status={dread:1};
    cast(v);
    assert.deepEqual(v.status,{dread:1,[arts[artId(u)].condition]:1});
    if(name==='甄姬')assert.equal(v.mp,0);
  }
  const {a,cast}=board('蔡文姬');
  a.status={bind:1,ward:1};
  cast(a);
  assert.deepEqual(a.status,{ward:1});
});

test('清音、聚策、授策按实际缺口叠加，无需回谋时不能发动；木牛流马不溢粮、不重复',()=>{
  const {b,u,a,cast}=board('小乔');
  u.branch='advisor';
  u.mp=58;
  a.mp=0;
  const reserve={...a,id:'garrison',mp:0,personId:null};
  b.units.push(reserve);
  cast(a);
  assert.deepEqual([u.mp,a.mp,reserve.mp,u.resolve],[60,34,0,0]);
  Object.assign(u,{acted:false,resolve:100});
  assert.throws(()=>cast(u),/无需/);
  const team=board('黄月英');
  team.b.supplies.player=350;
  team.cast(team.u);
  assert.equal(team.b.supplies.player,360);
  assert.equal(team.g.takeBattleEffects()[0].supplies.gain,10);
  team.b.supplies.player=120;
  Object.assign(team.u,{acted:false,resolve:100});
  assert.throws(()=>team.cast(team.u),/已经运粮/);
  assert.throws(()=>validateResolve({...team.u,name:'小乔'}),/战意/);
});

test('十二路线各有战法联动，未满足条件不触发，觉醒与固守不重复',()=>{
  const guard=board('周仓');
  guard.u.branch='shield';
  guard.b.map.tiles[guard.u.y][guard.u.x]='bridge';
  guard.cast(guard.u);
  assert.equal(guard.u.mp,20+6+8);
  assert.ok(guard.u.holding);
  assert.deepEqual(Object.keys(schools).sort(),Object.keys(branches).sort());
  for(const branch of Object.keys(schools)){
    const {b,u,v,a}=board('关羽');
    Object.assign(u,{branch,level:12,armsType:branches[branch].army});
    const plan=()=>artOutcome(b,u,artId(u),v);
    a.x=7;
    v.x=7;
    u.moved=true;
    if(branch==='marksman')v.x=3;
    if(branch==='marine')u.moved=false;
    assert.equal(plan(),null,branch);
    Object.assign(u,{moved:branch!=='volley',chargeDir:1,moveDistance:branch==='volley'?0:2});
    a.x=2;
    v.x=3;
    b.weather='风';
    b.map.tiles[u.y][u.x]=branch==='tower'?'ford':branch==='marksman'?'mountain':'bridge';
    b.map.tiles[v.y][v.x]='gate';
    const p=plan();
    assert.ok(p.note.includes(schools[branch].name),branch);
    if(schools[branch].hold)assert.ok(p.holding);
    else assert.equal(p.points[0].value,20+schools[branch].mp);
  }
});

test('托管看连营收益选中间目标，不为少量计谋点或粮草耗尽战意',()=>{
  const {b,u,v}=board('陆逊');
  u.moved=true;
  b.units.push({...v,x:4,id:'mid'},{...v,x:5,id:'far'});
  const state=structuredClone(b);
  const action=planAdvancedAutoBattleAction(b);
  assert.deepEqual([action.skillId,action.targetId],['burningCamp','mid']);
  assert.deepEqual(b,state);
  for(const name of ['小乔','黄月英']){
    const {b,u,a}=board(name);
    u.mp=59;
    a.mp=59;
    b.supplies.player=359;
    assert.equal(bestSkill(b,u,{signatureOnly:true}),null);
    assert.notEqual(planAdvancedAutoBattleAction(b)?.skillId,artId(u));
    assert.equal(skillError(b,u,artId(u),u),null);
  }
});
