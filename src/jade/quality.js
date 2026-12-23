import {presentation as prefs,setPresentation,defaults} from '../game/Presentation.js';
import {updateMusicGain,musicEnabled,toggleMusic} from '../game/Music.js';
import {updateSoundGain,soundEffectsEnabled,setSoundEffectsEnabled,playUiSound} from '../game/InterfaceAudio.js?v=20261213-shanhe';

const choices=(id,title,pairs)=>`<fieldset><legend>${title}</legend><div class="rq-choices">
  ${pairs.map(([value,label])=>`<button data-pref="${id}" data-value="${value}" aria-pressed="${prefs[id]===value}">${label}</button>`).join('')}
</div></fieldset>`;
const gain=(id,title,on)=>`<div class="rq-mix">
  <button data-mute="${id}" aria-pressed="${on}" aria-label="${title}">${title}<b>${on?'开':'关'}</b></button>
  <input type="range" min="0" max="100" step="1" value="${prefs[id]}" data-volume="${id}" aria-label="${title}音量">
  <output>${prefs[id]}%</output></div>`;
function settings(){
  return `<div class="rq-controls">
    ${choices('quality','画面精度',[['full','精细'],['light','流畅']])}
    <p>流畅模式保留地形与战术标记，关闭云雾和待机动作，降低战场分辨率与特效负载。</p>
    ${choices('pace','战斗演出',[['normal','标准'],['fast','加速'],['skip','跳过']])}
    <p>跳过行军、交锋和换日动画。仍由你下令，战果照常写入战场纪事。</p>
    ${gain('music','配乐',musicEnabled())}${gain('sound','音效',soundEffectsEnabled())}
    <button class="rq-reset" data-reset>恢复默认音画</button>
  </div>`;
}

function guidance(game,city,safe){
  if(game?.battle){
    const b=game.battle,defense=b.mode==='defend';
    const sites=b.tactics?.sites.filter(p=>!p.broken).length;
    return [
      ['辨认战场',safe(b.map.name)+' · '+(defense?'守住标记城核。主力不要被诱出城，留一队轮换。':'夺取唯一的城核格，或击溃守军。留意主将安全和剩粮。'),'查看全图','[data-action="battle-overview"]'],
      ['移军与出手','选中己方武将，点亮格行军。长按查看地形。敌势可预判威胁，点击目标先核对损失和反击。'+(sites?'攻方在阶段结束时驻留设施格即可拆除。':''),'返回战场'],
      ['留下后手','点左上角「军报」查看战场纪事。右上角「军令」可开启快算，正式战局还可在此存档。快算时可随时接管。','查看战场纪事','[data-action="battle-log"]']
    ];
  }
  let advice='推荐先选「群雄逐鹿」，挑一位拥有数城的君主。点城名看收支与驻将，点粮草查看下月余量。';
  let target='[data-action="open-map-panel"][data-id="food"]';
  if(game){
    if(city.owner===game.player){
      const forecast=game.nextFoodLedger(city).forecast;
      advice=safe(city.name)+'有 '+game.availableCount(city.id)+' 名待命武将。'+
        (forecast<=0?'按当前收支，下月粮草将耗尽。先从邻城运粮，暂缓增兵。':'预计下月结余 '+forecast+' 粮。先查粮账，再决定是否调兵出征。');
    }else{
      advice='当前查看'+safe(city.name)+'。先识别城池归属，从相邻的己方城派人侦察，再决定是否出兵。';
      target='[data-action="open-map-panel"][data-id="neighbors"]';
    }
  }
  return [
    ['先看粮草',advice,game?(city.owner===game.player?'查看粮账':'查看相邻城池'):'选择剧本',game?target:'[data-action="new"]'],
    ['下令与看奏报','选己城，点「内政」开垦、招商。点「天下」管理全境，点「奏报」查看军报和政报、补粮、救灾或答复国书。','查看奏报',game?'[data-action="open-command"][data-id="intel"]':null],
    ['核对并结月','点「结束本月」先看缺粮、待命和行军提醒。确认后才结算政令。自动档保留最近两次进度，换机前请在选项中手动存档并导出。','预览月末',game?'[data-action="month"]':null],
    ['攻城先看地形','从「军事」选「出征」，点选亮起的城池或打开「列表」。点底部「返回选城」可重选。再点已选武将可取消选择。「军情」能查战术图，点「下一步」后可直接调整军粮和金钱。入场后点「敌势」查威胁，优先保护主将。','试练一战',game?null:'[data-action="front-gallery"]']
  ];
}

