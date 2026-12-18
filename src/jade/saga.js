import {chapters,eligibleFollowers,mentors,students,paths,pledgeProgress,sagaOrder,thresholds,titleOf} from '../game/Saga.js';
import {monthIndex} from '../game/Recovery.js';
import {stageView,vowOptions,paths as vowPaths} from '../game/SagaGoals.js';

const date=n=>Math.floor((n-1)/12)+'年'+((n-1)%12+1)+'月';
const tabs=['大事','夙愿','师友','列传'];
const linkNames={brothers:'结义',comrades:'同袍',mentor:'师承',feud:'宿敌',counsel:'谋议'};
const seal=(word)=>`<b class="sg-seal" aria-hidden="true">${word}</b>`;
const portrait=(name,tool)=>`<span class="sg-face">${tool({name})}</span>`;
const empty=text=>`<p class="sg-empty">${text}</p>`;
const chaptersOpen=game=>chapters(game).items.filter(c=>!c.done&&!c.why);

export function sagaButton(game,portraitHTML){
  if(!game.state.chronicle||game.state.ruleset!=='baye2')return `<span class="play-ruler-avatar">${portraitHTML}</span>`;
  const goal=stageView(game.state);
  const ready=chaptersOpen(game).length+Number(!!goal&&goal.value>=goal.target&&game.state.saga?.claims?.at(-1)?.date!==monthIndex(game.state));
  return `<button type="button" class="play-ruler-avatar sg-open" data-action="open-saga" aria-label="人物与霸业${ready?'，可议 '+ready+' 件':''}" aria-haspopup="dialog">
    ${portraitHTML}${ready?'<b aria-hidden="true">议</b>':''}</button>`;
}

function chronicle(book,safe,art){
  return book?.events.length?`<ol class="sg-journal">${book.events.map(e=>`<li>
    ${e.names[0]?portrait(e.names[0],art):seal('事')}
    <div><small>${date(e.date)}${e.place?' · '+safe(e.place):''}</small>
    <h3>${safe(e.title)}</h3><p>${safe(e.text)}</p></div></li>`).join('')}</ol>`:
    empty('人物入仕、陷敌、营救与改投，以及每次重大抉择，都将在此留下一笔。');
}

function goals(game,safe){
  const s=game.state,g=stageView(s);
  if(!g)return empty('本卷三项目标已完成，赏赐去向可在列传查看。');
  const locked=s.saga?.claims?.at(-1)?.date===monthIndex(s);
  return `<article class="sg-card sg-form">
    <h3>本卷目标 · ${g.index+1}/3　${g.title}</h3>
    <label>${g.label}　${g.value} / ${g.target}<progress value="${Math.min(g.value,g.target)}" max="${g.target}"></progress></label>
    ${locked?'<p>本月已领赏，下月可再领。</p>':g.value<g.target?'<small>本局累计，每月可领一次。达成后任选金或粮。</small>':
    `<label>入库城池<select name="rewardCity">${game.ownedCities().map(c=>`<option value="${safe(String(c.id))}">${safe(c.name)} · 金 ${c.money} / 粮 ${c.food}</option>`).join('')}</select></label>
    <div>任选一项　<button type="button" class="sg-primary" data-sg-act="claim" data-stage="${g.index}" data-choice="money">领 ${g.money} 金</button>
    <button type="button" class="sg-primary" data-sg-act="claim" data-stage="${g.index}" data-choice="food">领 ${g.food} 粮</button></div>`}
  </article>`;
}

