import { planAutoBattleAction } from './AutoBattle.js?v=20261212-chronicle';
import { alive, canAct } from './BattleCore.js?v=20261204-troop-only';

// Animated and instant orders go through the same model methods. Only the
// animated player delays a move until its sprite has reached the destination.
export function executeAutoOrder(game, plan) {
  const b=game.battle;
  if(!b || b.deployment) throw Error('请先完成布阵');
  if(!plan) {
    b.message='敌军开始行动。';
    game.endBattleTurn();
    return;
  }
  const unit=b.units.find(u=>u.id===plan.unitId);
  if(!unit || unit.side!=='player' || !canAct(unit)) throw Error('武将暂时无法行动');
  switch(plan.type) {
    case 'move': return game.battleAction(unit.id,plan.x,plan.y);
    case 'attack': return game.battleAttack(unit,b.units.find(u=>u.id===plan.targetId));
    case 'skill': return game.battleSkill(unit.id,plan.skillId,plan.targetId);
    case 'wait': return game.battleWait(unit.id);
    default: throw Error('未知自动作战行动');
  }
}

export function nextPlayer(battle,completedId) {
  const team=battle.units.filter(u=>u.side==='player');
  const index=team.findIndex(u=>u.id===completedId);
  for(let offset=1;offset<=team.length;offset++) {
    const candidate=team[(index+offset)%team.length];
    if(canAct(candidate)) return candidate;
  }
}

// Keep every legal wait, MP gain and log entry. Only the repeated camera
// jumps are omitted. Stop at the first active order or the end of our side.
export function settleIdleGuards(game,first,now=()=>performance.now()) {
  const b=game.battle;
  if(!b?.cityDefense || b.mode!=='defend' || first?.type!=='wait') throw Error('当前并非守军待机');
  const start=now();
  let plan=first;
  for(let count=0;count<b.units.length;count++) {
    executeAutoOrder(game,plan);
    const next=nextPlayer(b,plan.unitId);
    if(!next || now()-start>=6) return plan.unitId;
    const follow=planAutoBattleAction(b,next.id);
    if(follow?.type!=='wait') return plan.unitId;
    plan=follow;
  }
  return plan.unitId;
}

export function battleStrength(battle,side) {
  return battle.units.filter(u=>u.side===side && alive(u)).reduce((n,u)=>n+u.troops,0);
}

// One model action is atomic. At each yield the ordinary save format is valid,
// including a halfway move. Never simulate a second encounter in the queue.
export function createBattleRun(game,selectedId=null) {
  const battle=game.battle;
  if(!battle || battle.deployment) throw Error('请先完成布阵');
  let preferred=selectedId;
  let actions=0;
  const limit=(battle.turnLimit||12)*(2*battle.units.length+1);
  return {
    get selectedId(){return preferred},
    get actions(){return actions},
    get finished(){return game.battle!==battle},
    step(){
      if(game.battle!==battle) return;
      if(actions>=limit) throw Error('本战行动次数异常，已暂停快算');
      const plan=planAutoBattleAction(battle,preferred);
      // Impact records also carry retreat lines into the battle journal.
      // Skip playback, but retain that exact event stream and discard it per action.
      game.beginBattleEffects();
      try { executeAutoOrder(game,plan); }
      finally { game.takeBattleEffects(); }
      actions++;
      preferred=plan?.type==='move'?plan.unitId:nextPlayer(battle,plan?.unitId)?.id??null;
      return plan;
    },
    slice(now=()=>performance.now(),budget=8) {
      const start=now();
      const until=actions+6;
      const turn=battle.turn;
      while(game.battle===battle && actions<until && battle.turn===turn) {
        this.step();
        if(now()-start>=budget)break;
      }
    }
  };
}
