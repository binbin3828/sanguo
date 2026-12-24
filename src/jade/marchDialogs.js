import {tactics} from '../game/Companies.js';
import {officerLevel} from './officerLevel.js';
import {amountSlider} from './provisions.js';

const fmt=n=>n.toLocaleString('zh-CN');
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

export function cargoPreview(plan){
  const time=plan.rounds==null?'':`${plan.review?.joined?'合军':''}可维持约 <b>${plan.rounds}</b> 回合`;
  return `<span>${time}</span><span>城中余粮 <b>${fmt(plan.foodLeft)}</b></span>`;
}

export function marchGarrison(game,city,order,plan){
  let guard=plan.review;
  if(!guard){
    const defenders=game.battleDefenders(city).filter(g=>!order.selectedIds.includes(g.id));
    guard={remaining:defenders.length,home:defenders.reduce((n,g)=>n+g.troops,0)};
  }
  return `<div class="march-garrison"><span>留守 <b>${guard.remaining}</b> 将　<b>${fmt(guard.home)}</b> 兵</span>
    ${plan.garrisonRisk?`<strong>${safe(plan.garrisonRisk)}</strong>`:''}</div>`;
}

export function defenseMode(draft){
  const choices=(items,action,selected)=>Object.entries(items).map(([id,label])=>
    `<button data-action="${action}" data-id="${id}" aria-pressed="${id===selected}">${label}</button>`).join('');
  const tactic=draft.tactic || 'steady';
  const advice={steady:'围绕城池迎敌，优先击破敌方主将',charge:'向外截击，主力仍守核心',guard:'贴近核心互保，避免追远'};
  return `<section class="march-mode realm">
    <div class="realm-options pair">${choices({manual:'亲自指挥',delegate:'委派作战'},'command-mode',draft.delegate?'delegate':'manual')}</div>
    ${draft.delegate?`<div class="realm-options">${choices(tactics,'command-tactic',tactic)}</div>
      <p>${advice[tactic]}。本战可接管。</p>`:''}
  </section>`;
}

export function reviewMarch(game,order,plan,portrait) {
  const city=game.city(order.cityId);
  const party=order.selectedIds.map(id=>city.generals.find(person=>person.id===id));
  const leader=party[0];
  return `<section class="march-check">
    <h3 class="leaf-topic">出征部队</h3>
    <div class="march-line"><div class="march-chief">
      <span class="roll-face">${portrait(leader)}</span><span><small>主帅</small><strong>${safe(leader.name)}</strong> ${officerLevel(leader.level)}</span></div>
      ${party.length>1?'<button class="ink-key" data-action="lineup" data-page="chief" aria-haspopup="dialog">更换主帅</button>':''}</div>
    ${party.length>1?`<div class="march-members" role="list" aria-label="随军武将">${party.slice(1).map(g=>`<span role="listitem">${safe(g.name)}</span>`).join('')}</div>`:''}
    <div class="march-strength"><span>出征 <b>${party.length}</b> 将</span><span>总兵力 <b>${fmt(plan.troops)}</b></span></div>
    <p>每将消耗 ${game.rules.battle.stamina} 体力</p>
    ${order.invited?`<p>邀军合围 · ${safe(order.invited)}</p>`:''}
    <h3 class="leaf-topic">出征辎重</h3>
    ${amountSlider('cargo','food','军粮',plan.food,{min:Math.min(1,city.food),max:city.food,recommended:plan.suggested,
      hint:`<span data-battle-cargo-preview>${cargoPreview(plan)}</span>`})}
    ${amountSlider('cargo','money','金钱',plan.money,{max:city.money,recommended:0,reset:'不带',
      hint:`<span data-money-use>${plan.money?'战败也会留在目标城':'可作新城经费'}</span><span>城中余金 <b data-money-left>${fmt(city.money-plan.money)}</b></span>`})}
  </section>`;
}
