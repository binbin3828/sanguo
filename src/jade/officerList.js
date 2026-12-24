import { backCaption } from './page.js';
import { commandOf } from '../game/Cultivation.js';
import { roleOf } from '../game/OfficerTraits.js';
import { armyTitle } from '../game/ArmyBranches.js';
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
  const returning=action==='back' && text.startsWith('返回');
  if(returning)attrs+=` aria-label="${esc(text)}"`;
  return `<button type="button" class="${cls}" data-sheet="${action}" data-id="${esc(id)}" ${attrs}>${returning ? backCaption : text}</button>`;
}

// Browsing and cancelling leave the underlying order untouched.
export function openRollSheet(app, page, describe, handle) {
  const el=document.createElement('dialog');
  el.className='roll-sheet';
  el.setAttribute('aria-labelledby','roll-title');
  function close(){
    el.close();
    el.remove();
  }
  function draw(focus){
    const {title,body,footer}=describe(page);
    const scrollTop=el.querySelector('section')?.scrollTop||0;
    el.dataset.page=page.key;
    el.innerHTML=`<header><h2 id="roll-title">${title}</h2>${sheetButton('back','×','roll-close','','aria-label="返回"')}</header>
      <section>${body}</section><footer>${footer||sheetButton('back','返回','primary')}</footer>`;
    const target=focus && [...el.querySelectorAll('[data-sheet]')].find(b=>
      b.dataset.sheet===focus.sheet && b.dataset.id===focus.id);
    (target||el.querySelector('button')).focus({preventScroll:true});
    el.querySelector('section').scrollTop=scrollTop;
  }
  el.addEventListener('cancel',e=>{e.preventDefault();close()});
  el.addEventListener('click',e=>{
    // A confirmation returns to the game's existing validated command handler.
    if(e.target.closest('[data-action]')){el.close();return}
    e.stopPropagation();
    if(e.target===el)return close();
    const b=e.target.closest('[data-sheet]');
    if(!b || b.disabled)return;
    const {sheet,id}=b.dataset;
    if(sheet==='back')return close();
    handle(sheet,id,page,{close,refresh:()=>draw({sheet,id})});
  });
  app.append(el);
  draw();
  el.showModal();
}

export function rollConfirmation(app,title,body,action,label,attributes=''){
  openRollSheet(app,{key:'review'},()=>({
    title,body,footer:sheetButton('back','返回修改')+
      `<button class="primary" data-action="${action}" ${attributes}>${esc(label)}</button>`
  }));
}

const sorts=['综合排序','按统率','按武力','按智力','按兵力'];
export function officerSorter(game,state,defense=false) {
  const sort=state.sort||0;
  const scores=[null,commandOf,g=>game.force(g),g=>game.intelligence(g),g=>g.troops];
  const label=defense&&!sort?'按兵力':sorts[sort];
  return {
    button:(disabled=false)=>`<button type="button" data-action="roll-sort" ${disabled?'disabled':''}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 14V2L1 5M4 2l3 3m5-3v12l-3-3m3 3 3-3"/></svg>${label}</button>`,
    order:list=>sort?list.sort((a,b)=>scores[sort](b)-scores[sort](a)):list,
    next(){state.sort=(sort+1)%(defense?4:sorts.length);}
  };
}
