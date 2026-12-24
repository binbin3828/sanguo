import { journal } from './saga.js';
import { bindSwitchSwipe, switchArrow, taskBanner, taskReturn } from './page.js';
import {sortRoster} from './officerGrade.js';
import {officerSorter} from './officerList.js';
import { affiliation, cityFilters, citySequence, cityTasks, foodRisk, marchesTo, monthOpportunities, stationedOfficers, supplyOrigins, marchOrigins, taskChapters } from './campaignAgenda.js';
import { cityAtlasDetail } from './cityAtlas.js';
import { cityOrderBook } from './cityOrders.js';
import { campaignHint } from './orderStories.js';
import { automationSummary, edictIllustration } from './edicts.js';
import { governanceSettings, policies, isFront } from '../game/Governance.js';
import { monthWorldEvents, monthDisasters } from '../game/MonthAudience.js?v=jade';
import { CALAMITY_NAMES } from '../game/GameModel.js?v=20261212-chronicle';

const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fmt=n=>Number(n||0).toLocaleString('zh-CN');
const note=text=>`<p class="cp-note">${safe(text)}</p>`;
const heading=text=>`<h3 class="cp-heading">${safe(text)}</h3>`;
const empty=text=>`<p class="command-empty">${safe(text)}</p>`;
const key=(action,id)=>`data-action="${action}" data-id="${safe(id)}"`;
const link=(title,action,id,reason='',extra='')=>
  `<button class="cp-link" ${key(action,id)} ${extra} ${reason?'disabled':''}>${safe(title)}${reason?`<small>${safe(reason)}</small>`:''}</button>`;
const row=(label,text,action,id='',extra='',blocked='',classes='',cta='')=>
  `<button class="cp-entry ${classes}" ${key(action,id)} ${extra} ${blocked?'disabled':''}>
    <span><strong>${safe(label)}</strong><small>${safe(text)}</small>${blocked?`<em>${safe(blocked)}</em>`:''}</span>
    ${!blocked&&cta?`<b class="cp-action">${safe(cta)}</b>`:''}</button>`;
const tabs=(action,selected,items,label)=>`<nav class="cp-tabs" aria-label="${label}">${Object.entries(items)
  .map(([id,name])=>`<button ${key(action,id)} aria-pressed="${id===selected}">${safe(name)}</button>`).join('')}</nav>`;
const strip=entries=>`<dl class="cp-strip">${entries.map(([k,v])=>`<div><dt>${k}</dt><dd>${fmt(v)}</dd></div>`).join('')}</dl>`;
const disaster=city=>[CALAMITY_NAMES[city.calamity],city.famine && '饥荒'].filter(Boolean).join('、');
const sum=(list,get)=>list.reduce((n,item)=>n+get(item),0);
const historyTypes=new Set(['battle','守城','scout','出征','侦察']);

function citySwitcher(game,city,filter){
  if(city.owner!==game.player || game.ownedCities().length<2)return '';
  const list=citySequence(game,filter);
  const unavailable=list.length<2 && (!list.length || list.includes(city));
  const step=(dir,label)=>`<button ${key('step-city',dir)} aria-label="${label}" title="${label}" ${unavailable?'disabled':''}>
    ${switchArrow}</button>`;
  return `<nav class="cp-switch" data-filter="${safe(filter)}" aria-label="切换己方城池，当前${cityFilters[filter]}">
    ${step(-1,'上一城')}
    <button type="button" data-action="filter-city" aria-haspopup="dialog">换城</button>
    ${step(1,'下一城')}</nav>`;
}

export function bindCitySwipe(root){
  bindSwitchSwipe(root,target=>target.closest('[data-command-group="city"]:has(.cp-switch) .task-banner'),(direction,banner)=>{
    banner.closest('.strategy-command-sheet').querySelector(`.cp-switch button[data-id="${direction}"]`)?.click();
  });
}

