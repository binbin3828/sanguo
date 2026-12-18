// Pass a directory containing the previous release's src/game, data/dat.xml and scripts/real-catalog.mjs.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {GameModel} from '../src/game/GameModel.js';
import {realCatalog} from './real-catalog.mjs';
import {parseImport,writeSlot,readSlot} from '../src/game/SaveStore.js';
import {createBattleRun} from '../src/game/BattleSimulation.js';
import {citySpecialty} from '../src/game/CitySpecialties.js';

if(!process.argv[2])throw Error('请传入第 53 轮源代码目录');
const legacy=path=>import(pathToFileURL(resolve(process.argv[2],path)));
const {GameModel:OldGame}=await legacy('src/game/GameModel.js');
const {realCatalog:oldCatalog}=await legacy('scripts/real-catalog.mjs');
const {writeSlot:writeOld}=await legacy('src/game/SaveStore.js');
const {createBattleRun:oldRun}=await legacy('src/game/BattleSimulation.js');
const data=await oldCatalog(),now=await realCatalog();
const files=new Map();
globalThis.localStorage={getItem:key=>files.get(key)??null,setItem:(key,value)=>files.set(key,value)};

let imports=0;
function migrate(old) {
  const before=writeOld(1,old.state);
  const updated=parseImport(JSON.stringify(before)).state;
  for(const key of ['random','orders','cities','year','month','diplomacy','battle'])
    assert.deepEqual(updated[key],before.state[key],key+' 在迁移时发生变化');
  writeSlot(2,updated);
  const game=GameModel.restore(readSlot(2).state,now);
  assert.equal(game.cities.filter(citySpecialty).length,38);
  imports++;
  return game;
}

for(const scenario of data.scenarios) {
  const old=new OldGame(data,scenario.id,scenario.rulers[0],54);
  const game=migrate(old);
  assert.deepEqual(game.state.random,old.state.random);
}
const settled=[];
for(const [from,to] of [['柴桑','长沙'],['天水','汉中'],['零陵','桂阳'],['桂阳','零陵']])for(const defend of [false,true]){
  const id=name=>data.names.indexOf(name);
  const ruler=data.scenarios[2].cities[id(defend?to:from)].owner;
  const old=new OldGame(data,2,ruler,5454);
  const home=old.city(id(from)),target=old.city(id(to));
  const troops=old.battleDefenders(home).slice(0,2);
  if(defend) {
    old.startDefenseBattle(home,target,troops,900);
    const game=migrate(old);
    const selected=old.battleDefenders(target).slice(0,2).map(p=>p.id);
    game.deployDefenders(selected);
    old.deployDefenders(selected);
    assert.deepEqual(game.battle.units,old.battle.units);
  } else old.openAttackBattle(home,target,troops,900,0);
  assert.equal(old.battle.cityRules,undefined);
  const run=oldRun(old);
  run.step();
  const game=migrate(old);
  const replay=createBattleRun(game,run.selectedId);
  while(!run.finished && !replay.finished)assert.deepEqual(replay.step(),run.step());
  assert.ok(run.finished && replay.finished);
  assert.deepEqual(game.state.lastBattleReport,old.state.lastBattleReport);
  // The battle report only lists the player's wounded. Check both sides.
  for(const c of old.cities)assert.deepEqual(game.city(c.id).recovery,c.recovery,c.name+'伤兵归队计划');
  assert.deepEqual(game.state.random,old.state.random);
  const recovery=Object.fromEntries(game.cities.filter(c=>c.recovery).map(c=>[c.name,c.recovery]));
  settled.push({from,to,defend,actions:replay.actions,winner:game.state.lastBattleReport.winner,recovery});
}
console.log(JSON.stringify({imports,settled}));