function court(game,safe,art,confirm){
  const s=game.state,n=game.ownedCities().length,marks=s.saga?.marks||{};
  const {items,court,seat,oath}=chapters(game);
  const key=c=>c.done?2:c.why?1:0;
  const present=new Set(game.ownedCities().flatMap(c=>c.generals.filter(p=>p.status==='active'&&p.owner===s.player).map(g=>g.name)));
  const relevant=c=>c.done||!c.why||!['oath','visit'].includes(c.key)||present.has('刘备')||
    c.key==='oath'&&(present.has('张飞')||present.has('关羽'))||c.key==='visit'&&marks.visit1;
  const cards=items.filter(relevant).sort((a,b)=>key(a)-key(b)).map(c=>{
    const where=(c.key==='rank'?court:c.key==='oath'?oath:c.key==='visit'?seat:c.seat)?.name;
    const command=confirm===c.key;
    return `<article class="sg-card${key(c)===0?' sg-ready':''}">
      <header>${portrait(c.name,art)}<div><small>${c.done?'已记入列传':c.why?'待机缘':safe(where||'朝议')+' · 可议'}</small><h3>${safe(c.title)}</h3></div>
      ${c.done?seal('成'):c.why||c.other?'':`<button type="button" class="sg-primary" data-sg-act="${c.key}">${command?'确认'+c.action:c.action}</button>`}</header>
      ${c.done?'':`<p>${safe(c.rule)}</p>${c.why?`<p class="sg-reason">${safe(c.why)}</p>`:''}`}
      ${c.other&&!c.why?'<div class="sg-fork"><button type="button" class="sg-primary" data-sg-act="petition" data-choice="relief">开仓赈济</button><button type="button" class="sg-primary" data-sg-act="petition" data-choice="levy">张榜募勇</button></div>':''}
      ${command?'<p class="sg-reason">此举将改变与各方的关系，确认后即刻生效。<button type="button" data-sg-act="cancel">暂缓</button></p>':''}
    </article>`;
  }).join('');
  return `<section class="sg-route"><header><strong>${safe(game.player)} · ${titleOf(s)}</strong><span>领有 ${n} 城</span></header><ol>
    ${thresholds.map(([count,id,title])=>`<li class="${marks[id]?'sg-past':n>=count?'sg-soon':''}"><b>${count}城</b><i></i>${title}</li>`).join('')}
    </ol><p>月底据城记功，失地仍留旧绩。封王、称帝由你决定。</p></section>
    ${goals(game,safe)}
    <div class="sg-grid">${cards}</div><p class="sg-note">章回依本局人物与驻地演绎。更多人物聚于帐下后，会出现新的议题。</p>`;
}
function choices(options,render){
  return options.map(item=>`<option value="${item[0]}">${render(item[1])}</option>`).join('');
}
function officers(game,people,safe){
  return choices(people.map(p=>[safe(p.id),p]),p=>safe(p.name)+' · '+safe(game.city(p.cityId).name)+' · LV.'+p.level);
}

function pledges(game,safe,art){
  const s=game.state,all=s.saga?.pledges||[],ongoing=all.filter(p=>!p.done);
  const drawn=new Set(all.map(p=>p.id));
  const candidates=eligibleFollowers(game).filter(g=>!drawn.has(g.id));
  const card=p=>{
    const path=paths[p.path],value=pledgeProgress(s,p);
    return `<article class="sg-card"><header>${portrait(p.name,art)}<div><small>${date(p.done||p.start)} · ${p.done?'功成':'立志'}</small>
      <h3>${safe(p.name)} · ${path.name}</h3></div>${p.done?seal('成'):`<button type="button" data-sg-act="drop" data-officer="${safe(p.id)}">撤下</button>`}</header>
      <p>${path.text} · ${value} / ${path.target}</p><progress max="${path.target}" value="${value}" aria-label="${path.name}"></progress></article>`;
  };
  return `<h3 class="sg-title">军中夙愿 <small>${ongoing.length} / 3</small></h3>
    <p>从立志时起计算，月底记入列传。每人可成一志。撤下未竟之志会清空本次进度。</p>
    ${ongoing.map(card).join('')}
    ${ongoing.length<3&&candidates.length?`<div class="sg-card sg-form">
      <label>武将<select name="officer">${officers(game,candidates,safe)}</select></label>
      <label>志向<select name="path">${choices(Object.entries(paths),p=>p.name)}</select></label>
      <p class="sg-requirement" aria-live="polite">${paths.sword.text}</p>
      <button type="button" class="sg-primary" data-sg-act="pledge">立下此志</button></div>`:''}
    ${all.some(p=>p.done)?`<h3 class="sg-title">夙愿已成</h3>${all.filter(p=>p.done).map(card).join('')}`:''}`;
}

