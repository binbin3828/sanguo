import {schoolText} from '../game/ArtTactics.js';
import {combatRatings} from '../game/CombatRatings.js';
import {commandOf} from '../game/Cultivation.js';
import {arts, artId, ART_LEVEL} from '../game/BattleArts.js';
import {activeBranch,armyTitle,branches,branchOptions,branchError,BRANCH_LEVEL} from '../game/ArmyBranches.js';
import {branchPreview,armies,armyName,drillPreview,drillPrice,requiredSeal,equipmentBattlePreview} from '../game/ArmyTraining.js';

const roles={
  步兵:'贴身作战，八面迎敌，近身克制弓兵。',
  骑兵:'机动突进，直线攻敌，平原克制步兵。',
  弓兵:'隔格射击，登山守城更远，提防近身。',
  水军:'善于渡河，水面能攻周围八格，可用走舸。',
  极兵:'近战强攻，适合突破，能用骠骑玄铁枪。',
  玄兵:'擅长群体计谋和救援，注意保留计谋点。'
};
const names=list=>list.map(s=>s.name).join('、');

function mask(cells,label){
  return `<div class="drill-range" role="img" aria-label="${label}">${cells.flatMap((row,y)=>
    row.map((hit,x)=>x===3 && y===3?'<b></b>':hit?'<i></i>':'<span></span>')).join('')}</div>`;
}

// 赏赐和试装均按整套装备算差值，避免把道具标称加成当成实战增量。
export function equipmentRatingChanges(game,officer,equipped){
  const values=g=>combatRatings({leadership:commandOf(g),force:game.force(g),intelligence:game.intelligence(g)});
  const before=values(officer),after=values(equipped);
  return Object.keys(before).filter(key=>before[key]!==after[key])
    .map(key=>key+' '+before[key]+' → '+after[key]);
}

export function equipmentBattleChanges(game,city,officer,equipped){
  const before=equipmentBattlePreview(game,city,officer);
  const after=equipmentBattlePreview(game,city,equipped);
  const delta=(key,label)=>before[key]!==after[key]?`<p>${label} ${before[key]} → ${after[key]}</p>`:'';
  const different=(a,b)=>a.some((row,y)=>row.some((hit,x)=>hit!==b[y][x]));
  const stationaryChanged=different(before.stationary,after.stationary);
  const movedChanged=different(before.moved,after.moved);
  const positionMatters=different(before.stationary,before.moved)||different(after.stationary,after.moved);
  const compare=(key,label)=>`<p class="drill-key">${label}</p><div class="drill-compare">
    <div>${mask(before[key],'换装前'+label)}<strong>换装前</strong></div><span aria-hidden="true">→</span>
    <div>${mask(after[key],'换装后'+label)}<strong>换装后</strong></div></div>`;
  const diagrams=positionMatters
    ? (stationaryChanged?compare('stationary','平原原地普攻范围'):'')+
      (movedChanged?compare('moved','平原移动后普攻范围'):'')
    : stationaryChanged?compare('stationary','平原普攻范围'):'';
  const movement=delta('plainMove','平原移动力')+delta('riverMove','水面起步移动力');
  const ratings=equipmentRatingChanges(game,officer,equipped);
  return ratings.length||movement||diagrams?`<div class="drill loadout-battle">${ratings.length?'<p>'+ratings.join(' · ')+'</p>':''}${movement}${diagrams}
    ${diagrams?'<p class="drill-key">金色为自身，绿色为可攻击格</p>':''}</div>`:'';
}

export function drillChanges(plan,safe){
  const {before,after,returned,lost,gained,future}=plan;
  const delta=(name,key)=>before[key]!==after[key]?`<span>${name} ${before[key]} → ${after[key]}</span>`:'';
  const stats=delta('武力','force')+delta('智力','intelligence');
  return `<dl class="drill-changes">
    ${before.title!==plan.from || after.title!==plan.type?`<div><dt>进阶路线</dt><dd>${before.title} → ${after.title}，原路线保留</dd></div>`:''}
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
      <div>${mask(before.mask,from+'平原原地普攻范围')}<strong>${before.title}</strong><small>移动 ${before.move}</small></div>
      <span aria-hidden="true">→</span>
      <div>${mask(after.mask,type+'平原原地普攻范围')}<strong>${after.title}</strong><small>移动 ${after.move}</small></div>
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

export function promotionSheet(game,city,g,chosen,commandSheet){
  const options=branchOptions(g.armsType);
  const type=armyName(g.armsType);
  const terrain=type==='水军'?'水面':'平原';
  const error=branchError(game,g,chosen);
  const cards=options.map(id=>{
    const info=branches[id],panel=branchPreview(game,city,g,id);
    const tag=activeBranch(g)===id?'现役':info.title;
    return `<button data-action="branch-select" data-id="${id}" aria-pressed="${chosen===id}">
      <strong>${info.name}</strong><small>${tag}</small>
      ${mask(panel.mask,info.name+terrain+'原地普攻范围')}
      <b>移动 ${panel.move}</b>
      <span>${info.text}</span>
    </button>`;
  }).join('');
  const body=`<div class="drill">
    <p class="drill-key">${terrain}原地普攻范围 · 计入现有装备</p>
    <div class="branch-compare">${cards}</div>
    <div class="drill-school" aria-live="polite">
      <strong>${arts[artId(g)]?.name || '战法'} × ${branches[chosen].name}</strong>
      <small>${g.level<ART_LEVEL?ART_LEVEL+' 级生效':'战法联动'}</small>
      <p>${schoolText(chosen)}</p>
    </div>
    <p role="status" class="drill-cost">${error || '选定后本月不能更改'}</p>
    <p>进阶免费，不占武将令。每月可选一次，转兵后保留已选路线，转回时自动生效。</p>
  </div>`;
  const primary=`<button class="button primary" data-action="branch-confirm" data-id="${chosen}" ${error?'disabled':''}>选定${branches[chosen].name}</button>`;
  return commandSheet(city,'兵种进阶',body,{group:'promotion',subtitle:g.name+' · '+armyTitle(g)+' · LV.'+g.level,
    backAction:'drill-back',backLabel:'返回武将',primary});
}

export function drillEntry(g,safe){
  const d=g.drill, current=branches[activeBranch(g)];
  return `<div class="drill-entry">
    <button data-action="branch-open"><strong>兵种进阶</strong><span>${current?current.name+' · '+current.title:g.level>=BRANCH_LEVEL?'可进阶':'10 级解锁'}　›</span></button>
    <button data-action="drill-open"><strong>转兵训练</strong><span>${armyName(g.armsType)}　›</span></button>
    ${d?`<p>${Math.floor((d.date-1)/12)} 年 ${(d.date-1)%12+1} 月　${safe(d.from)} → ${safe(d.to)}${d.returned.length?' · 已退库 '+safe(d.returned.join('、')):''}</p>`:''}
  </div>`;
}