export function cityPicker(summary,cities,selected,describe,filters=''){
  const choices=cities.map(c=>{
    const {detail,hints}=describe(c);
    return `<button class="ink-key" ${key('switch-city',c.id)} aria-pressed="${selected===c.id}">
       <strong>${safe(c.name)}</strong><small>${safe(detail)}</small>
       ${hints.length?`<span class="city-hints">${hints.map(text=>`<span>${safe(text)}</span>`).join('')}</span>`:''}
     </button>`;
  });
  return `<dialog class="world-map-dialog" data-panel="filters" aria-labelledby="world-panel-title">
    <header><h2 id="world-panel-title">切换城池</h2><span>${safe(summary)}</span></header>
    <div class="world-panel-content">${filters}
      <div class="city-choices">${choices.join('') || empty('当前筛选已无匹配城池，请切换到己城。')}</div>
    </div>
    <button class="ink-key" data-action="close-map-panel">取消换城</button></dialog>`;
}

export function cityFilterPanel(game,filter,selected,summary){
  const cities=game.ownedCities();
  const counts=new Map(cities.map(c=>[c,cityTasks(game,c).counts]));
  const groups={tasks:[],cities:[]};
  const list=id=>citySequence(game,id,c=>counts.get(c));
  for(const [id,name] of Object.entries(cityFilters)){
    const size=list(id).length;
    const task=Object.hasOwn(taskChapters,id);
    groups[task?'tasks':'cities'].push(`<button ${key('filter-select',id)} aria-pressed="${filter===id}" ${size?'':'disabled'}>${name} <b>${size}</b></button>`);
  }
  const filters=`<div class="city-filter-options">
      <h3 class="filter-title">按事项换城<small>数字为城数</small></h3>
      <div class="cp-filters by-task">${groups.tasks.join('')}</div>
      <div class="cp-filters">${groups.cities.join('')}</div>
    </div>`;
  return cityPicker(summary,list(filter),selected,c=>({
    detail:`${isFront(game,c)?'前线':'后方'} · ${game.availableCount(c.id)} 将待命`,
    hints:Object.entries(counts.get(c)).filter(([,n])=>n).map(([key,n])=>
      cityFilters[key]+(key==='distribution'?'':n))
  }),filters);
}

function roster(game,city,ui,view){
  const {officerRoster,officerRow}=view;
  const filter=ui.officerFilter;
  const all=stationedOfficers(game,city);
  const away=game.generals(city.id).length-all.length;
  const captives=city.generals.filter(g=>g.status==='captive');
  const prisoners=filter==='captives';
  const shown=prisoners?captives:all;
  const ready=new Set(game.availableGenerals(city.id));
  const sorter=officerSorter(game,ui.rosterQuery);
  const sorted=sorter.order(sortRoster(game,shown));
  const people=sorted.map(person=>officerRow(game,person,{
    action:prisoners?undefined:'view-general',
    duty:prisoners||ready.has(person)?'':game.orderFor(person.id)?'已接令':city.acted?'不可接令':'体力不足'
  })).join('');
  const groups=tabs('officer-filter',filter,{all:'驻将 '+all.length,captives:'俘虏 '+captives.length},'本城武将');
  const marching=!prisoners && away ? note(`出征中 ${away} 将`) : '';
  return `<div class="cp-roster-tools">${groups}${sorter.button(shown.length<2)}</div>`+marching+
    (officerRoster(people,prisoners?'在押俘虏':'驻城武将',{hideHeading:true})||
      empty(prisoners?'本城暂无俘虏。':'本城暂无驻将。'));
}

function policy(game,city){
  const d=governanceSettings(city);
  const parts=[d.paused?'本月暂停':d.enabled?policies[d.policy]?.[0]:'内政手动',
    d.recruit?'委任募兵':'募兵亲理',d.replenish==='off'?'补兵关闭':'自动补兵',
    d.routeId!=null && '运粮至'+game.city(d.routeId)?.name];
  const status=automationSummary(city);
  const label=status.policy || (status.state==='off'?'未托管':status.tag);
  return `<details class="cp-governance">
    <summary class="cp-governor">
      <span>太守 <strong>${safe(city.governor||'暂无')}</strong></span>
      <span class="cp-policy-mark" data-state="${status.state}">${safe(label)}</span>
      ${safe(disaster(city)|| (isFront(game,city)?'前线':'后方'))}
    </summary>
    <p class="cp-note">${safe(parts.filter(Boolean).join(' · '))}</p>
  </details>`;
}

