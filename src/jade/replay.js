import { backCaption } from './page.js';
import {chapters,scenarioNames,defaultRules,expandedCatalog,campaignOpening,campaignDue,activeCampaign,finalWinter} from '../game/ScenarioExpansion.js';
import {arms59,disciplines59} from '../game/ScenarioPeople.js';
import {portraitStyle,itemPicture} from './art.js';
import {relicRank} from '../game/Relics.js';

const freshSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
import {galleryKey as storeKey} from '../game/CampaignBackup.js';
export function resetDraft(ui,id){
  ui.scenario=id;ui.ruler=null;ui.setup=null;
  ui.draftSeed=freshSeed();
  if(id===4)ui.catalog=expandedCatalog(ui.catalog,ui.draftSeed);
}
export function draftScenario(ui){
  if(!ui.setup||!ui.ruler)return ui.catalog.scenarios[ui.scenario];
  return campaignOpening(ui.catalog,ui.scenario,ui.ruler,ui.draftSeed,ui.setup);
}

// Keep the realm's map order intact. Only the opening presentation puts
// the ruler's actual starting city first, including a custom ruler.
export function openingCities(scenario,ruler){
  const owned=scenario.cities.filter(city=>city.owner===ruler);
  const home=owned.findIndex(city=>city.generals.some(g=>g.owner===ruler && g.name===ruler));
  if(home>0)owned.unshift(...owned.splice(home,1));
  return owned;
}

const casualties={normal:'常规阵亡',safe:'不阵亡',fierce:'激战阵亡'};
const flag=(label,key,o,tip,lock=false)=>`<label class="rv-flag"><span><strong>${label}</strong><small>${tip}</small></span>
  <input type="checkbox" name="${key}" ${o[key]?'checked':''} ${lock?'disabled':''}></label>`;
