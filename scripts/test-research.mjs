import assert from 'node:assert/strict';
import test from 'node:test';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {additionalOfficer,extraCast} from '../src/game/ScenarioPeople.js';
import {researchUsed,researchLimit,researchPath,advanceResearch,prepareOfficer,trainingBonus,setResearch,train} from '../src/game/Cultivation.js';
import {officers} from '../src/game/OfficerDefinitions.js';
const catalog=await realCatalog();
test('原始、扩展和自建武将都只有统武智，默认按最高基础属性研修',()=>{
  const all=[...Object.keys(officers).map(name=>prepareOfficer({name})),
    ...Object.keys(extraCast).map(name=>additionalOfficer(name,name)),
    additionalOfficer('陈春','created-vassal',{build:'steward',arms:'步兵'})];
  for(const p of all){
    assert.ok(!('politics' in p || 'charisma' in p));
    assert.equal(({command:p.leadership,vanguard:p.force,strategy:p.intelligence})[researchPath(p)],Math.max(p.force,p.intelligence,p.leadership));
    assert.equal(researchUsed(p),0);
  }
});
test('五档共享总上限，满级仍可研修，被俘暂停，归顺续修',()=>{
  for(const [tier,cap] of [20,18,16,14,12].entries()){
    const g={tier,level:25,owner:'刘备',status:'active',researchPath:'strategy'};
    assert.equal(researchLimit(g),cap);
    for(let i=0;i<6;i++)advanceResearch(g);
    g.status='captive';
    for(let i=0;i<6;i++)advanceResearch(g);
    assert.equal(researchUsed(g),1);
    Object.assign(g,{status:'active',owner:'孙权',focus:true,researchPath:'command'});
    for(let i=0;i<4*cap;i++)advanceResearch(g);
    assert.equal(trainingBonus(g,'command'),cap-1);
    assert.equal(researchUsed(g),cap);
  }
});
test('月末实际推进，改修保留两个月进度，战术流派不改变研修，重点四月一点',()=>{
  const g=new GameModel(catalog,2,'刘备',5901);
  const city=g.ownedCities()[0], p=g.generals(city.id).find(p=>p.name==='诸葛亮');
  g.runAI=()=>{};
  p.level=25;
  const turn=n=>{for(let i=0;i<n;i++)g.endMonth();};
  const start=g.intelligence(p);
  turn(2);
  assert.equal(p.research.strategy,4);
  setResearch(g,city.id,p.id,'command');
  train(g,city.id,p.id,'civil');
  train(g,city.id,p.id,'focus');
  turn(4);
  assert.equal(trainingBonus(p,'command'),1);
  const capacity=g.maxTroops(p);
  train(g,city.id,p.id,'focus');
  setResearch(g,city.id,p.id,'strategy');
  turn(4);
  assert.equal(g.intelligence(p),start+1);
  assert.equal(g.maxTroops(p),capacity);
  assert.equal(p.path,'civil');
});
