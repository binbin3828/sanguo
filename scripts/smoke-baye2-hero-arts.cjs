// Exercise the live command tray and checkpoint, not an isolated skill renderer.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    for(const [name,width,height] of [
      ['周泰',320,568],['荀彧',390,844],['贾诩',430,932],
      ['夏侯渊',320,568],['曹仁',390,844],['鲁肃',430,932]
    ]) {
      const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(/特效中断|交互失败|绘制失败/.test(m.text()))errors.push(m.text())});
      page.setDefaultTimeout(14000);
      const shot=async tag=>{
        if(!process.env.SCREEN)return;
        fs.mkdirSync('test-results/hero-arts',{recursive:true});
        await page.screenshot({path:'test-results/hero-arts/'+name+'-'+tag+'.jpg'});
      };
      try {
        await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
        const scene=await page.evaluate(async name=>{
          const {loadCatalog}=await import('/src/game/GameData.js');
          const {GameModel}=await import('/src/game/GameModel.js');
          const {checkpoint}=await import('/src/game/SaveStore.js');
          const {tileAt}=await import('/src/game/BattleCore.js');
          const {artId,arts,awakenings}=await import('/src/game/BattleArts.js');
          const ruler=['周泰','鲁肃'].includes(name)?'孙权':'曹操';
          const game=new GameModel(await loadCatalog(),2,ruler,555);
          const home=game.ownedCities().find(c=>game.generals(c.id).some(g=>g.name===name));
          const from=game.generals(home.id),caster=from.find(g=>g.name===name),ally=from.find(g=>g!==caster && g.troops);
          const to=game.expeditionTargets(home).find(c=>c.owner && game.battleDefenders(c).length);
          Object.assign(caster,{level:20,troops:1200,experience:0});
          Object.assign(ally,{level:15,troops:1350});
          const guard=game.battleDefenders(to)[0];
          Object.assign(guard,{level:15,troops:1550});
          game.openAttackBattle(home,to,[caster,ally],400,0);
          const b=game.battle;
          const [u,a]=b.units,v=b.units.find(g=>g.side==='enemy');
          const id=artId(u),s=arts[id],t=s.target==='ally'?a:v;
          b.weather='晴';
          u.resolve=100;
          a.troops=430;
          if(s.cleanse)a.status={silence:1,ward:1};
          if(s.target==='ally')a.mp=0;
          for(let y=3;y<b.map.height-4;y++)for(let x=3;x<b.map.width-4;x++){
            const points=[{x,y},{x:x+1,y},{x:x+2,y}];
            if(points.some(p=>!['grass','plain','forest'].includes(tileAt(b,p.x,p.y))))continue;
            if(b.units.some(w=>![u,v,a].includes(w) && Math.abs(x-w.x)+Math.abs(y-w.y)<=4))continue;
            [u,a,v].forEach((w,i)=>Object.assign(w,points[i]));
            const forecast=game.battleStrikePreview(u,t,id);
            if(!forecast || forecast.defeated)continue;
            checkpoint(game.state);
            return {id,title:s.name,awakening:awakenings[id].name,targetId:t.id,x:t.x,y:t.y,
              expected:t.troops+forecast.healing-forecast.losses,guards:s.guards,cleanse:s.cleanse,condition:s.condition};
          }
          throw Error(name+' 未找到可用来路');
        },name);
        const load=async()=>{
          await page.reload();
          await page.locator('[data-action=load-slot][data-slot="0"]').tap();
          await page.locator('.jade-viewport').waitFor();
        };
        const tap=key=>page.locator('[data-action='+key+']').first().tap();
        const target=()=>page.locator('[data-action=tile][data-x="'+scene.x+'"][data-y="'+scene.y+'"]').evaluate(el=>el.click());
        await load();
        await tap('battle-skill-open');
        const pick=page.locator('[data-action=battle-skill-pick][data-id="'+scene.id+'"]');
        assert.ok((await pick.innerText()).includes(scene.title));
        await page.locator('[data-action=battle-skill-info][data-id="'+scene.id+'"]').tap();
        const info=page.locator('.battle-skill-dialog');
        assert.ok((await info.innerText()).includes('已觉醒 · '+scene.awakening));
        assert.match(await info.innerText(),/城墙阻挡/);
        assert.ok(await info.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().bottom<=innerHeight+1));
        await shot('info');
        await info.locator('[data-action=battle-skill-info-close]').tap();
        await pick.tap();
        await target();
        const panel=page.locator('.battle-forecast');
        if(scene.guards)assert.match(await panel.innerText(),/分担一半/);
        if(scene.cleanse)assert.match(await panel.innerText(),/解除异常/);
        assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await tap('battle-preview-cancel');
        await target();
        await shot('preview');
        await tap('battle-preview-confirm');
        await page.waitForFunction(()=>[0,1].some(i=>{
          const u=JSON.parse(localStorage.getItem('sanguo-baye2-auto-'+i))?.state?.battle?.units[0];
          return u?.resolve===0 && u.acted;
        }));
        await page.locator('[data-action=battle-skill-open]:enabled').waitFor();
        await load();
        const saved=await page.evaluate(async id=>{
          const {readCheckpoint}=await import('/src/game/SaveStore.js');
          const b=readCheckpoint().state.battle;
          const u=b.units[0],t=b.units.find(w=>w.id===id);
          return {resolve:u.resolve,acted:u.acted,guarding:u.guarding,troops:t.troops,status:t.status};
        },scene.targetId);
        assert.deepEqual([saved.resolve,saved.acted,saved.troops],[0,true,scene.expected]);
        if(scene.guards)assert.equal(saved.guarding,scene.targetId);
        if(scene.cleanse)assert.deepEqual(saved.status,{ward:1});
        if(scene.condition)assert.equal(saved.status[scene.condition],1);
        assert.deepEqual(errors,[]);
        console.log(width+'×'+height,name,scene.title,'觉醒、施法范围、预览取消、实战施放和重载通过');
      } catch(e) {
        console.error(name,errors);
        await shot('failure');
        throw e;
      } finally {await page.close();}
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