function vows(game,safe,art){
  const options=vowOptions(game.state,eligibleFollowers(game));
  const rules={field:'同场相距两格内，双方未石化、混乱或溃退，每轮各恢复 2 点计谋点。',study:'同城在职且未出征，月底各得 4 点经验，满级除外。'};
  return '<h3 class="sg-title">同袍誓约</h3>'+(options.length?options.map(({tale,pair,together,vow})=>
    `<article class="sg-card"><header>${tale.names.map(n=>portrait(n,art)).join('')}<div><h3>${tale.title}</h3>${tale.names.join(' · ')}</div></header>
    ${vow?`<p><strong>${vowPaths[vow.path]}</strong> · ${date(vow.date)}</p><p>${rules[vow.path]}</p>${vow.path==='study'&&!together?'<small>暂未同驻，研习暂停。</small>':''}`:
    !together?`<p>分别驻守${pair.map(g=>safe(game.city(g.cityId).name)).join('、')}，调到同城可立约。</p>`:
    `<p>${tale.scene}</p><details><summary>选择誓约 · 立约后不可更改</summary>
    ${Object.entries(rules).map(([key,text])=>`<p>${text}</p><button type="button" class="sg-primary" data-sg-act="vow" data-officer="${tale.key}" data-choice="${key}">立约 · ${vowPaths[key]}</button>`).join('')}</details>`}
    </article>`).join(''):empty('特定同袍同城在职时可立约，例如刘备与关羽、曹操与夏侯惇。'));
}

function companions(game,safe,art){
  const book=game.state.saga,teachers=mentors(game),done=book?.lastLesson===monthIndex(game.state);
  const history=(book?.links||[]).slice().sort((a,b)=>(b.settled||b.last)-(a.settled||a.last));
  const teacher=teachers.find(g=>g.stamina>=15)||teachers[0];
  if(teacher&&teachers[0]!==teacher)teachers.unshift(...teachers.splice(teachers.indexOf(teacher),1));
  return `<h3 class="sg-title">灯下授业</h3>
    <p>每月一次，同城师者须高出至少两级。耗师者 15 体力，弟子得 12 点经验。</p>
    ${done?empty('本月已授业，下月再来。'):!teacher?empty('暂无合适师徒。可调派高等级武将，与后辈同驻一城。'):
    `<div class="sg-card sg-form"><label>师者<select name="teacher">${officers(game,teachers,safe)}</select></label>
      <label>弟子<select name="student">${officers(game,students(game,teacher.id),safe)}</select></label>
      <button type="button" class="sg-primary" data-sg-act="teach">传授兵法</button></div>`}
    ${vows(game,safe,art)}
    <h3 class="sg-title">相知与旧怨</h3>
    ${history.length?`<ol class="sg-journal">${history.map(l=>`<li>${portrait(l.a,art)}<div>
      <small>${safe(l.place)} · ${date(l.settled||l.last)}${l.count>1?' · '+l.count+'次':''}</small>
      <h3>${safe(l.a)}　<em>${l.settled?'释怨':linkNames[l.kind]}</em>　${safe(l.b)}</h3></div></li>`).join('')}</ol>`:
      empty('主将与副将并肩得胜可结同袍。败军主将再遇旧敌时，有机会一雪前耻。')}`;
}

