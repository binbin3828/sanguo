import { officerPlan } from '../game/OfficerPaths.js';
import { liveTraitText } from '../game/OfficerTraits.js';
import { loadoutOptions, loadoutReason, loadoutWishlist, recommendLoadout } from '../game/LoadoutCouncil.js';
import { disciplines, grades, pathBonus } from '../game/Cultivation.js';
import { nodes, studyStats, studyLabel, recommend } from '../game/OfficerStudy.js';
import { activeBranch, armyTitle, branches, branchOptions, BRANCH_LEVEL } from '../game/ArmyBranches.js';
import { artId, arts, awakenings, ART_LEVEL, AWAKEN_LEVEL } from '../game/BattleArts.js';
import { schoolText } from '../game/ArtTactics.js';
import { relicRank } from '../game/Relics.js';
import { bondsFor } from '../game/OfficerBonds.js';

const safe = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const stats = ['统率','武力','智力','政治','魅力'];
const tabs = { talent:'将略', path:'修行', gear:'配装', team:'同阵' };
const drawings = {
  talent: 'M6 21V3M6 4c5-5 8 5 15 0v10c-7 5-10-5-15 0M3 21h6',
  path: 'M4 5h13v14H4a2 2 0 0 1 0-4h13M4 5a2 2 0 0 0-2 2v10M7 8v4m4-4v4m9-9v18',
  gear: 'M6 14 17 3l4-1-1 4L10 17M4 12l8 8M8 16l-5 5m14-9 4 3m-9 2 3 4M4 3l5 4m-6-3 4 5',
  team: 'M9 20v-2a4 4 0 0 1 8 0v2M2 19v-2a4 4 0 0 1 5-4M22 19v-2a4 4 0 0 0-4-4M16 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6 6a2.5 2.5 0 1 0 0 5m13-5a2.5 2.5 0 1 1 0 5'
};
const glyph = key => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${drawings[key]}"/></svg>`;
const stamp = text => `<span class="op-seal" aria-hidden="true">${safe(text)}</span>`;
const action = (key,label,primary=false) => `<button type="button" data-op-go="${key}"${primary?' class="op-primary"':''}>${safe(label)}</button>`;
const title = (name,note='') => `<h4>${safe(name)}${note?`<small>${safe(note)}</small>`:''}</h4>`;
const pathName = id => disciplines[id][0];

export function officerPathsEntry(game,city,g) {
  if(game.state.ruleset!=='baye2' || !g || g.status!=='active' || !game.player ||
    game.player!==city?.owner || g.owner!==game.player) return '';
  const {traits,role}=officerPlan(game,city,g);
  return `<button type="button" class="op-entry" data-action="open-paths" data-id="${safe(g.id)}" data-city="${city.id}" aria-haspopup="dialog">
    ${glyph('talent')}<strong>武将流派</strong><span>${safe([role,traits[0]?.name].filter(Boolean).join(' · '))}</span><b aria-hidden="true">›</b></button>`;
}

function portrait(game,g,plan,art) {
  const values=studyStats(game,g);
  const current=plan.paths.find(p=>p.active);
  return `<div class="op-picture">${art(g)}</div>
    <div class="op-identity"><div><h3>${safe(g.name)}</h3>${stamp(grades[g.tier])}</div>
      <p>${safe(armyTitle(g))} · ${g.level} 级${g.focus?' · 重点':''}</p>
      <strong>${safe(current.title)}<small>${g.level<5?'5 级启用':safe(plan.role)}</small></strong></div>
    <dl class="op-stats">${stats.map(label=>`<div><dt>${label[0]}</dt><dd>${values[label]}</dd></div>`).join('')}</dl>`;
}

