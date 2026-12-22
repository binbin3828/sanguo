import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { maxExecutingCount, nextOfficer, orderMetric } from '../src/jade/orderRoster.js';
import { edictDevelopment } from '../src/jade/edicts.js';
import { GameModel } from '../src/game/GameModel.js';
import { realCatalog } from './real-catalog.mjs';

const game = { city: () => ({ farming: 95, farmingLimit: 100 }), state: {ruleset:'baye2'},
  rankedGenerals: () => ranked,
  persuasion: () => 85, force: () => 60, intelligence: p => p.intelligence, developmentGain: (_,n) => {
    assert.ok([2,5].includes(n)); return n*2;
  } };
const ranked = ['甲','乙','丙','丁'].map((id,i) => ({
  available: i !== 3, general: { id, focus: i===0, stamina:90, intelligence:80 }, score:3-i
}));

test('推荐沿用排序，预留重点将，跳过不可用者，不改变已选顺序', () => {
  const draft = {type:'surrender', selectedIds:['丙']};
  const pick = d => nextOfficer(game,d,ranked,2,null,(_,preview) => {
    assert.equal(preview.selectedIds[0],'丙');
    return '';
  });
  assert.equal(pick(draft).person.id,'乙');
  assert.equal(pick({...draft,includeFocus:true}).person.id,'甲');
  assert.equal(pick({...draft,selectedIds:['乙','丙']}).reason,'已选满');
  assert.deepEqual(draft,{type:'surrender',selectedIds:['丙']});
  assert.equal(nextOfficer(game,{...draft,selectedIds:['乙','丙']},ranked,10).reason,'余下皆为重点将');
});

test('开发预估封顶且显式传入倍率；外交缺情报不展示成功率', () => {
  assert.match(orderMetric(game,{type:'farm'},ranked[0]),/预计 \+4～5/);
  assert.match(orderMetric(game,{type:'induce'},ranked[0],'按实际智力（目标情报不足）'),/情报不足/);
  assert.match(orderMetric(game,{type:'canvass'},ranked[0],'按预计成功率'),/成功率 3%/);
  assert.equal(nextOfficer(game,{type:'farm',selectedIds:['甲','乙']},ranked,10).reason,'预计已达上限');
});

test('征兵按新人数试算并重验费用，不覆盖原手调数额', () => {
  const draft = {type:'recruit',selectedIds:['乙'],recruitManual:true,recruitAmount:100};
  const pick = nextOfficer(game,draft,ranked,10,(_,n)=>100/n,(_,preview)=>{
    assert.equal(preview.recruitAmount,50);
    return '金币不足';
  });
  assert.equal(pick.reason,'金币不足');
  assert.equal(draft.recruitAmount,100);
});

test('总额征兵按所需人数推荐，选满一将即停，超单将上限可补第二将',()=>{
  const draft={type:'recruit',selectedIds:[],recruitTotal:650};
  const next=limit=>nextOfficer(game,draft,ranked,limit,(_,n)=>n*1600,()=> '');
  assert.equal(next(1).person.id,'乙');
  draft.selectedIds.push('乙');
  assert.equal(next(1).reason,'已选满');
  draft.recruitTotal=1610;
  assert.equal(next(2).person.id,'丙');
  assert.equal(draft.recruitTotal,1610);
});

const catalog = await realCatalog();
function setup(type) {
  const model = new GameModel(catalog,2,'孙权',5454);
  const city = model.ownedCities().find(c=>c.name==='建业');
  city.money = 200;
  const rows = model.rankedGenerals(city.id,type).filter(r=>r.available);
  const draft = n => ({type,cityId:city.id,selectedIds:rows.slice(0,n).map(r=>r.general.id)});
  const pick = n => nextOfficer(model,draft(n),rows,Infinity,null,()=> '');
  const count = n => maxExecutingCount(model,draft(n));
  return {model,city,rows,draft,pick,count};
}

