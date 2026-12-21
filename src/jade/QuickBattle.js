import { battleStrength, createBattleRun } from '../game/BattleSimulation.js';
import { tactics } from '../game/Companies.js';

const fmt=n=>n.toLocaleString('zh-CN');
function numbers(battle) {
  return {round:'第 '+battle.turn+' / '+(battle.turnLimit||12)+' 回合',
    player:fmt(battleStrength(battle,'player')),enemy:fmt(battleStrength(battle,'enemy')),
    food:fmt(battle.supplies.player)+' 粮'};
}

export function quickBattlePanel(battle,cityName,running) {
  const stats=numbers(battle);
  const mode=battle.mode==='defend'?'守卫':'攻取';
  return '<div class="report-overlay"><section class="report-dialog quick-battle" role="dialog" aria-modal="true" aria-labelledby="quick-title">'+
    '<header><small>'+mode+cityName+'　·　'+(tactics[battle.tactic]||'稳进')+'</small>'+
    '<h2 id="quick-title">'+(running?'两军交锋':'快算本战？')+'</h2></header>'+
    '<div class="quick-round"><strong data-quick="round" aria-live="polite">'+stats.round+'</strong><span data-quick="food">'+stats.food+'</span></div>'+
    '<div class="quick-forces"><span>我军兵力<b data-quick="player">'+stats.player+'</b></span><i>对阵</i><span>敌军兵力<b data-quick="enemy">'+stats.enemy+'</b></span></div>'+
    '<p>'+(running?'正在逐回合推演，可随时接管。':'从当前局面继续自动作战，略过动画。伤亡、俘虏与粮耗照常结算，仅限此战。')+'</p>'+
    '<div class="order-dialog-actions">'+(running?
      '<button class="button quiet" data-action="quick-watch" data-rate="1">自动 1×</button>'+
      '<button class="button quiet" data-action="quick-watch" data-rate="2">自动 2×</button>'+
      '<button class="button primary" data-action="quick-stop" aria-label="接管战斗">接管</button>':
      '<button class="button quiet" data-action="quick-stop">返回战场</button><button class="button primary" data-action="quick-start">开始快算</button>')+
    '</div></section></div>';
}

// Keep the board mounted, refresh only the small dispatch until control returns.
export function startQuickBattle({game,selectedId,root,onEnd,onError,delay=0}) {
  const run=createBattleRun(game,selectedId);
  let frame=null,stopped=false;
  function tick(){
    if(stopped || document.hidden)return;
    try {
      run.slice();
      if(run.finished) return onEnd();
      for(const [key,value] of Object.entries(numbers(game.battle))) {
        const node=root.querySelector('[data-quick="'+key+'"]');
        if(node && node.textContent!==value)node.textContent=value;
      }
      frame=requestAnimationFrame(tick);
    } catch(error) { onError(error); }
  }
  const timer=setTimeout(()=>{frame=requestAnimationFrame(tick);},delay);
  return {
    get selectedId(){return run.selectedId},
    stop(){
      stopped=true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      return run.selectedId;
    }
  };
}
