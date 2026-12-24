// Set REVISION=f003753 to replay the previous routes against an isolated old server.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {mkdirSync, writeFileSync} = require('node:fs');
const url = process.env.GAME_URL || 'http://127.0.0.1:8080/';
const output = process.env.SCREEN || 'test-results/map-efficiency';
const legacy = process.env.REVISION==='f003753';
const oldLabels = legacy || process.env.REVISION==='jade61';
mkdirSync(output, {recursive:true});

// Each task gets a fresh browser context. Only setup writes to the checkpoint.
async function fixture(task) {
  const {GameModel} = await import('/src/game/GameModel.js');
  const {loadCatalog} = await import('/src/game/GameData.js');
  const {checkpoint} = await import('/src/game/SaveStore.js');
  const {proposeAI} = await import('/src/game/Diplomacy.js');
  const g = new GameModel(await loadCatalog(), 2, '孙权', 53);
  const home = g.ownedCities()[0];
  if (home.name !== '建业') throw Error('起点变更');
  if (task === 'transport') home.food = 0;
  if (task === 'mail') {
    for (const [from,kind] of [['刘备','truce'],['曹操','gift']]) {
      if (!proposeAI(g,{kind,from,to:g.player},[])) throw Error('无法生成国书：'+from);
    }
  }
  checkpoint(g.state);
  return {scenario:g.state.scenarioId, player:g.player, seed:53, year:g.state.year, month:g.state.month,
    cities:g.ownedCities().map(({id,name,food,money,farming})=>({id,name,food,money,farming})),
    letters:g.state.diplomacy.inbox.map(({id,from,kind})=>({id,from,kind}))};
}

async function snapshot() {
  const {readCheckpoint} = await import('/src/game/SaveStore.js');
  const s = readCheckpoint().state;
  return {orders:s.orders.map(({type,cityId,targetId,personName,personId,resolved,cargo,result})=>
    ({type,cityId,targetId,personName,personId,resolved,cargo,result})),
    farming:s.cities.find(c=>c.name==='建业').farming,
    inbox:s.diplomacy.inbox.map(l=>l.from), treaties:s.diplomacy.treaties.map(t=>t.kind)};
}

