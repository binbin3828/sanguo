import {tacticCost} from '../src/game/Cultivation.js';
import {BATTLE_SKILLS} from '../src/game/BattleCore.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../src/game/GameModel.js';
import { legends,rewardFor } from '../src/game/RelicStories.js';
import { localLegend,leads,validateDiscovery } from '../src/game/Discovery.js';
import { beginLedger,knownHoldings,validateLedger,holdings } from '../src/game/TreasureLedger.js';
import { askInformant,pursuitPreview } from '../src/jade/DiscoveryPanel.js';
import { tellOrders } from '../src/jade/orderStories.js';
import { skillDamage, skillError, skillSuccessChance } from '../src/game/BattleCore.js';
import { bestSkill } from '../src/game/BattleActionScores.js';

function example(name='赤兔') {
  const person={id:'officer',name:'赵云',owner:'刘备',status:'active',cityId:0,level:2,stamina:100,
    intelligence:90,force:90,experience:0,loyalty:80,armsType:'骑兵',equipment:[]};
  const city={name:'成都',id:0,owner:'刘备',money:800,food:400,farming:100,farmingLimit:300,commerce:200,commerceLimit:300,
    disaster:70,loyalty:80,troops:200,items:[{id:'item',name,found:false},{id:'fruit',name:'武力果',found:true}],generals:[person]};
  const cities=[city,{...city,name:'长安',id:1,owner:'曹操',items:[],generals:[]}];
  const goods=[{name,type:'装备'},{name:'武力果',type:'使用',force:1}];
  const game=new GameModel({goods,scenarios:[{cities,rulers:['刘备'],year:208}]},0,'刘备',52);
  localLegend(game,game.city(0));
  return game;
}

function relicBattle(mode = 'attack') {
  const side = mode === 'attack' ? 'player' : 'enemy';
  const otherSide = side === 'player' ? 'enemy' : 'player';
  const caster = {id:side+'-0',side,name:'诸葛亮',x:1,y:2,level:12,armsType:'玄兵',
    troops:1400,initialTroops:1400,leadership:85,force:70,intelligence:95,mp:11,maxMp:100,
    equipmentNames:[],specialty:'流言',status:{}};
  const defender = {...caster,id:otherSide+'-0',side:otherSide,name:'张辽',x:2,
    armsType:'步兵',equipmentNames:[],status:{}};
  const map = {width:5,height:5,tiles:Array.from({length:5},()=>Array(5).fill('plain')),objective:{x:4,y:4}};
  const game = GameModel.restore({
    version:8,ruleset:'baye2',year:208,month:1,scenarioId:2,player:'刘备',cities:[],
    battle:{version:2,mode,map,units:[caster,defender],turn:2,turnLimit:30,weather:'晴',rngState:17,
      supplies:{player:500,enemy:500},log:[]}
  });
  const [source,target] = game.battle.units;
  return {game,battle:game.battle,source,target};
}

test('鬼谷子降低四种控场计谋消耗，奇门、同类控制和上限仍有效', () => {
  for (const mode of ['attack','defend']) {
    const {game,battle,source,target} = relicBattle(mode);
    const base = game.battleStrikePreview(source,target,'rumor');
    assert.equal(base.success,1);
    const baseScore = bestSkill(battle,source).score;
    source.equipmentNames = ['鬼谷子'];
    const preview = game.battleStrikePreview(source,target,'rumor');
    assert.equal(preview.success,1);
    assert.equal(preview.cost,base.cost-2);
    assert.ok(bestSkill(battle,source).score > baseScore);
    for(const id of ['bind','seal','stone']) {
      assert.equal(skillSuccessChance(source,target,id),1);
      assert.equal(tacticCost(source,BATTLE_SKILLS[id]),BATTLE_SKILLS[id].cost-2);
    }
    source.branch = 'advisor';
    assert.equal(tacticCost(source,BATTLE_SKILLS.bind),4);
    delete source.branch;
    assert.equal(skillSuccessChance(source,target,'eightGates'),1);
    assert.equal(skillSuccessChance(source,target,'fire'),skillSuccessChance({...source,equipmentNames:[]},target,'fire'));

    for (const [status,message] of [['ward',/奇门/],['confusion',/同类限制|此类限制/],['stone',/同类限制|此类限制/]]) {
      target.status = {[status]:1};
      assert.match(skillError(battle,source,'rumor',target),message);
      assert.equal(game.battleStrikePreview(source,target,'rumor'),null);
      assert.throws(() => game.battleSkillForSide(source.id,'rumor',target.id,source.side));
      assert.equal(source.mp,11);
      assert.equal(battle.rngState,17);
      assert.ok(!source.acted);
    }
    target.status = {};
    const resumed = GameModel.restore(game.state);
    const [caster,defender] = resumed.battle.units;
    assert.deepEqual(resumed.battleStrikePreview(caster,defender,'rumor'),preview);
    resumed.battleSkillForSide(caster.id,'rumor',defender.id,caster.side,() => .85);
    assert.equal(defender.status.confusion,1);
    assert.equal(caster.mp,2);
    assert.ok(resumed.battle.log.some(entry => /鬼谷子节省 2 点计谋点/.test(entry.text)));
  }
});

