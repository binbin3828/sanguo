import assert from 'node:assert/strict';
import test from 'node:test';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {knownContacts,knownDefender} from '../src/game/Envoy.js';
import {isProtected} from '../src/game/Treaties.js';
import {perspective} from '../src/game/RivalCouncil.js';
import {rankOfficerOrder} from '../src/game/OfficerRosterOrder.js';

const catalog=await realCatalog();
function setup(){
  const game=new GameModel(catalog,2,'刘备',5901);
  const home=game.ownedCities()[0];
  const city=game.cities.find(c=>c.generals.some(p=>p.name==='张辽'));
  const target=city.generals.find(p=>p.name==='张辽');
  const opts={targetId:target.id,targetOwner:city.owner,targetCityId:city.id};
  const actors=game.availableGenerals(home.id,'alienate');
  home.money=1000;
  return {game,home,city,target,opts,actors};
}

test('旧报跨年可离间、招揽，策反和战场仍须当月侦察，电脑看不到玩家名单',()=>{
  const {game,home,city,target,opts,actors}=setup();
  game.state.month=12;
  const report=game.recordCityIntel(city);
  const before=structuredClone(report);
  game.state.year++;
  game.state.month=1;
  target.loyalty=32;
  assert.equal(game.currentCityIntel(city),null);
  assert.equal(knownDefender(game,city,target.id,'counterespionage'),undefined);
  assert.equal(knownDefender(game,city,target.id,'alienate').loyalty,91);
  assert.equal(knownContacts(perspective(game,'孙权'),isProtected).length,0);
  const draft={...opts,type:'canvass',cityId:home.id};
  assert.equal(rankOfficerOrder(game,draft).hint,'按预计成功率');
  assert.throws(()=>game.action(home.id,'counterespionage',actors[0].id,opts),/本月情报/);
  game.action(home.id,'alienate',actors[0].id,opts);
  game.action(home.id,'canvass',actors[1].id,opts);
  assert.deepEqual(report,before);
});

test('旧档按城报回填，调离只显示原城，重侦后按人物 ID 去重',()=>{
  const {game,home,city,target,opts,actors}=setup();
  game.recordCityIntel(city);
  delete game.state.officerIntel;
  const other=game.cities.find(c=>c!==city && c.owner===city.owner);
  city.generals.splice(city.generals.indexOf(target),1);
  other.generals.push(target);
  target.cityId=other.id;
  target.loyalty=73;
  game.state.month++;
  game.recordCityIntel(city);
  const rows=()=>knownContacts(game,isProtected).filter(t=>t.person.id===target.id);
  assert.equal(rows()[0].cityId,city.id);
  assert.equal(rows()[0].person.loyalty,91);
  assert.match(rows()[0].reason,/去向有变/);
  assert.throws(()=>game.action(home.id,'alienate',actors[0].id,opts),/去向有变/);
  game.recordCityIntel(other);
  assert.equal(rows().length,1);
  assert.equal(rows()[0].cityId,other.id);
  assert.equal(rows()[0].person.loyalty,73);
  assert.equal(knownDefender(game,city,target.id,'canvass'),undefined);
});
