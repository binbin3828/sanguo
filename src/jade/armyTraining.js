import {armies,armyName,drillPreview,drillPrice,requiredSeal} from '../game/ArmyTraining.js';

const roles={
  步兵:'贴身作战，八面迎敌，近身克制弓兵。',
  骑兵:'机动突进，直线攻敌，平原克制步兵。',
  弓兵:'隔格射击，登山守城更远，提防近身。',
  水军:'善于渡河，水面能攻周围八格，可用走舸。',
  极兵:'近战强攻，适合突破，能用骠骑玄铁枪。',
  玄兵:'擅长群体计谋和救援，注意保留计谋点。'
};
const names=list=>list.map(s=>s.name).join('、');

function mask(data,label){
  return `<div class="drill-range" role="img" aria-label="${label}平原原地普攻范围">${data.mask.flatMap((row,y)=>
    row.map((hit,x)=>x===3 && y===3?'<b></b>':hit?'<i></i>':'<span></span>')).join('')}</div>`;
}

export function drillChanges(plan,safe){
  const {before,after,returned,lost,gained,future}=plan;
  const delta=(name,key)=>before[key]!==after[key]?`<span>${name} ${before[key]} → ${after[key]}</span>`:'';
  const stats=delta('武力','force')+delta('智力','intelligence');
  return `<dl class="drill-changes">
    ${returned.length?`<div class="drill-warn"><dt>退回府库</dt><dd>${safe(returned.join('、'))}</dd></div>`:''}
    ${stats?`<div><dt>属性变化</dt><dd>${stats}</dd></div>`:''}
    ${lost.length?`<div class="drill-warn"><dt>不再可用</dt><dd>${safe(names(lost))}</dd></div>`:''}
    ${gained.length?`<div><dt>新习得</dt><dd>${safe(names(gained))}</dd></div>`:''}
    ${future.length?`<div><dt>后续解锁</dt><dd>${future.map(s=>`<span>${s.level}级 ${safe(s.name)}</span>`).join('')}</dd></div>`:''}
  </dl>`;
}

export function drillSheet(game,city,g,chosen,{commandSheet,armyLabel,safe}){
  const plan=drillPreview(game,city,g,chosen);
  const {type,from,before,after,token,seal,error}=plan;
  const choices=armies.map(t=>{
    const need=requiredSeal(game.state,g,t);
    const price=t===from?'当前兵种':need||drillPrice+' 金';
    return `<button data-action="drill-select" data-type="${t}" aria-pressed="${type===t}" ${t===from?'disabled':''}>
      ${armyLabel(t)}<small>${price}</small></button>`;
  }).join('');
  const loyalty=game.loyaltyAfterItemGrant(city,g);
  const fee=seal?'消耗'+seal+(loyalty===g.loyalty?'':'，忠诚 '+g.loyalty+' → '+loyalty):
    '本城金钱 '+city.money+' → '+(city.money-drillPrice);
  const body=`<div class="drill">
    <div class="drill-choices">${choices}</div>
    <p class="drill-role">${roles[type]}</p>
    <div class="drill-compare">
      <div>${mask(before,from)}<strong>${from}</strong><small>移动 ${before.move}</small></div>
      <span aria-hidden="true">→</span>
      <div>${mask(after,type)}<strong>${type}</strong><small>移动 ${after.move}</small></div>
    </div>
    <p class="drill-key">平原原地普攻范围 · 金色为自身</p>
    ${drillChanges(plan,safe)}
    <p class="drill-cost ${error?'drill-warn':''}" role="status">${safe(error||fee)}</p>
    <p>每月可转一次，不占武将令。保留等级、兵力和专属战法。原兵种及已学兵种可花 50 金转回。</p>
  </div>`;
  const primary=`<button class="button primary" data-action="drill-confirm" data-type="${type}" data-token="${safe(token?.id||'')}" ${error?'disabled':''}>${token?'使用'+seal:'转为'+type}</button>`;
  return commandSheet(city,'转兵训练',body,{group:'drill',subtitle:g.name+' · '+city.name+' '+city.money+' 金',
    backAction:'drill-back',backLabel:'返回武将',primary});
}

export function drillEntry(g,safe){
  const d=g.drill;
  return `<div class="drill-entry">
    <button data-action="drill-open"><strong>转兵训练</strong><span>${armyName(g.armsType)}　›</span></button>
    ${d?`<p>${Math.floor((d.date-1)/12)} 年 ${(d.date-1)%12+1} 月　${safe(d.from)} → ${safe(d.to)}${d.returned.length?' · 已退库 '+safe(d.returned.join('、')):''}</p>`:''}
  </div>`;
}
