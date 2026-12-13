import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {commandOf,prepareOfficer,train,trainingBonus,masteryOf,politicsOf} from '../src/game/Cultivation.js';
import {officers} from '../src/game/OfficerDefinitions.js';
import {recommend,studyRoster,studyBatch,studyPreview,studyOfficer,studyRivals,studyLock,validateStudies,bulkEligible,missingStudies} from '../src/game/OfficerStudy.js';
import {branchMultiplier,normalAttackDamage,battleTroopCapacity} from '../src/game/BattleCore.js';
import {rankOfficerOrder} from '../src/game/OfficerRosterOrder.js';
import {promoteArmy} from '../src/game/ArmyBranches.js';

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
  const choose=changes=>studyOfficer(game,0,g.id,changes);
  const deploy=(person=g)=>game.battleUnits([person],'player',[{x:2,y:2}],'刘备')[0];
  return {game,city:cities[0],g,s,z,choose,deploy};
}

test('全部人物的立志和精修推荐确定，与装备和临时加成无关',()=>{
  const {game}=fixture();
  const covered=new Set();
  for(const name of Object.keys(officers)){
    const g=prepareOfficer({name,level:15,status:'active',owner:'刘备',troops:1500,equipment:[]});
    const initial=JSON.stringify(g);
    const recommended=recommend(g);
    const plan=studyPreview(game,g,recommended);
    assert.equal(plan.changes.length,2);
    assert.equal(plan.returned,0);
    assert.equal(JSON.stringify(g),initial);
    assert.deepEqual(recommend({...g,equipment:[{name:'青虹剑'}]}),recommended);
    covered.add(recommended.mastery);
    validateStudies(game.state,{...g,studies:plan.studies});
  }
  assert.equal(covered.size,5);
  const xun=prepareOfficer({name:'荀彧'});
  assert.equal(recommend(xun).mastery,'harvest');
  assert.equal(recommend({...xun,path:'strategy',trainedMonth:1}).mastery,'insight');
  assert.equal(recommend(prepareOfficer({name:'孙乾'})).mastery,'eloquence');
  assert.equal(recommend(prepareOfficer({name:'曹仁'})).mastery,'bastion');
});

test('等级、接令、异城、战斗和月末结算不能被手选绕开',()=>{
  const {game,g,choose}=fixture();
  g.level=4;
  assert.throws(()=>choose({foundation:'civil'}),/5 级/);
  g.level=5;
  assert.throws(()=>choose({foundation:'command',mastery:'drive'}),/15 级/);
  assert.equal(g.studies,undefined);
  assert.throws(()=>choose({foundation:'toString'}),/项目/);
  assert.throws(()=>studyOfficer(game,2,'曹操',{foundation:'command'}),/本城/);
  game.state.orders=[{personIds:[g.id],type:'battle'}];
  assert.throws(()=>choose({foundation:'civil'}),/接令/);
  game.state.orders=[];
  for(const field of ['pendingMonth','winner','battle','rivalBattle','succession']){
    game.state[field]={};
    assert.throws(()=>choose({foundation:'civil'}),/当前/);
    delete game.state[field];
  }
  choose({foundation:'command'});
  assert.ok(studyLock(game,g,'foundation'));
  assert.throws(()=>choose({foundation:'vanguard'}),/本月/);
  g.level=15;
  choose({mastery:'insight'});
  assert.equal(masteryOf(g),'insight');
  assert.throws(()=>choose({mastery:'insight'}),/新的/);
});

test('日常修习、立志、精修分别结算，换向退兵且不刷新任何资源',()=>{
  const {game,city,g,choose,deploy}=fixture();
  const max=game.maxTroops(g),base=commandOf(g),mp=deploy().maxMp;
  const state=JSON.stringify(game.state);
  const preview=studyPreview(game,g,{foundation:'command',mastery:'insight'});
  assert.equal(preview.after.带兵上限,max+36);
  assert.equal(preview.after.计谋点,mp+8);
  assert.equal(JSON.stringify(game.state),state);
  choose({foundation:'command',mastery:'insight'});
  assert.equal(deploy().mp,mp+8);
  train(game,0,g.id,'command');
  assert.equal(commandOf(g),base+11);
  assert.equal(game.maxTroops(g),max+132);
  g.troops=max+132;
  game.state.month++;
  assert.equal(studyPreview(game,g,{foundation:'strategy'}).returned,36);
  choose({foundation:'strategy',mastery:'harvest'});
  assert.equal(trainingBonus(g,'strategy'),3);
  assert.equal(city.troops,366);
  train(game,0,g.id,'vanguard');
  assert.equal(g.troops,max);
  assert.equal(city.troops,462);
  assert.equal(battleTroopCapacity(deploy()),max);
  assert.deepEqual([g.experience,g.stamina,g.loyalty,city.money,city.food],[36,85,86,2000,4000]);
  assert.equal(game.orders.length,0);
  assert.equal(game.promotionStats(g,16).intelligence,game.intelligence(g));
});