async function measure(browser, viewport, task) {
  const p = await browser.newPage({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  p.setDefaultTimeout(8000);
  const errors = [], steps = [], marks = {};
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  const path = `${output}/${viewport.width}-${task}`;
  const mark = async name=>{
    marks[name] = {taps:steps.length, interruptions:steps.filter(s=>s.interruption).length};
    await p.screenshot({path:`${path}-${name}.jpg`,quality:85});
  };
  const tap = async (label,selector,interruption=false)=>{
    const button = p.locator(selector).first();
    const text = (await button.innerText()).trim().slice(0,100);
    await button.tap();
    steps.push({label,selector,text,interruption});
  };
  const act = (label,action,id)=>tap(label,`[data-action="${action}"]`+(id?`[data-id="${id}"]`:''));
  const city = name=>tap(name,`.map-city[data-city="${name}"]`);
  const general = ()=>tap('首位可选将','[data-action="choose-general"]:not(:disabled)');
  const submit = async()=>{
    if(await p.locator('[data-action="review-order"]').isVisible())await act('核对军令','review-order');
    await act('确认下令','submit-order');
  };
  const dismiss = ()=>tap('关闭回执','[data-action="close-report"]',true);
  const domestic = ()=>act('内政','open-command','domestic');
  try {
    await p.goto(url);
    const start = await p.evaluate(fixture,task);
    await p.reload();
    await p.locator('[data-action="load-slot"][data-slot="0"]').tap();
    await p.locator('.map-city.selected[data-city="建业"]').waitFor();
    await mark('start');
    if (task==='mail') {
      if(legacy){
        await act('外交','open-command','diplomacy');
        await act('天下外交','open-embassy');
        await tap('来使','[data-action="embassy-tab"][data-tab="inbox"]');
      }else{
        await act(oldLabels?'军情':'奏报','open-command','intel');
        await tap('刘备来使','[data-action="read-letter"]:has-text("刘备来使")');
        assert.equal(await p.locator('.fo-letter').count(),1);
      }
      await tap('审阅答允刘备休兵','.fo-letter:has-text("刘备来使") [data-action="embassy-reply"][data-accept="yes"]');
      await act('确认答允','embassy-answer');
      await p.locator('[data-command-group="embassy-receipt"]').waitFor();
      await mark('answered');
      await tap('关闭使节回报','[data-action="close-command"]',true);
      await p.locator(legacy?'[data-action="open-command"][data-id="diplomacy"]':'[data-action="read-letter"]:has-text("曹操来使")').tap({trial:true});
      await mark('ready');
    } else if (task==='farm') {
      for (let n=1;n<=2;n++) {
        if(n===1 || legacy)await domestic();
        await act('开垦','menu-order','farm');
        await general();
        await submit();
        await mark('issued'+n);
        if(legacy)await dismiss();
        else assert.match(await p.locator('.cp-receipt').innerText(),/开垦完成/);
        await p.locator(legacy?'[data-action="open-command"][data-id="domestic"]':'[data-chapter="domestic"] [data-id="farm"]').tap({trial:true});
        await mark('ready'+n);
      }
    } else if (task==='transport') {
      if(legacy){
        await city('吴');
        await domestic();
        await act('输送','open-economy','transport');
        await act('选择目的城','economy-map-target');
        await city('建业');
      }else{
        await act(oldLabels?'军情':'奏报','open-command','intel');
        await act('调粮至建业','supply-origins','22');
        await act('从吴供粮','choose-donor','23');
      }
      await tap('点粮条中点','[data-economy-input="food"]');
      await act('选择押运将','economy-choose-general');
      await general();
      await submit();
      await mark('issued');
      if(legacy)await dismiss();
      else{
        await p.locator('[data-command-group="intel"]').waitFor();
        assert.match(await p.locator('.cp-receipt').innerText(),/月末执行/);
      }
      await mark('ready');
    } else if (task==='battle') {
      await act(oldLabels?'军备':'军事','open-command','military');
      await act('出征','start-map-order','battle');
      await city('寿春');
      assert.match(await p.locator('.expedition-sheet').innerText(),/寿春/);
      await mark('formation');
      await tap('选择主帅','.march-officer:enabled');
      await act('核对军令','march-review');
      await submit();
      await mark('issued');
    }
    // pagehide flushes the campaign checkpoint after the last measured tap.
    await p.reload();
    const end = await p.evaluate(snapshot);
    const record = {viewport,task,start,steps,marks,end,errors};
    writeFileSync(`${path}.json`,JSON.stringify(record,null,2)+'\n');
    assert.deepEqual(errors,[]);
    const [o] = end.orders;
    if (task==='mail') {
      assert.deepEqual(end.inbox,['曹操']);
      assert.deepEqual(end.treaties,['truce']);
    } else if (task==='farm') {
      assert.equal(end.orders.length,2);
      assert.ok(end.orders.every(a=>a.type==='farm' && a.cityId===22 && a.resolved));
      assert.notEqual(o.personId,end.orders[1].personId);
      assert.ok(end.farming>start.cities[0].farming);
    } else {
      assert.equal(end.orders.length,1);
      assert.deepEqual([o.type,o.cityId,o.targetId],task==='battle'?['battle',22,21]:['transport',23,22]);
      if (task==='transport') assert.ok(o.cargo.food>0 && !o.cargo.money && !o.cargo.troops);
    }
    console.log(viewport.width,task,marks);
    return record;
  } catch (e) {
    console.error(path,steps.map(s=>s.label),errors,(await p.locator('body').innerText()).slice(-450));
    await p.screenshot({path:`${path}-failure.jpg`});
    throw e;
  } finally { await p.close(); }
}

(async()=>{
  const browser = await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    const results = [];
    for (const [width,height] of [[320,568],[390,844]]) {
      const runs = await Promise.allSettled(['mail','farm','transport','battle'].map(task=>measure(browser,{width,height},task)));
      for (const r of runs) {
        if (r.status==='rejected') { console.error(r.reason); process.exitCode=1; }
        else results.push({width,task:r.value.task,marks:r.value.marks});
      }
    }
    if (!process.exitCode) writeFileSync(`${output}/summary.json`,JSON.stringify({
      url,chrome:browser.version(),revision:process.env.REVISION,
      definition:'起点为读档后已选建业的地图。一次触摸计一次，含滑条点选；滚动、读档、截图不计。中断仅计为继续操作而单独关闭阻塞回执的次数。按节点累计；回执尚未关闭时另见 ready 节点。普通选人、审阅、确认、切城与重进内政均计点击，不计中断。实测路径未穷举最短解。',
      results},null,2)+'\n');
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
