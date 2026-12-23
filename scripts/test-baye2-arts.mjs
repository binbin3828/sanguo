import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../src/game/GameModel.js';
import { newRound, resolveValue, takeHit, resolveAction, arts, artId } from '../src/game/BattleArts.js';
import { isPhysical } from '../src/game/CombatRatings.js';
import { officers } from '../src/game/OfficerDefinitions.js';
import { attackDamage, skillDamage, skillStatus, reachableTiles, skillError, battleTroopCapacity, rangeCells, availableSkills } from '../src/game/BattleCore.js';
import { bestSkill } from '../src/game/BattleActionScores.js';
import { battleSkillInfo } from '../src/game/BattleSkillInfo.js';

function fixture(name='赵云', side='player') {
  const game=Object.create(GameModel.prototype);
  const other=side==='player'?'enemy':'player';
  const a={id:side+'-0',side,name,level:12,force:95,intelligence:82,leadership:90,armsType:'步兵',
    troops:2100,x:1,y:2,mp:0,maxMp:70,status:{},resolve:100};
  const b={...a,name:'张辽',id:other+'-0',side:other,x:2,status:{}};
  const c={...a,name:'李典',id:side+'-1',x:1,y:1,status:{}};
  const map={width:5,height:5,tiles:Array.from({length:5},()=>Array(5).fill('plain')),objective:{x:4,y:4}};
  const battle={map,units:[a,b,c],rangeRule:'balance16',mode:'attack',turn:4,supplies:{player:500,enemy:500},weather:'晴',log:[]};
  game.state={cities:[],battle};
  game.beginBattleEffects();
  return {game,battle,a,b,c};
}

test('每门物理绝技都继承主动增伤、保留残兵伤害，普攻射程外不虚报普攻兵损',()=>{
  const names=new Map(Object.keys(officers).map(name=>[artId({name,leadership:90}),name]));
  for(const [id,skill] of Object.entries(arts)){
    if(!isPhysical(id))continue;
    const {game,battle,a,b}=fixture(names.get(id));
    Object.assign(a,{buildRules:1,personId:1,level:25,initialTroops:a.troops,moved:true,moveDistance:3});
    battle.buildRules=1;
    b.troops=b.initialTroops=4000;
    const center=Math.floor(skill.mask.length/2);
    b.x=a.x+skill.mask[center].indexOf('1',center+1)-center;
    assert.equal(skillError(battle,a,id,b),null,id);
    const raw=skillDamage(battle,a,b,id);
    a.equipmentNames=['赤兔'];
    const enhanced=skillDamage(battle,a,b,id);
    assert.ok(enhanced>raw,id);
    const normal=game.battleStrikePreview(a,b);
    const p=game.battleStrikePreview(a,b,id);
    assert.equal(p.comparison.normalLoss,normal?.losses,id);
    assert.equal(!!p.comparison.blocked,!normal,id);
    assert.equal(p.losses,enhanced,id);
    if(normal)assert.ok(p.losses>normal.losses,id);
    if(id==='liangTyrant')assert.equal(p.supplyLoss,22);
    a.troops=1;
    assert.ok(skillDamage(battle,a,b,id)>=100,id);
    assert.match(battleSkillInfo(id,12).conditions.join(''),/固定伤害/,id);
  }
});

test('后期重骑冲锋逐项继承增伤一次，马超按四格封顶，低兵力下固定伤害仍可击溃',()=>{
  for(const [name,id,scale,fixed] of [
    ['吕布','peerless',1.5,200],['张飞','longRoar',1.15,150],['关羽','crescent',2,200],
    ['赵云','dragonPass',1.7,200],['马超','ironRide',2.2,150]
  ]){
    const {game,battle,a,b}=fixture(name);
    battle.buildRules=1;
    Object.assign(a,{buildRules:1,level:25,fieldPath:'vanguard',mastery:'drive',armsType:'骑兵',
      branch:'lancer',troops:4300,initialTroops:4300,moved:true,moveDistance:4,chargeDir:1,equipmentNames:['赤兔']});
    Object.assign(b,{level:25,troops:4300,initialTroops:4300});
    const normal=game.battleStrikePreview(a,b);
    const art=game.battleStrikePreview(a,b,id);
    const base=Math.round(normal.losses*scale)+fixed;
    assert.equal(art.losses,id==='ironRide'?Math.round(base*1.3):base,name);
    assert.equal(art.comparison.artTotal,art.losses,name);
    if(id==='ironRide'){
      a.moveDistance=8;
      assert.equal(game.battleStrikePreview(a,b,id).losses,art.losses);
    }
    a.troops=1;
    b.troops=100;
    assert.equal(game.battleStrikePreview(a,b).defeated,false,name);
    assert.equal(game.battleStrikePreview(a,b,id).defeated,true,name);
  }
});

