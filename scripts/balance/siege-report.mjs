// Recheck the archived comparisons offline. Only --archive writes a file.
import assert from 'node:assert/strict';
import { readdirSync,readFileSync,writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync,gzipSync } from 'node:zlib';
import { routes,pairs } from './siege.mjs';
import { difficulties } from '../../src/game/Difficulty.js';

const file=new URL('../../docs/战场平衡/守城AI样本.json.gz',import.meta.url);
const [mode,oldFile,mainFile,drillFile,blindFile,oldDir,newDir]=process.argv.slice(2);
assert.ok([undefined,'--check','--archive'].includes(mode));
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const campaigns=dir=>readdirSync(dir).filter(f=>f.endsWith('.json')).sort().map(f=>read(join(dir,f)));
const archive=mode==='--archive'?{
  before:read(oldFile),main:read(mainFile),practice:read(drillFile),blind:read(blindFile),
  former:campaigns(oldDir),current:campaigns(newDir)
}:JSON.parse(gunzipSync(readFileSync(file)));
const {before,main,practice,blind,former,current}=archive;
const ordered=[...routes,...pairs,...pairs.map(({from,to,flank})=>({from:flank,to,flank:from}))];
const names=difficulties.map(d=>d.id);
const set=['even','advantage','weak','defense','elite','lone'];
const key=({from,to,flank})=>[from,to,flank].join('/');
const median=values=>{
  const a=[...values].sort((a,b)=>a-b),n=a.length;
  return n?(a[Math.floor(n/2)]+a[Math.floor((n-1)/2)])/2:null;
};
const isolated=r=>r.loss?.isolated && r.loss.outside;
const summary=rows=>({
  count:rows.length,wins:rows.filter(r=>r.win).length,
  days:median(rows.filter(r=>r.win).map(r=>r.days)),
  timeout:rows.filter(r=>r.reason.includes('坚守')).length,
  posts:rows.filter(r=>r.opening).length,fallen:rows.filter(isolated).length
});
function verify(label,rows,levels,scenarios,seed){
  let expected=0;
  for(const id of levels)for(const scenario of scenarios){
    const group=rows.filter(r=>r.scenario===scenario && r.difficulty===id);
    const list=scenario==='elite'||label==='blind'||label==='before'&&scenario==='defense'?routes:ordered;
    assert.deepEqual(group.map(key).sort(),list.map(key).sort(),[label,id,scenario].join('/'));
    expected+=list.length;
    for(const r of group){
      assert.equal(r.seed,seed);
      assert.ok(r.days>=1 && r.days<=30 && r.orders>0 && typeof r.win==='boolean');
      assert.ok(r.firstHit>=0 && r.firstHit<=r.days && r.player>=0 && r.enemy>=0);
    }
  }
  assert.equal(rows.length,expected);
  console.log(label,expected,'battles');
}
verify('before',before,['standard'],set,17);
verify('main',main,names,set,17);
verify('practice',practice,names,['practice'],1709);
verify('blind',blind,names,['even','advantage','elite'],89471);
assert.equal(new Set(ordered.map(r=>r.to)).size,38);
assert.equal(ordered.length,358);
const get=(rows,scenario,joint)=>summary(rows.filter(r=>r.scenario===scenario&&!!r.flank===joint&&r.difficulty==='standard'));
for(const joint of [false,true]){
  const original=get(before,'even',joint),final=get(main,'even',joint);
  const oldWins=get(before,'advantage',joint),wins=get(main,'advantage',joint);
  console.log(joint?'合围':'单路',original,'→',final,'优势胜局中位',oldWins.days,'→',wins.days);
  assert.ok(final.fallen*2<=original.fallen && final.timeout<=final.count*.08);
  assert.ok(wins.wins && wins.days<=oldWins.days+1);
}
const id=r=>[r.scenario,r.ruler,r.play,r.seed,r.difficulty,r.limit].join('/');
assert.equal(former.length,96);
assert.equal(new Set(former.map(id)).size,96);
assert.deepEqual(former.map(id).sort(),current.map(id).sort());
for(const table of [former,current]){
  for(const r of table){
    assert.ok(r.months>0 && r.months<=r.limit && r.checkpoints[r.months]);
    if(r.result==='victory')assert.equal(r.checkpoints[r.months].held,38);
    if(r.result==='open')assert.equal(r.months,r.limit);
  }
  console.log('长局',table.length,'统一/败北/未决',...['victory','defeat','open'].map(status=>table.filter(r=>r.result===status).length));
}
if(mode==='--archive')writeFileSync(file,gzipSync(JSON.stringify(archive),{level:9}));
