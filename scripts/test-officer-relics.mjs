import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {prepareOfficer,tacticCost} from '../src/game/Cultivation.js';
import {BATTLE_SKILLS,skillError} from '../src/game/BattleCore.js';
import {makeField} from '../src/game/Formations.js';
import {bestSkill} from '../src/game/BattleActionScores.js';

function fixture(){
  const game=Object.create(GameModel.prototype);
  const cities=[['赵云','孙乾','张飞'],['刘备','关羽','周仓'],['曹操','郭嘉','于禁']].map((names,id)=>{
    const owner=id===2?'曹操':'刘备';
    const generals=names.map(name=>prepareOfficer({name,id:name,owner,status:'active',cityId:id,
      armsType:'骑兵',equipment:[],level:15,experience:36,stamina:85,troops:1600,loyalty:86}));
    return {id,name:['江夏','襄阳','濮阳'][id],owner,generals,troops:330,money:2000,items:[],food:4000};
  });
  game.state={ruleset:'baye2',player:'刘备',year:208,month:1,orders:[],goods:[],cities,messages:[]};
  const [g,s,z]=cities[0].generals;
  const deploy=(person=g)=>game.battleUnits([person],'player',[{x:2,y:2}],'刘备')[0];
  return {game,city:cities[0],g,s,z,deploy};
}

test('孙子兵法独立减耗，白羽扇只在成功后返还，敌我共用结算', () => {
  for (const side of ['player', 'enemy']) for (const outcome of ['counter', 'success']) {
    const {game,g,s,deploy} = fixture();
    g.level = 25;
    g.armsType = '步兵';
    g.equipment = [{id:'sun',name:'孙子兵法'},{id:'fan',name:'白羽扇'}];
    const otherSide = side === 'player' ? 'enemy' : 'player';
    const unit = {...deploy(),side,id:side+'-0',mp:12};
    const target = {...deploy(s),side:otherSide,id:otherSide+'-0',name:'司马懿',x:3};
    const map = {tiles:Array.from({length:6},()=>Array(6).fill('plain')),objective:{x:5,y:5}};
    const battle = {units:[unit,target],map,weather:'晴',mode:'attack',turn:1,log:[],supplies:{player:500,enemy:500}};
    game.state.battle = battle;
    if (outcome === 'counter') battle.formations = [makeField('hawkWatch',target,target)];

    assert.equal(tacticCost(g,BATTLE_SKILLS.fire),13);
    assert.equal(tacticCost(unit,{cost:7}),5);
    assert.equal(tacticCost(unit,BATTLE_SKILLS.dragonPass),0);
    assert.match(skillError(battle,unit,'fire',target),/不足/);
    unit.mp = 13;
    const preview = game.battleStrikePreview(unit,target,'fire');
    assert.equal(preview.cost,13);
    assert.equal(preview.refund,outcome === 'counter' ? 0 : 2);
    if (outcome === 'counter') assert.match(preview.note,/消耗 13/);
    else assert.equal(bestSkill(battle,unit)?.skillId,'fire');
    game.battleSkillForSide(unit.id,'fire',target.id,side,()=>assert.fail('不应抽取命中率'));
    assert.equal(unit.mp,outcome === 'success' ? 2 : 0);
    assert.equal(unit.acted,true);
    assert.equal(target.troops,outcome === 'success' ? 1600-preview.losses : 1600);
    assert.ok(battle.log.some(event => /孙子兵法节省 2/.test(event.text)));
    assert.equal(battle.log.some(event => /白羽扇返还 2/.test(event.text)),outcome === 'success');
  }
});

test('三略在攻守入场时只加一次，与百战叠加并保留读档战意', () => {
  for (const mode of ['attack', 'defend']) {
    const {game,city,g,s,deploy} = fixture();
    Object.assign(game.state,{version:8,scenarioId:2});
    g.level = 25;
    g.equipment.push({id:'strategies-player',name:'三略'});
    s.level = 11;
    s.equipment.push({id:'strategies-unlearned',name:'三略'});
    assert.equal(deploy(s).resolve,undefined);
    const rival = game.city(2);
    const officer = rival.generals[0];
    officer.equipment.push({id:'strategies-enemy',name:'三略'});
    if (mode === 'attack') game.openAttackBattle(city,rival,[g,s],800,0);
    else {
      game.startDefenseBattle(rival,city,[officer],800);
      game.deployDefenders([g.id,s.id]);
    }
    const actor = game.battle.units.find(unit => unit.personId === g.id);
    const enemy = game.battle.units.find(unit => unit.personId === officer.id);
    assert.equal(actor.resolve,52);
    assert.equal(enemy.resolve,40);
    const openingLogs = () => game.battle.log.filter(event => /三略出战/.test(event.text));
    assert.equal(openingLogs().length,2);
    assert.ok(openingLogs().every(event => /\+12/.test(event.text)));
    actor.resolve = 31;
    const restored = GameModel.restore(game.state);
    assert.equal(restored.battle.units.find(unit => unit.id === actor.id).resolve,31);
    assert.deepEqual(restored.battle.log,game.battle.log);
    delete actor.resolve;
    assert.equal(GameModel.restore(game.state).battle.units.find(unit => unit.id === actor.id).resolve,40);
  }
});