for (const [type,field] of [['farm','farming'],['trade','commerce']]) {
  test(`${type}：悬浮提示与单将预计一致，兴业和惠民受各自上限约束，排序分数不变`, () => {
    const {model,city,rows,draft,pick,count} = setup(type);
    const g = rows[0].general;
    Object.assign(g,{level:25,studies:{mastery:{id:'harvest'},potential:{id:'benevolent'}}});
    city.loyalty = 99;
    const row = () => model.rankedGenerals(city.id,type).find(r=>r.general===g);
    const gains = [2,3,4,5].map(n=>model.developmentGain(g,n));
    const score = gains.reduce((a,b)=>a+b,0)/4;
    city[field] = city[field+'Limit'] - gains[0] - 1;
    assert.ok(row().reason.includes(`预计提升 ${gains[0]}～${gains[0]+1}`));
    assert.equal(count(2),2);
    assert.ok(pick(1).person);
    city[field] = city[field+'Limit'] - 1;
    const before = JSON.stringify(model.state);
    assert.equal(row().score,score);
    assert.match(row().reason,/兴业 · 预计提升 1 · 惠民 \+1$/);
    assert.match(orderMetric(model,draft(0),row()),/预计 \+1$/);
    assert.match(edictDevelopment(model,city,draft(0),''),/按单将预计收益排列/);
    assert.match(edictDevelopment(model,city,draft(2),''),/预计增加 1</);
    assert.equal(pick(1).reason,'预计已达上限');
    assert.equal(count(2),1);
    assert.equal(JSON.stringify(model.state),before);
    city.money = 50;
    assert.throws(()=>model.issueOrders(city.id,type,draft(2).selectedIds),/需要 100 金/);
    city.money = 100;
    const orders = model.issueOrders(city.id,type,draft(2).selectedIds);
    assert.deepEqual(orders.map(o=>o.resultDetail.status),['success','skipped']);
    assert.equal(city.money,50);
    assert.equal(city.loyalty,100);
    assert.equal(count(2),0);
    const other = rows[1].general;
    Object.assign(other,{level:25,potential:'benevolent'});
    city.loyalty = 90;
    const full = model.rankedGenerals(city.id,type).find(r=>r.general===other);
    assert.match(full.reason,/预计提升 0$/);
  });
}

test('开发按引擎顺序估算，手选逆序不影响最大扣费人数', () => {
  const {model,city,rows,draft} = setup('farm');
  const d = draft(2);
  d.selectedIds.reverse();
  const [first,second] = rows.map(r=>model.developmentGain(r.general,2));
  assert.ok(first>second);
  city.farming = city.farmingLimit - first;
  assert.equal(maxExecutingCount(model,d),1);
  assert.equal(d.selectedIds[0],rows[1].general.id);
  assert.equal(maxExecutingCount(model,{...d,type:'recruit'}),2);
});

test('下邳治理每将至少增加 4，满防有饥荒或灾情仍须首将', () => {
  const {model,city,draft,pick,count} = setup('govern');
  Object.assign(city,{name:'下邳',disaster:95});
  assert.equal(count(3),2);
  assert.ok(pick(1).person);
  assert.match(edictDevelopment(model,city,draft(1),''),/预计增加 4～5/);
  city.disaster = 96;
  assert.equal(count(3),1);
  assert.equal(pick(1).reason,'预计已达上限');
  city.disaster = 100;
  assert.equal(count(2),0);
  assert.equal(pick(0).reason,'预计已达上限');
  for (const key of ['calamity','famine']) {
    city[key] = key==='famine' ? true : 'flood';
    assert.equal(count(0),0);
    assert.equal(count(2),1);
    assert.ok(pick(0).person);
    assert.equal(pick(1).reason,'预计已达上限');
    assert.match(edictDevelopment(model,city,draft(1),''),/可解除本城灾情/);
    delete city[key];
  }
  city.famine = true;
  const orders = model.issueOrders(city.id,'govern',draft(2).selectedIds);
  assert.deepEqual(orders.map(o=>o.resultDetail.status),['success','skipped']);
  assert.equal(city.money,150);
  assert.ok(!city.famine);
});

