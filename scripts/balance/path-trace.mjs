// Reproduce the first diverging assault action in each changed level-7 mystic battle.
// Run after paths.mjs with an extracted round-54 checkout. No rule flags are edited.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {fixture} from './siege.mjs';
import {createBattleRun} from '../../src/game/BattleSimulation.js';
import {skillRangeContains} from '../../src/game/BattleCore.js';

const dir=resolve(process.argv[2] || 'test-results/round55');
const old=path=>import(pathToFileURL(resolve(dir,'v54',path)));
const {fixture:oldFixture}=await old('scripts/balance/siege.mjs');
const {createBattleRun:oldRun}=await old('src/game/BattleSimulation.js');
const rows=JSON.parse(gunzipSync(readFileSync(resolve(dir,'exercise.gz'))));
function collect(row,legacy) {
  const game=(legacy?oldFixture:fixture)({...row,level:7,att:'玄',def:'均'});
  const board=game.battle, side=board.mode==='attack'?'player':'enemy',commands=[];
  const unit=id=>board.units.find(u=>u.id===id);
  const track=(source,target,id)=>{
    if(source.side!==side || source.armsType!=='玄兵')return;
    const action={turn:board.turn,source:source.id,id,target:target?.id};
    if(id==='trap'){
      if(!skillRangeContains(board,{...source,buildRules:1},id,target))action.block='wall';
      else if(target.status?.bind)action.block='bind';
      else if(target.status?.ward)action.block='ward';
    }
    commands.push(action);
  };
  const cast=game.battleSkillForSide,attack=game.battleAttack;
  game.battleSkillForSide=function(id,skill,target,...args){
    track(unit(id),unit(target),skill);
    return cast.call(this,id,skill,target,...args);
  };
  game.battleAttack=function(s,t,...args){track(s,t,'attack');return attack.call(this,s,t,...args);};
  let win;
  game.finishBattle=winner=>{win=winner===side;game.state.battle=null;return true;};
  const run=(legacy?oldRun:createBattleRun)(game);
  while(!run.finished)run.step();
  assert.equal(win,!!row[legacy?'was':'win'],row.from+'→'+row.to+' '+row.mode+' '+row.seed);
  return commands;
}
const changes=[];
for(const row of rows.filter(r=>r.group==='7级玄攻' && !!r.was!==!!r.win)){
  const before=collect(row,true),after=collect(row,false);
  const i=before.findIndex((a,i)=>JSON.stringify(a)!==JSON.stringify(after[i]));
  assert.ok(i>=0 && before[i].block,'请核查新增的分歧来源');
  changes.push({index:row.index,from:row.from,to:row.to,mode:row.mode,seed:row.seed,
    nowWon:!!row.win,before:before[i],after:after[i]||null});
}
const totals={};
for(const row of changes){
  const key=(row.nowWon?'gain':'loss')+'-'+row.before.block;
  totals[key]=(totals[key]||0)+1;
}
writeFileSync(resolve(dir,'trace.json'),JSON.stringify({totals,changes},null,2)+'\n');
console.log(changes.length,'场，首个不同的玄兵施计或攻击',totals);
