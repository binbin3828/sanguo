const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try {
  const cases=[['曹操','weiBanner',320],['孙权','riverWall',430],['诸葛亮','eightGates',360],['刘备','benevolence',320]];
  for(const [name,id,width] of cases){
    if(process.env.ONLY && !process.env.ONLY.includes(id))continue;
    const page=await browser.newPage({viewport:{width,height:width*2},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/特效中断|交互失败|绘制失败/.test(m.text()))errors.push(m.text())});
    page.setDefaultTimeout(12000);
    const tap=action=>page.locator('[data-action='+action+']').first().tap();
    const load=async()=>{
      await page.reload();
      await page.locator('[data-action=load-slot][data-slot="0"]').tap();
      await page.locator('.jade-viewport').waitFor();
    };
    const shot=async phase=>{await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));if(process.env.SCREEN)await page.screenshot({path:'test-results/'+id+'-'+phase+'.jpg'})};
    const tile=pos=>page.locator('[data-action=tile][data-x="'+pos.x+'"][data-y="'+pos.y+'"]');
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
    const scene=await page.evaluate(async({name,id})=>{
      const {loadCatalog}=await import('/src/game/GameData.js');
      const {GameModel}=await import('/src/game/GameModel.js');
      const {checkpoint}=await import('/src/game/SaveStore.js');
      const {tileAt}=await import('/src/game/BattleCore.js');
      const data=await loadCatalog();
      const g=new GameModel(data,2,name==='诸葛亮'?'刘备':name,208);
      const city=g.ownedCities().find(c=>g.generals(c.id).some(p=>p.name===name));
      const hero=g.generals(city.id).find(p=>p.name===name);
      const friend=g.generals(city.id).find(p=>p!==hero);
      const target=g.cities.find(c=>c.name==='南皮' && c.owner!==city.owner)||
        g.cities.find(c=>c.owner && c.owner!==city.owner && g.battleDefenders(c).length>1);
      hero.level=12;
      hero.troops=1800;
      friend.troops=1200;
      g.openAttackBattle(city,target,[hero,friend],500,0);
      const b=g.battle;
      const [u,a,v]=b.units;
      if(u.resolve!==28)throw Error(name+'无战法');
      u.resolve=100;
      if(id==='benevolence'){
        u.troops=500;a.troops=600;a.status={dread:1};
      }
      for(let y=5;y<b.map.height-4;y++)for(let x=5;x<b.map.width-5;x++){
        if(b.units.slice(3).some(p=>Math.abs(x-p.x)+Math.abs(y-p.y)<=6))continue;
        if([0,1,2].some(i=>[null,'wall'].includes(tileAt(b,x+i,y))))continue;
        Object.assign(u,{x,y});
        Object.assign(a,{x:x+1,y});
        Object.assign(v,{x:x+2,y});
        const target=id==='eightGates'?v:u;
        const preview=g.battleStrikePreview(u,target,id);
        if(!preview)continue;
        checkpoint(g.state);
        return {x:target.x,y:target.y,total:preview.combinedHealing};
      }
      throw Error('找不到合法阵心');
    },{name,id});
    await load();
    await tap('battle-skill-open');
    await page.locator('[data-action=battle-skill-info][data-id='+id+']').tap();
    await shot('info');
    await page.locator('.battle-skill-dialog button').tap();
    await page.locator('[data-action=battle-skill-pick][data-id='+id+']').tap();
    if(id==='benevolence'||id==='eightGates')await tile(scene).evaluate(el=>el.click());
    const panel=page.locator('.battle-forecast');
    await panel.waitFor();
    await page.locator('.jade-viewport').waitFor();
    assert.match(await panel.innerText(),id==='benevolence'?/恢复/:/两格/);
    if(id!=='benevolence')assert.equal(await page.locator('[data-field-preview]').count(),1);
    await shot('preview');
    await tap('battle-preview-confirm');
    await page.waitForFunction(()=>[0,1].some(i=>JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state?.battle?.units[0]?.resolve===0));
    await load();
    const state=await page.evaluate(async()=>{
      const {readCheckpoint}=await import('/src/game/SaveStore.js');
      const {fieldCells}=await import('/src/game/Formations.js');
      const b=readCheckpoint().state.battle;
      const f=b.formations?.[0];
      return {id:f?.id,rounds:f?.rounds,cells:f?fieldCells(b,f).length:0,
        healed:b.units[0].troops+b.units[1].troops-1100,dread:b.units[1].status.dread};
    });
    if(id==='benevolence'){
      assert.equal(state.healed,scene.total);
      assert.equal(state.dread,undefined);
    }else{
      assert.equal(state.id,id);
      assert.equal(state.rounds,2);
      assert.equal(await page.locator('.field-friendly').count(),state.cells);
      if(id==='eightGates')await tile(scene).evaluate(el=>el.click());
      await tap('battle-status-info');
      const status=page.locator('#battle-status-panel');
      assert.match(await status.innerText(),/剩 2 轮/);
      const box=await status.boundingBox();
      assert.ok(box && box.y>=0 && box.x>=0 && box.x+box.width<=width);
      await shot('status');
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log(name,width,id,state.cells,scene.total);
    await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
