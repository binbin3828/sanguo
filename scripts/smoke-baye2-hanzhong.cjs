// Use the actual drill and touch targets. No checkpoint or campaign save.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.GAME_URL||'http://127.0.0.1:8080/';
const out=process.env.SCREEN;
if(out)fs.mkdirSync(out,{recursive:true});

async function check(browser,from,width,height,flank=''){
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  p.setDefaultTimeout(15000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/交互失败|动画中断|立体战图不可用|战场画卷加载失败/.test(m.text()))errors.push(m.text());});
  const v=p.locator('.jade-viewport');
  const button=name=>p.locator('[data-lens="'+name+'"]');
  const tile=(x,y)=>p.locator('.tile[data-x="'+x+'"][data-y="'+y+'"]');
  const shot=async name=>{
    if(!out)return;
    await p.waitForTimeout(260);
    await p.screenshot({path:out+'/'+from+flank+'-'+width+'-'+name+'.png'});
  };
  const frame=async(x,y,zoom)=>v.evaluate((v,{x,y,zoom})=>{
    v.jadeLayer.camera.view({x,y},zoom);
    v.jadeLayer.redraw();
  },{x,y,zoom});
  async function hold(x,y,expected){
    const r=await tile(x,y).boundingBox();
    await p.mouse.move(r.x+r.width/2,r.y+r.height/2);
    await p.mouse.down();
    const tip=p.locator('.march-preview:visible');
    await tip.waitFor();
    assert.match(await tip.innerText(),expected);
    await p.mouse.up();
  }
  try{
    await p.goto(base+'?battleMap=汉中&from='+from+'&flank='+flank);
    await v.waitFor();
    await button('terrain').waitFor();
    const w=await p.locator('.battle-instruction').evaluate(el=>el.scrollWidth-el.clientWidth);
    assert.ok(w<=1,'地形工具栏溢出 '+w);
    await shot('战场');
    await button('terrain').tap();
    assert.equal(await button('terrain').getAttribute('aria-pressed'),'true');
    await shot('地形');
    if(out && width===430){
      // Show the full live board at normal tile size, including the actual
      // deployments and movement choices that the gallery thumbnails omit.
      const map=await v.evaluate(el=>({w:el.jadeLayer.map.width,h:el.jadeLayer.map.height}));
      const zoom=.89,side=62*zoom;
      await p.setViewportSize({width:Math.ceil(map.w*side)+22,height:Math.ceil(map.h*side)+326});
      await p.waitForTimeout(400);
      await frame((map.w-1)/2,(map.h-1)/2,zoom);
      for(const name of ['地形全图','实战全图']){
        await p.waitForTimeout(300);
        await v.screenshot({path:out+'/'+from+flank+'-'+name+'.png'});
        await button('terrain').tap();
      }
      await p.setViewportSize({width,height});
      await p.waitForTimeout(350);
      await button('tools').tap();
      await button('home').tap();
      await button('tools').tap();
    }
    if(from==='宛城'&&!flank){
      const village=tile(7,21),water=tile(6,19);
      assert.equal(await village.getAttribute('data-march-defense'),'10');
      assert.equal(await water.getAttribute('data-march-defense'),'-70');
      assert.equal(await tile(5,19).getAttribute('data-march-defense'),null);
      if(width===390){
        // A shared drawing must leave four independent inspection targets.
        await button('terrain').tap();
        for(const [x,y,expected] of [
          [3,15,/营寨.*防御\+20%/],
          [7,20,/村庄.*防御\+10%/]
        ]){
          await frame(x+.5,y+.5,1.28);
          for(const dx of [0,1])for(const dy of [0,1])await hold(x+dx,y+dy,expected);
        }
        await button('terrain').tap();
      }
      await frame(6,19,.76);
      await hold(6,19,/河流.*防御-70%/);
      await hold(7,21,/村庄.*防御\+10%/);
      await hold(5,19,/桥梁.*攻防不变/);
      await frame(6,13,.72);
      await hold(7,13,/密林.*不可通行/);
      await tile(7,13).tap();
      await p.getByLabel('地形详情').waitFor();
      assert.match(await p.getByLabel('地形详情').innerText(),/密林.*不可通行/s);
      assert.equal(await button('terrain').getAttribute('aria-pressed'),'true');
      await shot('禁行');
      await button('terrain').tap();
      if(out&&width===390){
        // Select Zang Ba, whose movement range stops short of both sites.
        await frame(5,21,.72);
        await tile(4,21).tap();
        await p.locator('.tile.selected[data-x="4"][data-y="21"]').waitFor();
        assert.equal(await p.locator('.tile[data-march-defense][data-x="7"][data-y="21"]').count(),0);
        const r=await v.boundingBox();
        for(const [name,x,y] of [['营寨',3.5,15.5],['渔村',7.5,20.5]]){
          await frame(x,y,1.28);
          await p.waitForTimeout(260);
          await p.screenshot({clip:{x:r.x,y:r.y+r.height/2-134,width:r.width,height:248},
            path:out+'/汉津四格'+name+'.png'});
        }
      }
      await frame(6,21,.72);
      await tile(6,21).tap();
      await frame(6,8,.70);
      await hold(4,8,/正门西道/);
      await hold(5,8,/正门东道/);
      await hold(9,8,/东偏门/);
      await shot('城门');
      await frame(6,21,.72);
      await tile(6,21).tap();
      await button('terrain').tap();
      await village.tap();
      await p.waitForFunction(()=>{
        const s=document.querySelector('.jade-viewport')?.jadeLayer;
        const u=s?.battle.units[0];
        return u&&u.x===7&&u.y===21&&!s.busy;
      });
      await shot('驻村');
      assert.equal(await button('terrain').getAttribute('aria-pressed'),'true');
      await p.setViewportSize({width:844,height:390});
      await p.locator('[data-action=battle-focus-city]').first().tap();
      await p.locator('.tile.objective.is-inspected').waitFor();
      await shot('横屏');
    }else{
      await button('terrain').tap();
      await button('tools').tap();
      await button('overview').tap();
      await button('tools').tap();
      await shot('全景');
      assert.equal(await v.evaluate(el=>el.jadeLayer.map.fronts.length),flank?2:1);
    }
    assert.deepEqual(errors,[]);
    console.log(from+flank,width,'通过');
  }catch(e){
    await shot('失败');
    console.error(errors,(await p.locator('body').innerText()).slice(0,240));
    throw e;
  }finally{await p.close();}
}

(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    for(const [width,height] of [[390,844],[320,568],[430,932]])await check(b,'宛城',width,height);
    for(const road of ['天水','长安','梓潼'])await check(b,road,430,932);
    await check(b,'长安',430,932,'宛城');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
