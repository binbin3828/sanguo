import { equipmentRatingChanges } from './armyTraining.js';
import { fieldStudy, liveTraitText, roleOf, TRAIT_LEVEL } from '../game/OfficerTraits.js';
import { loadoutOptions, loadoutReason, loadoutWishlist, recommendLoadout } from '../game/LoadoutCouncil.js';
import { commandOf, grades, tacticCost } from '../game/Cultivation.js';
import { BATTLE_SKILLS } from '../game/BattleCore.js';
import { armyTitle } from '../game/ArmyBranches.js';
import { relicRank } from '../game/Relics.js';

const safe = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const stats = ['统率','武力','智力'];
const stamp = text => `<span class="op-seal" aria-hidden="true">${safe(text)}</span>`;
const action = (key,label,primary=false) => `<button type="button" data-op-go="${key}"${primary?' class="op-primary"':''}>${safe(label)}</button>`;
const title = (name,note='') => `<h4>${safe(name)}${note?`<small>${safe(note)}</small>`:''}</h4>`;

export function talentSection(plan, caster) {
  const mastered=caster.level>=TRAIT_LEVEL;
  const rows=plan.traits.map(t=>{
    const skill=BATTLE_SKILLS[t.skill];
    const text=skill
      ? `出战可用「${t.label}」，计谋点消耗 ${skill.cost} → ${tacticCost(caster,skill)}。`
      : liveTraitText(t,caster);
    const upgrade=!mastered && (skill
      ? `消耗降至 ${tacticCost({...caster,level:TRAIT_LEVEL},skill)} 点。`
      : t.plus);
    return `<li>
      <div><strong>${safe(t.name)}</strong><small>${mastered?'天生 · 已精通':'天生'}</small></div>
      <p>${safe(text)}</p>
      ${upgrade ? `<p class="talent-upgrade"><b>${TRAIT_LEVEL} 级精通</b>　${safe(upgrade)}</p>` : ''}
    </li>`;
  });
  if(plan.ability)rows.push(`<li class="${caster.level<5?'is-locked':''}">
    <div><strong>${safe(plan.ability[0])}</strong><small>${caster.level<5?'被动 · 5 级解锁':'5 级被动 · 已解锁'}</small></div>
    <p>${safe(plan.ability[1])}</p>
  </li>`);
  return rows.length ? `<section class="general-talents" aria-labelledby="general-talents-title">
    <h3 class="general-profile-section-title" id="general-talents-title">天赋 <small>${safe(plan.role)}</small></h3>
    <ul>${rows.join('')}</ul>
  </section>` : '';
}

function portrait(game,g,art) {
  const role=roleOf(g);
  const values={统率:commandOf(g),武力:game.force(g),智力:game.intelligence(g)};
  return `<div class="op-picture">${art(g)}</div>
    <div class="op-identity"><div><h3>${safe(g.name)}</h3>${stamp(grades[g.tier])}</div>
      <p>${safe(armyTitle(g))} · ${g.level} 级</p>
      <strong>${safe(fieldStudy[g.path]?.[0]||role)}<small>${g.level<5?'5 级启用':safe(role)}</small></strong></div>
    <dl class="op-stats">${stats.map(label=>`<div><dt>${label[0]}</dt><dd>${values[label]}</dd></div>`).join('')}</dl>`;
}

const sameGear=(a,b)=>a && b && a.item.id===b.item.id && a.replace?.id===b.replace?.id;
function gearDetail(game,city,g,plans,choice,recommended,{itemPicture,equipmentEffects}) {
  const effects=item=>safe(equipmentEffects(game,item.name).join(' · ')||game.good(item.name)?.description);
  const slots=[0,1].map(i=>{
    const item=g.equipment[i];
    return item?`<div class="op-slot" data-replacing="${item===choice?.replace}">
      ${itemPicture(item.name)}<div><strong>${safe(item.name)}</strong><small>${safe(relicRank[item.name])}${item===choice?.replace?' · 将退库':''}</small></div></div>`:
      `<div class="op-slot op-empty">空装备栏</div>`;
  }).join('');
  const current=`${title('随身装备',g.equipment.length+' / 2')}<div class="op-slots">${slots}</div>`;
  const descriptions=g.equipment.map(item=>`<p class="op-school"><b>${safe(item.name)}</b>　${effects(item)}</p>`).join('');
  const wishlist=loadoutWishlist(game,g).map(({name,reason})=>`<div class="op-wish">${itemPicture(name)}
    <p><strong>${safe(name)}</strong>　${safe(reason)}</p></div>`).join('');
  const advice=wishlist ? title('搭配参考','仅供选装')+wishlist : '';
  if(!choice)return current+`<p class="op-note">${safe(loadoutReason(game,city,g,plans))}</p>`+descriptions+advice;
  const items=[...new Set(plans.map(p=>p.item))];
  const options=items.map(item=>`<option value="${safe(item.id)}" ${item===choice.item?'selected':''}>${safe(item.name)}${item===recommended?.item?' · 推荐':''}</option>`);
  const variants=plans.filter(p=>p.item===choice.item);
  const best=sameGear(choice,recommended);
  const changes=[...choice.changes,...equipmentRatingChanges(game,g,choice.after)];
  return `${current}
    <div class="op-compare-head">${title('府库试装')}<select aria-label="选择试装宝物" data-op-item>${options.join('')}</select></div>
    ${choice.replace?`<div class="op-replace" role="group" aria-label="选择退库装备">${variants.map(p=>
      `<button type="button" data-op-replace="${safe(p.replace.id)}" aria-pressed="${p===choice}">换下${safe(p.replace.name)}</button>`).join('')}</div>`:''}
    <div class="op-candidate" aria-live="polite">
      <h5>${itemPicture(choice.item.name)}${safe(choice.item.name)}<small>${best?'推荐':choice.score<=0?'可选搭配':'适配'}</small></h5>
      <p>${effects(choice.item)}</p>
      ${choice.replace?`<p class="op-down">移除${safe(choice.replace.name)}　${effects(choice.replace)}</p>`:''}
      <div class="op-changes">${changes.map(t=>`<span>${safe(t)}</span>`).join('')}</div>
      <p class="op-note">${safe(!recommended&&choice.score<=0?loadoutReason(game,city,g,plans):choice.reason)}</p>
    </div>
    ${descriptions?`<details><summary>现有装备效果</summary>${descriptions}</details>`:''}${advice}`;
}

