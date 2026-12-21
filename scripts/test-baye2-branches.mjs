import {tacticCost} from '../src/game/Cultivation.js';
import {BATTLE_SKILLS} from '../src/game/BattleCore.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CITY_POSITIONS,EXPEDITION_NEIGHBORS} from '../src/game/MapData.js';
import {GameModel} from '../src/game/GameModel.js';
import {branches,branchOptions,activeBranch,promoteArmy,promoteRivals,chargeDirection,validateBranches} from '../src/game/ArmyBranches.js';
import {branchPreview,drillPreview,switchUnlockedArmy} from '../src/game/ArmyTraining.js';
import {makeBattleMap,reachableTiles,movementBudget,battleMovementBudget,movementCost,movementCostKey,distanceField,battleTerrainEffects,attackError,attackDamage,branchMultiplier,normalAttackDamage,skillDamage,skillSuccessChance} from '../src/game/BattleCore.js';
import {strikePlan} from '../src/game/StrikePlan.js';
import {prepareOfficer} from '../src/game/Cultivation.js';

function setup(type='骑兵'){
  const game=Object.create(GameModel.prototype);
  const g=prepareOfficer({id:'hero',name:'赵云',level:12,status:'active',owner:'刘备',equipment:[],cityId:1,
    troops:1500,stamina:90,experience:10,loyalty:89,armsType:type});
  const city={id:1,name:'江夏',owner:'刘备',generals:[g],money:200,items:[]};
  game.state={ruleset:'baye2',cities:[city],orders:[],messages:[],player:'刘备',goods:[],year:208,month:1};
  const choose=id=>promoteArmy(game,1,g.id,id);
  return {game,city,g,choose};
}
function stage(branch,opponent){
  const unit=(id,side,x)=>({id,branch:id,side,x,y:4,armsType:branches[id]?.army||'步兵',level:12,force:90,
    leadership:88,intelligence:90,status:{},troops:1800,moved:false,acted:false});
  const a=unit(branch,'player',2),d=unit(opponent,'enemy',3);
  a.id='player-0';d.id='enemy-0';
  const tiles=Array.from({length:9},()=>Array(9).fill('plain'));
  const b={map:{tiles,width:9,height:9,hasWalls:true,objective:{x:7,y:7}},units:[a,d],rangeRule:'balance16',weather:'晴'};
  return {b,a,d,tiles};
}

test('六系十二条进阶路线，预览与实战兵种、移动、普攻范围一致',()=>{
  assert.equal(Object.keys(branches).length,12);
  for(const [id,{army}] of Object.entries(branches)){
    const {game,city,g,choose}=setup(army==='水军'?'水兵':army);
    const preview=branchPreview(game,city,g,id);
    assert.equal(activeBranch(g),undefined);
    assert.equal(branchOptions(army).length,2);
    choose(id);
    assert.equal(activeBranch(g),id);
    assert.equal(city.money,200);
    assert.deepEqual(game.orders,[]);
    assert.equal(g.stamina,90);
    validateBranches(game.state,g);
    const {b,tiles,d}=stage();
    if(army==='水军')for(const row of tiles)row.fill('river');
    const [u]=game.battleUnits([g],'player',[{x:4,y:4}],'刘备');
    b.units=[u,d];
    assert.equal(u.branch,id);
    assert.equal(u.armsType,army);
    assert.equal(battleMovementBudget(b,u),preview.move);
    for(let y=1;y<=7;y++)for(let x=1;x<=7;x++){
      Object.assign(d,{x,y});
      assert.equal(attackError(b,u,d)===null,preview.mask[y-1][x-1],id+' '+x+','+y);
    }
  }
});

