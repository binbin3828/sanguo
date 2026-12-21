// Exercise the same deterministic attack with all playback settings.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.env.GAME_URL||'http://127.0.0.1:8080/';
async function seed(pace){
  const {loadCatalog}=await import('/src/game/GameData.js');
  const {GameModel}=await import('/src/game/GameModel.js');
  const {checkpoint}=await import('/src/game/SaveStore.js');
  const {setPresentation}=await import('/src/game/Presentation.js');
  const {tileAt}=await import('/src/game/BattleCore.js');
  setPresentation({pace:['interrupt','suspend','rotate'].includes(pace)?'normal':pace});
  const game=new GameModel(await loadCatalog(),2,'刘备',6012);
  const source=game.ownedCities().find(c=>game.generals(c.id).some(g=>g.name==='赵云'));
  const target=game.expeditionTargets(source).find(c=>c.owner&&game.battleDefenders(c).length);
  const zhao=game.generals(source.id).find(g=>g.name==='赵云');
  const ally=game.generals(source.id).find(g=>g!==zhao&&g.troops);
  Object.assign(zhao,{level:20,troops:1600,armsType:'步兵'});
  game.openAttackBattle(source,target,[zhao,ally],2400,0);
  const b=game.battle,[u,a,v]=b.units;
  u.resolve=100;
  b.weather='晴';
  for(let y=3;y<b.map.height-3;y++)for(let x=3;x<b.map.width-3;x++){
    if(b.units.some(q=>q!==u&&q!==a&&q!==v&&Math.abs(q.x-x)+Math.abs(q.y-y)<=3))continue;
    const cells=[{x,y},{x,y:y+1},{x:x+1,y},{x:x+2,y}];
    if(!cells.every(p=>['plain','grass','forest','mountain'].includes(tileAt(b,p.x,p.y))))continue;
    [u,a,v].forEach((q,i)=>Object.assign(q,cells[i]));
    const plan=game.battleStrikePreview(u,v,'dragonPass');
    if(!plan?.awakening)continue;
    checkpoint(game.state);
    game.beginBattleEffects();
    game.battleSkill(u.id,'dragonPass',v.id);
    game.takeBattleEffects();
    return {x:v.x,y:v.y,expected:JSON.parse(JSON.stringify(game.battle))};
  }
  throw Error('未找到穿阵位置');
}

async function interruptMarch(browser){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/交互失败|中断|绘制失败/.test(m.text()))errors.push(m.text());});
  try{
    await page.goto(url);
    const expected=await page.evaluate(async()=>{
      const {loadCatalog}=await import('/src/game/GameData.js');
      const {GameModel}=await import('/src/game/GameModel.js');
      const {checkpoint}=await import('/src/game/SaveStore.js');
      const game=new GameModel(await loadCatalog(),0,'袁绍',6012);
      const source=game.ownedCities().find(c=>c.name==='南皮');
      const target=game.expeditionTargets(source).find(c=>c.name==='濮阳');
      game.openAttackBattle(source,target,game.generals(source.id).filter(g=>g.troops).slice(0,3),500,0);
      checkpoint(game.state);
      game.beginBattleEffects();
      game.endBattleTurn();
      const first=game.takeBattleEffects()[0];
      if(first?.type!=='move'||first.path.length<4)throw Error('首队须行军至少三格');
      return JSON.parse(JSON.stringify(game.battle));
    });
    await page.reload();
    await page.locator('[data-action=load-slot]').first().tap();
    await page.locator('.jade-war-canvas').waitFor();
    await page.locator('[data-action=battle-turn]').tap();
    const result=await page.waitForFunction(()=>{
      const layer=document.querySelector('.jade-viewport')?.jadeLayer;
      if(!layer?.marching)return false;
      document.querySelector('.rq-skip').click();
      // The skip should release the march before another animation frame is required.
      return new Promise(resolve=>setTimeout(()=>resolve({walking:layer.marching}),0));
    },null,{timeout:10000});
    assert.equal((await result.jsonValue()).walking,false);
    await page.locator('[data-action=battle-turn]:enabled').waitFor();
    const actual=await page.evaluate(async()=>{
      const {readCheckpoint}=await import('/src/game/SaveStore.js');
      window.bayeSuspend();
      const b=readCheckpoint().state.battle;
      delete b.resumeUnitId;
      return b;
    });
    assert.deepEqual(actual,expected);
    assert.deepEqual(errors,[]);
    console.log('首队行军中跳过，立即释放动画，全部敌军位置、换日、随机流及存档一致');
  }finally{await page.close();}
}

