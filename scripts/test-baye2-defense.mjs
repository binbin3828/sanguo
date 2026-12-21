import {executeAutoOrder,settleIdleOrders} from '../src/game/BattleSimulation.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameModel,battleFoodConsumption} from '../src/game/GameModel.js';
import {distance,skillError,reachableTiles,makeBattleMap} from '../src/game/BattleCore.js';
import {attackScore,bestSkill} from '../src/game/BattleActionScores.js';
import {planAutoBattleAction} from '../src/game/AutoBattle.js';
import {defenseLine} from '../src/game/DefenseLine.js';

function siege(mode='defend'){
  const side=mode==='defend'?'player':'enemy';
  const other=side==='player'?'enemy':'player';
  const troop=(team,i,x,y)=>({side:team,id:team+'-'+i,name:'将'+i,personId:team+i,level:1,armsType:'步兵',
    intelligence:60,leadership:75,force:85,mp:0,maxMp:50,x,y,status:{},troops:1400,initialTroops:1400});
  const tiles=Array.from({length:11},()=>Array(23).fill('plain'));
  tiles[5][4]='city';
  const guard=troop(side,0,4,5), wing=troop(side,1,5,5), leader=troop(other,0,20,5);
  const map={tiles,objective:{x:4,y:5},width:23,height:11};
  const battle={map,mode,cityDefense:true,rangeRule:'balance16',turn:1,turnLimit:30,weather:'晴',rngState:992,
    supplies:{player:1350,enemy:1350},units:[guard,wing,leader],tactic:'steady'};
  return {guard,wing,leader,battle};
}

test('迎敌前守军保持阵形，推演不修改盘面或随机序列',()=>{
  const {battle}=siege();
  const before=structuredClone(battle);
  assert.equal(planAutoBattleAction(battle).type,'wait');
  assert.deepEqual(battle,before);
  battle.cityDefense=false;
  assert.equal(planAutoBattleAction(battle).type,'move');
});

test('短粮时派偏师出击，粮食足以坚守到限期则不冒进，不窥探敌粮',()=>{
  const {battle,wing}=siege();
  const need=battleFoodConsumption(2800);
  battle.supplies.player=need*4;
  assert.equal(defenseLine(battle,'player').urgent,true);
  const plan=planAutoBattleAction(battle);
  assert.equal(plan.unitId,wing.id);
  assert.equal(plan.type,'move');
  battle.supplies.enemy=1;
  assert.deepEqual(planAutoBattleAction(battle),plan);
  battle.turn=27;
  assert.equal(planAutoBattleAction(battle).type,'wait');
});

test('核心空出时就近回防，不越墙，也不让被缚者移动',()=>{
  const {battle,guard,wing}=siege();
  guard.troops=0;
  const action=planAutoBattleAction(battle);
  assert.equal(action.unitId,wing.id);
  assert.equal(distance(action,battle.map.objective),0);
  assert.ok(reachableTiles(battle,wing).some(m=>distance(action,m)===0));
  wing.status.bind=1;
  assert.equal(planAutoBattleAction(battle).type,'wait');
  wing.status={};
  wing.x=6;
  for(const row of battle.map.tiles)row[5]='wall';
  assert.equal(planAutoBattleAction(battle).type,'wait');
});

test('守势、稳进、强袭分别限制迎战纵深，远距离敌军不诱走主守将',()=>{
  const {battle,wing,guard,leader}=siege();
  leader.x=9;
  wing.armsType='骑兵';
  for(const [tactic,radius] of [['guard',1],['steady',2],['charge',5]]){
    battle.tactic=tactic;
    assert.equal(defenseLine(battle,'player').radius,radius);
    const plan=planAutoBattleAction(battle);
    if(plan.type==='move'){
      assert.notEqual(plan.unitId,guard.id);
      assert.ok(distance(plan,battle.map.objective)<=radius);
    }
  }
});

test('核心上的赵云仍可手动七进七出，自动守城不会让他穿阵离开',()=>{
  const {battle,guard,wing,leader}=siege();
  wing.x=3;
  leader.x=5;
  Object.assign(guard,{name:'赵云',level:12,resolve:100});
  assert.equal(skillError(battle,guard,'dragonPass',leader),null);
  assert.notEqual(bestSkill(battle,guard,{autoBattle:true})?.skillId,'dragonPass');
  guard.y=4;
  leader.y=4;
  assert.equal(bestSkill(battle,guard,{autoBattle:true}).skillId,'dragonPass');
});

test('有机会击退来犯主将时优先收尾，合围还有一位主将时不误判',()=>{
  const {battle,guard,leader}=siege('attack');
  leader.x=3;
  leader.troops=10;
  const other={...leader,id:'player-10',x:4,y:4,troops:1400};
  battle.units.push(other);
  assert.ok(attackScore(battle,guard,leader)>4000);
  battle.attackCommanderIds=['player-0','player-10'];
  assert.ok(attackScore(battle,guard,leader)<4000);
  other.troops=0;
  assert.ok(attackScore(battle,guard,leader)>4000);
});

