// Rebuild the round 55 index and machine-readable QA report from actual test runs.
// Run from repository root. The commands and input files are listed in docs/武将流派/README.md.
import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {realCatalog} from './real-catalog.mjs';
import {officers} from '../src/game/OfficerDefinitions.js';
import {officerTraits,roleOf,traitsFor,liveTraitText} from '../src/game/OfficerTraits.js';
import {preferredStudy} from '../src/game/OfficerPaths.js';
import {disciplines,grades} from '../src/game/Cultivation.js';
import {artId,arts,awakenings} from '../src/game/BattleArts.js';

const input=process.argv[2]||'test-results/round55',dir=process.argv[3]||'docs/武将流派';
const read=name=>readFileSync(join(input,name),'utf8');
const json=name=>JSON.parse(read(name+'.json'));
const data=name=>read(name+'.log').split('\n').filter(s=>s.startsWith('{"scenario"')).map(s=>JSON.parse(s));
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
const total=(rows,keys)=>Object.fromEntries(keys.map(k=>[k,sum(rows,k)]));
const db=await realCatalog();
const signature=g=>artId({name:g.name,leadership:officers[g.name][1]});
const exclusive=g=>!['breakingRanks','fieldAid'].includes(signature(g));
const appearances=new Map();
const scenarios=db.scenarios.map(s=>{
  const opening=s.cities.flatMap(c=>c.generals);
  const entire=opening.concat(s.arrivals.map(a=>a.general));
  for(const {name} of entire)appearances.set(name,[...appearances.get(name)||[],s.year]);
  const roster=opening.filter(exclusive);
  return {year:s.year,active:roster.filter(g=>g.status==='active').length,opening:roster.length,withArrivals:entire.filter(exclusive).length};
});
const cast=Object.keys(officers).map(name=>({name}));
const unique=cast.filter(exclusive);
assert.equal(appearances.size,339);
assert.equal(unique.length,64);
assert.equal(new Set(unique.map(signature)).size,64);
const index=['# 武将名录与流派速查','',
  '从武将姓名查特性、兵种搭配方向和战法。表中修行建议按无装备、无进阶计算。换装与转兵后，请以游戏内的推荐为准。年份含在野和后续登场。','',
  '[专属战法](#专属战法) · [特性效果](#特性效果) · [全部武将](#全部武将) · [验收报告](README.md)','',
  '## 专属战法','','12 级习得，20 级觉醒。战法使用 100 战意，实际射程、落点和可选目标以施放预览为准。','',
  '| 武将 | 战法 | 主要效果 | 觉醒 | 新增轮次 |','|---|---|---|---|---|'];