test('进阶不透支等级、命令与月份，转回恢复原路线，换线不叠加',()=>{
  const {game,city,g,choose}=setup();
  g.level=9;
  assert.throws(()=>choose('scout'),/10 级/);
  g.level=10;
  assert.throws(()=>choose('shield'),/路线不符/);
  game.state.battle={};
  assert.throws(()=>choose('scout'),/当前无法/);
  game.state.battle=null;
  game.orderFor=()=>({resolved:false});
  assert.throws(()=>choose('scout'),/接令/);
  game.orderFor=()=>null;
  const base=movementBudget(g);
  choose('scout');
  assert.equal(movementBudget(g),base+1);
  assert.throws(()=>choose('lancer'),/本月/);
  game.state.usedItems=[{name:'铁骑兵符',recipient:g.name}];
  switchUnlockedArmy(game,1,g.id,'极兵');
  assert.equal(activeBranch(g),undefined);
  assert.equal(movementBudget(g),5);
  assert.throws(()=>choose('guard'),/本月/);
  game.state.month++;
  choose('guard');
  const preview=drillPreview(game,city,g,'骑兵');
  assert.deepEqual([preview.before.title,preview.after.title,preview.after.move],['虎卫军','轻骑兵',base+1]);
  switchUnlockedArmy(game,1,g.id,'骑兵');
  assert.equal(movementBudget(g),base+1);
  game.state.month++;
  choose('lancer');
  assert.equal(movementBudget(g),base);
  assert.deepEqual(g.branches,{极兵:'guard',骑兵:'lancer'});
  validateBranches(game.state,g);
  for(const invalid of [{branchMonth:1e8},{branches:{骑兵:'pike'}},{branches:{}},{branch:'scout'},{level:9},{branches:{骑兵:'ghost'}}])
    assert.throws(()=>validateBranches(game.state,{...g,...invalid}),/损坏/);
});

test('敌方同城互补而不代玩家决定进阶',()=>{
  const {game,city,g,choose}=setup();
  city.generals.push({...g,id:'next',name:'张飞'});
  promoteRivals(game,city);
  assert.equal(activeBranch(g),undefined);
  game.state.player='曹操';
  assert.throws(()=>choose('scout'),/本城/);
  promoteRivals(game,city);
  assert.deepEqual(city.generals.map(activeBranch).sort(),['lancer','scout']);
  const before=JSON.stringify(city);
  game.state.month++;
  promoteRivals(game,city);
  assert.equal(JSON.stringify(city),before);
});

test('重骑直线冲锋须顺向，转弯、反向、撤回不触发，长枪克骑',()=>{
  const {b,a,d}=stage('lancer','pike');
  const path=[{x:0,y:4},{x:1,y:4},{x:2,y:4}];
  assert.equal(chargeDirection(a,path.slice(1)),undefined);
  assert.equal(chargeDirection(a,[...path,{x:2,y:5}]),undefined);
  Object.assign(a,{chargeDir:chargeDirection(a,path),moved:true,moveDistance:2,previous:path[0]});
  assert.deepEqual(strikePlan(b,a,d).traits,['重骑冲阵','长枪拒马']);
  assert.equal(branchMultiplier(b,a,d),1.25*.75);
  d.x=1;
  assert.equal(branchMultiplier(b,a,d),.75);
  const {game}=setup();
  game.state.battle=b;
  b.log=[];
  game.battleUndoMove(a.id);
  assert.equal(a.chargeDir,undefined);
  assert.equal(branchMultiplier(b,a,d),.75);
  assert.equal(chargeDirection(a,[{x:2,y:4},{x:2,y:3},{x:2,y:2}]),-2);
});