export function marchAction(game,city,executorReason){
  const relation=affiliation(game,city);
  const sources=marchOrigins(game,city,executorReason);
  const reason=['同盟','停战'].includes(relation)?relation+'中，须先解约':
    marchesTo(game,city).some(o=>o.invited)?'已有邀军令':!sources.length?'没有相邻己城':'';
  return link('选择出发城','march-origins',city.id,reason);
}

const intelDate=(game,city,intel)=>game.currentCityIntel(city)?'本月侦报':`${intel.year} 年 ${intel.month} 月旧报`;

export function intelLabel(game,city){
  const intel=game.cityIntel(city);
  if(!intel)return '兵力未知';
  return intelDate(game,city,intel)+' · '+fmt(intel.totalTroops)+' 兵';
}

function cityFile(game,city,ui,view){
  const {officerFilter:filter}=ui;
  const {commandSheet,cityDevelopment,officerRow,officerRoster}=view;
  const own=city.owner===game.player;
  const intel=own?null:game.cityIntel(city);
  const sections={overview:'概况',officers:'武将',atlas:'特色'};
  const tab=Object.hasOwn(sections,ui.cityTab)?ui.cityTab:'overview';
  const pane=tabs('city-tab',tab,sections,'城池详情');
  let body='';
  if(tab==='atlas'){
    body=cityAtlasDetail(game,city);
  }else if(!own){
    if(!intel)body=empty('尚未侦察，兵力未知。可回地图侦察此城。');
    else if(tab==='officers'){
      body=note(intelLabel(game,city))+
        (officerRoster((intel.defenders||[]).map(p=>officerRow(game,p,{scouted:true})).join(''),'驻城武将',{hint:'按侦察时名单'})||empty('侦察时无驻将。'));
    }else{
      body=`<div class="cp-governor"><span>太守 <strong>${safe(intel.governor||'暂无')}</strong></span>${safe(intelDate(game,city,intel))}</div>`+
        strip([['守军',intel.totalTroops],['后备兵',intel.troops],['粮草',intel.food],['金钱',intel.money]])+cityDevelopment(intel);
    }
  }else if(tab==='officers')body=roster(game,city,ui,view);
  else{
    const {harvest,upkeep,forecast}=game.nextFoodLedger(city);
    const tax=game.quarterlyTax(city);
    body=policy(game,city)+
      strip([['总兵力',game.totalTroops(city)],['后备兵',city.troops],['粮草',city.food],['金钱',city.money]])+
      cityDevelopment(city)+heading('下月收支')+
      `<div class="cp-entry"><span><strong>预计余粮 ${fmt(forecast)} · 城金 ${fmt(city.money+tax)}</strong>
        <small>收粮 +${fmt(harvest)}　驻军 −${fmt(upkeep)}　商税 +${fmt(tax)}</small></span></div>`;
  }
  const filterName=ui.cityFilter==='owned'?'':cityFilters[ui.cityFilter]+' · ';
  const caption=own?`${filterName}${game.availableCount(city.id)} 将待命`:
    city.owner?`${city.owner} · ${affiliation(game,city)}`:'无主城';
  const banner=taskBanner(city.name,'',`<div class="cp-city-name" aria-live="polite" aria-atomic="true">
    <strong>${safe(city.name)}</strong><small>${safe(caption)}</small>
  </div>`);
  return commandSheet(city,'城池详情',body,{
    group:'city',banner,
    tabs:pane,listKey:`city-${tab}-${filter}`,
    actions:taskReturn('locate-city','返回地图')+citySwitcher(game,city,ui.cityFilter)
  });
}