test('墨子只保护城门与城池上的守军，攻击预览、实战与日志同步', () => {
  for (const mode of ['attack','defend']) {
    const {game,battle,source,target} = relicBattle(mode);
    source.armsType = '步兵';
    const plain = game.battleStrikePreview(source,target).losses;
    target.equipmentNames = ['墨子'];
    assert.equal(game.battleStrikePreview(source,target).losses,plain);
    for (const terrain of ['gate','city']) {
      battle.map.tiles[target.y][target.x] = terrain;
      target.equipmentNames = [];
      const normal = game.battleStrikePreview(source,target).losses;
      const fire = skillDamage(battle,source,target,'fire');
      const retaliation = game.battleStrikePreview(target,source).losses;
      source.equipmentNames = ['墨子'];
      battle.map.tiles[source.y][source.x] = terrain;
      assert.equal(game.battleStrikePreview(target,source).note,'');
      assert.equal(skillDamage(battle,source,target,'fire'),fire);
      battle.map.tiles[source.y][source.x] = 'plain';
      assert.equal(game.battleStrikePreview(target,source).losses,retaliation);
      target.equipmentNames = ['墨子'];
      const preview = game.battleStrikePreview(source,target);
      assert.equal(preview.note,'墨子守城');
      assert.equal(preview.losses,Math.round(normal*.85));
      assert.equal(skillDamage(battle,source,target,'fire'),fire);
    }
    const preview = game.battleStrikePreview(source,target);
    game.battleAttack(source,target);
    assert.equal(target.troops,1400-preview.losses);
    assert.match(battle.log[0].text,/墨子守城/);
  }
});

for(const [name,story] of Object.entries(legends)) test('专属故事 '+story.title+' 的两条路线与原物归属',()=>{
  for(const route of ['swift','pledge']) {
    let g=example(name);
    const desired=rewardFor(g.city(0),story);
    const initial=g.city(0)[desired.key];
    const amount=route==='swift'?40:30;
    assert.equal(pursuitPreview(g,g.city(0),{targetId:'item',selectedIds:['officer'],legendRoute:route}),'预计 0 → '+amount);
    let outcome;
    for(let i=0;i<Math.ceil(100/amount);i++) {
      g.action(0,'investigate','officer',{targetId:'item',legendRoute:i?undefined:route});
      g=GameModel.restore(g.state);
      outcome=g.resolveOrders().at(-1);
      g.state.orders=[];
      if(!i) {
        const lead=leads(g.city(0))[0];
        assert.equal(lead.progress,amount);
        assert.equal(lead.route,route);
        assert.throws(()=>g.action(0,'investigate','officer',{targetId:'item',legendRoute:route==='swift'?'pledge':'swift'}),/路线/);
        assert.equal(g.generals(0)[0].stamina,92);
      }
      g.state.month++;
    }
    const city=g.city(0), item=city.items[0];
    assert.ok(item.found);
    assert.ok(item.origin.includes(story[route]));
    assert.equal(item.id,'item');
    assert.equal(city[desired.key],initial+(route==='pledge'?desired.value:0));
    assert.equal(outcome.resultDetail.itemName,name);
    assert.ok(outcome.resultDetail.dialogue.includes(name));
    assert.ok(tellOrders([outcome],g,()=> '追查').flat().some(s=>s.highlight===name));
    assert.equal(leads(city).length,0);
    assert.throws(()=>g.action(0,'investigate','officer',{targetId:'item'}));
    validateLedger(g.state);
  }
});

test('重建故事结算用实际余量，进度上限 45，线索冒名、路线伪造拒绝',()=>{
  const g=example(), c=g.city(0),l=leads(c)[0];
  l.route='other';assert.throws(()=>validateDiscovery(c),/路线/);
  delete l.route;l.name='鬼谷子';assert.throws(()=>validateDiscovery(c),/实物/);
  l.name='赤兔';l.progress=85;
  assert.equal(pursuitPreview(g,c,{targetId:'item',selectedIds:['officer','other'],legendRoute:'swift'}),'预计 85 → 100');
  g.action(0,'investigate','officer',{targetId:'item',legendRoute:'pledge'});
  c.farming=299;
  const report=g.resolveOrders()[0];
  assert.equal(c.farming,300);
  assert.equal(report.resultDetail.metrics[0].value,'+1');
});

