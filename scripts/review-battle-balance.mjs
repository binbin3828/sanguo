// Run from scripts/ against either implementation. No persistence or manual attack orders.
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {expandedCatalog} from '../src/game/ScenarioExpansion.js';
import {GameModel} from '../src/game/GameModel.js';
import {createBattleRun} from '../src/game/BattleSimulation.js';
import {defenseLimit} from '../src/game/AlliedArmies.js';
import {foreignOffice,answerEnvoy} from '../src/game/Diplomacy.js';

const seed=Number(process.env.SEED||5901);
const catalog=expandedCatalog(await realCatalog(),seed);
const names=catalog.scenarios.map(s=>s.rulers[0]);

const months=Number(process.env.MONTHS||12);
const difficulty=process.env.DIFFICULTY||'standard';
const counts={difficulty,months:0,battles:0,turns:0,attackWins:0,timeout:0,casts:0,mp:0,
  occupiedTurns:0,unitTurns:0,maxLock:0,initial:0,losses:0};
// Install once per campaign. Wrapping finishBattle every month would count
// later battles repeatedly. Only count encounters with troops and food on both sides.
function observe(game){
  const lock=new WeakMap();
  const begin=game.beginCombatSide.bind(game);
  game.beginCombatSide=side=>{
    const b=game.battle;
    begin(side);
    for(const u of b.units)if(u.side===side && u.troops>0 && !u.status?.rout) {
      counts.unitTurns++;
      const n=u.status?.stone||u.status?.confusion?(lock.get(u)||0)+1:0;
      if(n)counts.occupiedTurns++;
      counts.maxLock=Math.max(n,counts.maxLock);
      lock.set(u,n);
    }
  };
  const cast=game.battleSkillForSide.bind(game);
  game.battleSkillForSide=(...args)=>{
    const u=game.battle.units.find(v=>v.id===args[0]),mp=u.mp;
    cast(...args);
    counts.casts++;
    counts.mp+=mp-u.mp;
  };
  const settle=game.finishBattle.bind(game);
  game.finishBattle=(winner,reason,...args)=>{
    const b=game.battle;
    if(b && ['player','enemy'].every(s=>b.initialSupplies[s]>0 && b.units.some(u=>u.side===s))) {
      counts.battles++;
      counts.turns+=b.turn;
      if(reason.startsWith('守军坚守'))counts.timeout++;
      if(winner===(b.mode==='attack'?'player':'enemy'))counts.attackWins++;
      for(const u of b.units) {
        counts.initial+=u.initialTroops;
        counts.losses+=u.initialTroops-u.troops;
      }
    }
    return settle(winner,reason,...args);
  };
}

function oneMonth(game,counts) {
  const d=game.state.diplomacy;
  // Answer only letters the ordinary UI would let us accept. Leave all
  // offensive choices to the other rulers and use normal domestic delegation.
  for(const letter of [...d.inbox]) {
    const item=foreignOffice(game).inbox.find(p=>p.id===letter.id);
    if(!item) continue;
    answerEnvoy(game,item.id,!item.reason);
  }
  for(const c of game.ownedCities()) {
    game.setDomesticDelegation(c.id,true);
    game.distributeAll(c.id);
  }

  game.endMonth();
  for(let i=0;game.state.pendingMonth && i<80;i++) {
    if(game.state.succession) game.chooseSuccessor(game.successionCandidates()[0].id);
    if(game.battle?.deployment) {
      const defenders=game.battleDefenders(game.city(game.battle.toId));
      game.deployDefenders(defenders.slice(0,defenseLimit(game.battle)).map(p=>p.id));
    }
    if(game.battle) {
      const run=createBattleRun(game);
      while(!run.finished) run.step();
    }
    game.finishPendingMonth();
  }
  assert.ok(!game.state.pendingMonth && !game.battle && !game.state.rivalBattle,'月末未结清');
  assert.ok(game.cities.every(c=>[c.food,c.troops,c.money].every(n=>Number.isSafeInteger(n) && n>=0)));
  counts.months++;
}
for(const [id,player] of names.entries()) {
  const game=new GameModel(catalog,id,player,seed,difficulty);
  observe(game);
  for(let i=0;i<months && !game.state.winner;i++)oneMonth(game,counts);
}
console.log(JSON.stringify(counts));
