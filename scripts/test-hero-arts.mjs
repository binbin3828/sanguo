import test from 'node:test';
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {officers} from '../src/game/OfficerDefinitions.js';
import {GameModel} from '../src/game/GameModel.js';
import {arts,artId,awakenings,cleansingArt,validateResolve,validateFields} from '../src/game/BattleArts.js';
import {battleSkillInfo} from '../src/game/BattleSkillInfo.js';
import {battleSkillCue,heroCues} from '../src/game/BattleSkillVfx.js';
import {skillAudioCues} from '../src/game/BattleSkillAudio.js';
import {skillDamage,skillError,skillRecipients,skillLearningPath} from '../src/game/BattleCore.js';
import {bestSkill} from '../src/game/BattleActionScores.js';
import {activeGuard,strikePlan} from '../src/game/StrikePlan.js';
import {planAdvancedAutoBattleAction} from '../src/game/AdvancedAutoBattle.js';
import {parseImport} from '../src/game/SaveStore.js';

const catalog=await realCatalog();
const added=Object.entries(arts).filter(([,a])=>a.hero);
const sig=name=>artId({name,leadership:80});
function fixture(name,side='player',level=12){
  const g=Object.create(GameModel.prototype);
  const opponent=side==='player'?'enemy':'player';
  const make=(faction,n,who,x,y)=>({
    id:faction+'-'+n,side:faction,personId:who,name:who,buildRules:1,fieldPath:'command',x,y,force:86,leadership:84,
    intelligence:90,mp:24,maxMp:68,resolve:100,troops:2200,initialTroops:2200,
    level,armsType:'步兵',status:{},equipmentNames:[]
  });
  const u=make(side,0,name,4,4),a=make(side,1,'廖化',4,5),v=make(opponent,0,'韩当',5,4);
  const id=artId(u),skill=arts[id];
  if(['rapidMarch','twinBows','whiteHorse'].includes(id))v.x++;
  const t=skill.target==='enemy'?v:a;
  a.acted=true;
  a.troops=1120;
  const map={width:10,height:9,hasWalls:true,objective:{x:9,y:8},tiles:Array.from({length:9},()=>Array(10).fill('plain'))};
  const b={buildRules:1,mode:'attack',units:[u,v,a],map,turn:6,turnLimit:30,rngState:950,
    supplies:{enemy:150,player:150},initialSupplies:{enemy:300,player:300},weather:'晴',log:[]};
  g.state={battle:b,cities:[]};
  g.beginBattleEffects();
  const cast=(target=t)=>g.battleSkillForSide(u.id,id,target.id,side,()=>{throw Error('战法无需掷骰')});
  const place=(unit,tile)=>map.tiles[unit.y][unit.x]=tile;
  const damage=()=>skillDamage(b,u,t,id);
  return {g,u,v,a,b,id,t,skill,make,cast,place,damage};
}

test('四剧本覆盖 64 门个人战法与两门通用战法，新增武将都有实际出场剧本、觉醒、说明、画面和音效',()=>{
  const roll=catalog.scenarios.flatMap(s=>s.cities.flatMap(c=>c.generals).concat(s.arrivals.map(a=>a.general)));
  const names=new Set(roll.map(g=>g.name));
  assert.equal(names.size,339);
  assert.equal(added.length,32);
  assert.equal(new Set(added.map(([,a])=>a.hero)).size,32);
  const unique=[...names].map(sig).filter(id=>!['breakingRanks','fieldAid'].includes(id));
  assert.equal(unique.length,64);
  assert.equal(new Set(unique).size,64);
  assert.equal(new Set(Object.values(arts).map(s=>s.name)).size,66);
  assert.equal(new Set(added.map(([id])=>heroCues[id].scene)).size,32);
  for(const [id,s] of added){
    assert.ok(names.has(s.hero),s.hero);
    assert.equal(sig(s.hero),id);
    assert.ok(awakenings[id]?.description);
    assert.equal(battleSkillInfo(id,12).effects,s.description);
    const cue=battleSkillCue({type:'cast',artId:id,skillId:s.cue});
    assert.ok(cue?.scene && cue.windup && cue.tail && skillAudioCues[s.cue]);
    assert.ok(s.mask.every(row=>row.length===s.mask.length));
  }
});

