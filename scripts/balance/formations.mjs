// Refresh the standalone map with live game formations. Keep the per-city
// terrain notes in the HTML. No browser state, slots or checkpoint required.
import assert from 'node:assert/strict';
import { readFileSync,writeFileSync } from 'node:fs';
import { fixture } from './siege.mjs';
import { siegeFormation } from '../../src/game/AlliedArmies.js';
import { campaignFronts } from '../../src/game/BattleFronts.js';
import { CITY_POSITIONS,EXPEDITION_NEIGHBORS } from '../../src/game/MapData.js';
import { alive,distance } from '../../src/game/BattleCore.js';
import { gateHouses } from '../../src/game/TerrainKinds.js';
import { difficulties } from '../../src/game/Difficulty.js';
import { createBattleRun } from '../../src/game/BattleSimulation.js';

const file=new URL('../../docs/战场平衡/全城布阵图.html',import.meta.url);
const shell=readFileSync(file,'utf8');
const embedded=/<script type="application\/json" id="maps">([\s\S]*?)<\/script>/;
const previous=JSON.parse(shell.match(embedded)[1]);
const names=Object.keys(CITY_POSITIONS);
const terrain={wall:'#',city:'C',gate:'+',mountain:'M',river:'~',bridge:'b',ford:'f',plain:'.',grass:'g',forest:'F',camp:'K',village:'V',null:' '};
const coords=list=>list.map(p=>[p.x,p.y]);

function capture(to,from,flank,difficulty) {
  const game=fixture({to,from,flank,difficulty,seed:17,columnSize:5,guardSize:flank?10:5});
  const b=game.battle;
  const side=s=>coords(b.units.filter(u=>u.side===s&&alive(u)));
  const start=side('enemy'),notice=b.command.notice.text;
  game.finishBattle=()=>{game.state.battle=null;return true};
  const run=createBattleRun(game);
  let day;
  while(!run.finished){
    day=b.turn;
    run.step();
    if(b.units.some(u=>u.troops<u.initialTroops))break;
  }
  return [start,notice,day,side('player'),side('enemy')];
}

const data={};
let count=0;
for(const [to,city] of names.entries()){
  const c=campaignFronts[city],entries=EXPEDITION_NEIGHBORS[city];
  const answers=previous[city].answers;
  assert.equal(answers.length,2);
  const record=data[city]={title:c.name,answers,routes:{},maps:{}};
  for(const from of entries){
    const r=c.roads[from];
    record.routes[from]=[r.name,r.routes.map(p=>p[0]).join('、'),r.tactic];
    for(const flank of ['',...entries.filter(f=>f!==from)]){
      const columns=[from,flank].filter(Boolean).map(f=>({source:{id:names.indexOf(f)},attackers:Array(5).fill({troops:1000})}));
      const n=columns.length*5,m=siegeFormation(to,columns,n);
      const rows=m.tiles.map(row=>row.map(t=>{assert.ok(t in terrain);return terrain[t]}).join(''));
      const defend=m.defenderSpawns.slice(0,n),attack=m.attackerSpawns.slice(0,n);
      const far=defend.filter(p=>p.y>=m.court.height);
      const gap=far.length===2?distance(...far):0;
      const snapshots=difficulties.map(({id})=>capture(city,from,flank,id));
      const key=[from,flank].filter(Boolean).join('/');
      const gates=gateHouses(m).map(({x,y,pair,name})=>[x,y,pair?2:1,name]);
      assert.ok(gates.length || m.posts?.length,city+' 缺少城门或防区');
      const map=record.maps[key]=[rows,coords(attack),coords(defend),gates,m.court.height,gap,snapshots];
      if(m.posts)map.push(m.posts.map(({x,y,name})=>[x,y,name]));
      count++;
    }
  }
}
assert.equal(count,358);
const json=JSON.stringify(data).replaceAll(':[[[',':\n[[[').replaceAll('":{"title"','":\n{"title"');
const result=shell.replace(embedded,(_,old)=>_.replace(old,json));
if(process.argv.includes('--check'))assert.ok(result===shell,'布阵图已过期，请运行 node scripts/balance/formations.mjs');
else writeFileSync(file,result);
console.log(count+' 条进路 × '+difficulties.length+' 档开局与首次交战');
