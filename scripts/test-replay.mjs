import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignSummary,saveCampaignSummary,campaignArchive} from '../src/game/CampaignChronicle.js';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {expandedCatalog,chapters,defaultRules,chapterTick,closeWinter,campaignPriority,battleDeath,scenarioNames,activeCampaign} from '../src/game/ScenarioExpansion.js';
import {extraCast} from '../src/game/ScenarioPeople.js';
import {generalCombatScore} from '../src/game/OfficerRosterOrder.js';
import {traitsFor} from '../src/game/OfficerTraits.js';
import {rulerStyle} from '../src/game/RivalStrategy.js';
import {createBattleRun} from '../src/game/BattleSimulation.js';
import {leaveService} from '../src/game/OfficerCareer.js';
import {validateLedger} from '../src/game/TreasureLedger.js';
import {collectGallery,openingCities} from '../src/jade/replay.js';
import {portraitStyle,setCreatedPortraits} from '../src/jade/art.js';
import {parseImport,writeSlot,readSlot,exportSlot} from '../src/game/SaveStore.js';

const files=new Map();
globalThis.localStorage={getItem:k=>files.get(k)??null,setItem:(k,v)=>files.set(k,v)};
const base=await realCatalog(),before=JSON.stringify(base),catalog=expandedCatalog(base);
const start=(id,ruler=catalog.scenarios[id].rulers[0],settings,seed=5901)=>new GameModel(catalog,id,ruler,seed,'standard',settings);
const roundTrip=g=>{
  writeSlot(1,g.state);
  const backup=exportSlot(1);
  const game=GameModel.restore(parseImport(backup).state,catalog);
  assert.deepEqual(game.state,GameModel.restore(readSlot(1).state,catalog).state);
  return game;
};
const current=g=>g.cities.flatMap(c=>c.generals);
const person=(g,name)=>current(g).find(p=>p.name===name);
const city=(g,name)=>g.cities.find(c=>c.name===name);
const custom={king:{name:'苏澈',build:'sage',arms:'弓兵'},vassal:{name:'苏平',build:'rider',arms:'骑兵'}};

test('开局所选城与主公一致，城池顺序、剧本数据和随机流不变',()=>{
  const original=JSON.stringify(catalog.scenarios);
  for(const scenario of catalog.scenarios)for(const ruler of scenario.rulers){
    const g=start(scenario.id,ruler);
    const rng=structuredClone(g.state.random);
    const cities=openingCities(scenario,ruler);
    const home=openingCities(g.state,g.player)[0];
    assert.ok(g.generals(home.id).some(p=>p.name===ruler));
    assert.equal(cities[0].id,home.id);
    assert.deepEqual(cities.slice(1).map(c=>c.id),g.ownedCities().filter(c=>c.id!==home.id).map(c=>c.id));
    assert.deepEqual(g.state.random,rng);
  }
  const g=start(6,'曹操',{...custom,shufflePeople:true,shuffleItems:true});
  assert.equal(g.player,custom.king.name);
  assert.equal(openingCities(g.state,g.player)[0].name,'许昌');
  assert.equal(JSON.stringify(catalog.scenarios),original);
});

test('手动存档与导出只携带己方定位，兼容旧档、失守城和零号城',()=>{
  const game=start(3,'曹丕');
  const next=game.ownedCities()[1];
  writeSlot(1,game.state);
  const original=readSlot(1);
  assert.equal(original.resumeCityId,undefined);
  writeSlot(1,game.state,{resumeCityId:next.id});
  const saved=exportSlot(1);
  const imported=parseImport(saved);
  assert.equal(imported.resumeCityId,next.id);
  assert.deepEqual(imported.state,original.state);
  for(const invalid of [null,-1,38,'2',{},game.cities.find(c=>c.owner!==game.player).id]){
    const edited={...JSON.parse(saved),resumeCityId:invalid};
    assert.equal(parseImport(JSON.stringify(edited)).resumeCityId,undefined);
  }
  const zero=catalog.scenarios.find(s=>s.cities.some(c=>c.id===0 && c.owner));
  const owner=zero.cities.find(c=>c.id===0).owner;
  writeSlot(1,start(zero.id,owner).state,{resumeCityId:0});
  assert.equal(readSlot(1).resumeCityId,0);
});

