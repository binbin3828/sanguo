import { teamBonds } from '../game/OfficerBonds.js';
import { officerTalents } from '../game/OfficerPaths.js';
import { fieldPath, liveTraitText, roleOf, traitsFor } from '../game/OfficerTraits.js';
import { activeBranch, armyTitle, branches, normalizeArmy } from '../game/ArmyBranches.js';
import { marchTerrain } from '../game/MarchTerrain.js';
import { deploymentTeam } from './officerLegacy.js';
import { officerLevel } from './officerLevel.js';
import { itemPicture } from './art.js';
import { esc, number, officerFace, rollArmy, rollStats, shortIdentity, officerFinder, matchesOfficer,
  openRollSheet, sheetButton as button } from './officerList.js';

const chain='<svg class="roll-chain" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/></svg>';
const total=party=>party.reduce((sum,g)=>sum+g.troops,0);
const has=(g,id)=>traitsFor(g).some(t=>t.id===id);
const note=text=>`<div class="roll-note">${text}</div>`;
const traitIcons={突击:0,坚守:1,护卫:1,策应:3,医者:4,军师:5,finish:6,snipe:8,aim:8,brawl:7,flank:2};
const pathIcons={vanguard:2,command:1,civil:4,strategy:5,envoy:3};
const dormant='以实战站位和武将状态为准。距离按上下左右计算，同类护持只取最高一项。';
// Per-draft UI state must never become part of a saved defensive deployment.
const queries=new WeakMap();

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

