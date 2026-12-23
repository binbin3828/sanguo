// Run against the local drill server. SCREEN optionally saves a pair of
// full-board screenshots for each approach, independent of campaign saves.
// Use --all-pairs to run every joint assault in both command orders.
const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const base=process.env.GAME_URL||'http://127.0.0.1:8080/';
const out=process.env.SCREEN;
if(out)fs.mkdirSync(out,{recursive:true});

async function visit(page,plan) {
  const {city,from,flank,w,h}=plan;
  const id=[city,from,flank].filter(Boolean).join('-');
  const errors=[],images=new Set();
  const error=e=>errors.push(e.message);
  const consoleLog=m=>{if(/交互失败|动画中断|立体战图不可用|战场画卷加载失败/.test(m.text()))errors.push(m.text());};
  const response=r=>{
    if(r.url().includes('/assets/jade/battle/')&&r.ok())images.add(r.url().split('/battle/').pop());
  };
  page.on('pageerror',error);
  page.on('console',consoleLog);
  page.on('response',response);
  try{
    await page.setViewportSize({width:w*47+16,height:h*47+322});
    await page.goto(base+'?'+new URLSearchParams({battleMap:city,from,flank:flank||''}));
    const view=page.locator('.jade-viewport'),lens=page.locator('[data-lens=terrain]');
    await lens.waitFor();
    const report=await view.evaluate(el=>{
      const state=el.jadeLayer,{map,camera}=state;
      const cells=[...el.querySelectorAll('.tile')];
      let yards=0,blocked=0;
      const issues=[];
      for(const tile of cells){
        const {x,y,marchDefense,marchCost}=tile.dataset;
        if(!x||!y)continue;
        const t=map.tiles[y][x];
        const label=tile.getAttribute('aria-label');
        if(t==='river' && !label.startsWith(map.offshore?'海域':'河流'))issues.push([x,y,label]);
        if(t==='ford' && !label.startsWith('浅滩'))issues.push([x,y,label]);
        if(t===null){
          if(!label.includes('不可通行')||marchCost)issues.push([x,y,label]);
          blocked++;
        }
        if(t==='camp'||t==='village'){
          const name=t==='camp'?'营寨':'村庄';
          if(!label.startsWith(name)||marchCost&&+marchDefense!==(t==='camp'?20:10))issues.push([x,y,label]);
          yards++;
        }
        if(marchDefense&&!label.includes('防御'+(+marchDefense>0?'+':'')+marchDefense+'%'))issues.push([x,y,label]);
      }
      const zoom=Math.min(47/62,(camera.height-8)/(map.height*62),(camera.width-8)/(map.width*62));
      camera.view(camera.middle,zoom);
      state.redraw();
      const note=document.querySelector('.battle-instruction');
      return {city:map.cityName,sources:map.fronts.map(f=>f.sourceName),total:cells.length,blocked,yards,issues,
        guide:!!state.guide,overflow:note.scrollWidth-note.clientWidth,pad:Math.min(camera.offset.x,camera.offset.y)};
    });
    assert.equal(report.city,city,id);
    assert.deepEqual(report.sources.sort(),[from,flank].filter(Boolean).sort(),id);
    assert.equal(report.total,w*h,id);
    assert.ok(report.guide&&report.blocked&&report.yards&&report.pad>=0&&report.overflow<=1,id+JSON.stringify(report));
    assert.deepEqual(report.issues,[],id);
    if(['濮阳','徐州'].includes(city))assert.ok(images.has('front-yards.png'),id+' 缺手绘图补景');
    else assert.equal([...images].filter(f=>f.startsWith('scrolls/')).length,flank?3:2,id+' 画卷数量');
    assert.ok(images.has('front-verge.png'),id+' 缺边缘');
    for(const [i,mode] of ['实战','地形'].entries()){
      if(i)await lens.tap();
      assert.equal(await lens.getAttribute('aria-pressed'),String(!!i),id);
      if(out){
        await page.waitForTimeout(185);
        await view.screenshot({path:out+'/'+id+'-'+mode+'.jpg',quality:93});
      }
    }
    await lens.tap();
    assert.equal(await lens.getAttribute('aria-pressed'),'false',id);
    if(city==='北海'){
      await page.locator('[data-action=battle-overview]').tap();
      const dialog=page.getByRole('dialog',{name:'全图态势'});
      const keys=await dialog.locator('.battle-route-picks button').allTextContents();
      const west=['望海寨','盐浦村','西湾'],east=['白沙村','石岬寨','南滩'];
      assert.deepEqual(keys,flank?[...west,...east]:[...(from==='北平'?west:east).slice(0,2),'西湾','南滩']);
      await dialog.locator('.jade-map-guide summary').tap();
      const legend=await dialog.locator('.battle-terrain-legend').innerText();
      assert.match(legend,/海域/);
      assert.doesNotMatch(legend,/河流|城门|城墙|桥梁/);
      await dialog.getByRole('button',{name:'西湾',exact:true}).tap();
      await dialog.waitFor({state:'hidden'});
    }
    assert.deepEqual(errors,[],id);
    console.log(id,report.total,report.yards,report.blocked);
  }finally{
    page.off('pageerror',error);
    page.off('console',consoleLog);
    page.off('response',response);
  }
}

(async()=>{
  const {campaignFronts}=await import('../src/game/BattleFronts.js');
  const args=process.argv.slice(2), cities=args.filter(arg=>arg!=='--all-pairs');
  for(const city of cities)assert.ok(Object.hasOwn(campaignFronts,city),'未知战场 '+city);
  const plans=[];
  for(const [city,design] of Object.entries(campaignFronts)){
    const add=(from,flank)=>plans.push({city,from,flank,
      w:flank&&!design.seaSplit?design.court[0].length*2+1:design.court[0].length,
      h:design.court.length+Math.max(design.roads[from].rows.length,design.roads[flank]?.rows.length??0)});
    if(cities.length&&!cities.includes(city))continue;
    const roads=Object.keys(design.roads);
    if(args.includes('--all-pairs')){
      for(const from of roads)for(const flank of roads)if(flank!==from)add(from,flank);
      continue;
    }
    for(const from of roads)add(from);
    const tandem={晋阳:['长安','平原'],北海:['北平','徐州'],濮阳:['南皮','邺'],徐州:['小沛','下邳'],
      洛阳:['长安','邺'],建业:['吴','庐江'],汉中:['长安','宛城'],柴桑:['庐江','豫章'],
      许昌:['濮阳','建业'],安定:['西凉','天水'],小沛:['徐州','下邳'],会稽:['建业','柴桑'],江夏:['襄阳','庐江']}[city];
    if(tandem)add(...tandem);
    if(city==='建业')add('寿春','许昌');
    if(city==='柴桑')add('会稽','豫章');
  }
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  const failures=[];
  const run=async()=>{
    const page=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:1});
    page.setDefaultTimeout(25000);
    while(plans.length){
      const task=plans.shift();
      try{await visit(page,task);}
      catch(e){failures.push([task,e.message]);console.error(task,e);}
    }
    await page.close();
  };
  try{
    await Promise.all([run(),run()]);
    assert.deepEqual(failures,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
