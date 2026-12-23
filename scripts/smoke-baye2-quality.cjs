// NODE_PATH=<playwright node_modules> node scripts/smoke-baye2-quality.cjs
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const out=process.env.SCREEN||'test-results/round60';
const url=process.env.GAME_URL||'http://127.0.0.1:8080/';
fs.mkdirSync(out,{recursive:true});
const action=name=>'[data-action="'+name+'"]';
const viewport=(width,height)=>({width,height});
const errors=[];
async function exercise(browser) {
  const page=await browser.newPage({viewport:viewport(320,568),isMobile:true,hasTouch:true,deviceScaleFactor:2});
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  page.on('console',msg=>{if(/交互失败|战斗特效中断|立体战图不可用|战场地形载入失败|WebGL context was lost/.test(msg.text()))errors.push(msg.text());});
  const tap=sel=>page.locator(sel).first().tap();
  const press=name=>tap(action(name));
  const title=()=>page.locator('.cover-guide').waitFor();
  const shot=async label=>{
    await page.evaluate(()=>document.fonts.ready);
    const bad=await page.evaluate(()=>{
      const problems=[];
      for(const e of document.querySelectorAll('.rq-sheet[open],.rq-sheet>section,.rq-sheet button,.rq-guide,.rq-controls,.rq-mix,.rq-recovery,.play-menu-panel,.battle-more-menu,.rq-first,.cover-guide,.cover-drill,.cover-music')){
        if(!e.clientWidth)continue;
        const box=e.getBoundingClientRect();
        if(e.scrollWidth>e.clientWidth+2||box.x< -1||box.right>innerWidth+1)problems.push(e.className+' '+e.textContent.slice(0,26));
        if(e.matches('.rq-sheet,.play-menu-panel,.battle-more-menu')&&(box.y< -1||box.bottom>innerHeight+1))problems.push('屏幕外 '+e.className);
        if(e.matches('.cover-guide,.cover-drill,.cover-music')&&!e.closest('[inert]')&&!document.querySelector('dialog[open]')&&!e.contains(document.elementFromPoint(box.x+box.width/2,box.y+8)))problems.push('遮挡 '+e.className);
      }
      return problems;
    });
    await page.screenshot({path:out+'/'+label+'.png'});
    assert.deepEqual(bad,[],label+' '+bad.join(','));
    assert.deepEqual(errors,[]);
  };
  const close=async()=>{
    await tap('.rq-sheet [data-close]');
    await page.locator('.rq-sheet').waitFor({state:'detached'});
  };
  const quality=async(kind,pace)=>{
    await tap('[data-value="'+kind+'"]');
    await tap('[data-value="'+pace+'"]');
  };
  const adjust=async(name,value)=>{
    await page.locator('[data-volume='+name+']').fill(String(value));
    assert.equal(await page.locator('[data-volume='+name+']+output').innerText(),value+'%');
  };
  try{
    await page.goto(url);
    await title();
    await shot('cover-320');
    await tap('.cover-guide');
    await shot('guide-320');
    await tap('[data-next]');
    await tap('[data-step="3"]');
    assert.match(await page.locator('.rq-guide h2').innerText(),/攻城/);
    await tap('[data-pane=settings]');
    await quality('light','fast');
    await adjust('music',21);await adjust('sound',36);
    await tap('[data-mute=sound]');
    await shot('options-320');
    for(const [w,h] of [[360,800],[390,844],[430,932],[844,390],[568,320],[1280,800]]){
      await page.setViewportSize(viewport(w,h));
      await shot('options-'+w);
    }
    await page.reload();
    await title();
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('sanguo-baye2-presentation'))),
      {quality:'light',pace:'fast',music:21,sound:36,intro:false});
    await page.setViewportSize(viewport(320,568));
    await tap('.cover-guide');
    assert.equal(await page.getAttribute('[data-mute=sound]','aria-pressed'),'false');
    await tap('[data-mute=sound]');
    await close();
    await press('new');
    await tap('[data-action=scenario][data-id="0"]');
    await press('rulers');
    await tap('[data-ruler="曹操"]');
    await press('start');
    await tap('.play-menu summary');
    await shot('world-menu');
    await tap('.play-menu [data-guide=true]');
    await shot('advisor');
    await tap('[data-jump]');
    await page.locator('[data-panel=food][open]').waitFor();
    await page.evaluate(()=>window.bayeBack());
    await page.locator('.world-map-dialog[open]').waitFor({state:'detached'});
    assert.equal(await page.locator('.jw-sky canvas').count(),0);
    // WebView receives onPause before visibilitychange on some devices.
    await page.evaluate(()=>{window.bayeSuspend();window.bayeSuspend()});
    const previous=await page.evaluate(async()=>{
      const {readCheckpoint,checkpoint}=await import('/src/game/SaveStore.js');
      const {state}=readCheckpoint(),old=state.cities[0].money;
      state.cities[0].money+=10;
      checkpoint(state);
      return old;
    });
    await page.reload();await title();
    await press('open-saves');
    await tap('.rq-recovery summary');
    assert.equal(await page.locator('[data-action=restore-checkpoint]').count(),2);
    await page.locator('[data-action=restore-checkpoint]').last().tap();
    await press('confirm-save-action');
    await page.locator('.play-menu summary').waitFor();
    assert.equal(await page.evaluate(async()=>{
      window.bayeSuspend();const {readCheckpoint}=await import('/src/game/SaveStore.js');
      return readCheckpoint().state.cities[0].money;
    }),previous);
    // Damage a generation while on the title page. A normal pagehide during
    // active play intentionally flushes a fresh, healthy checkpoint.
    await page.reload();await title();
    await page.evaluate(()=>{
      const keys=[0,1].map(i=>'sanguo-baye2-auto-'+i);
      const newest=keys.sort((a,b)=>JSON.parse(localStorage[b]).savedAt-JSON.parse(localStorage[a]).savedAt)[0];
      const parsed=JSON.parse(localStorage[newest]);
      parsed.state.cities[0].money+=700;
      localStorage[newest]=JSON.stringify(parsed);
    });
    await page.reload();await title();await press('open-saves');
    await page.locator('.rq-recovery [role=alert]').waitFor();
    assert.equal(await page.locator('[data-action=restore-checkpoint]').count(),1);
    await page.locator('.rq-recovery').scrollIntoViewIfNeeded();
    await shot('fallback');
    await press('close-saves');
    await page.setViewportSize(viewport(390,844));
    await press('front-gallery');
    const cdp=await page.context().newCDPSession(page);
    const samples=[];
    const measure=async()=>{
      await cdp.send('HeapProfiler.collectGarbage');
      const {usedSize}=await cdp.send('Runtime.getHeapUsage');
      const {nodes,jsEventListeners}=await cdp.send('Memory.getDOMCounters');
      return {heapMiB:Math.round(usedSize/1048576*100)/100,nodes,listeners:jsEventListeners};
    };
    const cities=[['襄阳','襄阳'],['汉中','成都'],['建业','建业']];
    const loops=Number(process.env.LOOPS||12);
    const soak=Number(process.env.SOAK_MINUTES||0)*60000;
    const since=Date.now();
    for(let i=0;i<loops||Date.now()-since<soak;i++){
      const [region,city]=cities[i%3];
      await tap('nav [data-city="'+region+'"]');
      await tap('.front-cities [data-city="'+city+'"]');
      const start=Date.now();
      await press('front-practice');
      await page.locator('.jade-war-canvas').waitFor();
      const mountMs=Date.now()-start;
      assert.equal(await page.locator('.jade-war-canvas').count(),1);
      const ratio=await page.locator('.jade-war-canvas').evaluate(c=>c.width/c.clientWidth);
      assert.ok(ratio<=1.03,'低画质分辨率 '+ratio);
      if(i===0){
        await press('battle-more');await press('quality');await quality('full','fast');await close();
        await page.waitForFunction(()=>{const c=document.querySelector('.jade-war-canvas');return c&&c.width/c.clientWidth>1.3;});
        await page.setViewportSize(viewport(844,390));
        await press('battle-more');await shot('battle-menu-wide');
        await press('quality');await tap('[data-pane=guide]');await shot('battle-advisor');
        await page.setViewportSize(viewport(390,844));
        await page.locator('.rq-sheet[open] .rq-guide').waitFor();
        await tap('[data-pane=settings]');await quality('light','fast');await close();
        await page.waitForFunction(()=>{const c=document.querySelector('.jade-war-canvas');return c&&c.width/c.clientWidth<1.03;});
      }
      await page.evaluate(()=>{
        const frames=window.qualityFrames=[];
        const scene=document.querySelector('.battle-shell');
        let last;
        const tick=now=>{
          if(frames!==window.qualityFrames||!document.querySelector('.battle-shell'))return;
          if(last!=null)frames.push(now-last);
          last=now;
          requestAnimationFrame(tick);
        };
        if(scene)requestAnimationFrame(tick);
      });
      if(soak) {
        // Keep a live renderer across turns and exercise the projection,
        // labels and attack overlay between entries, under real wall time.
        await tap('[data-lens=danger]');
        await page.waitForTimeout(2400);
        await tap('[data-lens=tools]');
        assert.deepEqual(await page.locator('.jade-camera button').evaluateAll(buttons=>buttons.map(b=>b.dataset.lens)),
          ['plus','minus','overview','home']);
        await tap('[data-lens=plus]');
        await tap('[data-lens=minus]');
        await tap('[data-lens=overview]');
        await tap('[data-lens=home]');
        await tap('[data-lens=tools]');
        await page.waitForTimeout(2600);
        await tap('[data-lens=danger]');
        await page.waitForTimeout(3500);
      }
      // Reclaim one turn, then settle the rest using the 3× auto mode.
      if(i%3===0){
        await press('battle-auto-toggle');
        await page.waitForFunction(()=>document.querySelector('.puyang-stats>span')?.textContent.trim()!=='30/30'&&!!document.querySelector('.battle-auto-toggle.active'));
        await press('battle-auto-toggle');
      }
      await press('battle-auto-toggle');
      await page.locator('.battle-playback [data-rate="3"]').tap();
      await page.locator('.dispatch-report-footer [data-action=menu]').waitFor({timeout:300000});
      await tap('.dispatch-report-footer [data-action=menu]');
      await title();
      await press('front-gallery');
      await page.locator('.battle-gallery').waitFor();
      assert.equal(await page.locator('.jade-war-canvas').count(),0);
      const timing=await page.evaluate(()=>{
        const frames=window.qualityFrames.sort((a,b)=>a-b);
        delete window.qualityFrames;
        const p95=frames[Math.max(0,Math.ceil(frames.length*.95)-1)];
        return {frames:frames.length,p95Ms:p95==null?null:Math.round(p95*10)/10};
      });
      const metrics={city,mountMs,elapsedMs:Date.now()-since,...timing,...await measure()};
      samples.push(metrics);
      if(soak)fs.appendFileSync(out+'/samples.jsonl',JSON.stringify(metrics)+'\n');
      console.log(i+1,JSON.stringify(metrics));
    }
    await cdp.detach();
    fs.writeFileSync(out+'/cycles.json',JSON.stringify(samples,null,2)+'\n');
    const baseline=samples[2],tail=samples.at(-1);
    if(samples.length>=6){
      assert.ok(tail.heapMiB-baseline.heapMiB<14,'堆增长 '+JSON.stringify(samples));
      assert.ok(tail.nodes-baseline.nodes<1200,'节点残留 '+JSON.stringify(samples));
      assert.ok(tail.listeners-baseline.listeners<120,'监听器残留 '+JSON.stringify(samples));
    }
    assert.deepEqual(errors,[]);
    console.log('触控、分档音画、初阵、自动恢复、中断回退、横竖切换及连续演练通过');
  }catch(error){
    await page.screenshot({path:out+'/failed.png'});
    console.error(errors,await page.locator('body').innerText().then(v=>v.slice(0,190)));
    throw error;
  }finally{await page.context().close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{await exercise(browser);}finally{await browser.close();}
  console.log('浏览器与性能采样会话已关闭');
})().catch(e=>{console.error(e);process.exitCode=1;});