export function deploymentView({game,city,draft,ranked,defense=false,limit,portrait,armyLabel,foodFor,commit}) {
  if(!queries.has(draft))queries.set(draft,{});
  const query=queries.get(draft);
  const people=ranked.filter(r=>r.available).map(r=>r.general);
  const rows=new Map(ranked.map(r=>[r.general.id,r]));
  const ids=draft.selectedIds;
  const party=ids.map(id=>rows.get(id)?.general).filter(Boolean);
  const allies=deploymentTeam(game,{...draft,selectedIds:[]},city,defense);
  const bonds=group=>teamBonds([...group,...allies],defense);
  const current=bonds(party);
  const incoming=g=>party.includes(g)?party:[...party,g];
  const friends=g=>bonds(incoming(g)).filter(b=>b.names.includes(g.name));
  const full=ids.length>=limit;
  const position=defense?'核心':'主帅';
  const flag=defense?'核':'帅';
  const promote=defense?'改派核心':'更换主帅';
  const finder=officerFinder(game,people,query,defense);
  const route=defense?null:marchTerrain(city,game.city(draft.targetId));
  const face=(g,isChief=party[0]===g)=>officerFace(g,portrait,isChief?flag:'');
  const identity=(g,link=false)=>`<span class="march-name"><strong class="officer-roster-name">${esc(g.name)}</strong>${officerLevel(g.level)}
    ${rollArmy(g,armyLabel)}<span class="roll-role">${link?chain:''}${roleOf(g)}</span></span>`;
  const free=people.filter(g=>!party.includes(g));
  const choices={
    找同袍: free.filter(g=>friends(g).length),
    能护主: free.filter(g=>has(g,'escort')),
    找弓兵: free.filter(g=>g.armsType==='弓兵'),
    找掩护: free.filter(g=>traitsFor(g).some(t=>t.kind==='cover' &&
      (t.id!=='formation'||party.some(p=>p.armsType!==g.armsType)))||fieldPath(g)==='command'||activeBranch(g)==='guard'),
    找救援: free.filter(g=>traitsFor(g).some(t=>t.role==='医者')||fieldPath(g)==='civil'),
    擅山林: free.filter(g=>has(g,'ambush')||has(g,'ridge')),
    找水军: free.filter(g=>normalizeArmy(g.armsType)==='水军'),
    守要地: free.filter(g=>has(g,'post')||roleOf(g)==='坚守')
  };
  const available=Object.keys(choices).filter(k=>choices[k].length);
  const visible=finder.filter(people);
  function line({general:g,available,reason}){
    const chosen=party.includes(g);
    const swap=available && full && !chosen;
    const link=available && !chosen && friends(g).length>0;
    return `<div class="roll-warrior${chosen?' chosen':''}${available?'':' blocked'}">
      <button type="button" class="roll-look" data-action="lineup" data-page="peek" data-id="${esc(g.id)}" aria-haspopup="dialog" aria-label="查看${esc(g.name)}的天赋">${face(g)}</button>
      <button type="button" class="march-officer" data-action="${defense?'choose-defender':'choose-general'}" data-id="${esc(g.id)}" aria-pressed="${chosen}" ${available?'':'disabled'}>
        <span>${identity(g,link)}${available?rollStats(game,g):`<small class="roll-blocked">${esc(reason||'当前无法出征')}</small>`}</span>
        ${!available?'':swap?'<em>换入</em>':`<i aria-hidden="true">${chosen?'✓':''}</i>`}
      </button></div>`;
  }
  function list(){
    const blocked=ranked.filter(r=>!r.available&&matchesOfficer(r.general,query));
    const clear=!defense && (draft.cleared||ids.length>1)?
      `<button data-action="march-clear">${draft.cleared?'撤销清空':finder.active?'清空全队':'清空已选'}</button>`:'';
    const title=defense?'可守城':'可出征';
    return `<div class="march-roster" role="group" aria-label="${title}武将">
      ${finder.controls(title,visible.length,clear)}
      ${visible.map(g=>line(rows.get(g.id))).join('')||(finder.active?finder.empty:'')}
      ${blocked.length?`<details ${visible.length?'':'open'}><summary>不可出征 ${blocked.length} 将</summary>${blocked.map(line).join('')}</details>`:''}</div>`;
  }
  function suggestion(){
    let k,label;
    if(choices.找同袍.length)[k,label]=['找同袍',choices.找同袍.length+' 人可配'];
    else if(defense && choices.守要地.length)[k,label]=['守要地','核心要地'];
    else if(route?.mountain>8&&choices.找弓兵.length&&!party.some(g=>g.armsType==='弓兵'))[k,label]=['找弓兵','山地多'];
    else if(route?.water>15&&choices.找水军.length&&!party.some(g=>normalizeArmy(g.armsType)==='水军'))[k,label]=['找水军','水路多'];
    else if(choices.找掩护.length)[k,label]=['找掩护','相邻互保'];
    else if(choices.找救援.length)[k,label]=['找救援','后援'];
    if(current.length)return `<button data-action="deployment-bonds" class="roll-prompt"><small>${chain}同袍</small><b>羁绊 ${current.length}</b></button>`;
    return k?`<button class="roll-prompt" data-action="lineup" data-page="options" data-id="${k}"><small>${label}</small><b>${k}</b></button>`:'';
  }
  function dock(food){
    return `<div class="expedition-summary roll-dock">${party.length?
      `<button data-action="lineup" data-page="squad" class="roll-party" aria-haspopup="dialog"><strong>${defense?'已选 '+ids.length+' 将':'阵容 '+ids.length+'/'+limit} ⌃</strong><small>${position} ${esc(party[0].name)}</small></button>
        ${suggestion()}<div class="roll-nums"><span>带兵 <b>${number(total(party))}</b></span><span>军粮 <b data-carried="food">${number(food)}</b></span></div>`:
      `<strong>已选 0/${limit}</strong><small>首位${defense?'守核心':'任主帅'}</small>`}</div>`;
  }
  function bondText(b,group){
    const names=[...group,...allies].filter(p=>b.names.includes(p.name)).map(p=>esc(p.name));
    return `<div class="roll-match"><strong>${chain}${b.title}</strong>　<small>${names.join('、')}</small><p>${b.rule}</p></div>`;
  }
  function tryPair(group,subject=group[0]){
    // In an officer's own preview, keep the pairing specific to that officer.
    const guard=group.find(g=>g!==group[0] && (subject===group[0] || g===subject) && has(g,'escort'));
    return guard?button('trial','试站位 · '+esc(group[0].name)+'与'+esc(guard.name),'roll-wide',guard.id):'';
  }
  function squad(){
    const links=[...current.map(b=>bondText(b,party)),...party.flatMap(g=>support(g,party).map(t=>
      `<div class="roll-match"><strong>${esc(g.name)}</strong><p>${esc(t)}</p></div>`))];
    const body=`<div class="roll-between"><strong>已选 ${party.length}/${limit}　带兵 ${number(total(party))}</strong>
      ${button('chief',promote,'','',party.length<2?'disabled':'')}</div>
      <div class="roll-squad">${party.map(g=>button('peek',face(g)+`<strong>${esc(g.name)}</strong>${officerLevel(g.level)}<small>${roleOf(g)}</small>`,'roll-slot',g.id)).join('')}</div>
      ${links.length?`<h3>本阵配合</h3>${allies.length?'<small>含同月合围部队</small>':''}${links[0]}${tryPair(party)}
        ${links.length>1?`<details><summary>查看全部 ${links.length} 项</summary>${links.slice(1).join('')}</details>`:''}<small>${dormant}</small>`:''}
      ${available.length?`<h3>可用人选</h3><div class="roll-options">${available.map(k=>button('options',k+' '+choices[k].length,'',k)).join('')}</div>`:''}`;
    return {title:'阵容',body,footer:button('back','返回选将','primary')};
  }
  function peek(g){
    const on=party.includes(g);
    const row=rows.get(g.id);
    const group=incoming(g);
    const hints=friends(g).map(b=>bondText(b,group)).join('')+support(g,group).map(t=>note(esc(t))).join('');
    const trialButton=row.available?tryPair(group,g):'';
    const kit=(g.equipment||[]).map(t=>`<span>${itemPicture(t.name)}${esc(t.name)}</span>`).join('');
    const body=`<div class="roll-bio">${face(g)}<div>
      <div class="march-name"><strong>${esc(g.name)}</strong>${officerLevel(g.level)} ${party[0]===g?position:''}</div>
      <span>兵种 ${esc(armyTitle(g))}　定位 <strong>${roleOf(g)}</strong></span>${rollStats(game,g)}</div></div>
      ${kit?`<div class="roll-kit">${kit}</div>`:''}
      ${hints||trialButton?`<h3>${on?'本阵配合':full?'替换前的潜在配合':'入阵后可配合'}</h3>${hints}${trialButton}`:''}
      <h3>用兵与天赋</h3>${talents(g)}${row.available?'':note(esc(row.reason))}`;
    if(draft.reviewOpen)return {title:'武将速览',body,footer:button('back','返回核对','primary')};
    return {title:'武将速览',body,footer:button('back','返回')+(row.available?
      button('pick',on?'移出阵容':full?'选择换入':defense?'选入守军':'选入阵容','primary',g.id):'')};
  }
  function options(k){
    const explain=g=>{
      if(k==='找同袍')return friends(g).map(b=>b.title+' · '+[...party,...allies].filter(p=>b.names.includes(p.name)).map(p=>p.name).join('、')).join('，');
      if(k==='能护主'||k==='找掩护')return support(g,incoming(g))[0];
      const traits=traitsFor(g);
      const relevant={找弓兵:['snipe','aim'],找水军:['landing','hull'],守要地:['post'],擅山林:['ambush','ridge']};
      const match=traits.find(t=>k==='找救援'?t.role==='医者':relevant[k]?.includes(t.id));
      if(!match&&k==='找救援'&&fieldPath(g)==='civil')return officerTalents(g).ability.join(' · ');
      const t=match||traits[0];
      return t?t.name+' · '+liveTraitText(t,g):officerTalents(g).advice;
    };
    return {title:k,body:'<small>点头像看天赋，点姓名'+(full?'选择换入':'选入阵容')+'</small>'+
      choices[k].map(g=>`<div class="roll-candidate">${button('peek',face(g),'roll-look',g.id,`aria-label="查看${esc(g.name)}天赋"`)}
        ${button('pick',identity(g)+`<small>${esc(explain(g)||officerTalents(g).advice)}</small><b>${full?'换入':'选入'}</b>`,'roll-add',g.id)}</div>`).join('')};
  }
  function chief({key,id,choice}){
    const swap=key==='swap';
    const next=rows.get(id)?.general;
    const picked=party.find(p=>p.id===choice);
    const tip=swap?`已满 ${limit} 将，请选择离队武将。`:defense?'首位守核心，其他人保留队内顺序。':
      allies.length?'各路主帅均失能才判出征失败。':'主帅失能则出征失败。原主帅将留在队中。';
    const body=`${swap?shortIdentity(next):''}${note(tip)}${party.map(g=>button('radio',face(g)+
      `<span>${identity(g)}${rollStats(game,g)}</span><i aria-hidden="true"></i>`,'roll-radio',g.id,`aria-pressed="${g===picked}"`)).join('')}`;
    let preview='';
    if(swap&&picked){
      const after=party.map(p=>p===picked?next:p);
      const links=bonds(after);
      const gain=links.filter(b=>!current.includes(b)).map(b=>b.title);
      const loss=current.filter(b=>!links.includes(b)).map(b=>b.title);
      preview=`<div class="roll-change">${shortIdentity(picked)} → ${shortIdentity(next)}
        ${picked===party[0]?`<b>新${position} ${esc(next.name)}</b>`:''}
        <div><span>兵 ${number(total(party))} → ${number(total(after))}</span>　<span>粮 ${number(foodFor(ids))} → ${number(foodFor(after.map(g=>g.id)))}</span></div>
        ${loss.length?`<em>失去 ${loss.join('、')}</em>`:''} ${gain.length?'新增 '+gain.join('、'):loss.length?'':'羁绊不变'}</div>`;
    }else if(picked)preview=`<div class="roll-change">${esc(picked.name)} · ${esc(officerTalents(picked).advice)}</div>`;
    return {title:swap?'换入'+esc(next.name):promote,body,footer:preview+button('back','取消')+
      button('confirm',swap?'确认替换':defense?'改派核心':'任为主帅','primary','',!picked||(!swap&&picked===party[0])?'disabled':'')};
  }
  function trial({id,distance=1}){
    const guard=rows.get(id).general,leader=party[0];
    const escort=traitsFor(guard).find(t=>t.id==='escort');
    const unit=g=>`<span class="roll-man">${face(g)}<strong>${esc(g.name)}</strong>${officerLevel(g.level)}</span>`;
    const cells=[1,2,3].map(n=>button('distance',n===distance?unit(guard):'·','',n,`aria-label="相距${n}格" aria-pressed="${n===distance}"`)).join('');
    const range={guards:1,guan:1,peach:1,tigers:2,xiahou:2,south:2,hefei:2,qiao:2,phoenix:3,jade:3};
    const condition=(name,max,rule)=>`<div class="roll-match"><strong>${name}</strong>　<small>${distance<=max?'距离符合':'超出距离'}</small><p>${rule}</p></div>`;
    return {title:'试站位',body:`<div class="roll-field">${unit(leader)}${cells}</div><div class="roll-options">${['相邻一格','相距两格','相距三格'].map((v,i)=>
      button('distance',v,'',i+1,`aria-pressed="${distance===i+1}"`)).join('')}</div>`+
      condition(escort.name,1,liveTraitText(escort,guard))+
      teamBonds([leader,guard],defense).filter(b=>range[b.id]).map(b=>condition(b.title,range[b.id],b.rule)).join('')+
      note('仅预览距离条件。'+dormant)};
  }
  function open(app,key,id){
    const show=page=>{
      switch(page.key){
        case 'squad':return squad();
        case 'peek':return peek(rows.get(page.id).general);
        case 'options':return options(page.id);
        case 'trial':return trial(page);
        default:return chief(page);
      }
    };
    openRollSheet(app,{key,id},show,(action,value,page,nav)=>{
      if(action==='radio'){page.choice=value;return nav.refresh()}
      if(action==='distance'){page.distance=Number(value);return nav.refresh()}
      if(action==='pick'){
        if(!rows.get(value)?.available)return;
        if(!ids.includes(value)&&full)return nav.push({key:'swap',id:value});
        nav.close();
        return commit(ids.includes(value)?ids.filter(v=>v!==value):[...ids,value],value);
      }
      if(action==='confirm'){
        const updated=page.key==='swap'?ids.map(v=>v===page.choice?page.id:v):
          [page.choice,...ids.filter(v=>v!==page.choice)];
        nav.close();
        return commit(updated,page.key==='swap'?page.id:page.choice);
      }
      nav.push({key:action,id:value});
    });
  }
  return {finder,list,dock,open,full};
}
