import test from 'node:test';
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {readCheckpoint,checkpoint,checkpointHistory,writeSlot,readSlot,exportSlot,parseImport} from '../src/game/SaveStore.js';
import {presentation,defaults,setPresentation,normalizePresentation,marchStepDuration,retreatReadingTime,playbackClock} from '../src/game/Presentation.js';

const data=await realCatalog();
test('自动战斗中途切换倍速只改变后续帧，不回退也不跳过已有进度',()=>{
  let rate=1;
  const time=playbackClock(()=>rate,100);
  assert.equal(time(200),100);
  rate=2;
  assert.equal(time(300),300);
  rate=1;
  assert.equal(time(400),400);
});
test('退场台词的标准阅读时长不变，加速仍留足短句时间',()=>{
  for(const [length,normal,fast] of [[2,2050,1400],[20,2790,1730],[45,4000,2480]]){
    const line='破'.repeat(length);
    assert.equal(retreatReadingTime(line,false),normal);
    assert.equal(retreatReadingTime(line,true),fast);
  }
});
test('行军沿用短程节拍，长程压缩到 720 毫秒，回放、击退和倍速分别计算',()=>{
  for(let steps=1;steps<=8;steps++){
    const ms=marchStepDuration(steps);
    if(steps<=4)assert.equal(ms,165);
    assert.ok(ms*steps<=720 && ms>=90);
    assert.equal(marchStepDuration(steps,{pace:'fast'}),ms/2);
    assert.equal(marchStepDuration(steps,{pace:'skip'}),ms);
    assert.equal(marchStepDuration(steps,{forced:true,brisk:true}),110);
  }
  assert.equal(marchStepDuration(2,{replay:true}),147);
  assert.equal(marchStepDuration(8,{replay:true,brisk:true}),58);
});
const fresh=seed=>new GameModel(data,0,'曹操',seed).state;
const keys=['sanguo-baye2-auto-0','sanguo-baye2-auto-1'];
function storage(){
  const db=new Map();
  globalThis.localStorage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
  return db;
}

test('移动设备设置边界、持久化及存储受限降级，不写入战局',async()=>{
  const db=storage(),game=fresh(6000),before=JSON.stringify(game);
  assert.deepEqual(normalizePresentation({music:1.2,sound:121,pace:'turbo',quality:true,intro:0}),defaults);
  assert.ok(setPresentation({music:0,sound:33,quality:'light',pace:'skip',intro:false}));
  assert.equal(presentation.pace,'normal');
  assert.deepEqual((await import('../src/game/Presentation.js?cold-start')).presentation,presentation);
  db.set('sanguo-baye2-presentation','{');
  assert.deepEqual((await import('../src/game/Presentation.js?damaged')).presentation,defaults);
  localStorage.setItem=()=>{throw new Error('不可写')};
  assert.equal(setPresentation({pace:'fast'}),false);
  assert.equal(presentation.pace,'fast');
  assert.equal(JSON.stringify(game),before);
});

test('地图换城只更新当前档定位，时间、战局与上一代自动档不动',()=>{
  const db=storage(),a=fresh(10);
  const game=new GameModel(data,3,'曹丕',11);
  const [home,other]=game.ownedCities();
  const focus=city=>checkpoint(game.state,{automatic:true,resumeCityId:city.id});
  checkpoint(a);
  const prior=readCheckpoint();
  assert.ok(focus(home));
  const initial=readCheckpoint();
  assert.equal(initial.resumeCityId,home.id);
  for(const city of [other,home,other]){
    assert.ok(focus(city));
    assert.equal(focus(city),false);
    const {saves,damaged}=checkpointHistory();
    assert.equal(damaged,0);
    assert.deepEqual(saves,[{...initial,resumeCityId:city.id},prior]);
  }
  assert.equal(focus(game.cities.find(c=>c.owner!==game.player)),false);
  const latest=keys.find(k=>JSON.parse(db.get(k)).savedAt===initial.savedAt);
  const bad=JSON.parse(db.get(latest));
  bad.state.cities[0].money++;
  db.set(latest,JSON.stringify(bad));
  assert.deepEqual(readCheckpoint(),prior);
});

