import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {prepareOfficer,train} from '../src/game/Cultivation.js';
import {armyName,armies,drillPreview,requiredSeal,trainArmy,trainRival,validateDrill} from '../src/game/ArmyTraining.js';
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
  return {game,g,city,plan:t=>drillPreview(game,city,g,t),apply:(t,id)=>trainArmy(game,0,g.id,t,id)};
}

test('赵云转骑兵预览与实际能力一致，摘下冲突装备、保留专属技、经验、兵力和修习',()=>{
  const {game,city,g,plan,apply}=fixture();
  const before=structuredClone(game.state);
  const p=plan('骑兵');
  assert.deepEqual(game.state,before);
  assert.equal(p.error,'');
  assert.equal(p.before.force-p.after.force,3);
  assert.deepEqual(p.returned,['火药弹','诸葛连弩']);
  assert.deepEqual(p.lost.map(s=>s.name),['飞矢','箭雨']);
  assert.deepEqual(p.gained.map(s=>s.name),['践踏','冲锋']);
  assert.ok(p.after.skills.has('dragonPass'));
  assert.equal(p.after.mask.flat().filter(Boolean).length,8);
  assert.match(apply('骑兵').message,/已退回/);
  assert.equal(city.money,50);
  assert.equal(g.equipment.length,0);
  assert.deepEqual(city.items.slice(-2).map(i=>[i.id,i.origin,i.found]),[['i0','赵云旧藏',true],['i1','赵云旧藏',true]]);
  assert.deepEqual([g.stamina,g.loyalty,g.level,g.experience,g.troops,g.path],[75,86,12,26,1300,'vanguard']);
  assert.deepEqual(game.orders,[]);
  assert.throws(()=>apply('步兵'),/本月/);
  assert.equal(city.money,50);
  const u=game.battleUnits([g],'player',[{x:1,y:1}],'刘备')[0];
  assert.equal(movementBudget(u),p.after.move);
  assert.equal(u.force,p.after.force);
  assert.deepEqual(skillLearningPath(u),p.after.skills);
  validateDrill(game.state,g);
  validateLedger(game.state);
  game.state.month++;
  train(game,0,g.id,'command');
  apply('步兵');
  assert.equal(city.money,0);
  assert.equal(g.path,'command');
  validateLedger(game.state);
});

test('兵符从实际府库扣一次，水兵同名兼容、回训无需再用兵符、忠诚不重复发放',()=>{
  const {game,city,g,plan,apply}=fixture();
  const token=city.items.find(i=>i.id==='i5');
  token.found=false;
  assert.match(plan('水军').error,/缺少水战兵符/);
  assert.throws(()=>apply('水军',token.id));
  token.found=true;
  assert.equal(plan('水军').token.id,'i5');
  assert.throws(()=>apply('水军','i6'),/变化/);
  assert.equal(g.loyalty,86);
  const {report}=apply('水军','i5');
  assert.match(report.result,/水军.*火药弹、诸葛连弩/);
  assert.deepEqual([city.money,g.loyalty,g.armsType],[100,94,'水军']);
  validateDrill(game.state,g);
  validateLedger(game.state);
  assert.equal(game.state.usedItems.length,1);
  game.state.month++;
  game.grantCityItem(city,g,'i3');
  assert.deepEqual(plan('步兵').returned,['走舸']);
  apply('步兵');
  assert.ok(city.items.some(i=>i.id==='i3' && i.found));
  game.state.month++;
  assert.equal(requiredSeal(game.state,g,'水军'),null);
  const loyalty=g.loyalty;
  apply('水兵');
  assert.deepEqual([g.armsType,city.money,g.loyalty],['水军',0,loyalty]);
  validateDrill(game.state,g);
  validateLedger(game.state);
});

test('两种入口共用属性、行动和令牌限制，已转兵不重复消耗，原生水军可回训',()=>{
  const {game,city,g,apply}=fixture();
  g.intelligence=84;
  assert.throws(()=>apply('玄兵','i7'),/智力/);
  assert.throws(()=>game.manageItem(0,g.id,'i7','give'),/智力/);
  g.force=65;
  assert.throws(()=>game.manageItem(0,g.id,'i6','give'),/武力/);
  g.force=100;
  game.manageItem(0,g.id,'i6','give');
  assert.equal(g.armsType,'极兵');
  assert.throws(()=>game.manageItem(0,g.id,'i5','give'),/本月/);
  game.state.month++;
  game.grantCityItem(city,g,'i2');
  assert.match(apply('步兵').message,/骠骑玄铁枪/);
  validateLedger(game.state);
  const native=fixture();
  native.g.armsType='水兵';
  native.city.items.push(...native.g.equipment.splice(0));
  native.apply('骑兵');
  native.game.state.month++;
  native.apply('水军');
  assert.equal(native.game.state.usedItems,undefined);
  assert.equal(armyName(native.g.armsType),'水军');
  validateDrill(native.game.state,native.g);
});

test('战斗中、跨月中、已接令、被俘、异主、金币不足或未知目标均无副作用',()=>{
  for(const mutate of [
    ({game})=>game.state.battle={},({game})=>game.state.pendingMonth={},({game})=>game.state.rivalBattle={},
    ({game})=>game.state.orders.push({type:'battle',personIds:['g0']}),
    ({game})=>game.state.orders.push({type:'farm',personId:'g0'}),
    ({g})=>g.status='captive',({g})=>g.owner='曹操',({city})=>city.owner='曹操',({city})=>city.money=49
  ]){
    const f=fixture();
    mutate(f);
    const before=structuredClone(f.game.state);
    assert.throws(()=>f.apply('骑兵'));
    assert.deepEqual(f.game.state,before);
  }
  const f=fixture();
  assert.throws(()=>f.apply('骑乘'));
  assert.throws(()=>f.apply('弓兵'));
  f.apply('骑兵');
  validateDrill(f.game.state,f.g);
  for(const bad of [{from:'象兵'},{to:'步兵'},{date:1e6},{returned:['赤兔']},{original:'骑将'}])
    assert.throws(()=>validateDrill(f.game.state,{...f.g,drill:{...f.g.drill,...bad}}),/记录/);
});

test('敌方有余钱才为缺骑兵的部队转兵，保留适配装备，玩家托管永不自动转兵',()=>{
  const {game,city,g}=fixture();
  city.money=800;
  const before=structuredClone(city);
  trainRival(game,city);
  assert.deepEqual(city,before);
  game.state.player='曹操';
  city.money=499;
  trainRival(game,city);
  assert.equal(city.money,499);
  city.money=500;
  trainRival(game,city);
  assert.equal(g.armsType,'弓兵');
  assert.equal(city.generals[2].armsType,'骑兵');
  assert.equal(city.money,450);
  assert.equal(game.state.messages.length,0);
  for(const general of city.generals)validateDrill(game.state,general);
  for(const type of armies)assert.equal(drillPreview(game,city,g,type).after.mask.length,7);
});

test('原生特殊兵种转回时不依赖兵符或装备临时提供的属性',()=>{
  const {game,city,g,apply}=fixture();
  g.armsType='玄兵';
  g.intelligence=65;
  city.items.push(...g.equipment.splice(0));
  apply('骑兵');
  game.state.month++;
  apply('玄兵');
  assert.equal(city.money,0);
  assert.equal(g.armsType,'玄兵');
  assert.equal(game.state.usedItems,undefined);
  validateDrill(game.state,g);
  validateLedger(game.state);
});
