import test from 'node:test';
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {expandedCatalog} from '../src/game/ScenarioExpansion.js';
import {campaignSummary,saveCampaignSummary,campaignArchive} from '../src/game/CampaignChronicle.js';
import {checkpoint,checkpointHistory,readSlot,writeSlot,SLOT_KEY,digest,checkpointKey,exportSlot} from '../src/game/SaveStore.js?v=20261212-chronicle';
import {exportBackup,previewBackup,galleryKey} from '../src/game/CampaignBackup.js';

const catalog=expandedCatalog(await realCatalog(),591);
const newState=(n=0)=>new GameModel(catalog,n,n===5?'张角':'曹操',591).state;
function reset(){
  const files=new Map();
  globalThis.localStorage={getItem:k=>files.get(k)??null,setItem:(k,v)=>files.set(k,v),removeItem:k=>files.delete(k)};
  return files;
}
function seed(){
  const files=reset(),a=newState(),b=newState(5);
  writeSlot(1,a);writeSlot(2,b);writeSlot(3,b);
  checkpoint(a);checkpoint(b);
  files.set(galleryKey,JSON.stringify({people:['张角','曹操'],items:['赤兔马']}));
  saveCampaignSummary(campaignSummary(a,catalog.scenarios[0]));
  return exportBackup().text;
}
test('换机 · 三槽、两代自动档、扩展卷、图鉴和纪事往返，重复导入不重复计数',()=>{
  const text=seed(),db=reset(),plan=previewBackup(text);
  assert.equal(db.size,0);
  assert.deepEqual([plan.entries.length,plan.addedPeople,plan.addedItems,plan.addedRecords],[5,2,1,1]);
  plan.restore();
  assert.deepEqual([1,2,3].map(i=>readSlot(i).state.player),['曹操','张角','张角']);
  assert.deepEqual(checkpointHistory().saves.map(r=>r.state.player),['张角','曹操']);
  assert.equal(campaignArchive().length,1);
  assert.throws(()=>previewBackup(text).restore(),/没有需要/);
  assert.equal(campaignArchive().length,1);
  assert.throws(()=>previewBackup(exportSlot(1)),/版本/);
});
test('换机 · 冲突默认保留本机，可逐槽替换，自动档不拼接，图鉴取并集',()=>{
  const text=seed(),db=reset();
  writeSlot(1,newState(5));checkpoint(newState());
  db.set(galleryKey,JSON.stringify({people:['刘备','张角'],items:[]}));
  const plan=previewBackup(text);
  assert.equal(plan.entries.filter(e=>e.conflict).length,3);
  plan.restore();
  assert.equal(readSlot(1).state.player,'张角');
  assert.deepEqual(checkpointHistory().saves.map(s=>s.state.player),['曹操']);
  assert.deepEqual(JSON.parse(db.get(galleryKey)).people,['刘备','张角','曹操']);
  previewBackup(text).restore([0]);
  assert.equal(readSlot(1).state.player,'曹操');
});
test('换机 · 损坏、过期预览与容量不足不会改写其他战局',()=>{
  const text=seed(),db=reset();
  const plan=previewBackup(text);
  writeSlot(1,newState(5));
  assert.throws(()=>plan.restore([0]),/已变化/);
  const before=new Map(db);
  const data=JSON.parse(text);
  data.data[1]='{}';
  assert.throws(()=>previewBackup(JSON.stringify(data)));
  data.checksum=digest(data.savedAt,JSON.stringify(data.data));
  assert.throws(()=>previewBackup(JSON.stringify(data)));
  const set=localStorage.setItem;
  let count=0;
  localStorage.setItem=(k,v)=>{if(++count===4)throw Error('空间不足');set(k,v);};
  assert.throws(()=>previewBackup(text).restore([0]),/空间不足/);
  assert.deepEqual(db,before);
});
test('换机 · 跳过损坏的一代，不修改原数据，旧版存档仍可独立恢复',()=>{
  seed();
  localStorage.setItem(checkpointKey(0),'broken');
  localStorage.setItem(SLOT_KEY(1),'broken');
  const {text,skipped}=exportBackup();
  assert.equal(skipped,2);
  assert.equal(localStorage.getItem(SLOT_KEY(1)),'broken');
  reset();previewBackup(text).restore();
  assert.equal(readSlot(1),null);
  assert.equal(checkpointHistory().saves.length,1);
});
