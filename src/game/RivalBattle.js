import {createBattleRun} from './BattleSimulation.js';

// A remote siege shares the city's actual units, inventory and RNG. Keep its
// battlefield out of the player's HUD, including at an interrupted move.
export function resolveRivalBattle(game,{source,target,attackers,food,money=0,columns},events) {
  if(game.battle || game.state.rivalBattle) throw Error('上场战斗尚未结束');
  game.rivalEvents=events;
  try {
    game.openJointAttackBattle(target,columns || [{source,attackers}],food,money,true);
    // An empty or starving garrison can surrender immediately.
    if(!game.battle) return;
    game.state.rivalBattle=game.battle;
    game.state.battle=null;
    if(!game.deferRivalBattles || !game.state.pendingMonth) {
      while(game.state.rivalBattle) stepRivalBattle(game,Infinity);
    }
  } finally {
    delete game.rivalEvents;
  }
}

export function stepRivalBattle(game,budget=7,now=()=>performance.now()) {
  const state=game.state, battle=state.rivalBattle;
  if(!battle) return false;
  if(game.battle || !battle.rival) throw Error('诸侯战场状态异常');
  const progress=battle.rival;
  state.battle=battle;
  delete state.rivalBattle;
  try {
    const run=createBattleRun(game,progress.selectedId);
    const limit=battle.turnLimit*(2*battle.units.length+1);
    const start=now();
    do {
      if(progress.steps>=limit) throw Error('诸侯战斗行动次数异常');
      run.step();
      progress.selectedId=run.selectedId;
      progress.steps++;
    } while(!run.finished && now()-start<budget && run.actions<12);
    return run.finished;
  } finally {
    if(game.battle) state.rivalBattle=game.battle;
    state.battle=null;
  }
}

export function validateRivalBattle(state) {
  const b=state.rivalBattle;
  if(state.battle?.rival) throw Error('不能接管其他势力的战场');
  if(!b) return;
  const source=state.cities.find(c=>c.id===b.fromId), target=state.cities.find(c=>c.id===b.toId);
  const p=b.rival;
  const order=state.orders.find(o=>o.type==='battle' && o.ai && o.resolved && o.cityId===b.fromId &&
    o.targetId===b.toId && o.owner===p?.ruler);
  if(!p || !state.pendingMonth || state.battle || state.succession || !order || b.mode!=='attack' ||
    b.deployment || !b.contingents && (b.attackSourceIds || b.attackCommanderIds) || b.turnLimit!==30 || !p.ruler || !b.targetOwner ||
    p.ruler===state.player || target?.owner!==b.targetOwner || target.owner===state.player || target.owner===p.ruler ||
    !Number.isInteger(p.steps) || p.steps<0 || p.steps>=b.turnLimit*(2*b.units.length+1) ||
    p.selectedId!=null && !b.units.some(u=>u.side==='player' && u.id===p.selectedId))
    throw Error('诸侯交战记录损坏');
  // GameModel.restore validates both paid orders, both rulers and the actual
  // source of each officer before a suspended coalition can resume.
  if (b.contingents) return;
  for(const u of b.units) {
    const attacker=u.side==='player';
    const person=(attacker?source:target)?.generals.find(g=>g.id===u.personId);
    if(person?.status!=='active' || person.owner!==(attacker?p.ruler:b.targetOwner) ||
       attacker && !order.personIds.includes(person.id) || u.originCityId!=null)
      throw Error('诸侯交战编成损坏');
  }
}
