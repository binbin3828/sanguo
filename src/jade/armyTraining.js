import {combatRatings} from '../game/CombatRatings.js';
import {commandOf} from '../game/Cultivation.js';
import {equipmentBattlePreview} from '../game/ArmyTraining.js';

export const roles={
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

function drillChanges(plan,safe){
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

function armyComparison(plan,safe){
  const {from,type,before,after}=plan;
  return `${plan.canReturn?'':`<p class="drill-warn">当前${from}由旧版训练获得，切换后无法再转回${from}。</p>`}
    <div class="drill-compare">
      <div>${mask(before.mask,from+'平原原地普攻范围')}<strong>${before.title}</strong><small>移动 ${before.move}</small></div>
      <span aria-hidden="true">→</span>
      <div>${mask(after.mask,type+'平原原地普攻范围')}<strong>${after.title}</strong><small>移动 ${after.move}</small></div>
    </div>
    <p class="drill-key">平原原地普攻范围 · 金色为自身</p>
    ${drillChanges(plan,safe)}`;
}

export function sealPreview(plan,safe){
  return `<div class="drill loadout-battle">
    <p class="drill-role">永久解锁${plan.type}，可免费切回原兵种</p>
    ${armyComparison(plan,safe)}</div>`;
}