function talentList(game,ui,view){
  const {officerRoster,officerRow}=view;
  const groups=game.ownedCities().map(city=>({city,people:game.generals(city.id)}));
  const sorter=officerSorter(game,ui.rosterQuery);
  let count=0;
  const list=groups.map(({city,people})=>{
    const officers=sorter.order(sortRoster(game,people));
    count+=officers.length;
    return officerRoster(officers.map(g=>officerRow(game,g,{action:'view-general',data:{city:city.id}})).join(''),
      city.name,{count:officers.length+' 将',hint:''});
  }).join('');
  const moving=game.orders.filter(o=>!o.resolved && o.type==='move' && o.traveler?.owner===game.player);
  return `<div class="roll-tools"><strong>全军 ${count} 将</strong>${sorter.button(count<2)}</div>`+
    (list || empty('暂无驻城武将。'))+
    (moving.length?heading('调动途中')+moving.map(o=>note(o.personName+' → '+game.city(o.targetId).name)).join(''):'');
}

function worldOverview(game,city){
  const cities=game.ownedCities();
  const size=type=>game.cities.filter(c=>affiliation(game,c)===type).length;
  const idle=sum(cities,c=>game.availableCount(c.id));
  const tile=(label,hint,icon,action,id='',extra='')=>
    `<button ${key(action,id)} ${extra}>${edictIllustration(icon)}<strong>${label}</strong><small>${hint}</small></button>`;
  return `<section class="cp-world">
    ${strip([['占城',cities.length],['驻军',sum(cities,c=>game.totalTroops(c))],['粮草',sum(cities,c=>c.food)],['金钱',sum(cities,c=>c.money)]])}
    <p>同盟 ${size('同盟')}　停战 ${size('停战')}　敌城 ${size('敌城')}　无主 ${size('无主')}</p></section>`+
    `<nav class="cp-world-grid" aria-label="天下事务">`+
    tile('城池管理','太守 · 托管策略','realm','open-command','realm')+
    tile('武将管理',`${idle} 将待命`,'talents','open-command','talents')+
    tile('访贤问宝','打听 · 追查线索','discoveries','open-command','discoveries')+
    (game.state.diplomacy?tile('外交总览','诸侯 · 盟约来书','embassy','open-embassy'):'')+
    tile('城池特色','收益 · 地形道路','atlas','open-atlas','','data-city="'+city.id+'"')+
    tile('战役图鉴','战局 · 武将宝物','gallery','gallery59','','aria-haspopup="dialog"')+'</nav>'+
    heading('我方城池 · '+cities.length)+cities.map(c=>
      row(c.name,`待命 ${game.availableCount(c.id)} 将 · ${fmt(game.totalTroops(c))} 兵 · ${fmt(c.food)} 粮`,'inspect-city',c.id)).join('');
}

export function opportunityRows(tasks) {
  return tasks.map(t=>row(t.city.name+' · '+t.title,t.detail,'month-task',t.key,'','','',t.action)).join('');
}

export function agendaTitle(task){
  const {city,kind,letter,watch}=task;
  if(kind==='letter')return `${letter.from}来使 · ${letter.left===1?'本月到期':`余 ${letter.left} 月`}`;
  if(kind==='disaster')return `${city.name} · ${disaster(city)}`;
  return `${city.name} · `+(watch.shortage?`${watch.firstShortage} 月预计断粮`:`守粮约 ${watch.rounds} 回合`);
}

export function agendaAction(task){
  if(task.kind==='letter' && task.urgent)return '去答复';
  if(task.kind==='disaster' && task.steward)return '亲自安排';
  return {food:'去补粮',disaster:'去救灾',letter:'查看国书'}[task.kind];
}

