import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameModel } from '../src/game/GameModel.js';
import { careerFor, creditCast, creditImpact, careerEvent, merit } from '../src/game/OfficerCareer.js';
import { campaignArchive, campaignSummary, saveCampaignSummary, recordCampaignBattle, recordCampaignHoldings } from '../src/game/CampaignChronicle.js';
import { CITY_POSITIONS } from '../src/game/MapData.js';

const player = '刘备';
const enemy = '曹操';
const cityId = name => Object.keys(CITY_POSITIONS).indexOf(name);
const general = (name, owner, city, extra = {}) => ({ id: name, name, cityId: cityId(city), owner,
  status: owner ? 'active' : 'free', force: 80, intelligence: 95, level: 1, stamina: 100, loyalty: 80,
  armsType: '步兵', equipment: [], ...extra });

function campaign() {
  const city = (name, owner, generals, items = []) => ({ id: cityId(name), name, owner, generals, items,
    troops: 200, money: 200, food: 1000, population: 2000, loyalty: 80, farming: 500, commerce: 200 });
  const item = (name, found = false) => ({ id: name, name, found });
  const scenario = { year: 208, rulers: [player, enemy], arrivals: [
    { year: 225, cityId: cityId('宛城'), general: general('诸葛瞻', null, '宛城') }
  ], cities: [
    city('宛城', player, [general('赵云', player, '宛城'), general('刘备', player, '宛城')], [item('青囊书'), item('白羽扇')]),
    city('江夏', player, [general('关羽', player, '江夏')]),
    city('襄阳', enemy, [general('夏侯惇', enemy, '襄阳'), general('黄忠', null, '襄阳')], [item('孙子兵法')])
  ] };
  const goods = ['青囊书', '白羽扇', '孙子兵法'].map(name => ({ name, type: '使用', intelligence: 1 }));
  return { scenario, game: new GameModel({ scenarios: [scenario], goods }, 0, player) };
}

test('合围胜场与武将履历在读档后保留，已用宝物和离队武将不计入遗漏', () => {
  const { game, scenario } = campaign();
  const city = game.city(cityId('宛城'));
  const [zhao, liu] = city.generals;
  game.discoverItem(city, city.items[0]);
  game.grantCityItem(city, zhao, '青囊书');
  city.items[0].treasureLeads = { [player]: 'narrowed' };
  game.releaseGeneral(liu);
  const jiangxia = game.city(cityId('江夏'));
  const target = game.city(cityId('襄阳'));
  game.openJointAttackBattle(target, [{ source: city, attackers: [zhao] }, { source: jiangxia, attackers: jiangxia.generals.slice() }], 200, 0);
  game.battleExperience(game.battle.units[0], 105);
  game.finishBattle('player', '夺取城池核心');

  const state = GameModel.restore(game.state).state;
  assert.equal(state.winner, 'victory');
  const record = campaignSummary(state, scenario);
  assert.equal(record.totals.attackWins, 1);
  assert.equal(record.totals.jointWins, 1);
  assert.equal(record.totals.searchFinds, 1);
  assert.equal(record.officerCount, 2);
  assert.equal(record.officerTotal, 6);
  assert.equal(record.treasureTotal, 3);
  assert.deepEqual(record.milestones.firstJoint.sources, ['宛城', '江夏']);
  assert.deepEqual(record.officers.filter(officer => officer.active).map(officer => officer.battles), [1, 1]);
  const veteran = record.officers.find(officer => officer.name === '赵云');
  assert.deepEqual([veteran.initialLevel, veteran.level], [1, 2]);
  assert.equal(veteran.career.awards,1);
  assert.match(veteran.career.events.find(e=>e.kind==='award').text,/青囊书/);
  assert.match(veteran.career.events.find(e=>e.kind==='battle').text,/合围/);
  assert.equal(record.officers.find(officer => officer.name === '刘备').active, false);
  assert.deepEqual(record.knownLeads.map(lead => lead.name), ['白羽扇']);
  assert.deepEqual(record.acquiredTreasures, ['青囊书']);
  assert.deepEqual(record.missedTreasures, ['孙子兵法']);
  assert.ok(record.missedOfficers.includes('黄忠'));
  assert.ok(!record.missedOfficers.includes('刘备'));
  assert.deepEqual(record.notArrived, ['诸葛瞻']);

  const legacy = { ...state };
  delete legacy.chronicle;
  const partial = campaignSummary(GameModel.restore(legacy).state, scenario);
  assert.equal(partial.totals, null);
  assert.equal(partial.missedTreasures, null);
  assert.equal(partial.missedOfficers, null);
  assert.deepEqual(partial.knownLeads, record.knownLeads);
  assert.deepEqual(partial.unexploredTreasures, [{ name: '孙子兵法', city: '襄阳' }]);
  assert.deepEqual(partial.acquiredTreasures, []);
  assert.equal(partial.treasureTotal, 3);
  assert.ok(partial.unaffiliatedOfficers.some(officer => officer.name === '刘备' && officer.status === 'free'));
  assert.ok(!partial.unaffiliatedOfficers.some(officer => officer.name === '诸葛瞻'));
});

