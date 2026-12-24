import { recruitBudget } from '../game/Governance.js';
import { incomingSupplies } from '../game/Convoy.js';
import { recoverySummary } from '../game/Recovery.js';
import { generalCombatScore } from '../game/OfficerRosterOrder.js';
import { officerFace } from './officerList.js';
import { officerLevel } from './officerLevel.js';
import { armyTitle } from '../game/ArmyBranches.js';
import { taskReturn } from './page.js';
import { orderConfirmation } from './campaignLabels.js';

const pencil='<svg aria-hidden="true" viewBox="0 0 18 18"><path d="M2.6 11.9 12.9 1.6l3.4 3.4L6 15.3 2 16zM10.7 4l3.2 3.2"/></svg>';
const fmt=n=>n.toLocaleString('zh-CN');

export function recruitmentSheet(game,draft,ranked,{generalPortrait,safe,backLabel}) {
  const city=game.city(draft.cityId);
  const {cap,total,balance,next}=recruitBudget(game,draft);
  const count=draft.selectedIds.length;
  const ready=ranked.filter(row=>row.available).length;
  const free=ranked.filter(({general:p})=>!game.orderFor(p.id) && !draft.recruitAmounts[p.id] &&
    p.stamina>=game.rules.battle.stamina && (p.troops || city.troops || total)).length;
  const capacity=ranked.reduce((sum,{general:p})=>sum+(game.onExpedition(p.id)?0:game.maxTroops(p)),0);
  const {due}=recoverySummary(city,game.state);
  const incoming=incomingSupplies(game,city).reserve;
  const base=game.totalTroops(city)+due+incoming;
  const projected=base+total;
  const gap=capacity-projected;
  const percent=n=>Math.max(0,Math.min(100,n*100/Math.max(1,capacity)));
  const gapText=gap>0?`还缺 ${fmt(gap)} 兵`:gap<0?`多出 ${fmt(-gap)} 兵留后备`:'正好补齐';
  const shortage=total>0 && game.foodOutlook(city,city.food,total).needed>0;
  const warning=shortage?'征后粮草难撑到收粮':!cap?'本城民忠不足':!balance?'城金已用尽，可取消或调低已选兵数':
    !free && count?'最后一将本月也将用掉政令':'';
  const note=warning || (count===ready?'本月可征兵的武将已全部选中':
    next<cap?`余 ${fmt(balance)} 金，下一将最多可征 ${fmt(next)} 兵`:
    count?'点兵数可单独调整，其他武将不变':'点选武将，每将消耗本月一次政令');
  const rows=ranked.map(({general:p,available,reason})=>{
    const amount=draft.recruitAmounts[p.id];
    const canEdit=amount && Math.min(cap,amount+balance*10)>10;
    const blocked=!available?reason:!cap?'民忠不足':!amount && !next?'金钱不足':'';
    const quantity=blocked || (amount?`本次征 ${fmt(amount)} 兵`:`可征 ${fmt(next)} 兵`);
    const id=safe(p.id), name=safe(p.name);
    return `<div class="levy-row${amount?' chosen':''}${blocked?' unavailable':''}">
      <button type="button" class="levy-person" data-action="choose-general" data-id="${id}" aria-pressed="${!!amount}"
        aria-label="${name}，${safe(quantity)}${blocked?'':'，花费 '+fmt((amount || next)/10)+' 金'}" ${blocked?'disabled':''}>
        ${officerFace(p,generalPortrait)}
        <span class="levy-identity">
          <span class="levy-name">${name}${officerLevel(p.level)}<small>${safe(armyTitle(p))}</small></span>
          <span class="levy-stats">体力 ${p.stamina}　综合 ${generalCombatScore(game,p)}</span>
        </span>
        <span class="levy-check" aria-hidden="true"></span>
      </button>
      ${canEdit?`<button type="button" class="levy-amount" data-action="recruit-edit" data-id="${id}" aria-label="调整${name}征兵数" aria-haspopup="dialog">
          <b><strong>+${fmt(amount)}</strong> 兵 ${pencil}</b><small>花费 ${fmt(amount/10)} 金</small></button>`:
        `<span class="levy-amount" aria-hidden="true"><b>${amount?`+${fmt(amount)} 兵`:safe(quantity)}</b>${blocked?'':'<small>花费 '+fmt((amount || next)/10)+' 金</small>'}</span>`}
    </div>`;
  }).join('');
  return `<div class="order-overlay strategy-order-overlay">
    <section class="order-dialog strategy-order-sheet levy-sheet" data-order-type="recruit" role="dialog" aria-modal="true" aria-labelledby="order-title">
      <header>
        <div class="levy-banner">
          <h2 id="order-title">${safe(city.name)} · 征兵</h2>
          <p>城金 ${fmt(city.money)} 金 <span>◆</span> 待命 ${ready} 将</p>
        </div>
        <div class="levy-heading">
          <h3>已选 ${count} 将<small class="${free?'':'warn'}">${free?'征后可出征 '+free+' 将':'征后无人可出征'}</small>
            ${count || Object.keys(draft.preset).length?`<button data-action="recruit-reset">${count?'清空已选':'恢复预选'}</button>`:''}
          </h3>
          <p>每将最多 ${fmt(cap)} 兵 · 每 10 兵 1 金 · 每将 ${game.rules.recruit.stamina} 体力</p>
        </div>
      </header>
      <div class="strategy-order-scroll levy-list" aria-label="选择征兵武将">${rows}</div>
      <footer>
        <div class="levy-notice${warning?' warn':''}" role="status">${note}</div>
        <div class="strategy-order-dock">
          <div class="levy-bill" aria-live="polite">
            <span>共征 <strong>${fmt(total)}</strong> 兵</span><span>花费 <b>${fmt(total/10)}</b> 金</span><span>余 <b>${fmt(balance)}</b> 金</span>
          </div>
          <div class="levy-forecast">
            <span>${due || incoming?'月末预计':'预计兵力'} <b>${fmt(projected)}</b> / ${fmt(capacity)}</span>
            <span data-recruit-status="${gap>0?'short':gap<0?'surplus':'full'}">${gapText}</span>
          </div>
          <div class="levy-meter" aria-hidden="true"><i style="width:${percent(base)}%"></i><i style="width:${percent(projected)-percent(base)}%"></i></div>
          ${due || incoming?`<div class="levy-incoming">已计入${due?'月末归队 '+fmt(due)+' 兵':''}${due && incoming?'、':''}${incoming?'在途 '+fmt(incoming)+' 兵':''}</div>`:''}
          <div class="strategy-sheet-actions task-actions">
            ${taskReturn('cancel-order',backLabel)}
            <button class="button campaign-touch primary" data-action="submit-order" ${count?'':'disabled'}>${orderConfirmation(draft)}</button>
          </div>
        </div>
      </footer>
    </section>
  </div>`;
}