for(const g of unique){
  const id=signature(g),a=arts[id],w=awakenings[id];
  assert.ok(a.description && w?.description);
  index.push('| '+[g.name,a.name,a.description,w.name+' · '+w.description,a.hero?'第 55 轮':'此前已收录'].join(' | ')+' |');
}
index.push('','## 特性效果','','| 特性 | 定位 | 初始 | 18 级精通 | 人数 |','|---|---|---|---|---:|');
for(const t of officerTraits){
  const uses=cast.filter(g=>traitsFor(g).includes(t)).length;
  index.push('| '+[t.name,t.role,t.text,liveTraitText(t,{level:18}),uses].join(' | ')+' |');
}
index.push('','## 全部武将','','| 武将 | 品级 | 定位 | 特性 | 建议修行 | 战法 | 剧本年份 |','|---|---|---|---|---|---|---|');
for(const g of cast){
  assert.ok(traitsFor(g).length && appearances.has(g.name));
  const row=[g.name,grades[officers[g.name][0]],roleOf(g),traitsFor(g).map(t=>t.name).join('、'),
    disciplines[preferredStudy(g)][0],arts[signature(g)].name,appearances.get(g.name).join('、')];
  index.push('| '+row.join(' | ')+' |');
}
const full=read('full.log');
const metric=k=>Number(full.match(new RegExp('ℹ '+k+' (\\d+)'))?.[1]);
const tests=Object.fromEntries(['tests','pass','fail','cancelled','skipped','todo'].map(k=>[k,metric(k)]));
assert.ok(tests.tests>0 && tests.tests===tests.pass && !tests.fail);
const record=prefix=>JSON.parse(full.split('\n').find(line=>line.startsWith(prefix)).slice(prefix.length));
const pairs=record('装备配对核对 '),wishes=record('目标配装核对 ');
assert.equal(pairs.checked,4680);
const defensive=data('defNow'),campaign=data('campNow'),replay=campaign.pop();
assert.equal(defensive.length,24);
assert.equal(new Set(defensive.map(r=>[r.seed,r.scenario].join('-'))).size,24);
assert.ok(defensive.every(r=>r.months===r.restores));
assert.equal(campaign.length,4);
assert.ok(campaign.every((r,i)=>r.scenario===i && r.compared===r.attack+r.defend));
assert.equal(replay.result,'victory');
for(const key of ['seed','months','actions','result','cities','compared'])assert.equal(replay[key],campaign[2][key]);
assert.match(read('campNow.log'),/保存纪事、重启回看通过/);
const migration=json('migration'),trace=json('trace'),fronts=json('fronts');
assert.ok(migration.passed && migration.totalImports===44);
assert.equal(new Set(fronts.map(r=>r.from+'-'+r.to)).size,108);
const raw=readFileSync(join(input,'exercise.gz'));
const cases=JSON.parse(gunzipSync(raw));
assert.equal(cases.length,6048);
const paired=Array.from(new Set(cases.map(r=>r.group)),group=>{
  const rows=cases.filter(r=>r.group===group);
  const wins=k=>rows.filter(r=>!!r[k]===group.endsWith('攻')).length;
  assert.equal(new Set(rows.map(r=>r.from+'-'+r.to)).size,108);
  return {group,samples:rows.length,oldWins:wins('was'),wins:wins('win'),outerJams:rows.filter(r=>r.jam>=3).length};
});
assert.equal(trace.changes.length,cases.filter(r=>r.group==='7级玄攻' && !!r.was!==!!r.win).length);
assert.ok(trace.changes.every(r=>cases[r.index].group==='7级玄攻' && !!cases[r.index].win===r.nowWon));
const touch=read('touch.log').trim().split('\n');
const screens=touch.filter(s=>s.includes('两槽试装')).map(s=>s.split(' 将略')[0].replaceAll(' ',''));
const combat=touch.filter(s=>s.includes('触屏预览')).map(s=>s.split(' ')[0]);
assert.equal(screens.length,7);
assert.equal(combat.length,3);
assert.ok(touch.some(s=>s.includes('339 人')));
const web=read('web.log');
assert.match(web,/132 个采样帧绘制通过/);
const artCasts=web.split('\n').filter(s=>s.includes('实战施放和重载通过'));
assert.equal(artCasts.length,6);
const signed=read('signed.log');
for(const v of [2,3])assert.match(signed,new RegExp('using v'+v+' scheme .*: true'));
assert.match(signed,/第 54、55 轮签名相同/);
const apk={sha256:signed.match(/^([a-f0-9]{64})\s+dist\/sanguo-2-paths\.apk/m)?.[1],
  matchedFiles:Number(signed.match(/已逐字节核对 (\d+)/)?.[1]),
  offlineAssets:Number(read('offline.log').match(/已读取 (\d+) 项资源/)?.[1]),androidDeviceTested:false};
assert.ok(apk.sha256 && apk.matchedFiles && apk.offlineAssets);
const coverage={officers:cast.length,traits:officerTraits.length,assignments:cast.flatMap(traitsFor).length,
  exclusive:unique.length,added:unique.filter(g=>arts[signature(g)].hero).length,scenarios};
const report={round:55,previousCommit:'93cef80',coverage,tests,pairs,wishes,paired,trace,
  practice:{attackerWins:sum(fronts,'win'),games:fronts.length,orders:sum(fronts,'orders'),fronts},
  campaign:{totals:total(campaign,['months','compared','attack','defend','actions','saves']),games:campaign,replay},
  defensive:{totals:total(defensive,['months','restores','envoys','accepted','campaign','gifts','expeditions','battles','rivalBattles','alliedBattles']),games:defensive},
  migration,browser:{screens,combat,artCasts},apk};
mkdirSync(dir,{recursive:true});
writeFileSync(join(dir,'第55轮验证数据.json'),JSON.stringify(report,null,2)+'\n');
writeFileSync(join(dir,'武将名录.md'),index.join('\n')+'\n');
copyFileSync(join(input,'exercise.gz'),join(dir,'第55轮配兵对照.json.gz'));
console.log({tests,coverage,paired,campaign:report.campaign.totals,defensive:report.defensive.totals,apk});