function talent(g,plan) {
  const id=artId(g), skill=arts[id], wake=awakenings[id];
  const learned=g.level>=ART_LEVEL, awake=g.level>=AWAKEN_LEVEL;
  const traitRows=plan.traits.map(t=>`<article class="op-trait">
    <h5>${safe(t.name)}</h5><div><p>${safe(liveTraitText(t,g))}</p>
    ${t.plus && g.level<18?`<p class="op-bonus"><b>18 级改为</b>　${safe(t.plus)}</p>`:''}</div>
    </article>`).join('');
  return `${title('武将特性',g.level>=18?'已精通':'')}${traitRows}
    ${skill?`<section class="op-art">
      ${title(['breakingRanks','fieldAid'].includes(id)?'通用战法':'专属战法',learned?'战意 100':ART_LEVEL+' 级解锁')}
      <button type="button" data-op-go="art"><span><strong>${safe(skill.name)}</strong>
        <span>${safe(skill.description)}</span></span><b aria-hidden="true">›</b></button>
      ${wake?`<p class="op-bonus"><b>${awake?'已觉醒':AWAKEN_LEVEL+' 级觉醒'} · ${safe(wake.name)}</b>　${safe(wake.description)}</p>`:''}
    </section>`:''}
    ${title('用兵要诀')}<p>${safe(plan.advice)}</p>
    ${activeBranch(g)?`<p class="op-note">${safe(armyTitle(g))} · ${safe(schoolText(activeBranch(g)))}</p>`:''}`;
}

function trainLock(game,g) {
  const s=game.state;
  if(s.pendingMonth||s.winner||s.succession||s.battle||s.rivalBattle)return '当前无法调整培养方向';
  if(game.onExpedition(g.id))return '已出征，归建后再调整';
  if(game.orderFor(g.id))return '本月已接令，下月可调整';
  if(g.trainedMonth===s.year*12+s.month)return '本月已改修，下月可调整';
  return '';
}

function comparePath(game,city,g,p) {
  const before=studyStats(game,g),after=studyStats(game,{...g,path:p.id});
  const returned=Math.max(0,g.troops-after.带兵上限);
  const changes=Object.keys(before).filter(k=>before[k]!==after[k]);
  return `<div class="op-changes">${changes.map(k=>`<span>${safe(k)} ${before[k]} → <b class="${after[k]<before[k]?'op-down':''}">${after[k]}</b></span>`).join('')}</div>
    ${returned?`<p class="op-warning">超出带兵上限的 ${returned} 兵将退回${safe(city.name)}后备。</p>`:''}
    <p class="op-note">${safe(trainLock(game,g)||'改修会替换当前方向，本月不可再改。已选修习和进阶保留。')}</p>`;
}

function pathDetail(game,city,g,plan,selected) {
  const choices=plan.paths.map(p=>`<button type="button" data-op-path="${p.id}" aria-pressed="${p.id===selected.id}">
    ${safe(pathName(p.id))}<small>${p.active?'现修':p.preferred?'推荐':disciplines[p.id][1]}</small></button>`).join('');
  const suggested=recommend(g);
  const steps=Object.entries(nodes).map(([key,node])=>{
    const chosen=g.studies?.[key]?.id;
    const label=chosen?studyLabel(key,chosen):suggested[key]?studyLabel(key,suggested[key]):'五选一';
    return `<li data-ready="${!!chosen}"><small>${node.level} 级 · ${node.name}</small><b>${safe(label)}</b>
      <small>${chosen?'已习得':g.level<node.level?'待解锁':'推荐'}</small></li>`;
  });
  return `${title('培养方向','现修 · '+pathName(g.path))}
    <div class="op-directions" role="group" aria-label="预览培养方向">${choices}</div>
    <div class="op-path-detail" aria-live="polite">
      <h5>${safe(selected.title)}<small>${disciplines[selected.id][1]} +${pathBonus(g)}</small></h5>
      <p>${safe(selected.text)}</p>
      ${selected.active?`<p class="op-note">${safe(trainLock(game,g)||'选择其他方向，可预览属性和兵力变化。')}</p>`:comparePath(game,city,g,selected)}
    </div>
    ${title('成长修习')}<ol class="op-nodes">${steps.join('')}</ol>
    ${title(armyTitle(g)+' · 兵种进阶',activeBranch(g)?'已进阶':g.level<BRANCH_LEVEL?BRANCH_LEVEL+' 级解锁':'可进阶')}
    ${branchOptions(g.armsType).map(id=>`<p class="op-school"><b>${id===activeBranch(g)?'现役 · ':''}${safe(branches[id].name)}</b>　${safe(schoolText(id))}</p>`).join('')}
    <div class="op-tools">${action('branch','查看进阶')}${action('drill','转兵训练')}</div>`;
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
  return `${current}
    <div class="op-compare-head">${title('府库试装')}<select aria-label="选择试装宝物" data-op-item>${options.join('')}</select></div>
    ${choice.replace?`<div class="op-replace" role="group" aria-label="选择退库装备">${variants.map(p=>
      `<button type="button" data-op-replace="${safe(p.replace.id)}" aria-pressed="${p===choice}">换下${safe(p.replace.name)}</button>`).join('')}</div>`:''}
    <div class="op-candidate" aria-live="polite">
      <h5>${itemPicture(choice.item.name)}${safe(choice.item.name)}<small>${best?'推荐':choice.score<=0?'可选搭配':'适配'}</small></h5>
      <p>${effects(choice.item)}</p>
      ${choice.replace?`<p class="op-down">移除${safe(choice.replace.name)}　${effects(choice.replace)}</p>`:''}
      <div class="op-changes">${choice.changes.map(t=>`<span>${safe(t)}</span>`).join('')}</div>
      <p class="op-note">${safe(!recommended&&choice.score<=0?loadoutReason(game,city,g,plans):choice.reason)}</p>
    </div>
    ${descriptions?`<details><summary>现有装备效果</summary>${descriptions}</details>`:''}${advice}`;
}

