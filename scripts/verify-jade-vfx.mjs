// Optional local browser regression. Requires Playwright and Chrome.
// Run from the repository root: node scripts/verify-jade-vfx.mjs [--smoke] [--no-images] [--profile]
// Small-screen captions: VFX_WIDTH=320 VFX_HEIGHT=568 node scripts/verify-jade-vfx.mjs --labels --no-images
// Optional demo sequence: VFX_SEQUENCE=1,2,3,4,5,6,38 VFX_FPS=60 (numbered JPEG frames).
// Test routes are intercepted in memory. No network, saved games or production hooks.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { SKILLS } from '../src/game/BattleCore.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = process.cwd();
const run = process.env.VFX_RUN || 'review';
assert.match(run, /^[\w.-]+$/, 'VFX_RUN must be a directory name');
const dest = resolve('test-results/jade', 'vfx-' + run);
const smoke = process.argv.includes('--smoke');
const sequence = process.env.VFX_SEQUENCE?.split(',').map(Number);
const fps = Number(process.env.VFX_FPS || 24);
assert.ok([24,30,60].includes(fps), 'VFX_FPS must be 24, 30 or 60');
const images = !sequence && !process.argv.includes('--no-images');
const profile = process.argv.includes('--profile');
const checkLabels = process.argv.includes('--labels');
const width = Number(process.env.VFX_WIDTH || 390);
const height = Number(process.env.VFX_HEIGHT || 844);
const scale = Number(process.env.VFX_SCALE || 1.55);
const dpr = Number(process.env.VFX_DPR || 2);
const mime = {'.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.html':'text/html',
  '.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml',
  '.jpg':'image/jpeg','.woff2':'font/woff2','.wav':'audio/wav','.mp3':'audio/mpeg','.xml':'application/xml'};

async function serve(route) {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
  if (!file.startsWith(root + sep) || !/^\/(?:$|src\/|styles\.css$|data\/|scripts\/battle-skill-fixtures\.mjs$)/.test(path))
    return route.abort();
  let body;
  try { body = await readFile(file); }
  catch { return route.fulfill({ status:404, body:'Missing ' + path }); }
  if (path === '/src/main.js') {
    body += '\nimport {skillFixture} from "/scripts/battle-skill-fixtures.mjs";' +
      '\nwindow.qa={ui,render,playBattleCue,GameModel,skillFixture,applyBattleImpact,positionReplaySkip};';
  }
  // Step only the effect clock in tests. Recordings also synchronize the Pixi weather.
  if (path === '/src/game/BattleEffects.js')
    body += '\nfunction requestAnimationFrame(fn){return window.qa.next?.(fn) ?? window.requestAnimationFrame(fn)}';
  if (sequence && path === '/src/jade/battle/field.js')
    body += '\nfunction requestAnimationFrame(fn){return window.requestAnimationFrame(t=>fn(window.qa?.recordTime ?? t))}';
  return route.fulfill({body, contentType:mime[extname(file)] || 'application/octet-stream'});
}

