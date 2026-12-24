// Use real media clocks and real touch events, both in development and in the APK.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {archive,mount,root}=require('./apk-mount.cjs');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
  const zip=process.argv[2]?archive(process.argv[2]):null;
  const errors=[];
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    if(zip)await mount(page,zip,errors,new Set(),{mediaRanges:true});
    await page.addInitScript(()=>{
      const counters=window.audioTest={starts:0,live:0,peak:0,queued:0,loops:0,tracks:[]};
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        counters.starts++;counters.live++;
        counters.peak=Math.max(counters.peak,counters.live);
        if(this.loop)counters.loops++;
        this.addEventListener('ended',()=>counters.live--,{once:true});
        return start.apply(this,args);
      };
      document.addEventListener('loadstart',e=>{
        if(e.target.id==='background-music')counters.tracks.push(new URL(e.target.src).pathname.split('/').at(-1));
      },true);
    });
    await page.goto(zip?root+'index.html':process.env.GAME_URL||'http://127.0.0.1:8080/');
    const tap=s=>page.locator(s).first().tap();
    const track=n=>page.waitForFunction(id=>{
      const a=document.querySelector('#background-music');
      return a?.currentSrc.includes('bgm_'+id+'.mp3')&&!a.paused&&a.currentTime>.15;
    },n).catch(async e=>{console.error('等待曲目',n,await measure());throw e;});
    const measure=()=>page.evaluate(()=>{
      const a=document.querySelector('#background-music');
      return {t:a.currentTime,rate:a.playbackRate,stamp:performance.now(),duration:a.duration,volume:a.volume,
        count:document.querySelectorAll('audio').length,...window.audioTest};
    });
    const rates=[];
    async function elapsed(start){
      const end=await measure();
      const pace=(end.t-start.t)*1000/(end.stamp-start.stamp);
      assert.equal(end.count,1);assert.equal(end.rate,1);
      assert.ok(pace>.9&&pace<1.1,JSON.stringify({start,end,pace}));
      assert.deepEqual(end.tracks,start.tracks);
      rates.push(+pace.toFixed(3));
    }
    const skipTail=async()=>{
      await page.waitForFunction(()=>{
        const a=document.querySelector('#background-music');
        return Number.isFinite(a.duration)&&a.seekable.length&&a.seekable.end(a.seekable.length-1)>=a.duration-.55;
      },null,{timeout:20000});
      const head=await page.evaluate(async()=>{
        const a=document.querySelector('#background-music');
        const ready=new Promise(ok=>a.addEventListener('seeked',ok,{once:true}));
        a.currentTime=a.duration-.55;
        await Promise.race([ready,new Promise((_,fail)=>setTimeout(()=>fail(Error('片尾跳转超时 '+a.currentTime+'/'+a.duration)),5000))]);
        return [a.currentSrc,a.currentTime,a.duration,a.paused];
      });
      console.log('跳转片尾',head);
      assert.ok(head[1]>head[2]-1&&!head[3]);
    };
    await track('01');
    await tap('[data-action=new]');await tap('[data-action=scenario][data-id="2"]');
    await tap('[data-action=rulers]');await tap('[data-ruler="刘备"]');await tap('[data-action=start]');
    await track('03');
    async function browse(){
      const start=await measure();
      for(let k=0;k<2;k++){
        for(const name of ['襄阳','江夏','寿春','许昌','濮阳','江夏'])await tap('.map-city[data-city="'+name+'"]');
        await tap('.ca-open');
        const file=page.locator('[data-command-group=city]');
        assert.match(await file.locator('.ca-yield').innerText(),/本城收益/);
        await file.locator('.ca-road summary').first().tap();
        assert.equal(await file.locator('.ca-road button').count(),0);
        await file.locator('footer [data-action=locate-city]').tap();
        await tap('.play-footer [data-id=world]');
        await tap('.cp-world-grid [data-action=open-atlas]');
        await tap('[data-ca-group=commerce]');
        for(let i=0;i<12;i++)await tap('[data-ca-step="1"]');
        await tap('[data-ca-close]');
        await tap('[data-command-group=world] .task-back');
        assert.equal(await page.locator('.command-overlay').count(),0);
        assert.equal(await page.locator('.map-city.selected').getAttribute('data-city'),'江夏');
      }
      await elapsed(start);
    }
    await browse();
    await skipTail();await track('04');
    await browse();
    const second=await measure();
    assert.ok(second.duration>207&&second.duration<209,JSON.stringify(second));
    for(const t of [65,108,153,189]){
      await page.evaluate(at=>{document.querySelector('#background-music').currentTime=at;},t);
      await page.waitForTimeout(300);
      const start=await measure();
      await page.waitForTimeout(1350);
      await elapsed(start);
    }
    await page.evaluate(async()=>{
      const audio=document.querySelector('#background-music');
      const wait=n=>new Promise(ok=>setTimeout(ok,n));
      audio.defaultPlaybackRate=1.5;audio.playbackRate=2;
      await wait(250);
      if(audio.playbackRate!==1||audio.defaultPlaybackRate!==1)throw Error('倍速未复原');
      for(let i=0;i<5;i++){
        window.bayeSuspend();window.bayeSuspend();
        const old=audio.currentTime;
        await wait(120);
        if(!audio.paused||Math.abs(old-audio.currentTime)>.06)throw Error('挂起未暂停');
        window.bayeResume();window.bayeResume();
        await wait(180);
        if(audio.paused||audio.currentTime<old)throw Error('恢复位置异常');
      }
    });
    await skipTail();await track('14');await browse();
    await skipTail();await track('03');
    await page.waitForTimeout(900);
    const end=await measure();
    assert.ok(end.starts>0);assert.equal(end.live,0);assert.equal(end.loops,0);
    assert.equal(end.tracks.filter(x=>x==='bgm_03.mp3').length,2);
    assert.equal(end.tracks.filter(x=>x==='bgm_04.mp3').length,1);
    assert.equal(end.tracks.filter(x=>x==='bgm_14.mp3').length,1);
    assert.deepEqual(errors,[]);
    console.log('天下选城、商贸城略、反复操作、三曲轮换和五次挂起恢复通过',JSON.stringify({rates,end}));
    await page.context().close();
  }finally{await browser.close();zip?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