test('新增 32 门战法的双方施放、12 级与 20 级共 128 次，AI、预览、实得和战意一致',()=>{
  for(const [,s] of added)for(const side of ['player','enemy'])for(const level of [12,20]){
    const {g,u,b,id,t,skill,cast}=fixture(s.hero,side,level);
    const before=structuredClone(b);
    assert.equal(skillLearningPath(u).get(id),12);
    assert.match(skillError(b,{...u,level:11},id),/12/);
    assert.match(skillError(b,{...u,resolve:99},id),/战意/);
    assert.equal(skillError(b,u,id,t),null);
    const p=g.battleStrikePreview(u,t,id);
    const plan=bestSkill(b,u,{signatureOnly:true,autoBattle:true});
    assert.equal(plan?.skillId,id,s.hero);
    assert.equal(plan?.targetId,t.id,s.hero);
    assert.deepEqual(b,before);
    assert.equal(p.success,1);
    cast();
    const effect=g.takeBattleEffects()[0];
    assert.equal(effect.artId,id);
    assert.equal(effect.impacts.length,p.additionalTargets+1);
    assert.deepEqual(effect.awakening??null,p.awakening);
    for(const point of p.awakening?.points||[])assert.equal(b.units.find(x=>x.id===point.unitId).mp,point.value);
    assert.equal(t.troops,before.units.find(x=>x.id===t.id).troops+p.healing-p.losses,s.hero);
    if(skill.guards)assert.equal(u.guarding,t.id);
    if(skill.condition)assert.equal(t.status[skill.condition],1);
    assert.equal(b.supplies[t.side],before.supplies[t.side]-p.supplyLoss);
    assert.deepEqual([u.resolve,u.acted,b.rngState],[0,true,before.rngState]);
    validateResolve(u);
    assert.throws(()=>cast(),/行动/);
  }
});

test('第 54 轮战中存档只沿用原战法，覆盖双方的 11、12 和 20 级',()=>{
  for(const [id,s] of added)for(const side of ['player','enemy']){
    const {u,b,t}=fixture(s.hero,side);
    const [,,force,int]=officers[s.hero];
    const previous=force>=int?'breakingRanks':'fieldAid';
    const legacy={...u};
    delete legacy.buildRules;
    for(const level of [11,12,20]){
      legacy.level=level;
      assert.equal(artId(legacy),previous);
      assert.equal(skillLearningPath(legacy).get(previous),12);
      assert.equal(skillLearningPath(legacy).has(id),false);
      assert.match(skillError(b,legacy,id,t),/未习得/);
      assert.equal(artId({...legacy,buildRules:1}),id);
    }
  }
});

test('夏侯惇在旧战和新战正式读档后，均沿用部署时的战法版本',()=>{
  const reload=state=>GameModel.restore(parseImport(JSON.stringify({format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state})).state,catalog);
  const game=new GameModel(catalog,2,'曹操',5502);
  const source=game.cities.find(c=>c.name==='河内');
  const target=game.expeditionTargets(source).find(c=>c.name==='天水');
  const caster=game.generals(source.id).find(p=>p.name==='夏侯惇');
  Object.assign(caster,{troops:1000,level:12});
  game.openAttackBattle(source,target,[caster],400,0);
  const read=g=>g.battle.units.find(u=>u.personId===caster.id);
  assert.equal(artId(read(reload(game.state))),'unbroken');
  // This historical format predates both tactical command and officer builds.
  delete game.battle.command;
  delete game.battle.buildRules;
  for(const u of game.battle.units){delete u.buildRules; delete u.fieldPath;}
  assert.equal(artId(read(reload(game.state))),'breakingRanks');
});

