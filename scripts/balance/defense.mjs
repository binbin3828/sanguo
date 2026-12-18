// Run from the repository root with node scripts/balance/defense.mjs.
// MONTHS and SEED are optional. Use the same seed for all four scenarios.
import assert from 'node:assert/strict';
import {realCatalog} from '../../scripts/real-catalog.mjs';
import {GameModel} from '../../src/game/GameModel.js';
import {createBattleRun} from '../../src/game/BattleSimulation.js';
import {defenseLimit} from '../../src/game/AlliedArmies.js';
import {foreignOffice,answerEnvoy} from '../../src/game/Diplomacy.js';
import {isProtected} from '../../src/game/Treaties.js';

const catalog=await realCatalog();
const seed=Number(process.env.SEED??303030);
const months=Number(process.env.MONTHS??24);
assert.ok(Number.isSafeInteger(seed) && seed>=0 && seed<2**32);
assert.ok(Number.isSafeInteger(months) && months>0);
const names=['曹操','刘备','孙权','曹丕'];
const counters=()=>({
  months:0,restores:0,envoys:0,accepted:0,truce:0,alliance:0,campaign:0,
  warnings:0,gifts:0,aidRequested:0,aidOffered:0,expeditions:0,campaignMarches:0,pincerOrders:0,
  invitationResponses:0,battles:0,rivalBattles:0,alliedBattles:0,immediateSurrenders:0
});

let decisions={};
function observe(game,counts) {
  game.onCouncil=({decision,orders})=>{
    decisions[decision]=(decisions[decision]||0)+1;
    for(const o of orders)if(['scout','transport','battle','move'].includes(o.type))decisions[o.type]=(decisions[o.type]||0)+1;
    for(const order of orders.filter(o=>o.type==='battle')) {
      assert.ok(order.prepaid && order.personIds.length && order.cargo.food>0);
      assert.equal(isProtected(game,order.owner,game.city(order.targetId).owner),false);
      counts.expeditions++;
      if(['响应讨伐','盟军夹击','应邀合围'].includes(decision)) counts.campaignMarches++;
      if(decision==='盟军夹击' || decision==='应邀合围') counts.pincerOrders++;
      if(decision==='应邀合围') counts.invitationResponses++;
    }
  };
  // Count actual battles at settlement, including AI versus AI, separately
  // from invitations, promises to march, army orders and empty-city surrenders.
  const settle=game.finishBattle.bind(game);
  game.finishBattle=(...args)=>{
    const b=game.battle;
    if(b) {
      if(['player','enemy'].every(s=>b.initialSupplies[s]>0 && b.units.some(u=>u.side===s))) {
        counts.battles++;
        if(b.rival) counts.rivalBattles++;
        if(b.contingents) counts.alliedBattles++;
      } else counts.immediateSurrenders++;
    }
    return settle(...args);
  };
}

function oneMonth(game,counts) {
  const d=game.state.diplomacy;
  const previous=new Set(d.history);
  // Answer only letters the ordinary UI would let us accept. Leave all
  // offensive choices to the other rulers and use normal domestic delegation.
  for(const letter of [...d.inbox]) {
    const item=foreignOffice(game).inbox.find(p=>p.id===letter.id);
    if(!item) continue;
    answerEnvoy(game,item.id,!item.reason);
    if(!item.reason) counts.accepted++;
  }
  for(const c of game.ownedCities()) {
    game.setDomesticDelegation(c.id,true);
    game.distributeAll(c.id);
  }
  observe(game,counts);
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
  const entries=d.history.filter(h=>!previous.has(h));
  assert.ok(entries.length<96,'单月外交记录超过容量，无法核算');
  const kind={envoy:'envoys',truce:'truce',alliance:'alliance',campaign:'campaign',
    request:'aidRequested',give:'aidOffered',gift:'gifts',warning:'warnings'};
  for(const e of entries) if(Object.hasOwn(kind,e.kind)) counts[kind[e.kind]]++;
  counts.months++;
}

for(const id56 of ["novice","standard","veteran","expert"]){
const totals=counters();decisions={};
for(const [id,player] of names.entries()) {
  const counts=counters();
  let game=new GameModel(catalog,id,player,seed,id56);
  while(counts.months<months && !game.state.winner) {
    const restored=GameModel.restore(game.state,catalog);
    assert.deepEqual(restored.state.diplomacy,game.state.diplomacy);
    game=restored;
    counts.restores++;
    oneMonth(game,counts);
  }
  assert.deepEqual(GameModel.restore(game.state,catalog).state.diplomacy,game.state.diplomacy);
  for(const key of Object.keys(counts)) totals[key]+=counts[key];
  console.log(JSON.stringify({difficulty:id56,scenario:catalog.scenarios[id].year,player,seed,...counts,winner:game.state.winner}));
}
console.log(JSON.stringify({id56,totals,decisions}));}
