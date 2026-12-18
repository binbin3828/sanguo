// node scripts/verify-path-migration.mjs [directory containing round 54's
// src/game, scripts/real-catalog.mjs and data/dat.xml] [output JSON path]
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {GameModel} from '../src/game/GameModel.js';
import {realCatalog} from './real-catalog.mjs';
import {parseImport,readSlot,writeSlot} from '../src/game/SaveStore.js';
import {createBattleRun} from '../src/game/BattleSimulation.js';
import {arts,artId} from '../src/game/BattleArts.js';
import {skillLearningPath} from '../src/game/BattleCore.js';

const root=resolve(process.argv[2] || 'test-results/round55/v54');
const output=resolve(process.argv[3] || 'test-results/round55/migration.json');
const legacy=path=>import(pathToFileURL(resolve(root,path)));
const {GameModel:OldGame}=await legacy('src/game/GameModel.js');
const {realCatalog:oldCatalog}=await legacy('scripts/real-catalog.mjs');
const oldStore=await legacy('src/game/SaveStore.js');
const {createBattleRun:oldRun}=await legacy('src/game/BattleSimulation.js');
const {artId:oldArt,arts:oldArts}=await legacy('src/game/BattleArts.js');
const {skillLearningPath:oldSkills}=await legacy('src/game/BattleCore.js');
const data=await oldCatalog(),now=await realCatalog();
const additions=new Map(Object.entries(arts).filter(([,a])=>a.hero).map(([id,a])=>[a.hero,id]));
assert.equal(additions.size,32);
assert.equal(Object.keys(oldArts).length,34,'请提供未经改写的第 54 轮源码');
const files=new Map();
globalThis.localStorage={getItem:key=>files.get(key)??null,setItem:(key,value)=>files.set(key,value)};
const imports={openings:0,prepared:0,deployment:0,midBattle:0};
const openings=[],settled=[],legacyHeroes=new Set(),modernHeroes=new Set(),allHeroes=new Set();
const saved=value=>JSON.parse(JSON.stringify(value));

// Produce bytes through the genuine previous writer. Load the identical bytes
// independently in both releases, including the current manual save round trip.
function migrate(old,stage){
  oldStore.writeSlot(1,old.state);
  const raw=oldStore.exportSlot(1);
  const before=oldStore.parseImport(raw).state;
  const after=parseImport(raw).state;
  assert.deepEqual(after,before,stage+' 迁移改变了第 54 轮存档');
  writeSlot(2,after);
  const game=GameModel.restore(readSlot(2).state,now);
  const prior=OldGame.restore(before,data);
  assert.deepEqual(game.state,prior.state,stage+' 二次读档不一致');
  imports[stage]++;
  return {prior,game};
}

for(const s of data.scenarios){
  const old=new OldGame(data,s.id,s.rulers[0],5500+s.id);
  const {prior,game}=migrate(old,'openings');
  assert.equal(game.cities.length,38);
  const roster=g=>g.cities.flatMap(c=>c.generals).concat(g.state.arrivals.map(a=>a.general));
  const current=roster(game);
  // Include arrivals, not only officers immediately available at the palace.
  // Use the old model's actual unit factory for the pre-upgrade field form.
  for(const person of roster(prior)){
    if(!additions.has(person.name))continue;
    const migrated=current.find(g=>g.name===person.name);
    assert.equal(artId(migrated),additions.get(person.name),person.name);
    for(const side of ['player','enemy']){
      const [legacyUnit]=prior.battleUnits([person],side,[{x:2,y:2}],person.owner);
      const [freshUnit]=game.battleUnits([migrated],side,[{x:2,y:2}],migrated.owner);
      assert.equal(artId(legacyUnit),oldArt(legacyUnit));
      assert.deepEqual(skillLearningPath(legacyUnit),oldSkills(legacyUnit));
      assert.equal(freshUnit.buildRules,1);
      assert.equal(artId(freshUnit),additions.get(person.name));
      assert.equal(skillLearningPath(freshUnit).get(artId(freshUnit)),12);
    }
    allHeroes.add(person.name);
  }
  openings.push({scenario:s.id,year:s.year,ruler:game.player,cities:game.cities.length,
    roster:current.length,random:game.state.random});
}
assert.equal(openings.length,4);
assert.equal(allHeroes.size,32);