test('天下无双先击溃一队也按出手前的鏖战结算，预览分开计算方天画戟溅射',()=>{
  const {game,battle,a,b}=fixture('吕布');
  battle.buildRules=1;
  Object.assign(a,{buildRules:1,level:25,equipmentNames:['方天画戟']});
  const adjacent={...b,id:'enemy-1',x:1,y:3,status:{}};
  const flank={...b,id:'enemy-2',x:2,y:3,status:{}};
  battle.units.push(adjacent,flank);
  b.troops=100;
  const before=structuredClone(battle);
  const p=game.battleStrikePreview(a,b,'peerless');
  assert.deepEqual(battle,before);
  assert.equal(p.comparison.normalLoss,100);
  assert.equal(p.comparison.normalTotal,135);
  assert.equal(p.comparison.artTotal,p.combinedLoss);
  assert.equal(p.additionalTargets,2);
  assert.equal(p.secondary.length,0);
  game.battleSkill(a.id,'peerless',b.id);
  assert.equal(b.troops,0);
  assert.equal(2100-adjacent.troops,-p.nearby[0].change);
  assert.equal(2100-flank.troops,-p.nearby[1].change);
  assert.equal(a.resolve,20);
});

test('武器破防和战法破防取高值，非物理战法、普通计谋和反击不继承',()=>{
  const {battle,a,b}=fixture('徐晃');
  b.holding=true;
  const art=skillDamage(battle,a,b,'axebreak');
  const other=()=>[skillDamage(battle,a,b,'redCliffs'),skillDamage(battle,a,b,'onslaught'),attackDamage(battle,a,b,.25)];
  const before=other();
  a.equipmentNames=['青虹剑'];
  assert.equal(skillDamage(battle,a,b,'axebreak'),art);
  assert.deepEqual(other(),before);
});

test('战意从首回合28起，攻击四次充满，每轮最多计两次受击',()=>{
  const {a}=fixture();
  delete a.resolve;
  assert.equal(resolveValue(a),28);
  for (let i=0;i<4;i++){
    if(i) newRound(a);
    assert.ok(resolveValue(a)<100);
    resolveAction(a,true,false);
  }
  assert.equal(a.resolve,100);
  a.resolve=0;
  takeHit(a);takeHit(a);takeHit(a);
  assert.equal(a.resolve,16);
  newRound(a);takeHit(a);
  assert.equal(a.resolve,32);
  resolveAction(a,true,true);
  assert.equal(a.resolve,62);
  resolveAction(a,true,false,true);
  assert.equal(a.resolve,74);
});

test('七进七出校验等级、战意、束缚、墙、水、边界和落点占用，不消耗失败指令',()=>{
  const {a,b,c,battle,game}=fixture();
  a.level=11;
  assert.match(skillError(battle,a,'dragonPass',b),/12/);
  a.level=12;a.resolve=99;
  assert.match(skillError(battle,a,'dragonPass',b),/战意/);
  a.resolve=100;a.status.bind=1;
  assert.match(skillError(battle,a,'dragonPass',b),/束缚/);
  delete a.status.bind;
  for(const tile of ['wall','river','ford']){
    battle.map.tiles[2][3]=tile;
    assert.throws(()=>game.battleSkill(a.id,'dragonPass',b.id));
    assert.ok(!rangeCells(battle,a,'dragonPass').some(p=>p.x===2&&p.y===2));
  }
  battle.map.tiles[2][3]='plain';
  c.x=3;c.y=2;
  assert.throws(()=>game.battleSkill(a.id,'dragonPass',b.id));
  a.x=3;b.x=4;
  assert.throws(()=>game.battleSkill(a.id,'dragonPass',b.id));
  assert.equal(a.resolve,100); assert.ok(!a.acted);
});

