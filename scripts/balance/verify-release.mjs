// Offline structural and arithmetic checks for the archived release evidence.
// The browser and simulation commands in the reports produce the observations.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

function read(name) {
  const raw=readFileSync(new URL('../../docs/'+name,import.meta.url));
  return JSON.parse(name.endsWith('.gz')?gunzipSync(raw):raw);
}
const sample=name=>read(name+'.json.gz');
const keys=(rows,fields)=>rows.map(r=>JSON.stringify(fields.map(k=>r[k]))).sort();
const sum=(rows,fn)=>rows.reduce((n,r)=>n+Number(fn(r)),0);
const old=sample('天下难度/第56轮长局样本').final;
const main=sample('发布验收/原四剧本回归');
const special=sample('发布验收/整备调兵专项');
const mix=sample('新剧本/第59轮长局样本');
const guandu=sample('新剧本/官渡默认规则对照');
const volumes=sample('新剧本/五卷通关推演');
const replay=sample('发布验收/九剧本包内通关');
const identity=['scenario','seed','difficulty','play','ruler','limit','rules'];
assert.deepEqual(keys(main,identity),keys(old,identity),'原四剧本样本变化');
const counts=(rows,fields)=>fields.map(f=>sum(rows,r=>r[f]));
const outcome=rows=>['victory','defeat','open'].map(k=>sum(rows,r=>r.result===k));
for(const [rows,n,results] of [
  [main,480,[41,321,118]], [special,48,[7,32,9]],
  [mix,80,[2,34,44]], [guandu,192,[0,109,83]], [volumes,60,[18,31,11]]
]){
  assert.equal(rows.length,n);
  assert.equal(new Set(keys(rows,identity)).size,n);
  assert.deepEqual(outcome(rows),results);
  for(const row of rows){
    assert.ok(row.months>0&&row.months<=row.limit);
    const checkpoint=row.checkpoints[row.months];
    assert.ok(checkpoint&&row.saves===Object.keys(row.checkpoints).length);
    if(row.result==='open')assert.equal(row.months,row.limit);
    if(row.result==='victory')assert.equal(checkpoint.held,38);
    if(row.result==='defeat')assert.equal(checkpoint.held,0);
  }
}
const strategies=['advance','council'].map(mode=>guandu.filter(r=>r.play===mode));
const pairKey=identity.filter(k=>k!=='play');
assert.deepEqual(keys(strategies[0],pairKey),keys(strategies[1],pairKey));
assert.deepEqual(strategies.map(r=>outcome(r)[1]),[87,22]);
assert.ok(guandu.every(x=>x.scenario===6&&!x.rules));
const rows=[...main,...special,...mix,...guandu,...volumes];
const totals=counts(rows,['months','battles','saves']);
assert.deepEqual(totals,[77854,61603,1757]);
assert.deepEqual(replay.map(r=>r.scenario),[0,1,2,3,4,5,6,7,8]);
for(const r of replay){
  assert.equal(r.result,'victory');
  assert.deepEqual(r,rows.find(o=>keys([o],identity)[0]===keys([r],identity)[0]));
}
console.log('长局分组',rows.length,'月份、战斗、存读',totals,'包内重放',replay.length);
const {before,after}=sample('战场战术/全图攻守对照');
const fixtures=['i','from','flank','to','mode','group','att','def','seed','level','n','at','dt'];
assert.deepEqual(keys(before,fixtures),keys(after,fixtures));
assert.equal(new Set(before.map(r=>r.i)).size,7162);
assert.equal(new Set(keys(after,['from','flank','to'])).size,233);
assert.equal(new Set(after.map(r=>r.to)).size,38);
const balance=list=>[list.length,sum(list,r=>r.win),sum(list,r=>r.end==='时限'),sum(list,r=>r.jam>=3)];
assert.deepEqual(balance(before),[7162,3647,366,12]);
assert.deepEqual(balance(after),[7162,3615,373,9]);
assert.ok(after.every((r,i)=>r.i===i&&before[i].i===i&&(r.jam<3||before[i].jam>=3)));
const sites=sample('战场战术/三城对照');
assert.deepEqual(balance(sites.map(r=>r.before)),[669,253,45,1]);
assert.deepEqual(balance(sites.map(r=>r.after)),[669,258,41,0]);
assert.equal(sites.filter(r=>r.after.broken).length,520);
const migration=read('战场战术/旧档迁移.json');
assert.ok(migration.passed&&migration.totalImports===44);
console.log('全图攻守、三城设施、旧档',after.length,sites.length,migration.totalImports);
