import { teamBonds } from '../game/OfficerBonds.js';
import { battleRole, officerTalents } from '../game/OfficerPaths.js';
import { fieldPath, liveTraitText, roleOf, traitsFor } from '../game/OfficerTraits.js';
import { activeBranch, armyTitle, branches } from '../game/ArmyBranches.js';
import { deploymentTeam } from './officerLegacy.js';
import { officerLevel } from './officerLevel.js';
import { itemPicture } from './art.js';
import { esc, number, officerFace, rollArmy, rollStats, officerSorter,
  openRollSheet, sheetButton as button } from './officerList.js';

const chain='<svg class="roll-chain" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/></svg>';
const total=party=>party.reduce((sum,g)=>sum+g.troops,0);
const note=text=>`<div class="roll-note">${text}</div>`;
const traitIcons={突击:0,坚守:1,护卫:1,策应:3,医者:4,军师:5,finish:6,snipe:8,aim:8,brawl:7,flank:2};
const pathIcons={vanguard:2,command:1,civil:4,strategy:5,envoy:3};
// Per-draft UI state must never become part of a saved defensive deployment.
const draftSorts=new WeakMap();

function skill(name,description,icon,label='',locked=false){
  const contents=`<i class="roll-tal" style="background-position:${icon%3*50}% ${Math.floor(icon/3)*50}%"></i>
    <span><strong>${esc(name)}</strong> <small>${label}</small></span>`;
  return locked?`<details class="roll-locked"><summary>${contents}</summary><p>${esc(description)}</p></details>`:
    `<div class="roll-skill">${contents}<p>${esc(description)}</p></div>`;
}

function talents(g){
  const {traits,ability,advice}=officerTalents(g);
  const branch=branches[activeBranch(g)];
  return traits.map(t=>skill(t.name,liveTraitText(t,g),traitIcons[t.id]??traitIcons[t.role]??0,'天生')).join('')+
    (ability?skill(...ability,pathIcons[g.path]??0,fieldPath(g)?'已习得':'5 级解锁',!fieldPath(g)):'')+
    (branch?skill(branch.title,branch.text,1,branch.name+'进阶'):'')+
    note(esc(advice));
}

function support(g,party){
  const others=party.filter(p=>p!==g);
  if(!others.length)return [];
  const explain=[];
  for(const t of traitsFor(g)){
    if(!['cover','inspire'].includes(t.kind))continue;
    const targets=others.filter(p=>t.id==='formation'?p.armsType!==g.armsType:
      t.id==='escort'?p===party[0]||p.name===p.owner:true);
    if(t.id==='escort' && !targets.length)continue;
    const text=!targets.length?'队友兵种相同，无法结阵。':
      liveTraitText(t,g)+(t.id==='formation'||t.id==='escort'?' 可配合'+targets.map(p=>p.name).join('、')+'。':'');
    explain.push(t.name+' · '+text);
  }
  if(['command','envoy'].includes(fieldPath(g)))explain.push(officerTalents(g).ability.join(' · '));
  if(activeBranch(g)==='guard')explain.push(branches.guard.title+' · '+branches.guard.text);
  return explain;
}

