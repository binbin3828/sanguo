import {test} from 'node:test';
import assert from 'node:assert/strict';
import {officers} from '../src/game/OfficerDefinitions.js';
import {prepareOfficer,train} from '../src/game/Cultivation.js';
import {GameModel} from '../src/game/GameModel.js';
import {reinforce,reinforcementPlan} from '../src/game/Reinforcement.js';
import {attackDamage,battleTroopCapacity,normalAttackDamage,skillDamage} from '../src/game/BattleCore.js';
import {attackScore} from '../src/game/BattleActionScores.js';
import {createBattleRun} from '../src/game/BattleSimulation.js';
import {makeField} from '../src/game/Formations.js';
import {parseImport} from '../src/game/SaveStore.js';

function fixture() {
  const game=Object.create(GameModel.prototype);
  const generals=['赵云','周仓','刘备','关羽','张飞'].map((name,i)=>prepareOfficer({
    id:String(i),name,owner:'刘备',status:'active',level:1,equipment:[],troops:100,cityId:0
  }));
  const city={id:0,owner:'刘备',troops:301,generals};
  game.state={cities:[city],year:208,month:1,player:'刘备',orders:[],goods:[]};
  return {game,city,generals};
}

test('2.0 · 339 人有三维与品质，普通属性在有效范围',()=>{
  assert.equal(Object.keys(officers).length,339);
  for(const [name,[tier,...stats]] of Object.entries(officers)){
    assert.ok(tier>=0 && tier<=4);
    assert.equal(stats.length,3);
    assert.ok(stats.every(v=>Number.isInteger(v)&&v>0),name);
    if(name==='Bobby哥')assert.deepEqual([tier,...stats],[0,96,110,98]);
    else if(name==='郭大侠')assert.deepEqual([tier,...stats],[0,96,98,110]);
    else assert.ok(stats.every(v=>v<=100),name);
  }
});
test('2.0 · 战术流派每月一次，切换不挪兵，城战一致',()=>{
  const {game,city,generals:[g]}=fixture();
  train(game,0,g.id,'command');
  assert.equal(game.maxTroops(g),1738);
  assert.throws(()=>train(game,0,g.id,'civil'));
  const [unit]=game.battleUnits([g],'player',[{x:0,y:0}],'刘备');
  assert.equal(battleTroopCapacity(unit),1738);
  g.troops=1738;
  game.state.month++;
  train(game,0,g.id,'envoy');
  assert.equal(g.troops,1738);
  assert.equal(city.troops,301);
});
test('2.0 · 重点三人，旧主力模式改按综合战力补兵，避开出征者且不挪兵',()=>{
  const {game,city,generals:gs}=fixture();
  for (const id of ['1','2','3']) train(game,0,id,'focus');
  assert.throws(()=>train(game,0,'4','focus'));
  game.state.orders.push({type:'battle',personIds:['3'],resolved:false});
  city.replenish='focus';
  const plan=reinforcementPlan(game,city);
  assert.equal(plan[0].person.name,'赵云');
  assert.ok(!plan.some(r=>r.person.id==='3'));
  assert.equal(city.troops,301);
  assert.equal(reinforce(game,city),301);
  assert.equal(gs[3].troops,100);
  assert.equal(reinforce(game,city),0);
  assert.ok(gs.every(p=>p.troops>=100));
});
test('2.0 · 旧均衡存档补员守恒且不超编',()=>{
  for(const pool of [0,1,11,1500,8000,11000]){
    const {game,city,generals}=fixture();
    city.troops=pool;
    city.replenish='fair';
    const before=game.totalTroops(city);
    reinforce(game,city);
    assert.equal(game.totalTroops(city),before);
    assert.ok(generals.every(p=>p.troops<=game.maxTroops(p)));
  }
});
test('2.0 · 禁止旧存档绕过格式检查',()=>{
  assert.throws(()=>parseImport(JSON.stringify({version:8,cities:[]})));
});

import { extraHits, relicRank } from '../src/game/Relics.js';