test('跨城补选只补空缺，重点、已接令、俘虏与未达等级者不入批量名单',()=>{
  const {game,g,s,z}=fixture();
  g.focus=true;
  s.level=5;
  z.level=4;
  game.state.orders.push({type:'search',personId:'周仓'});
  game.city(1).generals[1].status='captive';
  studyOfficer(game,1,'刘备',{foundation:'strategy'});
  const roster=studyRoster(game);
  assert.deepEqual(roster.map(row=>row.g.name),['赵云','刘备','孙乾','周仓']);
  const selected=roster.filter(bulkEligible).map(row=>row.token);
  assert.throws(()=>studyBatch(game,[...selected,roster[0].token]),/名册/);
  assert.equal(s.studies,undefined);
  studyBatch(game,selected);
  const ruler=game.city(1).generals[0];
  assert.equal(ruler.studies.foundation.id,'strategy');
  assert.equal(masteryOf(ruler),'insight');
  assert.deepEqual(Object.keys(s.studies),['foundation']);
  assert.equal(g.studies,undefined);
  assert.throws(()=>studyBatch(game,selected),/名册/);
  assert.equal(studyRoster(game).filter(bulkEligible).length,0);
});

test('过期、重复或中途转为重点的整批申请不做部分写入',()=>{
  const {game,g}=fixture();
  const selected=studyRoster(game).map(r=>r.token);
  assert.throws(()=>studyBatch(game,[...selected,selected[0]]),/名册/);
  g.focus=true;
  assert.throws(()=>studyBatch(game,selected),/名册/);
  g.focus=false;
  game.state.month++;
  assert.throws(()=>studyBatch(game,selected),/名册/);
  assert.ok(game.ownedCities().every(c=>c.generals.every(p=>!p.studies)));
});

test('兴业进入开发排序与实际开发，雄辩影响外交和招降',()=>{
  const {game,city,g,s,z,choose}=fixture();
  g.politics=79;s.politics=80;z.politics=50;
  assert.equal(rankOfficerOrder(game,{cityId:0,type:'farm'}).ranked[0].general,s);
  const gain=game.developmentGain(g,5);
  choose({mastery:'harvest'});
  assert.equal(politicsOf(g),79);
  assert.equal(game.developmentGain(g,5),Math.floor(gain*1.2));
  for(const type of ['farm','trade'])assert.equal(rankOfficerOrder(game,{cityId:0,type}).ranked[0].general,g);
  const captive={...z,status:'captive',owner:null,loyalty:80,intelligence:85,formerOwner:'曹操',character:1};
  city.generals.push(captive);
  const initial=[game.persuasion(g),game.diplomacyThreshold(g,captive,'canvass'),game.surrenderChance(g,captive)];
  game.state.month++;
  choose({mastery:'eloquence'});
  assert.equal(game.persuasion(g),initial[0]+8);
  assert.equal(game.diplomacyThreshold(g,captive,'canvass'),initial[1]+8);
  assert.equal(game.surrenderChance(g,captive),initial[2]+4);
  assert.equal(game.developmentGain(g,5),gain);
});

test('破锋与背水遵守距离和半兵阈值，预览直接反映叠加效果',()=>{
  const {game,g,s,choose,deploy}=fixture();
  choose({mastery:'drive'});
  studyOfficer(game,0,s.id,{mastery:'bastion'});
  const a=deploy(g),d={...deploy(s),x:3,id:'enemy-0',side:'enemy'};
  const b={units:[a,d],map:{tiles:Array.from({length:6},()=>Array(6).fill('plain'))}};
  game.state.battle=b;
  d.troops=Math.floor(battleTroopCapacity(d)/2)+1;
  assert.equal(branchMultiplier(b,a,d),1);
  a.moved=true;a.moveDistance=1;d.troops--;
  assert.equal(branchMultiplier(b,a,d),.82);
  a.moveDistance=2;
  assert.equal(branchMultiplier(b,a,d),1.12*.82);
  const p=game.battleStrikePreview(a,d);
  assert.equal(p.note,'破锋 · 背水');
  assert.equal(p.losses,normalAttackDamage(b,a,d));
});

test('诸侯按同一规则补选，侦察锁定实际统率和兵种，下一月不覆盖',()=>{
  const {game,g,city}=fixture();
  promoteArmy(game,0,g.id,'scout');
  studyRivals(game,city);
  assert.equal(g.studies,undefined);
  game.state.player='曹操';
  train(game,2,'郭嘉','civil');
  game.state.pendingMonth={};
  studyRivals(game,city);
  assert.deepEqual(missingStudies(g),[]);
  const info=game.recordCityIntel(city).defenders.find(p=>p.id===g.id);
  assert.equal(info.branch,'scout');
  assert.equal(game.maxTroops(info),game.maxTroops(g));
  assert.equal(game.force(info),game.force(g));
  const before=structuredClone(g.studies);
  game.state.month++;
  studyRivals(game,city);
  assert.deepEqual(g.studies,before);
});

test('损坏、篡改、未来月份与提前解锁的修习记录不能入档',()=>{
  const {game,g,choose}=fixture();
  choose({foundation:'command',mastery:'bastion'});
  validateStudies(game.state,g);
  for(const bad of [{level:14},{path:'unknown'},{mastery:'drive'},{studies:null},{studies:[]},{studies:{}},
    {studies:{mastery:{id:'missing',month:1}}},{studies:{foundation:{id:'envoy',month:59999}}},
    {studies:{cheat:{id:'drive',month:1}}}])assert.throws(()=>validateStudies(game.state,{...g,...bad}),/损坏/);
});