// Keep the catalogue's cities, appointments, arms and equipment. For veteran
// cases raise level, experience, forces and stores in the *old* model before
// opening the battle. No test writes an art, trait, battlefield or rules flag.
const routes=[
  [0,'南皮','濮阳',1],[0,'邺','洛阳',12],
  [1,'许昌','建业',20],[1,'长安','宛城',11],
  [2,'柴桑','长沙',17],[2,'襄阳','长沙',12],
  [3,'建业','寿春',20],[3,'许昌','建业',12]
];
function prepare(scenario,from,to,level,defend,seed){
  const source=data.names.indexOf(from),target=data.names.indexOf(to);
  const ruler=data.scenarios[scenario].cities[defend?target:source].owner;
  const old=new OldGame(data,scenario,ruler,seed);
  const home=old.city(source),dest=old.city(target);
  assert.ok(old.adjacent(home).includes(dest) && home.owner!==dest.owner);
  for(const c of [home,dest]){
    if(level===1)continue;
    c.food=2500;
    for(const g of old.battleDefenders(c)){
      g.level=level;
      g.experience=[11,17].includes(level)?98:15;
      g.troops=Math.min(old.maxTroops(g),additions.has(g.name)?1650:1000);
    }
  }
  return {old,source,target};
}
function open(game,source,target,defend) {
  const home=game.city(source),dest=game.city(target);
  const chosen=c=>game.battleDefenders(c).sort((a,b)=>Number(additions.has(b.name))-Number(additions.has(a.name))).slice(0,3);
  const column=chosen(home);
  if(defend){
    game.startDefenseBattle(home,dest,column,1200);
    game.battle.deployment.selectedIds=chosen(dest).map(g=>g.id);
  }else game.openAttackBattle(home,dest,column,1200,0);
}
function deploy(game){
  if(game.battle.deployment)game.deployDefenders([...game.battle.deployment.selectedIds]);
}
function checkUnits(battle,fresh){
  assert.equal(battle.cityRules,1);
  assert.equal(battle.buildRules,fresh?1:undefined);
  const names=[];
  for(const u of battle.units.filter(u=>u.personId!=null)){
    assert.equal(u.buildRules,battle.buildRules,u.name);
    if(!fresh){
      assert.equal(u.fieldPath,undefined,u.name);
      assert.equal(artId(u),oldArt(u),u.name);
      assert.deepEqual(skillLearningPath(u),oldSkills(u),u.name);
    }
    if(!additions.has(u.name))continue;
    if(fresh){
      assert.equal(artId(u),additions.get(u.name));
      assert.equal(skillLearningPath(u).get(artId(u)),12);
      modernHeroes.add(u.name);
    }else{
      assert.ok(['fieldAid','breakingRanks'].includes(artId(u)),u.name);
      legacyHeroes.add(u.name);
    }
    names.push(u.name);
  }
  assert.ok(names.length);
  return names;
}

