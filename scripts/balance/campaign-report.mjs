// Validate complete, matched panels before publishing any numbers.
// node scripts/balance/campaign-report.mjs [results-root] [output-dir] or --check
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync,mkdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {difficulties} from '../../src/game/Difficulty.js';

const check=process.argv[2]==='--check';
const [root='test-results/round56/release',out='docs/天下难度']=check?[]:process.argv.slice(2);
const json=path=>JSON.parse(readFileSync(path,'utf8'));
const lines=file=>readFileSync(join(root,file),'utf8').trim().split(/\r?\n/).filter(s=>s.startsWith('{')).map(s=>JSON.parse(s));
const read=name=>readdirSync(join(root,name)).filter(f=>f.endsWith('.json')).sort().map(f=>json(join(root,name,f)));
const archive='第56轮长局样本.json.gz';
const historical=()=>JSON.parse(gunzipSync(readFileSync(join('docs/天下难度',archive))));
const stored=check?historical():null;
const key=r=>[r.scenario,r.seed,r.difficulty].join('-');
const years=[190,198,208,225];
const levels=difficulties.map(d=>d.id);
const samples={};
for(const [group,n] of Object.entries({base:120,long:480,final:480,flank:24,central:24,muster:24,island:40,extend:null})){
  // The pre-tuning panel is historical. Never substitute a fresh current build for it.
  const rows=samples[group]=check?stored[group]:group==='long' && !existsSync(join(root,group))
    ?historical().long:read(group);
  if(n!==null)assert.equal(rows.length,n,group);
  assert.equal(new Set(rows.map(key)).size,rows.length,group);
  for(const r of rows){
    const tag=group+'/'+key(r);
    assert.ok(levels.includes(r.difficulty) && r.year===years[r.scenario],tag);
    assert.ok(['victory','defeat','open'].includes(r.result),tag);
    assert.ok(r.months>=1 && r.months<=r.limit && (r.result!=='open' || r.months===r.limit),tag);
    const stops=[...new Set([24,120,...(r.limit===360?[180]:[]),r.months].filter(m=>m<=r.months))];
    assert.equal(r.saves,stops.length,tag);
    for(const m of stops)assert.ok(r.checkpoints[m],tag);
    assert.equal(r.battles,r.attack+r.defense+r.rival,tag);
    if(r.result==='victory')assert.equal(r.checkpoints[r.months].held,38,tag);
    if(r.firstAwakenedCast)assert.ok(r.firstAwakenedCast<=r.months && r.awakened>0,tag);
  }
}
const {base,long,final,flank,central,muster,island,extend}=samples;
const pair=(a,b,matchPlay=true)=>{
  assert.equal(a.length,b.length);
  const lookup=new Map(b.map(r=>[key(r),r]));
  for(const r of a){
    const t=lookup.get(key(r));
    assert.ok(t && r.ruler===t.ruler && r.limit===t.limit && (!matchPlay || r.play===t.play),key(r));
  }
};
const standard=final.filter(r=>r.difficulty==='standard');
const exposed=final.filter(r=>r.ruler==='公孙康' && r.play==='council');
pair(final,long);
pair(base,standard);
pair(central,muster,false);
pair(exposed,island,false);
const resumed=new Map(extend.map(r=>[key(r),r]));
assert.equal(final.filter(r=>r.result==='open').length,extend.length);
const horizon=final.map(r=>{
  if(r.result!=='open')return r;
  const t=resumed.get(key(r));
  assert.ok(t && t.ruler===r.ruler && t.play===r.play && t.limit===360 && t.months>180);
  for(const m of [24,120,180])assert.deepEqual(t.checkpoints[m],r.checkpoints[m],key(r));
  return t;
});
assert.ok(years.every(y=>[...final,...flank,...muster].some(r=>r.year===y && r.result==='victory')));
for(const s of years.keys())for(let i=0;i<30;i++){
  const group=final.filter(r=>r.scenario===s && r.seed===20261213+101*i+s);
  assert.deepEqual(group.map(r=>r.difficulty).sort(),levels.slice().sort());
  assert.equal(new Set(group.map(r=>r.ruler+'-'+r.play)).size,1);
  assert.ok(group.every(r=>r.limit===180));
}
const beforeFile=join(root,'siege-before.json');
const siegeBefore=stored?.siegeBefore??(existsSync(beforeFile)?json(beforeFile):historical().siegeBefore);
const siegeAfter=resumed.get(key(siegeBefore));
assert.equal(siegeBefore.aiIdle,80);
assert.ok(siegeAfter && siegeAfter.aiIdle<siegeBefore.aiIdle && siegeAfter.result!=='open');
for(const m of [24,120,180])assert.deepEqual(siegeBefore.checkpoints[m],siegeAfter.checkpoints[m]);
const defense=stored?.defense??lines('defense56.log').filter(r=>r.difficulty);
assert.equal(defense.length,48);
assert.equal(new Set(defense.map(key)).size,48);
assert.ok(defense.every(r=>r.months===r.restores && r.months<=24));
const browser=stored?.browser??lines('campaign56.log').filter(r=>r.months);
assert.equal(browser.length,5);
assert.equal(browser.at(-1).result,'victory');
const migration=stored?.migration??json(join(root,'migration.json'));
const routes=stored?.routes??json(join(root,'fronts.json'));
assert.equal(migration.totalImports,44);
assert.equal(routes.length,108);
assert.equal(new Set(routes.map(r=>r.from+'-'+r.to)).size,108);
assert.equal(migration.passed,true);
assert.ok(browser.every(r=>r.compared===r.attack+r.defend));
assert.ok([190,198,208,225].every(year=>levels.every(id=>[20261218,56,52053].every(seed=>
  defense.some(r=>r.scenario===year && r.difficulty===id && r.seed===seed)))));
