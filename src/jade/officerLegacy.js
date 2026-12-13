import {bondsFor,teamBonds,studentFor} from '../game/OfficerBonds.js';
import {storyFor} from '../game/BondStories.js';
import {honorsFor} from '../game/OfficerHonors.js';

const month=n=>Math.floor(n/12)+'年'+(n%12+1)+'月';
const controls='<p class="career-note">距离按上下左右计算。协助者须在场且未混乱或陷入石阵。同一羁绊有多人满足条件时只生效一次。</p>';

function honorsPage(c,all,ending,fmt){
  if(!c)return '<p>这份纪事没有详细生涯记录。</p>';
  return '<p class="career-note">本局荣誉只作纪念，不改变能力。'+(c.partial?'旧档仅按留存记录核算。':'')+'</p>'+
    all.map(h=>{
      const date=h.id==='founder' && ending?ending.year+'年'+ending.month+'月':h.when!=null?month(h.when):'';
      const status=h.earned?(date||'已获') : h.id==='founder'?
        (c.original?'尚待统一':c.original===false?'条件未满足':'开局记录不详'):
        h.goal===1?'未达成':fmt(h.score)+' / '+fmt(h.goal);
      return '<div class="honor-row'+(h.earned?' earned':'')+'"><strong>'+h.title+'</strong><span>'+status+'</span>'+
        '<small>'+h.rule+(h.goal===1?'':' · '+fmt(h.goal))+'</small></div>';
    }).join('');
}

export function memoryButtons(memories){
  return (memories||[]).map(m=>{
    const story=storyFor(m.key);
    if(!story)return '';
    return '<button type="button" class="memory-link" data-action="bond-story" data-id="'+story.key+'">'+
      '<strong>'+story.title+'</strong><span>'+story.names.join(' · ')+'</span><b aria-hidden="true">›</b></button>';
  }).join('');
}

function relations(o,team,game,portrait,safe){
  const groups=bondsFor(o.name);
  if(!groups.length)return '<p>本将暂无专属羁绊。仍可正常获得个人荣誉。</p>';
  const city=game?.cities.find(city=>city.generals.some(g=>g.id===o.id && g.status==='active' && g.owner===game.player));
  return groups.map(b=>{
    const peers=b.names.filter(n=>n!==o.name);
    const count=o.career?.companions?.[b.id]||0;
    const tuition=b.id==='mentor';
    const members=peers.map(name=>{
      const ally=team.find(g=>g.name===name);
      const here=ally && city?.generals.some(g=>g.id===ally.id);
      return '<div>'+portrait({name})+'<span>'+safe(name)+'<small>'+(here?'同城':ally?'在我方':'未在我方')+'</small></span></div>';
    }).join('');
    const detail=tuition?(city && studentFor(city)?'本月具备授业条件 · ':'')+'授业 '+count+' 月':'同场 '+count+' 战';
    const tales=(o.career?.memories||[]).filter(m=>storyFor(m.key)?.bond===b.id);
    const tip=tuition?'首次授业后可回看':'首次与各位同袍触发配合后可回看';
    const memories='<div class="memory-index">同袍故事 '+tales.length+' / '+peers.length+'</div>'+
      (tales.length?memoryButtons(tales):'<small>'+tip+'</small>');
    return '<article class="bond-group"><h3>'+b.title+'</h3><small>'+detail+'</small>'+
      '<div class="bond-members">'+members+'</div><p>'+b.rule+'</p>'+memories+'</article>';
  }).join('')+controls;
}

export function careerPages(dialog,content,o,ending,tools){
  const {fmt,game,record,safe,generalPortrait}=tools;
  const team=record?record.officers.filter(g=>g.active):game.cities.flatMap(c=>c.generals)
    .concat(game.orders.filter(t=>t.traveler && !t.resolved).map(t=>t.traveler))
    .filter(g=>g.owner===game.player && g.status==='active');
  const all=honorsFor(o.career,Boolean(ending && o.active)).sort((a,b)=>Number(b.earned)-Number(a.earned));
  const earned=all.filter(h=>h.earned);
  const ribbon=earned.length?'<div class="honor-ribbon">'+earned.slice(0,3).map(h=>'<b>'+h.title+'</b>').join('')+'</div>':'';
  dialog.classList.add('has-career-pages');
  const nav=document.createElement('nav');
  nav.setAttribute('aria-label','个人生涯栏目');
  const tabs=['生涯','荣誉 '+earned.length,'羁绊 '+bondsFor(o.name).length];
  const panel=dialog.querySelector('section');
  const pages=[()=>ribbon+content,()=>honorsPage(o.career,all,ending,fmt),()=>relations(o,team,game,generalPortrait,safe)];
  const show=i=>{
    Array.from(nav.children).forEach((button,k)=>button.setAttribute('aria-pressed',String(k===i)));
    panel.innerHTML=pages[i]();
    panel.scrollTop=0;
  };
  tabs.forEach((text,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=text;
    button.onclick=()=>show(i);
    nav.append(button);
  });
  panel.before(nav);
  show(0);
}

function deploymentTeam(game,draft,city,defense){
  const team=city.generals.filter(g=>draft.selectedIds.includes(g.id));
  if(!defense)for(const order of game.orders){
    if(order.type==='battle' && !order.resolved && !order.ai && order.owner===game.player &&
      order.targetId===draft.targetId && order.cityId!==city.id)
      team.push(...game.expeditionAttackers(game.city(order.cityId),order));
  }
  return team;
}

export function bondButton(game,draft,city,defense=false){
  const count=teamBonds(deploymentTeam(game,draft,city,defense),defense).length;
  return count?'<button type="button" class="bond-button" data-action="deployment-bonds">羁绊 '+count+' ⓘ</button>':'';
}

function groupInfo(team,defense){
  return teamBonds(team,defense).map(b=>'<article class="bond-group"><h3>'+b.title+'</h3><small>'+
    b.names.filter(name=>team.some(g=>g.name===name)).join('、')+'</small><p>'+b.rule+'</p></article>').join('');
}

export function fieldBonds(battle){
  if(!battle.bondRules)return '';
  const sides=['player','enemy'].map(side=>{
    const team=battle.units.filter(u=>u.side===side && u.troops>0 && !u.status?.rout && u.personId);
    const body=groupInfo(team,side===(battle.mode==='attack'?'enemy':'player'));
    return body?'<details><summary>'+(side==='player'?'我军':'敌军')+'在场羁绊</summary>'+body+'</details>':'';
  });
  return sides.join('');
}

export function showDeploymentBonds(app,game,pending){
  const defense=!!game.battle?.deployment;
  const draft=defense?game.battle.deployment:pending;
  const city=game.city(defense?game.battle.toId:draft.cityId);
  const team=deploymentTeam(game,draft,city,defense);
  const dialog=document.createElement('dialog');
  dialog.className='career-scroll';
  dialog.setAttribute('aria-label','同袍羁绊');
  dialog.innerHTML='<header><h2>同袍羁绊</h2><form method="dialog"><button aria-label="关闭羁绊">×</button></form></header>'+
    '<section><p class="career-note">按当前阵容预览'+(defense?'':'，含同月合围队伍')+'。以实际入场和站位为准。</p>'+
    groupInfo(team,defense)+controls+'</section>';
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  app.append(dialog);
  dialog.showModal();
}
