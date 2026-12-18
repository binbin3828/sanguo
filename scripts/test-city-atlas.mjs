import test from 'node:test';
import assert from 'node:assert/strict';
import { realCatalog } from './real-catalog.mjs';
import { GameModel, MAX_GENERAL_LEVEL } from '../src/game/GameModel.js';
import { cityAtlasEntry, cityOutlook } from '../src/jade/cityAtlas.js';
import { levyQuota } from '../src/game/Governance.js';
import { monthIndex } from '../src/game/Recovery.js';

const catalog=await realCatalog();
const start=()=>new GameModel(catalog,2,'刘备',5404);
const town=(game,name)=>game.cities.find(c=>c.name===name);

test('天下城略只读公开特产，敌城和空城不会计算或展示经营实况',()=>{
  const game=start();
  for(const owner of ['曹操',null,'']) {
    const hidden=new Proxy({name:'徐州',owner,id:13},{get(target,key){
      if (!Object.hasOwn(target,key)) throw Error('越权读取 '+key);
      return target[key];
    }});
    assert.match(cityAtlasEntry(game,hidden,true),/泗水商路/);
    assert.equal(cityOutlook(game,hidden),'');
  }
  for(const c of game.cities)c.owner=game.player;
  const before=structuredClone(game.state);
  for(const c of game.cities){
    assert.ok(cityOutlook(game,c),c.name);
    assert.doesNotMatch(cityOutlook(game,c),/undefined|NaN/);
  }
  assert.equal(game.cities.length,38);
  assert.deepEqual(game.state,before);
});

test('城略按当前库存、季度和征兵记录估算，税款封顶、跨年和伤兵批次与结算口径一致',()=>{
  const game=start();
  const c=town(game,'桂阳'), x=town(game,'小沛'), r=town(game,'零陵');
  for(const city of [c,x,r])city.owner=game.player;
  Object.assign(c,{commerce:201,farming:403,money:29999,food:100});
  game.state.month=5;
  assert.equal(cityOutlook(game,c),'6 月收粮 106 · 6 月商税 1 金');
  game.state.month=6;
  assert.equal(cityOutlook(game,c),'10 月收粮 106 · 9 月商税 1 金');
  Object.assign(c,{food:30000,money:30000});
  game.state.month=12;
  assert.equal(cityOutlook(game,c),'6 月收粮 0 · 3 月商税 0 金');
  x.drafted=20;
  const quota=levyQuota(x);
  assert.equal(cityOutlook(game,x),'本月剩余兵额 '+quota.remaining+' / '+quota.limit);
  const now=monthIndex(game.state);
  r.recovery={[now]:17,[now+1]:8};
  assert.equal(cityOutlook(game,r),'伤兵休养 25 人，本月底归队 17 人');
});

test('城略所列受训者与驻地规则一致，排除离城、出征、满级、武职不符或已易主者',()=>{
  const game=start(), city=town(game,'江夏');
  const g=game.generals(city.id).find(p=>p.name==='周仓');
  assert.equal(cityOutlook(game,city),'周仓可受训');
  g.armsType='水兵';
  assert.equal(cityOutlook(game,city),'周仓可受训');
  game.orders.push({type:'battle',personIds:[g.id]});
  assert.doesNotMatch(cityOutlook(game,city),/周仓/);
  game.orders.pop();
  for (const change of [{level:MAX_GENERAL_LEVEL},{armsType:'弓兵'},{owner:'孙权'},{status:'free'}]) {
    const before={...g};
    Object.assign(g,change);
    assert.doesNotMatch(cityOutlook(game,city),/周仓/);
    Object.assign(g,before);
  }
  city.owner='曹操';
  assert.equal(cityOutlook(game,city),'');
});
