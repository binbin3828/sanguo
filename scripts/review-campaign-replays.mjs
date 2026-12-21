// Recheck the fixed cohort with the game under the current working directory.
// Run from a checkout of 1ece467 with "before" to reproduce the baseline.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const phase=process.argv[2]||'after';
assert.ok(['before','after'].includes(phase));
const read=name=>JSON.parse(gunzipSync(readFileSync(new URL('../docs/发布验收/'+name+'.json.gz',import.meta.url))));
const saved=read('六轮打磨固定样本')[phase];
const original=read('九剧本包内通关');
const {play}=await import(pathToFileURL(resolve('scripts/balance/campaign-player.mjs')));
const {realCatalog}=await import(pathToFileURL(resolve('scripts/real-catalog.mjs')));
const data=await realCatalog();
assert.equal(saved.length,9);
for(const [i,{scenario,ruler,seed,play:strategy,limit,difficulty}] of original.entries()){
  assert.equal(scenario,i);
  const result=play(data,{scenario,ruler,seed,play:strategy,limit,difficulty},assert);
  assert.deepEqual(result,saved[i]);
  console.log(scenario+1,ruler,seed,result.result,result.months+' 月',result.battles+' 战');
}
