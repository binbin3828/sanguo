// 在隔离的浏览器存档中摆出相邻三将，通过屏幕坐标测试实际触控分派。
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
if(process.env.SCREEN)require('node:fs').mkdirSync(process.env.SCREEN,{recursive:true});
const url=process.env.GAME_URL||'http://127.0.0.1:8080/';

async function seed(){
  const {loadCatalog}=await import('/src/game/GameData.js');
  const {GameModel}=await import('/src/game/GameModel.js');
  const {checkpoint}=await import('/src/game/SaveStore.js');
  const {reachableTiles}=await import('/src/game/BattleCore.js');
  const game=new GameModel(await loadCatalog(),2,'刘备',6012);
  const src=game.ownedCities().find(c=>game.generals(c.id).length>=3&&game.expeditionTargets(c).some(t=>t.owner&&game.battleDefenders(t).length));
  const dst=game.expeditionTargets(src).find(t=>t.owner&&game.battleDefenders(t).length);
  const party=game.generals(src.id).slice(0,3);
  for(const general of party)Object.assign(general,{troops:900,armsType:'步兵'});
  game.openAttackBattle(src,dst,party,500,0);
  const b=game.battle;
  for(let y=b.map.height-6;y>=6;y--)for(let x=4;x<b.map.width-4;x++){
    if(![-1,0,1,2].every(d=>['grass','plain','camp','forest'].includes(b.map.tiles[y+d][x])))continue;
    if(b.units.slice(3).some(u=>Math.abs(u.x-x)+Math.abs(u.y-y)<4))continue;
    for(let i=0;i<3;i++)Object.assign(b.units[i],{x,y:y+i});
    if(!reachableTiles(b,b.units[0]).some(p=>p.x===x&&p.y===y-1))continue;
    checkpoint(game.state);
    return {x,y,core:b.map.objective};
  }
  throw Error('未找到三将纵排的出发位');
}

async function run(browser,width,height){
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];
  p.setDefaultTimeout(14000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/交互失败|动画中断|立体战图不可用/.test(m.text()))errors.push(m.text());});
  const view=p.locator('.jade-viewport');
  const pos=async(x,y,dy=0)=>view.evaluate((v,cell)=>{
    const c=v.jadeLayer.camera,r=v.getBoundingClientRect(),q=c.project(cell);
    if(q.x<0||q.x>v.clientWidth||q.y<0||q.y>v.clientHeight)throw Error('目标在视野外 '+JSON.stringify(q));
    return [r.left+q.x,r.top+q.y+cell.dy*c.zoom];
  },{x,y,dy});
  const tile=(x,y)=>'.tile[data-x="'+x+'"][data-y="'+y+'"]';
  const tap=async(x,y,dy)=>p.touchscreen.tap(...await pos(x,y,dy));
  try{
    await p.goto(url);
    const {x,y,core}=await p.evaluate(seed);
    await p.reload();
    await p.locator('[data-action=load-slot][data-slot="0"]').first().tap();
    await view.waitFor();
    const side=await p.locator(tile(x,y)).evaluate(t=>t.getBoundingClientRect().width);
    assert.ok(side>=39.99&&side<=46.01);
    for(const [offset,dy] of [[1,-25],[2,-25],[1,28],[0,28]]){
      await tap(x,y+offset,dy);
      await p.locator(tile(x,y+offset)+'.selected').waitFor();
    }
    if(process.env.SCREEN)await p.screenshot({path:process.env.SCREEN+'/column-'+width+'.png'});
    const [px,py]=await pos(x,y-1);
    await p.mouse.move(px,py);
    await p.mouse.down();
    await p.locator('.march-preview:visible').waitFor();
    await p.mouse.up();
    await p.locator(tile(x,y-1)+'.reachable').waitFor();
    await tap(x,y-1,-12);
    await p.waitForFunction(({x,y})=>{
      const state=document.querySelector('.jade-viewport')?.jadeLayer;
      return state&&!state.busy&&state.battle.units[0].x===x&&state.battle.units[0].y===y-1;
    },{x,y});
    assert.ok(Math.abs(await view.evaluate(v=>v.jadeLayer.camera.zoom*62)-side)<.01);
    for(const size of [{width,height},{width:844,height:390}]){
      await p.setViewportSize(size);
      await p.locator('[data-action=battle-focus-city]').first().tap();
      await p.locator(tile(core.x,core.y)+'.is-inspected').waitFor();
      const target=await pos(core.x,core.y);
      assert.ok(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('.tile')?.classList.contains('objective'),target),'城池核心被面板遮挡');
      await p.touchscreen.tap(...target);
      await p.locator(tile(core.x,core.y)+'.is-inspected').waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log(width,side.toFixed(1),'三将选取、长按、点选名牌下的行军格、跟随、横竖屏核心通过');
  }catch(e){if(process.env.SCREEN)await p.screenshot({path:process.env.SCREEN+'/touch-error.png'});console.error(errors,(await p.locator('body').innerText()).slice(0,260));throw e;}finally{await p.close();}
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{for(const size of [[320,568],[390,844],[430,932]])await run(browser,...size);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
