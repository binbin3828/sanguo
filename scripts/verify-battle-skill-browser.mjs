// Run from the project root with a local Chrome/Chromium and ffmpeg.
// OUTPUT_DIR receives an HTML gallery, one screenshot and one short clip per skill.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { SKILLS } from '../src/game/BattleCore.js';
import { skillAudioCues, skillAudioSampleRate } from '../src/game/BattleSkillAudio.js';
import { browserAudioCapture, clipWithAudio, peakForCue } from './battle-skill-audio-capture.mjs';

const root = resolve('.');
const output = resolve(process.env.OUTPUT_DIR || join(tmpdir(), 'sanguo-skill-review'));
const chromePath = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profile = await mkdtemp(join(tmpdir(), 'sanguo-skills-chrome-'));
await mkdir(output, { recursive: true });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

const hook = `
import { skillFixture } from '/scripts/battle-skill-fixtures.mjs';
import { soundEffectsEnabled as soundOn, prepareBattleSkillAudio } from '/src/game/InterfaceAudio.js?v=20261211-skill-wagang-heal';
window.skillQa = {
  async setup(id, side = 'player', roll = 0, dense = false) {
    stopAutoBattle();
    this.frames = [];
    this.casts = [];
    this.fixture = skillFixture(id, side);
    const { battle, source, targets } = this.fixture;
    if (dense) {
      for (const side of ['player','enemy']) {
        for (let y = 0; y < battle.map.height && battle.units.filter(unit => unit.side === side).length < 10; y++) {
          for (let x = 0; x < battle.map.width && battle.units.filter(unit => unit.side === side).length < 10; x++) {
            if (battle.units.some(unit => unit.x === x && unit.y === y)) continue;
            const id = side + '-extra-' + x + '-' + y;
            battle.units.push({ ...source, id, personId:id, x,y, side, specialty:'', status:{}, acted:true });
          }
        }
      }
    }
    const game = new GameModel(ui.catalog, 0, '孔融');
    game.state.battle = battle;
    const take = game.takeBattleEffects.bind(game);
    game.takeBattleEffects = () => {
      const effects = take();
      this.casts.push(...effects.filter(effect => effect.type === 'cast'));
      return effects;
    };
    if (side === 'player') {
      game.battleSkill = (unitId, skillId, targetId = null) => game.battleSkillForSide(unitId, skillId, targetId, side, () => roll);
    }
    Object.assign(ui, {
      game, screen:'battle', battleReplay:null, battleAnimating:false, battlePreview:null, battleSkillId:null,
      battleMode:'move', unitId:source.id, battleInspectId:null, battleInspectTile:null, battleViewport:null,
      battleFocus:source, battleLogOpen:false, battleMoreOpen:false, retreatConfirm:false, report:null
    });
    await render();
    await document.fonts.ready;
    if (soundOn() && !await prepareBattleSkillAudio()) throw new Error('Skill audio sprite did not load');
    return { target:targets[0] ? { x:targets[0].x, y:targets[0].y } : null, side };
  },
  measure() {
    let previous, index=0;
    this.measuring = true;
    this.peak = { pixels:0, at:0 };
    this.contact = null;
    const sampler = document.createElement('canvas');
    sampler.width=160; sampler.height=100;
    const ctx=sampler.getContext('2d',{willReadFrequently:true});
    const tick = now => {
      if (previous != null && ui.battleAnimating) this.frames.push(now - previous);
      previous = now;
      const actor = ui.battleReplay?.units.find(unit=>unit.id===this.fixture.source.id);
      if (actor?.acted) this.contact = { mp:actor.mp, acted:actor.acted };
      if (++index % 3 === 0 && ui.battleAnimating) {
        const effectCanvas=document.querySelector('.battle-effect-canvas');
        if (effectCanvas) {
          ctx.clearRect(0,0,160,100);
          ctx.drawImage(effectCanvas,0,0,160,100);
          const rgba=ctx.getImageData(0,0,160,100).data;
          let pixels=0;
          for(let i=3;i<rgba.length;i+=4) if(rgba[i]>21) pixels++;
          if(pixels>this.peak.pixels)this.peak={pixels,at:Date.now()/1000};
        }
      }
      if (this.measuring) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  },
  finishMeasure() { this.measuring = false; return { frames:this.frames, peak:this.peak, contact:this.contact }; },
  snapshot() {
    return {
      busy:ui.battleAnimating, mp:this.fixture.source.mp, acted:this.fixture.source.acted,
      targets:this.fixture.targets.map(({id,status,troops})=>({id,status,troops})),
      art:document.querySelectorAll('.battle-effect-canvas').length,
      effects:document.querySelectorAll('.battle-effect-label,.battle-skill-title').length,
      statuses:Array.from(document.querySelectorAll('[data-battle-state]'), el => el.dataset.battleState),
      turn:ui.game.battle?.turn, totalUnits:ui.game.battle?.units.length, ended:!ui.game.battle,
      logs:ui.game.battle?.log?.map(entry => entry.text) || [], sound:soundOn()
    };
  },
  castEnemy(id, roll = 0) {
    const { source, targets } = this.fixture;
    return startBattleEffects(() => ui.game.battleSkillForSide(source.id, id, targets[0]?.id, 'enemy', () => roll));
  },
  async reload() {
    const ids = this.fixture.targets.map(unit => unit.id);
    ui.game = GameModel.restore(ui.game.state, ui.catalog);
    this.fixture.battle = ui.game.battle;
    this.fixture.targets = ids.map(id => ui.game.battle.units.find(unit=>unit.id===id));
    await render();
  },
  async autoplayReady() {
    const { source, targets, battle } = this.fixture;
    source.troops = 350;
    source.specialty = '雷暴';
    battle.turnLimit = 30;
    for(const unit of battle.units) if(unit.id !== source.id)unit.acted = true;
    targets.forEach(unit=>{ unit.troops=2700; });
    await render();
  },
  async nextCaster() {
    const {battle, targets} = this.fixture;
    const next = battle.units.find(unit=>unit.id==='player-reserve');
    next.specialty = '定身';
    next.x = targets[0].x;
    next.y = targets[0].y - 1;
    // Keep one unit ready so the game's automatic phase change cannot consume the new state before inspection.
    battle.units.push({ ...next, id:'player-observer', personId:'observer', x:2, y:4, specialty:'', status:{}, acted:false });
    ui.unitId = next.id;
    ui.battleFocus = next;
    await render();
    return { x:targets[0].x, y:targets[0].y };
  },
  victoryReady() {
    const { battle, source, targets } = this.fixture;
    const origin = ui.game.ownedCities()[0];
    source.personId = origin.generals.find(unit=>unit.owner===ui.game.player).id;
    battle.fromId = origin.id;
    battle.units = battle.units.filter(unit => unit.side==='player' || unit===targets[0]);
  },
  day(keep, condition) {
    const { battle } = this.fixture;
    for (const unit of battle.units) {
      if (unit.side === 'enemy') unit.acted = true;
      if (unit.status?.[condition]) unit.intelligence = keep !== (condition === 'ward') ? 0 : 120;
    }
    return startBattleEffects(() => ui.game.endBattleTurn(), { resetSelection:true });
  }
};
`;
const types = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css',
  '.xml':'application/xml', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp',
  '.ogg':'audio/ogg', '.mp3':'audio/mpeg', '.wav':'audio/wav', '.woff2':'font/woff2' };
