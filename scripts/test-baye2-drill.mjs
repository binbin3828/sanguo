import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {prepareOfficer,train} from '../src/game/Cultivation.js';
import {armies,drillPreview,alternateArmies,switchUnlockedArmy,validateDrill} from '../src/game/ArmyTraining.js';
import {skillLearningPath,movementBudget} from '../src/game/BattleCore.js';
import {beginLedger,validateLedger} from '../src/game/TreasureLedger.js';

function fixture(){
  const game=Object.create(GameModel.prototype);
  const goods=[
    {name:'火药弹',force:3},{name:'诸葛连弩'},{name:'骠骑玄铁枪',force:5},{name:'走舸'},
    {name:'赤兔',speed:2},{name:'水战兵符',armyType:'水兵'},{name:'铁骑兵符',armyType:'极兵'},
    {name:'太玄兵符',armyType:'玄兵'}
  ].map(g=>({...g,type:g.armyType?'使用':'装备'}));
  const generals=['赵云','周仓','黄忠'].map((name,i)=>prepareOfficer({id:'g'+i,name,owner:'刘备',status:'active',
    level:12,cityId:0,stamina:75,loyalty:86,experience:26,troops:1300,armsType:'弓兵',equipment:[]}));
  const city={id:0,name:'江夏',owner:'刘备',money:100,food:2000,troops:300,generals,
    items:goods.map((g,i)=>({id:'i'+i,name:g.name,found:true}))};
  const g=generals[0];
  g.equipment=city.items.splice(0,2);
  game.state={ruleset:'baye2',year:208,month:1,cities:[city],player:'刘备',orders:[],messages:[],reports:[],goods};
  beginLedger(game.state);
  return {game,g,city,plan:t=>drillPreview(game,city,g,t),apply:t=>switchUnlockedArmy(game,0,g.id,t)};
}

test('普通兵种不能用钱互转，持有兵符也必须先赏赐给对应的武将',()=>{
  const {game,city,g,apply}=fixture();
  city.money=30000;
  const before=structuredClone(game.state);
  assert.deepEqual(alternateArmies(game.state,g),[]);
  for(const type of armies)assert.throws(()=>apply(type),type==='弓兵'?/已是/:/未解锁/);
  assert.throws(()=>apply('骑乘'),/无效/);
  assert.deepEqual(game.state,before);
  game.manageItem(0,g.id,'i5','give');
  assert.deepEqual(alternateArmies(game.state,city.generals[1]),[]);
  assert.throws(()=>switchUnlockedArmy(game,0,city.generals[1].id,'水军'),/未解锁/);
});

test('兵符预览与实战一致，退回冲突装备并保留专属战法、兵力和修习',()=>{
  const {game,city,g,plan,apply}=fixture();
  const before=structuredClone(game.state);
  const p=plan('水军');
  assert.deepEqual(game.state,before);
  assert.equal(p.before.force-p.after.force,3);
  assert.deepEqual(p.returned,['火药弹','诸葛连弩']);
  assert.ok(p.after.skills.has('dragonPass'));
  const report=game.manageItem(0,g.id,'i5','give');
  assert.match(report.result,/水军.*火药弹、诸葛连弩/);
  assert.equal(g.equipment.length,0);
  assert.deepEqual(city.items.slice(-2).map(i=>[i.id,i.origin,i.found]),[['i0','赵云旧藏',true],['i1','赵云旧藏',true]]);
  assert.deepEqual([g.stamina,g.loyalty,g.level,g.experience,g.troops,g.path],[75,94,12,26,1300,'vanguard']);
  assert.deepEqual(game.orders,[]);
  const u=game.battleUnits([g],'player',[{x:1,y:1}],'刘备')[0];
  assert.equal(movementBudget(u),p.after.move);
  assert.equal(u.force,p.after.force);
  assert.deepEqual(skillLearningPath(u),p.after.skills);
  validateDrill(game.state,g);
  validateLedger(game.state);
  train(game,0,g.id,'command');
  apply('弓兵');
  assert.equal(city.money,100);
  assert.equal(g.path,'command');
  validateLedger(game.state);
});