// Keep the slider value local to the dialog until confirmation. Native cancel
// also handles Escape and the Android back bridge without losing the draft.
export function editRecruitAmount(game,draft,trigger,onApply) {
  const id=trigger.dataset.id;
  const amount=draft.recruitAmounts[id];
  const person=game.generals(draft.cityId).find(p=>p.id===id);
  if(!amount || !person)return;
  const {cap,balance}=recruitBudget(game,draft);
  const max=Math.min(cap,amount+balance*10);
  const dialog=document.createElement('dialog');
  dialog.className='levy-editor';
  dialog.setAttribute('aria-labelledby','levy-title');
  dialog.innerHTML=`<form>
    <h3 id="levy-title"></h3>
    <div class="levy-count"><output for="levy-range"></output> 兵</div>
    <input id="levy-range" type="range" class="provision-slider" aria-label="本将征兵人数"
      min="10" max="${max}" step="10" value="${amount}">
    <div class="levy-scale" aria-hidden="true"><span>10</span><span>每档 10 兵</span><span>${fmt(max)}</span></div>
    <p role="status"></p>
    <div class="strategy-sheet-actions task-actions">
      <button type="button" class="ink-key">取消</button>
      <button type="submit" class="button primary">确定数量</button>
    </div>
  </form>`;
  dialog.querySelector('h3').textContent=person.name+' · 调整征兵';
  const input=dialog.querySelector('input');
  const count=dialog.querySelector('output');
  const cost=dialog.querySelector('[role=status]');
  function update() {
    const n=input.valueAsNumber;
    count.value=fmt(n);
    input.style.setProperty('--fill',(n-10)*100/(max-10)+'%');
    input.setAttribute('aria-valuetext',fmt(n)+' 兵');
    cost.textContent=`本将花费 ${fmt(n/10)} 金 · 征后余 ${fmt(balance+(amount-n)/10)} 金`;
  }
  input.oninput=update;
  dialog.querySelector('.ink-key').onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  dialog.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    draft.recruitAmounts[id]=input.valueAsNumber;
    dialog.close();
    onApply();
  };
  trigger.closest('.levy-sheet').append(dialog);
  update();
  dialog.showModal();
}
