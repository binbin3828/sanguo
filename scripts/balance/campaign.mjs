// Fixed seeds and public player decisions. Every battle uses the live order queue.
import assert from 'node:assert/strict';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {mkdirSync,writeFileSync,readFileSync,existsSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {play} from './campaign-player.mjs';
import {expandedCatalog} from '../../src/game/ScenarioExpansion.js';
import {realCatalog} from '../real-catalog.mjs';

const rulers=[['曹操','刘备','董卓'],['曹操','张绣','袁绍'],['曹操','公孙康','孙权'],['曹丕','公孙康','刘禅']];
const levels=['novice','standard','veteran','expert'];
if(!isMainThread){
  const data=await realCatalog();
  parentPort.on('message',job=>{
    try{parentPort.postMessage(play(data,job,assert));}
    catch(e){throw Error(JSON.stringify(job)+' '+e.stack);}
  });
}else{
  const [dir,group='all',num='30',threads='6',months='180',variant='paired',prior]=process.argv.slice(2);
  assert.ok(['paired','concentrate','central','muster','shelter','expansion','guandu','endings'].includes(variant));
  const flanks=[['董卓','刘焉','孙坚'],['袁绍','孙策','刘璋'],['曹操','孙权','刘璋'],['曹丕','孙权','刘禅']];
  const modes=group==='all'?levels:group.split(',');
  assert.ok(dir && modes.every(id=>levels.includes(id)) && new Set(modes).size===modes.length);
  assert.ok([num,threads,months].every(s=>Number.isSafeInteger(+s) && +s>0) && +threads<=10);
  mkdirSync(dir,{recursive:true});
  const jobs=[];
  if(variant==='guandu'){
    // Same seeds on both sides, with identical default rules. Rotate only
    // the public player policy, and keep single-city and lifespan off.
    for(let i=0;i<+num;i++)for(const ruler of ['曹操','袁绍','刘备'])
      for(const play of ['advance','council'])for(const difficulty of modes)
        jobs.push({scenario:6,ruler,seed:600006+101*i,play,difficulty,limit:+months});
  }else if(variant==='expansion'||variant==='endings'){
    const original=await realCatalog();
    for(let i=0;i<+num;i++)for(let scenario=4;scenario<=8;scenario++){
      const seed=590000+101*i+scenario;
      const chapter=expandedCatalog(original,seed).scenarios[scenario];
      if(variant==='endings'){
        // Default chapter rules. Vary public opening policy and commander,
        // then replay a completed campaign from each volume in the APK.
        const choices=[[],[],[],[],chapter.rulers,['张角','何进','刘备','董卓'],['曹操','袁绍'],['刘备','曹操'],['曹叡','刘禅','孙权']];
        const ruler=choices[scenario][i%choices[scenario].length];
        const play=['muster','concentrate','advance'][i%3];
        for(const difficulty of modes)jobs.push({scenario,ruler,seed,play,difficulty,limit:+months});
        continue;
      }
      const featured=[[],[],[],[],chapter.rulers,['张角','皇甫嵩','刘备'],['曹操','袁绍','刘备'],['刘备','曹操','孙权'],['刘禅','曹叡','孙权']][scenario];
      const ruler=featured[i%featured.length];
      const rules=i%4===1?{shuffleItems:true,shufflePeople:true,single:true,casualty:'fierce'}:
        {lifetime:scenario!==4&&i%4===2};
      for(const difficulty of modes)jobs.push({scenario,ruler,seed,play:i%2?'council':'advance',difficulty,limit:+months,rules});
    }
  }else for(let i=0;i<+num;i++)for(let scenario=0;scenario<4;scenario++)for(const difficulty of modes){
    if(['central','muster'].includes(variant) && scenario!==1)continue;
    if(variant==='shelter' && (scenario<2 || i%6!==1))continue;
    const seed=20261213+101*i+scenario;
    const lineup=['paired','shelter'].includes(variant)?rulers:flanks;
    const ruler=['central','muster'].includes(variant)?'曹操':lineup[scenario][i%3];
    const play=variant==='paired'?(i%2?'council':'advance'):variant==='central'?'concentrate':variant;
    jobs.push({scenario,ruler,seed,play,difficulty,limit:+months});
  }
  const path=j=>join(dir,[j.scenario,j.seed,j.difficulty,...(variant==='guandu'?[j.ruler,j.play]:[])].join('-')+'.json');
  if(prior) {
    assert.ok(variant==='paired' && +months>240);
    for(let i=jobs.length-1;i>=0;i--){
      const job=jobs[i];
      const row=JSON.parse(readFileSync(pathForPrior(job),'utf8'));
      assert.ok(row.limit===180 && row.ruler===job.ruler && row.play===job.play);
      if(row.result!=='open')jobs.splice(i,1);
    }
  }
  function pathForPrior(j){return join(prior,[j.scenario,j.seed,j.difficulty].join('-')+'.json');}
  const pending=jobs.filter(j=>{
    if(!existsSync(path(j)))return true;
    const row=JSON.parse(readFileSync(path(j),'utf8'));
    assert.ok(Object.keys(j).every(k=>JSON.stringify(j[k])===JSON.stringify(row[k])) && row.checkpoints[row.months],path(j));
    return false;
  });
  const start=Date.now();
  let cursor=0,done=jobs.length-pending.length;
  console.log('jobs',jobs.length,'remaining',pending.length);
  for(let i=0;i<Math.min(Number(threads),pending.length);i++){
    const worker=new Worker(new URL(import.meta.url));
    const next=()=>cursor<pending.length?worker.postMessage(pending[cursor++]):worker.terminate();
    worker.on('message',row=>{
      const name=path(row);
      if(prior){
        const first=JSON.parse(readFileSync(pathForPrior(row),'utf8'));
        for(const m of [24,120,180])assert.deepEqual(row.checkpoints[m],first.checkpoints[m],name);
      }
      writeFileSync(name+'.tmp',JSON.stringify(row)+'\n');
      renameSync(name+'.tmp',name);
      if(++done%12===0 || done===jobs.length)console.log(done,jobs.length,Math.round((Date.now()-start)/1000)+'s');
      next();
    });
    next();
  }
}