test('旧档的终局盘点仅列箱库内尚未发现的宝物，并以存档的登场安排为准', () => {
  const { game, scenario } = campaign();
  const city = game.city(cityId('宛城'));
  delete game.state.chronicle;
  city.items[0].found = true;
  city.items[1].treasureLeads = { [player]: 'heard' };
  game.state.arrivals = [];

  const snapshot = campaignSummary(game.state, scenario);
  assert.deepEqual(snapshot.knownLeads.map(({ name }) => name), ['白羽扇']);
  assert.deepEqual(snapshot.unexploredTreasures, [{ name: '孙子兵法', city: '襄阳' }]);
  assert.deepEqual(snapshot.acquiredTreasures, ['青囊书']);
  assert.deepEqual(snapshot.notArrived, []);
});

test('外交统一记录归附而没有虚增战胜场次，纪事独立保存且重复保存不会新增副本', () => {
  const { game, scenario } = campaign();
  const city = game.city(cityId('宛城'));
  const target = game.city(cityId('襄阳'));
  game.rollDiplomacy = () => true;
  assert.equal(game.resolveDiplomacy({ type: 'induce' }, city.generals[0], { name: enemy }, target, enemy).status, 'success');
  game.checkWinner();
  assert.equal(game.state.winner, 'victory');
  const summary = campaignSummary(game.state, scenario);
  assert.equal(summary.totals.attackWins + summary.totals.defenseWins, 0);
  assert.equal(summary.milestones.lastGain.kind, 'diplomacy');
  assert.equal(summary.totals.diplomacyCities, 1);
  assert.ok(summary.officers.some(officer => officer.name === '夏侯惇'));
  const storage = new Map();
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value)
  } });
  try {
    saveCampaignSummary(summary);
    saveCampaignSummary(summary);
    assert.equal(campaignArchive().length, 1);
    assert.deepEqual(campaignArchive()[0].officers, summary.officers);
    assert.deepEqual(campaignArchive()[0].acquiredTreasures, summary.acquiredTreasures);
    assert.ok(storage.has('sanguo-baye2-campaign-chronicles-v1'));
  } finally {
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else delete globalThis.localStorage;
  }
});

test('个人生涯随战中存档续接，按实损记功，预演与重复结算不入账',()=>{
  const {game}=campaign();
  const source=game.city(cityId('宛城')), target=game.city(cityId('襄阳'));
  const z=source.generals[0];
  game.openJointAttackBattle(target,[{source,attackers:[z]}],200,0);
  const u=game.battle.units[0],v=game.battle.units.find(x=>x.side==='enemy' && x.personId);
  assert.ok(v);
  const before=v.troops;
  v.troops=0;
  game.recordBattleHit(u,v,before);
  assert.equal(u.service.damage,before);
  assert.equal(u.service.routed,1);
  assert.equal(careerFor(game.state,z.id).damage,0);
  const saved=structuredClone(u.service);
  GameModel.commanderSurvivesEnemyTurn(game.battle,5);
  assert.deepEqual(u.service,saved);
  const next=GameModel.restore(game.state);
  const playerUnit=next.battle.units[0];
  Object.assign(playerUnit,next.battle.map.objective);
  next.finishBattle('player','攻占城池核心');
  next.finishBattle('player','攻占城池核心');
  const c=careerFor(next.state,z.id);
  assert.deepEqual([c.attacks,c.wins,c.cores,c.routed,c.damage],[1,1,1,1,before]);
  assert.equal(merit(c),8+Math.floor(before/500));
  assert.equal(c.events[0].city,'襄阳');
  assert.match(c.events[0].text,/亲取/);
  assert.ok(c.events[0].result.routed);
  assert.equal(careerFor(game.state,v.personId),null);
  u.service.damage=-1;
  assert.throws(()=>GameModel.restore(game.state),/个人战绩/);
});

