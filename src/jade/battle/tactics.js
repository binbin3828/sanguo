import {ARMY_ORDER} from '../../game/Balance16BattleData.js';
import {alive,threatField,distanceField,makeBattleMap,matchupPercent,movementCost,TERRAIN} from '../../game/BattleCore.js';
import {sitePlan,works,demolition} from '../../game/FieldTactics.js';
import {marchTerrain} from '../../game/MarchTerrain.js';

const key=p=>p.x+','+p.y;
const colors={mountain:'#958269',river:'#467791',ford:'#74a6ad',forest:'#3d7558',grass:'#98a76e',
  bridge:'#f9cf87',plain:'#c7bb8d',gate:'#df9044',wall:'#4f4c46',city:'#b23e25',village:'#a97253',camp:'#71524a'};
const coord=p=>(p.x+1)+'列 '+(p.y+1)+'行';
export const siteLabel=p=>works[p.kind].name+(p.broken?' · 第 '+p.broken+' 回合已拆':' · 驻留可拆');
export function siteDetails(p,focus=false){
  if(!p)return '';
  return '<div class="ft-work"><strong>'+siteLabel(p)+'</strong><small>'+coord(p)+'</small>'+
    (p.broken?'<p>本战已失效，仍按所在格地形通行。</p>':'<p>'+works[p.kind].rule+'</p><p>'+demolition+'</p>')+
    (focus?'<button type="button" data-pin>定位此格</button>':'')+'</div>';
}

// Follow the same reverse cost field used by movement AI. This is a terrain
// survey from the muster point, independent of troop positions and fog of war.
export function approach(map,armsType,start) {
  const board={map,cityDefense:true,rangeRule:'balance16'},unit={armsType};
  const field=distanceField(board,unit,map.objective),path=[start];
  const cost=p=>field.get(key(p))??Infinity;
  if(!Number.isFinite(cost(start)))return null;
  while(cost(path.at(-1))>0){
    const p=path.at(-1);
    const next=[[0,-1],[1,0],[-1,0],[0,1]].map(([dx,dy])=>({x:p.x+dx,y:p.y+dy}))
      .find(q=>cost(q)<cost(p)&&cost(q)+movementCost(unit,map.tiles[q.y]?.[q.x],board)===cost(p));
    if(!next)return null;
    path.push(next);
  }
  return {cost:cost(start),path};
}
function chart(map,sites,route,battle,threats) {
  const cells=map.tiles.map((row,y)=>row.map((v,x)=>!v?'':'<rect x="'+x+'" y="'+y+'" width=".98" height=".98" fill="'+colors[v]+'"/>').join('')).join('');
  const pin=(p,label,tone)=>'<g transform="translate('+(p.x+.5)+' '+(p.y+.5)+')"><circle r=".82" fill="'+tone+'" stroke="#ffe2a1" stroke-width=".11"/><text y=".32" text-anchor="middle" fill="white" font-size=".97" font-weight="bold">'+label+'</text></g>';
  const line=route?'<polyline points="'+route.path.map(p=>(p.x+.5)+','+(p.y+.5)).join(' ')+'" fill="none" stroke="#262e22" stroke-width=".44" stroke-linejoin="round"/><polyline points="'+route.path.map(p=>(p.x+.5)+','+(p.y+.5)).join(' ')+'" fill="none" stroke="#ffef96" stroke-width=".24" stroke-dasharray=".54 .16"/>':'';
  const shades=threats?[...threats].map(([i,t])=>'<rect x="'+i%map.width+'" y="'+Math.floor(i/map.width)+'" width=".98" height=".98" fill="'+(t.direct.length?'#bd341d':'#ffc342')+'" opacity=".73"/>').join(''):'';
  const pieces=threats?battle.units.filter(alive).map(u=>'<circle cx="'+(u.x+.5)+'" cy="'+(u.y+.5)+'" r=".35" stroke="#fcf1cd" stroke-width=".09" fill="'+(u.side==='enemy'?'#133f80':'#ad271f')+'"/>').join(''):'';
  return '<svg role="img" aria-label="'+(threats?'双方站位与敌方普攻覆盖':'地形行军图，起点至城核')+'" viewBox="-.5 -.5 '+(map.width+1)+' '+(map.height+1)+'">'+cells+(threats?shades:line)+
    sites.map(p=>pin(p,p.broken?'废':works[p.kind].mark,p.broken?'#56544e':'#744624')).join('')+
    pin(map.objective,'城','#9f3622')+(!threats&&route?pin(route.path[0],'起','#135449'):'')+pieces+'</svg>';
}
function matrix(selected){
  return '<table class="ft-matrix"><caption>普攻兵种倍率 · 行攻列守</caption><thead><tr><th>攻↘</th>'+
    ARMY_ORDER.map(a=>'<th scope="col">'+a[0]+'</th>').join('')+'</tr></thead><tbody>'+
    ARMY_ORDER.map(armsType=>'<tr class="'+(armsType===selected?'ft-chosen':'')+'"><th scope="row">'+armsType+'</th>'+
      ARMY_ORDER.map(arm=>{
        const n=matchupPercent({armsType},{armsType:arm});
        return '<td class="'+(n===100?'':n>100?'ft-good':'ft-bad')+'">'+n+'%</td>';
      }).join('')+'</tr>').join('')+'</tbody></table><p>深绿为优势，朱红为劣势。倍率只作用于普攻基础伤害，反击按反击方查表。地形、装备和战法另计。</p>';
}

