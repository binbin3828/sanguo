// node scripts/balance/run.mjs output.json [quick|control|full|verify|levels|blind] [workers]
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {writeFileSync} from 'node:fs';
import {availableParallelism} from 'node:os';
import {routes,pairs,rosters,simulate} from './siege.mjs';

if(!isMainThread){
  parentPort.on('message',job=>parentPort.postMessage(job.map(simulateOne)));
}else{
  const [out,profile='full',count]=process.argv.slice(2);
  if(!out||!['quick','control','full','verify','levels','blind'].includes(profile))throw Error('请提供结果 JSON 文件名和 quick、control、full、verify、levels 或 blind');
  const jobs=[], seeds=profile==='blind'?[101701,110319,120311,130201]:profile==='verify'?[51257,51971,53683,55991]:[1709,3989,6011,8231];
  function add(group,seed,att='均',def='均',at=1000,dt=1000,n=6,level=4){
    for(const route of routes)for(const mode of ['attack','defend'])
      jobs.push({...route,group,mode,att,def,at,dt,n,seed,level,...(group==='单将'?{ability:90}:{})});
  }
  if(profile==='levels'){
    for(const seed of [51257,51971]){
      for(const level of [1,7,12])add('等级',seed,'均','均',1000,1000,6,level);
      add('等级',seed,'玄','均',1000,1000,6,7);
      add('等级',seed,'均','玄',1000,1000,6,7);
    }
    for(const seed of [80651,81233]){
      add('单将',seed,'均','均',1000,1000,6,7);
      for(const key of ['单水','单极','单玄']){
        add('单将',seed,key,'均',1000,1000,6,7);
        add('单将',seed,'均',key,1000,1000,6,7);
      }
    }
  }else for(const seed of seeds.slice(0,profile==='quick'?1:4))add('同阵',seed);
  if(profile==='full'||profile==='verify'){
    for(const seed of seeds.slice(0,2)){
      for(const key of Object.keys(rosters).slice(1)){
        add('攻配',seed,key);
        add('守配',seed,'均',key);
      }
      add('增兵',seed,'均','均',1200);
      add('满编',seed,'均','均',1000,1000,10);
      for(const {from,to,flank} of pairs)jobs.push({to,...(profile==='verify'?{from:flank,flank:from}:{from,flank}),group:'合围',mode:'attack',att:'均',def:'均',at:1000,dt:1000,n:8,seed});
    }
  }
  jobs.forEach((job,i)=>{job.i=i;});
  const all=[],start=Date.now();
  let cursor=0,finished=0;
  if(count && (!Number.isInteger(+count)||+count<1))throw Error('并行数应为正整数');
  const size=Number(count)||Math.min(7,Math.max(1,availableParallelism()-2));
  console.log(profile,jobs.length,'场',size,'workers');
  for(let i=0;i<Math.min(size,jobs.length);i++){
    const worker=new Worker(new URL(import.meta.url));
    function dispatch(){
      if(cursor>=jobs.length){worker.terminate();return;}
      const part=jobs.slice(cursor,cursor+3);
      cursor+=part.length;worker.postMessage(part);
    }
    worker.on('message',part=>{
      all.push(...part);finished+=part.length;
      if(finished%216===0||finished===jobs.length){
        console.log(finished,Math.round((Date.now()-start)/1000)+'s',part.at(-1).group);
        writeFileSync(out,JSON.stringify(all.sort((a,b)=>a.i-b.i)));
      }
      dispatch();
    });
    dispatch();
  }
}
function simulateOne(job){return simulate(job);}