async function run(browser,pace){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(14000);
  const errors=[],loaded=new Set();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/交互失败|特效中断|动画中断|绘制失败/.test(m.text()))errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url());else if(r.url().includes('/audio/'))loaded.add(r.url().split('/').pop());});
  const tap=name=>page.locator('[data-action="'+name+'"]').first().tap();
  try{
    await page.goto(url);
    const {x,y,expected}=await page.evaluate(seed,pace);
    await page.reload();
    await tap('load-slot');
    await page.locator('.jade-war-canvas').waitFor();
    await tap('battle-skill-open');
    await page.locator('[data-action=battle-skill-pick][data-id=dragonPass]').tap();
    await page.locator('[data-action=tile][data-x="'+x+'"][data-y="'+y+'"]').evaluate(el=>el.click());
    await page.locator('.battle-forecast').waitFor();
    // Observe real Web Audio calls. The accelerated windup starts later in the same slice.
    await page.evaluate(async()=>{
      const {skillAudioCues,skillAudioSampleRate}=await import('/src/game/ShanheAudio.js');
      const [,[release],[impact]]=skillAudioCues.breakFormation;
      const log=window.skillPlayback=[];
      const proto=AudioBufferSourceNode.prototype,{start,stop}=proto,voices=new WeakSet();
      proto.start=function(...args){
        const frame=Math.round(args[1]*skillAudioSampleRate);
        if(frame>=release&&frame<=impact){
          voices.add(this);
          log.push(frame===impact?'impact':'release');
        }
        return start.apply(this,args);
      };
      proto.stop=function(...args){
        if(voices.has(this))log.push('stop');
        return stop.apply(this,args);
      };
      document.addEventListener('baye-skip',()=>log.push('skip'));
    });
    await tap('battle-preview-confirm');
    if(pace==='interrupt'||pace==='suspend'){
      await page.waitForFunction(()=>window.skillPlayback.includes('release'));
      if(pace==='interrupt')await page.locator('.rq-skip').tap();
      else await page.evaluate(()=>window.bayeSuspend());
    }else if(pace==='rotate'){
      await page.locator('.battle-retreat-caption').waitFor();
      for(const [width,height] of [[320,568],[844,390],[390,844]]){
        await page.setViewportSize({width,height});
        await page.waitForFunction(()=>{
          const button=document.querySelector('.rq-skip');
          const bar=document.querySelector('.battle-map-toolbar')?.getBoundingClientRect();
          const map=document.querySelector('.battle-minimap-button')?.getBoundingClientRect();
          if(!button||!bar||!map)return false;
          const rect=button.getBoundingClientRect();
          const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
          // The minimap has a zero rect when the whole battlefield is visible.
          return rect.height>=40 && rect.right<=bar.right && (!map.width || rect.bottom<=map.top) &&
            Math.abs(y-bar.top-bar.height/2)<1 && document.elementFromPoint(x,y)===button;
        },null,{timeout:1200});
      }
      await page.locator('.rq-skip').evaluate(button=>{button.click();button.click();});
    }else if(pace==='skip')assert.equal(await page.locator('.rq-skip').count(),0);
    await page.locator('[data-action=battle-skill-open]:enabled').waitFor();
    if(pace==='suspend')await page.evaluate(()=>window.bayeResume());
    assert.equal(await page.locator('.rq-skip').count(),0);
    const sounds=await page.evaluate(()=>window.skillPlayback);
    if(['suspend','interrupt'].includes(pace))assert.deepEqual(sounds,['release','stop','skip']);
    else if(pace==='rotate')assert.deepEqual(sounds,['release','impact','skip']);
    else assert.deepEqual(sounds,pace==='skip'?[]:['release','impact']);
    const saved=await page.evaluate(async()=>{
      window.bayeSuspend();
      const {readCheckpoint}=await import('/src/game/SaveStore.js');
      const b=readCheckpoint().state.battle;
      delete b.resumeUnitId;
      return JSON.parse(JSON.stringify(b));
    });
    assert.deepEqual(saved,expected,pace+' 演出不得修改结算、战术统计或随机流');
    assert.deepEqual(errors,[]);
    assert.ok(loaded.has('sh-skills.wav')&&[...loaded].some(t=>t.startsWith('bgm_')),'音画资源未就绪 '+JSON.stringify([...loaded]));
    console.log(pace,'穿阵演出、随机流、战果、战术记录和存档一致，音频资源数',loaded.size);
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    await interruptMarch(browser);
    for(const mode of ['interrupt','suspend','rotate','skip','fast','normal'])await run(browser,mode);
  }
  finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