test('二代普攻先预览再结算，冲锋与两侧溅射均只生效一次', () => {
  const game = Object.create(GameModel.prototype);
  const a = {id:'player-0',side:'player',name:'吕布',level:1,force:100,leadership:90,intelligence:40,
    armsType:'骑兵',x:0,y:1,troops:1000,equipmentNames:['赤兔','方天画戟']};
  const b = {...a,id:'enemy-0',side:'enemy',name:'曹操',equipmentNames:['护心镜'],x:1};
  const north = {...b,id:'enemy-1',y:0};
  const south = {...b,id:'enemy-2',y:2};
  const map = {width:3,height:3,tiles:Array.from({length:3},()=>Array(3).fill('plain'))};
  game.state = {cities:[],battle:{map,units:[a,b,south,north],rangeRule:'balance16',mode:'attack'}};
  const base = game.battleStrikePreview(a,b).losses;
  a.moveDistance = 3;
  const before = JSON.stringify(game.state);
  const forecast = game.battleStrikePreview(a,b);
  assert.equal(JSON.stringify(game.state),before);
  assert.ok(forecast.losses > base);
  assert.deepEqual(forecast.secondary.map(h=>h.unit.id),[north.id,south.id]);
  game.battleAttack(a,b);
  assert.equal(b.troops,1000-forecast.losses);
  for(const u of [north,south]) {
    assert.equal(u.troops,1000-Math.floor(forecast.losses*35/100));
    assert.ok(!u.heartMirrorUsed);
  }
});

test('青龙刀只追击一敌，按实际伤兵计算，排除友军与溃退者', () => {
  assert.equal(Object.keys(relicRank).length,46);
  const a={leadership:80,side:'player',x:1,y:0,troops:100,equipmentNames:['青龙刀']};
  const b={side:'enemy',x:1,y:1,troops:30};
  const c={...b,x:0}, d={...b,x:2}, e={...b,y:2,status:{rout:true}};
  const battle={units:[a,b,d,e,c]};
  assert.deepEqual(extraHits(battle,a,b,29),[]);
  assert.deepEqual(extraHits(battle,a,b,300),[{unit:c,losses:15,reason:'青龙刀追击'}]);
});

function weaponBattle(side = 'player') {
  const otherSide = side === 'player' ? 'enemy' : 'player';
  const attacker = {
    id: side + '-0', side, name: '赵云', armsType: '步兵', level: 1, force: 94, leadership: 80,
    troops: 800, initialTroops: 1600, mp: 0, maxMp: 50, equipmentNames: [],
    x: 1, y: 2, status: {}, moved: true
  };
  const defender = {
    ...attacker, id: otherSide + '-0', side: otherSide, name: '张辽', armsType: '骑兵',
    troops: 1600, x: 2, status: {}
  };
  const map = {width:5,height:5,tiles:Array.from({length:5},()=>Array(5).fill('plain')),objective:{x:4,y:4}};
  const game = GameModel.restore({
    version: 8, ruleset: 'baye2', year: 208, month: 1, scenarioId: 2, player: '刘备', cities: [],
    battle: {
      version: 2, map, units: [attacker, defender], mode: 'attack', turn: 2, turnLimit: 30,
      supplies: {player:500,enemy:500}, log: [], rngState: 17
    }
  });
  const [source, target] = game.battle.units;
  return {game, source, target};
}

test('破绽补足致命伤时青龙刀可追击，附伤沿用基础兵损，绝影仍可阻止追击', () => {
  const {game,source,target} = weaponBattle();
  const battle=game.battle;
  const rear={...target,id:'enemy-1',x:3,status:{}};
  const commander={...source,id:'player-1',name:'郭嘉',x:1,y:3,acted:true,status:{}};
  battle.units.push(rear,commander);
  source.equipmentNames=['青龙刀'];
  const base=normalAttackDamage(battle,source,target);
  target.troops=base+2;
  assert.equal(game.battleStrikePreview(source,target).secondary.length,0);
  battle.formations=[makeField('tenVictories',commander,target)];
  const preview=game.battleStrikePreview(source,target);
  const loss=Math.floor(base*.5);
  assert.equal(preview.defeated,true);
  assert.deepEqual(preview.secondary,[{unit:rear,losses:loss,reason:'青龙刀追击'}]);

  target.equipmentNames=['绝影'];
  const escape=game.battleStrikePreview(source,target);
  assert.equal(escape.defeated,false);
  assert.equal(escape.secondary.length,0);
  target.equipmentNames=[];
  const restored=GameModel.restore(game.state);
  const action=createBattleRun(restored,source.id).step();
  assert.equal(action.targetId,target.id);
  const automated=restored.battle.units.find(unit=>unit.id===rear.id);
  assert.equal(automated.troops,rear.troops-loss);
  assert.equal(restored.battle.formations,undefined);
  const previousTroops=rear.troops;
  game.battleAttack(source,target);
  assert.equal(rear.troops,previousTroops-loss);
  assert.equal(game.battle.formations,undefined);
  assert.equal(game.battle.log.filter(entry=>/青龙刀追击/.test(entry.text)).length,1);
});