async function capture({ id, armsType, fail, quick, counter, reduced, real, profile, record, onLand, skipped, fps, checkLabels, scale }) {
  // Resolve skills through the real combat model. Keep attack damage fixed to compare
  // the different units with a consistent label, and preserve the pre-hit actors.
  const { ui, render, skillFixture, GameModel, playBattleCue } = qa;
  const side = counter ? 'enemy' : 'player';
  const { battle, source, targets } = skillFixture(armsType ? 'fire' : id, side);
  const game = Object.create(GameModel.prototype);
  game.state = {battle, cities:[], messages:[]};
  game.beginBattleEffects();
  if (armsType) {
    source.armsType = armsType;
    const range = ['弓兵','玄兵'].includes(armsType) ? 3 : armsType === '水军' && !onLand ? 2 : 1;
    targets[0].x = source.x + (counter ? -range : range);
  }
  const units = structuredClone(battle.units.filter(u => u === source || targets.includes(u) || /-(support|wing)$/.test(u.id)));
  if (units.length < targets.length+1) throw Error('Missing recipient');
  units[0].name = {步兵:'关羽',骑兵:'赵云',弓兵:'黄忠',水军:'周瑜',极兵:'吕布',玄兵:'诸葛亮'}[source.armsType];
  for (const [i,u] of units.slice(1).entries())
    u.name = u.side === side ? ['刘备','张飞','马超'][i%3] : ['夏侯惇','曹操','张辽'][i%3];
  let effect;
  if (armsType) {
    const target = targets[0];
    effect = {type:'hit',kind:counter?'counter':'attack',armsType,
      from:{x:source.x,y:source.y},to:{x:target.x,y:target.y},
      side:target.side,loss:553,after:target.troops-553,targetId:target.id,status:{}};
  } else {
    game.battleSkillForSide(source.id, id, targets[0]?.id, side, () => fail ? .999 : 0);
    [effect] = game.takeBattleEffects();
    if (!!effect?.failed !== !!fail || effect?.skillId !== id) throw Error('Unexpected result ' + JSON.stringify(effect));
  }
  // Translate the fixture as a whole to an open patch of the loaded Jiangxia map.
  // Shared hit coordinates must move just once, including multi-target skills.
  const {map} = ui.game.battle;
  const water = source.armsType === '水军' && !onLand;
  const free = new Set(water ? ['river','ford'] : ['grass','plain','road']);
  let best = -Infinity, dx, dy;
  for (let y=3;y<map.height-3;y++) for (let x=3;x<map.width-4;x++) {
    let score = -Math.hypot(x-map.width/2,y-map.height/2);
    if (Math.hypot(x-map.objective.x,y-map.objective.y) < 5) score-=20;
    for (const u of units)
      if (free.has(map.tiles[y+u.y-source.y][x+u.x-source.x])) score += 100;
    for (let r=-1;r<=1;r++) for (let c=-1;c<=3;c++)
      if (free.has(map.tiles[y+r][x+c])) score++;
    if (score>best) { best=score; dx=x-source.x; dy=y-source.y; }
  }
  const impacts = effect.impacts ?? [effect];
  for (const p of new Set([effect.from,effect.to,...units,...impacts.map(i=>i.to),...(effect.origins||[])])) {
    if (p) { p.x+=dx; p.y+=dy; }
  }
  ui.unitId = source.id;
  ui.battleAnimating = true;
  ui.battleReplay = {...ui.game.battle,units};
  if (record) {
    qa.recordTime ??= performance.now();
    ui.battleReplay.weather = battle.weather;
  }
  await render();
  const viewport = document.querySelector('.battle-viewport');
  const grid = document.querySelector('.battle-grid');
  const layer = viewport.jadeLayer;
  if (!layer) throw Error('Pixi battlefield unavailable');
  if (layer.camera.plane.degrees>45) document.querySelector('button[data-lens=rotate]').click();
  const middle = {x:(effect.from.x+effect.to.x)/2,y:(effect.from.y+effect.to.y)/2};
  layer.camera.view(middle,scale);
  layer.camera.frame([effect.from,effect.to,...impacts.map(i=>i.to)]);
  layer.redraw();
  if(checkLabels){
    const button=document.querySelector('.rq-skip');
    qa.positionReplaySkip(button);
    const map=document.querySelector('.battle-minimap-button').getBoundingClientRect();
    if(map.width && button.getBoundingClientRect().bottom>map.top)throw Error('Skip covers the minimap');
  }
  let pending, t = performance.now(), count = 0, frames = 0;
  const cpuMs = [], frameMs = [];
  let last;
  // Time only the JavaScript work that issues each frame, not GPU rasterization.
  function timed(cb, now) {
    const start = performance.now();
    cb(now);
    cpuMs.push(performance.now() - start);
    if (last != null) frameMs.push(now - last);
    last = now;
  }
  qa.next = real
    ? cb => window.requestAnimationFrame(now => timed(cb, now))
    : cb => { pending = cb; return -1; };
  const replay = playBattleCue({
    grid, viewport, effect, impacts, quick,
    onImpact() {
      count++;
      if (record) impacts.forEach(qa.applyBattleImpact);
    }
  });
  const step = framesMs => {
    const fn = pending;
    pending = null;
    t += framesMs;
    if (fn) { timed(fn, t); frames++; }
    if (!checkLabels || !count) return;
    const bounds=viewport.getBoundingClientRect();
    const visible=selector=>Array.from(document.querySelectorAll(selector))
      .filter(el=>Number(getComputedStyle(el).opacity)>.05 && el.offsetWidth && el.offsetHeight)
      .map(el=>({box:el.getBoundingClientRect(),name:el.textContent||el.className}));
    const occupied=visible('.rq-skip,.battle-minimap-button,.jade-camera,.battle-skill-title');
    for(const label of visible('.battle-effect-label')){
      const a=label.box;
      if(a.left<bounds.left-1||a.right>bounds.right+1||a.top<bounds.top-1||a.bottom>bounds.bottom+1)
        throw Error('Caption out of bounds: '+label.name);
      for(const {box:b,name} of occupied){
        if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
           Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)
          throw Error('Caption overlap: '+label.name+' / '+name);
      }
      occupied.push(label);
    }
  };
  const finish = async () => {
    if (!real) {
      for (let i=0;pending && i<2000;i++) step(1000/60);
      if (pending) throw Error('Effect did not complete in 33 simulated seconds');
    }
    await replay;
    delete qa.next;
    const transient = '.battle-effect-canvas,.battle-effect-label,.battle-skill-title,.battle-hit-impact,.battle-bow-draw';
    const leftovers = Array.from(document.querySelectorAll(transient), e => e.className);
    if (viewport.querySelector('.jade-war-canvas').style.translate) leftovers.push('camera offset');
    if (count !== 1 || layer.casting || leftovers.length)
      throw Error('Cleanup failure: ' + JSON.stringify({count, casting:layer.casting, leftovers}));
  };
  if (real) {
    await finish();
    return {real:true, elapsed:Math.round(performance.now()-t),cpuMs,frameMs};
  }
  const box=viewport.getBoundingClientRect();
  const clip={x:box.x,y:box.y,width:box.width,height:box.height};
  qa.finish=finish;
  if (record) {
    const samples=Math.ceil(60/fps);
    qa.advance=async () => {
      for (let i=0; i<samples && pending; i++) step(1000/(samples*fps));
      qa.recordTime+=1000/fps;
      await new Promise(r=>window.requestAnimationFrame(()=>r()));
      return !!pending;
    };
    return {clip};
  }
  // Simulate one severe frame drop, or advance to the actual impact callback.
  if (skipped) {
    step(0);
    step(2000);
  } else {
    while (pending && !count && frames<100) step(14);
  }
  if (!count) { await finish(); throw Error('No contact'); }
  if (!skipped) {
    for (let i=0; i<(quick?3:6); i++) step(1000/60);
  }
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
  const canvas=document.querySelector('.battle-effect-canvas');
  if (reduced && canvas) throw Error('Reduced motion did not suppress the effects canvas');
  if (!reduced && !canvas) throw Error('No effects canvas');
  let pixels=0;
  // Avoid forcing canvas readback when profiling draw submission costs.
  if (canvas && !profile) {
    const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    for(let i=3;i<data.length;i+=4) if(data[i]>16) pixels++;
  }
  return {pixels:profile ? undefined : pixels,cpuMs,targets:impacts.length,canvas:canvas && [canvas.width,canvas.height],clip};
}

