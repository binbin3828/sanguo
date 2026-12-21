// Use actual officers, armies and siege maps. Stage adjacent troops to test casts
// and restored state without relying on the enemy taking a specific route.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const cases=[
  ['关羽','crescent',320,'击退一格'],
  ['张飞','longRoar',360,'震慑一轮'],
  ['吕布','peerless',430,'共 2 队'],
  ['黄忠','eagleEye',320,'无视地形'],
  ['张辽','loneHunt',360,'孤军重创'],
  ['马超','ironRide',430,'冲锋 3 格']
];
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  for(const [name,id,width,note] of cases){
    if(process.env.ONLY && !process.env.ONLY.includes(id))continue;
    const page=await browser.newPage({viewport:{width,height:Math.round(width*2)},isMobile:true,hasTouch:true});
    page.setDefaultTimeout(12000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/特效中断|交互失败/.test(m.text()))errors.push(m.text())});
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
    const scene=await page.evaluate(async({name,id})=>{
      const {loadCatalog}=await import('/src/game/GameData.js');
      const {GameModel}=await import('/src/game/GameModel.js');
      const {checkpoint}=await import('/src/game/SaveStore.js');
      const {tileAt,skillError}=await import('/src/game/BattleCore.js');
      const data=await loadCatalog();
      for(const scenario of [2,1,0,3]){
        const sample=new GameModel(data,scenario,data.scenarios[scenario].rulers[0],9937);
        const origin=sample.cities.find(c=>sample.generals(c.id).some(p=>p.name===name));
        if(!origin)continue;
        const g=new GameModel(data,scenario,origin.owner,9937);
        const city=g.city(origin.id);
        const target=g.expeditionTargets(city).find(c=>c.owner && g.battleDefenders(c).length>=2 && c.food);
        if(!target)continue;
        const hero=g.generals(city.id).find(p=>p.name===name);
        hero.level=12;
        hero.troops=1500;
        for(const p of g.battleDefenders(target))p.level=12;
        g.openAttackBattle(city,target,[hero],500,0);
        const b=g.battle;
        const [a,d,f]=b.units;
        if(a.resolve!==28)throw Error(name+'未获得战法');
        a.resolve=100;
        if(id==='ironRide'){a.moveDistance=3;a.moved=true}
        const [n,m]=[d,f].map(u=>u.troops=u.initialTroops=Math.min(2500,g.maxTroops(g.battleGeneral(u))));
        const area=id==='peerless'||id==='longRoar';
        const ground=(x,y)=>['plain','mountain','forest','grass','village'].includes(tileAt(b,x,y)) &&
          !b.units.slice(area?3:2).some(u=>Math.abs(x-u.x)+Math.abs(y-u.y)<=2);
        for(let y=3;y<b.map.height-3;y++)for(let x=3;x<b.map.width-5;x++){
          const gap=id==='eagleEye'?3:1;
          if(![0,1,2,3].every(i=>ground(x+i,y))||!ground(x,y+1))continue;
          Object.assign(a,{x,y});
          Object.assign(d,{x:x+gap,y});
          if(area)Object.assign(f,{x,y:y+1});
          if(skillError(b,a,id,d))continue;
          const forecast=g.battleStrikePreview(a,d,id);
          if(!forecast || forecast.defeated)continue;
          checkpoint(g.state);
          return {name,id,n,m,x:d.x,y:d.y,d:d.id,loss:forecast.losses,push:forecast.push,total:forecast.combinedLoss,city:target.name,
            normal:g.battleStrikePreview(a,d)?.losses};
        }
      }
      throw Error(name+'无可用场景');
    },{name,id});
    await page.reload();
    const load=()=>page.locator('[data-action="load-slot"][data-slot="0"]').tap();
    await load();
    await page.locator('.jade-viewport').waitFor();
    await page.locator('[data-action=battle-skill-open]').tap();
    await page.locator('[data-action=battle-skill-info][data-id='+id+']').tap();
    const dialog=page.locator('.battle-skill-dialog');
    assert.match(await dialog.innerText(),/战意/);
    assert.ok(await dialog.evaluate(el=>{
      const r=el.querySelector('button').getBoundingClientRect();
      return r.y>=0 && r.bottom<=el.getBoundingClientRect().bottom && r.bottom<=innerHeight;
    }),'返回按钮被遮挡');
    if(process.env.SCREEN)await page.screenshot({path:'test-results/'+id+'-info.jpg'});
    await dialog.locator('button').last().tap();
    await page.locator('[data-action=battle-skill-pick][data-id='+id+']').tap();
    await page.locator('[data-action=tile][data-x="'+scene.x+'"][data-y="'+scene.y+'"]').evaluate(el=>el.click());
    const panel=page.locator('.battle-forecast');
    assert.ok((await panel.innerText()).includes(note),name+' '+await panel.innerText());
    const comparison=panel.locator('.art-damage');
    const cells=await comparison.locator('tbody tr').evaluateAll(rows=>rows.map(r=>Array.from(r.cells,c=>c.innerText.replaceAll(',',''))));
    assert.equal(cells[1][1],String(scene.loss));
    assert.ok(cells[1][2].endsWith(String(scene.total || scene.loss)));
    if(scene.normal==null)assert.match(cells[0][1],/范围/);
    else assert.equal(cells[0][1],String(scene.normal));
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.locator('.jade-viewport').waitFor();
    if(process.env.SCREEN)await page.screenshot({path:'test-results/'+id+'-preview.jpg'});
    await page.locator('[data-action=battle-preview-confirm]').tap();
    await page.waitForFunction(()=>[0,1].some(i=>{
      const a=JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state?.battle?.units[0];
      return a?.acted && a.resolve===0;
    }));
    await page.reload();
    await load();
    const actual=await page.evaluate(async({n,m})=>{
      const {readCheckpoint}=await import('/src/game/SaveStore.js');
      const [a,d,f]=readCheckpoint().state.battle.units;
      return {loss:n-d.troops,total:n+m-d.troops-f.troops,x:d.x,y:d.y,dread:d.status.dread,resolve:a.resolve};
    },scene);
    assert.equal(actual.resolve,0);
    assert.equal(actual.loss,scene.loss);
    if(scene.total)assert.equal(actual.total,scene.total);
    if(id==='longRoar')assert.equal(actual.dread,1);
    assert.equal(actual.x,scene.push?.x??scene.x);
    assert.equal(actual.y,scene.push?.y??scene.y);
    assert.deepEqual(errors,[]);
    console.log(width,name,scene.city,id,actual.loss,actual.total);
    await page.close();
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