const sum=(a,k)=>a.reduce((v,r)=>v+r[k],0);
const count=(a,fn)=>a.filter(fn).length;
const median=a=>{
  const x=a.slice().sort((a,b)=>a-b),n=x.length;
  return n?(x[Math.floor((n-1)/2)]+x[Math.floor(n/2)])/2:null;
};
function stats(a){
  const wins=a.filter(r=>r.result==='victory');
  const lost=a.filter(r=>r.lossMonths);
  const s={n:a.length,win:wins.length,loss:count(a,r=>r.result==='defeat'),open:count(a,r=>r.result==='open'),
    medianMonths:median(a.map(r=>r.months)),medianWin:median(wins.map(r=>r.months)),
    win24:count(wins,r=>r.months<=24),early12:count(a,r=>r.result==='defeat'&&r.months<=12),
    early24:count(a,r=>r.result==='defeat'&&r.months<=24),maxIdle:Math.max(...a.map(r=>r.aiIdle)),
    idle24:count(a,r=>r.aiIdle>=24),noFight:count(a,r=>r.battles===0 && r.result==='open'),
    lostGround:lost.length,regained:count(lost,r=>r.regained>0),recoveredWins:count(wins,r=>r.regained>0),
    reached20:count(a,r=>r.first20),cast:count(a,r=>r.awakened),win20:count(wins,r=>r.first20),
    winCast:count(wins,r=>r.awakened),beforeWin:count(wins,r=>r.firstAwakenedCast<r.months)};
  for(const k of ['months','battles','attack','defense','rival','allied','famine','cityMonths','saves','scouts',
    'supply','marches','recurring','truces','accepted','lateCities','delegated','water','mystic','awakened'])
    if(a.every(r=>Number.isInteger(r[k])))s[k]=sum(a,k);
  for(const k of ['firstRecruit','firstItem','first12','first20','firstAwakenedCast']){
    const hits=a.map(r=>r[k]).filter(Boolean);
    s[k]={n:hits.length,median:median(hits)};
  }
  const limit=Math.max(...a.map(r=>r.limit));
  for(const m of limit===360?[24,120,180,360]:[24,120,limit]){
    const obs=a.filter(r=>r.months>m || r.months===m && r.result==='open').map(r=>r.checkpoints[m]);
    const ended=a.filter(r=>r.months<=m && r.result!=='open');
    s[m]={active:obs.length,won:count(ended,r=>r.result==='victory'),lost:count(ended,r=>r.result==='defeat')};
    for(const k of ['held','staff','food','largest','factions','recruited','finds','max'])
      s[m][k]=median(obs.map(r=>r[k]));
    s[m].big= count(obs,r=>r.largest>=20);
  }
  return s;
}
const by=(a,k)=>Object.fromEntries([...new Set(a.map(r=>r[k]))].sort().map(v=>[v,stats(a.filter(r=>r[k]===v))]));
const summaries=Object.fromEntries(Object.entries(samples).map(([k,a])=>[k,stats(a)]));
const summary={...summaries,siege:[siegeBefore,siegeAfter].map(({year,ruler,difficulty,seed,aiIdle,months,result})=>
  ({year,ruler,difficulty,seed,aiIdle,months,result})),horizon:stats(horizon),extendedYears:by(horizon,'year'),
  extendedLevels:by(horizon,'difficulty'),exposed:stats(exposed),difficulty:by(final,'difficulty'),years:by(final,'year'),play:by(final,'play'),
  lords:Object.fromEntries(years.map(y=>[y,by(final.filter(r=>r.year===y),'ruler')])),
  matrix:Object.fromEntries(years.map(y=>[y,by(final.filter(r=>r.year===y),'difficulty')])),
  defense:Object.fromEntries(['months','restores','expeditions','warnings','truce','alliance','campaign','battles','alliedBattles']
    .map(k=>[k,sum(defense,k)])),
  routes:{n:routes.length,attackWins:sum(routes,'win'),actions:sum(routes,'orders')},
  browser:browser.map(({scenario,seed,ruler,months,result,cities,compared,actions})=>({scenario,seed,ruler,months,result,cities,compared,actions})),
  migration:{imports:migration.imports,actions:migration.checkedActions,battles:migration.battles}};