test('电脑守军也围绕核心待敌，守将退场后能补位',()=>{
  const {battle,guard,wing,leader}=siege('attack');
  const g=Object.create(GameModel.prototype);
  g.moveEnemy(battle,wing,[leader]);
  assert.equal(wing.x,5);
  guard.troops=0;
  g.moveEnemy(battle,wing,[leader]);
  assert.equal(distance(wing,battle.map.objective),0);
});

test('38 座城的第一位守将均布置在核心上',()=>{
  for(let id=0;id<38;id++){
    const map=makeBattleMap((id+1)%38,id);
    assert.equal(distance(map.defenderSpawns[0],map.objective),0,map.name);
  }
});

test('守军连续待机与逐将执行完全一致，不提前进入敌方回合，时间片到期可接管',()=>{
  const game=()=>Object.assign(Object.create(GameModel.prototype),{state:{battle:siege().battle}});
  const a=game(), b=game(), c=game();
  for(let i=0;i<2;i++)executeAutoOrder(a,planAutoBattleAction(a.battle));
  const last=settleIdleOrders(b,planAutoBattleAction(b.battle),()=>0);
  assert.equal(last,'player-1');
  assert.deepEqual(a.battle,b.battle);
  let n=0;
  settleIdleOrders(c,planAutoBattleAction(c.battle),()=>n+=7);
  assert.equal(c.battle.units[0].acted,true);
  assert.ok(!c.battle.units[1].acted);
  assert.equal(c.battle.turn,1);
});

test('守军待机合并遇到下一名武将可以攻击时停止',()=>{
  const g=Object.assign(Object.create(GameModel.prototype),{state:{battle:siege().battle}});
  const [guard,wing,enemy]=g.battle.units;
  guard.moved=true;
  enemy.x=6;
  settleIdleOrders(g,{type:'wait',unitId:guard.id},()=>0);
  assert.ok(!wing.acted);
  assert.equal(planAutoBattleAction(g.battle).type,'attack');
});

test('守城战歼灭来犯部队，胜利理由准确指向敌军',()=>{
  const {battle,leader}=siege();
  leader.troops=0;
  const game=Object.assign(Object.create(GameModel.prototype),{state:{battle}});
  game.finishBattle=(winner,reason)=>[winner,reason];
  assert.deepEqual(game.finishBattleIfNeeded(),['player','敌军全军失能']);
});

test('电脑与托管不会用火攻击醒石化中的敌将，能击溃时仍然收尾',()=>{
  for(const mode of ['attack','defend']){
    const {battle,guard,leader}=siege(mode);
    const choose=()=>bestSkill(battle,guard,{autoBattle:guard.side==='player'});
    Object.assign(guard,{specialty:'火攻',mp:15});
    Object.assign(leader,{x:7,status:{stone:1}});
    const before=structuredClone(battle);
    assert.equal(skillError(battle,guard,'fire',leader),null);
    assert.equal(choose(),null);
    assert.deepEqual(battle,before);
    leader.troops=30;
    assert.equal(choose()?.skillId,'fire');
    leader.troops=1400;
    leader.status={dread:1};
    assert.equal(choose()?.skillId,'fire','普通敌对计谋保留震慑');
  }
});

test('小队不因编制未满而频繁消耗援兵，重伤和满兵受控仍可施救',()=>{
  for(const mode of ['attack','defend']){
    const {battle,guard,wing}=siege(mode);
    Object.assign(guard,{specialty:'援兵',mp:18});
    Object.assign(wing,{initialTroops:500,troops:450});
    const choose=()=>bestSkill(battle,guard,{autoBattle:guard.side==='player'});
    assert.equal(skillError(battle,guard,'reinforce',wing),null);
    assert.equal(choose(),null);
    wing.troops=130;
    assert.equal(choose()?.targetId,wing.id);
    wing.troops=500;
    wing.status={confusion:1};
    assert.equal(choose()?.targetId,wing.id);
    wing.status={};
    assert.equal(choose(),null);
  }
});

test('攻城后排连续待机逐将回点，只合并同一阶段，计谋点、日志和下一道命令不变',()=>{
  const {battle,leader}=siege('attack');
  const ally={...leader,id:'player-1',personId:'player1',x:21,name:'后军',mp:49};
  battle.buildRules=1;
  battle.map.scene='city-front-v1';
  leader.status={bind:1};
  ally.status={bind:1};
  battle.units.push(ally);
  const game=()=>Object.assign(Object.create(GameModel.prototype),{state:{battle:structuredClone(battle)}});
  const direct=game(),batched=game();
  const first=planAutoBattleAction(battle);
  assert.equal(first.type,'wait');
  for(let i=0;i<2;i++)executeAutoOrder(direct,planAutoBattleAction(direct.battle));
  const last=settleIdleOrders(batched,first,()=>0);
  assert.equal(last,leader.id);
  assert.equal(batched.battle.units.at(-1).mp,50);
  assert.equal(batched.battle.turn,1);
  assert.deepEqual(batched.battle,direct.battle);
  assert.equal(planAutoBattleAction(batched.battle),null);
});