export function showQuality(app,{game,city,guide,safe,finish}){
  const dlg=document.createElement('dialog');
  dlg.className='rq-sheet';
  dlg.setAttribute('aria-label','新手指引与音画设置');
  dlg.innerHTML=`<header><div><button data-pane="guide">新手指引</button><button data-pane="settings">音画设置</button></div>
    <button data-close aria-label="关闭指引与设置">×</button></header>
    <section></section><small role="status"></small>`;
  const body=dlg.querySelector('section');
  const steps=guidance(game,city,safe);
  let page=0,action;
  function store(changes){
    dlg.querySelector('small').textContent=setPresentation(changes)?'':'本机空间不足，设置仅本次有效。';
  }
  function draw(){
    for(const el of dlg.querySelectorAll('[data-pane]'))el.setAttribute('aria-pressed',String((el.dataset.pane==='guide')===guide));
    if(!guide){body.innerHTML=settings();return;}
    if(prefs.intro)store({intro:false});
    const [title,text,label,selector]=steps[page];
    body.innerHTML=`<div class="rq-guide">
      <div class="rq-progression">${steps.map((s,i)=>`<button data-step="${i}" aria-current="${i===page?'step':'false'}" aria-label="${s[0]}">${i+1}</button>`).join('')}</div>
      <h2>${title}</h2><p>${text}</p>
      <footer>${selector&&app.querySelector(selector)?'<button data-jump>'+label+'</button>':''}
      <button class="rq-next" data-next>${page+1<steps.length?'下一步':'知道了'}</button></footer>
    </div>`;
  }
  dlg.addEventListener('input',event=>{
    const el=event.target,id=el.dataset.volume;
    if(!id)return;
    store({[id]:el.valueAsNumber});
    el.nextElementSibling.textContent=prefs[id]+'%';
    if(id==='music')updateMusicGain();else updateSoundGain();
  });
  dlg.addEventListener('change',e=>{if(e.target.dataset.volume==='sound')playUiSound('load');});
  dlg.addEventListener('click',event=>{
    const t=event.target.closest('button');
    if(!t)return;
    const d=t.dataset;
    if('jump' in d){action=steps[page][3];dlg.close();return;}
    if('close' in d||('next' in d&&page===steps.length-1)){dlg.close();return;}
    if('step' in d)page=Number(d.step);
    if('next' in d)page++;
    if(d.pane)guide=d.pane==='guide';
    if(d.pref)store({[d.pref]:d.value});
    if(d.mute==='music')toggleMusic();
    if(d.mute==='sound'){setSoundEffectsEnabled(!soundEffectsEnabled());playUiSound('load');}
    if('reset' in d){
      store({...defaults,intro:prefs.intro});
      if(!musicEnabled())toggleMusic();
      setSoundEffectsEnabled(true);
      updateMusicGain();
      updateSoundGain();
    }
    const scroll=body.scrollTop;
    draw();
    body.scrollTop=scroll;
    if(d.pref)body.querySelector('[data-pref="'+d.pref+'"][aria-pressed="true"]')?.focus({preventScroll:true});
    if(d.mute)body.querySelector('[data-mute="'+d.mute+'"]')?.focus({preventScroll:true});
    if('next' in d||'step' in d)body.querySelector('[aria-current="step"]')?.focus({preventScroll:true});
  });
  dlg.addEventListener('close',()=>{dlg.remove();finish(action);},{once:true});
  app.append(dlg);
  draw();
  dlg.showModal();
}

export function recoveryRows(history,safe){
  const {saves,damaged}=history;
  if(!saves.length&&!damaged)return '';
  return `<details class="rq-recovery" ${damaged?'open':''}><summary>自动存档 · ${saves.length} 份可用</summary>
    ${damaged?'<p role="alert">有 '+damaged+' 份自动档无法读取。'+(saves.length?'可从下方恢复有效进度。':'请读取手动存档或导入备份。')+'</p>':''}
    ${saves.map(({state,savedAt},i)=>`<div><span><b>${i?'较早':'最近'} · ${safe(state.player)}</b>　${state.year} 年 ${state.month} 月${state.battle?' · 第 '+state.battle.turn+' 回合':''}<small>${new Date(savedAt).toLocaleString('zh-CN')}</small></span>
    <button data-action="restore-checkpoint" data-time="${savedAt}">恢复</button></div>`).join('')}
    <p>仅保留最近两次自动进度。重要战局请单独保存并导出。</p>
  </details>`;
}
