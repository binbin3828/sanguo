import { stepRivalBattle } from '../game/RivalBattle.js';

let current=null;
let workerAvailable=true;

export function suspendRivalBattle(manual=false) {
  if(!current || manual && current.paused)return false;
  current.stop();
  if(manual)current.paused=true;
  current.paint();
  return true;
}

export function showRivalBattle(app,game,save,done) {
  if(current?.game===game){
    current.start();
    return;
  }
  current?.stop();
  const b=game.state.rivalBattle;
  const target=game.city(b.toId);
  const panel=document.createElement('section');
  panel.className='jade-courier';
  panel.setAttribute('aria-labelledby','courier-title');
  panel.innerHTML=`<article><small></small><h2 id="courier-title"></h2>
    <div class="courier-road" aria-hidden="true"></div>
    <p role="status"></p><button type="button">暂停</button></article>`;
  panel.querySelector('small').textContent=game.state.year+' 年 '+game.state.month+' 月 · 天下战事';
  panel.querySelector('h2').textContent=b.rival.ruler+'军攻打'+target.name;
  const status=panel.querySelector('p'), button=panel.querySelector('button');
  app.replaceChildren(panel);
  let worker=null, frame=0, watchdog, error=false;
  const active=()=>current?.game===game && panel.isConnected;
  const paint=(turn=game.state.rivalBattle?.turn)=>{
    panel.classList.toggle('paused',current.paused);
    status.textContent=error?'战事中断，已保留进度':current.paused?'已暂停 · 第 '+turn+' 回合':'交战中 · 第 '+turn+' 回合';
    button.textContent=current.paused?'继续':'暂停';
  };
  const stop=()=>{
    worker?.terminate();
    worker=null;
    clearTimeout(watchdog);
    cancelAnimationFrame(frame);
    frame=0;
  };
  const finish=()=>{
    stop();
    current=null;
    done();
  };
  const slice=()=>{
    if(!active())return;
    try{
      stepRivalBattle(game);
    }catch(e){
      console.error('战事中断',e);
      error=true;
      suspendRivalBattle(true);
      return;
    }
    if(!game.state.rivalBattle)return finish();
    paint();
    frame=requestAnimationFrame(slice);
  };
  const fallback=()=>{
    if(!worker || !active())return;
    stop();
    workerAvailable=false;
    frame=requestAnimationFrame(slice);
  };
  const start=()=>{
    if(!active() || current.paused || worker || frame || document.hidden)return;
    error=false;
    paint();
    if(workerAvailable && typeof Worker!=='undefined'){
      try{
        const job=worker=new Worker(new URL('../game/RivalWorker.js',import.meta.url),{type:'module'});
        job.onmessage=({data})=>{
          if(worker!==job || !active())return;
          clearTimeout(watchdog);
          if(data.state)game.state=data.state;
          if(!game.state.rivalBattle)return finish();
          paint(data.turn);
          watchdog=setTimeout(fallback,10000);
        };
        job.onerror=e=>{
          e.preventDefault();
          if(worker===job)fallback();
        };
        job.onmessageerror=()=>{if(worker===job)fallback()};
        job.postMessage(game.state);
        watchdog=setTimeout(fallback,10000);
        return;
      }catch{
        stop();
        workerAvailable=false;
      }
    }
    frame=requestAnimationFrame(slice);
  };
  current={game,paused:false,stop,paint,start};
  button.onclick=()=>{
    if(!active())return;
    if(current.paused) {
      current.paused=false;
      start();
    } else {
      suspendRivalBattle(true);
      save();
    }
  };
  paint();
  save();
  start();
}
