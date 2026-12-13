import {test} from 'node:test';
import assert from 'node:assert/strict';
import {officers} from '../src/game/OfficerDefinitions.js';
import {prepareOfficer,train} from '../src/game/Cultivation.js';
import {GameModel} from '../src/game/GameModel.js';
import {reinforce,reinforcementPlan} from '../src/game/Reinforcement.js';
import {battleTroopCapacity} from '../src/game/BattleCore.js';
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

test('2.0 · 339 人有五维与品质，普通属性在有效范围',()=>{
  assert.equal(Object.keys(officers).length,339);
  for(const [name,[tier,...stats]] of Object.entries(officers)){
    assert.ok(tier>=0 && tier<=4);
    assert.equal(stats.length,5);
    assert.ok(stats.every(v=>Number.isInteger(v)&& v>0 && v<=(['郭大侠','Bobby哥'].includes(name)?150:100)),name);
  }
});
test('2.0 · 修习每月一次，统军切换时超额归库，城战一致',()=>{
  const {game,city,generals:[g]}=fixture();
  train(game,0,g.id,'command');
  assert.equal(game.maxTroops(g),1762);
  assert.throws(()=>train(game,0,g.id,'civil'));
  const [unit]=game.battleUnits([g],'player',[{x:0,y:0}],'刘备');
  assert.equal(battleTroopCapacity(unit),1762);
  g.troops=1762;
  game.state.month++;
  train(game,0,g.id,'envoy');
  assert.equal(g.troops,1738);
  assert.equal(city.troops,325);
});
test('2.0 · 重点三人，主力模式避开出征者且不挪兵',()=>{
  const {game,city,generals:gs}=fixture();
  for (const id of ['1','2','3']) train(game,0,id,'focus');
  assert.throws(()=>train(game,0,'4','focus'));
  game.state.orders.push({type:'battle',personIds:['3'],resolved:false});
  city.replenish='focus';
  const plan=reinforcementPlan(game,city);
  assert.ok(plan[0].person.focus);
  assert.equal(city.troops,301);
  assert.equal(reinforce(game,city),301);
  assert.equal(gs[3].troops,100);
  assert.equal(reinforce(game,city),0);
  assert.ok(gs.every(p=>p.troops>=100));
});
test('2.0 · 均衡补员取整守恒且不超编',()=>{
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
