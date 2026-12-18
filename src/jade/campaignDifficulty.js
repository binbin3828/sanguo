import { embassyOptions } from '../game/Diplomacy.js';
import { difficulties, difficultyOf, openingRisk, campaignGuidance } from '../game/Difficulty.js';

const mark = '<svg aria-hidden="true" viewBox="0 0 36 36" fill="currentColor"><path d="M7 7h2v26H7zM8 1l3 4H5zM11 6q5-3 11 0 5 2 11-1l-6 7 5 6q-5 3-11 0-5-2-10 0zm0 15q5-3 10 0l-10 4z"/></svg>';
const tier = level => difficulties.indexOf(level)+1;
const names = ['入门','标准','进阶','挑战'];

function choices(level, preview=false) {
  return `<div class="df-choices" role="group" aria-label="选择战局难度">${difficulties.map((option,i)=>
    `<button type="button" ${preview?'data-df-preview':'data-action="difficulty"'} data-id="${option.id}"
      aria-label="${option.name} · ${names[i]}" aria-pressed="${option.id===level.id}">
      <strong>${option.name}</strong><span>${names[i]}</span></button>`).join('')}</div>`;
}

export function difficultyDock(id) {
  const level=difficultyOf({difficulty:id});
  return `<section class="df-dock" aria-labelledby="df-title">
    <div class="df-title"><h2 id="df-title">战局难度</h2>
      <button type="button" data-action="open-difficulty" aria-haspopup="dialog">规则说明 <b aria-hidden="true">›</b></button></div>
    ${choices(level)}
    <p aria-live="polite">${mark}${level.features[0]}</p>
  </section>`;
}

export function openingChallenge(id,scenario,ruler,safe) {
  const level=difficultyOf({difficulty:id});
  const start=ruler?openingRisk(scenario,ruler):null;
  return `<button type="button" data-action="open-difficulty" aria-haspopup="dialog" class="df-open">
    ${mark}<strong>${level.name}</strong>
    <span>${start?'开局 · '+safe(start.label):'查看难度规则'}</span><b aria-hidden="true">›</b>
  </button>`;
}

export function openingAssessment(scenario,ruler,safe) {
  const risk=openingRisk(scenario,ruler);
  return `<aside class="df-assessment"><h3>开局 · ${safe(risk.label)}<small>前线 ${risk.fronts} 城</small></h3>
    <p>${safe(risk.advice)}</p></aside>`;
}

// Offer a draft, never dispatch from a help panel. The regular foreign
// office still calculates the price, checks the envoy and confirms the pact.
export function peaceDraft(game){
  if(!game || game.battle || game.state.pendingMonth || game.state.winner || game.state.practice)return;
  const own=game.ownedCities();
  if(own.length!==1)return;
  const [home]=own;
  const rivals=new Set(game.expeditionTargets(home).map(c=>c.owner).filter(Boolean));
  for(const ruler of rivals){
    const option=embassyOptions(game,home,ruler).find(o=>o.kind==='truce');
    if(option?.accepted && !option.reason)return {ruler,cityId:home.id,key:option.key,detail:option.detail,cost:option.cost};
  }
}

// Only the opening flow can commit a choice. Native close, Escape and Android
// Back discard the local preview without touching campaign state or the RNG.
export function showDifficulty(root,{game,scenario,ruler,id,safe,onChoose,onPeace}) {
  const active=game?difficultyOf(game.state):difficultyOf({difficulty:id});
  const guide=game?campaignGuidance(game):null;
  const peace=onPeace && peaceDraft(game);
  const sheet=document.createElement('dialog');
  sheet.className='df-sheet';
  sheet.setAttribute('aria-labelledby','df-heading');
  sheet.innerHTML=`<header><h2 id="df-heading">${game?'本局难度':'战局难度'}</h2>
    <button type="button" data-df-close aria-label="关闭难度说明" autofocus>×</button></header>
    ${game?'':choices(active,true)}
    <div class="df-scroll" tabindex="0">
      <div class="df-rules" aria-live="polite"></div>
      ${guide?`<aside class="df-assessment"><h3>${safe(guide.title)}<small>${game.state.year} 年 ${game.state.month} 月</small></h3>
        <p>${safe(guide.text)}</p></aside>`:ruler?openingAssessment(scenario,ruler,safe):''}
      ${peace?`<button class="df-peace" data-df-peace><strong>与${safe(peace.ruler)}议和 <span>查看国书 ›</span></strong>
        <small>${safe(peace.detail)}</small><small>${safe(peace.cost)} · 确认后遣使</small></button>`:''}
      <p class="df-note">开局后难度固定，各方按相同规则征兵、筹粮与作战。</p>
    </div>
    <footer>${game?'':`<button type="button" data-df-close>取消</button>`}
      <button type="button" data-df-confirm>${game?'返回战局':'选定难度'}</button></footer>`;
  const rules=sheet.querySelector('.df-rules'),scroll=sheet.querySelector('.df-scroll');
  let pending=active;
  const choose=level=>{
    pending=level;
    for(const option of sheet.querySelectorAll('[data-df-preview]'))
      option.setAttribute('aria-pressed',String(level.id===option.dataset.id));
    rules.innerHTML=`<div class="df-heading">${mark}<h3>${level.name}</h3><small>${names[tier(level)-1]}</small></div>
      <p>${safe(level.description)}</p>
      <ul>${level.features.map(text=>`<li>${safe(text)}</li>`).join('')}</ul>`;
    scroll.scrollTop=0;
  };
  choose(active);
  sheet.addEventListener('click',event=>{
    event.stopPropagation();
    const b=event.target.closest('button');
    if(b?.hasAttribute('data-df-close'))sheet.close();
    else if(peace && b?.hasAttribute('data-df-peace')){
      sheet.close();
      onPeace(peace);
    }
    else if(b?.hasAttribute('data-df-confirm')) {
      sheet.close();
      if(!game)onChoose(pending.id);
    }else if(b?.hasAttribute('data-df-preview'))choose(difficulties.find(d=>d.id===b.dataset.id));
    else if(event.target===sheet){
      const r=sheet.getBoundingClientRect();
      if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom)sheet.close();
    }
  });
  sheet.addEventListener('close',()=>sheet.remove(),{once:true});
  root.append(sheet);
  sheet.showModal();
}

export function battleGrowth(battle,safe) {
  if(!Array.isArray(battle?.growth))return '';
  const rows=battle.growth.filter(row=>row && row.name && Number.isSafeInteger(row.amount) &&
    row.amount>0 && Number.isInteger(row.from) && Number.isInteger(row.to));
  if(!rows.length)return '';
  const promoted=rows.filter(g=>g.to>g.from).length;
  return `<details class="df-growth">
    <summary><span>战后历练</span><small>${rows.length} 将获益${promoted?' · '+promoted+' 将升级':''}</small><i aria-hidden="true"></i></summary>
    <dl>${rows.map(g=>`<div><dt>${safe(g.name)}</dt><dd>经验 +${g.amount}</dd>
      <dd>${g.to>g.from?`<strong>${g.from} → ${g.to} 级</strong>`:g.to+' 级'}</dd></div>`).join('')}</dl>
  </details>`;
}
