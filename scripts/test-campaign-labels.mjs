import test from 'node:test';
import assert from 'node:assert/strict';
import { realCatalog } from './real-catalog.mjs';
import { GameModel } from '../src/game/GameModel.js';
import { orderConfirmation, orderName } from '../src/jade/campaignLabels.js';
import { campaignHint } from '../src/jade/orderStories.js';
import { agendaAction, agendaRows, agendaTitle, campaignPanel } from '../src/jade/campaignPanels.js';

const catalog = await realCatalog();
const start = () => new GameModel(catalog, 2, '刘备', 53);
const view = {
  commandSheet: (_, title, body, options) => ({ title, body, ...options }),
  executorReason: () => '',
  cityDevelopment: () => '',
  sortGenerals: (_, people) => people,
  officerRow: () => '',
  officerRoster: () => ''
};

test('确认动作区分买卖粮与运输，掠夺先核对，普通政令直接确认', () => {
  assert.equal(orderConfirmation({ type: 'exchange', direction: 'buy' }), '确认买粮');
  assert.equal(orderConfirmation({ type: 'exchange', direction: 'sell' }), '确认卖粮');
  assert.equal(orderConfirmation({ type: 'transport' }), '确认运输');
  assert.equal(orderConfirmation({ type: 'raid' }), '核对掠夺');
  assert.equal(orderConfirmation({ type: 'govern' }), '确认下令');
});

test('政令显示名兼容旧宴请记录，未改名的政令保留原文', () => {
  assert.equal(orderName('banquet'), '宴请武将');
  assert.equal(orderName('宴请'), '宴请武将');
  assert.equal(orderName('surrender', '招降'), '招降俘虏');
  assert.equal(orderName('farm', '开垦'), '开垦');
  assert.equal(orderName('守城'), '守城');
  assert.equal(orderName(), '政令');
  assert.equal(campaignHint('关羽已满级，战后可在成长修习中选择潜能。'),'关羽已满级，战后可在「武将培养」中选择潜能。');
  assert.equal(campaignHint('军情紧急，速发援兵。'),'军情紧急，速发援兵。');
});

test('简版待办逐项对应标题、按钮和办理对象', () => {
  const game = start();
  const [city] = game.ownedCities();
  city.calamity = 'flood';
  city.famine = true;
  const letter = { id: 23, from: '孙权', left: 1, title: '议和' };
  const g = { id: 42, name: '关羽' };
  const tasks = [
    [{ kind: 'food', city, watch: { shortage: true, firstShortage: 6, gap: 100 } },
      '江夏 · 6 月预计断粮', '去补粮', 'grain-ledger', city.id],
    [{ kind: 'disaster', city }, '江夏 · 水灾、饥荒', '去救灾', 'govern-city', city.id],
    [{ kind: 'letter', letter, urgent:true }, '孙权来使 · 本月到期', '去答复', 'read-letter', letter.id],
    [{ kind: 'letter', letter:{...letter,left:2}, urgent:false }, '孙权来使 · 余 2 月', '查看国书', 'read-letter', letter.id],
    [{ kind: 'study', city, g, choices: { foundation: 'command' } },
      '江夏 · 关羽待培养', '去培养', 'study-open', g.id]
  ];
  for (const [task, title, label, action, id] of tasks) {
    assert.equal(agendaTitle(task), title);
    assert.equal(agendaAction(task), label);
    const html = agendaRows(game, [task], view, true);
    assert.ok(html.includes(`data-action="${action}" data-id="${id}"`), title);
    assert.ok(html.includes(`<strong>${title}</strong>`), title);
    assert.ok(html.includes(`<b class="cp-action">${label}</b>`), label);
  }
  assert.equal(agendaTitle({ kind: 'letter', letter: { ...letter, left: 2 } }), '孙权来使 · 余 2 月');
  assert.equal(agendaTitle({ kind: 'food', city, watch: { rounds: 8 } }), '江夏 · 守粮约 8 回合');
});

test('奏报待办可查粮账、买粮或调运；孤城与无钱救灾分别说明阻因', () => {
  const game = start();
  const [city] = game.ownedCities();
  city.famine = true;
  city.money = 10;
  const agenda = [
    { kind: 'food', city, urgent: true, watch: { isolated: true, gap: 1, rounds: 8 } },
    { kind: 'disaster', city, urgent: true }
  ];
  const { title, tabs, body } = campaignPanel(game, city, { commandMenu: 'intel', intelTab: 'tasks' }, agenda, view);
  assert.equal(title, '奏报');
  assert.deepEqual([...tabs.matchAll(/data-id="(\w+)"[^>]*>([^<]+)/g)].map(([, id, text]) => [id, text]),
    [['tasks', '待办'], ['army', '军报'], ['civil', '政报'], ['history', '纪事']]);
  assert.match(body, /data-action="grain-ledger"[\s\S]*?<b class="cp-action">查粮账<\/b>/);
  assert.match(body, /data-action="buy-grain"[^>]*>买粮 1<\/button>/);
  assert.match(body, /data-action="supply-origins"[^>]*disabled>调运粮草<small>无相连己城<\/small>/);
  assert.match(body, /data-action="govern-city"[^>]*disabled>[\s\S]*防灾救灾 · 50 金 · 5 体力<\/small><em>需 50 金，现有 10 金<\/em>/);
  assert.doesNotMatch(body, /去救灾|去补粮/);
});

test('天下事务与己城详情的入口文案对应实际去向', () => {
  const game = start();
  const [city] = game.ownedCities();
  const { title, body } = campaignPanel(game, city, { commandMenu: 'world' }, [], view);
  assert.equal(title, '天下');
  const grid = body.match(/<nav[^>]*aria-label="天下事务">([\s\S]*?)<\/nav>/)[1];
  assert.deepEqual([...grid.matchAll(/data-action="([^"]+)" data-id="([^"]*)"[^>]*>.*?<strong>([^<]+)<\/strong>/g)]
    .map(([, action, id, text]) => [action, id, text]), [
    ['open-command', 'realm', '城池管理'],
    ['open-command', 'talents', '武将管理'],
    ['open-command', 'discoveries', '访贤问宝'],
    ['open-embassy', '', '外交总览'],
    ['open-atlas', '', '城池特色'],
    ['gallery59', '', '战役图鉴']
  ]);
  for (const [cityTab, id, text] of [
    ['overview', 'domestic', '内政指令'], ['officers', 'personnel', '人事管理'], ['orders', 'military', '军事指令']
  ]) {
    const ui = { commandMenu: 'city', cityTab, cityFilter: 'owned', officerFilter: 'all' };
    const { primary } = campaignPanel(game, city, ui, [], view);
    assert.ok(primary.includes(`data-action="open-command" data-id="${id}">${text}</button>`), cityTab);
  }
});
