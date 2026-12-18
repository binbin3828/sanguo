const {chromium}=require('playwright');
const {archive,mount,root}=require('./apk-mount.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const out=process.env.SCREEN||'test-results/round60/backup';
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const zip=process.argv[2]?archive(process.argv[2]):null;
  const errors=[];
  const open=async(width,height)=>{
    const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    p.setDefaultTimeout(10000);
    p.on('pageerror',e=>errors.push(e.message));
    if(zip)await mount(p,zip,errors);
    await p.goto(zip?root+'index.html':process.env.GAME_URL||'http://127.0.0.1:8080/');
    await p.locator('[data-action=new]').waitFor();
    return p;
  };
  try{
    let p=await open(390,844);
    const act=a=>p.locator('[data-action="'+a+'"]').first().tap();
    await p.evaluate(async()=>{
      const {GameModel}=await import('./src/game/GameModel.js');
      const {loadCatalog}=await import('./src/game/GameData.js');
      const {expandedCatalog}=await import('./src/game/ScenarioExpansion.js');
      const {checkpoint,writeSlot}=await import('./src/game/SaveStore.js');
      const {collectGallery}=await import('./src/jade/replay.js');
      const data=expandedCatalog(await loadCatalog(),591);
      for(const [id,ruler,slot] of [[0,'曹操',1],[5,'张角',2]]){
        const game=new GameModel(data,id,ruler,591);
        writeSlot(slot,game.state);checkpoint(game.state);collectGallery(game.state);
      }
    });
    await p.reload();await act('open-saves');
    const download=p.waitForEvent('download');
    await act('export-backup');
    const buffer=fs.readFileSync(await (await download).path());
    const file={name:'backup.json',mimeType:'application/json',buffer};
    await p.close();
    for(const [width,height] of [[320,568],[844,390]]){
      p=await open(width,height);
      if(width===320)await p.evaluate(async()=>{
        const {GameModel}=await import('./src/game/GameModel.js');
        const {loadCatalog}=await import('./src/game/GameData.js');
        const {writeSlot}=await import('./src/game/SaveStore.js');
        writeSlot(1,new GameModel(await loadCatalog(),0,'刘备',12).state);
      });
      await p.reload();await act('open-saves');
      async function choose(){
        const picker=p.waitForEvent('filechooser');
        await act('import-backup');
        await (await picker).setFiles(file);
        await p.locator('.rq-backup-dialog[open]').waitFor();
      }
      await choose();
      const dialog=p.locator('.rq-backup-dialog');
      const view=await dialog.evaluate(e=>{
        const b=e.getBoundingClientRect();
        return b.top>=0&&b.bottom<=innerHeight+1&&b.left>=0&&b.right<=innerWidth+1&&e.scrollWidth<=e.clientWidth+2;
      });
      assert.ok(view);
      assert.equal(await dialog.locator('input:checked').count(),0);
      await p.screenshot({path:out+'/'+width+'-preview.png'});
      await p.evaluate(()=>window.bayeBack());
      await dialog.waitFor({state:'detached'});
      assert.equal(await p.evaluate(()=>localStorage.getItem('sanguo-baye2-save-slot-2')),null);
      await choose();await dialog.locator('[data-restore]').tap();
      await dialog.waitFor({state:'detached'});
      await p.reload();await act('open-saves');
      const read=()=>p.evaluate(async()=>{
        const {readSlot,checkpointHistory}=await import('./src/game/SaveStore.js');
        return [readSlot(1).state.player,readSlot(2).state.player,checkpointHistory().saves.length,
          JSON.parse(localStorage.getItem('sanguo-baye2-gallery-v1')).people.includes('张角')];
      });
      assert.deepEqual(await read(),[width===320?'刘备':'曹操','张角',2,true]);
      if(width===320){
        await choose();await dialog.locator('input').first().check();
        await dialog.locator('[data-restore]').tap();await dialog.waitFor({state:'detached'});
        assert.deepEqual(await read(),['曹操','张角',2,true]);
      }
      await p.locator('.save-slot-actions[data-slot="2"] [data-action=load-slot]').tap();
      await p.locator('.play-menu summary').waitFor();
      console.log(width,height,'文件下载、取消、预览、恢复、图鉴、自动档和张角续玩通过');
      await p.close();
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();zip?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