async function montage(browser, rows) {
  const css = [
    'body{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin:5px;',
    'background:#102f29;color:#fff0c8;font:18px sans-serif}',
    'article{text-align:center}img{display:block;width:100%;height:260px;object-fit:cover}',
    'b{line-height:34px}'
  ].join('');
  const view=await browser.newPage({viewport:{width:1200,height:720}});
  for(let offset=0;offset<rows.length;offset+=16) {
    const cases=rows.slice(offset,offset+16);
    const cells=await Promise.all(cases.map(async ({title,idx})=>{
      const src=(await readFile(resolve(dest,idx+'.jpg'))).toString('base64');
      return '<article><img src="data:image/jpeg;base64,'+src+'"><b>'+idx+'　'+title+'</b></article>';
    }));
    await view.setContent('<style>' + css + '</style>' + cells.join(''));
    await view.screenshot({path:resolve(dest,'sheet-'+(1+offset/16)+'.jpg'),fullPage:true,quality:92});
  }
  await view.close();
}

const attacks = ['步兵','骑兵','弓兵','水军','极兵','玄兵'];
const scenarios=[
  ...attacks.map(armsType=>({armsType,title:armsType+'普攻'})),
  ...Object.entries(SKILLS).filter(([id])=>!smoke || ['fire','thunder','recon','surround'].includes(id))
    .map(([id,skill])=>({id,title:skill.name})),
  {id:'fire',title:'火攻失手',fail:true},
  {armsType:'步兵',title:'敌方反击',counter:true,quick:true},
  {id:'thunder',title:'雷暴 · 自动',quick:true},
  {id:'fire',title:'火攻 · 减少动态效果',reduced:true},
  {armsType:'骑兵',title:'骑兵 · 减少动态效果',reduced:true},
  {id:'fire',title:'火攻 · 实时',quick:true,real:true},
  {armsType:'步兵',title:'步兵 · 实时反击',quick:true,real:true,counter:true}
];
function distribution(samples) {
  const sorted=samples.slice().sort((a,b)=>a-b);
  const percentile=p=>Number((sorted[Math.floor((sorted.length-1)*p)] || 0).toFixed(2));
  return {n:sorted.length,p50:percentile(.5),p95:percentile(.95),p99:percentile(.99),max:percentile(1)};
}
if (profile) {
  for (const id of ['thunder','fire','volley','tsunami'])
    scenarios.push({id,title:SKILLS[id].name+' · 实时',real:true});
  scenarios.push({armsType:'水军',title:'水军上岸',onLand:true},
    {armsType:'极兵',title:'极兵 · 跳帧',quick:true,skipped:true},
    {id:'thunder',title:'雷暴 · 跳帧',quick:true,skipped:true});
}
const selected = sequence ? sequence.map(i => scenarios[i-1]) : scenarios;
assert.ok(selected.every(Boolean), 'Invalid VFX_SEQUENCE case number');
await mkdir(dest, {recursive:true});
const browser = await chromium.launch({
  channel:process.env.VFX_BROWSER || 'chrome', headless:true, args:['--enable-unsafe-swiftshader']
});
const errors = [];
const results = [];
try {
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,isMobile:true,hasTouch:true});
  page.on('pageerror',e=>{ errors.push(e.message); console.error(e.stack); });
  page.on('console',m=>{ if(m.type()==='error') console.warn(m.text(),m.location().url); });
  await page.route('**/*',serve);
  await page.goto('http://127.0.0.1:8282/?battleMap='+encodeURIComponent('江夏'));
  await page.waitForSelector('.jade-war-canvas',{state:'attached',timeout:30000});
  const overview=page.locator('[data-action=battle-overview-close]');
  if(await overview.isVisible())await overview.click();
  await page.evaluate(()=>document.fonts.ready);
  // playBattleCue is normally called inside the replay controller with this control mounted.
  if(checkLabels)await page.evaluate(()=>{
    const button=document.createElement('button');
    button.className='rq-skip';
    button.textContent='跳过演出 ›';
    document.body.append(button);
  });
  let frame=0;
  for (const test of selected) {
    const idx=String(scenarios.indexOf(test)+1).padStart(2,'0');
    await page.emulateMedia({reducedMotion:test.reduced?'reduce':'no-preference'});
    console.log(idx,test.title);
    const sample=await page.evaluate(capture,{...test,profile,record:!!sequence,fps,checkLabels,scale});
    if (!test.real) {
      if (images) await page.screenshot({path:resolve(dest,idx+'.jpg'),clip:sample.clip,quality:93});
      if (sequence) {
        sample.firstFrame=frame;
        for (let i=0; i<2*fps && await page.evaluate(()=>qa.advance()); i++)
          await page.screenshot({path:resolve(dest,'frame-'+String(frame++).padStart(5,'0')+'.jpg'),clip:sample.clip,quality:94});
        sample.lastFrame=frame-1;
      }
      await page.evaluate(()=>qa.finish());
    }
    results.push({...test,idx,...sample});
    if (sample.pixels===0 && !test.reduced && !test.fail) errors.push('Empty frame: '+test.title);
  }
  if (images) await montage(browser,results.filter(t=>!t.real));
  const stats = sequence ? {fps,frame} : {
    cueCpuMs:distribution(results.filter(t => !t.real).flatMap(t => t.cpuMs)),
    browserRafMs:distribution(results.filter(t => t.real).flatMap(t => t.frameMs))
  };
  console.log(stats);
  await writeFile(resolve(dest,'results.json'),JSON.stringify({width,height,scale,checkLabels,dpr,stats,results,errors},null,2));
  assert.deepEqual(errors,[]);
  console.log('Passed',results.length,'cases in',dest);
} finally {
  await browser.close();
}