const server = createServer(async (request, response) => {
  try {
    const { pathname } = new URL(request.url, 'http://localhost');
    const file = pathname === '/' ? '/index.html' : decodeURIComponent(pathname);
    if (!/^\/(?:index\.html$|styles\.css$|data\/dat\.xml$|src\/|scripts\/battle-skill-fixtures\.mjs$)/.test(file)) throw new Error('outside fixtures');
    const path = resolve(root, '.' + file);
    if (!path.startsWith(root+'/')) throw new Error('outside project');
    const type = types[extname(path)];
    if (!type) throw new Error('unknown format');
    const body = await readFile(path);
    response.writeHead(200, { 'Content-Type':type, 'Cache-Control':'no-store' });
    response.end(file === '/src/main.js' ? body.toString() + hook : body);
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser = spawn(chromePath, ['--headless','--no-first-run','--no-default-browser-check','--disable-background-networking',
  '--disable-background-timer-throttling','--disable-renderer-backgrounding','--autoplay-policy=no-user-gesture-required',
  '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'], {stdio:'ignore'});
let ws;
const timeout = async (action, message) => {
  let last;
  for (let i=0;i<260;i++) {
    try { const value = await action(); if (value) return value; } catch (e) { last=e; }
    await delay(30);
  }
  throw new Error(message,{cause:last});
};
const screenshots = [];
const analytics = { skills:[], states:[], extra:[] };
try {
  const port = await timeout(async()=>(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0], 'no Chrome port');
  const page = (await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(p=>p.type==='page');
  ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok,fail)=>{ ws.addEventListener('open',ok,{once:true}); ws.addEventListener('error',fail,{once:true}); });
  const pending=new Map(), errors=[];
  let sequence=0, clip=null;
  const send = (method,params={})=>new Promise((ok,fail)=>{
    const id=++sequence; pending.set(id,{ok,fail}); ws.send(JSON.stringify({id,method,params}));
  });
  ws.addEventListener('message', ({data}) => {
    const message=JSON.parse(data);
    if (message.id) {
      const promise=pending.get(message.id);
      if (!promise) return;
      pending.delete(message.id);
      if (message.error) promise.fail(new Error(message.error.message)); else promise.ok(message.result);
    } else if (message.method === 'Page.screencastFrame') {
      if (clip) clip.push({data:message.params.data, at:message.params.metadata.timestamp});
      void send('Page.screencastFrameAck',{sessionId:message.params.sessionId});
    } else if (message.method === 'Runtime.exceptionThrown') {
      errors.push(message.params.exceptionDetails.exception?.description);
    } else if (message.method === 'Runtime.consoleAPICalled' && ['warning','error'].includes(message.params.type)) {
      const warning=message.params.args.map(arg=>arg.value??arg.description).join(' ');
      if (/战斗特效中断|战场.*失败|敌军回合失败|Uncaught|error after the game/i.test(warning)) errors.push(warning);
    }
  });
  async function evaluate(expression) {
    const res=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description||expression);
    return res.result.value;
  }
  async function click(selector) {
    assert.ok(await evaluate(`(() => { const b=document.querySelector(${JSON.stringify(selector)}); if(!b||b.disabled)return false; b.click(); return true; })()`), 'button '+selector);
  }
  const viewport=(width,height,mobile=false)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
  async function screenshot(name) {
    const {data}=await send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
    await writeFile(join(output,name+'.png'),Buffer.from(data,'base64'));
  }
  async function cast(id,target,beforeRelease) {
    await click('[data-action=battle-skill-open]');
    if (!target) await beforeRelease?.();
    await click('[data-action=battle-skill-pick][data-id='+id+']');
    if (target) {
      await click('.tile[data-x='+JSON.stringify(String(target.x))+'][data-y='+JSON.stringify(String(target.y))+']');
      await beforeRelease?.();
      await click('[data-action=battle-preview-confirm]');
    }
  }
  async function waitForPlayback() {
    const snap=await timeout(async()=>{ const snap=await evaluate('skillQa.snapshot()'); return !snap.busy && snap; }, 'replay failed to finish');
    assert.equal(snap.art,0);
    assert.equal(snap.effects,0);
    assert.equal(errors.length,0,errors.join('\n'));
    return snap;
  }
  async function writeClip(name, frames, recording, expectedCues) {
    assert.deepEqual(recording.cues.map(({ offset, duration }) => [
      Math.round(offset * skillAudioSampleRate), Math.round(duration * skillAudioSampleRate)
    ]), expectedCues.map(cue => cue.slice(0, 2)), name + ' used unexpected source audio');
    const sourceIds = expectedCues.map(cue => cue[2]);
    const { video, audio, cueTimes, duration } = clipWithAudio(frames,recording);
    assert.equal(cueTimes.length,2,name+' must play both launch and impact sounds');
    assert.ok(cueTimes[0]>=-.03 && cueTimes[1]-cueTimes[0]>.13 && cueTimes[1]<duration,name+' cue timestamps '+cueTimes.join(', '));
    const scratch=join(profile,'battle-skill.pcm');
    const file=join(output,name+'.mp4');
    const rate=String(recording.rate);
    const ffmpeg=process.env.FFMPEG_BIN || 'ffmpeg';
    await writeFile(scratch,audio);
    const encoded=spawnSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30',
      '-vcodec','mjpeg','-i','pipe:0','-f','s16le','-ar',rate,'-ac','1','-i',scratch,
      '-map','0:v:0','-map','1:a:0','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2',
      '-c:v','libx264','-preset','fast','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k',
      '-movflags','+faststart',file],{input:video,maxBuffer:10_000_000});
    if(encoded.status!==0) throw new Error(encoded.error?.message || encoded.stderr.toString());
    const decoded=spawnSync(ffmpeg,['-hide_banner','-loglevel','error','-i',file,'-map','0:a:0','-f','s16le','-ac','1',
      '-ar',rate,'pipe:1'],{maxBuffer:4_000_000});
    if(decoded.status!==0) throw new Error(decoded.error?.message || decoded.stderr.toString());
    const peaks=cueTimes.map(cue=>peakForCue(decoded.stdout,recording.rate,cue-.02,cue+.14));
    assert.ok(peaks.every(peak=>peak>.018),name+' quiet or missing encoded cue '+JSON.stringify({cueTimes,peaks}));
    return { sourceIds, cueTimes, peaks:peaks.map(peak=>Number(peak.toFixed(3))) };
  }
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument',{source:browserAudioCapture});
  await viewport(950,720);
  await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port});
  await timeout(()=>evaluate('Boolean(window.skillQa && document.querySelector("[data-action=new]"))'), 'app failed to bootstrap');
  await send('Page.startScreencast',{format:'jpeg',quality:86,maxWidth:950,maxHeight:720,everyNthFrame:1});
  const filter=process.env.SKILLS_FILTER?.split(',');
  for (const [id, skill] of Object.entries(SKILLS)) {
    if (process.env.EXTRA_ONLY || (filter && !filter.includes(id))) continue;
    const {target}=await evaluate(`skillQa.setup('${id}')`);
    await evaluate('skillQa.measure()');
    let start;
    await cast(id,target,async()=>{
      await evaluate('skillAudioCapture.begin()');
      start=performance.now();
      clip=[];
    });
    const snap=await waitForPlayback();
    const elapsed=Math.round(performance.now()-start);
    const recording=await evaluate('skillAudioCapture.end()');
    const frames=clip; clip=null;
    const {frames:times,peak,contact}=await evaluate('skillQa.finishMeasure()');
    assert.deepEqual(contact,{mp:100-skill.cost,acted:true},id+' contact-frame readout');
    if (peak.pixels<5) throw new Error(id+' has no visible artwork: '+JSON.stringify({peak,snap,errors}));
    const keyframe=frames.reduce((best, candidate) =>
      !best || Math.abs(candidate.at-peak.at)<Math.abs(best.at-peak.at) ? candidate:best,null);
    assert.ok(keyframe,id+' has no captured keyframe');
    await writeFile(join(output,id+'.jpg'),Buffer.from(keyframe.data,'base64'));
    screenshots.push(id);
    const [, release, impact] = skillAudioCues[id];
    const weather = id === 'change' && await evaluate('skillQa.casts[0].weather');
    const audio=await writeClip(id,frames,recording,[release, weather ? skillAudioCues['weather-' + weather][2] : impact]);
    assert.ok(snap.acted && snap.mp===100-skill.cost, id+' had incorrect final points: '+JSON.stringify(snap));
    if(skill.condition&&skill.condition!=='rout')assert.ok(snap.statuses.includes(skill.condition), id+' missing persistent marker');
    if(skill.condition==='rout') {
      assert.ok(snap.targets[0].status.rout);
      assert.ok(!await evaluate(`Boolean(document.querySelector('.tile[data-x="${target.x}"][data-y="${target.y}"] .battle-unit-logo'))`));
    }
    analytics.skills.push({id,name:skill.name,visibleSamplePixels:peak.pixels,ms:elapsed,frames:frames.length,frameP95:percentile(times,.95),audio});
    console.log(JSON.stringify(analytics.skills.at(-1)));
  }
  await send('Page.stopScreencast');
  for (const width of [320,360,390,430,844]) {
    if (filter) break;
    await viewport(width,width===844?390:820,true);
    const {target}=await evaluate("skillQa.setup('seal')");
    await cast('seal',target);
    const applied=await waitForPlayback();
    assert.ok(applied.statuses.includes('silence'));
    const tileFit=await evaluate(`(() => {
      const mark=document.querySelector('[data-battle-state=silence] .battle-state-icon');
      const map=document.querySelector('.battle-map-frame');
      const a=mark.getBoundingClientRect(), b=map.getBoundingClientRect();
      return { fits:getComputedStyle(mark).opacity==='1' && a.width>=15 && a.top>=b.top && a.left>=b.left && a.bottom<=b.bottom && a.right<=b.right,
        marker:a.toJSON(), frame:b.toJSON(), viewport:{width:innerWidth,height:innerHeight} };
    })()`);
    await screenshot('status-mobile-'+width);
    assert.ok(tileFit.fits,'mobile seal marker outside battle view at '+width+': '+JSON.stringify(tileFit));
    await click('.tile[data-x='+JSON.stringify(String(target.x))+'][data-y='+JSON.stringify(String(target.y))+']');
    const stateText=await evaluate(`(() => {
      const pane=document.querySelector('.battle-state-readout');
      return pane && pane.textContent.includes('暂时无法施计') && pane.scrollWidth <= pane.clientWidth;
    })()`);
    assert.ok(stateText,'clipped or missing condition text at '+width);
    await screenshot('status-mobile-'+width);
    analytics.extra.push({mobileWidth:width,silenceMarkerVisible:true,statusTextVisible:true});
  }
  if (!filter) {
    await viewport(950,720);
    for (const [condition,id] of Object.entries({silence:'seal',bind:'bind',confusion:'rumor',ward:'ward',stone:'stone'})) {
      const {target}=await evaluate(`skillQa.setup('${id}')`);
      await cast(id,target);
      assert.ok((await waitForPlayback()).statuses.includes(condition));
      await screenshot('state-'+condition+'-applied');
      await evaluate(`skillQa.day(true,'${condition}')`);
      assert.ok((await waitForPlayback()).statuses.includes(condition));
      await screenshot('state-'+condition+'-held');
      await evaluate('skillQa.reload()');
      assert.ok((await evaluate('skillQa.snapshot()')).statuses.includes(condition));
      await evaluate(`skillQa.day(false,'${condition}')`);
      assert.ok(!(await waitForPlayback()).statuses.includes(condition));
      await screenshot('state-'+condition+'-released');
      analytics.states.push({condition,applied:true,held:true,reloaded:true,released:true});
    }
    await evaluate("skillQa.setup('thunder','enemy',0,true)");
    await evaluate("skillQa.measure(); skillQa.castEnemy('thunder')");
    await delay(610);
    await screenshot('dense-thunder');
    assert.equal((await waitForPlayback()).totalUnits,20);
    const metric=percentile((await evaluate('skillQa.finishMeasure()')).frames,.95);
    assert.ok(metric<=33.4,'dense battle p95 frame interval: '+metric);
    analytics.extra.push({enemy:true,denseUnits:20,frameP95:metric});
    await evaluate("skillQa.setup('thunder')");
    await evaluate('skillQa.autoplayReady()');
    const audioBefore=await evaluate('window.skillAudioCount ?? 0');
    await click('[data-action=battle-auto-toggle]');
    const autoCast=await timeout(()=>evaluate('skillQa.casts[0]'), 'automatic combat never cast a skill');
    assert.ok(autoCast.skillId);
    await click('[data-action=battle-auto-toggle]');
    await waitForPlayback();
    const autoAudio=await evaluate('window.skillAudioCount ?? 0');
    assert.ok(autoAudio>audioBefore,'No enabled battle audio played');
    analytics.extra.push({automatic:true,skill:autoCast.skillId,audioEvents:autoAudio-audioBefore});
    const first=await evaluate("skillQa.setup('seal')");
    await cast('seal',first.target);
    assert.ok((await waitForPlayback()).statuses.includes('silence'));
    const followUp=await evaluate('skillQa.nextCaster()');
    await cast('bind',followUp);
    const replaced=await waitForPlayback();
    assert.ok(!replaced.statuses.includes('silence') && replaced.statuses.includes('bind'), JSON.stringify(replaced));
    await screenshot('consecutive-cast');
    analytics.extra.push({consecutive:'seal→bind',replaced:true,cleanup:true});
    const final=await evaluate("skillQa.setup('duel')");
    await evaluate('skillQa.victoryReady()');
    await cast('duel',final.target);
    assert.ok((await waitForPlayback()).ended);
    await screenshot('battle-end');
    analytics.extra.push({battleEnd:true,cleanup:true});
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    const fail=await evaluate("skillQa.setup('seal','player',.999)");
    await cast('seal',fail.target);
    const text=await evaluate("Array.from(document.querySelectorAll('.battle-effect-label'),el=>el.textContent)");
    assert.ok(text.includes('施计失败'));
    await screenshot('reduced-motion-failed');
    assert.ok(!(await waitForPlayback()).statuses.length);
    analytics.extra.push({reducedMotion:true,failure:true});
  }
  assert.equal(errors.length,0,errors.join('\n'));
  await writeFile(join(output,'checks.json'),JSON.stringify(analytics,null,2));
  const tiles=analytics.skills.map(({ id, name, audio: { sourceIds: [release, impact] } }) =>
    `<article><h2>${name}</h2><video controls preload="none" poster="${id}.jpg" src="${id}.mp4"></video><p>起手 ${release} · 生效 ${impact}</p></article>`).join('');
  const extras=analytics.states.length ? '<h2>持续状态</h2><section>'+analytics.states.map(({condition})=>
    '<article><h3>'+condition+'</h3>'+['applied','held','released'].map(phase=>'<figure><img loading="lazy" src="state-'+condition+'-'+phase+'.png"><figcaption>'+({applied:'施加',held:'跨回合',released:'解除'})[phase]+'</figcaption></figure>').join('')+'</article>').join('')+'</section>':'';
  await writeFile(join(output,'index.html'),`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>战斗技能验收</title><style>body{margin:24px auto;max-width:1500px;padding:0 20px;background:#1d1c1a;color:#f7e7ca;font:16px system-ui}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:18px}article{padding:12px;border:1px solid #887150;border-radius:8px;background:#302820}video,img{display:block;width:100%;border-radius:4px}h2,h3{margin:0 0 10px}figure{margin:10px 0}figcaption{padding-top:4px}</style><h1>战斗技能验收 · ${screenshots.length} / 44</h1><p>音效选自《瓦岗山异闻录》Build 39 试听页。每段录屏标有游戏实际播放的原声编号。</p><section>${tiles}</section>${extras}<p><a style="color:#efcc92" href="checks.json">浏览器验证数据</a></p></html>`);
  console.log('Browser review written to '+output);
} finally {
  ws?.close();
  server.closeAllConnections();
  server.close();
  const exited=new Promise(resolve=>browser.once('exit',resolve));
  browser.kill();
  await Promise.race([exited,delay(1200)]);
  await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}

function percentile(numbers,p) {
  assert.ok(numbers.length,'no frame timings');
  const ordered=numbers.slice().sort((a,b)=>a-b);
  return Number(ordered[Math.max(0,Math.ceil(ordered.length*p)-1)].toFixed(2));
}