const rows=['# 第 56 轮 · 四剧本长局分表','',
  '每格 30 局。三列节点依次记录累计统一、累计败亡、仍在进行。提前结局的样本只计结局，不把最后月的资源填到后续月份。','',
  '| 剧本 | 难度 | 第 24 月 | 第 120 月 | 第 180 月 | 首年败亡 | 20 级 / 使用觉醒 | AI 出征 / 100 月 |',
  '| --- | --- | --- | --- | --- | ---: | --- | ---: |'];
const date=s=>[s.won,s.lost,s.active].join(' / ');
const row=list=>rows.push('| '+list.join(' | ')+' |');
for(const y of years)for(const d of difficulties){
  const s=summary.matrix[y][d.id];
  row([y,d.name,...[24,120,180].map(m=>date(s[m])),s.early12,s.reached20+' / '+s.cast,(100*s.marches/s.months).toFixed(1)]);
}
rows.push('','## 续跑到第 360 月','','沿用同一批开局。只重放第 180 月尚未结局的样本，核对前三个节点后继续。每组分母仍是 120。','',
  '| 分组 | 第 180 月统一 / 败亡 / 未完 | 第 360 月统一 / 败亡 / 未完 |',
  '| --- | --- | --- |');
for(const y of years)row([y,date(summary.years[y][180]),date(summary.extendedYears[y][360])]);
for(const d of difficulties)row([d.name,date(summary.difficulty[d.id][180]),date(summary.extendedLevels[d.id][360])]);
row(['合计',date(summary.final[180]),date(summary.horizon[360])]);
rows.push('','## 君主分布','','同一君主在每个难度下分别采用 5 组主动扩张和 5 组审慎出征。下表合并四档。','',
  '| 剧本 | 君主 | 首年败亡 | 两年内败亡 | 统一 / 败亡 / 未完 | 失地后回升 / 曾失地 |',
  '| --- | --- | ---: | ---: | --- | --- |');
for(const y of years)for(const [r,s] of Object.entries(summary.lords[y]))
  row([y,r,s.early12,s.early24,date(s[180]),s.regained+' / '+s.lostGround]);
rows.push('','## 未结局样本的中位数','','兵粮、城池和人事取该月月末。最大势力按全图城数计算，可能是玩家。','',
  '| 剧本 | 月份 | 在局 | 我方城 | 在任将 | 余粮 | 累计访贤 / 寻宝 | 最高级 | 势力数 | 最大势力城数 |',
  '| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |');
for(const y of years)for(const m of [24,120,180]){
  const s=summary.years[y][m];
  row([y,m,s.active,s.held,s.staff,s.food,s.recruited+' / '+s.finds,s.max,s.factions,s.largest]);
}
const tables=rows.join('\n')+'\n';
const numbers=join(out,'第56轮统计.json'),report=join(out,'长局分表.md');
if(check){
  assert.deepEqual(json(numbers),summary);
  assert.equal(readFileSync(report,'utf8'),tables);
}else{
  mkdirSync(out,{recursive:true});
  writeFileSync(join(out,archive),gzipSync(JSON.stringify({...samples,siegeBefore,defense,migration,routes,browser}),{level:9}));
  writeFileSync(numbers,JSON.stringify(summary,null,2)+'\n');
  writeFileSync(report,tables);
}
console.log('主样本',summary.final.n,'续跑',extend.length,'第 360 月统一 / 败亡 / 未完',date(summary.horizon[360]));
