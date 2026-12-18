// Replay identical paired troops against the archived round 56 engine.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {routes,pairs,simulate} from './siege.mjs';
const cities=['襄阳','成都','建业'];
if(!isMainThread){
  const {simulate:prior}=await import(pathToFileURL(resolve(workerData.root,'scripts/balance/siege.mjs')));
  const run=(fn,spec)=>{
    let broken=0;
    const {win,end,jam,days}=fn(spec,(_,b)=>{broken=b.tactics?.sites[0]?.broken||0;});
    return {win,end,jam,days,broken};
  };
  parentPort.postMessage(workerData.jobs.map(spec=>({spec,before:run(prior,spec),after:run(simulate,spec)})));
}else{
  const [root='test-results/round57/v56',out='test-results/round57/sites.json.gz']=process.argv.slice(2);
  const jobs=[];
  for(const road of [...routes,...pairs].filter(r=>cities.includes(r.to))){
    for(const mode of road.flank?['attack']:['attack','defend']){
      for(const seed of [1709,51257,80651])for(const att of (road.flank?['均']:['均','弓','步','骑','水','极','玄'])){
        jobs.push({...road,mode,seed,att,level:seed===1709?4:seed===51257?12:20});
      }
    }
  }
  const rows=(await Promise.all(Array.from({length:5},(_,i)=>new Promise((ok,fail)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{root,jobs:jobs.filter((_,n)=>n%5===i)}});
    w.once('message',ok);w.once('error',fail);
  })))).flat();
  writeFileSync(out,gzipSync(JSON.stringify(rows)));
  for(const city of [...cities,'合计']){
    const r=rows.filter(x=>city==='合计'||x.spec.to===city);
    const summary=key=>{
      const v=r.map(x=>x[key]);
      return [v.filter(x=>x.win).length,v.filter(x=>x.broken).length,v.filter(x=>x.end==='时限').length,v.filter(x=>x.jam>=3).length,Math.max(...v.map(x=>x.jam))];
    };
    console.log(city,r.length,summary('before'),summary('after'));
  }
}