test('方天画戟的溅射取整为零时让出追击，产生实际溅射时优先触发', () => {
  const {game,source,target}=weaponBattle();
  const flank={...target,id:'enemy-1',y:1,troops:1000,status:{}};
  game.battle.units.push(flank);
  source.equipmentNames=['方天画戟','青龙刀'];
  target.troops=3;
  assert.deepEqual(game.battleStrikePreview(source,target).secondary,[{unit:flank,losses:1,reason:'方天画戟溅射'}]);
  target.troops=2;
  assert.deepEqual(game.battleStrikePreview(source,target).secondary,[{unit:flank,losses:1,reason:'青龙刀追击'}]);
  game.battleAttack(source,target);
  assert.equal(flank.troops,999);
  assert.equal(game.battle.log.filter(entry=>/青龙刀追击/.test(entry.text)).length,1);
});

test('绝影在致命普攻时保留一兵，阻止追击，读档后下一击仍能击溃', () => {
  const {game,source,target} = weaponBattle();
  const battle = game.battle;
  const next = {...target,id:'enemy-1',x:3,troops:1000,status:{}};
  battle.units.push(next);
  target.troops = 5;
  target.equipmentNames = ['绝影'];
  source.equipmentNames = ['青龙刀'];
  const state = structuredClone(game.state);
  const forecast = game.battleStrikePreview(source,target);
  assert.equal(forecast.losses,4);
  assert.equal(forecast.defeated,false);
  assert.equal(forecast.secondary.length,0);
  assert.match(forecast.note,/绝影脱险/);
  assert.deepEqual(game.state,state);
  assert.ok(attackScore(battle,source,target) < attackScore(battle,source,{...target,shadowUsed:true}));
  const plan = createBattleRun(game,source.id).step();
  assert.equal(plan.targetId,target.id);
  assert.equal(target.troops,1);
  assert.equal(target.shadowUsed,true);
  assert.equal(next.troops,1000);
  assert.ok(battle.log.some(entry => /凭绝影脱险/.test(entry.text)));
  const restored = GameModel.restore(game.state);
  const [attacker,defender] = restored.battle.units;
  attacker.acted = false;
  assert.equal(restored.battleStrikePreview(attacker,defender).defeated,true);
  restored.battleAttack(attacker,defender);
  assert.equal(defender.troops,0);
  assert.equal(restored.battle.log.filter(entry => /凭绝影脱险/.test(entry.text)).length,1);
});

test('后排护卫在贯穿中脱险，反击双方也各按自己的绝影状态结算', () => {
  const {game,source,target} = weaponBattle();
  const battle = game.battle;
  const guard = {...target,id:'enemy-1',x:3,troops:40,branch:'pike',armsType:'步兵',
    equipmentNames:['绝影','护心镜'],guarding:target.id,moved:false,status:{}};
  battle.units.push(guard);
  source.equipmentNames = ['丈八矛'];
  const preview = game.battleStrikePreview(source,target);
  assert.deepEqual(preview.secondary.map(hit=>[hit.losses,hit.escaped]),[[39,undefined],[0,true]]);
  game.battleAttack(source,target);
  assert.equal(guard.troops,1);
  assert.equal(guard.shadowUsed,true);
  assert.equal(guard.heartMirrorUsed,undefined);
  const {game:reply,source:attacker,target:holder} = weaponBattle();
  Object.assign(holder,{troops:5,holding:true,equipmentNames:['绝影']});
  const reaction = reply.battleStrikePreview(attacker,holder);
  assert.equal(reaction.chance,1);
  assert.equal(reaction.defeated,false);
  reply.battleAttack(attacker,holder);
  assert.equal(attacker.troops,800-reaction.counterLoss);
  assert.ok(holder.countered);

  const {game:hitByCounter,source:charging,target:fortified} = weaponBattle();
  Object.assign(charging,{troops:2,equipmentNames:['绝影']});
  fortified.holding = true;
  const returnStrike = hitByCounter.battleStrikePreview(charging,fortified);
  assert.equal(returnStrike.counterLoss,1);
  assert.match(returnStrike.note,/若遭反击，绝影脱险/);
  hitByCounter.battleAttack(charging,fortified);
  assert.equal(charging.troops,1);
  assert.equal(charging.shadowUsed,true);
});