const options=(list,value)=>Object.entries(list).map(([id,text])=>`<option value="${id}" ${String(value)===id?'selected':''}>${text}</option>`).join('');
const creator=(key,label,safe,o)=>{
  const person=o[key];
  return `<details class="rv-maker" ${person?'open':''}><summary>${label}<small>${person?safe(person.name):'填写姓名启用'}</small></summary>
    <label>姓名<input name="${key}" value="${safe(person?.name||'')}" placeholder="二至四个汉字" autocomplete="off" maxlength="4"></label>
    <label>兵种<select name="${key}-arms">${options(Object.fromEntries(arms59.map(a=>[a,a])),person?.arms)}</select></label>
    <label>资质<select name="${key}-build">${options(Object.fromEntries(Object.entries(disciplines59).map(([id,d])=>[id,d[0]])),person?.build)}</select></label>
    <p class="rv-stats" data-build="${key}"></p>
    <small>${key==='king'?'接掌所选势力，原君主留任部将。':'跟随所选势力，在君主所在城效力。'}清空姓名即可取消。</small></details>`;
};
function frame(app,title,subtitle,body,action=''){
  const dialog=document.createElement('dialog');
  dialog.className='rv-dialog';
  dialog.setAttribute('aria-label',title);
  dialog.innerHTML=`<header><div><small>${subtitle}</small><h2>${title}</h2></div><button type="button" data-exit aria-label="关闭">×</button></header>
    ${body}<footer>${action||'<button type="button" data-exit>'+backCaption+'</button>'}</footer>`;
  app.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  for(const x of dialog.querySelectorAll('[data-exit]'))x.onclick=()=>dialog.close();
  dialog.showModal();
  return dialog;
}
export function showDraft(app,ui,safe,render){
  const o=ui.setup||defaultRules(),id=ui.scenario;
  const intro=chapters[id]?.intro||'保留原剧本兵力和城池。你也可以更换开局配置，挑战同一片山河。';
  const dlg=frame(app,'开局规则',scenarioNames[id]+' · '+ui.catalog.scenarios[id].year+' 年',`
    <form id="rv-draft" class="rv-body">
      <div class="rv-banner"><b>${chapters[id]?.tag||'自定开局'}</b><p>${intro}</p></div>
      <h3>天下格局</h3>
      <label>种子<input required type="text" name="seed" inputmode="numeric" maxlength="10" value="${ui.draftSeed}" aria-label="开局种子"><button type="button" data-dice>换一枚</button></label>
      <small>同一版本、剧本、势力、规则和种子可复现开局。${id===4?'改动种子会重排十二路诸侯。':''}</small>
      ${flag('重排武将','shufflePeople',o,'保留主公和各城将位，重排部将与在野人物。')}
      ${flag('重排宝物','shuffleItems',o,'调换城中宝物，随身装备不变。')}
      <h3>挑战与生死</h3>
      ${flag('单城起家','single',o,'仅留主公所在城，其余旧地成为空城，原将归野。')}
      <label>限年统一<select name="years">${options({0:'不限年',5:'五年',10:'十年',15:'十五年',20:'二十年'},o.years)}</select></label>
      <small>期限内须统一全部 38 城，期满未完成则本局落败。</small>
      ${flag('历史寿命','lifetime',o,id===4?'群英跨越时代，本篇不启用史寿。':'按剧本指定年冬辞世，无对应年份者按七十五岁结算。君主辞世会触发继承。',id===4)}
      <label>战场阵亡<select name="casualty">${options(casualties,o.casualty)}</select></label>
      <small>常规仅在无城可归时有 1% 阵亡。激战时败将若未逃脱，额外有 4 个掷点会阵亡。与历史寿命分开。</small>
      <h3>新人物</h3>
      ${creator('king','自建君主',safe,o)}${creator('vassal','自建武将',safe,o)}
    </form>`,`<output role="alert"></output><button type="button" data-defaults>重置</button><button type="submit" form="rv-draft">应用规则</button>`);
  const form=dlg.querySelector('form'),get=k=>form.elements.namedItem(k);
  const refresh=()=>{
    for(const k of ['king','vassal']){
      const stats=disciplines59[get(k+'-build').value].slice(1);
      dlg.querySelector('[data-build='+k+']').textContent=stats.map((v,i)=>'统武智'[i]+' '+v).join(' · ');
    }
  };
  form.onchange=refresh;refresh();
  form.querySelector('[data-dice]').onclick=()=>{get('seed').value=freshSeed();};
  dlg.querySelector('[data-defaults]').onclick=()=>{dlg.close();resetDraft(ui,id);render();};
  form.onsubmit=e=>{
    e.preventDefault();
    const data=new FormData(form),seed=Number(data.get('seed'));
    const next=defaultRules();
    for(const key of ['shufflePeople','shuffleItems','single','lifetime'])next[key]=data.has(key);
    next.years=Number(data.get('years'));next.casualty=data.get('casualty');
    for(const key of ['king','vassal'])if(data.get(key).trim()){
      next[key]={name:data.get(key).trim(),build:data.get(key+'-build'),arms:data.get(key+'-arms')};
    }
    try{
      if(!/^\d+$/.test(data.get('seed'))||seed>0xffffffff)throw Error('种子须为 0 至 4294967295 的整数');
      const catalog=id===4&&seed!==ui.draftSeed?expandedCatalog(ui.catalog,seed):ui.catalog;
      const current=catalog.scenarios[id].rulers;
      const lord=current.includes(ui.ruler)?ui.ruler:null;
      campaignOpening(catalog,id,lord||current[0],seed,next);
      Object.assign(ui,{setup:next,catalog,draftSeed:seed,ruler:lord});
      dlg.close();render();
    }catch(err){dlg.querySelector('output').textContent=err.message;}
  };
}

