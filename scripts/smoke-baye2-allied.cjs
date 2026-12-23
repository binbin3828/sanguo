// Real rosters and roads. Exercise both seats in one coalition siege, including
// the phone picker, checkpoint migration, command handoff and battle report.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    for (const width of [320,390,430]) for (const defend of [true,false]) {
      const page=await browser.newPage({viewport:{width,height:width===320?640:844},isMobile:true,hasTouch:true});
      const errors=[];
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
      page.setDefaultTimeout(15000);
      const tap=action=>page.locator('[data-action="'+action+'"]').tap();
      const shot=async label=>{
        const overflow=await page.locator('.strategy-order-sheet,.defense-pick,.defense-strength,.march-mode,.strategy-order-dock,.battle-unit-detail,.siege-report-body,.defense-head .task-subtitle')
          .evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
        assert.deepEqual(overflow,[]);
        if (process.env.SCREEN) await page.screenshot({path:'test-results/allied-'+label+'-'+width+'.jpg'});
      };
      await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
      const names=await page.evaluate(async ({defend,width})=>{
        const {GameModel}=await import('/src/game/GameModel.js');
        const {loadCatalog}=await import('/src/game/GameData.js');
        const {checkpoint}=await import('/src/game/SaveStore.js');
        const data=await loadCatalog();
        const game=new GameModel(data,2,defend?'曹操':'刘备',53);
        const cities=['宛城','江夏','襄阳'].map(n=>game.cities.find(c=>c.name===n));
        const rulers=['刘备','孙权','曹操'];
        // Concentrate actual officers; this fixture must not clone anyone.
        for (const [i,c] of cities.entries())for(const p of [...c.generals]) {
          if (p.status!=='active' || p.owner===rulers[i])continue;
          const home=cities[rulers.indexOf(p.owner)] || game.cities.find(x=>!cities.includes(x)&&x.owner===p.owner);
          if (!home) throw Error('没有可归建的城池');
          game.stationExpedition(c,home,[p]);
        }
        for (const [i,owner] of rulers.entries()) {
          const target=cities[i];
          const needed=i===2?20:3;
          const eligible=game.cities.flatMap(c=>c.generals.filter(p=>p.owner===owner && p.status==='active').map(p=>({p,c})));
          if(eligible.length<needed)throw Error('剧本没有足够的守将');
          target.owner=owner;
          target.food=1500;
          target.money=1000;
          for(const {p,c} of eligible.slice(0,needed)) {
            if (target!==c) game.stationExpedition(c,target,[p]);
            p.troops=600;
            p.stamina=100;
          }
        }
        const now=game.state.year*12+game.state.month;
        game.state.diplomacy.treaties.push({a:rulers[0],b:rulers[1],kind:'alliance',target:rulers[2],campaignUntil:now+4,until:now+8});
        const [first,second,target]=cities;
        if (!defend && width===390) target.food=1;
        for(const c of [first,second])game.orderExpedition(c,target,game.battleDefenders(c).slice(0,3),300);
        game.runAI=()=>{};
        game.endMonth();
        if (!game.battle?.contingents)throw Error('未进入同盟合围');
        checkpoint(game.state);
        return rulers;
      },{defend,width});
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      if (defend) {
        await page.locator('.defense-pick').waitFor();
        assert.match(await page.locator('.defense-head .task-subtitle').innerText(),/刘备、孙权两路合围/);
        await tap('defense-bulk');
        assert.match(await page.locator('.defense-strength').innerText(),/已选 20 将/);
        assert.equal(await page.locator('[data-action=company-save]').count(),0);
        await shot('deployment');
        await tap('deploy-defenders');
      }
      await page.locator('.battle-shell:not([inert])').waitFor();
      if (!defend) {
        const ally=page.locator('.battle-grid .tile[aria-label*="孙权盟军"]');
        assert.equal(await ally.count(),3);
        assert.equal(await page.locator('.battle-grid .battle-commander-mark.is-ally').count(),3);
        await tap('battle-focus-player');
        await page.locator('.battle-grid .tile.selected[aria-label*="孙权盟军"]').waitFor({state:'attached'});
        assert.match(await page.locator('.battle-unit-detail').innerText(),/盟军/);
      }
      await page.locator('.battle-viewport.jade-viewport .jade-war-canvas').waitFor();
      if (!defend) {
        const selected=page.locator('.battle-grid .tile.selected[aria-label*="孙权盟军"]');
        await selected.tap();
        assert.match(await page.locator('.battle-unit-detail').innerText(),/盟军/);
      }
      await shot(defend?'defend':'attack');
      await tap('battle-auto-toggle');
      await page.locator('.battle-playback [data-rate="3"]').tap();
      const report=page.locator('.siege-report-body');
      await report.waitFor({timeout:300000});
      const content=await report.innerText();
      assert.ok(names.slice(0,2).every(name=>content.includes(name)));
      assert.match(content,/携粮/);
      assert.match(content,/折兵/);
      if (!defend && width===390) {
        assert.match(content,/刘备得城，孙权军携.*归江夏/);
        assert.match(content,/取得城略 · 汉水要津/);
        assert.match(content,/驻军每月耗粮降低 8%/);
      } else if (defend && content.includes('合围未克')) {
        assert.doesNotMatch(content,/失去城略/);
      }
      await shot(defend?'defended':'attacked');
      assert.deepEqual(errors,[]);
      console.log(width,defend?'双路守城':'同盟攻城','名册、自动作战和战报通过');
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