test('围攻整次只触发一次绝影，后续业火可击溃，单挑直接退场', () => {
  const {game,source,target} = weaponBattle();
  Object.assign(source,{specialty:'围攻',mp:50});
  Object.assign(target,{troops:40,equipmentNames:['绝影']});
  const ally = {...source,id:'player-1',x:2,y:1,status:{}};
  const burner = {...target,id:'enemy-1',x:3,troops:1000,equipmentNames:[],ember:'player',status:{}};
  game.battle.units.push(ally,burner);
  const preview = game.battleStrikePreview(source,target,'surround');
  assert.equal(preview.losses,39);
  game.battleSkillForSide(source.id,'surround',target.id,source.side,()=>0);
  assert.equal(target.troops,1);
  assert.equal(target.shadowUsed,true);
  game.beginCombatSide('player');
  assert.equal(target.troops,0);

  source.acted = false;
  source.specialty = '单挑';
  burner.troops = 1;
  burner.equipmentNames = ['绝影'];
  const enemy = {...burner,id:'enemy-2',x:4,troops:1000,equipmentNames:[],status:{}};
  game.battle.units.push(enemy);
  const duel = game.battleStrikePreview(source,burner,'duel');
  assert.equal(duel.defeated,true);
  assert.doesNotMatch(duel.note,/绝影脱险/);
  game.battleSkillForSide(source.id,'duel',burner.id,source.side,()=>0);
  assert.equal(burner.status.rout,1);
  assert.equal(burner.shadowUsed,undefined);
});

test('普通计谋和范围绝技都能触发绝影，预览按各目标实际兵损合计', () => {
  for (const [id,name] of [['fire','赵云'],['peerless','吕布']]) {
    const {game,source,target} = weaponBattle();
    Object.assign(source,{name,specialty:'火攻',level:12,mp:50,resolve:100});
    Object.assign(target,{troops:30,equipmentNames:['绝影']});
    const second = {...target,id:'enemy-1',x:1,y:1,troops:45,status:{}};
    game.battle.units.push(second);
    const forecast = game.battleStrikePreview(source,target,id);
    assert.equal(forecast.losses,29);
    assert.equal(forecast.defeated,false);
    if (id === 'peerless') assert.equal(forecast.combinedLoss,29+44);
    game.battleSkillForSide(source.id,id,target.id,source.side,()=>0);
    assert.equal(target.troops,1);
    assert.equal(target.shadowUsed,true);
    assert.equal(second.troops,id === 'peerless' ? 1 : 45);
  }
});

test('丈八矛优先贯穿正后一敌，城墙和河流阻断，结算与托管共用预览', () => {
  const {game,source,target} = weaponBattle();
  const battle = game.battle;
  const rear = {...target,id:'enemy-1',name:'李典',x:3,equipmentNames:['护心镜'],status:{}};
  const flank = {...target,id:'enemy-2',name:'乐进',y:1,status:{}};
  battle.units.push(rear,flank);
  source.equipmentNames = ['方天画戟','丈八矛'];
  const score = attackScore(battle,source,target);
  const before = structuredClone(game.state);
  const preview = game.battleStrikePreview(source,target);
  const loss = Math.floor(preview.losses * .35);
  assert.deepEqual(preview.secondary,[{unit:rear,losses:loss,reason:'丈八矛贯穿'}]);
  assert.deepEqual(game.state,before);
  for (const tile of ['wall','river']) {
    battle.map.tiles[rear.y][rear.x] = tile;
    assert.deepEqual(game.battleStrikePreview(source,target).secondary,
      [{unit:flank,losses:loss,reason:'方天画戟溅射'}]);
  }
  battle.map.tiles[rear.y][rear.x] = 'plain';
  rear.side = source.side;
  assert.equal(game.battleStrikePreview(source,target).secondary[0].unit,flank);
  rear.side = target.side;
  rear.status.rout = 1;
  assert.equal(game.battleStrikePreview(source,target).secondary[0].unit,flank);
  rear.status = {};
  source.equipmentNames = [];
  assert.equal(score - attackScore(battle,source,target),loss);
  const restored = GameModel.restore(before);
  const plan = createBattleRun(restored,source.id).step();
  assert.equal(plan.targetId,target.id);
  const restoredRear = restored.battle.units.find(unit => unit.id === rear.id);
  assert.equal(restoredRear.troops,rear.troops-loss);
  assert.equal(restoredRear.heartMirrorUsed,undefined);
  assert.equal(restoredRear.countered,undefined);
  assert.equal(restored.battle.units.find(unit => unit.id === flank.id).troops,flank.troops);
  assert.ok(restored.battle.log.some(entry => /丈八矛贯穿/.test(entry.text)));
});

