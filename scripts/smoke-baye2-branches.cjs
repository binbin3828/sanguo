// Disposable level-10 scenario fixtures. Drive the same detail and battle HUD as a campaign.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  for(const width of [320,360,430]){
   const page=await browser.newPage({viewport:{width,height:width*2},isMobile:true,hasTouch:true});
   page.setDefaultTimeout(8000);
   const errors=[];
   page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
   page.on('console',m=>{if(/交互失败|绘制失败/.test(m.text()))errors.push(m.text())});
   const tap=a=>page.locator('[data-action="'+a+'"]').first().tap();
   const shot=async stage=>{
     const overflow=await page.locator('.sheet-branch,.branch button,.branch,.sheet-branch .body,.drill-entry button,.strategy-command-dock button,.battle-detail-name,#branch-panel').evaluateAll(elements=>
       elements.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText));
     assert.deepEqual(overflow,[]);
     if(process.env.SCREEN)await page.screenshot({path:'test-results/branch-'+stage+'-'+width+'.jpg'});
   };
   await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
   const load=async()=>{
     await page.reload();
     await page.locator('[data-action=load-slot][data-slot="0"]').tap();
   };
   const officers=async()=>{
     await page.locator('[data-action=open-command][data-id=city]').tap();
     await page.locator('[data-command-group=city] [data-action=city-tab][data-id=officers]').tap();
   };
   const open=async()=>{
     await officers();
     await page.locator('[data-action=view-general]').filter({hasText:'赵云'}).tap();
   };
   try{
     await page.evaluate(async()=>{
       const {loadCatalog}=await import('/src/game/GameData.js');
       const {GameModel}=await import('/src/game/GameModel.js');
       const {checkpoint}=await import('/src/game/SaveStore.js');
       const game=new GameModel(await loadCatalog(),2,'刘备',208);
       const city=game.ownedCities()[0],z=game.generals(city.id).find(g=>g.name==='赵云');
       Object.assign(z,{level:10,troops:1500});
       checkpoint(game.state);
     });
     await load();
     await officers();
     const candidate=page.locator('.can-promote[data-action=view-general]').filter({hasText:'赵云'});
     await candidate.waitFor();
     await shot('roster');
     await candidate.tap();
     await page.locator('[data-go="tab:2"]').tap();
     await page.locator('[data-go=branch]').tap();
     assert.match(await page.locator('.sheet-branch').innerText(),/七进七出 × 神射兵[\s\S]*高望[\s\S]*12 级习得战法后生效/);
     await shot('archer');
     assert.match(await page.locator('.sheet-branch').innerText(),/神射兵/);
     assert.ok(await page.evaluate(()=>window.bayeBack()));
     assert.equal(await page.locator('[data-go=drill]').count(),0);
     // Use a separate cavalry fixture to test cavalry promotions and battle effects.
     await page.evaluate(async()=>{
       const {checkpoint,readCheckpoint}=await import('/src/game/SaveStore.js');
       const {state}=readCheckpoint();
       state.cities.flatMap(c=>c.generals).find(p=>p.name==='赵云').armsType='骑兵';
       checkpoint(state);
     });
     await load();
     await open();
     await page.locator('[data-go="tab:2"]').tap();
     await page.locator('[data-go=branch]').tap();
     await page.locator('[data-go="choose:1"]').tap();
     assert.match(await page.locator('.sheet-branch').innerText(),/轻骑兵[\s\S]*轻行/);
     await shot('cavalry');
     await page.locator('[data-go="choose:0"]').tap();
     await page.locator('[data-go=promote]').tap();
     assert.match(await page.locator('.officer-book .hero').innerText(),/重骑兵/);
     await load();
     await open();
     await page.locator('[data-go="tab:2"]').tap();
     await page.locator('[data-go=branch]').tap();
     await page.locator('[data-go="choose:1"]').tap();
     assert.equal(await page.locator('[data-go=promote]').count(),0);
     assert.match(await page.locator('.sheet-branch').innerText(),/本月已进阶/);
     const scene=await page.evaluate(async()=>{
       const {GameModel}=await import('/src/game/GameModel.js');
       const {checkpoint,readCheckpoint}=await import('/src/game/SaveStore.js');
       const {reachableTiles,tileAt}=await import('/src/game/BattleCore.js');
       const g=GameModel.restore(readCheckpoint().state);
       const city=g.ownedCities()[0],z=g.generals(city.id).find(p=>p.name==='赵云');
       const to=g.cities.find(c=>c.name==='濮阳');
       const officer=g.generals(to.id)[0];
       Object.assign(officer,{armsType:'步兵',level:10,troops:1600,branches:{步兵:'pike'},branchMonth:208*12+1});
       g.openAttackBattle(city,to,[z],800,0);
       const b=g.battle,u=b.units[0],v=b.units.find(p=>p.personId===officer.id);
       if(!v || u.branch!=='lancer'||v.branch!=='pike')throw Error('未携带进阶');
       for(let y=3;y<b.map.height-3;y++)for(let x=3;x<b.map.width-6;x++){
         if(b.units.some(p=>p!==u && p!==v && Math.abs(x-p.x)+Math.abs(y-p.y)<=5))continue;
         if([0,1,2,3].some(i=>!['plain','grass'].includes(tileAt(b,x+i,y))))continue;
         Object.assign(u,{x,y});Object.assign(v,{x:x+3,y});
         if(!reachableTiles(b,u).some(p=>p.x===x+2 && p.y===y))continue;
         g.battleAction(u.id,x+2,y);
         const preview=g.battleStrikePreview(u,v);
         if(!preview?.note.includes('重骑冲阵'))throw Error('没有直线加成');
         for(const [change,expected] of [
           [{branch:'scout'},'战场兵种进阶损坏'],
           [{chargeDir:9},'战场冲锋记录损坏']
         ]){
           const broken=structuredClone(g.state);
           Object.assign(broken.battle.units[0],change);
           let reason='';
           try{checkpoint(broken);}catch(e){reason=e.message;}
           if(reason!==expected)throw Error(`篡改 ${JSON.stringify(change)} 应报「${expected}」，实际：${reason||'未拒绝'}`);
         }
         checkpoint(g.state);
         return {x:v.x,y:v.y,loss:preview.losses,before:v.troops,id:v.id};
       }
       throw Error('找不到平地');
     });
     await load();
     await page.locator('.jade-viewport').waitFor();
     await tap('branch-info');
     assert.match(await page.locator('#branch-panel').innerText(),/转弯/);
     await shot('hint');
     assert.ok(await page.evaluate(()=>window.bayeBack()));
     assert.ok(await page.locator('#branch-panel').isHidden());
     await tap('battle-attack');
     await page.locator('[data-action=tile][data-x="'+scene.x+'"][data-y="'+scene.y+'"]').evaluate(el=>el.click());
     const panel=page.locator('.battle-forecast');
     const forecast=await panel.innerText();
     assert.match(forecast,/重骑冲阵/);
     assert.match(forecast,/长枪拒马/);
     await shot('attack');
     await tap('battle-preview-confirm');
     await page.locator('[data-action=battle-turn]:enabled').waitFor();
     await load();
     await page.locator('.jade-viewport').waitFor();
     const after=await page.evaluate(async id=>(await import('/src/game/SaveStore.js')).readCheckpoint().state.battle.units.find(u=>u.id===id).troops,scene.id);
     assert.equal(after,scene.before-scene.loss);
     assert.deepEqual(errors,[]);
     console.log(width,'预演、进阶、月限、战中恢复、篡改校验、确认攻击通过',scene,after);
   }catch(e){
     console.error(width,await page.locator('body').innerText().then(s=>s.slice(-300)),await page.locator('button:visible').evaluateAll(nodes=>nodes.slice(-14).map(b=>b.dataset.action)));
     throw e;
   }finally{await page.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
