// A real 208 battle with a primed enemy watch, outside the normal turn order.
// A click on the first valid target must still go through the risk preview.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  for(const width of [320,430]){
    const page=await browser.newPage({viewport:{width,height:width*2},isMobile:true,hasTouch:true});
    page.setDefaultTimeout(11000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/特效中断|交互失败|绘制失败/.test(m.text()))errors.push(m.text())});
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
    const scene=await page.evaluate(async()=>{
      const {loadCatalog}=await import('/src/game/GameData.js');
      const {GameModel}=await import('/src/game/GameModel.js');
      const {checkpoint}=await import('/src/game/SaveStore.js');
      const {tileAt}=await import('/src/game/BattleCore.js');
      const g=new GameModel(await loadCatalog(),2,'刘备',208);
      const city=g.ownedCities().find(c=>g.generals(c.id).length>1);
      const [first,next]=g.generals(city.id);
      Object.assign(first,{level:12,armsType:'步兵',troops:1500});
      Object.assign(next,{level:12,armsType:'步兵',troops:1500});
      const target=g.cities.find(c=>c.name==='濮阳');
      const strategist=g.generals(target.id).find(u=>u.name==='司马懿');
      Object.assign(strategist,{level:12,troops:1800});
      g.openAttackBattle(city,target,[first,next],800,0);
      const b=g.battle;
      b.weather='晴';
      const [u,a]=b.units;
      for(const ally of [u,a])ally.armsType='步兵';
      const v=b.units.find(p=>p.name==='司马懿');
      v.resolve=100;
      for(let y=4;y<b.map.height-4;y++)for(let x=4;x<b.map.width-4;x++){
        if(b.units.some(p=>p!==v && p.side==='enemy' && Math.abs(x-p.x)+Math.abs(y-p.y)<=4))continue;
        const cells=[{x,y},{x:x+1,y:y-1},{x:x+1,y}];
        if(cells.some(p=>!['grass','plain','forest','mountain'].includes(tileAt(b,p.x,p.y))))continue;
        [u,a,v].forEach((unit,i)=>Object.assign(unit,cells[i]));
        const nextFire=g.battleStrikePreview(a,v,'fire');
        if(!g.battleStrikePreview(u,v,'fire') || !nextFire?.losses)continue;
        g.battleSkillForSide(v.id,'hawkWatch',v.id,'enemy');
        if(!g.battleStrikePreview(u,v,'fire').countered)throw Error('首计未被阻断');
        checkpoint(g.state);
        return {x:v.x,y:v.y,id:v.id,troops:v.troops,mp:u.mp,secondMp:a.mp,loss:nextFire.losses};
      }
      throw Error('找不到可用地形');
    });
    const tap=key=>page.locator('[data-action='+key+']').first().tap();
    const target=()=>page.locator('[data-action=tile][data-x="'+scene.x+'"][data-y="'+scene.y+'"]').evaluate(el=>el.click());
    const load=async()=>{
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await page.locator('.jade-viewport').waitFor();
    };
    const fire=page.locator('[data-action=battle-skill-pick][data-id=fire]');
    const panel=page.locator('.battle-forecast');
    await load();
    await tap('battle-skill-open');
    assert.match(await fire.innerText(),/会被反制/);
    await fire.tap();
    await target();
    const risk=await panel.innerText();
    assert.match(risk,/必被反制/);
    assert.match(risk,/15/);
    assert.doesNotMatch(risk,/成功率|损失/);
    await tap('battle-preview-cancel');
    await target();
    assert.match(await panel.innerText(),/耗计破阵/);
    if(process.env.SCREEN)await page.screenshot({path:'test-results/watch-'+width+'.jpg'});
    await tap('battle-preview-confirm');
    await page.waitForFunction(()=>[0,1].some(i=>JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state?.battle?.units[0]?.acted),null,{timeout:5200}).catch(async e=>{
      console.log(errors,await page.evaluate(()=>[document.body.innerText.slice(-250),...[0,1].map(i=>{
        const b=JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state?.battle;
        return [b?.units[0]?.mp,b?.units[0]?.acted,b?.formations?.length];
      })]));
      throw e;
    });
    await page.locator('[data-action=battle-skill-open]:enabled').waitFor();
    await load();
    const saved=await page.evaluate(async id=>{
      const {readCheckpoint}=await import('/src/game/SaveStore.js');
      const b=readCheckpoint().state.battle;
      return [b.formations?.length||0,b.units[0].acted,b.units[0].mp,b.units.find(u=>u.id===id).troops];
    },scene.id);
    assert.deepEqual(saved,[0,true,scene.mp-15,scene.troops]);
    await tap('battle-skill-open');
    assert.doesNotMatch(await fire.innerText(),/反制/);
    await fire.tap();
    await target();
    const recovered=await panel.innerText();
    assert.doesNotMatch(recovered,/反制|成功率/);
    assert.match(recovered,/谋攻\d+ 对 谋防\d+/);
    assert.ok(recovered.includes(scene.loss.toLocaleString('zh-CN')+' 兵'),recovered);
    await tap('battle-preview-confirm');
    const result=await page.evaluate(async id=>{
      window.bayeSuspend();
      const {readCheckpoint}=await import('/src/game/SaveStore.js');
      const b=readCheckpoint().state.battle;
      return [b.units[1].acted,b.units[1].mp,b.units.find(u=>u.id===id).troops];
    },scene.id);
    assert.deepEqual(result,[true,scene.secondMp-15,scene.troops-scene.loss]);
    assert.deepEqual(errors,[]);
    console.log(width,'首计预警、取消、破阵、重载、次计恢复通过');
    await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
