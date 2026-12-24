const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try {
const p=await b.newPage({viewport:{width:360,height:800},deviceScaleFactor:1,isMobile:true,hasTouch:true});
p.setDefaultTimeout(4000);
const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
const tap=async a=>p.locator('[data-action="'+a+'"]').first().tap();
const openZhao=async()=>{
  await p.locator('.world-city-detail').tap();
  const city=p.locator('[data-command-group=city]');
  assert.ok(await city.locator('[data-action=city-tab][data-id=overview][aria-pressed=true]').isVisible());
  await city.locator('[data-action=city-tab][data-id=officers]').tap();
  assert.ok(await city.locator('[data-action=officer-filter][data-id=all][aria-pressed=true]').isVisible());
  await city.locator('[data-action=view-general]').filter({hasText:'赵云'}).tap();
};
await tap('new');
await p.locator('[data-action=scenario][data-id="2"]').tap();
await tap('rulers');
await p.locator('[data-ruler="刘备"]').first().tap();
await tap('start');
await p.locator('[data-action="open-map-panel"][data-id="food"]').tap();
assert.match(await p.locator('.world-map-dialog .guard-stock').innerText(),/至 6 月收粮，口粮充足/);
assert.match(await p.locator('.world-food-ledger').innerText(),/678 粮/);
await tap('open-economy');
const preview=p.locator('.exchange-form .economy-preview');
assert.match(await preview.innerText(),/按现有驻军可维持/);
await p.locator('[data-action="economy-direction"][data-id="sell"]').tap();
await p.locator('.exchange-slider').evaluate(e=>{e.value=e.max;e.dispatchEvent(new Event('input',{bubbles:true}))});
assert.match(await preview.innerText(),/可维持 0 个月/);
await p.evaluate(()=>window.bayeBack());
await p.locator('.world-food-ledger').waitFor();
await tap('close-map-panel');
await openZhao();
assert.equal(await p.locator('[data-action=train]').count(),0);
assert.match(await p.locator('.officer-book .talents').innerText(),/破阵突击/);
await p.locator('[data-go="tab:2"]').tap();
await p.locator('[data-go=gear]').tap();
await p.locator('.sheet-gear [data-go=back]').first().tap();
assert.equal(await p.evaluate(()=>window.bayeBack()),true);
assert.ok(await p.locator('[data-command-group=city] [data-id=officers][aria-pressed=true]').isVisible());
await p.reload();
await p.locator('[data-action="load-slot"][data-slot="0"]').tap();
await openZhao();
assert.match(await p.locator('.xp').innerText(),/经验/);
// Read-only visits don't rotate autosaves. Make a real second revision
// before exercising the two-generation recovery check below.
assert.equal(await p.locator('[data-go=troop],.officer-book .troop button').count(),0);
await p.locator('.officer-actions [data-go=back]').tap();
await tap('locate-city');
await p.locator('[data-action=open-command][data-id=military]').first().tap();
await p.locator('[data-action=open-command][data-id=distribution]').tap();
await p.locator('[data-action=menu-distribute-general]').filter({hasText:'赵云'}).tap();
await p.locator('[data-distribution-input]').fill('99');
await tap('save-distribution');
await p.evaluate(()=>window.bayeBack());
await p.evaluate(()=>window.bayeBack());
await openZhao();
assert.equal(await p.locator('.officer-book .troop b').innerText(),'99');
console.log('recovered');
console.log(await p.evaluate(async()=>{
 const {loadCatalog}=await import('/src/game/GameData.js');
 const {GameModel}=await import('/src/game/GameModel.js');
 const {writeSlot,readSlot}=await import('/src/game/SaveStore.js');
 const data=await loadCatalog();
 // Isolate the campaign handoff by excluding unrelated AI wars.
 const campaign=new GameModel(data,2,'刘备');
 const city=campaign.ownedCities().find(c=>campaign.expeditionTargets(c).some(t=>t.owner && campaign.generals(t.id).some(g=>g.troops)));
 const target=campaign.expeditionTargets(city).find(t=>t.owner && campaign.generals(t.id).some(g=>g.troops));
 const soldiers=campaign.availableGenerals(city.id,'battle').filter(g=>g.troops).sort((a,b)=>Number(b.name==='刘备')-Number(a.name==='刘备')).slice(0,3);
 if(soldiers[0].name!=='刘备') throw Error('样板须由刘备领军');
 campaign.queueExpedition(city.id,target.id,soldiers.map(g=>g.id));
 const resume=g=>{writeSlot(2,g.state);return GameModel.restore(readSlot(2).state)};
 const ordered=resume(campaign);
 ordered.runAI=()=>{};
 ordered.endMonth();
 if(!ordered.battle) throw Error('未进入战场');
 const loaded=resume(ordered);
 if(loaded.battle.units.length!==ordered.battle.units.length || loaded.finishPendingMonth()!==null) throw Error('战斗中重复结算');
 for (const capture of [false,true]) {
   const branch=resume(loaded);
   branch.random=()=>capture ? .999 : 0;
   branch.retreat();
   const after=resume(branch);
   if(!!after.state.succession!==capture) throw Error('撤退后继承状态错误');
   if(capture){
     if(after.finishPendingMonth()!==null || after.state.month!==1) throw Error('继承前提前结算');
     after.chooseSuccessor(after.successionCandidates()[0].id);
   }
   const month=after.finishPendingMonth();
   if(!month||after.state.month!==2||after.finishPendingMonth()!==null) throw Error('撤退后月份错误');
   if(resume(after).state.month!==2) throw Error('撤退后存档错误');
 }
 return data.scenarios.map(s=>{
 const g=new GameModel(data,s.id,s.rulers[0]);writeSlot(1,g.state);
 const restored=GameModel.restore(readSlot(1).state);
 const people=restored.cities.flatMap(c=>c.generals).concat(restored.state.arrivals.map(a=>a.general));
 if(people.some(p=>!p.path||!Number.isFinite(g.maxTroops(p))))throw Error('invalid attributes');
 return people.length;
 });
}));
assert.equal(await p.evaluate(async()=>{
 const {readCheckpoint,checkpoint}=await import('/src/game/SaveStore.js?recovery-test');
 const recent=readCheckpoint();
 const keys=[0,1].map(i=>'sanguo-baye2-auto-'+i).sort((a,b)=>JSON.parse(localStorage[b]).savedAt-JSON.parse(localStorage[a]).savedAt);
 const older=JSON.parse(localStorage[keys[1]]);
 localStorage[keys[0]]='{';
 if(readCheckpoint()?.savedAt!==older.savedAt) throw Error('未能回退');
 if(checkpoint({...recent.state,practice:true})) throw Error('演练覆盖');
 checkpoint(recent.state);
 return readCheckpoint()?.savedAt>older.savedAt;
}),true);
assert.deepEqual(errors,[]);
console.log('已验证损坏回退和重新写入');
}finally{await b.close()}
})()
