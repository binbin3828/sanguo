// Isolated browser checkpoints. Use GAME_URL and NODE_PATH as for smoke-baye2-map.cjs.
const assert = require('node:assert/strict');
const {mkdirSync} = require('node:fs');
const {chromium} = require('playwright');
const output = process.env.SCREEN || 'test-results/round63/art';
mkdirSync(output,{recursive:true});

async function inspect(browser, width, height) {
  const page = await browser.newPage({viewport:{width,height}, deviceScaleFactor:1, isMobile:true, hasTouch:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status()>=400) errors.push(r.url()); });
  page.setDefaultTimeout(6500);
  const tap = s => page.locator(s+':visible').first().tap();
  const menu = id => tap('[data-action=open-command][data-id="'+id+'"]');
  const back = () => page.evaluate(()=>window.bayeBack());
  const shot = async name => {
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:output+'/'+width+'-'+name+'.png', animations:'disabled'});
  };
  try {
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
    await page.evaluate(async () => {
      const {GameModel} = await import('/src/game/GameModel.js');
      const {loadCatalog} = await import('/src/game/GameData.js');
      const {checkpoint} = await import('/src/game/SaveStore.js');
      const game = new GameModel(await loadCatalog(),2,'孙权',53);
      if (!checkpoint(game.state)) throw Error('未创建隔离测试局');
    });
    await page.reload();
    await tap('[data-action=load-slot][data-slot="0"]');
    await page.locator('.map-city.selected[data-city="建业"]').waitFor();
    assert.equal(await page.locator('.map-city').count(),38);
    assert.equal(await page.locator('.jw-mark.hostile:visible').count(),0);
    assert.equal(await page.locator('.jw-mark.ours:visible').count(),1);
    assert.equal(await page.locator('.jw-mark.neutral:visible').count(),4);
    await shot('map');
    await tap('.jw-layers'); await tap('button[data-layer=ties]');
    assert.equal(await page.locator('.jw-mark:visible').count(),38);
    await tap('.jw-layers'); await tap('button[data-layer=realm]');
    await tap('.play-city-main'); await shot('city'); await back();
    for (const [group,art] of Object.entries({domestic:'harvest',personnel:'scholar',military:'commander',diplomacy:'treaty'})) {
      await menu(group);
      const view = await page.locator('.edict-book').evaluate(async el => {
        const header=el.querySelector('header');
        const banner=getComputedStyle(header,'::before').backgroundImage;
        const icons=[...el.querySelectorAll('.edict-action .edict-art')].map(i=>getComputedStyle(i).backgroundImage);
        for (const css of new Set([banner,...icons])) {
          const img=new Image();
          img.src=css.match(/url\("([^"]+)"\)/)[1];
          await img.decode();
        }
        const b=header.getBoundingClientRect(), nav=header.querySelector('nav').getBoundingClientRect();
        const actions=el.querySelector('.edict-actions');
        return {hidden:actions.scrollHeight-actions.clientHeight,banner, icons:icons.length, fits:nav.top>=b.top-1 && nav.bottom<=b.bottom+1 && nav.right<=b.right,
          overflow:[...el.querySelectorAll('.edict-actions,.edict-action,.cp-switch,.edict-resources,footer,footer button')]
            .filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.textContent)};
      });
      assert.ok(view.banner.includes('/'+art+'.webp') && view.fits,JSON.stringify(view));
      assert.equal(view.icons,{domestic:7,personnel:7,military:8,diplomacy:10}[group]);
      assert.deepEqual(view.overflow,[]);
      if (width===390 && height===844) assert.equal(view.hidden,0,group+' 未在标准竖屏完整显示');
      await shot(group);
      if (group==='domestic') {
        await tap('[data-action=menu-order][data-id=farm]'); await shot('farm'); await back();
      }
      await back();
    }
    for(const id of ['world','intel']) {await menu(id); await shot(id); await back();}
    await tap('[data-action=month]'); await shot('month'); await back();
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height+' 图层、画卷解码、图标、选城和各菜单通过');
  } finally { await page.close(); }
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    for (const dims of [[390,844],[320,568],[360,740],[430,932],[568,320],[844,390],[768,1024]]) await inspect(browser,...dims);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