for(const side of ['player','enemy']){
  test(side+' · 自动作战可选择七进七出，穿阵不清除原控制，不回充',()=>{
    const {a,b,battle,game}=fixture('赵云',side);
    b.status.stone=1;
    assert.equal(bestSkill(battle,a,{autoBattle:true}).skillId,'dragonPass');
    const preview=game.battleStrikePreview(a,b,'dragonPass');
    const before=b.troops;
    game.battleSkillForSide(a.id,'dragonPass',b.id,side,()=>{throw Error('绝技不掷骰')});
    assert.equal(before-b.troops,preview.losses);
    assert.equal(b.status.stone,1);
    assert.deepEqual([a.x,a.y],[3,2]);
    assert.equal(a.resolve,0);assert.ok(a.acted);assert.equal(a.mp,0);
    assert.equal(game.takeBattleEffects()[0].skillName,'七进七出');
  });
  test(side+' · 妙手回春解控、补员、保留奇门，满兵且无异常不能空放',()=>{
    const {a,b,c,battle,game}=fixture('华佗',side);
    a.troops=battleTroopCapacity(a);
    c.troops=battleTroopCapacity(c);
    assert.throws(()=>game.battleSkillForSide(a.id,'springCure',a.id,side));
    assert.equal(bestSkill(battle,a,{autoBattle:true}),null);
    c.status={confusion:1,ward:1}; a.troops-=1200;
    assert.equal(bestSkill(battle,a,{autoBattle:true}).skillId,'springCure');
    const before=b.troops;
    game.battleSkillForSide(a.id,'springCure',c.id,side);
    assert.equal(a.troops,battleTroopCapacity(a)-350);
    assert.equal(c.troops,battleTroopCapacity(c));
    assert.deepEqual(c.status,{ward:1});
    assert.equal(b.troops,before);
    assert.equal(a.resolve,0);
  });
}

test('普通普攻对攻守双方入账，换日生效，普通武将也有一项战法',()=>{
  const {a,b,c,battle,game}=fixture();
  b.name='华佗';a.resolve=28;b.resolve=28;
  game.battleAttack(a,b);
  assert.equal(a.resolve,43);assert.equal(b.resolve,36);
  assert.equal(availableSkills(battle,c).filter(s=>s.resolveCost).length,1);
  assert.match(battleSkillInfo('dragonPass',12).effects,/穿/);
  assert.match(battleSkillInfo('springCure',12).effects,/解除/);
  game.endBattleTurn();
  assert.equal(battle.turn,5);
  assert.ok(a.resolve>=51&&b.resolve>=44);
});

test('桥头固守只反击一次，下次己方行动前解除',()=>{
  const {game,a,b,battle}=fixture('周仓');
  battle.map.tiles[a.y][a.x]='bridge';
  const base=game.battleStrikePreview(b,a).losses;
  game.battleSkill(a.id,'bridgeStand',a.id);
  const predicted=game.battleStrikePreview(b,a);
  assert.equal(predicted.losses,Math.ceil(base/2));
  assert.equal(predicted.chance,1);
  game.battleAttack(b,a);
  assert.equal(a.troops,2100-predicted.losses);
  assert.equal(b.troops,2100-predicted.counterLoss);
  b.acted=false;
  assert.equal(game.battleStrikePreview(b,a).chance,0);
  game.beginCombatSide('player');
  assert.ok(!a.holding);
});

test('古之恶来按本次普攻分摊，禁止护卫互套，超出相邻格自动失效',()=>{
  const {game,a,b,c}=fixture('典韦');
  b.y=1;
  c.name='典韦';
  const base=game.battleStrikePreview(b,c).losses;
  game.battleSkill(a.id,'tigerGuard',c.id);
  assert.throws(()=>game.battleSkill(c.id,'tigerGuard',a.id),/相互护卫/);
  const predicted=game.battleStrikePreview(b,c);
  assert.equal(predicted.secondary[0].losses,Math.floor(base/2));
  assert.equal(predicted.losses+predicted.secondary[0].losses,base);
  game.battleAttack(b,c);
  assert.equal(a.troops,2100-predicted.secondary[0].losses);
  assert.equal(c.troops,2100-predicted.losses);
  b.acted=false;a.x=0;
  assert.equal(game.battleStrikePreview(b,c).secondary.length,0);
});

