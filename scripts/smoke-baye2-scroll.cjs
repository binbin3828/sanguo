// Touch the nine entries in display order, keeping stable campaign/save IDs.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {archive,mount,root}=require('./apk-mount.cjs');
const out=process.env.SCREEN||'test-results/scrolls';
const url=process.env.GAME_URL||'http://127.0.0.1:8080/';
const ids=[5,0,1,6,2,7,3,8,4];
const titles=['黄巾之乱','董卓弄权','曹操崛起','官渡之战','赤壁之战','汉中之战','三国鼎立','星落五丈原','群英荟萃'];
const years=[184,190,198,200,208,219,225,234,'架空'];
fs.mkdirSync(out,{recursive:true});
async function check(browser,width,height,zip){
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];
  p.setDefaultTimeout(8000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status());});
  if(zip)await mount(p,zip,errors,new Set());
  const loc=s=>p.locator(s);
  const tap=a=>loc('[data-action="'+a+'"]').first().tap();
  const selected=()=>loc('.jade-tale[aria-pressed=true]').getAttribute('data-id');
  const offset=()=>loc('.jade-tales .jade-scroll').evaluate(el=>el.scrollTop);
  const shot=async label=>{
    await p.evaluate(()=>document.fonts.ready);
    await p.screenshot({path:out+'/'+width+'-'+label+'.png',animations:'disabled'});
  };
  try{
    await p.goto(zip?root+'index.html':url);
    await tap('new');
    await p.evaluate(()=>document.fonts.ready);
    const cards=loc('.jade-tale');
    assert.deepEqual(await cards.evaluateAll(all=>all.map(el=>+el.dataset.id)),ids);
    assert.deepEqual(await loc('.jade-tale strong').allTextContents(),titles);
    assert.equal(await loc('[data-action=scenario-volume]').count(),0);
    assert.equal(await selected(),'0');
    await shot('initial');
    const images=await cards.evaluateAll(async all=>Promise.all(all.map(async el=>{
      const css=getComputedStyle(el,'::before');
      const src=css.backgroundImage.match(/url\("([^"]+)"\)/)[1];
      const image=new Image();image.src=src;await image.decode();
      return [src,css.backgroundPosition];
    })));
    assert.equal(new Set(images.map(i=>i.join())).size,9);
    for(const [index,id] of ids.entries()){
      const card=cards.nth(index);
      assert.ok((await card.innerText()).includes(String(years[index])));
      await card.tap();
      assert.equal(await selected(),String(id));
      assert.ok((await loc('.tale-summary').innerText()).includes(titles[index]));
      const bad=await p.evaluate(()=>{
        const pane=document.querySelector('.jade-scroll').getBoundingClientRect();
        return [...document.querySelectorAll('.jade-tale[aria-pressed=true],.tale-summary,.df-dock,.tale-actions,.jade-sky,.rv-nav,.jade-key')].filter(el=>{
          const b=el.getBoundingClientRect();
          if (el.matches('.jade-tale') && (b.top<pane.top-1||b.bottom>pane.bottom+1))return true;
          return el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2||b.left< -1||b.top< -1||
            b.right>innerWidth+1||b.bottom>innerHeight+1||!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
        }).map(el=>el.className+' '+el.textContent);
      });
      assert.deepEqual(bad,[],width+' '+id+' '+bad);
      const start=await offset();
      if(index===0||index===5||index===8)await shot('volume-'+id);
      if(id===8){
        await tap('open-difficulty');
        await loc('[data-df-preview][data-id=expert]').tap();
        await shot('levels');
        await loc('[data-df-confirm]').tap();
        assert.equal(await loc('.df-dock').getAttribute('data-id'),'expert');
        assert.equal(await offset(),start);
        await tap('gallery59');
        await loc('.rv-dialog[open]').waitFor();
        await p.keyboard.press('Escape');
        await loc('.rv-dialog[open]').waitFor({state:'detached'});
        assert.equal(await offset(),start);
      }
      await tap('rulers');
      assert.ok((await loc('.jade-sky p').innerText()).includes(titles[index]));
      const art=await loc('.jade-undecided').evaluate(el=>getComputedStyle(el,'::before').backgroundImage);
      assert.ok(art.includes(images[index][0]));
      if(id===8)await shot('factions');
      await loc('[data-ruler]').first().tap();
      const ruler=await loc('[data-ruler][aria-pressed=true]').innerText();
      await tap('scenarios');
      assert.equal(await selected(),String(id));
      assert.equal(await offset(),start);
      await tap('rulers');
      assert.equal(await loc('[data-ruler][aria-pressed=true]').innerText(),ruler);
      await p.evaluate(()=>window.bayeBack());
      assert.equal(await offset(),start);
    }
    await tap('menu');
    await p.reload();await tap('new');
    assert.equal(await selected(),'4');
    assert.equal(await loc('.df-dock').getAttribute('data-id'),'standard');
    assert.ok(await offset()>0);
    await loc('.jade-tale[aria-pressed=true]').evaluate(el=>{
      const pane=el.parentElement;pane.scrollTop=0;
    });
    assert.equal(await selected(),'4');
    await tap('rulers');await tap('scenarios');
    assert.equal(await offset(),0);
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height+' 九幅画卷、难度、图鉴、选将、滚动位置及重开记忆通过');
  }finally{await p.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  const zip=process.argv[2]?archive(process.argv[2]):null;
  try{
    for(const [w,h] of [[409,854],[320,568],[360,740],[390,844],[430,932],[568,320],[844,390],[1280,800]])
      if(!process.env.WIDTH||w===Number(process.env.WIDTH))await check(browser,w,h,zip);
  }finally{zip?.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