test('同月免费来回切换，不增加忠诚、不重复消耗，支持多枚兵符和水兵别名',()=>{
  const {game,city,g,plan,apply}=fixture();
  city.money=0;
  const token=city.items.find(i=>i.id==='i5');
  token.found=false;
  assert.throws(()=>game.manageItem(0,g.id,token.id,'give'));
  token.found=true;
  game.manageItem(0,g.id,token.id,'give');
  game.grantCityItem(city,g,'i3');
  assert.deepEqual(plan('弓兵').returned,['走舸']);
  const loyalty=g.loyalty;
  assert.match(apply('弓兵'),/走舸已退回/);
  assert.ok(city.items.some(i=>i.id==='i3' && i.found));
  assert.match(game.itemUseError(g,game.good('水战兵符')),/已解锁/);
  apply('水兵');
  apply('弓兵');
  assert.deepEqual([g.armsType,city.money,g.loyalty],['弓兵',0,loyalty]);
  assert.equal(game.state.usedItems.length,1);
  assert.throws(()=>game.manageItem(0,g.id,'i6','give'),/本月/);
  game.state.month++;
  game.manageItem(0,g.id,'i6','give');
  assert.deepEqual(alternateArmies(game.state,g),['弓兵','水军']);
  game.grantCityItem(city,g,'i2');
  g.force=60;
  assert.match(apply('水军'),/骠骑玄铁枪/);
  apply('极兵');
  apply('弓兵');
  assert.equal(game.state.usedItems.length,2);
  assert.equal(city.money,0);
  validateDrill(game.state,g);
  validateLedger(game.state);
});

test('初次使用兵符保留属性要求，原生特殊兵种转回不需要兵符',()=>{
  const {game,g,apply}=fixture();
  g.intelligence=84;
  g.force=65;
  assert.throws(()=>game.manageItem(0,g.id,'i7','give'),/智力/);
  assert.throws(()=>game.manageItem(0,g.id,'i6','give'),/武力/);
  assert.equal(game.state.usedItems,undefined);
  g.armsType='玄兵';
  game.manageItem(0,g.id,'i5','give');
  apply('玄兵');
  assert.equal(g.armsType,'玄兵');
  assert.equal(game.state.usedItems.length,1);
  validateDrill(game.state,g);
  validateLedger(game.state);
});

test('战斗、跨月、已接令、被俘、异主均不能切换，失败时不改变存档',()=>{
  for(const mutate of [
    ({game})=>game.state.battle={},({game})=>game.state.pendingMonth={},({game})=>game.state.rivalBattle={},
    ({game})=>game.state.orders.push({type:'battle',personIds:['g0']}),
    ({game})=>game.state.orders.push({type:'farm',personId:'g0'}),
    ({g})=>g.status='captive',({g})=>g.owner='曹操',({city})=>city.owner='曹操'
  ]){
    const f=fixture();
    f.game.manageItem(0,f.g.id,'i5','give');
    mutate(f);
    const before=structuredClone(f.game.state);
    assert.throws(()=>f.apply('弓兵'));
    assert.deepEqual(f.game.state,before);
  }
});

test('旧档保留当前兵种且可免费恢复原兵种，不再解锁付费路线',()=>{
  const {game,g,city,apply}=fixture();
  city.items.push(...g.equipment.splice(0));
  g.armsType='骑兵';
  g.drill={date:2480,from:'弓兵',to:'骑兵',original:'弓兵',returned:[]};
  validateDrill(game.state,g);
  assert.deepEqual(alternateArmies(game.state,g),['弓兵']);
  assert.equal(drillPreview(game,city,g,'弓兵').canReturn,false);
  apply('弓兵');
  assert.equal(city.money,100);
  assert.throws(()=>apply('骑兵'),/未解锁/);
  validateDrill(game.state,g);
  for(const bad of [{from:'象兵'},{to:'步兵'},{date:1e6},{returned:['赤兔']},{original:'骑将'}])
    assert.throws(()=>validateDrill(game.state,{...g,drill:{...g.drill,...bad}}),/记录/);
});
