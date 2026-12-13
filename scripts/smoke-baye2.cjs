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
await tap('new');
await p.locator('[data-action=scenario][data-id="2"]').tap();
await tap('rulers');
await p.locator('[data-ruler="刘备"]').first().tap();
await tap('start');
await p.locator('.world-city-detail').tap();
await p.locator('[data-action=view-general]').filter({hasText:'赵云'}).tap();
await p.locator('[data-path="focus"]').tap();
await p.locator('[data-path="command"]').tap();
assert.equal(await p.locator('[data-path="command"]').getAttribute('aria-pressed'),'true');
await p.waitForFunction(()=>localStorage.getItem('sanguo-baye2-auto-0') && localStorage.getItem('sanguo-baye2-auto-1'));
assert.equal(await p.evaluate(()=>window.bayeBack()),true);
await p.reload();
await p.locator('[data-action="load-slot"][data-slot="0"]').tap();
await p.locator('.world-city-detail').tap();
await p.locator('[data-action=view-general]').filter({hasText:'赵云'}).tap();
assert.equal(await p.locator('[data-path="command"]').getAttribute('aria-pressed'),'true');
assert.equal(await p.locator('[data-path="focus"]').getAttribute('aria-pressed'),'true');
console.log('recovered');
console.log(await p.evaluate(async()=>{
 const {loadCatalog}=await import('/src/game/GameData.js');
 const {GameModel}=await import('/src/game/GameModel.js');
 const {writeSlot,readSlot}=await import('/src/game/SaveStore.js');
 const data=await loadCatalog();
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