for(const side of ['player','enemy']){
  test(side+' · 赤壁业火在下次己方行动前蔓延，非连锁，水与雨可阻断',()=>{
    for(const mode of ['normal','rain','water','apart']){
      const {game,battle,a,b}=fixture('周瑜',side);
      const near={...b,id:b.side+'-1',x:3},far={...b,id:b.side+'-2',x:4};
      battle.units.push(near,far);
      battle.weather='雨';
      assert.throws(()=>game.battleSkillForSide(a.id,'redCliffs',b.id,side));
      assert.equal(a.resolve,100);
      battle.weather='晴';
      game.battleSkillForSide(a.id,'redCliffs',b.id,side);
      assert.equal(b.troops,1063);
      assert.equal(near.troops,2100);
      game.beginCombatSide(b.side);
      assert.equal(near.troops,2100);
      if(mode==='rain')battle.weather='雨';
      if(mode==='water')battle.map.tiles[b.y][b.x]='river';
      if(mode==='apart')near.y=0;
      game.beginCombatSide(side);
      game.beginCombatSide(side);
      assert.equal(near.troops,mode==='normal'?1650:2100);
      assert.equal(far.troops,2100);
      assert.equal(b.ember,undefined);
    }
  });
}

test('六位近战与远程武将两方同规，战意、等级、预览、AI 和实际落点一致',()=>{
  for(const [name,id] of [['关羽','crescent'],['张飞','longRoar'],['吕布','peerless'],
    ['马超','ironRide'],['黄忠','eagleEye'],['张辽','loneHunt']]){
    for(const side of ['enemy','player']){
      const {game,battle,a,b}=fixture(name,side);
      if(id==='eagleEye') b.x=4;
      if(id==='ironRide') a.moveDistance=4;
      a.level=11;
      assert.match(skillError(battle,a,id,b),/12/);
      a.level=12;
      a.resolve=99;
      assert.match(skillError(battle,a,id,b),/战意/);
      assert.throws(()=>game.battleSkillForSide(a.id,id,b.id,side));
      assert.equal(a.resolve,99);
      a.resolve=100;
      assert.equal(skillError(battle,a,id,b),null);
      assert.equal(bestSkill(battle,a,{autoBattle:true})?.skillId,id);
      const before=structuredClone(battle);
      const preview=game.battleStrikePreview(a,b,id);
      assert.deepEqual(battle,before);
      const n=b.troops;
      game.battleSkillForSide(a.id,id,b.id,side,()=>{throw Error('绝技不掷骰')});
      assert.equal(n-b.troops,preview.losses);
      assert.ok(preview.losses>0);
      assert.equal(preview.success,1);
      assert.equal(a.resolve,0);
      assert.equal(a.mp,0);
      assert.ok(a.acted);
      assert.equal(b.x,id==='crescent'?3:id==='eagleEye'?4:2);
      const effects=game.takeBattleEffects();
      assert.equal(effects[0].impacts.length,1);
      assert.equal(effects[0].impacts[0].loss,preview.losses);
      assert.equal(effects.length,id==='crescent'?2:1);
      if(preview.push) {
        assert.deepEqual(effects[1].path,[{x:2,y:2},preview.push]);
        assert.deepEqual(effects[1].path[0],effects[0].impacts[0].to);
      }
    }
  }
});

test('青龙偃月不推入墙水、越界、占格和核心，失能者留在原格',()=>{
  for(const reason of ['wall','river','ford','city','unit','edge','objective','rout']){
    const {game,battle,a,b,c}=fixture('关羽');
    if(reason==='unit')Object.assign(c,{x:3,y:2});
    else if(reason==='edge'){a.x=3;b.x=4}
    else if(reason==='objective')battle.map.objective={x:3,y:2};
    else if(reason==='rout'){
      b.troops=1;
      battle.units.push({...b,id:'enemy-1',x:4,troops:100});
    }else battle.map.tiles[2][3]=reason;
    const x=b.x;
    const preview=game.battleStrikePreview(a,b,'crescent');
    assert.ok(!preview.push);
    game.battleSkill(a.id,'crescent',b.id);
    assert.equal(b.x,x);
    assert.equal(game.takeBattleEffects().length,1);
  }
});

