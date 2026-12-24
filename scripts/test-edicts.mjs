import test from 'node:test';
import assert from 'node:assert/strict';
import { realCatalog } from './real-catalog.mjs';
import { GameModel } from '../src/game/GameModel.js';
import { cityTreasureCounts, edictBook } from '../src/jade/edicts.js';
import { citySequence } from '../src/jade/campaignAgenda.js';
import { backCaption, taskReturn } from '../src/jade/page.js';

test('普通返回统一图标和文字，保留去向标签、回地图和明确的决策文案', () => {
  assert.match(backCaption, /width="18" height="18".*stroke-width="2".*<\/svg>返回<\/span>/);
  for (const label of ['返回','返回选城','返回人事','返回修改','上一步']) {
    const button = taskReturn('command-back', label);
    assert.ok(button.includes(`aria-label="${label}"`));
    assert.ok(button.includes(backCaption));
  }
  const secondary = taskReturn('command-back', '返回地图');
  assert.match(secondary, /back-mark.*<\/svg>回地图<\/span>/);
  assert.doesNotMatch(secondary, /campaign-primary-key/);
  const primary = taskReturn('command-back', '返回地图', {primary:true});
  assert.match(primary, /campaign-primary-key.*campaign-key-copy">回地图<\/span>/);
  assert.doesNotMatch(primary, /back-mark/);
  for (const label of ['继续编辑','暂不答复','重新商议']) {
    assert.ok(taskReturn('command-back', label).endsWith('>'+label+'</button>'));
  }
});

const catalog = await realCatalog();
const chapterTitles = { domestic: '内政', personnel: '人事', military: '军事', diplomacy: '外交' };
const chapterContents = {
  domestic: [
    '自动托管', '【城池发展】', '开垦', '招商', '出巡安民', '防灾救灾',
    '【物资调度】', '粮食买卖', '物资运输',
    '【人才与宝物】', '寻访'
  ],
  personnel: [
    '武将名册', '【武将管理】', '武将调动', '道具管理', '宴请武将', '招降俘虏',
    '【特殊处置】', '流放与处斩'
  ],
  military: [
    '出征',
    '【整军备战】', '侦察', '征兵', '分配兵力',
    '【行军补给】', '出征部队', '前线补给',
    '【特殊军令】', '掠夺本城'
  ],
  diplomacy: [
    '盟约管理', '【诸侯往来】', '诸侯交涉', '外交来书', '军事合作', '劝降势力',
    '【对敌谋略】', '离间敌将', '招揽敌将', '策反太守', '侦察敌城',
    '【俘虏交涉】', '换俘赎将'
  ]
};

function scenario(ruler = '孙权') {
  const game = new GameModel(catalog, 2, ruler, 5454);
  const city = game.ownedCities().find(c => c.name === '建业') || game.ownedCities()[0];
  const page = (chapter, extra) => edictBook(game, city, chapter, {
    safe: String,
    executorReason: (game, city, key) => game.availableGenerals(city.id, key).length ? '' : '无可用武将',
    exchangeLimit: (city, direction) => game.exchangeLimit(city, direction),
    knownDiplomacyTargets: (_, type) => type === 'induce' ? [{owner: '曹操'}] : [],
    ...extra
  });
  return { game, city, page };
}

test('四章入口顺序、插画、外交分栏与特殊处置，预览不改战局', () => {
  const { game, city, page } = scenario();
  const before = JSON.stringify(game.state);
  for (const [chapter, ids] of Object.entries({
    domestic: city.id+' farm trade patrol govern exchange transport search',
    personnel: 'officers move items treat-people captives disposal',
    military: 'battle scout recruit distribution orders supply raid',
    diplomacy: 'embassy embassy embassy embassy induce alienate canvass counterespionage scout rescue'
  })) {
    const html = page(chapter, {backLabel:'返回详情'});
    const [body, footer] = html.split('<footer>');
    assert.equal(body.match(/<h2 id="command-title"[^>]*>([^<]+)/)?.[1],city.name+' · '+chapterTitles[chapter]);
    const tabs=[...footer.matchAll(/data-action="open-command" data-id="(\w+)" aria-pressed="(\w+)">([\s\S]*?)<\/button>/g)];
    assert.deepEqual(tabs.map(([,id,pressed,tab])=>[id,pressed,tab.match(/<span>([^<]+)<\/span>/)?.[1],tab.includes('class="dye"')]),
      Object.entries(chapterTitles).map(([id,title])=>[id,String(id===chapter),title,id===chapter]));
    assert.match(footer,/data-action="filter-city"[\s\S]*data-action="step-city" data-id="1"[\s\S]*data-action="close-command"/);
    assert.deepEqual([...body.matchAll(/<(h3|strong)>([^<]+)<\/\1>/g)]
      .map(([, tag, text]) => tag === 'h3' ? `【${text}】` : text), chapterContents[chapter]);
    assert.equal([...body.matchAll(/data-id="([^"]+)"/g)].map(m => m[1]).join(' '), ids);
    assert.equal(body.match(/data-illustration=/g).length, ids.split(' ').length);
    assert.equal(html.split(city.name).length, 2);
    assert.ok(footer.includes(taskReturn('close-command','返回详情')));
  }
  assert.match(page('domestic'), /data-action="close-command" aria-label="返回地图">\s*<span class="campaign-key-copy">回地图<\/span>/);
  const diplomacy = page('diplomacy');
  assert.deepEqual([...diplomacy.matchAll(/data-action="open-embassy"(?: data-tab="(\w+)")?/g)].map(m => m[1]),
    ['pacts', undefined, 'inbox', 'military']);
  assert.match(diplomacy, /data-id="alienate" data-action="diplomacy-action" disabled[\s\S]*请先侦察敌城/);
  assert.match(diplomacy, /data-id="scout" data-action="start-map-order">/);
  assert.equal(JSON.stringify(game.state), before);
});

test('特殊处置与掠夺本城在各自的警示按钮中写明对象和后果', () => {
  const { page } = scenario();
  for (const [chapter, id, action, consequence] of [
    ['personnel', 'disposal', 'open-disposal', '流放俘虏或待命臣将。处斩仅限俘虏，无法撤销'],
    ['military', 'raid', 'menu-order', '月末得金粮，每次本城民忠、农业、商业减半']
  ]) {
    const warnings = [...page(chapter).matchAll(/<button[^>]*\bis-caution\b[^>]*>[\s\S]*?<\/button>/g)];
    assert.equal(warnings.length, 1, chapter);
    const button = warnings[0][0];
    assert.ok(button.includes(`data-id="${id}" data-action="${action}"`), chapter);
    assert.equal(button.match(/<span class="edict-detail">([^<]+)<\/span>/)?.[1], consequence);
  }
});

test('发展上限、救灾、余额及月内寻访随战局刷新', () => {
  const { game, city, page } = scenario();
  city.farming = city.farmingLimit - 1;
  city.commerce = city.commerceLimit;
  city.loyalty = city.disaster = 100;
  city.population = city.populationLimit - 10;
  city.famine = true;
  game.orders.push({ cityId: city.id, type: 'search' });
  const html = page('domestic');
  assert.match(html, /农业还可增 1</);
  assert.match(html, /商业已满/);
  assert.match(html, /人口还可增 10</);
  assert.match(html, /is-priority" data-id="govern" data-action="menu-order">[\s\S]*急需解除饥荒/);
  assert.match(html, /本月已派人寻访/);
  city.money = 1;
  assert.match(page('domestic'), /还差 49 金/);
  assert.match(page('personnel'), /还差 99 金/);
});

test('寻访已下令仍可入口追查。失效线索和未发现宝物不提醒，俘虏装备按件计', () => {
  const {game,city,page}=scenario();
  const owner=city.owner;
  const talent={status:'free',id:'guest',name:'访客',equipment:[]};
  const treasure={id:'book',name:'兵书',found:false};
  city.generals.push(talent);
  city.items=[treasure];
  const matches=kind=>citySequence(game,kind).includes(city);
  assert.ok(!matches('talent') && !matches('treasure') && !matches('items'));
  city.inquiries=[{kind:'talent',id:talent.id,owner},{kind:'treasure',id:treasure.id,owner}];
  assert.ok(matches('talent') && matches('treasure') && !matches('items'));
  game.orders.push({cityId:city.id,type:'search'});
  assert.match(page('domestic'),/is-priority" data-id="search" data-action="menu-order">[\s\S]*人物线索 1 条 · 宝物线索 1 条/);
  assert.equal(cityTreasureCounts(city).total,0);
  talent.status='captive';
  talent.equipment=[{name:'剑'},{name:'马'}];
  treasure.found=true;
  assert.ok(!matches('talent') && !matches('treasure') && matches('items'));
  assert.match(page('domestic'),/data-id="search" data-action="menu-order" disabled/);
  assert.deepEqual(cityTreasureCounts(city),{stored:1,captured:2,total:3});
  assert.match(page('personnel'),/库存 1 件 · 俘虏携带 2 件/);
  talent.status='active';
  talent.owner=owner;
  city.items=[];
  assert.equal(cityTreasureCounts(city).total,0);
  assert.ok(!matches('items'));
});

test('旧兵额不限制征兵；缺粮仍可查看出征地图', () => {
  const { city, page } = scenario();
  city.money = 2;
  city.food = 0;
  assert.match(page('military'), /单将上限 20 兵/);
  assert.match(page('military'), /data-id="battle" data-action="start-map-order">[\s\S]*请先补粮/);
  city.drafted = 9990;
  assert.match(page('military'), /data-id="recruit" data-action="menu-order">/);
});

test('刘备单城无路可调，扩张后重新计算城数和路线', () => {
  const { game, city, page } = scenario('刘备');
  assert.equal(game.ownedCities().length, 1);
  assert.match(page('domestic'), /data-id="transport" data-action="open-economy" disabled/);
  assert.match(page('personnel'), /data-id="move" data-action="start-map-order" disabled/);
  const others = [...new Set([...game.adjacent(city), ...game.cities])].filter(c => c !== city);
  for (const other of others.slice(0, 15)) other.owner = game.player;
  assert.match(page('diplomacy'), /我方城池<\/dt><dd>16<small>座/);
  assert.match(page('domestic'), /data-id="transport" data-action="open-economy">/);
  assert.match(page('personnel'), /data-id="move" data-action="start-map-order">/);
});

test('政令插画按实际图集和位置去重，外交捷径与军事侦察共用同一语义', () => {
  const {page}=scenario();
  const icons=new Map(), slots=new Map();
  for(const chapter of Object.keys(chapterTitles)){
    const html=page(chapter);
    for (const [,sheet,name,position] of html.matchAll(/data-sheet="(\w+)" data-illustration="([\w-]+)"[^>]*background-position:([^"]+)"/g)){
      const slot=sheet+' '+position;
      if (slots.has(slot)) assert.equal(slots.get(slot),name);
      if (icons.has(name)) assert.equal(icons.get(name),slot);
      icons.set(name,slot);
      slots.set(slot,name);
    }
  }
  assert.equal(icons.has('company'),false);
  assert.doesNotMatch(page('military'),/常用编队|company-open/);
  assert.equal(icons.size,30);
  assert.doesNotMatch(page('personnel'),/培养|city-study/);
  assert.equal(slots.size,icons.size);
});
