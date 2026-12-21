import test from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {difficulties,difficultyOf,openingRisk,campaignGuidance} from '../src/game/Difficulty.js';
import {campaignSummary,campaignArchive,saveCampaignSummary} from '../src/game/CampaignChronicle.js';
import {checkpoint,readCheckpoint,parseImport,exportSlot,writeSlot} from '../src/game/SaveStore.js';
import {realCatalog} from './real-catalog.mjs';

const data=await realCatalog();
const levels=difficulties.map(d=>d.id);
const storage=new Map();
globalThis.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};

test('四剧本 51 组开局按本方实有城将和边境评估，难度不改钱粮、兵将、随机流或外交底账',()=>{
  assert.deepEqual(levels,['novice','standard','veteran','expert']);
  let cases=0;
  for(const s of data.scenarios)for(const ruler of s.rulers){
    const initial=new GameModel(data,s.id,ruler,5636);
    assert.equal(initial.state.difficulty,'standard');
    const own=initial.ownedCities(),risk=openingRisk(s,ruler);
    assert.equal(own.length,risk.cities);
    assert.equal(own.flatMap(c=>initial.generals(c.id)).length,risk.officers);
    assert.equal(own.filter(c=>initial.adjacent(c).some(t=>t.owner && t.owner!==ruler)).length,risk.fronts);
    assert.ok(risk.label && risk.advice);
    for(const id of levels){
      const g=new GameModel(data,s.id,ruler,5636,id);
      assert.equal(difficultyOf(g.state).id,id);
      for(const k of ['random','cities','goods','diplomacy','arrivals'])
        assert.deepEqual(g.state[k],initial.state[k],ruler+'/'+k);
    }
    cases++;
  }
  assert.equal(cases,51);
});

test('四档经自动备份、手动导出导入、个人纪事保留，老记录缺省标准，损坏项独立过滤',()=>{
  for(const [i,difficulty] of levels.entries()){
    const s=data.scenarios[i],g=new GameModel(data,i,s.rulers[0],5678,difficulty);
    assert.ok(checkpoint(g.state));
    assert.equal(readCheckpoint().state.difficulty,difficulty);
    writeSlot(1,g.state);
    const raw=JSON.parse(exportSlot(1));
    assert.equal(parseImport(JSON.stringify(raw)).state.difficulty,difficulty);
    delete raw.state.difficulty;
    assert.equal(parseImport(JSON.stringify(raw)).state.difficulty,'standard');
    const summary=campaignSummary(g.state,s);
    saveCampaignSummary(summary);
    assert.equal(campaignArchive()[0].difficulty,difficulty);
    const old={...summary,id:'legacy'};
    delete old.difficulty;
    saveCampaignSummary(old);
    saveCampaignSummary({...summary,id:'broken',difficulty:'invalid'});
    assert.equal(difficultyOf(campaignArchive()[0]).id,'standard');
    assert.equal(campaignArchive()[1].difficulty,difficulty);
  }
});

test('异常难度拒绝开局、恢复和导入，不顶替可用检查点',()=>{
  const g=new GameModel(data,0,'曹操',5678,'veteran');
  checkpoint(g.state);
  writeSlot(1,g.state);
  const raw=JSON.parse(exportSlot(1));
  for(const id of [null,{},['standard'],1,'','toString','__proto__','hell']){
    assert.throws(()=>new GameModel(data,0,'曹操',42,id),/难度/);
    raw.state.difficulty=id;
    assert.throws(()=>GameModel.restore(raw.state),/难度/);
    assert.throws(()=>parseImport(JSON.stringify(raw)));
    assert.throws(()=>checkpoint(raw.state));
    assert.equal(readCheckpoint().state.difficulty,'veteran');
  }
});

test('局中指引按预警、饥荒、近失城、批量治理和孤城依次判断，过期预警不占位',()=>{
  const home={name:'江夏',food:700},lost={name:'长沙',lostBy:'刘备',lostMonth:2400};
  const own=[home],warnings=[];
  const g={state:{year:200,month:1,diplomacy:{warnings}},cities:[home,lost],player:'刘备',
    ownedCities:()=>own,foodOutlook:()=>({needed:0}),expeditionTargets:()=>[]};
  const title=()=>campaignGuidance(g).title;
  assert.equal(title(),'重整防线');
  home.famine=1;
  assert.equal(title(),'江夏缺粮');
  warnings.push({target:'刘备',until:2402});
  assert.equal(title(),'合讨在即');
  g.state.month=4;home.famine=0;
  assert.equal(title(),'孤城自保');
  own.push(home);
  assert.equal(title(),'休兵整备');
  for(let i=2;i<15;i++)own.push(home);
  assert.equal(title(),'分治前后方');
});

test('孤城只展示当前可以签订的停战草案，预览不扣费，签约照常结算，期满前不重复推荐',async()=>{
  const {peaceDraft}=await import('../src/jade/campaignDifficulty.js');
  const {sendEnvoy}=await import('../src/game/Diplomacy.js');
  const g=new GameModel(data,3,'公孙康',56,'novice'),home=g.ownedCities()[0];
  const previous=structuredClone(g.state);
  assert.equal(openingRisk(data.scenarios[3],g.player).label,'孤城险局');
  assert.equal(openingRisk(data.scenarios[1],'曹操').label,'一城多敌');
  assert.match(campaignGuidance(g).text,/只有一条出路/);
  const d=peaceDraft(g);
  assert.equal(d.ruler,'曹丕');
  assert.deepEqual(g.state,previous);
  const amount=home.money;
  home.money=0;
  assert.equal(peaceDraft(g),undefined);
  home.money=amount;
  sendEnvoy(g,home,d.ruler,d.key);
  assert.equal(home.money,amount-20);
  assert.equal(peaceDraft(g),undefined);
  assert.equal(campaignGuidance(g).title,'休兵整备');
  assert.equal(peaceDraft(new GameModel(data,2,'曹操',56)),undefined);
});

test('孤城周边没有敌国时只指引进驻空城，休战后按仍可出兵的方向调整',async()=>{
  const {peaceDraft}=await import('../src/jade/campaignDifficulty.js');
  const {sendEnvoy}=await import('../src/game/Diplomacy.js');
  for(const [id,ruler] of [[0,'刘焉'],[0,'张邈'],[1,'张邈']]){
    const g=new GameModel(data,id,ruler,5901);
    assert.ok(g.expeditionTargets(g.ownedCities()[0]).every(t=>!t.owner));
    const before=structuredClone(g.state);
    assert.equal(peaceDraft(g),undefined);
    for(const text of [openingRisk(data.scenarios[id],ruler).advice,campaignGuidance(g).text]){
      assert.match(text,/空城/);
      assert.doesNotMatch(text,/停战|议和|求和|侦察/);
    }
    assert.deepEqual(g.state,before);
  }
  const g=new GameModel(data,1,'曹操',20261416),home=g.ownedCities()[0];
  assert.match(campaignGuidance(g).text,/2 家邻国/);
  const peace=peaceDraft(g);
  sendEnvoy(g,home,peace.ruler,peace.key);
  assert.match(campaignGuidance(g).text,/侦察.*空城/);
  const next=peaceDraft(g);
  assert.notEqual(next.ruler,peace.ruler);
  sendEnvoy(g,home,next.ruler,next.key);
  assert.doesNotMatch(campaignGuidance(g).text,/侦察|停战/);
  const free=g.expeditionTargets(home);
  assert.equal(free.length,1);
  free[0].owner=peace.ruler;
  assert.equal(campaignGuidance(g).title,'休兵整备');
});