test('怒吼不吃掉其他状态，限制一个敌方阶段，救治可解，不多消耗恢复骰',()=>{
  for(const side of ['player','enemy']){
    const {game,battle,a,b}=fixture('张飞',side);
    b.status={ward:1};
    game.battleSkillForSide(a.id,'longRoar',b.id,side);
    assert.deepEqual(b.status,{ward:1,dread:1});
    assert.deepEqual(skillStatus(b,'springCure'),{ward:1});
    assert.deepEqual(skillStatus(b,'bind'),{bind:1,dread:1});
    game.beginCombatSide(b.side);
    assert.equal(reachableTiles(battle,b).length,0);
    const weakened=attackDamage(battle,b,a);
    assert.ok(weakened>0);
    game.beginCombatSide(a.side);
    assert.deepEqual(b.status,{ward:1});
    assert.ok(reachableTiles(battle,b).length>0);
    assert.ok(Math.abs(weakened-attackDamage(battle,b,a)*.75)<=1);
  }
  const {game,battle,b}=fixture('张飞');
  const control=fixture('张飞');
  control.battle.rngState=battle.rngState=132;
  b.status={dread:1};
  for(const g of [game,control.game]){
    g.moveEnemy=()=>{};
    g.enemyAttackTarget=()=>null;
    g.tryEnemySkill=()=>false;
    g.endBattleTurn();
  }
  assert.equal(battle.rngState,control.battle.rngState);
  assert.equal(b.status.dread,undefined);
});

test('八格横扫与震慑不误伤，不穿两面墙，预览合计包含残兵上限',()=>{
  for(const [name,id] of [['张飞','longRoar'],['吕布','peerless']]){
    const {game,battle,a,b,c}=fixture(name);
    battle.map.hasWalls=true;
    battle.map.tiles[2][0]='wall';
    battle.map.tiles[3][1]='wall';
    const d={...b,id:'enemy-1',x:0,y:3};
    const e={...b,id:'enemy-2',x:2,y:1,troops:37};
    battle.units.push(d,e);
    const preview=game.battleStrikePreview(a,b,id);
    assert.equal(preview.additionalTargets,1);
    assert.equal(preview.combinedLoss,preview.losses+37);
    game.battleSkill(a.id,id,b.id);
    assert.equal(e.troops,0);
    assert.equal(d.troops,2100);
    assert.equal(c.troops,2100);
    assert.equal(game.takeBattleEffects()[0].impacts.length,2);
  }
});

test('黄忠可克城防但怕近身，张辽看敌方接应，马超按位移封顶',()=>{
  const {game,battle,a,b,c}=fixture('黄忠');
  assert.equal(game.battleStrikePreview(a,b,'eagleEye'),null);
  b.x=4;
  const normal=attackDamage(battle,a,b);
  const arrow=skillDamage(battle,a,b,'eagleEye');
  battle.map.tiles[b.y][b.x]='city';
  assert.ok(attackDamage(battle,a,b)<normal);
  assert.equal(skillDamage(battle,a,b,'eagleEye'),arrow);
  b.x=2;
  a.name='张辽';
  const solo=game.battleStrikePreview(a,b,'loneHunt');
  c.x=2;
  assert.equal(game.battleStrikePreview(a,b,'loneHunt').losses,solo.losses);
  c.side=b.side;
  assert.ok(game.battleStrikePreview(a,b,'loneHunt').losses<solo.losses);
  a.name='马超';
  const ride=d=>skillDamage(battle,{...a,moveDistance:d},b,'ironRide');
  assert.ok(ride(4)>ride(2) && ride(2)>ride(0));
  assert.equal(ride(4),ride(9));
});

test('敌军黄忠主动保持三到四格射距，优先出手绝技',()=>{
  const {game,battle,a,b}=fixture('黄忠','enemy');
  battle.mode='defend';
  battle.map.objective={x:0,y:4};
  battle.map.tiles[4][0]='wall';
  a.armsType='弓兵';
  b.x=4;
  game.moveEnemy(battle,a,[b]);
  assert.equal(skillError(battle,a,'eagleEye',b),null);
  const before=b.troops;
  assert.equal(game.tryEnemySkill(battle,a,game.enemyAttackTarget(battle,a,[b])?.unit),true);
  assert.equal(a.resolve,0);
  assert.ok(b.troops<before);
});

