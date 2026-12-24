import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';

const {chromium}=createRequire(import.meta.url)('playwright');
const output='test-results/embassy61';
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  for (const [width,height] of [[320,568],[360,740],[390,844]]) {
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    // Only expose the shared sheet renderer in this browser, leaving navigation
    // to a disposable host so the tests can inspect diplomacyAction's return.
    await page.route(/\/src\/main\.js(\?.*)?$/,async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:await response.text()+'\nwindow.sheetHelpers={commandSheet,btn};'});
    });
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
    await page.waitForFunction(()=>window.sheetHelpers);
    const ids=await page.evaluate(async()=>{
      const {GameModel}=await import('/src/game/GameModel.js');
      const {loadCatalog}=await import('/src/game/GameData.js');
      const {proposeAI}=await import('/src/game/Diplomacy.js');
      const {diplomacySheet,diplomacyAction}=await import('/src/jade/diplomacy.js');
      const game=new GameModel(await loadCatalog(),2,'刘备',53);
      const city=game.ownedCities()[0];
      for (const from of ['孙权','曹操']) proposeAI(game,{from,to:game.player,kind:'gift'},[]);
      const app=document.createElement('div');
      app.id='app';
      document.querySelector('#app').replaceWith(app);
      const host=app.appendChild(document.createElement('div'));
      host.className='game-shell play-shell jade-campaign';
      const render=(draft=window.draft)=>{
        window.draft=draft;
        host.innerHTML=diplomacySheet(game,city,draft,window.sheetHelpers);
      };
      Object.assign(window,{game,city,render});
      const handle=el=>{
        window.result=diplomacyAction(game,city,window.draft,el);
        if (!window.result.back) render();
      };
      host.onclick=e=>{
        const el=e.target.closest('[data-action^="embassy-"]');
        if (el) handle(el);
      };
      host.onchange=e=>handle(e.target);
      const vacant=game.cities.find(c=>!c.owner);
      const targets=game.cities.filter(c=>c.owner==='曹操');
      return {letters:game.state.diplomacy.inbox.map(l=>l.id),vacant:vacant.id,a:targets[1].id,b:targets[2].id};
    });
    const open=draft=>page.evaluate(d=>window.render(d),draft);
    const action=name=>page.locator(`[data-action="${name}"]`);
    const back=()=>action('embassy-back').tap();
    const checkBack=async destination=>{
      const button=action('embassy-back');
      assert.equal(await button.innerText(),'返回');
      assert.equal(await button.getAttribute('aria-label'),destination);
      assert.ok(await button.locator('svg.back-mark').isVisible());
    };
    const shot=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      const valid=await page.evaluate(()=>{
        const body=document.querySelector('.command-body');
        const dock=document.querySelector('.strategy-command-dock');
        return body.scrollWidth<=body.clientWidth+1 && body.getBoundingClientRect().bottom<=dock.getBoundingClientRect().top+1 &&
          dock.getBoundingClientRect().bottom<=innerHeight+1;
      });
      assert.ok(valid,`${width} ${name}`);
      await page.screenshot({path:`${output}/${width}-${name}.png`});
    };
    assert.equal(ids.letters.length,2);
    await open({tab:'inbox'});
    assert.equal(await page.locator('.fo-letter').count(),2);
    await shot('mailbox');
    for (const [i,originLabel] of ['返回待办','返回月末'].entries()) {
      const letterId=i?String(ids.letters[i]):ids.letters[i];
      await open({tab:'inbox',letterId,originLabel});
      assert.equal(await page.locator('.fo-letter').count(),1);
      assert.equal(await page.locator('.fo-tabs,.fo-pending,[data-action="embassy-approach"]').count(),0);
      await shot(`letter-${i}`);
      const reply=page.locator(`[data-accept="${i?'no':'yes'}"]`);
      await reply.tap();
      await back();
      await reply.tap();
      assert.equal(await page.evaluate(()=>game.state.diplomacy.inbox.length),2-i);
      await shot(`confirm-${i}`);
      await action('embassy-answer').tap();
      assert.equal(await page.evaluate(()=>game.state.diplomacy.inbox.length),1-i);
      await checkBack(originLabel);
      await shot(`receipt-${i}`);
      await back();
      assert.ok(await page.evaluate(()=>result.back));
      await open({tab:'inbox',letterId,originLabel});
      assert.match(await page.locator('.fo').innerText(),/失效/);
      await back();
      assert.ok(await page.evaluate(()=>result.back));
    }
    await open({originLabel:'返回天下'});
    await checkBack('返回天下');
    assert.equal(await page.locator('.fo-city').count(),38);
    await page.locator(`[data-city="${ids.vacant}"]`).tap();
    const scout=action('scout-foreign');
    assert.equal(await scout.getAttribute('data-id'),String(ids.vacant));
    await shot('atlas');
    assert.ok(await scout.evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('footer').getBoundingClientRect().top));
    await page.locator('.command-body').evaluate(el=>el.scrollTop=el.scrollHeight);
    await shot('vacant');
    await page.locator(`[data-city="${ids.a}"]`).tap();
    await action('embassy-approach').tap();
    assert.equal(await scout.getAttribute('data-id'),String(ids.a));
    await page.locator('[data-embassy-field="city"]').selectOption(String(ids.b));
    assert.equal(await scout.getAttribute('data-id'),String(ids.b));
    assert.match(await page.locator('.fo-scout').innerText(),/未知/);
    await shot('profile');
    await page.evaluate(id=>{
      const target=game.city(id);
      game.recordCityIntel(target);
      game.state.month++;
      target.troops=987654;
      game.state.diplomacy.treaties.push({a:game.player,b:target.owner,kind:'alliance',until:game.state.year*12+game.state.month+6});
      render();
    },ids.b);
    assert.ok(await scout.isEnabled());
    assert.match(await page.locator('.fo-scout').innerText(),/旧报.*年.*月/);
    assert.doesNotMatch(await page.locator('.fo-scout').innerText(),/987654/);
    await page.evaluate(()=>{city.money=0;city.generals.forEach(g=>g.stamina=0);render();});
    assert.ok(await scout.isDisabled());
    assert.match(await page.locator('.fo-scout').innerText(),/金不足.*无可用武将/);
    await scout.scrollIntoViewIfNeeded();
    await shot('blocked');
    await back();
    assert.equal(await scout.getAttribute('data-id'),String(ids.b));
    for (const tab of ['relations','pacts','inbox','military','history']) {
      await page.locator(`[data-tab="${tab}"]`).tap();
      await shot(tab);
      if (tab==='military') {
        const label=await page.locator('[data-tab="military"][aria-pressed=true]').innerText();
        assert.equal(label,'合作');
        await page.locator('.command-body').evaluate(el=>el.scrollTop=el.scrollHeight);
        assert.ok(await action('embassy-approach').last().evaluate(el=>
          el.getBoundingClientRect().bottom<=document.querySelector('footer').getBoundingClientRect().top));
        await action('embassy-approach').last().tap();
        await checkBack('返回'+label);
        await back();
        assert.equal(await page.locator('[data-tab="military"]').getAttribute('aria-pressed'),'true');
      }
    }
    assert.deepEqual(errors,[]);
    console.log(`${width}×${height} 外交面板通过`);
    await page.close();
  }
} finally {
  await browser.close();
}