test('新控制均受奇门、同类控制、城墙限制，火船看风雨与水陆',()=>{
  for(const [id,s] of added){
    const {u,v,b,t,place}=fixture(s.hero);
    if(s.heroControl) {
      v.status={ward:1};
      assert.match(skillError(b,u,id,v),/奇门/);
      v.status={[s.condition]:1};
      assert.match(skillError(b,u,id,v),/此类/);
    }
    t.status={};
    if(s.mask.length>=5){
      t.x=6;t.y=4;
      b.map.tiles[4][5]='wall';
      assert.match(skillError(b,u,id,t),/范围/,s.hero);
    }
    place(t,'wall');
    assert.match(skillError(b,u,id,t),/范围/);
  }
  const {b,t,u,id,place,damage}=fixture('黄盖');
  assert.equal(damage(),487);
  place(u,'ford');
  assert.equal(damage(),658);
  b.weather='风';
  assert.ok(damage()>658);
  b.weather='雨';
  assert.match(skillError(b,u,id,t),/天气/);
  b.weather='晴';
  place(t,'river');
  assert.match(skillError(b,u,id,t),/地形/);
});

test('曹仁与周泰护卫阻止重复、相互护卫，进退后分担与固守按真实相邻关系生效',()=>{
  for(const name of ['曹仁','周泰']){
    const {g,b,u,v,a,t,cast,place,id}=fixture(name);
    place(u,'gate');
    a.troops=600;
    Object.assign(v,{x:5,y:5});
    const raw=strikePlan(b,v,a).hit.losses;
    assert.equal(skillError(b,u,id,u),'目标不在施展范围');
    a.guarding=u.id;
    assert.match(skillError(b,u,id,t),/护卫/);
    delete a.guarding;
    const preview=g.battleStrikePreview(u,t,id);
    assert.equal(preview.awakening.holding,true);
    cast();
    assert.equal(u.holding,true);
    assert.equal(activeGuard(b,a),u);
    assert.equal(a.mp,name==='曹仁'?36:24);
    const protectedHit=strikePlan(b,v,a);
    assert.equal(protectedHit.hit.losses,Math.ceil(raw/2));
    assert.equal(protectedHit.secondary[0].losses,Math.floor(raw/2));
    u.x-=1;
    assert.equal(activeGuard(b,a),undefined);
  }
});

test('护卫存档防伪，禁止伪造武将、敌我、重复或相互保护，换位与退场的旧指令允许续读',()=>{
  const {b,u,a,v,make,cast}=fixture('周泰');
  cast();
  validateFields(b);
  a.x=6;
  validateFields(b);
  for(const guard of [v.id,u.id,'无此人']) {
    u.guarding=guard;
    assert.throws(()=>validateFields(b),/护卫/);
  }
  u.guarding=a.id;
  u.name='夏侯惇';
  assert.throws(()=>validateFields(b),/护卫/);
  u.name='周泰';
  const second=make('player',2,'曹仁',7,5);
  second.guarding=a.id;
  b.units.push(second);
  assert.throws(()=>validateFields(b),/重复/);
  u.troops=0;
  validateFields(b);
  a.name='典韦';
  a.guarding=second.id;
  assert.throws(()=>validateFields(b),/重复/);
});

test('辅助战法拒绝无伤目标，解除异常保留奇门，军师与装备加成不重复结算',()=>{
  for(const [id,s] of added.filter(([id])=>cleansingArt(id))){
    const {u,a,b,damage,cast}=fixture(s.hero);
    assert.match(skillError(b,u,id,u),/无需救治/);
    const raw=damage();
    u.equipmentNames=['青囊书'];
    assert.equal(damage(),Math.floor(raw*1.2));
    a.troops=a.initialTroops;
    a.status={ward:1,confusion:1,stone:1};
    cast();
    assert.deepEqual(a.status,{ward:1});
    assert.equal(a.troops,a.initialTroops);
  }
  const {u,v,cast}=fixture('贾诩','player',20);
  u.equipmentNames=['鬼谷子'];
  v.mp=50;
  cast();
  assert.equal(v.mp,18);
  const mirror=fixture('水镜先生','player',20);
  mirror.a.mp=56;
  mirror.cast();
  assert.equal(mirror.a.mp,68);
});