test('七进七出只额外移动一次，可待机，敌方可用相同的穿阵移动',()=>{
  for(const side of ['player','enemy']){
    const {game,battle,a,b}=fixture('赵云',side);
    a.level=25;
    b.troops=7000;
    game.battleSkillForSide(a.id,'dragonPass',b.id,side);
    assert.match(battle.log.map(entry=>entry.text).join(''),/穿阵/);
    if(side==='enemy'){
      assert.ok(a.acted);
      assert.ok(!a.afterPass);
      assert.ok(Math.abs(a.x-3)+Math.abs(a.y-2)<=3);
      continue;
    }
    assert.deepEqual([a.x,a.y,a.acted,a.afterPass],[3,2,false,true]);
    a.resolve=100;
    assert.throws(()=>game.battleAttack(a,b),/穿阵/);
    assert.throws(()=>game.battleSkill(a.id,'dragonPass',b.id),/穿阵/);
    assert.throws(()=>game.battleUndoMove(a.id));
    const tiles=reachableTiles(battle,a);
    assert.ok(tiles.length && tiles.every(t=>t.cost<=3 && t.path.length<=4));
    game.battleAction(a.id,tiles[0].x,tiles[0].y);
    assert.ok(a.acted && !a.afterPass);
    assert.throws(()=>game.battleUndoMove(a.id));
    assert.throws(()=>game.battleAttack(a,b));
  }
  const {game,a,b}=fixture();
  a.level=25;
  b.troops=7000;
  game.battleSkill(a.id,'dragonPass',b.id);
  game.battleWait(a.id);
  assert.ok(a.acted && !a.afterPass);
});

test('青龙偃月按入场三成严格判定，长坂怒吼扩至两格并削弱物防',()=>{
  const {battle,a,b,game}=fixture('关羽');
  a.level=25;
  b.initialTroops=10000;
  b.troops=3000;
  const normal=skillDamage(battle,a,b,'crescent');
  b.troops=2999;
  assert.equal(skillDamage(battle,a,b,'crescent'),Math.round(normal*1.5));
  a.name='张飞';
  b.x=3;
  assert.ok(skillError(battle,{...a,level:24},'longRoar',b));
  assert.equal(skillError(battle,a,'longRoar',b),null);
  const hit=attackDamage(battle,a,b);
  game.battleSkill(a.id,'longRoar',b.id);
  assert.equal(b.status.dread,2);
  assert.ok(attackDamage(battle,a,b)>hit);
  game.beginCombatSide('player');
  assert.equal(b.status.dread,undefined);
});

test('黄忠保留近距盲区，赤壁业火扩大到四格，风天强化且雨天禁用',()=>{
  const {battle,a,b}=fixture('黄忠');
  const tiles=Array.from({length:9},()=>Array(9).fill('plain'));
  Object.assign(battle.map,{width:9,height:9,tiles});
  a.level=25;
  b.x=6;
  assert.equal(skillError(battle,a,'eagleEye',b),null);
  assert.ok(skillError(battle,{...a,level:24},'eagleEye',b));
  b.x=3;
  assert.ok(skillError(battle,a,'eagleEye',b));
  a.name='周瑜';
  b.x=5;
  assert.equal(skillError(battle,a,'redCliffs',b),null);
  battle.weather='风';
  const normal=skillDamage(battle,{...a,level:24},b,'redCliffs');
  assert.equal(skillDamage(battle,a,b,'redCliffs'),Math.round(normal*1.2));
  battle.weather='雨';
  assert.ok(skillError(battle,a,'redCliffs',b));
});

test('仁者无敌可隔两格救治，只为受益友将回战意，吕布多杀最多回 60',()=>{
  const {game,a,c}=fixture('刘备');
  a.level=25;
  Object.assign(c,{y:0,initialTroops:2100,troops:1200,resolve:94});
  const plan=game.battleStrikePreview(a,c,'benevolence');
  assert.deepEqual(plan.awakening.resolve,[{unitId:c.id,value:100}]);
  game.battleSkill(a.id,'benevolence',c.id);
  assert.deepEqual([a.resolve,c.resolve,c.troops],[0,100,1200+plan.healing]);
  const f=fixture('吕布');
  f.a.level=25;
  f.b.troops=1;
  for(const [x,y] of [[0,1],[0,2],[0,3],[1,3],[4,4]])
    f.battle.units.push({...f.b,x,y,id:'enemy-'+x+'-'+y,status:{}});
  assert.equal(f.game.battleStrikePreview(f.a,f.b,'peerless').awakening.resolve[0].value,60);
  f.game.battleSkill(f.a.id,'peerless',f.b.id);
  assert.equal(f.a.resolve,60);
});
