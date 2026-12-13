// Check a signature art, school recovery and temporary exposure across a reload.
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
      const g=new GameModel(await loadCatalog(),2,'曹操',208);
      const city=g.ownedCities().find(c=>g.generals(c.id).some(p=>p.name==='许褚'));
      const first=g.generals(city.id).find(p=>p.name==='许褚');
      const next=g.generals(city.id).find(p=>p!==first);
      Object.assign(first,{level:20,armsType:'步兵',troops:1200,branches:{步兵:'pike'},branchMonth:208*12+1});
      Object.assign(next,{level:12,armsType:'步兵',troops:1200});
      const target=g.cities.find(c=>c.name==='江夏');
      const defender=g.generals(target.id)[0];
      Object.assign(defender,{level:20,troops:2000});
      g.openAttackBattle(city,target,[first,next],800,0);
      const b=g.battle;
      b.weather='晴';
      const [u,a]=b.units;
      for(const ally of [u,a])ally.armsType='步兵';
      const v=b.units.find(p=>p.personId===defender.id);
      u.mp-=14;
      for(let y=4;y<b.map.height-4;y++)for(let x=4;x<b.map.width-4;x++){
        if(b.units.some(p=>p!==v && p.side==='enemy' && Math.abs(x-p.x)+Math.abs(y-p.y)<=4))continue;
        const cells=[{x,y},{x:x+1,y:y-1},{x:x+1,y}];
        if(cells.some(p=>!['grass','plain','forest','mountain'].includes(tileAt(b,p.x,p.y))))continue;
        [u,a,v].forEach((unit,i)=>Object.assign(unit,cells[i]));
        u.resolve=100;
        const plan=g.battleStrikePreview(u,v,'tigerFury');
        if(!plan?.awakening || plan.defeated)continue;
        checkpoint(g.state);
        return {x:v.x,y:v.y,id:v.id,after:v.troops-plan.losses,mp:u.mp};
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
    await load();
    await tap('battle-skill-open');
    const art=page.locator('[data-action=battle-skill-pick][data-id=tigerFury]');
    assert.match(await art.innerText(),/断策/);
    await page.locator('[data-action=battle-skill-info][data-id=tigerFury]').tap();
    const info=page.locator('.battle-skill-dialog');
    assert.match(await info.innerText(),/已觉醒 · 断策/);
    assert.match(await info.innerText(),/长枪兵[\s\S]+列阵/);
    assert.ok(await info.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if(process.env.SCREEN)await page.screenshot({path:'test-results/fury-info-'+width+'.jpg'});
    await info.locator('[data-action=battle-skill-info-close]').tap();
    await art.tap();
    await target();
    const panel=page.locator('.battle-forecast');
    assert.match(await panel.innerText(),/裸战[\s\S]+列阵/);
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().bottom<=innerHeight));
    await tap('battle-preview-cancel');
    await target();
    if(process.env.SCREEN)await page.screenshot({path:'test-results/fury-'+width+'.jpg'});
    await tap('battle-preview-confirm');
    await page.waitForFunction(()=>[0,1].some(i=>JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state?.battle?.units[0]?.exposed));
    await page.locator('[data-action=battle-skill-open]:enabled').waitFor();
    await load();
    const saved=await page.evaluate(async id=>{
      const {readCheckpoint}=await import('/src/game/SaveStore.js');
      const b=readCheckpoint().state.battle, u=b.units[0];
      return [u.exposed,u.resolve,u.acted,u.mp,b.units.find(v=>v.id===id).troops,u.x,u.y];
    },scene.id);
    assert.deepEqual(saved,[true,0,true,scene.mp+10,scene.after,scene.x-1,scene.y]);
    assert.deepEqual(errors,[]);
    console.log(width,'觉醒说明、取消、预览、裸战、列阵、重载通过');
    await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
