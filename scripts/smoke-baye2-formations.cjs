const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try {
  const cases=[['曹操','weiBanner',320],['孙权','riverWall',430],['诸葛亮','eightGates',360],['刘备','benevolence',320],['司马懿','hawkWatch',320],['郭嘉','tenVictories',360],['郭嘉','tenVictories',430,true]];
  for(const [name,id,width,pursuit=false] of cases){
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
    const scene=await page.evaluate(async({name,id,pursuit})=>{
      const {loadCatalog}=await import('/src/game/GameData.js');
      const {GameModel}=await import('/src/game/GameModel.js');
      const {checkpoint}=await import('/src/game/SaveStore.js');
      const {normalAttackDamage,tileAt}=await import('/src/game/BattleCore.js');
      const data=await loadCatalog();
      const wei=name==='司马懿' || name==='郭嘉';
      const g=new GameModel(data,name==='郭嘉'?1:2,wei?'曹操':name==='诸葛亮'?'刘备':name,208);
      if(name==='郭嘉'){
        const p=g.ownedCities().flatMap(c=>c.generals).find(p=>p.name===name);
        Object.assign(p,{status:'active',owner:g.state.player,loyalty:90});
      }
      const city=g.ownedCities().find(c=>g.generals(c.id).some(p=>p.name===name));
      const hero=g.generals(city.id).find(p=>p.name===name);
      const friend=g.generals(city.id).find(p=>p!==hero && (id!=='tenVictories'||p.armsType==='步兵'&&!p.equipment.length));
      if(pursuit){
        // Equip the actual weapon before deployment so the stored roster and battle agree.
        const holder=g.cities.flatMap(c=>c.generals).find(p=>p.equipment.some(item=>item.name==='青龙刀'));
        const index=holder.equipment.findIndex(item=>item.name==='青龙刀');
        friend.equipment.push(...holder.equipment.splice(index,1));
      }
      const target=g.cities.find(c=>c.name==='南皮' && c.owner!==city.owner)||
        g.cities.find(c=>c.owner && c.owner!==city.owner && g.battleDefenders(c).length>1);
      hero.level=12;
      hero.troops=1800;
      friend.troops=1200;
      const reserve=id==='tenVictories'?g.generals(city.id).find(p=>p!==hero && p!==friend):null;
      if(reserve)reserve.troops=800;
      g.openAttackBattle(city,target,reserve?[hero,friend,reserve]:[hero,friend],500,0);
      const b=g.battle;
      const [u,a]=b.units,v=b.units.find(unit=>unit.side==='enemy');
      if(id==='tenVictories')v.troops=v.initialTroops=1350;
      const bonded=name==='刘备' && ['关羽','张飞'].includes(a.name);
      if(bonded && !b.log.some(entry=>entry.text.includes('桃园结义')))throw Error('缺少桃园开局战意记录');
      if(u.resolve!==(bonded?44:28))throw Error(name+'开局战意异常 '+u.resolve);
      u.resolve=100;
      if(id==='benevolence'){
        u.troops=500;a.troops=600;a.status={dread:1};
      }
      for(let y=5;y<b.map.height-4;y++)for(let x=5;x<b.map.width-5;x++){
        if(b.units.filter(p=>![u,a,v].includes(p)).some(p=>Math.abs(x-p.x)+Math.abs(y-p.y)<=6))continue;
        if((pursuit?[0,1,2,3]:[0,1,2]).some(i=>[null,'wall'].includes(tileAt(b,x+i,y))))continue;
        Object.assign(u,{x,y});
        Object.assign(a,{x:x+1,y});
        Object.assign(v,{x:x+2,y});
        const target=id==='eightGates'||id==='tenVictories'?v:u;
        const preview=g.battleStrikePreview(u,target,id);
        if(!preview)continue;
        let chase;
        if(pursuit){
          const rear=b.units.find(unit=>unit.side==='enemy' && unit!==v);
          if(!rear)throw Error('追击需要第二支敌军');
          Object.assign(rear,{x:x+3,y});
          const base=normalAttackDamage(b,a,v);
          v.troops=v.initialTroops=base+2;
          const losses=Math.min(rear.troops,Math.floor(base/2));
          if(losses>=rear.troops)throw Error('追击样本缺少足够兵力的后队');
          chase={rear:rear.id,primary:v.id,troops:rear.troops-losses,losses};
        }
        checkpoint(g.state);
        return {x:target.x,y:target.y,enemy:{x:v.x,y:v.y},total:preview.combinedHealing,friend:{x:a.x,y:a.y},chase};
      }
      throw Error('找不到合法阵心');
    },{name,id,pursuit});
    await load();
    await tap('battle-skill-open');
    await page.locator('[data-action=battle-skill-info][data-id='+id+']').tap();
    await shot('info');
    await page.locator('.battle-skill-dialog button').tap();
    await page.locator('[data-action=battle-skill-pick][data-id='+id+']').tap();
    if(['benevolence','eightGates','tenVictories'].includes(id))await tile(scene).evaluate(el=>el.click());
    const panel=page.locator('.battle-forecast');
    await panel.waitFor();
    await page.locator('.jade-viewport').waitFor();
    assert.match(await panel.innerText(),id==='benevolence'?/恢复/:id==='tenVictories'?/破绽/:/两格/);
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
      if(id==='tenVictories')assert.equal(state.cells,1);
      if(['eightGates','tenVictories','hawkWatch'].includes(id))await tile(scene.enemy).evaluate(el=>el.click());
      await tap('battle-status-info');
      const status=page.locator('#battle-status-panel');
      assert.match(await status.innerText(),/剩 2 轮/);
      const box=await status.boundingBox();
      assert.ok(box && box.y>=0 && box.x>=0 && box.x+box.width<=width);
      await shot('status');
      if(id==='tenVictories'){
        await tap('battle-status-close');
        await tile(scene.friend).evaluate(el=>el.click());
        await tap('battle-attack');
        await tile(scene.enemy).evaluate(el=>el.click());
        assert.match(await panel.innerText(),/破绽增伤已计入/);
        if(scene.chase)assert.match(await panel.innerText(),
          new RegExp('青龙刀追击[^−]*−'+scene.chase.losses.toLocaleString('zh-CN')));
        await shot('strike');
        await tap('battle-preview-confirm');
        if(scene.chase){
          await page.waitForFunction(({primary,rear,troops})=>[0,1].some(i=>{
            const battle=JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state?.battle;
            return battle?.units.find(unit=>unit.id===primary)?.troops===0 &&
              battle.units.find(unit=>unit.id===rear)?.troops===troops;
          }),scene.chase);
          await load();
          const result=await page.evaluate(async({primary,rear})=>{
            const {readCheckpoint}=await import('/src/game/SaveStore.js');
            const b=readCheckpoint().state.battle;
            return {primary:b.units.find(unit=>unit.id===primary).troops,
              rear:b.units.find(unit=>unit.id===rear).troops,mark:!!b.formations?.some(field=>field.id==='tenVictories'),
              pursuits:b.log.filter(record=>/青龙刀追击/.test(record.text)).length};
          },scene.chase);
          assert.deepEqual(result,{primary:0,rear:scene.chase.troops,mark:false,pursuits:1});
        } else {
          await page.waitForFunction(()=>[0,1].some(i=>JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state?.battle?.formations?.[0]?.charges===1));
          await load();
          await tile(scene.enemy).evaluate(el=>el.click());
          await tap('battle-status-info');
          assert.match(await status.innerText(),/剩 2 轮、1 次/);
          await shot('remaining');
        }
      }
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log(name,width,id,state.cells,scene.total);
    await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