test('出巡须民忠和人口同时封顶才停，人口不足百人也要一将', () => {
  const {city,pick,count} = setup('patrol');
  for (const [loyalty,gap,expected] of [[99,0,1],[98,0,2],[100,0,0],[100,1,1],[99,100,1],[99,101,2],[100,201,3]]) {
    Object.assign(city,{loyalty,population:city.populationLimit-gap});
    assert.equal(count(4),expected);
    if (expected) assert.ok(pick(expected-1).person);
    assert.equal(pick(expected).reason,'预计已达上限');
  }
});

// ROSTER_CHROME=1 NODE_PATH=... node scripts/test-order-roster.mjs
if (process.env.ROSTER_CHROME) test('Chrome 触屏：内政、招降、征兵与出征恢复', async () => {
  const {chromium} = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    for (const [width,height] of [[320,568],[390,844]]) {
      const page = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
      page.setDefaultTimeout(4000);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const find = (a,id) => page.locator(`[data-action="${a}"]${id ? `[data-id="${id}"]` : ''}`).first();
      const tap = (a,id) => find(a,id).tap();
      const shot = async name => {
        const overflow = await page.locator('.strategy-order-sheet,.strategy-order-scroll,.strategy-order-dock,.order-roster-tools,.order-roster-metric,.strategy-order-summary').evaluateAll(nodes =>
          nodes.filter(n => n.scrollWidth>n.clientWidth+1).map(n => n.className));
        assert.deepEqual(overflow,[]);
        await page.screenshot({path:`test-results/selection61/${width}-${name}.png`});
      };
      await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
      const focus = await page.evaluate(async () => {
        const {GameModel} = await import('/src/game/GameModel.js');
        const {loadCatalog} = await import('/src/game/GameData.js');
        const {checkpoint} = await import('/src/game/SaveStore.js');
        const {rankOfficerOrder} = await import('/src/game/OfficerRosterOrder.js');
        const g = new GameModel(await loadCatalog(),2,'孙权',53);
        const city = g.ownedCities()[0];
        // 一将可征 1000 人，给本月留足两将征兵的名额与金钱。
        city.generals.find(g=>g.name===city.governor).leadership=90;
        city.loyalty=50;
        city.money=500;
        const {ranked} = rankOfficerOrder(g,{type:'farm',cityId:city.id});
        ranked[0].general.focus = true;
        ranked.at(-1).general.stamina = 0;
        const rival = g.cities.find(c=>c.owner==='曹操' && g.generals(c.id).length>=4);
        const captive = g.generals(rival.id).find(p=>p.name!=='曹操');
        g.captureGeneral(captive);
        g.stationExpedition(rival,city,[captive]);
        checkpoint(g.state);
        return ranked[0].general.id;
      });
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      assert.equal(await page.locator('link[href*="orderRoster.css"]').count(),1);
      await tap('open-command','domestic');
      await tap('menu-order','farm');
      const people = page.locator('.order-roster [data-action=choose-general]');
      assert.ok(await people.count()>=15);
      assert.notEqual(await find('roster-next').getAttribute('data-id'),focus);
      await tap('roster-ready');
      assert.equal(await page.locator('.order-roster [data-action=choose-general]:disabled').count(),0);
      await tap('roster-reserve');
      assert.equal(await find('roster-next').getAttribute('data-id'),focus);
      await tap('roster-next');
      assert.equal(await find('choose-general',focus).getAttribute('aria-pressed'),'true');
      assert.match(await page.locator('.strategy-order-summary').innerText(),/50 金/);
      await shot('farm');
      await people.last().tap();
      await page.locator('.strategy-order-scroll').evaluate(n=>n.scrollTop=n.scrollHeight);
      const last = await people.last().boundingBox();
      assert.ok(last.y+last.height <= (await page.locator('.strategy-order-dock').boundingBox()).y+1);
      await shot('last');
      await tap('cancel-order'); await tap('close-command');
      await tap('open-command','personnel'); await tap('open-command','captives');
      await tap('menu-surrender-target');
      await people.nth(2).tap();
      const first = await people.nth(2).locator('.officer-roster-name').innerText();
      await tap('roster-next');
      assert.ok((await page.locator('.strategy-order-people').innerText()).startsWith(`1. ${first}`));
      assert.ok(await find('roster-next').isDisabled());
      await shot('surrender');
      await tap('cancel-order'); await page.locator('[data-command-group=captives] .task-back').tap();
      await page.locator('.edict-book [data-id=military]').tap(); await tap('menu-order','recruit');
      await page.locator('[data-recruit-input]').fill('1100');
      await tap('roster-next'); await tap('roster-next');
      assert.ok(await find('roster-next').isDisabled());
      assert.match(await page.locator('.strategy-order-summary').innerText(),/已选 2 将/);
      const chosen = await page.locator('.order-roster [aria-pressed=true][data-action=choose-general]').last().boundingBox();
      assert.ok(chosen.y+chosen.height <= (await page.locator('.strategy-order-dock').boundingBox()).y+1);
      await shot('recruit');
      await tap('cancel-order'); await tap('start-map-order','scout');
      await page.locator('.map-city:not(:disabled)').first().tap();
      await tap('roster-next');
      assert.ok(await find('roster-next').isDisabled());
      assert.match(await people.first().innerText(),/智 .*综合/);
      await shot('scout');
      await tap('cancel-order'); await tap('cancel-map-order');
      if (await find('close-command').isVisible()) await tap('close-command');
      await tap('open-command','domestic'); await tap('open-economy','transport');
      await tap('economy-map-target');
      await page.locator('.map-city[data-city="吴"]').tap();
      await page.locator('[data-economy-input="food"]').tap();
      await tap('economy-choose-general'); await tap('roster-next');
      assert.match(await people.first().innerText(),/统 .*遇劫/);
      assert.ok(await find('roster-next').isDisabled());
      await shot('transport');
      await tap('cancel-order'); await page.locator('[data-command-group=transport] .task-back').tap();
      await page.locator('.edict-book [data-id=military]').tap(); await tap('start-map-order','battle');
      await page.locator('.map-city:not(:disabled)').first().tap();
      await tap('march-supplies');
      await tap('battle-cargo-preset','food');
      const food = page.locator('#expedition-food');
      const manual = await food.inputValue();
      await page.locator('.march-dialog [data-apply]').tap();
      const carried=async()=>(await page.locator('[data-carried=food]').innerText()).replaceAll(',','');
      await tap('roster-ready'); await tap('roster-next');
      assert.equal(await carried(),manual);
      await shot('march');
      await tap('march-intel');await tap('march-distribute'); await tap('command-back');await tap('march-roster');
      assert.equal(await page.locator('[data-action=choose-commander]').count(),1);
      assert.equal(await find('roster-ready').getAttribute('aria-pressed'),'true');
      assert.equal(await carried(),manual);
      assert.deepEqual(errors,[]);
      await page.close();
    }
  } finally { await browser.close(); }
});

test('治理与出巡按所选武将的实际统率估算最大扣费人数',()=>{
  for(const type of ['govern','patrol']) {
    const {city,model,rows,count}=setup(type);
    Object.assign(city,{loyalty:98,disaster:98-model.localBenefit(city,'disaster'),population:city.populationLimit});
    for(const {general} of rows)general.leadership=80;
    assert.equal(count(2),1);
    for(const {general} of rows)general.leadership=79;
    assert.equal(count(2),2);
  }
});
