// node --experimental-default-type=module --test scripts/test-city-orders.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel, ORDER_RULES } from '../src/game/GameModel.js';
import { cityOrderBook, scoutRecord } from '../src/jade/cityOrders.js';

function fixture() {
  const city = (id, name, owner, names) => ({
    id, name, owner, governor: owner, money: 900, food: 800, troops: 100, items: [],
    farming: 100, farmingLimit: 102, commerce: 80, commerceLimit: 500,
    population: 5000, populationLimit: 20000, loyalty: 80, disaster: 40,
    generals: names.map(name => ({ id: name, name, owner, cityId: id, status: 'active', level: 1,
      armsType: '步兵', force: 75, intelligence: 80, stamina: 90, loyalty: 85, troops: 200, equipment: [] }))
  });
  return GameModel.restore({ version: 8, scenarioId: 2, player: '刘备', year: 208, month: 1,
    itemSystemInitialized: true, messages: [], cities: [
      city(0, '江夏', '刘备', ['刘备','关羽','张飞','赵云']), city(1, '襄阳', '曹操', ['曹操','张辽'])
    ] });
}
const safe = text => String(text ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const book = (game,marchesOnly=false) => cityOrderBook(game, game.city(0), {
  marchesOnly,
  safe, fmt: n => n.toLocaleString('zh-CN'), reportTypeLabel: type => ORDER_RULES[type].label,
  renderDefender: person => safe(person.name)
});
const restore = game => GameModel.restore(JSON.parse(JSON.stringify(game.state)));
const scout = (game, name) => game.issueOrders(0, 'scout', [name], { targetId: 1 })[0];

test('出征令合并显示主将、目的城、军粮，展开保留随军人员和金钱', () => {
  const game = fixture();
  const order = game.orderExpedition(game.city(0), game.city(1), game.generals(0).slice(1,3), 300, 50);
  const html = book(game);
  assert.equal(html.match(/class="ledger-line"/g).length,1);
  assert.match(html,/关羽等2将[\s\S]*襄阳[\s\S]*军粮 300[\s\S]*出征中/);
  assert.match(html.replaceAll('<wbr>',''),/关羽、张飞[\s\S]*50 金/);
  scout(game,'赵云');
  assert.match(book(game,true),/出征中[\s\S]*军粮 300/);
  assert.doesNotMatch(book(game,true),/政令|侦察|赵云/);
  order.resolved = true;
  assert.equal(book(game,true),'');
  assert.doesNotMatch(book(game),/出征中/);
});

test('同月两次侦察分别留存当时的兵力和守将，读档后不会取用现况', () => {
  const game = fixture();
  scout(game, '关羽');
  game.city(1).generals.pop();
  scout(game, '张飞');
  game.city(1).troops = 3000;
  const saved = restore(game);
  assert.deepEqual(saved.orders.map(o => scoutRecord(o, saved).totalTroops), [500, 300]);
  const html = book(saved);
  assert.match(html, /守军 500[\s\S]*张辽[\s\S]*守军 300/);
  assert.equal(html.match(/张辽/g).length, 1);
  assert.equal(html, book(game));
});

test('旧档只有当前情报时，守军总数相同也必须核对原始记录，过期则回退到文字', () => {
  const game = fixture();
  delete scout(game, '关羽').scoutIntel;
  game.city(1).generals[1].loyalty = 61;
  delete scout(game, '张飞').scoutIntel;
  const saved = restore(game);
  // Pin the pre-snapshot format independently of the current transcript writer.
  assert.equal(saved.orders[1].result, `襄阳（曹操）
守军 500 兵，其中后备 100 兵
金 900 · 粮 800
农业 100 · 商业 80 · 人口 5000
民忠 80 · 防灾 40
太守：曹操
守将：曹操（武 75 / 智 80 / 兵 200 / 忠诚 85）、张辽（武 75 / 智 80 / 兵 200 / 忠诚 61）。`);
  assert.equal(scoutRecord(saved.orders[0], saved), null);
  assert.equal(scoutRecord(saved.orders[1], saved).defenders[1].loyalty, 61);
  assert.match(book(saved), /张辽（武 75 \/ 智 80 \/ 兵 200 \/ 忠诚 85）/);
  saved.state.month++;
  assert.equal(scoutRecord(saved.orders[1], saved), null);
});

test('开垦按实增量、征兵和买粮按数量、寻访按结算时机摘要', () => {
  const game = fixture();
  game.issueOrders(0, 'farm', ['刘备']);
  game.issueOrders(0, 'recruit', ['关羽'], { recruitAmount: 120 });
  game.issueOrders(0, 'exchange', ['张飞'], { direction: 'buy', amount: 20 });
  game.issueOrders(0, 'search', ['赵云']);
  assert.deepEqual([...book(game).matchAll(/<b>(.*?)<\/b>/g)].map(m => m[1]),
    ['农业 +2', '+120 兵', '买入 20 粮', '月末结算']);
});

test('只列本城本月玩家政令，姓名、目标和回执均转义', () => {
  const game = fixture();
  const order = { cityId: 0, type: 'search', personName: '<将>', targetName: '<人>', result: '<文>&' };
  game.orders.push({ ...order, ai: true }, { ...order, cityId: 1 });
  game.state.worldHistory.push({ reports: [order] });
  assert.equal(book(game), '');
  game.orders.push(order);
  const html = book(game);
  assert.match(html, /&lt;将&gt;[\s\S]*&lt;人&gt;[\s\S]*&lt;文&gt;&amp;/);
  assert.doesNotMatch(html, /<[将人文]>/);
});
