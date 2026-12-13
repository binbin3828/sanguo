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

test('战斗升至五级立即应用修习加成，预览不会提前升级',()=>{
  const {game,generals}=fixture();
  const g=Object.assign(generals[0],{level:4,experience:99,path:'command'});
  const unit={personId:g.id,side:'player',level:4,leadership:g.leadership+2};
  game.state.battle={mode:'attack',fromId:0,log:[]};
  const preview=game.promotionStats(g,5);
  assert.equal(g.level,4);
  game.battleExperience(unit,2);
  assert.equal(unit.level,5);
  assert.equal(unit.leadership,g.leadership+4);
  assert.equal(unit.leadership,preview.leadership);
});
