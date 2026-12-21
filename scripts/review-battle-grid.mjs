// Compare one render's occupancy lookups on identical deployments, excluding DOM and GPU work.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {routes,pairs} from './balance/siege.mjs';
import {CITY_POSITIONS} from '../src/game/MapData.js';
import {makeBattleMap,MAX_BATTLE_GENERALS,battleOccupants,occupantAt} from '../src/game/BattleCore.js';

const cities=Object.keys(CITY_POSITIONS);
const boards=[...routes,...pairs].map(({from,to,flank})=>{
  const attack=[from,flank].filter(Boolean).map(name=>({sourceId:cities.indexOf(name),count:MAX_BATTLE_GENERALS}));
  const defense=flank?attack.map(({sourceId,count})=>({againstSourceId:sourceId,count})):null;
  const map=makeBattleMap(attack[0].sourceId,cities.indexOf(to),attack,defense);
  const units=[...map.attackerSpawns,...map.defenderSpawns].map(p=>({...p,troops:1000,status:{}}));
  const battle={map,units};
  const cells=battleOccupants(battle);
  for(let i=0;i<cells.length;i++)assert.equal(cells[i],occupantAt(battle,i%map.width,Math.floor(i/map.width)));
  return battle;
});

function measure(indexed){
  const start=performance.now();
  let count=0;
  for(const battle of boards){
    const {width,height}=battle.map;
    const cells=indexed?battleOccupants(battle):null;
    for(let i=0;i<width*height;i++){
      const unit=cells?cells[i]:occupantAt(battle,i%width,Math.floor(i/width));
      if(unit)count++;
    }
  }
  const elapsed=performance.now()-start;
  assert.equal(count,boards.reduce((n,b)=>n+b.units.length,0));
  return elapsed;
}
const scan=[],indexed=[];
for(let i=0;i<12;i++){
  for(const useIndex of i%2?[true,false]:[false,true]){
    const time=measure(useIndex);
    if(i>=3)(useIndex?indexed:scan).push(time);
  }
}
const median=samples=>Number(samples.sort((a,b)=>a-b)[4].toFixed(3));
console.log(JSON.stringify({node:process.version,routes:routes.length,pairs:pairs.length,
  cells:boards.reduce((n,{map})=>n+map.width*map.height,0),scanMs:median(scan),indexedMs:median(indexed)}));
