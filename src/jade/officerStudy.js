import {nodes,studyLabel,studyPreview,studyLock,studyRoster,bulkEligible,recommend,missingStudies} from '../game/OfficerStudy.js';

const roles={drive:'进攻',bastion:'防御',insight:'计谋',harvest:'内政',eloquence:'交涉',
  initiative:'战意',bulwark:'独守',frugal:'计谋',benevolent:'民忠',detect:'追查'};

export function studyEntry(g){
  const summary=Object.entries(nodes).map(([key,{level,name}])=>{
    const chosen=g.studies?.[key];
    return chosen?studyLabel(key,chosen.id):g.level>=level?'待'+name:level+' 级'+name;
  });
  return `<button class="study-entry" data-action="study-open"><strong>武将培养</strong>
    <span>${summary.join(' · ')}　›</span></button>`;
}

export function studyDraft(game,g,cityId,origin){
  const current=Object.fromEntries(Object.entries(g.studies||{}).map(([key,v])=>[key,v.id]));
  const suggestion=recommend(g);
  // Focus officers see the recommendation but start with no provisional choice.
  const automatic=g.focus?[]:missingStudies(g).filter(key=>!studyLock(game,g,key));
  for(const key of automatic)current[key]=suggestion[key];
  return {id:g.id,cityId,origin,choices:current,automatic};
}

function suggestions(g,{choices,automatic}){
  // A prefilled foundation is not a decision to abandon a civil specialty.
  return recommend(g,{
    foundation:automatic.includes('foundation')?undefined:choices.foundation,
    mastery:automatic.includes('mastery')?undefined:choices.mastery
  });
}

export function editStudyDraft(game,g,draft,key,id){
  const lock=studyLock(game,g,key);
  if(lock)throw Error(lock);
  if(!Object.hasOwn(nodes[key].choices,id))throw Error('修习项目无效');
  const {choices}=draft;
  if(choices[key]!==id)choices[key]=id;
  else if(g.studies?.[key])choices[key]=g.studies[key].id;
  else delete choices[key];
  // Also remember an explicit deselection when earlier choices change.
  draft.automatic=draft.automatic.filter(k=>k!==key);
  const next=suggestions(g,draft);
  for(const k of draft.automatic)choices[k]=next[k];
}