test('丈八矛与后排护卫同时命中时总兵损受限，退场护卫无法反击', () => {
  const {game,source,target} = weaponBattle('enemy');
  source.equipmentNames = ['丈八矛'];
  const guard = {...target,id:'player-1',x:3,troops:40,guarding:target.id,status:{}};
  game.battle.units.push(guard);
  const preview = game.battleStrikePreview(source,target);
  assert.deepEqual(preview.secondary,[
    {unit:guard,losses:39,reason:'护卫分担'},
    {unit:guard,losses:1,reason:'丈八矛贯穿'}
  ]);
  assert.equal(preview.counterLoss,0);
  game.battleAttack(source,target);
  assert.equal(target.troops,1600-preview.losses);
  assert.equal(guard.troops,0);
  assert.equal(source.troops,800);
  assert.equal(guard.countered,undefined);
});

test('三尖刀需正对的友军仍可攻击，夹击与青虹剑只取较强破防', () => {
  const {game,source,target} = weaponBattle('enemy');
  const battle = game.battle;
  const ally = {...source,id:'enemy-1',name:'张飞',x:3,acted:true,status:{}};
  battle.units.push(ally);
  const forecast = () => game.battleStrikePreview(source,target);
  const baseline = forecast().losses;
  source.equipmentNames = ['三尖刀'];
  const pincer = forecast();
  assert.match(pincer.note,/三尖刀夹击破防/);
  assert.equal(pincer.losses,attackDamage(battle,source,target,1,false,.85));
  assert.ok(pincer.losses>baseline);
  ally.status.stone = 1;
  assert.equal(forecast().losses,baseline);
  ally.status = {};
  ally.x = 2;
  ally.y = 1;
  assert.equal(forecast().losses,baseline);
  source.x = 3;
  assert.equal(normalAttackDamage(battle,{...source,x:1},target),baseline);
  source.x = 1;
  ally.x = 3;
  ally.y = 2;
  ally.troops = 0;
  assert.equal(forecast().losses,baseline);
  ally.troops = 800;
  source.equipmentNames.push('青虹剑');
  const stronger = forecast();
  assert.equal(stronger.note,'青虹剑破防');
  source.equipmentNames = ['青虹剑'];
  assert.deepEqual(forecast(),stronger);
  source.equipmentNames = ['三尖刀'];
  const preferred = game.enemyAttackTarget(battle,source,[target]);
  assert.equal(preferred.unit,target);
  game.battleAttack(source,target);
  assert.equal(target.troops,1600-pincer.losses);
  assert.ok(battle.log.some(entry => /三尖刀夹击破防/.test(entry.text)));
});

test('青虹剑对普攻和物理绝技破防，护心镜、固守与反击仍按原规则结算', () => {
  const {game,source,target} = weaponBattle();
  game.battle.map.tiles[target.y][target.x] = 'bridge';
  const base = game.battleStrikePreview(source,target).losses;
  const skill = skillDamage(game.battle,source,target,'dragonPass');
  source.equipmentNames = ['青虹剑'];
  const pierced = game.battleStrikePreview(source,target).losses;
  assert.ok(pierced > base);
  assert.equal(pierced, attackDamage(game.battle,source,target,1,false,.8));
  const piercedArt = skillDamage(game.battle,source,target,'dragonPass');
  assert.ok(piercedArt > skill);
  assert.equal(piercedArt, Math.round(pierced * 1.7) + 200);
  target.equipmentNames = ['护心镜'];
  target.holding = true;
  const preview = game.battleStrikePreview(source,target);
  assert.equal(skillDamage(game.battle,source,target,'dragonPass'),piercedArt);
  assert.equal(preview.losses, Math.ceil(Math.ceil(pierced * 2 / 3) / 2));
  assert.equal(preview.chance, 1);
  target.equipmentNames.push('青虹剑');
  assert.equal(game.battleStrikePreview(source,target).counterLoss, preview.counterLoss);
  game.battleAttack(source,target);
  assert.equal(target.troops, 1600 - preview.losses);
  assert.equal(source.troops, 800 - preview.counterLoss);
  assert.ok(target.heartMirrorUsed);
});

