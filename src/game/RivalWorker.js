import { GameModel } from './GameModel.js';
import { stepRivalBattle } from './RivalBattle.js';

// No DOM, archive or localStorage access. The UI owns the last acknowledged
// complete action, so cancelling the worker never leaves a half-applied turn.
self.onmessage=({data})=>{
  const game=Object.assign(Object.create(GameModel.prototype),{state:data});
  let sent=performance.now(), turn=0;
  while(game.state.rivalBattle) {
    stepRivalBattle(game,12);
    const b=game.state.rivalBattle;
    if(!b || performance.now()-sent>=400) {
      self.postMessage({state:game.state});
      sent=performance.now();
    } else if(turn!==b.turn) {
      turn=b.turn;
      self.postMessage({turn});
    }
  }
};