test('追查、赏赐、在途、被俘、没收与消耗只在一处，非己方行踪保密',()=>{
  const g=example(), c=g.city(0), other=g.city(1), p=g.generals(0)[0];
  assert.match(askInformant(g,'赤兔'),/成都/);
  assert.equal(knownHoldings(g).length,1);
  const item=c.items[0];
  g.discoverItem(c,item,true);
  g.grantCityItem(c,p,item.id);
  g.grantCityItem(c,p,'fruit');
  assert.deepEqual(knownHoldings(g).map(r=>r.group),['worn','used']);
  const move={type:'move',traveler:p,resolved:false};
  g.orders.push(move);c.generals.splice(0,1);
  validateLedger(g.state);
  assert.match(askInformant(g,'赤兔'),/在途/);
  g.state.orders=[];other.generals.push(p);p.cityId=1;
  g.captureGeneral(p);
  assert.doesNotMatch(askInformant(g,'赤兔'),/长安|赵云/);
  g.stationExpedition(other,c,[p]);
  assert.equal(knownHoldings(g)[0].group,'captive');
  g.manageItem(c.id,p.id,item.id,'confiscate');
  assert.match(knownHoldings(g)[0].origin,/从赵云处收缴/);
  assert.equal(c.items[0].id,item.id);
  g.changeCustody(c);
  g.grantCityItem(c,p,item.id);
  assert.match(knownHoldings(g)[0].origin,/从赵云处收缴/);
  assert.equal(knownHoldings(g)[0].group,'worn');
  validateLedger(g.state);
  assert.equal([...holdings(g.state)].length,2);
  c.items.push({...g.state.usedItems[0],found:true});
  assert.throws(()=>validateLedger(g.state),/实例/);
  c.items=[];
  g.state.usedItems=[];
  assert.throws(()=>validateLedger(g.state),/遗失/);
});

test('满槽换装按所选实例原地替换，归还原物，不刷忠诚且可读档换回',()=>{
  let game=example('护心镜');
  let city=game.city(0), officer=city.generals[0];
  const armor=city.items[0];
  Object.assign(armor,{found:true});
  game.state.goods.push(
    {name:'圆盾',type:'装备',intelligence:2},{name:'赤兔',type:'装备',speed:3},
    {name:'火药弹',type:'装备',force:3}
  );
  city.items.push({id:'bomb',name:'火药弹',found:true});
  officer.equipment=[{id:'shield',name:'圆盾'},{id:'horse',name:'赤兔',recovered:'旧日收缴'}];
  beginLedger(game.state);
  const snapshot=structuredClone(game.state);
  assert.equal(game.awardableItem(0,armor.id)?.id,armor.id);
  assert.equal(game.awardableItem(0,'bomb'),null);
  assert.deepEqual(game.equipmentReplacements(city,officer,game.good(armor.name)).map(item=>item.id),['shield','horse']);
  assert.deepEqual(game.state,snapshot);

  assert.throws(()=>game.manageItem(0,officer.id,armor.id,'give','missing'),/无法更换/);
  assert.throws(()=>game.manageItem(0,officer.id,'bomb','give','horse'),/无法更换/);
  assert.throws(()=>game.manageItem(0,officer.id,'fruit','give','horse'),/无法更换/);
  assert.deepEqual(game.state,snapshot);

  game.action(city.id,'farm',officer.id);
  const ordered=structuredClone(game.state);
  assert.equal(game.awardableItem(0,armor.id),null);
  assert.throws(()=>game.manageItem(0,officer.id,armor.id,'give','horse'),/无法更换/);
  assert.deepEqual(game.state,ordered);

  game=GameModel.restore(snapshot);
  city=game.city(0);
  officer=city.generals[0];
  const report=game.manageItem(0,officer.id,armor.id,'give','horse');
  assert.match(report.result,/赤兔退回成都府库/);
  assert.deepEqual(officer.equipment.map(item=>item.id),['shield','item']);
  assert.equal(officer.loyalty,80);
  assert.equal(game.itemBonus(officer,'speed'),0);
  assert.deepEqual(city.items.find(item=>item.id==='horse'),{...snapshot.cities[0].generals[0].equipment[1],found:true});
  validateLedger(game.state);

  game=GameModel.restore(game.state);
  city=game.city(0);
  officer=city.generals[0];
  game.manageItem(0,officer.id,'horse','give','item');
  assert.deepEqual(officer.equipment,snapshot.cities[0].generals[0].equipment);
  assert.equal(officer.loyalty,80);
  assert.equal(game.itemBonus(officer,'speed'),3);
  assert.equal(city.items.find(item=>item.id==='item').origin,armor.origin);
  validateLedger(game.state);
});

test('即使使用不同实例编号，神器也不能重复或隐藏在未来登场者身上',()=>{
  const g=example();
  const arrival={general:{equipment:[{id:'other',name:'赤兔'}]}};
  g.state.arrivals.push(arrival);
  g.state.treasureIndex.push(['other','赤兔']);
  assert.throws(()=>validateLedger(g.state),/神器重复/);
});
