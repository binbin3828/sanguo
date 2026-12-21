// Recheck the fixed cohort with the game under the current working directory.
// Run from f5fa381 with "before" for the eight-round baseline. Add --all
// for all 81 starts. --heroes selects the cohort before the levy and reserve
// changes, --eight the one before the hero rebalance, --six the older nine
// starts (before: 1ece467).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const args=process.argv.slice(2);
const phase=args.find(s=>!s.startsWith('--'))||'after';
assert.ok(['before','after'].includes(phase));
const read=name=>JSON.parse(gunzipSync(readFileSync(new URL('../docs/发布验收/'+name+'.json.gz',import.meta.url))));
const legacy=args.includes('--six');
const current=phase==='after'&&!legacy&&!args.includes('--eight');
const saved=current?read(args.includes('--heroes')?'彩蛋武将固定样本':'征兵与分配固定样本'):
  read(legacy?'六轮打磨固定样本':'八轮打磨固定样本')[phase];
const original=read('九剧本包内通关');
const {play}=await import(pathToFileURL(resolve('scripts/balance/campaign-player.mjs')));
const {realCatalog}=await import(pathToFileURL(resolve('scripts/real-catalog.mjs')));
const {expandedCatalog}=await import(pathToFileURL(resolve('src/game/ScenarioExpansion.js')));
const data=await realCatalog();
assert.equal(original.length,9);
assert.equal(saved.length,legacy?9:81);
for(let i=0;i<(args.includes('--all')?saved.length:original.length);i++){
  const {scenario,ruler,seed:baseSeed,play:strategy,limit,difficulty}=original[i%9];
  assert.equal(scenario,i%9);
  let seed=baseSeed+101*Math.floor(i/9);
  // The fifth chapter rolls its faction list. Stay with the same ruler
  // and use the next legal seed, independent of the outcome of any battle.
  if(scenario===4){
    const eligible=seed=>expandedCatalog(data,seed).scenarios[scenario].rulers.includes(ruler);
    while(seed<saved[i].seed && !eligible(seed))seed++;
    assert.ok(eligible(seed),`第 ${scenario+1} 剧本的种子 ${seed} 已无法选择 ${ruler}`);
  }
  assert.equal(seed,saved[i].seed);
  const result=play(data,{scenario,ruler,seed,play:strategy,limit,difficulty},assert);
  assert.deepEqual(result,saved[i]);
  console.log(scenario+1,ruler,seed,result.result,result.months+' 月',result.battles+' 战');
}