export function deploymentView({game,city,draft,ranked,defense=false,limit,portrait,armyLabel,commit}) {
  if(!draftSorts.has(draft))draftSorts.set(draft,{});
  const sorter=officerSorter(game,draftSorts.get(draft),defense);
  const people=ranked.filter(r=>r.available).map(r=>r.general);
  const rows=new Map(ranked.map(r=>[r.general.id,r]));
  const ids=draft.selectedIds;
  const party=ids.map(id=>rows.get(id)?.general).filter(Boolean);
  const allies=deploymentTeam(game,{...draft,selectedIds:[]},city,defense);
  const bonds=group=>teamBonds([...group,...allies],defense);
  const current=bonds(party);
  const incoming=g=>party.includes(g)?party:[...party,g];
  const friends=g=>bonds(incoming(g)).filter(b=>b.names.includes(g.name));
  const canToggle=id=>rows.get(id)?.available && (ids.includes(id)||ids.length<limit);
  const position=defense?'核心':'主帅';
  const flag=defense?'核':'帅';
  const promote=defense?'改派核心':'更换主帅';
  const face=(g,isChief=party[0]===g)=>officerFace(g,portrait,isChief?flag:'');
  const identity=(g,link=false)=>`<span class="march-name"><strong class="officer-roster-name">${esc(g.name)}</strong>${officerLevel(g.level)}
    ${rollArmy(g,armyLabel)}<span class="roll-role">${link?chain:''}${roleOf(g)}</span></span>`;
  function line({general:g,available,reason}){
    const chosen=party.includes(g);
    const selectable=canToggle(g.id);
    const link=selectable && !chosen && friends(g).length>0;
    return `<div class="roll-warrior${chosen?' chosen':''}${available?'':' blocked'}">
      <button type="button" class="roll-look" data-action="lineup" data-page="peek" data-id="${esc(g.id)}" aria-haspopup="dialog" aria-label="查看${esc(g.name)}的天赋">${face(g)}</button>
      <button type="button" class="march-officer" data-action="${defense?'choose-defender':'choose-general'}" data-id="${esc(g.id)}" aria-pressed="${chosen}" ${selectable?'':'disabled'}>
        <span>${identity(g,link)}${available?rollStats(game,g):`<small class="roll-blocked">${esc(reason||'当前无法出征')}</small>`}</span>
        ${!available?'':`<i aria-hidden="true">${chosen?'✓':''}</i>`}
      </button></div>`;
  }
  function list(){
    const blocked=ranked.filter(r=>!r.available);
    const clear=!defense && (draft.cleared||ids.length>1)?
      `<button data-action="march-clear">${draft.cleared?'撤销清空':'清空已选'}</button>`:'';
    const title=defense?'可守城':'可出征';
    return `<div class="march-roster" role="group" aria-label="${title}武将">
      <div class="roll-tools"><strong>${title} ${people.length} 将</strong>${clear||sorter.button()}</div>
      ${sorter.order(people).map(g=>line(rows.get(g.id))).join('')}
      ${blocked.length?`<details ${people.length?'':'open'}><summary>不可出征 ${blocked.length} 将</summary>${blocked.map(line).join('')}</details>`:''}</div>`;
  }
  function dock(food){
    if(!party.length)return `<div class="expedition-summary roll-dock"><strong>已选 0/${limit}</strong><small>首位${defense?'守核心':'任主帅'}</small></div>`;
    const summary=defense?'已选 '+ids.length+' 将':'阵容 '+ids.length+'/'+limit;
    const details=`<strong>${summary}</strong><small>${position} ${esc(party[0].name)}</small>`;
    const entry=defense && party.length===1?`<div class="roll-party">${details}</div>`:
      `<button data-action="lineup" data-page="${defense?'chief':'squad'}" class="roll-party" aria-haspopup="dialog"
        aria-label="${defense?'改派核心':'查看阵容简评'}，${summary}，${position} ${esc(party[0].name)}">${details}</button>`;
    const links=current.length?`${chain}羁绊 ${current.length}`:'';
    const hint=links && (defense?`<button data-action="deployment-bonds" class="roll-prompt">${links}</button>`:
      `<small class="roll-bonds">${links}</small>`);
    return `<div class="expedition-summary roll-dock">${entry}${hint}
      <div class="roll-nums"><span>带兵 <b>${number(total(party))}</b></span><span>军粮 <b data-carried="food">${number(food)}</b></span></div></div>`;
  }
  function bondText(b,group){
    const names=[...group,...allies].filter(p=>b.names.includes(p.name)).map(p=>esc(p.name));
    return `<div class="roll-match"><strong>${chain}${b.title}</strong>　<small>${names.join('、')}</small><p>${b.rule}</p></div>`;
  }
  function squad(){
    const team=[...party,...allies];
    const target=game.city(draft.targetId);
    const intel=target.owner && game.currentCityIntel(target);
    const troops=total(team);
    const roles=team.map(battleRole);
    const guard=roles.includes('护卫'),medic=roles.includes('医者');
    const assessment=team.length===1?'孤军出战，无人接应':
      guard && medic?'护卫与救援齐备':guard?'有护卫，缺少救援':medic?'有救援，缺少护卫':'缺少护卫与救援，宜集中兵力';
    const strength=!target.owner?'目标为无主城':!intel?'敌情未明':
      (troops>intel.totalTroops?'兵力占优':troops<intel.totalTroops?'兵力居劣':'兵力相当')+'，敌军 '+number(intel.totalTroops)+' 兵';
    const bondsText=current.length?`<p>可用羁绊　${current.map(b=>esc(b.title)).join('、')}</p>`:'';
    return {title:'阵容简评',body:note(assessment)+
      `<p>${allies.length?'合围共':'我军 '}${number(troops)} 兵 · ${strength}</p>${bondsText}`};
  }
  function peek(g){
    const on=party.includes(g);
    const row=rows.get(g.id);
    const group=incoming(g);
    const hints=canToggle(g.id)?friends(g).map(b=>bondText(b,group)).join('')+support(g,group).map(t=>note(esc(t))).join(''):'';
    const kit=(g.equipment||[]).map(t=>`<span>${itemPicture(t.name)}${esc(t.name)}</span>`).join('');
    const body=`<div class="roll-bio">${face(g)}<div>
      <div class="march-name"><strong>${esc(g.name)}</strong>${officerLevel(g.level)} ${party[0]===g?position:''}</div>
      <span>兵种 ${esc(armyTitle(g))}　定位 <strong>${roleOf(g)}</strong></span>${rollStats(game,g)}</div></div>
      ${kit?`<div class="roll-kit">${kit}</div>`:''}
      ${hints?`<h3>${on?'本阵配合':'入阵后可配合'}</h3>${hints}`:''}
      <h3>用兵与天赋</h3>${talents(g)}${row.available?'':note(esc(row.reason))}`;
    if(draft.reviewOpen)return {title:'武将速览',body,footer:button('back','返回核对','primary')};
    return {title:'武将速览',body,footer:button('back','返回')+(canToggle(g.id)?
      button('pick',on?'移出阵容':defense?'选入守军':'选入阵容','primary',g.id):'')};
  }
  function chief({choice}){
    const picked=party.find(p=>p.id===choice);
    const tip=defense?'首位守核心，其他人保留队内顺序。':
      allies.length?'各路主帅均失能才判出征失败。':'主帅失能则出征失败。原主帅将留在队中。';
    const body=`${note(tip)}${party.map(g=>button('radio',face(g)+
      `<span>${identity(g)}${rollStats(game,g)}</span><i aria-hidden="true"></i>`,'roll-radio',g.id,`aria-pressed="${g===picked}"`)).join('')}`;
    const preview=picked?`<div class="roll-change">${esc(picked.name)} · ${esc(officerTalents(picked).advice)}</div>`:'';
    return {title:promote,body,footer:preview+button('back','取消')+
      button('confirm',defense?'改派核心':'任为主帅','primary','',!picked||picked===party[0]?'disabled':'')};
  }
  function open(app,key,id){
    const show=page=>{
      switch(page.key){
        case 'squad':return squad();
        case 'peek':return peek(rows.get(page.id).general);
        default:return chief(page);
      }
    };
    openRollSheet(app,{key,id},show,(action,value,page,nav)=>{
      if(action==='radio'){page.choice=value;return nav.refresh()}
      if(action==='pick'){
        if(!canToggle(value))return;
        nav.close();
        return commit(ids.includes(value)?ids.filter(v=>v!==value):[...ids,value],value);
      }
      if(action==='confirm' && ids.includes(page.choice)){
        nav.close();
        return commit([page.choice,...ids.filter(v=>v!==page.choice)],page.choice);
      }
    });
  }
  return {sorter,list,dock,open};
}
