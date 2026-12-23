// Drop optional resources before first paint, then play using the flat board.
const {chromium}=require('playwright');
const {archive,mount,root}=require('./apk-mount.cjs');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-webgl']});
  const zip=archive(process.argv[2]||'dist/sanguo-2-rc1.apk');
  try{
    const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    page.setDefaultTimeout(16000);
    const errors=[],dropped=new Set();
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/交互失败|战场地形载入失败/.test(m.text()))errors.push(m.text());});
    await mount(page,zip,errors);
    await page.route(/\/(?:pixi\.min\.js|[^/]+\.(?:woff2|wav|mp3))(?:\?.*)?$/,r=>{
      if(!r.request().url().startsWith(root))return r.fallback();
      dropped.add(new URL(r.request().url()).pathname.split('/').at(-1));
      return r.fulfill({status:404,body:''});
    });
    const tap=s=>page.locator(s).first().tap();
    const act=a=>tap('[data-action="'+a+'"]');
    await page.goto(root+'index.html');
    await act('front-gallery');
    await tap('nav [data-city="襄阳"]');
    await tap('.front-cities [data-city="襄阳"]');
    await act('front-practice');
    await page.locator('.battle-viewport:not(.jade-viewport) .battle-terrain-canvas').waitFor({state:'visible'});
    await page.waitForFunction(()=>{
      const c=document.querySelector('.battle-terrain-canvas');
      if(!c||c.width<100)return false;
      const ctx=c.getContext('2d');
      return ctx.getImageData(0,0,c.width,c.height).data.some((n,i)=>i%4===3&&n>0);
    });
    await act('tactic-map');
    assert.match(await page.locator('.ft-work').innerText(),/樊堤箭塔/);
    await tap('.ft-sheet [data-close]');
    await act('battle-auto-toggle');
    await page.locator('.battle-playback [data-rate="3"]').tap();
    await page.locator('.ft-review summary').tap({timeout:300000});
    assert.equal(await page.locator('.ft-total').count(),2);
    await tap('.dispatch-report-footer [data-action=menu]');
    await act('new');await act('rulers');
    await tap('[data-ruler]');await act('start');
    await tap('.play-menu summary');await act('save');await act('save-slot');
    await page.reload();
    await act('open-saves');
    await tap('.save-slot-actions[data-slot="1"] [data-action=load-slot]');
    await page.locator('.play-menu summary').waitFor();
    console.log('主动屏蔽',Array.from(dropped));
    for(const suffix of ['.woff2','.wav','.mp3','pixi.min.js'])assert.ok([...dropped].some(n=>n.endsWith(suffix)),suffix);
    assert.deepEqual(errors,[]);
    console.log('缺少字体、音乐、音效、PixiJS，关闭 WebGL 后平面战斗、战术图、自动作战战报、正式开局及重载通过');
  }finally{await browser.close();zip.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