export function agendaRows(game,agenda,{executorReason},compact=false){
  return agenda.map(task=>{
    const {kind,city,letter,watch}=task;
    const label=agendaTitle(task);
    const taskRow=(detail,action,id,extra='',blocked='',classes='')=>
      row(label,detail,action,id,extra,blocked,classes,agendaAction(task));
    if(kind==='letter')return taskRow(letter.title,'read-letter',letter.id);
    if(kind==='disaster'){
      const cost=game.rules.govern.money;
      const reason=city.money<cost?`需 ${cost} 金，现有 ${city.money} 金`:executorReason(game,city,'govern');
      if(task.steward){
        const rest=task.steward.stamina<game.rules.govern.stamina;
        const detail=rest?`托管将先宴请${task.steward.name}，再安排救灾`:`托管将派${task.steward.name}救灾`;
        return taskRow(detail,'govern-city',city.id,'',reason?'手动救灾受限 · '+reason:'');
      }
      return taskRow(`防灾救灾 · ${cost} 金 · ${game.rules.govern.stamina} 体力`,'govern-city',city.id,'',reason);
    }
    const detail=`${watch.isolated?'孤城 · ':''}缺 ${fmt(watch.gap)} 粮${watch.transit?' · 在途 '+fmt(watch.transit)+' 粮':''}`+
      (watch.uncertain && !watch.additional?' · 如数送达即可补足':'');
    if(compact)return taskRow(detail,'grain-ledger',city.id,'','',`month-grain${watch.isolated?' isolated-grain':''}`);
    const limit=game.exchangeLimit(city,'buy');
    const amount=Math.min(watch.gap,limit);
    const reason=limit?executorReason(game,city,'exchange'):'金币不足';
    return `<section class="cp-relief">${row(label,detail,'grain-ledger',city.id,'','','','查粮账')}
      <div class="cp-tools">${link('买粮'+(amount?' '+fmt(amount):''),'buy-grain',city.id,reason)}
      ${link('调运粮草','supply-origins',city.id,watch.isolated?'无相连己城':'')}</div></section>`;
  }).join('');
}

function intelligence(game,ui,agenda,view){
  const tab=ui.intelTab;
  const reports=game.reports.map((report,index)=>({report,index}));
  const archive=list=>list.length?`<ul class="story-archive">${list.map(({report,index})=>view.reportIndex(game,report,index)).join('')}</ul>`:empty('暂无记录。');
  if(tab==='tasks'){
    const urgent=agenda.filter(t=>t.urgent);
    const other=agenda.filter(t=>!t.urgent);
    const tasks=monthOpportunities(game,ui.cityId);
    if (!agenda.length && !tasks.length) return `<div class="cp-peace">${edictIllustration('pigeon')}
      <strong>本月暂无紧急事项。</strong>
      <span>军报查敌情与战况，政报看施政结果。<br>往月记录可在纪事中回看。</span></div>`;
    return (urgent.length?heading('紧急事项 · '+urgent.length)+agendaRows(game,urgent,view):empty('本月暂无紧急事项。'))+
      (other.length?heading('其他事项 · '+other.length)+agendaRows(game,other,view):'')+
      (tasks.length?heading('各城可办 · '+tasks.length)+opportunityRows(tasks):'');
  }
  if(tab==='history'){
    return journal(game.state.saga,safe,view.generalPortrait)+heading('月末纪事')+(game.worldHistory.slice(0,12).map((w,i)=>
      row(`${w.year} 年 ${w.month} 月`,`政令 ${w.reports?.length||0} · 天下 ${monthWorldEvents(w).length} · 灾情 ${monthDisasters(w,game.player).length}`,'open-world-report',i)).join('')||
      empty('月末结算后可在这里回看。'))+heading('政令留档')+archive(reports)+heading('近期纪要')+
      game.state.messages.map(m=>note(campaignHint(m))).join('');
  }
  if(tab==='civil')return heading('内政、人员、运输与交涉')+archive(reports.filter(({report:r})=>!historyTypes.has(r.type)));
  const known=game.cities.filter(c=>game.cityIntel(c));
  const movements=game.worldHistory.flatMap((world,index)=>monthWorldEvents(world)
    .filter(e=>['military','capture'].includes(e.type)).map(e=>row(`${world.year} 年 ${world.month} 月`,e.text,'open-world-report',index)));
  return heading('已知城防')+(known.map(c=>row(`${c.name} · ${c.owner||'无主'}`,intelLabel(game,c),'inspect-city',c.id)).join('')||empty('侦察后可查阅各城兵力。'))+
    heading('侦察与战报')+archive(reports.filter(({report:r})=>historyTypes.has(r.type)))+
    (movements.length?heading('天下军势')+movements.join(''):'');
}