test('个人生涯不补造旧档，记被俘、归队和离队，敌方经历保密',()=>{
  const {game}=campaign();
  const old=game.state.chronicle.officers['赵云'];
  delete old.career;
  old.battles=4;
  const next=GameModel.restore(game.state);
  const city=next.city(cityId('宛城')),z=city.generals[0];
  const c=careerFor(next.state,z.id);
  assert.ok(c.partial);
  assert.deepEqual([c.previous,c.wins,c.events.length],[4,0,0]);
  next.captureGeneral(z,'襄阳');
  careerEvent(next.state,z,'不应在被俘期间记录');
  assert.equal(c.events[0].city,'襄阳');
  next.liberateCaptives(city,player);
  recordCampaignHoldings(next.state);
  assert.deepEqual([c.captures,c.returns,c.events.length],[1,1,2]);
  next.releaseGeneral(z);
  z.owner=enemy;
  z.status='active';
  z.level=25;
  recordCampaignHoldings(next.state);
  careerEvent(next.state,z,'不应记录他国升迁');
  assert.equal(c.serving,false);
  assert.equal(c.events.length,3);
  assert.equal(next.state.chronicle.officers[z.id].level,1);
  c.wins=3;
  assert.throws(()=>GameModel.restore(next.state),/生涯/);
});

test('真实守城、胜负连胜与援助按人累计，演练、敌军内战和无守军不刷记录',()=>{
  const {game}=campaign(),s=game.state,city=game.city(cityId('宛城'));
  const g=city.generals[0],c=careerFor(s,g.id);
  const u={side:'player',personId:g.id},v={side:'enemy',personId:'夏侯惇'};
  const b=s.battle={mode:'defend',units:[u,v]};
  for(const practice of [true,false]){
    s.practice=practice;
    b.rival=!practice;
    creditCast(s,u,true);
    recordCampaignBattle(s,b,'player',city,[]);
  }
  delete b.rival;
  assert.equal(u.service,undefined);
  recordCampaignBattle(s,{...b,units:[u]},'player',city,[]);
  assert.equal(c.defenses,0);
  for(let i=0;i<16;i++){
    creditCast(s,u,true);
    creditImpact(s,u,{side:'player',troops:900},600,true);
    creditImpact(s,u,{side:'player',troops:900},900);
    recordCampaignBattle(s,b,i===9?'enemy':'player',city,[]);
    delete u.service;
  }
  assert.deepEqual([c.defenses,c.defenseWins,c.streak,c.longest],[16,15,6,9]);
  assert.deepEqual([c.healed,c.rescues,c.arts],[4800,16,16]);
  assert.equal(c.events.filter(e=>e.kind==='battle').length,12);
  assert.ok(c.events.some(e=>e.kind==='service'));
});

test('内政只为实际收益记功，达到上限再派人不重复计入，外交按一次归附记录',()=>{
  const {game}=campaign();
  const city=game.city(cityId('宛城')), [z,liu]=city.generals;
  city.farmingLimit=city.farming+1;
  game.issueOrders(city.id,'farm',[z.id,liu.id]);
  const c=careerFor(game.state,z.id);
  assert.equal(c.deeds,1);
  assert.match(c.events[0].text,/农业发展至上限/);
  assert.equal(careerFor(game.state,liu.id).deeds,0);
  game.rollDiplomacy=()=>true;
  game.resolveDiplomacy({type:'induce'},liu,{name:enemy},game.city(cityId('襄阳')),enemy);
  assert.equal(careerFor(game.state,liu.id).deeds,1);
  assert.equal(careerFor(game.state,liu.id).wins,0);
});
