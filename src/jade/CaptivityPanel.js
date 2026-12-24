import { audience,displaced,offers,envoys } from '../game/Captivity.js';
import { officerLevel } from './officerLevel.js';

const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function parleyText(game,person) {
  const {motive,will}=audience(game,person);
  return '<div class="inquiry"><strong>'+esc(person.name)+' · '+motive+' · 意愿 '+will+'/24</strong>'+
    '<small>被俘当月即可劝降。若本次未成，意愿加 8（上限 24），下月可再劝。</small></div>';
}

export function rescueList(game,city) {
  const people=displaced(game);
  if(!people.length) return '<p class="command-empty">暂无旧部在敌营被俘。</p>';
  const any=envoys(game,city).length>0;
  return '<section class="inquiry"><p>可用对方旧部抵扣赎金。归来者留在'+esc(city.name)+'，保留随身装备，忠诚加 5，最高 100。</p>'+
    (any?'':'<p class="blocked">本城暂无待命使者，需 '+game.rules.surrender.stamina+' 体力。</p>')+
    people.map(p=>{
      const jail=game.city(p.cityId);
      const info=audience(game,p);
      return '<div class="inquiry-entry"><strong>'+esc(p.name)+'　'+officerLevel(p.level)+'</strong><span>'+esc(jail.name)+' · '+esc(jail.owner)+'</span>'+
        '<small>'+esc(info.reason||'敌方可尝试招降')+'</small>'+
        offers(game,city,p).map(({other,gold,reason})=>{
          const label=other?'送还'+esc(other.name)+'（'+esc(game.city(other.cityId).name)+'）'+(gold?'补 '+gold+' 金':'换回'):'赎回 · '+gold+' 金';
          return '<button data-action="rescue-select" data-id="'+esc(p.id)+'" data-other="'+esc(other?.id)+'" '+(!any||reason?'disabled':'')+'>'+label+(reason?' · '+reason:'')+'</button>';
        }).join('')+'</div>';
    }).join('')+'</section>';
}

export function rescueTerms(game,city,draft) {
  const target=game.city(draft.jailId).generals.find(p=>p.id===draft.targetId);
  const other=game.city(draft.fromId)?.generals.find(p=>p.id===draft.otherId);
  const terms=other?'送还'+esc(other.name)+'及所携装备'+(draft.gold?'，另付 '+draft.gold+' 金':''):'交付 '+draft.gold+' 金';
  const gear=p=>p.equipment.map(g=>esc(g.name)).join('、')||'无';
  return '<section class="inquiry"><strong>迎回'+esc(target.name)+' · '+esc(game.city(draft.jailId).name)+' → '+esc(city.name)+'</strong>'+
    '<p>'+terms+'。本城余 '+(city.money-draft.gold)+' 金。</p><small>带回装备　'+gear(target)+'</small>'+
    (other?'<small>交还装备　'+gear(other)+'</small>':'')+
    '<p>派出使者 · 消耗 '+game.rules.surrender.stamina+' 体力与本月政令</p><div class="realm-options pair">'+
    envoys(game,city).map(p=>'<button data-action="rescue-envoy" data-id="'+esc(p.id)+'" aria-pressed="'+(draft.envoyId===p.id)+'">'+esc(p.name)+' · 体 '+esc(p.stamina)+'</button>').join('')+
    '</div></section>';
}
