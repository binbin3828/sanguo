// Run with the local campaign service, Playwright and Chrome.
const {chromium}=require('playwright');
const {mkdirSync}=require('node:fs');
const assert=require('node:assert/strict');
const output=process.env.SCREEN || 'test-results/city-atlas';
mkdirSync(output,{recursive:true});

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  const errors=[];
  try {
    for (const [width,height] of [[320,568],[360,800],[390,844],[430,932],[568,320],[844,390],[1280,800]]) {
      const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true});
      p.setDefaultTimeout(5500);
      p.on('pageerror',e=>errors.push(String(e)));
      p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status());});
      await p.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
      const tap=selector=>p.locator(selector).first().tap();
      const action=a=>tap('[data-action="'+a+'"]');
      const screenshot=async name=>{
        await p.evaluate(()=>document.fonts.ready);
        await p.screenshot({path:output+'/'+width+'-'+name+'.png'});
      };
      const checkpoint=()=>p.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        return JSON.stringify(readCheckpoint().state);
      });
      assert.deepEqual(errors,[]);
      await action('new');
      await tap('[data-action="scenario"][data-id="2"]');
      await action('rulers');
      await tap('[data-ruler="刘备"]');
      await action('start');
      await p.waitForFunction(()=>localStorage.getItem('sanguo-baye2-auto-0') || localStorage.getItem('sanguo-baye2-auto-1'));
      const initial=await checkpoint();
      await screenshot('dock');
      await tap('.ca-open');
      await p.locator('.ca-sheet[open]').waitFor();
      await screenshot('map');
      const geometry=await p.evaluate(()=>{
        const viewport=e=>{
          const r=e.getBoundingClientRect();
          return r.top>=-1 && r.left>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1;
        };
        const sheet=document.querySelector('.ca-sheet');
        const map=sheet.querySelector('.ca-map');
        const nodes=[...map.querySelectorAll('.ca-node')];
        const covered=nodes.filter(n=>{
          const r=n.getBoundingClientRect();
          return !n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
        });
        const clipped=[...sheet.querySelectorAll('header button,nav button,footer button,footer select,.ca-node span,.ca-node .ca-seal')].filter(e=>!viewport(e));
        const out=[...sheet.querySelectorAll('.ca-copy,.ca-page,.ca-detail,header,nav,footer')].filter(e=>e.scrollWidth>e.clientWidth+1);
        const intersects=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5;
        const overlaps=[];
        const labels=nodes.map(node=>[...node.children].map(e=>e.getBoundingClientRect()));
        for (const [i,rects] of labels.entries()) for(let j=0;j<i;j++) {
          if(rects.some(a=>labels[j].some(b=>intersects(a,b)))) overlaps.push([nodes[i].innerText,nodes[j].innerText]);
        }
        const title=sheet.querySelector('h2');
        if(title.offsetHeight>parseFloat(getComputedStyle(title).lineHeight)+1)out.push(title);
        return {count:nodes.length,overlaps,covered:covered.map(e=>e.innerText),clipped:clipped.map(e=>e.innerText),out:out.map(e=>e.className)};
      });
      assert.deepEqual(geometry,{count:38,overlaps:[],covered:[],clipped:[],out:[]},width+' '+JSON.stringify(geometry));
      assert.match(await p.locator('.ca-folio').innerText(),/江夏/);
      assert.match(await p.locator('.ca-yield').innerText(),/本城收益/);
      assert.match(await p.locator('.ca-outlook').innerText(),/受训|驻将/);
      const cities=await p.evaluate(async()=>{
        const {citySpecialty}=await import('/src/game/CitySpecialties.js');
        const {EXPEDITION_NEIGHBORS}=await import('/src/game/MapData.js');
        const {campaignFronts}=await import('/src/game/BattleFronts.js');
        const {marchTerrain}=await import('/src/game/MarchTerrain.js');
        return [...document.querySelectorAll('.ca-node')].map(node=>{
          const name=node.querySelector('span').textContent;
          const s=citySpecialty(name);
          const roads=EXPEDITION_NEIGHBORS[name].map(from=>{
            const road=campaignFronts[name].roads[from];
            return [from,road.name,road.tactic,marchTerrain({name:from},{name}).focus];
          });
          return {name,id:node.dataset.caCity,title:s.title,group:s.group,benefits:s.benefits,roads};
        });
      });
      const select=city=>tap('.ca-node[data-ca-city="'+city.id+'"]');
      const check=async city=>{
        assert.equal(await p.locator('.ca-detail').getAttribute('data-city'),city.id);
        assert.ok((await p.locator('.ca-folio').innerText()).includes(city.title));
        assert.deepEqual(await p.locator('.ca-yield li').allTextContents(),city.benefits);
        assert.equal(await p.locator('.ca-outlook').count(),city.name==='江夏'?1:0,city.name);
        const descriptions=await p.locator('.ca-road').allTextContents();
        assert.equal(descriptions.length,city.roads.length);
        for (const [i,parts] of city.roads.entries()) {
          assert.ok(parts.every(v=>descriptions[i].includes(v)),city.name+' '+parts.join(' '));
        }
      };
      if(width===320 || width===844) {
        for (const c of cities) {
          await select(c);
          await check(c);
        }
        assert.equal(cities.reduce((n,c)=>n+c.roads.length,0),108);
      }
      for (const group of new Set(cities.map(c=>c.group))) {
        await tap('[data-ca-group="'+group+'"]');
        const matches=cities.filter(c=>c.group===group);
        assert.equal(await p.locator('.ca-node').count(),matches.length);
        assert.equal(await p.locator('.ca-sheet select option').count(),matches.length);
        assert.equal(await p.locator('.ca-node[aria-pressed=true]').getAttribute('data-kind'),group);
      }
      await screenshot('filtered');
      if (height>width) {
        await tap('[data-ca-expand]');
        assert.equal(await p.locator('.ca-viewport').isVisible(),false);
        await screenshot('expanded');
        if(width===390) {
          const before=await p.locator('.ca-detail').getAttribute('data-city');
          await p.setViewportSize({width:height,height:width});
          assert.equal(await p.locator('.ca-viewport').isVisible(),true);
          await p.setViewportSize({width,height});
          assert.equal(await p.locator('.ca-detail').getAttribute('data-city'),before);
          assert.equal(await p.locator('.ca-viewport').isVisible(),false);
        }
        await tap('[data-ca-expand]');
        assert.equal(await p.locator('.ca-viewport').isVisible(),true);
      }
      await tap('[data-ca-group=""]');
      await tap('[data-ca-mode]');
      await screenshot('list');
      const last=cities.at(-1);
      await tap('.ca-list [data-ca-city="'+last.id+'"]');
      await check(last);
      await tap('[data-ca-step="1"]');
      await check(cities[0]);
      await tap('[data-ca-step="-1"]');
      await check(last);
      await tap('[data-ca-mode]');
      const city=cities.find(c=>c.name==='濮阳');
      await p.locator('.ca-sheet select').selectOption(city.id);
      await check(city);
      await tap('.ca-road summary');
      const link=p.locator('.ca-road[open] [data-ca-neighbor]');
      const other=await link.getAttribute('data-ca-neighbor');
      await link.scrollIntoViewIfNeeded();
      await screenshot('road');
      await link.tap();
      await check(cities.find(c=>c.id===other));
      assert.equal(await p.evaluate(()=>window.bayeBack()),true);
      await p.locator('.ca-sheet').waitFor({state:'hidden'});
      assert.equal(await checkpoint(),initial,'查阅城略不改变战局');
      await tap('.play-city-main');
      await tap('.ca-archive');
      await p.keyboard.press('Escape');
      await p.locator('.ca-sheet').waitFor({state:'hidden'});
      assert.ok(await p.locator('.ca-archive').isVisible(),'退出后应回到城池档案');
      await tap('.ca-archive');
      await select(city);
      assert.match(await p.locator('.ca-yield').innerText(),/占领收益/);
      await tap('[data-ca-locate]');
      assert.equal(await p.locator('.map-city.selected').getAttribute('data-city'),'濮阳');
      assert.equal(await p.locator('.ca-sheet[open]').count(),0);
      await tap('.ca-open');
      await check(city);
      await tap('[data-ca-close]');
      if(width===390) {
        await p.reload();
        await action('load-slot');
        await p.locator('.ca-open').waitFor();
        await tap('.ca-open');
        await select(city);
        await check(city);
      }
      assert.equal(await checkpoint(),initial,'定位与重启不改变资源或随机进度');
      await p.close();
      console.log(width+' × '+height+' 城略通过');
    }
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