test('九卷 · 两名彩蛋武将同级裸装综合分并列最高，武力与智力各有第一',()=>{
  for(const s of catalog.scenarios){
    const game=start(s.id);
    const all=current(game).concat(game.state.arrivals.map(a=>a.general));
    const b=all.find(g=>g.name==='Bobby哥'),q=all.find(g=>g.name==='郭大侠');
    const score=g=>generalCombatScore(game,{...g,equipment:[],level:5});
    assert.deepEqual([b.armsType,b.level,b.path,q.armsType,q.level,q.path],['极兵',5,'vanguard','玄兵',5,'strategy']);
    assert.equal(score(b),score(q));
    for(const g of all){
      if(g!==b)assert.ok(g.force<b.force,g.name);
      if(g!==q)assert.ok(g.intelligence<q.intelligence,g.name);
      if(g!==b&&g!==q)assert.ok(score(g)<score(b),g.name);
    }
  }
});

test('九卷 · 旧四卷不变，五个新剧本每一位君主均可独立开局和导出',()=>{
  assert.equal(JSON.stringify(base),before);
  assert.equal(catalog.scenarios.length,scenarioNames.length);
  assert.deepEqual(catalog.scenarios.slice(0,4),base.scenarios);
  for(const s of catalog.scenarios.slice(4)){
    const all=s.cities.flatMap(c=>c.generals).concat(s.arrivals.map(a=>a.general));
    for(const key of ['id','name'])assert.equal(new Set(all.map(p=>p[key])).size,all.length);
    assert.ok(s.arrivals.every(a=>a.year>s.year));
    for(const c of s.cities){
      assert.ok(c.generals.every(p=>p.cityId===c.id&&(!p.owner||p.owner===c.owner)),c.name);
      if(c.owner)assert.ok(c.generals.some(p=>p.owner===c.owner),c.name);
    }
    for(const ruler of s.rulers){
      const g=start(s.id,ruler);
      assert.equal(person(g,ruler).owner,ruler);
      assert.equal(g.state.scenarioStartYear,s.year);
      validateLedger(g.state);
      writeSlot(1,g.state);
      assert.equal(parseImport(exportSlot(1)).state.player,ruler);
    }
  }
  assert.equal(JSON.stringify(base),before);
});
test('群英 · 353 名将按姓名去重，零号种子可复现，换种子重分十二势力',()=>{
  const all=seed=>expandedCatalog(base,seed).scenarios[4],a=all(0),b=all(42);
  assert.deepEqual(all(0),a);
  assert.notDeepEqual(a.rulers,b.rulers);
  assert.equal(a.rulers.length,12);
  const cast=a.cities.flatMap(c=>c.generals.map(p=>p.name));
  assert.equal(cast.length,353);
  for(const name of Object.keys(extraCast)){
    assert.ok(cast.includes(name));
    const traits=traitsFor({name});assert.ok(traits.length&&traits.every(t=>t?.id));
  }
  for(const name of chapters[4].founders.split(' '))assert.notEqual(rulerStyle(name).name,rulerStyle('后继君主').name,name);
  for(const s of base.scenarios)for(const p of s.cities.flatMap(c=>c.generals).concat(s.arrivals.map(a=>a.general)))assert.ok(cast.includes(p.name));
  const data=expandedCatalog(base,0);
  const g=new GameModel(data,4,a.rulers[0],0,'standard',{shuffleItems:true,lifetime:true});
  assert.equal(g.state.replay.lifetime,false);
  assert.deepEqual(roundTrip(g).openingCities,g.openingCities);
});
test('九卷 · 自建、重排与单城可叠加，实物守恒，开局调整不消费战局随机流',()=>{
  for(const s of catalog.scenarios){
    const normal=start(s.id),opts={...custom,single:true,shufflePeople:true,shuffleItems:true,years:10,casualty:'fierce'};
    const g=start(s.id,normal.player,opts),replay=roundTrip(g);
    assert.equal(g.ownedCities().length,1);
    assert.equal(g.player,'苏澈');
    assert.equal(person(g,normal.player).owner,'苏澈');
    assert.equal(person(g,'苏平').armsType,'骑兵');
    assert.deepEqual(g.state.random,normal.state.random);
    assert.deepEqual(replay.openingCities,g.openingCities);
    assert.deepEqual(g.state.treasureIndex.slice().sort(),normal.state.treasureIndex.slice().sort());
    assert.deepEqual(replay.state.replay,g.state.replay);
    assert.deepEqual(replay.state.cities,g.state.cities);
  }
});
test('自建与规则存档 · 拒绝重名、注入、非法模板、过期年份与伪造身份',()=>{
  for(const name of ['刘备','张角','空城','南方小鬼','甲','<b>','四字以上长名','苏平'])
    assert.throws(()=>start(5,'张角',{...custom,king:{...custom.king,name}}),/自建/);
  const s=start(5,'张角',custom).state;
  for(const change of [s=>s.replay.king.build='invalid',s=>s.replay.years=1,s=>s.replay.scenario=0,s=>s.replay.casualty=true,
    s=>s.replay.seed=-1,s=>s.replay.origin='刘表',s=>s.replay.timedOut=true,s=>s.replay.king.name='苏万',s=>delete s.replay]){
    const copy=structuredClone(s);
    change(copy);
    assert.throws(()=>GameModel.restore(copy,catalog));
    assert.throws(()=>parseImport(JSON.stringify({format:'sanguo-baye2-save',formatVersion:2,state:copy,savedAt:1})));
  }
  assert.equal(start(0).state.replay,undefined);
  assert.equal(defaultRules().lifetime,false);
});
test('黄巾 · 三兄弟各镇一坛，季度招募同时适用于 AI，失坛或逾期立即失效',()=>{
  const g=start(5,'何进'),s=g.state;
  for(const [name,seat] of [['张角','邺'],['张宝','许昌'],['张梁','宛城']])assert.equal(person(g,name).cityId,city(g,seat).id);
  const home=city(g,'邺'),begin=home.troops;
  assert.ok(campaignPriority(s,home)>0);
  assert.equal(rulerStyle('张角').name,'三坛聚众');
  chapterTick(g,[]);assert.equal(home.troops,begin);
  s.month=3;chapterTick(g,[]);assert.equal(home.troops,begin+150);
  city(g,'许昌').owner='何进';city(g,'宛城').owner='何进';
  chapterTick(g,[]);assert.equal(home.troops,begin+150);
  s.year=186;assert.equal(activeCampaign(s),null);assert.equal(campaignPriority(s,home),0);
});
test('官渡与汉中 · 粮站随实际占有结算，山道须连通汉中方生效',()=>{
  const a=start(6),b=start(7);
  a.state.month=b.state.month=6;
  const depot=city(a,'濮阳'),base=depot.food;
  chapterTick(a,[]);assert.equal(depot.food,base+120);
  const shu=city(b,'梓潼'),middle=city(b,'汉中'),startFood=shu.food;
  chapterTick(b,[]);assert.equal(shu.food,startFood);
  middle.owner=shu.owner;
  chapterTick(b,[]);assert.equal(shu.food,startFood+160);
});
test('汉中遗志 · 234 年十二月先传兵法，史寿独立结算，兵与宝物归库',()=>{
  const g=start(8,'刘禅',{lifetime:true});
  g.state.month=12;
  const pupil=person(g,'姜维'),mentor=person(g,'诸葛亮'),prior=pupil.level,home=g.city(mentor.cityId),events=[];
  chapterTick(g,events);
  const available=home.troops+mentor.troops;
  closeWinter(g,events,leaveService);
  assert.ok(events.some(e=>e.text.includes('兵法')));
  assert.equal(person(g,'诸葛亮'),undefined);
  assert.equal(pupil.level,prior+2);
  assert.ok(home.troops>=available);
  validateLedger(g.state);
  const other=start(8);
  other.state.month=12;closeWinter(other,[],leaveService);
  assert.ok(person(other,'诸葛亮'));
});
test('史寿继承 · 病逝后的拥立可存取，其他势力独立选主；阵亡三档互不影响',()=>{
  const g=start(5,'张角',{lifetime:true,casualty:'safe'});
  g.state.month=12;g.runAI=()=>{};
  g.endMonth();
  assert.equal(g.state.succession,'张角');
  const loaded=roundTrip(g);
  const heir=loaded.successionCandidates()[0];
  loaded.chooseSuccessor(heir.id);
  assert.equal(loaded.player,heir.name);
  assert.equal(roundTrip(loaded).player,heir.name);
  const ai=start(5,'何进',{lifetime:true});ai.state.month=12;ai.runAI=()=>{};ai.endMonth();
  assert.ok(!ai.cities.some(c=>c.owner==='张角'));
  assert.equal(ai.state.succession,undefined);
  for(const [mode,expected] of [['safe',[false,false]],['normal',[true,false]],['fierce',[true,true]]]){
    const s={replay:{casualty:mode}};
    assert.deepEqual([battleDeath(s,true,0),battleDeath(s,false,99)],expected);
  }
});
test('限年统一 · 计至最后一个十二月，完成统一优先，超期结局读档保持原因',()=>{
  const g=start(6,'曹操',{years:5});g.state.year=204;g.state.month=12;g.runAI=()=>{};
  g.checkWinner();assert.equal(g.state.winner,null);
  g.endMonth();
  assert.equal(g.state.winner,'defeat');assert.equal(roundTrip(g).state.replay.timedOut,true);
  const win=start(6,'曹操',{years:5});
  win.state.year=205;for(const c of win.cities)c.owner=win.player;
  win.checkWinner();assert.equal(win.state.winner,'victory');
  const summary=campaignSummary(win.state,catalog.scenarios[6]);
  saveCampaignSummary(summary);
  assert.equal(campaignArchive().find(r=>r.id===summary.id).challenge.years,5);
});
test('五个新剧本 · 战中读档逐步复演到结算，自建与新增武将均可参战',()=>{
  for(const s of catalog.scenarios.slice(4)){
    const g=start(s.id,s.rulers[0],s.id===5?custom:undefined);
    const source=g.ownedCities().find(c=>g.adjacent(c).some(n=>n.owner&&n.owner!==c.owner));
    const target=g.adjacent(source).find(c=>c.owner&&c.owner!==source.owner);
    const party=g.battleDefenders(source).sort((a,b)=>Number(b.id.startsWith('created'))-Number(a.id.startsWith('created'))).slice(0,5);
    g.openAttackBattle(source,target,party,900,0);
    const run=createBattleRun(g);run.step();run.step();
    assert.ok(g.battle);
    const loaded=roundTrip(g),resumed=createBattleRun(loaded,run.selectedId);
    while(!run.finished)assert.deepEqual(resumed.step(),run.step());
    assert.ok(resumed.finished);
    assert.deepEqual(loaded.state.lastBattleReport,g.state.lastBattleReport);
    assert.deepEqual(loaded.state.random,g.state.random);
    assert.ok(roundTrip(loaded).state.lastBattleReport);
  }
});
test('跨局图鉴 · 仅收录曾效力和实获物品，不计演练，头像格位互不重复',()=>{
  files.clear();
  const first=start(5,'张角'),second=start(7,'刘备');
  first.state.practice=true;collectGallery(first.state);assert.equal(files.size,0);
  delete first.state.practice;collectGallery(first.state);collectGallery(second.state);
  const data=JSON.parse(files.get('sanguo-baye2-gallery-v1'));
  assert.ok(data.people.includes('张角')&&data.people.includes('刘备'));
  assert.ok(!data.people.includes('何进'));
  assert.deepEqual(data.items,[...new Set([...first.state.chronicle.acquired,...second.state.chronicle.acquired])]);
  setCreatedPortraits(custom);
  const cells=[...Object.keys(extraCast),'苏澈','苏平'].map(portraitStyle);
  assert.ok(cells.every(c=>c.includes('replay-59.webp')));assert.equal(new Set(cells).size,16);
  setCreatedPortraits(null);assert.equal(portraitStyle('苏澈'),'');
});