export function openSurvey(app,game,from,to,safe,focus,formation=null) {
  const battle=game.battle;
  const map=battle?.map||makeBattleMap(from,to,formation||undefined),dest=game.city(battle?.toId??to);
  const sites=battle?battle.tactics?.sites||[]:sitePlan(map);
  const dialog=document.createElement('dialog');
  dialog.className='ft-sheet';
  dialog.setAttribute('aria-label',dest.name+'战术图');
  const columns=map.deployments;
  const source=i=>game.city(columns[i].sourceId);
  const advice=i=>marchTerrain(source(i),dest);
  let index=Math.max(0,columns.findIndex(c=>c.sourceId===from)),arm=advice(index)?.focus||'步兵';
  let danger=false,threats;
  dialog.innerHTML='<header><div><small>行军勘察　'+map.width+' × '+map.height+'</small><h2>'+safe(dest.name)+' · 战术图</h2></div><button type="button" data-close autofocus>返回</button></header>'+
    '<div class="ft-scroll"><nav>'+columns.map((d,i)=>'<button type="button" data-road="'+i+'">'+safe(source(i).name)+'来路</button>').join('')+'</nav>'+
    '<div class="ft-arms">'+ARMY_ORDER.map(a=>'<button type="button" data-arm="'+a+'">'+a+'</button>').join('')+'</div>'+
    (battle&&!battle.deployment?'<button type="button" data-threat aria-pressed="false">查看当前敌势</button>':'')+
    '<div class="ft-survey" aria-live="polite"></div>'+sites.map(p=>siteDetails(p,!!focus)).join('')+
    '<section class="ft-compare"></section></div>';
  function draw(){
    const route=approach(map,arm,columns[index].spawns[0]);
    const region=advice(index),gates=route?.path.filter(p=>map.tiles[p.y][p.x]==='gate').length;
    const crossing=route?.path.filter(p=>['river','ford'].includes(map.tiles[p.y][p.x])).length;
    dialog.querySelectorAll('[data-road]').forEach(t=>t.setAttribute('aria-pressed',String(+t.dataset.road===index)));
    dialog.querySelectorAll('[data-arm]').forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.arm===arm)));
    const legend=['gate','bridge','river','ford','forest','mountain','wall','plain','grass','village','camp'].filter(v=>map.tiles.some(row=>row.includes(v)));
    const toggle=dialog.querySelector('[data-threat]');
    if(toggle){
      toggle.textContent=danger?'返回行军路线':'查看当前敌势';
      toggle.setAttribute('aria-pressed',String(danger));
    }
    if(danger)threats??=threatField(battle);
    dialog.querySelector('.ft-survey').innerHTML='<div class="ft-plan">'+chart(map,sites,route,battle,danger&&threats)+'</div><div class="ft-notes"><b>'+safe(region?.name||map.name)+'</b>'+
      '<strong>推荐 '+(region?.focus||'步兵')+'</strong><p>'+safe(map.tactic)+'</p><p>'+(route?arm+' · '+route.cost+' 步耗<br>过门 '+gates+' 格 · 涉水 '+crossing+' 格':'该兵种无通路')+'</p>'+
      '<div class="ft-key">'+legend.map(v=>'<span><i style="background:'+colors[v]+'"></i>'+TERRAIN[v].name+'</span>').join('')+'</div></div>'+
      (danger?'<p>红点为我军，蓝点为敌军。红格为敌军原地普攻，金格为移后普攻。仅按当前站位和控制状态推演，不含计谋及后续连动。</p>':'<p>金线为首将出发格到城核的低耗路线，未计部队阻挡、控制区与坐骑。只有「城」所在格提供城池加成。</p>');
    dialog.querySelector('.ft-compare').innerHTML=matrix(arm);
  }
  dialog.addEventListener('click',e=>{
    const target=e.target.closest('button');
    if(!target)return;
    if(target.hasAttribute('data-close'))return dialog.close();
    if(target.hasAttribute('data-pin')){dialog.close();focus(sites[0]);return;}
    if(target.hasAttribute('data-threat'))danger=!danger;
    if(target.dataset.arm){arm=target.dataset.arm;danger=false;}
    if(target.dataset.road){danger=false;index=+target.dataset.road;arm=advice(index)?.focus||'步兵';}
    draw();
  });
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  draw();
  app.append(dialog);
  dialog.showModal();
}

export function combatReview(report,safe) {
  const t=report?.tactics;
  if(!t)return '';
  const body=['player','enemy'].map(side=>{
    const group=t.rows.filter(r=>r.side===side);
    if(!group.length)return '';
    const stats=['damage','healed','control','taken'];
    const row=(label,values,cls='')=>'<tr class="'+cls+'"><th scope="row">'+label+'</th>'+values.map(n=>'<td>'+n+'</td>').join('')+'</tr>';
    return '<tbody>'+row(side==='player'?'我军':'敌军',stats.map(k=>group.reduce((s,u)=>s+u[k],0)),'ft-total')+
      group.sort((a,b)=>b.damage-a.damage).map(u=>row(safe(u.name),stats.map(k=>u[k]))).join('')+'</tbody>';
  }).join('');
  return '<details class="ft-review"><summary>战功册 · 双方战绩与关键事件</summary><table><thead><tr><th>武将</th><th>伤害</th><th>治疗</th><th>控制</th><th>承伤</th></tr></thead>'+
    body+'</table><p>按实际兵力变化统计。控制按新受制且存活的队次计，设施伤害计入承伤，城池和医营恢复不计武将治疗。</p>'+
    '<ol>'+t.events.map(e=>'<li><b>第 '+e.turn+' 轮</b>'+safe(e.text)+'</li>').join('')+'</ol></details>';
}
