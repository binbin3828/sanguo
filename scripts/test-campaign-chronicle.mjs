import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameModel } from '../src/game/GameModel.js';

import { campaignArchive, campaignSummary, saveCampaignSummary } from '../src/game/CampaignChronicle.js';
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

test('合围胜场与武将等级在读档后保留，已用宝物和离队武将不计入遗漏', () => {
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
  assert.ok(record.officers.every(o=>!('career' in o) && !('battles' in o)));
  const veteran = record.officers.find(officer => officer.name === '赵云');
  assert.deepEqual([veteran.initialLevel, veteran.level], [1, 2]);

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

test('旧档清理个人战绩并保留天下纪事',()=>{
  const {game}=campaign(),s=game.state;
  const o=Object.values(s.chronicle.officers)[0];
  o.career={damage:100,honors:[],memories:[]};
  o.battles=2;
  const saved=GameModel.restore(s).state.chronicle;
  assert.deepEqual(saved.officers[o.id].memories,[]);
  assert.ok(!('career' in saved.officers[o.id]) && !('battles' in saved.officers[o.id]));
  assert.deepEqual(saved.totals,s.chronicle.totals);
});