test('两代自动存档保留时间顺序，旧版无摘要可载入，合法数字损坏也回退',()=>{
  const db=storage(),a=fresh(6001),b=fresh(6002);
  writeSlot(1,a);
  const legacy=exportSlot(1);
  db.set(keys[1],legacy);
  const prior=readCheckpoint();
  assert.deepEqual(prior,readSlot(1));
  assert.ok(checkpoint(b));
  const current=readCheckpoint();
  assert.deepEqual(current.state.random,b.random);
  assert.ok(current.savedAt>prior.savedAt);
  assert.deepEqual(readCheckpoint(prior.savedAt),prior);
  assert.equal(checkpoint(b),false);
  const changed=JSON.parse(db.get(keys[0]));
  changed.state.cities[0].money++;
  db.set(keys[0],JSON.stringify(changed));
  assert.deepEqual(checkpointHistory(),{saves:[prior],damaged:1});
  assert.throws(()=>readCheckpoint(current.savedAt),/已轮换/);
  assert.ok(checkpoint(b));
  assert.deepEqual(checkpointHistory().saves.map(s=>s.state.random),[b.random,a.random]);
  assert.deepEqual(parseImport(exportSlot(1)),prior);
});

test('模拟断电截断、写满、跨进程重载及再次存档，最后一份好档不会被轮换掉',async()=>{
  const db=storage(),a=fresh(6100),b=fresh(6101);
  assert.ok(checkpoint(a));
  const valid=readCheckpoint();
  const write=localStorage.setItem;
  localStorage.setItem=(k,v)=>db.set(k,v.slice(0,Math.floor(v.length/2)));
  assert.throws(()=>checkpoint(b),/写入不完整/);
  assert.deepEqual((await import('../src/game/SaveStore.js?restart')).readCheckpoint(),valid);
  localStorage.setItem=()=>{throw Error('配额不足')};
  assert.throws(()=>checkpoint(b),/配额不足/);
  assert.deepEqual(readCheckpoint(),valid);
  localStorage.setItem=write;
  assert.ok(checkpoint(b));
  assert.equal(checkpoint({...b,practice:true}),false);
  assert.deepEqual(readCheckpoint().state.random,b.random);
  for(const key of keys)db.set(key,'{');
  assert.equal(readCheckpoint(),null);
  assert.equal(checkpointHistory().damaged,2);
  assert.ok(checkpoint(b));
  assert.deepEqual(readCheckpoint().state.random,b.random);
});

test('自动存档跨进程刷新，取消读取已被另一窗口替换的旧进度',async()=>{
  storage();
  const second=await import('../src/game/SaveStore.js?another-window');
  checkpoint(fresh(6201));
  const old=readCheckpoint();
  second.checkpoint(fresh(6202));
  const other=second.readCheckpoint();
  checkpoint(fresh(6203));
  assert.deepEqual(checkpointHistory().saves[1],other);
  assert.throws(()=>readCheckpoint(old.savedAt),/已轮换/);
  const latest=second.readCheckpoint();
  checkpoint(fresh(6204));
  assert.deepEqual(checkpointHistory().saves[1],latest);
});

test('窗口失焦、延迟定时器和页面退出都不能覆盖其他窗口的更新进度',async()=>{
  storage();
  const active=fresh(6300),other=fresh(6301);
  const second=await import('../src/game/SaveStore.js?background-write');
  checkpoint(active);
  second.checkpoint(other);
  for(let i=0;i<3;i++){
    active.cities[0].money++;
    assert.deepEqual(checkpointHistory({preview:true}).saves[0].state.random,other.random);
    assert.throws(()=>checkpoint(active,{automatic:true}),{name:'CheckpointConflict'});
    assert.deepEqual(second.readCheckpoint().state.random,other.random);
  }
  const resumed=readCheckpoint();
  resumed.state.cities[0].money++;
  assert.ok(checkpoint(resumed.state,{automatic:true}));
});
