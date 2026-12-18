// Assemble machine-readable results from the campaign, migration and front checks.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {citySpecialty,specialtyGroups} from '../src/game/CitySpecialties.js';
import {marchTerrain} from '../src/game/MarchTerrain.js';
import {rivalTargets} from '../src/game/RivalStrategy.js';
import {perspective} from '../src/game/RivalCouncil.js';
import {EXPEDITION_NEIGHBORS} from '../src/game/MapData.js';

const directory=process.argv[2]||'test-results/round54';
const out=process.argv[3]||'docs/天下城略';
const read=file=>readFileSync(join(directory,file),'utf8');
const logs=file=>read(file).split(/\r?\n/).filter(l=>l.startsWith('{"scenario"')).map(l=>JSON.parse(l));
const catalog=await realCatalog();
const sites=catalog.names.map(name=>{
  const {title,group,benefits,icon}=citySpecialty(name);
  return {name,title,category:specialtyGroups[group],icon,benefits};
});
assert.equal(new Set(sites.map(s=>s.title)).size,38);
const strategy=catalog.scenarios.map(s=>{
  const game=new GameModel(catalog,s.id,s.rulers[0],54);
  const changed=[];
  let evaluated=0,multiple=0;
  for(const c of game.cities.filter(c=>c.owner)){
    const options=rivalTargets(perspective(game,c.owner),c);
    evaluated+=options.length;
    if(options.length<2)continue;
    multiple++;
    // Subtract only the local value. Geography, diplomacy, ruler and tie breaks are identical.
    const baseline=options.slice().sort((a,b)=>(b.score-b.value)-(a.score-a.value)||a.target.id-b.target.id)[0];
    if(baseline!==options[0])changed.push({from:c.name,owner:c.owner,without:baseline.target.name,with:options[0].target.name});
  }
  return {year:s.year,evaluated,multiple,changed};
});
const fronts=JSON.parse(read('fronts.json')).map(({from,to,road,winner,orders,days,reason})=>{
  const {name,ground,focus,water,bridges,forest,mountain,open}=marchTerrain({name:from},{name:to});
  assert.equal(road,name);
  return {from,to,road,ground,focus,water,bridges,forest,mountain,open,winner,orders,days,reason};
});
assert.equal(fronts.length,108);
for(const [name,origins] of Object.entries(EXPEDITION_NEIGHBORS))
  assert.deepEqual(fronts.filter(r=>r.to===name).map(r=>r.from).sort(),origins.slice().sort());
const defensive=logs('defensive.log');
const attack=logs('campaign-final.log').map(({first,p95Ms,...row})=>row);
const extended=attack.pop();
const migration=JSON.parse(read('migration.log'));
assert.equal(migration.imports,16);
assert.equal(migration.settled.length,8);
assert.equal(attack.length,4);
assert.equal(extended.cities,38);
assert.equal(extended.result,'victory');
assert.equal(defensive.length,24);
for(const s of catalog.scenarios){
  const rows=defensive.filter(r=>r.scenario===s.year);
  assert.equal(rows.length,6);
  assert.equal(new Set(rows.map(r=>r.seed)).size,6);
  assert.equal(attack[s.id].scenario,s.id);
}
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
const totals={
  routes:fronts.length,attackerWins:fronts.filter(r=>r.winner==='player').length,actions:sum(fronts,'orders'),
  defensiveMonths:sum(defensive,'months'),defensiveBattles:sum(defensive,'battles'),
  attackBattles:sum(attack,'compared'),attackActions:sum(attack,'actions'),
  choices:sum(strategy,'multiple'),changes:strategy.reduce((n,s)=>n+s.changed.length,0)
};
mkdirSync(out,{recursive:true});
writeFileSync(join(out,'第54轮验证数据.json'),JSON.stringify({totals,sites,strategy,migration,defensive,attack,extended,fronts},null,2)+'\n');
console.log(totals);