test('爪黄飞电使普通骑兵也能直线冲锋，与重骑冲阵同用，转弯和撤回失效', () => {
  const {game} = setup();
  const {b,a,d} = stage();
  Object.assign(a,{x:1,armsType:'骑兵',equipmentNames:['爪黄飞电']});
  d.x = 4;
  Object.assign(b,{mode:'attack',turn:1,log:[]});
  game.state.battle = b;
  const straight = reachableTiles(b,a).find(point => point.x === 3 && point.y === 4);
  assert.equal(chargeDirection(a,straight.path),1);
  assert.equal(chargeDirection(a,[{x:1,y:4},{x:1,y:5},{x:2,y:5}]),undefined);
  assert.equal(chargeDirection({...a,armsType:'步兵'},straight.path),undefined);
  game.battleAction(a.id,straight.x,straight.y);
  const charge = game.battleStrikePreview(a,d);
  assert.equal(charge.losses,attackDamage(b,a,d,1.12));
  assert.equal(charge.note,'爪黄飞电冲锋');
  d.x = 2;
  assert.equal(game.battleStrikePreview(a,d).note,'');
  d.x = 4;
  a.branch = 'lancer';
  assert.deepEqual(strikePlan(b,a,d).traits,['重骑冲阵','爪黄飞电冲锋']);
  assert.equal(strikePlan(b,a,d).damage,attackDamage(b,a,d,1.25*1.12));
  a.moveDistance = 3;
  a.equipmentNames.push('赤兔');
  assert.equal(strikePlan(b,a,d).damage,attackDamage(b,a,d,1.25*1.15));
  a.equipmentNames = ['爪黄飞电'];
  game.battleUndoMove(a.id);
  assert.equal(a.chargeDir,undefined);
  assert.equal(a.moveDistance,0);
  game.battleAction(a.id,straight.x,straight.y);
  const forecast = game.battleStrikePreview(a,d);
  game.battleAttack(a,d);
  assert.equal(d.troops,1800-forecast.losses);
  assert.match(b.log[0].text,/爪黄飞电冲锋/);
});

test('的卢只减山林步耗，距离场、路线和实际移动一致，墙和渡口代价仍有效', () => {
  const {game} = setup();
  const {b,a,d,tiles} = stage();
  Object.assign(a,{x:1,armsType:'骑兵',speed:2,equipmentNames:['的卢']});
  const ordinary = {...a,equipmentNames:[]};
  Object.assign(d,{x:8,y:8});
  for (const row of tiles) row.fill('wall');
  tiles[4].fill('plain',1,8);
  tiles[4][2] = 'forest';
  tiles[4][3] = 'mountain';
  tiles[8][8] = 'plain';
  Object.assign(b,{mode:'attack',turn:1,log:[]});
  game.state.battle = b;
  const goal = {x:7,y:4};
  const start = '1,4';
  assert.notEqual(movementCostKey(a),movementCostKey(ordinary));
  assert.equal(distanceField(b,ordinary,goal).get(start),8);
  assert.equal(distanceField(b,a,goal).get(start),6);
  assert.equal(reachableTiles(b,ordinary).some(point => point.x === goal.x && point.y === goal.y),false);
  assert.equal(reachableTiles(b,a).find(point => point.x === goal.x && point.y === goal.y).cost,6);
  assert.equal(movementCost(a,'wall'),Infinity);
  for (const tile of ['river','ford','bridge']) assert.equal(movementCost(a,tile),movementCost(ordinary,tile));
  assert.equal(movementCost({...a,armsType:'步兵'},'forest'),1);
  assert.equal(battleTerrainEffects(b,{...a,x:2}).mountSaving,1);
  game.battleAction(a.id,goal.x,goal.y);
  assert.deepEqual([a.x,a.y],[goal.x,goal.y]);
  assert.match(b.log[0].text,/的卢节省 2 点移动力/);
});

test('长枪不能穿墙、穿人或移动后隔格攻击，重盾只在据点减伤',()=>{
  const {b,a,d,tiles}=stage('pike','shield');
  d.x=4;
  assert.equal(attackError(b,a,d),null);
  a.moved=true; assert.ok(attackError(b,a,d));
  a.moved=false; tiles[4][3]='wall';assert.ok(attackError(b,a,d));
  tiles[4][3]='plain';b.units.push({...a,id:'friend',x:3});
  assert.ok(attackError(b,a,d));
  b.units[2].troops=0;assert.equal(attackError(b,a,d),null);
  assert.equal(branchMultiplier(b,a,d),1);
  for(const tile of ['gate','bridge','ford','city']){
    tiles[4][4]=tile;
    assert.equal(normalAttackDamage(b,a,d),attackDamage(b,a,d,.75));
  }
});

