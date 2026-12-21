// Same scenarios, armies and random streams across builds. Run in Node, never in a user's save.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { fixture, routes, pairs } from './siege.mjs';
import { alive, distance, movementCost, tileAt } from '../../src/game/BattleCore.js';
import { createBattleRun } from '../../src/game/BattleSimulation.js';
import { frontPractice } from '../../src/game/FrontPractice.js';
import { realCatalog } from '../real-catalog.mjs';
import { difficulties } from '../../src/game/Difficulty.js';
import assert from 'node:assert/strict';

const cases = {
  practice: {},
  even: {},
  navy: {att:'水'},
  advantage: {at:1500,dt:1000},
  weak: {at:950,dt:1400},
  defense: {mode:'defend', recommend:true},
  lone: {guardSize:1},
  elite: {at:4300,dt:3100,level:20,prepare(armies) {
    const names=['刘备','关羽','张飞','马超','吕布'];
    armies[0].generals.forEach((g,i)=>Object.assign(g,{name:names[i],armsType:'骑兵',branch:'lancer',
      force:96,leadership:95,level:25}));
  }}
};
function check(b) {
  const cells=new Set();
  for(const u of b.units.filter(alive)){
    const key=u.x+','+u.y;
    assert.ok(!cells.has(key)&&Number.isFinite(movementCost(u,tileAt(b,u.x,u.y),b)),b.map.name+' '+key);
    cells.add(key);
  }
}
function run({scenario,from,to,flank,difficulty,seed},catalog) {
  const options={from,to,flank,seed,difficulty,columnSize:5,guardSize:flank?10:5,...cases[scenario]};
  const practice=scenario==='practice';
  const game=practice?frontPractice(catalog,to,from,flank,difficulty):fixture(options);
  const b=game.battle;
  if(practice){
    b.rngState=seed;
    b.forecast='晴';
    assert.equal(game.state.practice,true);
  }
  assert.equal(b.command.difficulty,difficulty);
  const attack=b.mode==='attack'?'player':'enemy';
  const guards=b.units.filter(u=>u.side!==attack);
  const outside=u=>u.y>=b.map.court.height;
  const isolated=u=>!guards.some(v=>v!==u&&alive(v)&&distance(v,u)<=2);
  const opening=guards.some(g=>outside(g)&&isolated(g));
  assert.ok(guards.some(g=>!distance(g,b.map.objective)));
  let winner,reason,firstHit=0,loss=null;
  if(!practice)game.finishBattle=(side,why)=>{winner=side;reason=why;game.state.battle=null;return true;};
  const sim=createBattleRun(game);
  check(b);
  while(!sim.finished){
    const day=b.turn;
    sim.step();
    if(!firstHit&&b.units.some(u=>u.troops<u.initialTroops))firstHit=day;
    if(!loss){
      const g=guards.find(u=>!alive(u));
      if(g)loss={day,outside:outside(g),isolated:isolated(g)};
    }
    if(sim.finished||day!==b.turn)check(b);
  }
  if(practice){
    ({winner,reason}=game.state.lastBattleReport);
    assert.equal(game.state.lastBattleReport.cityId,b.toId);
  }
  assert.ok(winner&&b.turn<=30);
  const left=side=>b.units.reduce((s,u)=>s+(u.side===side&&alive(u)?u.troops:0),0);
  return {scenario,difficulty,seed,from,to,flank,opening,firstHit,loss,win:winner==='player',
    days:b.turn,reason,player:left('player'),enemy:left('enemy'),orders:sim.actions};
}
if(!isMainThread){
  const catalog=workerData.some(t=>t.scenario==='practice')?await realCatalog():null;
  for(const task of workerData)parentPort.postMessage(run(task,catalog));
}else{
  const [out,levels='all',scenarios='even',scope='all',seed='17',workers='5']=process.argv.slice(2);
  assert.ok(out,'请指定 JSON 输出文件');
  assert.ok(['all','solo','sample','sea'].includes(scope),'未知来路范围');
  assert.ok(Number.isSafeInteger(+seed) && +seed>=0 && +seed<=0xffffffff,'战斗种子应为 32 位非负整数');
  assert.ok(Number.isSafeInteger(+workers) && +workers>0 && +workers<=16,'并发数应为 1 至 16');
  const modes=levels==='all'?difficulties.map(d=>d.id):levels.split(',');
  assert.ok(modes.every(id=>difficulties.some(d=>d.id===id)) && new Set(modes).size===modes.length,'难度未知或重复');
  const combined=[...routes,...pairs,...pairs.map(({from,to,flank})=>({from:flank,to,flank:from}))];
  const roads=scope==='sea'?combined.filter(r=>r.to==='北海'):scope==='solo'?routes:scope==='sample'?routes.filter(r=>['成都','梓潼','洛阳','北海','濮阳','襄阳','建业','寿春'].includes(r.to)):
    combined;
  const tasks=[];
  for(const scenario of scenarios.split(',')){
    assert.ok(Object.hasOwn(cases,scenario));
    for(const difficulty of modes){
      for(const road of roads)if(!road.flank||scenario!=='elite')
        tasks.push({scenario,...road,difficulty,seed:+seed});
    }
  }
  const results=[];
  const n=Math.min(+workers,tasks.length);
  await Promise.all(Array.from({length:n},(_,i)=>new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:tasks.filter((_,k)=>k%n===i)});
    w.on('message',r=>{results.push(r);if(results.length%100===0)console.log(results.length+' / '+tasks.length);});
    w.on('error',reject);
    w.on('exit',code=>code?reject(Error('worker '+code)):resolve());
  })));
  assert.equal(results.length,tasks.length);
  results.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  writeFileSync(out,JSON.stringify(results,null,2)+'\n');
  const by=r=>r.scenario+' '+r.difficulty+(r.flank?' 双':' 单');
  for(const label of new Set(results.map(by))){
    const rows=results.filter(r=>by(r)===label);
    const wins=rows.filter(r=>r.win).map(r=>r.days).sort((a,b)=>a-b);
    const middle=Math.floor(wins.length/2);
    const median=!wins.length?'—':wins.length%2?wins[middle]:(wins[middle-1]+wins[middle])/2;
    console.log(label,rows.length,'胜',wins.length,'胜局中位',median,'超时',
      rows.filter(r=>r.reason.includes('坚守')).length,'孤哨开局',rows.filter(r=>r.opening).length,
      '孤哨首败',rows.filter(r=>r.loss?.isolated&&r.loss.outside).length);
  }
}
