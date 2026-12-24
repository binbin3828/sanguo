import {teamBonds} from '../game/OfficerBonds.js';
import {storyFor} from '../game/BondStories.js';

const controls='<p class="bond-note">距离按上下左右计算。协助者须在场且未混乱或陷入石阵。同一羁绊有多人满足条件时只生效一次。</p>';

export function memoryButtons(memories){
  return (memories||[]).map(m=>{
    const story=storyFor(m.key);
    if(!story)return '';
    return '<button type="button" class="memory-link" data-action="bond-story" data-id="'+story.key+'">'+
      '<strong>'+story.title+'</strong><span>'+story.names.join(' · ')+'</span></button>';
  }).join('');
}

export function deploymentTeam(game,draft,city,defense){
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
  dialog.className='bond-scroll';
  dialog.setAttribute('aria-label','同袍羁绊');
  dialog.innerHTML='<header><h2>同袍羁绊</h2><form method="dialog"><button aria-label="关闭羁绊">×</button></form></header>'+
    '<section><p class="bond-note">按当前阵容预览'+(defense?'':'，含同月合围队伍')+'。以实际入场和站位为准。</p>'+
    groupInfo(team,defense)+controls+'</section>';
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  app.append(dialog);
  dialog.showModal();
}
