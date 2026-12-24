import { commandOf } from '../game/Cultivation.js';
import { roleOf } from '../game/OfficerTraits.js';
import { armyTitle, normalizeArmy } from '../game/ArmyBranches.js';
import { officerGrade } from './officerGrade.js';
import { officerLevel } from './officerLevel.js';

export const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export const number = n => Number.isFinite(n)?n.toLocaleString('zh-CN'):'—';

export function officerFace(g, portrait, flag='', scouted=false, side='player') {
  return `<span class="roll-face">${portrait(g,side)}${officerGrade(g,scouted)}${flag?`<b class="roll-flag">${flag}</b>`:''}</span>`;
}

export function shortIdentity(g) {
  return `<span class="roll-id">${officerGrade(g)}<strong>${esc(g.name)}</strong>${officerLevel(g.level)}</span>`;
}

// A promoted 玄兵 may have both 军师 as a branch and 军师 as a talent role.
export function rollArmy(g, armyLabel) {
  const title=armyTitle(g);
  return title===roleOf(g)
    ? `<span aria-label="兵种 ${esc(title)}">${armyLabel(g.armsType,'进阶')}</span>`
    : armyLabel(g.armsType,title);
}

export function rollStats(game,g) {
  return '<span class="roll-stats">'+[['统',commandOf(g)],['武',game.force(g)],['智',game.intelligence(g)],['兵',g.troops]]
    .map(([k,n])=>`<span>${k}<b>${number(n)}</b></span>`).join('')+'</span>';
}

export function sheetButton(action, text, cls='', id='', attrs='') {
  return `<button type="button" class="${cls}" data-sheet="${action}" data-id="${esc(id)}" ${attrs}>${text}</button>`;
}

// One native modal owns the drill-down stack. Android back and Escape unwind
// a single page. Neither browsing nor cancelling modifies the underlying order.
export function openRollSheet(app, first, describe, handle, input) {
  const el=document.createElement('dialog');
  el.className='roll-sheet';
  el.setAttribute('aria-labelledby','roll-title');
  const stack=[first];
  const current=()=>stack.at(-1);
  function close(){
    el.close();
    el.remove();
  }
  function draw(focus,reset=false){
    const page=current();
    const {title,body,footer}=describe(page);
    if(!reset)page.y=el.querySelector('section')?.scrollTop;
    el.dataset.page=page.key;
    el.innerHTML=`<header><h2 id="roll-title">${title}</h2>${sheetButton('back','×','roll-close','','aria-label="返回"')}</header>
      <section>${body}</section><footer>${footer||sheetButton('back','返回','primary')}</footer>`;
    const target=focus && [...el.querySelectorAll('[data-sheet]')].find(b=>
      b.dataset.sheet===focus.sheet && b.dataset.id===focus.id);
    (target||el.querySelector('button')).focus({preventScroll:true});
    el.querySelector('section').scrollTop=page.y||0;
  }
  function back(){
    if(stack.length===1)return close();
    stack.pop();
    draw(current().focus,true);
  }
  function push(page){
    current().y=el.querySelector('section').scrollTop;
    stack.push(page);
    draw(null,true);
  }
  el.addEventListener('cancel',e=>{e.preventDefault();back()});
  el.addEventListener('click',e=>{
    // A confirmation returns to the game's existing validated command handler.
    if(e.target.closest('[data-action]')){el.close();return}
    e.stopPropagation();
    if(e.target===el)return back();
    const b=e.target.closest('[data-sheet]');
    if(!b || b.disabled)return;
    const {sheet,id}=b.dataset;
    if(sheet==='back')return back();
    current().focus={sheet,id};
    handle(sheet,id,current(),{push,back,close,refresh:()=>draw({sheet,id})});
  });
  if(input)el.addEventListener('input',e=>input(e.target,el,current()));
  app.append(el);
  draw(null,true);
  el.showModal();
}

export function rollConfirmation(app,title,body,action,label,attributes=''){
  openRollSheet(app,{key:'review'},()=>({
    title,body,footer:sheetButton('back','返回修改')+
      `<button class="primary" data-action="${action}" ${attributes}>${esc(label)}</button>`
  }));
}

const sorts=['综合排序','按统率','按武力','按智力','按兵力'];
const roles=['突击','坚守','护卫','策应','军师','医者'];
export function matchesOfficer(g,{q,role,type}) {
  return (!q||g.name.includes(q.trim())) && (!role||role===roleOf(g)) &&
    (!type||type===normalizeArmy(g.armsType)||type===armyTitle(g));
}

export function officerFinder(game,people,state,defense=false) {
  const active=!!(state.q||state.type||state.role);
  const sort=state.sort||0;
  const scores=[null,commandOf,g=>game.force(g),g=>game.intelligence(g),g=>g.troops];
  function filter(list){
    const shown=list.filter(g=>matchesOfficer(g,state));
    return sort?shown.sort((a,b)=>scores[sort](b)-scores[sort](a)):shown;
  }
  function controls(title,count,extra=''){
    return `<div class="roll-tools"><strong>${active?'符合':title} ${count}${active?'/'+people.length:''} 将</strong>
      <button type="button" data-action="roll-find" aria-haspopup="dialog" aria-pressed="${active}">
        <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="6"/><path d="M12 12l6 6"/></svg>${active?'筛选中':'找将'}</button>
      ${extra||`<button type="button" data-action="roll-sort">${defense&&!sort?'按兵力':sorts[sort]}</button>`}</div>`;
  }
  const empty=`<div class="roll-empty">没有符合条件的武将<button data-action="roll-reset">清除筛选</button></div>`;
  function act(app,action,refresh) {
    if(action==='roll-sort'){
      state.sort=defense?(sort+1)%4:(sort+1)%sorts.length;
      return refresh(action);
    }
    if(action==='roll-reset'){
      Object.assign(state,{role:'',q:'',type:''});
      return refresh('roll-find');
    }
    const arms=new Set(people.flatMap(g=>[normalizeArmy(g.armsType),armyTitle(g)]));
    const count=d=>people.filter(g=>matchesOfficer(g,d)).length;
    const options=(d,key,list)=>'<div class="roll-options">'+['',...list].map(v=>
      sheetButton(key,esc(v||'全部'),'',v,`aria-pressed="${(d[key]||'')===v}"`)).join('')+'</div>';
    openRollSheet(app,{key:'finder',...state},d=>({
      title:'找将',
      body:`<input class="roll-search" type="search" aria-label="武将姓名" placeholder="输入武将姓名" value="${esc(d.q)}" autocomplete="off">
        <h3>天赋定位</h3>${options(d,'role',roles)}<h3>兵种</h3>${options(d,'type',arms)}`,
      footer:sheetButton('wipe','清除筛选')+sheetButton('apply',`查看 ${count(d)} 将`,'primary')
    }),(a,v,d,nav)=>{
      if(a==='apply'){
        Object.assign(state,{q:d.q,role:d.role,type:d.type});
        nav.close();
        refresh('roll-find');
      }else{
        if(a==='wipe')Object.assign(d,{q:'',role:'',type:''});
        else d[a]=v;
        nav.refresh();
      }
    },(input,el,d)=>{
      d.q=input.value;
      el.querySelector('[data-sheet=apply]').textContent=`查看 ${count(d)} 将`;
    });
  }
  return {active,filter,controls,empty,act};
}