for (const side of ['player','enemy']) {
  test(side + ' · 望月枪与古淀刀按兵种和入场兵力判定，读档与托管沿用预览', () => {
    const {game,source,target} = weaponBattle(side);
    const preview = () => game.battleStrikePreview(source,target);
    const base = preview().losses;
    const score = attackScore(game.battle,source,target);
    source.equipmentNames = ['望月枪','古淀刀'];
    assert.deepEqual(preview().note.split(' · '), ['望月枪克骑','古淀刀背水']);
    assert.equal(preview().losses, Math.round(base * 1.4));
    assert.ok(attackScore(game.battle,source,target) - score >= preview().losses - base);
    target.branch = 'lancer';
    assert.match(preview().note, /望月枪克骑/);
    target.armsType = '极兵';
    assert.equal(preview().note, '古淀刀背水');
    source.troops = 801;
    assert.equal(preview().note, '');
    source.troops = source.initialTroops = 400;
    assert.equal(preview().note, '');
    source.initialTroops = 800;
    target.armsType = '骑兵';
    const saved = structuredClone(game.state);
    const forecast = preview();
    assert.deepEqual(game.state, saved);
    const restored = GameModel.restore(saved);
    const [actor, opponent] = restored.battle.units;
    assert.deepEqual(restored.battleStrikePreview(actor,opponent), forecast);
    if (side === 'player') {
      const plan = createBattleRun(restored,actor.id).step();
      assert.equal(plan.type, 'attack');
      assert.equal(plan.targetId, opponent.id);
    } else {
      const plan = restored.enemyAttackTarget(restored.battle,actor,[opponent]);
      assert.equal(plan.unit, opponent);
      restored.battleAttack(actor,plan.unit);
    }
    assert.equal(opponent.troops, 1600 - forecast.losses);
    assert.ok(restored.battle.log.some(entry => /望月枪克骑、古淀刀背水/.test(entry.text)));
  });
}

test('在途武将保留重点名额，解除重点后可以轮换',()=>{
  const {game,generals}=fixture();
  const traveler=generals.pop();
  traveler.focus=true;
  game.orders.push({type:'move',traveler});
  for(const p of generals.slice(0,2)) train(game,0,p.id,'focus');
  assert.throws(()=>train(game,0,generals[2].id,'focus'),/最多三人/);
  train(game,0,generals[0].id,'focus');
  train(game,0,generals[2].id,'focus');
  assert.ok(generals[2].focus);
});

test('战斗升至五级不会凭空获得研修点，预览不会提前升级',()=>{
  const {game,generals}=fixture();
  const g=Object.assign(generals[0],{level:4,experience:99,path:'command'});
  const unit={personId:g.id,side:'player',level:4,leadership:g.leadership};
  game.state.battle={mode:'attack',fromId:0,log:[]};
  const preview=game.promotionStats(g,5);
  assert.equal(g.level,4);
  game.battleExperience(unit,2);
  assert.equal(unit.level,5);
  assert.equal(unit.leadership,g.leadership);
  assert.equal(unit.leadership,preview.leadership);
});

test('重点培养满员时直接替换，出征者和失效名单不会被撤下',()=>{
  const {game,generals}=fixture();
  const active=()=>generals.filter(g=>g.focus).map(g=>g.id);
  for(const id of ['0','1','2']) train(game,0,id,'focus');
  game.orders.push({type:'battle',personIds:['0'],resolved:false});
  for(const id of ['0','4']) assert.throws(()=>train(game,0,'3','focus',id));
  assert.deepEqual(active(),['0','1','2']);
  train(game,0,'3','focus','1');
  assert.deepEqual(active(),['0','2','3']);
});