test('山林、据点、移动、骑射、夹击与支援人数改变对应战法的实战预估',()=>{
  for(const [name,change] of [
    ['魏延',({u,place})=>place(u,'forest')],['夏侯惇',({u})=>u.initialTroops=u.troops*2],
    ['夏侯渊',({u})=>Object.assign(u,{moved:true,moveDistance:2})],['徐晃',({v})=>v.holding=true],
    ['法正',({a})=>Object.assign(a,{x:5,y:5})],['孙策',({u})=>Object.assign(u,{moved:true,moveDistance:2})],
    ['公孙瓒',({u})=>Object.assign(u,{armsType:'骑兵',moved:true})],['陈宫',({a})=>Object.assign(a,{x:6,y:4})],
    ['庞德',({v})=>v.troops++],['吕蒙',({place,u})=>place(u,'bridge')],['钟会',({place,v})=>place(v,'gate')],
    ['鲁肃',({place,a})=>place(a,'ford')],['左慈',({b})=>b.weather='冰雹'],['陆抗',({place,a})=>place(a,'bridge')],
    ['王平',({place,a})=>place(a,'forest')],['徐庶',({v})=>Object.assign(v,{x:5,y:5})],
    ['袁绍',({b,make})=>b.units.push(make('player',2,'刘备',3,3),make('player',3,'关羽',4,3))]
  ]){
    const f=fixture(name),before=f.damage();
    change(f);
    assert.ok(f.damage()>before,name);
  }
});

test('目标顺序遵守选点，友军急救链不会跨越无伤者，损益预览与实际队列一致',()=>{
  for(const name of ['陆抗','荀攸','张郃','文鸯','太史慈','高顺','黄盖','荀彧']){
    const {b,g,u,t,id,make,cast,skill}=fixture(name);
    const friend=skill.target==='ally';
    const other=make(t.side,2,'王双',t.x+1,t.y);
    const more=make(t.side,3,'刘岱',t.x,t.y+1);
    if(!friend){other.x=t.x;other.y=t.y-1;more.x=t.x+1;more.y=t.y;}
    other.troops=more.troops=1450;
    b.units.push(other,more);
    if(name==='陆抗'){
      other.troops=other.initialTroops;
      assert.ok(!skillRecipients(b,u,id,t).includes(other));
      other.troops=1450;
    }
    if(name==='张郃'){
      assert.equal(skillRecipients(b,u,id,t).length,1);
      u.moved=true;
    }
    const p=g.battleStrikePreview(u,t,id);
    const before=b.units.map(x=>x.troops);
    assert.ok(p.additionalTargets>0,name);
    cast();
    const actual=b.units.reduce((n,x,i)=>n+Math.abs(before[i]-x.troops),0);
    assert.equal(actual,friend?p.combinedHealing:p.combinedLoss,name);
  }
});

test('双侧自动决策能识别获益的护卫、净化、破阵与禁咒，评估过程不改战局',()=>{
  for(const name of ['曹仁','周泰','荀彧','徐晃','法正']){
    const {b,u,a,v,id,skill}=fixture(name);
    a.troops=320;
    if(skill.guards) {Object.assign(v,{x:4,y:6});u.mp=0;a.status={};}
    if(skill.cleanse)a.status={stone:1};
    if(name==='徐晃')v.holding=true;
    u.moved=true;
    const before=structuredClone(b);
    assert.equal(bestSkill(b,u,{signatureOnly:true})?.skillId,id,name);
    const plan=planAdvancedAutoBattleAction(b);
    assert.equal(plan?.skillId,id,name+' '+JSON.stringify(plan));
    assert.deepEqual(b,before);
  }
});

test('荀彧按实得在单体援兵与群体战法间切换，计谋点不足时仍会以战意解围',()=>{
  for(const side of ['player','enemy']) {
    const {g,u,b,a,id}=fixture('荀彧',side);
    u.moved=true;
    a.troops=320;
    const choose=()=>[bestSkill(b,u)?.skillId,...(side==='player'?[planAdvancedAutoBattleAction(b)?.skillId]:[])];
    const expect=skill=>assert.deepEqual(choose(),side==='player'?[skill,skill]:[skill]);
    const single=g.battleStrikePreview(u,a,'reinforce'),rescue=g.battleStrikePreview(u,a,id);
    assert.equal(single.healing,600);
    assert.equal(rescue.combinedHealing,450);
    assert.ok(single.healing*single.success>rescue.combinedHealing);
    expect('reinforce');
    a.status={stone:1};
    expect(id);
    a.status={};
    u.troops-=550;
    assert.equal(g.battleStrikePreview(u,a,id).combinedHealing,900);
    expect(id);
    u.troops=u.initialTroops;
    a.status={confusion:1};
    u.mp=0;
    expect(id);
  }
});
