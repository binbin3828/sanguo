const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const out=process.env.SCREEN||'test-results/round57/touch';
fs.mkdirSync(out,{recursive:true});
async function seed([s,from,to]){
  const {loadCatalog}=await import('/src/game/GameData.js');
  const {GameModel}=await import('/src/game/GameModel.js');
  const {checkpoint}=await import('/src/game/SaveStore.js');
  const data=await loadCatalog(),i=data.names.indexOf(from),j=data.names.indexOf(to);
  const game=new GameModel(data,s,data.scenarios[s].cities[i].owner,570);
  const src=game.city(i),dst=game.city(j),party=game.battleDefenders(src).slice(0,3);
  for(const u of party){u.level=12;u.troops=1200;}
  party[0].armsType='步兵';
  for(const d of game.battleDefenders(dst))Object.assign(d,{armsType:'骑兵',troops:1200,level:12});
  dst.food=1800;
  game.openAttackBattle(src,dst,party,1500,0);
  const b=game.battle,p=b.tactics.sites[0],u=b.units[0],v=b.units.find(u=>u.side==='enemy');
  const points=[{x:p.x,y:p.y},{x:p.x-1,y:p.y}];
  // Some roads place another unit on the tile used for this forecast.
  // Swap positions so the checkpoint stays valid on every map.
  for(const [n,w] of [u,v].entries()){
    const dest=points[n];
    const occupant=b.units.find(other=>other.x===dest.x && other.y===dest.y);
    if(occupant)Object.assign(occupant,{x:w.x,y:w.y});
    Object.assign(w,dest);
  }
  GameModel.restore(game.state);
  const f=game.battleStrikePreview(u,v);
  if(!f)throw Error('no forecast');
  checkpoint(game.state);
  return {x:v.x,y:v.y,site:p,forecast:f.losses};
}
async function visible(el){
  await el.waitFor({state:'visible'});
  const b=await el.evaluate(v=>{const r=v.getBoundingClientRect();return [r.left,r.top,innerWidth-r.right,innerHeight-r.bottom,v.clientWidth-v.scrollWidth];});
  assert.ok(b.every(n=>n>=-2),el+' '+b);
}
async function run(browser,width,height,road){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  page.setDefaultTimeout(9000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/立体战图不可用|特效中断|交互失败|绘制失败|保存失败/.test(m.text()))errors.push(m.text())});
  const shot=tag=>page.screenshot({path:out+'/'+width+'-'+tag+'.png'});
  const L=s=>page.locator(s),tap=a=>L('[data-action="'+a+'"]').tap();
  try{
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
    const scene=await page.evaluate(seed,road);
    await page.reload();
    await L('[data-action=load-slot][data-slot="0"]').tap();
    await L('.jade-viewport').waitFor();
    await visible(L('.battle-map-toolbar'));
    await tap('tactic-map');
    await visible(L('.ft-sheet'));await visible(L('.ft-scroll'));
    await L('[data-arm="弓兵"]').tap();
    assert.match(await L('.ft-notes').innerText(),/弓兵 · \d+ 步耗/);
    assert.equal(await L('.ft-matrix td').count(),36);
    await shot('survey');
    await L('[data-threat]').tap();
    assert.match(await L('.ft-survey').innerText(),/不含计谋/);
    assert.ok(await L('.ft-plan circle').count()>4);
    await shot('intelligence');
    await L('[data-threat]').tap();
    await L('[data-pin]').tap();
    await L('.ft-sheet').waitFor({state:'hidden'});
    await L('[data-lens=danger]').tap();
    await visible(L('.reed-threat-key'));
    assert.ok(await L('.jade-viewport').evaluate(el=>el.jadeLayer.coverage().size>0));
    await shot('danger');
    await tap('battle-attack');
    const pos=await L('.jade-viewport').evaluate((v,p)=>{
      const pt=v.jadeLayer.camera.project(p),r=v.getBoundingClientRect();return {x:r.left+pt.x,y:r.top+pt.y};
    },scene);
    await page.touchscreen.tap(pos.x,pos.y);
    await visible(L('.battle-forecast-actions'));
    const txt=await L('.battle-forecast').innerText();
    assert.match(txt,/普攻倍率 80%/);assert.match(txt,/反击/);
    assert.ok(txt.replace(/,/g,'').includes(String(scene.forecast)));
    await shot('forecast');await tap('battle-preview-cancel');
    await tap('battle-auto-toggle');
    await page.locator('.battle-playback [data-rate="3"]').tap();
    await L('.ft-review summary').tap({timeout:300000});
    await L('.ft-review table').scrollIntoViewIfNeeded();
    // A complete roster scrolls vertically in landscape. Both ends must be
    // reachable without panning the dialog sideways.
    for(const row of ['thead tr','tbody:last-child tr:last-child','li:last-child']){
      const el=L('.ft-review '+row);
      await el.scrollIntoViewIfNeeded();
      await visible(el);
    }
    assert.equal(await L('.ft-review .ft-total').count(),2);
    assert.ok(await L('.ft-review li').count()>1);
    await shot('report');assert.deepEqual(errors,[]);
    console.log(width,road[2],scene.site.kind,txt.replaceAll('\n',' '),await L('.ft-review li').count(),'条');
  }catch(e){await shot('error');console.error(width,errors,(await L('body').innerText()).slice(-320));throw e;}
  finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    for(const args of [[320,568,[0,'宛城','襄阳']],[390,844,[3,'云南','成都']],[844,390,[1,'许昌','建业']]])await run(browser,...args);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