export function officerStudySheet(game,draft,{commandSheet,generalPortrait,safe,backLabel}){
  const {cityId,id,choices,origin}=draft;
  const city=game.city(cityId),g=city.generals.find(p=>p.id===id);
  const suggested=suggestions(g,draft);
  const {changes,before,after,returned}=studyPreview(game,g,choices);
  const deltas=Object.keys(before).filter(k=>before[k]!==after[k]).map(k=>
    `<span>${k} ${before[k]} → <b>${after[k]}</b></span>`).join('');
  const blocks=Object.entries(nodes).map(([key,{name,level,choices:options}])=>{
    const lock=studyLock(game,g,key);
    const chosen=choices[key],old=g.studies?.[key]?.id;
    const badge=old?'现习 '+studyLabel(key,old):lock||'未选';
    const buttons=Object.keys(options).map(option=>{
      const label=key==='foundation'?options[option][1]:options[option][0];
      return `<button data-action="study-choice" data-key="${key}" data-id="${option}"
        aria-pressed="${option===chosen}" ${lock?'disabled':''}>${label}
        <small>${suggested[key]===option?'推荐':key==='foundation'?'+3':roles[option]}</small></button>`;
    }).join('');
    const description=key==='foundation'?(chosen?options[chosen][2]+' · '+studyLabel(key,chosen):'任选一项属性提升 3 点。'):
      chosen?options[chosen][1]:key==='potential'?'五选一，可与精修自由搭配。':'精修可习得一项特性，行军作战或治理城池各有所长。';
    const caption=lock && old?badge+' · '+lock:
      chosen && chosen!==old ? (old?studyLabel(key,old)+' → ':'待定 · ')+studyLabel(key,chosen) : badge;
    return `<section class="lesson-section" data-study="${key}"><header><strong>${level} 级 · ${key==='potential'?'潜能突破':name}</strong><span>${caption}</span></header>
      <div class="study-paths">${buttons}</div>
      <p>${description}</p>
      ${key!=='foundation' && lock?`<details><summary>查看全部${key==='potential'?'潜能':'特性'}</summary>${Object.values(options).map(([label,text])=>`<p><b>${label}</b>　${text}</p>`).join('')}</details>`:''}</section>`;
  }).join('');
  const body=`<div class="study lesson">
    <div class="lesson-name">${generalPortrait(g)}<div><strong>${safe(g.name)}</strong>　LV.${g.level}
      <p>${g.focus?'重点培养 · 亲自选择':'可调整推荐方案'}　${safe(city.name)}</p></div></div>
    ${blocks}
    ${changes.length?`<div class="lesson-preview" role="status"><strong>${changes.join(' · ')}</strong>
      ${deltas?`<div>${deltas}</div>`:''}
      ${returned?`<p>超出上限的 ${returned} 兵将退回${safe(city.name)}后备。</p>`:''}</div>`:''}
    <p>每项每月可选一次，不占令。请在接令前改选，原效果随之替换。</p>
  </div>`;
  const primary=`<button class="button primary" data-action="study-confirm" ${changes.length?'':'disabled'}>确认培养</button>`;
  return commandSheet(city,'武将培养',body,{group:'lesson',subtitle:g.name+' · '+city.name,primary,
    backAction:'command-back',backLabel:backLabel || (origin==='academy'?'返回名册':'返回武将')});
}

export function academySheet(game,city,selected,{commandSheet,generalPortrait,safe,studyCity,backLabel}){
  const rows=studyRoster(game).filter(row=>studyCity==null || row.city.id===studyCity);
  const eligible=rows.filter(bulkEligible);
  const count=eligible.filter(row=>selected.includes(row.token)).length;
  const items=rows.map(({g,city,choices,locked,token})=>{
    const text=Object.entries(choices).map(([k,id])=>studyLabel(k,id)).join(' · ');
    const checked=selected.includes(token);
    return `<div class="academy-row">
      <button data-action="study-open" data-id="${safe(g.id)}" data-city="${city.id}" ${locked?'disabled':''}>
        ${generalPortrait(g)}
        <span><strong>${safe(g.name)}</strong>　${safe(city.name)} · LV.${g.level}
        <small>${locked||text}　${locked?'':'›'}</small></span>
      </button>
      ${locked?'':g.focus?`<button data-action="study-open" data-id="${safe(g.id)}" data-city="${city.id}" class="focus-study">亲选</button>`:
        `<button data-action="study-toggle" data-id="${safe(g.id)}" aria-label="为${safe(g.name)}采用推荐" aria-pressed="${checked}"><i></i></button>`}
    </div>`;
  }).join('');
  const body=`<div class="academy">
    <p>仅补选空缺，保留原有选择。点武将可调整，重点将须亲选。</p>
    ${eligible.length?`<header><strong>推荐 ${eligible.length} 将</strong>
      <button data-action="study-all">${count===eligible.length?'取消全选':'全选推荐'}</button></header>`:''}
    ${items||'<p class="command-empty">暂无待培养武将。5 级立志，15 级精修，25 级突破。</p>'}
  </div>`;
  const primary=eligible.length?`<button class="button primary" data-action="study-apply" ${count?'':'disabled'}>按推荐培养 ${count} 将</button>`:'';
  return commandSheet(city,studyCity==null?'全军培养':'武将培养',body,{group:'academy',subtitle:(studyCity==null?game.player:city.name)+' · 待培养 '+rows.length+' 将',
    backAction:'command-back',backLabel,primary});
}