export function campaignPanel(game,city,ui,agenda,view){
  const {commandMenu:group}=ui;
  const {commandSheet,backLabel,executorReason}=view;
  const options={group,backAction:'command-back',backLabel};
  if(group==='city')return cityFile(game,city,ui,view);
  if(group==='orders'){
    const troops=cityOrderBook(game,city,{safe,fmt,reportTypeLabel:view.reportTypeLabel,marchesOnly:true});
    return commandSheet(city,'出征部队',troops||empty('本城暂无出征部队。'),options);
  }
  if(group==='intel')return commandSheet(city,'奏报',intelligence(game,ui,agenda,view),{
    ...options,subtitle:`${game.state.year} 年 ${game.state.month} 月 · 紧急 ${agenda.filter(t=>t.urgent).length} 件`,
    tabs:tabs('intel-tab',ui.intelTab,{tasks:'待办',army:'军报',civil:'政报',history:'纪事'},'奏报分栏'),listKey:'intel-'+ui.intelTab
  });
  if(group==='world')return commandSheet(city,'天下',worldOverview(game,city),{...options,subtitle:game.player+' · 势力总览'});
  if(group==='talents')return commandSheet(city,'武将管理',talentList(game,ui,view),{
    ...options,subtitle:game.player+' · 全军名册',listKey:'talents'
  });
  if(group==='origins'){
    const sources=marchOrigins(game,city,executorReason);
    const rows=sources.map(({city:source,route,reason,generals})=>row(
      `${source.name} → ${city.name}　${route?.name||''}`,
      `${generals.length} 将可出征 · 存粮 ${fmt(source.food)}\n${generals.slice(0,3).map(g=>g.name).join('、')}　${route?.tactic||''}`,
      'choose-origin',source.id,'',reason)).join('');
    return commandSheet(city,'选择出发城',rows||empty('没有可沿道路进攻该城的己方城池。'),
      {...options,subtitle:`${city.name} · ${intelLabel(game,city)}`});
  }
  if(group==='donors'){
    const watch=foodRisk(game,city);
    const warning=watch.gap && watch.uncertain ? note(`险路已有 ${fmt(watch.uncertain)} 粮在途。`+
      (watch.additional?`如数送达后仍缺 ${fmt(watch.additional)} 粮。`:'如数送达即可补足，未预选额外粮草。')):'';
    const rows=supplyOrigins(game,city,executorReason).map(({city:from,route,reason,spare})=>row(
      `${from.name} · 存粮 ${fmt(from.food)}　余粮 ${fmt(spare)}`,
      `${route?.road.map(id=>game.city(id).name).join(' → ')||'道路不通'} · ${route?.risk?'途经前线':'腹地安全'}`,
      'choose-donor',from.id,'',reason)).join('');
    return commandSheet(city,'选择供粮城',warning+note('余粮按驻军维持至收粮估算。可在输送前调整数量，险路有遇劫风险。')+
      (rows||empty('没有相通的己方城池，可返回查看买粮条件。')),{...options,subtitle:'调运粮草至'+city.name});
  }
  if(group==='disposal')return commandSheet(city,'流放与处斩',
    ['banish','execute'].map(id=>{
      const a=view.disposal[id];
      return row(a.label,a.detail+'。'+a.consequence,'open-command',id,'',game.disposalTargets(city.id,id).length?'':a.empty);
    }).join(''),options);
  return '';
}
