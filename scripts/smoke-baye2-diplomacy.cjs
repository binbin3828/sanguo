// Run against the same locally served build as the campaign smoke tests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {mkdirSync}=require('node:fs');
const output=process.env.SCREEN || 'test-results/diplomacy';
mkdirSync(output,{recursive:true});

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    const errors=[];
    for(const [width,height] of [[320,568],[360,800],[390,844],[430,932]]) {
      const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true});
      p.setDefaultTimeout(6000);
      p.on('pageerror',e=>errors.push(String(e)));
      p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status());});
      await p.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
      const action=(a,where='')=>p.locator('[data-action="'+a+'"]'+where+(a==='load-slot'?'[data-slot="0"]':''));
      const tap=(a,where)=>action(a,where).tap();
      const capture=async name=>{
        await p.evaluate(()=>document.fonts.ready);
        const issue=await p.evaluate(()=>{
          const visible=e=>{const r=e.getBoundingClientRect();return r.top>=-1 && r.bottom<=innerHeight+1 && r.left>=-1 && r.right<=innerWidth+1};
          const box=document.querySelector('[data-command-group^="embassy-"]');
          if(!box)return '未打开外交面板';
          const body=box.querySelector('.command-body');
          if(body.scrollWidth>body.clientWidth+1)return '横向溢出 '+body.scrollWidth+'/'+body.clientWidth;
          if(![...box.querySelectorAll('footer button,header button')].every(visible))return '确认或退出无法触达';
          if(box.querySelectorAll('.fo-city').length) {
            const covered=[...box.querySelectorAll('.fo-city')].filter(e=>{
              const r=e.getBoundingClientRect(), x=r.left+r.width/2,y=r.top+r.height/2;
              return y<body.getBoundingClientRect().bottom && y>body.getBoundingClientRect().top &&
                !e.contains(document.elementFromPoint(x,y));
            });
            if(covered.length)return '城池中心被覆盖 '+covered.map(e=>e.innerText).join('、');
          }
          return '';
        });
        assert.equal(issue,'',width+' '+name+' '+issue);
        await p.screenshot({path:output+'/'+width+'-'+name+'.png'});
      };
      const chapter=id=>p.locator(`.play-command-grid [data-action=open-command][data-id="${id}"]`).tap();
      const open=async(tab)=>{
        await chapter('diplomacy');
        await p.locator('.edict-book[data-chapter=diplomacy] [data-action=open-embassy]'+
          (tab?`[data-tab="${tab}"]`:':not([data-tab])')).tap();
      };
      const leaveReceipt=async()=>{
        for(const group of ['receipt','profile-','map']){
          await p.locator(`[data-command-group^="embassy-${group}"] [data-action=embassy-back]`).tap();
        }
        await p.locator('.edict-book[data-chapter=diplomacy] [data-action=close-command]').tap();
      };
      const tab=id=>tap('embassy-tab','[data-tab="'+id+'"]');
      const other=async name=>{
        await p.locator('[data-embassy-field="ruler"]').selectOption(name);
        await tap('embassy-approach','[data-ruler="'+name+'"]');
      };
      const snapshot=()=>p.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        const s=readCheckpoint().state;
        return {d:s.diplomacy,orders:s.orders.filter(o=>o.type==='出使').length,money:s.cities.find(c=>c.name==='江夏').money};
      });
      await tap('new');
      await tap('scenario','[data-id="2"]');
      await tap('rulers');
      await p.locator('[data-ruler="刘备"]').first().tap();
      await tap('start');
      // Rendering another page restarts the new game's deferred autosave.
      const saveKeys=await p.evaluate(async()=>{
        const {checkpointKey}=await import('/src/game/SaveStore.js');
        return [0,1].map(checkpointKey);
      });
      await p.waitForFunction(keys=>keys.some(key=>localStorage.getItem(key)),saveKeys);
      await open();
      assert.equal(await p.locator('.fo-city').count(),38);
      await capture('atlas');
      await tap('embassy-mode');
      await capture('rulers');
      await tab('relations');
      await capture('relations');
      await action('embassy-focus','.fo-node').first().tap();
      await tab('map');
      await other('孙权');
      await capture('profile');
      const scout=p.locator('.fo-scout [data-action=scout-foreign]');
      const target=await scout.getAttribute('data-id');
      const targetName=(await scout.innerText()).replace(/^侦察/,'');
      assert.ok(targetName && target);
      const beforeScout=await snapshot();
      await scout.tap();
      assert.equal(await p.locator('[data-order-type=scout] .task-banner strong').innerText(),'江夏 → '+targetName);
      await p.locator('[data-order-type=scout] footer [data-action=cancel-order]').tap();
      assert.equal(await scout.getAttribute('data-id'),target);
      assert.deepEqual(await snapshot(),beforeScout);
      await p.locator('[data-action="embassy-case"][data-kind="campaign"]').filter({hasText:'联合讨伐曹操'}).tap();
      await capture('campaign');
      await p.evaluate(()=>window.bayeBack());
      await p.locator('[data-command-group="embassy-profile-孙权"]').waitFor();
      await p.locator('[data-action="embassy-case"][data-kind="campaign"]').filter({hasText:'联合讨伐曹操'}).tap();
      await tap('embassy-dispatch');
      await capture('receipt');
      const first=await snapshot();
      assert.equal(first.orders,1);
      assert.equal(first.money,140);
      assert.equal(first.d.treaties[0].target,'曹操');
      await p.reload();
      await tap('load-slot');
      await open('pacts');
      await capture('pacts');
      assert.match(await p.locator('.fo').innerText(),/共讨曹操/);
      await tab('history');
      assert.match(await p.locator('.fo').innerText(),/孙权/);
      await tab('map');
      await other('孙权');
      await tap('embassy-case','[data-kind="break"]');
      await capture('break');
      assert.match(await p.locator('.fo').innerText(),/信任 −12/);
      await tap('embassy-back');
      assert.deepEqual(await snapshot(),first);
      await tap('embassy-case','[data-kind="break"]');
      await tap('embassy-dispatch');
      const broken=await snapshot();
      assert.equal(broken.d.treaties.length,0);
      assert.ok(broken.d.pairs.some(a=>a.trust===-12));
      assert.equal(broken.money,first.money);
      // Leave the running campaign before loading the mail fixture. Pagehide
      // checkpoints the currently playable game and must not overwrite it.
      await p.reload();
      await action('load-slot').waitFor();
      await p.evaluate(async()=>{
        const {GameModel}=await import('/src/game/GameModel.js');
        const {loadCatalog}=await import('/src/game/GameData.js');
        const {checkpoint}=await import('/src/game/SaveStore.js?v=20261212-chronicle');
        const {proposeAI}=await import('/src/game/Diplomacy.js');
        const g=new GameModel(await loadCatalog(),2,'刘备',53);
        if(!proposeAI(g,{kind:'truce',from:'孙权',to:g.player,motive:'愿休兵三月。'},[]))throw Error('来使未能出发');
        if(!proposeAI(g,{kind:'gift',from:'曹操',to:g.player},[]))throw Error('未能派出修好使者');
        checkpoint(g.state);
      });
      await p.reload();
      await tap('load-slot');
      assert.equal(await p.locator('.play-command-grid .envoy-count').innerText(),'2');
      await p.locator('.strategy-footer-key[data-action=open-command][data-id=intel]').tap();
      const letters=p.locator('.command-body [data-action=read-letter]');
      assert.equal(await letters.count(),2);
      await letters.filter({hasText:'曹操'}).tap();
      assert.equal(await p.locator('.fo-letter').count(),1);
      assert.match(await p.locator('.fo-letter').innerText(),/曹操/);
      await tap('embassy-back');
      assert.equal(await letters.count(),2);
      await p.locator('[data-command-group=intel] [data-action=command-back]').tap();
      await open('inbox');
      await capture('inbox');
      await p.locator('.fo-letter').filter({hasText:'孙权'}).locator('[data-accept=yes]').tap();
      await capture('reply');
      await tap('embassy-answer');
      await tap('embassy-pending');
      await tap('embassy-reply','[data-accept="no"]');
      await tap('embassy-answer');
      const reply=await snapshot();
      assert.equal(reply.d.inbox.length,0);
      assert.equal(reply.d.treaties[0].kind,'truce');
      assert.equal(reply.money,160);
      assert.equal(reply.d.history[0].kind,'decline');
      // A real 208 border. Both 江夏 and 长沙 have an approach to 襄阳.
      await p.reload();
      await action('load-slot').waitFor();
      await p.evaluate(async()=>{
        const {GameModel}=await import('/src/game/GameModel.js');
        const {loadCatalog}=await import('/src/game/GameData.js');
        const {checkpoint}=await import('/src/game/SaveStore.js');
        const {embassyOptions,sendEnvoy,advanceDiplomacy}=await import('/src/game/Diplomacy.js');
        const g=new GameModel(await loadCatalog(),2,'刘备',53);
        const c=g.city(27);
        const ally=embassyOptions(g,c,'孙权').find(o=>o.kind==='alliance');
        sendEnvoy(g,c,'孙权',ally.key);
        g.state.orders=[];
        g.state.month++;
        advanceDiplomacy(g,[]);
        checkpoint(g.state);
      });
      await p.reload();
      await tap('load-slot');
      await open(); await other('孙权');
      await tap('embassy-case','[data-kind="request"][data-key*="/food/"]');
      await capture('aid');
      await tap('embassy-dispatch');
      assert.match(await p.locator('.fo').innerText(),/拨付 100 粮/);
      await leaveReceipt();
      await open(); await other('韩玄');
      await p.locator('[data-action="embassy-case"][data-kind="campaign"]').filter({hasText:'联合讨伐曹操'}).tap();
      await tap('embassy-dispatch');
      await leaveReceipt();
      await chapter('military');
      await p.locator('.edict-book[data-chapter=military] [data-action=start-map-order][data-id=battle]').tap();
      await p.locator('.jw-map-orders [data-action=open-map-panel][data-id=destinations]').tap();
      await p.locator('.world-map-dialog [data-action=map-order-target][data-id="26"]').tap();
      await p.locator('.march-officer:enabled').first().tap();await tap('march-intel');await tap('march-invite');
      assert.equal(await action('march-invite').getAttribute('aria-pressed'),'true');
      await tap('march-roster');await tap('march-review');
      await p.screenshot({path:output+'/'+width+'-invite.png'});
      await tap('submit-order');
      await p.reload();
      const invitation=await p.evaluate(async()=>{
        const {readCheckpoint}=await import('/src/game/SaveStore.js');
        return readCheckpoint().state.orders.find(o=>o.type==='battle')?.invited;
      });
      assert.equal(invitation,'韩玄');
      await p.close();
      console.log(width+' × '+height+' 外交舆图、关系、议约、取消、读档、毁约、来使答复、请援与主动邀军通过');
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