export function showSaga(app,game,{safe,generalPortrait,save,refresh}){
  if(!game?.state.chronicle||game.state.ruleset!=='baye2'||app.querySelector('dialog[open]'))return;
  const dialog=document.createElement('dialog');
  dialog.className='sg-sheet';
  dialog.setAttribute('aria-labelledby','sg-title');
  dialog.innerHTML=`<header><div><small>${game.state.year} 年 ${game.state.month} 月　·　${safe(game.player)}</small>
    <h2 id="sg-title">人物与霸业</h2></div><form method="dialog"><button autofocus aria-label="合上书卷">×</button></form></header>
    <nav aria-label="书卷">${tabs.map((t,i)=>`<button type="button" data-sg-page="${i}">${t}</button>`).join('')}</nav>
    <section class="sg-body"></section>`;
  const body=dialog.querySelector('.sg-body');
  let page=0,dirty=false,confirm='';
  function render(message=''){
    const content=[()=>court(game,safe,generalPortrait,confirm),()=>pledges(game,safe,generalPortrait),
      ()=>companions(game,safe,generalPortrait),()=>chronicle(game.state.saga,safe,generalPortrait)];
    dialog.querySelectorAll('[data-sg-page]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===page)));
    const reply=game.state.saga?.events[0];
    const story=reply?.text===message;
    const status=message?`<section role="status" class="sg-reply${story?' sg-scene':''}">
      ${story?`<header><strong>${safe(reply.title)}</strong><span>${reply.names.map(name=>portrait(name,generalPortrait)).join('')}</span></header>`:''}
      <p>${safe(message)}</p></section>`:'';
    body.innerHTML=status+content[page]();
    body.scrollTop=0;
    if(confirm)body.querySelector('[data-sg-act="rank"]')?.focus();
  }
  const value=key=>body.querySelector('[name="'+key+'"]')?.value;
  dialog.addEventListener('change',e=>{
    if(e.target.name==='path')body.querySelector('.sg-requirement').textContent=paths[e.target.value].text;
    if(e.target.name==='teacher')body.querySelector('[name="student"]').innerHTML=officers(game,students(game,e.target.value),safe);
  });
  dialog.addEventListener('click',event=>{
    if(event.target===dialog){dialog.close();return;}
    const button=event.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-sg-page')){
      page=Number(button.dataset.sgPage);confirm='';render();return;
    }
    const action=button.dataset.sgAct;
    if(!action)return;
    if(action==='rank'&&!confirm){confirm=action;render();return;}
    confirm='';
    if(action==='cancel'){render();return;}
    try{
      const text=sagaOrder(game,action,{id:action==='claim'?value('rewardCity'):button.dataset.officer||value('officer')||value('teacher'),student:value('student'),path:button.dataset.stage??value('path'),choice:button.dataset.choice});
      dirty=true;
      save();
      render(text);
    }catch(e){render(e.message);}
  });
  dialog.addEventListener('close',()=>{
    dialog.remove();
    if(dirty)refresh();
    app.querySelector('.sg-open')?.focus({preventScroll:true});
  },{once:true});
  render();app.append(dialog);dialog.showModal();
}

export function sagaEnding(summary,safe,art){
  const b=summary.saga;
  if(!b)return '';
  const stats=summary.totals||{},service=summary.officers.filter(o=>o.career);
  const honors=[['冲锋','damage','伤敌'],['济军','healed','救治'],['治政','deeds','办事'],['守土','defenseWins','守城得胜']];
  const lines=honors.flatMap(([title,key,verb])=>{
    const o=service.reduce((best,c)=>c.career[key]>(best?.career[key]||0)?c:best,null);
    if(!o)return [];
    return [`<button data-action="officer-career" data-id="${safe(o.id)}">${portrait(o.name,art)}
      <span><small>${title} · ${safe(o.name)}</small><strong>${verb} ${o.career[key]}</strong></span></button>`];
  }).join('');
  const title=stats.diplomacyCities>=(stats.attackWins||0)&&stats.diplomacyCities?'四方归附':
    stats.jointWins>=3?'诸军会师':summary.founder!==summary.player?'薪火相传':b.rank===2?'帝业中兴':b.rank===1?'王业既成':'山河归一';
  const last=b.events.find(e=>e.mark&&e.kind==='chapter'),goals=b.pledges.filter(p=>p.done).length;
  return `<section class="sg-epilogue"><h2>${title}</h2><p>${safe(summary.player)}以${titleOf(summary)}之身定鼎。
    ${last?'回望'+date(last.date)+'，'+safe(last.title)+'。':''}${goals?goals+' 位武将遂了夙愿。':''}</p>
    ${lines?`<div>${lines}</div>`:''}
    ${b.events.length?`<details><summary>重读人物列传 · ${b.events.length} 事</summary>${chronicle(b,safe,art)}</details>`:''}</section>`;
}