test('轻骑捕捉孤军，虎卫邻接减伤不重复，破阵针对城防',()=>{
  const {b,a,d,tiles}=stage('scout');
  assert.equal(branchMultiplier(b,a,d),1.1);
  b.units.push({...d,id:'g1',branch:'guard',x:4},{...d,id:'g2',branch:'guard',y:5});
  assert.equal(branchMultiplier(b,a,d),.85);
  b.units[2].status={stone:1};b.units[3].troops=0;
  assert.equal(branchMultiplier(b,a,d),1);
  a.branch='siege';a.armsType='极兵';
  assert.equal(branchMultiplier(b,a,d),1.05);
  tiles[4][3]='gate';assert.equal(branchMultiplier(b,a,d),1.3);
});

test('神射与连弩受距离制约，不与诸葛连弩重复扩距',()=>{
  const {b,a,d}=stage('marksman');
  d.x=5;
  assert.equal(attackError(b,a,d),null);
  a.equipmentNames=['诸葛连弩'];
  assert.equal(branchMultiplier(b,a,d),1.15);
  a.moved=true;
  assert.ok(attackError(b,a,d));
  a.branch='volley';d.x=4;
  assert.equal(attackError(b,a,d),null);
  assert.equal(branchMultiplier(b,a,d),1.2);
  assert.equal(strikePlan(b,a,d).secondary.length,0);
});

test('水军区分水面、渡口、桥面，锦帆与走舸移动相加',()=>{
  const {b,a,d,tiles}=stage('tower','marine');
  d.x=4;tiles[4][2]='ford';
  assert.equal(attackError(b,a,d),null);
  assert.equal(branchMultiplier(b,d,a),.85);
  a.moved=true;
  assert.ok(attackError(b,a,d));
  a.moved=false;tiles[4][2]='bridge';
  assert.ok(attackError(b,a,d));
  assert.equal(branchMultiplier(b,d,a),1.15);
  d.equipmentNames=['走舸'];tiles[4][4]='river';
  assert.equal(battleMovementBudget(b,d),movementBudget(d)+3);
  tiles[4][4]='bridge';assert.equal(battleMovementBudget(b,d),movementBudget(d));
});

test('玄兵元素伤害和军师减耗分离，雨天仍禁火',()=>{
  const {b,a,d}=stage('mystic');
  const ordinary={...a,branch:undefined};
  assert.equal(skillDamage(b,a,d,'fire'),Math.round(skillDamage(b,ordinary,d,'fire')*1.15));
  assert.equal(skillDamage(b,a,d,'arrows'),skillDamage(b,ordinary,d,'arrows'));
  b.weather='雨'; assert.equal(skillDamage(b,a,d,'fire'),0);
  a.branch='advisor';
  for(const id of ['bind','reinforce','seal','rumor','stone','reinforcements','ward']) {
    assert.equal(skillSuccessChance(a,d,id),1);
    assert.equal(tacticCost(a,BATTLE_SKILLS[id]),tacticCost(ordinary,BATTLE_SKILLS[id])-1);
  }
  assert.equal(tacticCost(a,BATTLE_SKILLS.fire),tacticCost(ordinary,BATTLE_SKILLS.fire));
  assert.equal(skillSuccessChance(a,d,'fire'),skillSuccessChance(ordinary,d,'fire'));
});

test('38 城各取一条进攻路线，十二分支在攻守首格均可行动，保留基础行军格',()=>{
  const cities=Object.keys(CITY_POSITIONS);
  assert.equal(cities.length,38);
  for(const [idx,city] of cities.entries()){
    const origin=cities.indexOf(EXPEDITION_NEIGHBORS[city][0]);
    assert.ok(origin>=0);
    const map=makeBattleMap(origin,idx);
    for(const pos of [map.attackerSpawns[0],map.defenderSpawns[0]]){
      for(const [branch,{army}] of Object.entries(branches)){
        const u={...pos,armsType:army,id:'a',troops:2000,side:'player',level:10,status:{}};
        const b={map,units:[u]};
        const keys=()=>reachableTiles(b,u).map(p=>p.x+','+p.y);
        const initial=keys();
        u.branch=branch;
        const next=new Set(keys());
        assert.ok(next.size && initial.every(p=>next.has(p)),city+' '+branch);
      }
    }
  }
});