function teamDetail(game,city,g,plan,portrait) {
  const partners=plan.partners.map(({person,reason})=>{
    const assigned=game.orderFor(person.id);
    return `<button type="button" data-op-mate="${safe(person.id)}">${portrait(person)}
      <span><strong>${safe(person.name)}<small>${safe(armyTitle(person))} · ${person.level} 级${assigned?' · 已接令':''}</small></strong>
      <span>${safe(reason)}</span></span><b aria-hidden="true">›</b></button>`;
  });
  const bonds=bondsFor(g.name).filter(b=>b.names.some(name=>name!==g.name && game.generals(city.id).some(p=>p.name===name)));
  return `${title('同阵人选',city.name+' · 点将查看')}
    ${partners.join('')||'<p class="op-note">本城暂无合适搭档，可从其他城池调将。</p>'}
    ${bonds.length?title('同城羁绊')+bonds.map(b=>`<p class="op-school"><b>${safe(b.title)}</b>　${safe(b.names.join('、'))}</p><p>${safe(b.rule)}</p>`).join(''):''}
    ${title('用兵要诀')}<p>${safe(plan.advice)}</p>`;
}

// Keep the underlying officer sheet and the saved game untouched until an
// explicit handoff. The main controller revalidates commands and owns writes.
export function showOfficerPaths(app,game,city,id,helpers) {
  if(!city || !game.player || game.state.ruleset!=='baye2' || city.owner!==game.player)return;
  const roster=game.generals(city.id);
  let g=roster.find(p=>p.id===id);
  if(!g)return;
  const {generalPortrait,onAction}=helpers;
  const dialog=document.createElement('dialog');
  dialog.className='op-sheet';
  dialog.setAttribute('aria-labelledby','op-heading');
  dialog.innerHTML=`<header><h2 id="op-heading">武将流派</h2>
    <div class="op-picker"><button type="button" data-op-step="-1" aria-label="上一将">‹</button>
      <select aria-label="选择本城武将">${roster.map(p=>`<option value="${safe(p.id)}">${safe(p.name)}</option>`).join('')}</select>
      <button type="button" data-op-step="1" aria-label="下一将">›</button></div>
    <button type="button" data-op-close aria-label="关闭武将流派" autofocus>×</button></header>
    <div class="op-hero" aria-live="polite"></div>
    <nav aria-label="流派分卷">${Object.entries(tabs).map(([key,name])=>
      `<button type="button" data-op-tab="${key}" aria-controls="op-paper">${glyph(key)}${name}</button>`).join('')}</nav>
    <div class="op-paper" id="op-paper" tabindex="0" role="region"></div><footer></footer>`;
  const find=key=>dialog.querySelector(key);
  const paper=find('.op-paper');
  const picker=find('header select');
  for(const button of dialog.querySelectorAll('[data-op-step]'))button.disabled=roster.length<2;
  let tab='talent',plan,selected,plans,choice,recommended,confirming=false;
  function selectOfficer(next) {
    g=next;
    picker.value=g.id;
    plan=officerPlan(game,city,g);
    selected=plan.paths.find(p=>p.active);
    plans=null;
    find('.op-hero').innerHTML=portrait(game,g,plan,generalPortrait);
    draw();
  }
  function draw(refocus) {
    confirming=false;
    for(const button of dialog.querySelectorAll('[data-op-tab]'))button.setAttribute('aria-pressed',button.dataset.opTab===tab);
    paper.setAttribute('aria-label',g.name+'的'+tabs[tab]);
    let controls=action('profile','武将详情')+action('study','成长修习',true);
    if(tab==='talent')paper.innerHTML=talent(g,plan);
    if(tab==='path') {
      paper.innerHTML=pathDetail(game,city,g,plan,selected);
      if(!selected.active && !trainLock(game,g))controls=action('study','成长修习')+action('ask','改修'+pathName(selected.id),true);
    }
    if(tab==='gear') {
      if(!plans){
        plans=loadoutOptions(game,city,g);
        recommended=recommendLoadout(game,city,g,plans);
        choice=plans.find(p=>sameGear(p,recommended)) || plans[0];
      }
      paper.innerHTML=gearDetail(game,city,g,plans,choice,recommended,helpers);
      controls=choice?action('profile','武将详情')+action('award','核对赏赐',true):
        action('profile','武将详情')+action('drill','转兵训练',true);
    }
    if(tab==='team')paper.innerHTML=teamDetail(game,city,g,plan,generalPortrait);
    find('footer').innerHTML=controls;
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
    const {opGo,opTab,opStep,opPath,opMate,opReplace}=b.dataset;
    if(opGo==='ask') {
      confirming=true;
      paper.innerHTML=title(g.name+' · 确认改修')+
        `<h5>${pathName(g.path)} → ${pathName(selected.id)}</h5>`+
        comparePath(game,city,g,selected)+title(selected.title,g.level<5?'5 级起生效':'战场效果')+
        `<p>${safe(selected.text)}</p>`;
      paper.scrollTop=0;
      find('footer').innerHTML=action('cancel','重新选择')+action('train','确认改修',true);
      find('[data-op-go=cancel]').focus({preventScroll:true});
    }else if(opGo==='cancel') {
      draw('[data-op-path][aria-pressed=true]');
    }else if(opGo){
      if(opGo==='train' && (!confirming||selected.active||trainLock(game,g)))return;
      const result=opGo==='award'?choice:opGo==='train'?selected:opGo==='art'?artId(g):undefined;
      dialog.close();
      onAction(opGo,g,result);
    }else if(opTab){
      tab=opTab; draw();
    }else if(opStep){
      selectOfficer(roster[(roster.indexOf(g)+Number(opStep)+roster.length)%roster.length]);
    }else if(opMate){
      tab='talent';
      selectOfficer(roster.find(p=>p.id===opMate));
      find('[data-op-tab=talent]').focus({preventScroll:true});
    }else if(opPath){
      selected=plan.paths.find(p=>p.id===opPath);
      draw('[data-op-path][aria-pressed=true]');
    }else if(opReplace){
      choice=plans.find(p=>p.item===choice.item && p.replace?.id===opReplace);
      draw('[data-op-replace][aria-pressed=true]');
    }
  });
  dialog.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    e.stopPropagation();
    if(confirming){e.preventDefault();draw('[data-op-path][aria-pressed=true]');}
  });
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  selectOfficer(g);
  app.append(dialog);
  dialog.showModal();
}