// Keep the underlying officer sheet and the saved game untouched until an
// explicit handoff. The main controller revalidates commands and owns writes.
export function showLoadout(app,game,city,id,helpers) {
  if(!city || !game.player || game.state.ruleset!=='baye2' || city.owner!==game.player)return;
  const roster=game.generals(city.id);
  let g=roster.find(p=>p.id===id);
  if(!g)return;
  const {generalPortrait,onAction}=helpers;
  const dialog=document.createElement('dialog');
  dialog.className='op-sheet';
  dialog.setAttribute('aria-labelledby','op-heading');
  dialog.innerHTML=`<header><h2 id="op-heading">推荐配装</h2>
    <div class="op-picker"><button type="button" data-op-step="-1" aria-label="上一将">上一</button>
      <select aria-label="选择本城武将">${roster.map(p=>`<option value="${safe(p.id)}">${safe(p.name)}</option>`).join('')}</select>
      <button type="button" data-op-step="1" aria-label="下一将">下一</button></div>
    <button type="button" data-op-close aria-label="关闭推荐配装" autofocus>×</button></header>
    <div class="op-hero" aria-live="polite"></div>
    <div class="op-paper" id="op-paper" tabindex="0" role="region"></div><footer></footer>`;
  const find=key=>dialog.querySelector(key);
  const paper=find('.op-paper');
  const picker=find('header select');
  for(const button of dialog.querySelectorAll('[data-op-step]'))button.disabled=roster.length<2;
  let plans,choice,recommended;
  function selectOfficer(next) {
    g=next;
    picker.value=g.id;
    plans=loadoutOptions(game,city,g);
    recommended=recommendLoadout(game,city,g,plans);
    choice=plans.find(p=>sameGear(p,recommended)) || plans[0];
    find('.op-hero').innerHTML=portrait(game,g,generalPortrait);
    paper.setAttribute('aria-label',g.name+'的配装');
    draw();
  }
  function draw(refocus) {
    paper.innerHTML=gearDetail(game,city,g,plans,choice,recommended,helpers);
    find('footer').innerHTML=action('profile','武将详情')+(choice?action('award','核对赏赐',true):action('branch','查看进阶',true));
    if(refocus)find(refocus)?.focus({preventScroll:true});
    else paper.scrollTop=0;
  }
  dialog.addEventListener('change',e=>{
    if(e.target===picker)selectOfficer(roster.find(p=>p.id===picker.value));
    else if(e.target.matches('[data-op-item]')){
      choice=plans.find(p=>p.item.id===e.target.value);
      draw('[data-op-item]');
    }
  });
  dialog.addEventListener('click',e=>{
    e.stopPropagation();
    const b=e.target.closest('button');
    if(e.target===dialog||b?.hasAttribute('data-op-close'))return dialog.close();
    if(!b||b.disabled)return;
    const {opGo,opStep,opReplace}=b.dataset;
    if(opGo){
      dialog.close();
      onAction(opGo,g,choice);
    }else if(opStep){
      selectOfficer(roster[(roster.indexOf(g)+Number(opStep)+roster.length)%roster.length]);
    }else if(opReplace){
      choice=plans.find(p=>p.item===choice.item && p.replace?.id===opReplace);
      draw('[data-op-replace][aria-pressed=true]');
    }
  });
  dialog.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    e.stopPropagation();
  });
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  selectOfficer(g);
  app.append(dialog);
  dialog.showModal();
}