let checkedActions=0,newRuleBattles=0;
for(const [index,[scenario,from,to,level]] of routes.entries())for(const defend of [false,true]){
  const seed=55540+2*index+Number(defend);
  const label=from+'→'+to+' '+(defend?'守':'攻')+' L'+level;
  const {old,source,target}=prepare(scenario,from,to,level,defend,seed);
  // A battle STARTED after importing an old campaign must use the new rules.
  const {game:fresh}=migrate(old,'prepared');
  open(fresh,source,target,defend);
  deploy(fresh);
  checkUnits(fresh.battle,true);
  writeSlot(3,fresh.state);
  checkUnits(GameModel.restore(readSlot(3).state,now).battle,true);
  newRuleBattles++;
  open(old,source,target,defend);
  if(defend){
    const {game}=migrate(old,'deployment');
    assert.deepEqual(game.battle.deployment,old.battle.deployment);
    deploy(old);
    deploy(game);
    assert.deepEqual(saved(game.battle),saved(old.battle),label+' 守城选将');
    checkUnits(game.battle,false);
  }
  const heroes=checkUnits(old.battle,false);
  // Find the actual halfway action in the previous engine, including a
  // possible move without an attack. Continue both games from that one file.
  const reference=OldGame.restore(old.state,data),full=oldRun(reference);
  while(!full.finished)full.step();
  assert.ok(full.actions>=2,label);
  const half=Math.floor(full.actions/2),opening=oldRun(old);
  for(let i=0;i<half;i++)opening.step();
  assert.ok(!opening.finished);
  const startTurn=old.battle.turn;
  const {prior,game}=migrate(old,'midBattle');
  checkUnits(game.battle,false);
  const a=oldRun(prior,opening.selectedId),b=createBattleRun(game,opening.selectedId);
  const former=prior.battle,current=game.battle;
  const levelsAtImport=new Map(current.units.map(u=>[u.personId,u.level]));
  const seedAtImport=current.rngState;
  while(!a.finished && !b.finished){
    const step=label+' 第 '+(half+a.actions+1)+' 步';
    assert.deepEqual(b.step(),a.step(),step+' 行动');
    assert.equal(b.selectedId,a.selectedId,step+' 下一武将');
    assert.equal(current.rngState,former.rngState,step+' 战场种子');
    assert.deepEqual(game.state.random,prior.state.random,step+' 天下随机流');
    for(const key of ['turn','weather','units','supplies','log'])assert.deepEqual(current[key],former[key],step+' '+key);
    checkedActions++;
  }
  assert.ok(a.finished && b.finished,label+' 结束时机');
  assert.equal(half+a.actions,full.actions,label+' 旧版读档与连续战斗步数');
  const report=game.state.lastBattleReport;
  assert.ok(report,label+' 应有战报');
  assert.deepEqual(report,prior.state.lastBattleReport,label+' 两版战报');
  assert.deepEqual(report,reference.state.lastBattleReport,label+' 未中断原战报');
  assert.deepEqual(game.state.random,reference.state.random,label+' 未中断原随机流');
  for(const city of prior.cities)assert.deepEqual(game.city(city.id).recovery,city.recovery,label+' '+city.name+'伤兵归队');
  assert.deepEqual(game.cities,prior.cities,label+' 兵员、物品、领地结算');
  assert.deepEqual(game.state.chronicle,prior.state.chronicle,label+' 生涯与纪事');
  checkUnits(current,false);
  const promotions=current.units.filter(u=>u.personId!=null && u.level>levelsAtImport.get(u.personId))
    .map(u=>({name:u.name,from:levelsAtImport.get(u.personId),to:u.level,legacyArt:artId(u)}));
  settled.push({scenario,from,to,mode:defend?'defend':'attack',level,seed,heroes,startTurn,seedAtImport,promotions,
    fullActions:full.actions,savedAfter:half,compared:b.actions,winner:report.winner,
    finalBattleSeed:current.rngState,random:game.state.random});
}
assert.deepEqual(legacyHeroes,modernHeroes);
const result={from:54,to:55,passed:true,imports,totalImports:Object.values(imports).reduce((a,b)=>a+b,0),
  checks:{newRuleBattles,attack:settled.filter(r=>r.mode==='attack').length,defend:settled.filter(r=>r.mode==='defend').length,
    promotionsAfterImport:settled.reduce((n,r)=>n+r.promotions.length,0),
    perAction:['order','nextOfficer','turn','units','supplies','weather','battleLog','battleSeed','campaignRandom'],
    settlement:['lastBattleReport','campaignRandom','troopRecovery','cities','chronicle']},
  openings,rosterHeroes:[...allHeroes],deployedHeroes:[...legacyHeroes],
  battles:settled.length,checkedActions,settled};
await mkdir(dirname(output),{recursive:true});
await writeFile(output,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({imports,battles:settled.length,heroes:allHeroes.size,deployed:legacyHeroes.size,checkedActions,output}));
