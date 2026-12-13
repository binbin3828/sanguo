import {test} from 'node:test';
import assert from 'node:assert/strict';
import {admitWounded,recoverTroops,recoverySummary,validateRecovery} from '../src/game/Recovery.js';
import {newStreams,draw,restoreStreams} from '../src/game/CampaignRandom.js';
import {GameModel} from '../src/game/GameModel.js';
import {battleTroopCapacity,skillError} from '../src/game/BattleCore.js';
import {bestSkill} from '../src/game/BattleActionScores.js';

test('零种子有效，战斗和战略随机进度独立，恢复不改变下一抽',()=>{
  const a=newStreams(0),b=newStreams(0);
  draw(a,'war');
  assert.equal(draw(a,'world'),draw(b,'world'));
  const state={ruleset:'baye2',random:structuredClone(a)};
  restoreStreams(state);
  assert.equal(draw(a,'war'),draw(state.random,'war'));
  assert.equal(draw(a,'world'),draw(state.random,'world'));
  assert.throws(()=>restoreStreams({ruleset:'baye2',random:{...b,war:-1}}));
  const alpha={ruleset:'baye2',chronicle:{id:'alpha'}},clone=structuredClone(alpha);
  restoreStreams(alpha);restoreStreams(clone);
  assert.deepEqual(alpha.random,clone.random);
});

function setup(loss=8000){
 const general={owner:'刘备',cityId:9,status:'active'};
 const city={owner:general.owner,id:9,generals:[general],troops:500};
 const game={state:{year:208,month:12},city:id=>id===9?city:null};
 const armies={player:[{unit:{initialTroops:9000,troops:9000-loss},general}],enemy:[]};
 return {general,city,game,armies};
}

test('胜方损失八千，三千二伤兵跨年归队，本月不提前领，重复结算不多发',()=>{
 const {game,city,armies}=setup();
 assert.deepEqual(admitWounded(game,armies,'player',false),[{cityId:9,count:3200,duration:2}]);
 assert.deepEqual(recoverySummary(city,game.state),{total:3200,due:0});
 assert.equal(recoverTroops(city,game.state),0);
 const saved=structuredClone(city);
 for (const month of [1,2]){
   const state={year:209,month};
   validateRecovery(saved,state);
   assert.equal(recoverTroops(saved,state),1600);
   assert.equal(recoverTroops(saved,state),0);
 }
 assert.equal(saved.troops,3700);assert.equal(saved.recovery,undefined);
});

test('主动撤退三成，战败一成半，按收治城合并且余数最后月结清',()=>{
 for (const [withdraw,expected] of [[true,[16,17]], [false,[5,5,6]]]){
   const {game,city,armies}=setup(55);
   armies.player.push({unit:{initialTroops:60,troops:5},general:{...armies.player[0].general}});
   city.generals.push(armies.player[1].general);
   admitWounded(game,armies,'enemy',withdraw);
   assert.deepEqual(Object.values(city.recovery),expected);
 }
});
test('俘虏、阵亡、无安全归城者不产生后备，损坏批次拒绝导入',()=>{
 for(const patch of [{status:'captive'},{status:'dead'},{owner:'孙权'},{cityId:99}]){
   const {game,city,general,armies}=setup();
   Object.assign(general,patch);
   assert.deepEqual(admitWounded(game,armies,'enemy',true),[]);
   assert.equal(city.recovery,undefined);
   city.recovery={[208*12+12]:-5};
   assert.throws(()=>validateRecovery(city,game.state));
 }
});
test('战地救治只补本场战损，兵力低于上限但未受伤时托管不空放',()=>{
 const game=Object.create(GameModel.prototype);
 const healer={id:'player-0',side:'player',name:'华佗',armsType:'玄兵',level:12,
   leadership:60,intelligence:99,initialTroops:100,troops:100,mp:0,resolve:100,status:{},x:1,y:1};
 const opponent={...healer,id:'enemy-0',side:'enemy',name:'徐晃',x:2};
 const battle={turn:1,units:[healer,opponent],map:{width:3,height:3,tiles:Array.from({length:3},()=>Array(3).fill('plain'))},mode:'attack'};
 game.state={cities:[],battle};
 assert.ok(battleTroopCapacity(healer)>100);
 assert.match(skillError(battle,healer,'springCure',healer),/无需救治/);
 assert.equal(bestSkill(battle,healer,{autoBattle:true}),null);
 healer.troops=30;
 assert.equal(game.battleStrikePreview(healer,healer,'springCure').healing,70);
 game.battleSkill(healer.id,'springCure',healer.id);
 assert.equal(healer.troops,100);
});

test('粮账跨年逐月计算，耗尽也须补粮，计入归队当月之后的新增粮耗',()=>{
  const game=Object.create(GameModel.prototype);
  game.state={year:208,month:12};
  game.totalTroops=c=>c.troops;
  const city={owner:'刘备',food:50,troops:1000,farming:400};
  assert.deepEqual(game.foodOutlook(city),{minimum:0,harvestMonth:6,safeMonths:4,firstShortage:5,needed:1});
  city.recovery={[208*12+12]:200};
  assert.equal(game.foodOutlook(city).needed,9);
  assert.equal(game.foodOutlook(city,59).safeMonths,12);
  assert.equal(city.food,50);
});

test('夏秋入库先于当月粮耗，库存达限不收，预览不重复扣除远征粮',()=>{
  const game=Object.create(GameModel.prototype);
  game.state={year:208,month:9,orders:[{type:'battle',food:50}]};
  game.totalTroops=c=>c.troops;
  const city={owner:'刘备',food:0,troops:1000,farming:400};
  assert.equal(game.foodOutlook(city).minimum,90);
  assert.equal(game.foodOutlook(city,30000).minimum,29990);
  city.farming=40;
  assert.equal(game.foodOutlook(city).needed,1);
});