function gallery(){
  try{
    const data=JSON.parse(localStorage.getItem(storeKey));
    if(Array.isArray(data?.people)&&Array.isArray(data.items))
      return {people:data.people.filter(n=>typeof n==='string'),items:data.items.filter(n=>typeof n==='string')};
  }catch{}
  return {people:[],items:[]};
}
// The chronicle already records only officers who joined us and treasures
// actually acquired. Never expose the locations of unseen officers or goods.
export function collectGallery(state){
  if(!state?.chronicle||state.practice||state.artPractice)return;
  const old=gallery();
  const people=[...new Set([...old.people,...Object.values(state.chronicle.officers).map(p=>p.name)])].slice(-1000);
  const items=[...new Set([...old.items,...state.chronicle.acquired])];
  if(people.length===old.people.length&&items.length===old.items.length)return;
  try{localStorage.setItem(storeKey,JSON.stringify({people,items}));}catch{return false;}
}
function situation(s,safe){
  const r=s.replay||defaultRules(),part=activeCampaign(s),intro=chapters[s.scenarioId];
  const remaining=r.years?(s.scenarioStartYear+r.years-s.year)*12-s.month+1:0;
  const plan=[r.single?'单城起家':'',remaining>0?'统一剩 '+remaining+' 月':'',r.shufflePeople?'重排武将':'',r.shuffleItems?'重排宝物':'',
    r.lifetime?'历史寿命':'不限寿命',casualties[r.casualty]].filter(Boolean);
  const ruler=finalWinter[s.player];
  return `<article class="rv-banner"><b>${scenarioNames[s.scenarioId]} · 种子 ${r.seed??s.random.seed}</b>
    <p>${plan.join(' · ')}</p>${r.lifetime&&ruler>=s.year?'<p>主公史寿至 '+ruler+' 年冬，宜提前培养继任者。</p>':''}
    ${intro?'<p>'+intro.intro+'</p>':''}
    ${part?`<p>至 ${s.scenarioStartYear+part.years-1} 年末，每季${part.goal}。</p><div class="rv-points">
      ${part.points.map(n=>s.cities.find(c=>c.name===n)).map(c=>`<span class="${campaignDue(s,c)?'rv-held':''}">${c.name} · ${safe(c.owner||'空城')}${campaignDue(s,c)?' ✓':''}</span>`).join('')}</div>`:
    intro?.points?'<p>本篇要地补给期已结束。</p>':''}</article>`;
}
export function showGallery(app,catalog,game,safe){
  const s=game?.state,ok=collectGallery(s),data=gallery();
  const roster=catalog.scenarios[4].cities.flatMap(c=>c.generals);
  const goods=catalog.goods.filter(g=>catalog.scenarios.some(p=>p.cities.some(c=>c.items.some(i=>i.name===g.name)||c.generals.some(u=>u.equipment.some(i=>i.name===g.name)))));
  const hasOfficer=g=>data.people.includes(g.name),hasItem=g=>data.items.includes(g.name);
  const dlg=frame(app,'战役图鉴',s?'本局战况 · 历代图鉴':'跨存档图鉴',`<section class="rv-body">${s?situation(s,safe):''}
    <p class="rv-hint">本机各局曾效力的史将与收得的宝物会自动点亮。自建人物和演练不计入。${ok===false?'本次写入失败，请检查可用空间。':''}</p>
    <div class="rv-tabs"><button data-rv="heroes">武将 ${roster.filter(hasOfficer).length} / ${roster.length}</button>
    <button data-rv="items">宝物 ${goods.filter(hasItem).length} / ${goods.length}</button></div>
    <label class="rv-search"><input type="search" aria-label="搜索已收录图鉴" placeholder="搜索已收录姓名、兵种或宝物"></label>
    <div class="rv-grid"></div></section>`);
  const input=dlg.querySelector('input'),grid=dlg.querySelector('.rv-grid');
  let tab='heroes';
  const show=()=>{
    for(const btn of dlg.querySelectorAll('[data-rv]'))btn.setAttribute('aria-pressed',String(btn.dataset.rv===tab));
    const people=tab==='heroes',rows=people?roster.filter(hasOfficer):goods.filter(hasItem);
    const list=rows.filter(g=>[g.name,g.armsType,g.type].some(t=>t?.includes(input.value.trim())));
    grid.innerHTML=list.map(g=>people?
      `<details><summary><i style="${portraitStyle(g.name)}"></i>${safe(g.name)}</summary>
        <span>${safe(g.armsType)}<br>武 ${g.force} · 智 ${g.intelligence}<br>统 ${g.leadership}</span></details>`:
      `<details><summary>${itemPicture(g.name)}${safe(g.name)}</summary><span>${relicRank[g.name]||g.type}<br>${safe(g.description||'可在城中查看用途')}</span></details>`).join('')||
      '<p>'+(input.value?'未查到已收录条目。':'尚未收录，开局招贤或寻宝即可点亮。')+'</p>';
  };
  input.oninput=show;
  for(const btn of dlg.querySelectorAll('[data-rv]'))btn.onclick=()=>{tab=btn.dataset.rv;input.value='';show();};
  show();
}

export function challengeRecord(summary,safe){
  const c=summary.challenge;
  if(!c)return '';
  const labels=[c.single?'单城起家':'',c.years?c.years+' 年内统一':'',c.shufflePeople?'重排武将':'',
    c.shuffleItems?'重排宝物':'',c.lifetime?'历史寿命':'',casualties[c.casualty]].filter(Boolean);
  return `<article class="rv-banner rv-record"><b>${c.single||c.years?'挑战达成':'开局记载'} · 种子 ${safe(String(c.seed))}</b>
    <p>${safe(labels.join(' · '))}</p></article>`;
}
