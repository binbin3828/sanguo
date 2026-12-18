// Replay the same paired rosters, seeds and roads recorded in round 52.
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {simulate} from './siege.mjs';
import assert from 'node:assert/strict';
if(!isMainThread){
  parentPort.on('message',part=>parentPort.postMessage(part.map(({spec,...meta})=>{
    const {win,days,jam,end}=simulate(spec);
    return {...meta,win,days,jam,end};
  })));
}else{
  const [out,sample='all',threads='5']=process.argv.slice(2);
  if(!out||!['all','sample'].includes(sample)||!(+threads>=1 && +threads<=12))throw Error('请提供结果文件、all 或 sample、并行数');
  const raw=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/战场平衡/第52轮样本.json.gz',import.meta.url))));
  const jobs=[];
  for(const bucket of ['full','verify','levels'])for(const row of raw[bucket]){
    const {group,from,to,att,def,mode,seed,level,ability,win}=row;
    if(!['攻配','守配','等级','单将'].includes(group) || !['水','玄','单水','单玄'].some(key=>key===att || key===def))continue;
    if(sample==='sample' && (bucket==='verify'||![1709,51257,80651].includes(seed)||row.i%6>=2))continue;
    const spec={group,from,to,att,def,mode,seed,level,ability,at:1000,dt:1000,n:6};
    jobs.push({spec,index:jobs.length,group:level+'级'+(att==='均'?def+'守':att+'攻'),from,to,seed,mode,was:win});
  }
  if(sample==='all')assert.equal(jobs.length,6048);
  const rows=[],started=Date.now();
  let next=0;
  for(let i=0;i<Number(threads);i++){
    const worker=new Worker(new URL(import.meta.url));
    function dispatch(){
      if(next>=jobs.length){worker.terminate();return;}
      worker.postMessage(jobs.slice(next,next+6));next+=6;
    }
    worker.on('message',part=>{
      rows.push(...part);
      if(rows.length%432===0||rows.length===jobs.length)console.log(rows.length,jobs.length,Math.round((Date.now()-started)/1000)+'s');
      if(rows.length===jobs.length){
        rows.sort((a,b)=>a.index-b.index);
        writeFileSync(out,gzipSync(JSON.stringify(rows)));
        for(const key of new Set(rows.map(r=>r.group))){
          const sub=rows.filter(r=>r.group===key);
          const pct=k=>(100*sub.filter(r=>key.endsWith('攻')?r[k]:!r[k]).length/sub.length).toFixed(1);
          console.log(key,sub.length,pct('was'),pct('win'),'拥堵',sub.filter(r=>r.jam>=3).length);
        }
      }
      dispatch();
    });
    dispatch();
  }
}
