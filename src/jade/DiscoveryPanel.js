import {introduction, directions, leads, checkLead, disclosure, inquiryGain, searchReason, itemTier} from '../game/Discovery.js';

const safe=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const button=(action,id,label,extra='')=>'<button type="button" data-action="'+action+'" data-id="'+id+'" '+extra+'>'+safe(label)+'</button>';
const toggle=b=>'aria-pressed="'+!!b+'"';
function entry(game,city,lead,index,canIssue=true) {
  const track=city.tracking?.id===lead.id?city.tracking:null;
  const actor=track && game.generals(city.id).find(p=>p.id===track.actor);
  const assigned=game.treasureInvestigator(city);
  const scholar=lead.kind==='talent';
  const waiting=track && (track.paused?'已暂停':city.domesticDelegation?.paused?'本月暂停':!actor?'主办已离城':
    !assigned && (actor.stamina<8 || game.orderFor(actor.id))?'本月休整':'逐月追查');
  const title=city.name+' · '+lead.name+'　'+(scholar?'访贤':itemTier(lead.name));
  const can=game.availableGenerals(city.id,'investigate').some(g=>!checkLead(game,city,lead,g));
  const controls=canIssue && !assigned && can ? button('pursue-treasure',index,track?'另派人选':'派人追查','data-city="'+city.id+'"'):'';
  const mode=track?.paused?'resume':'pause';
  return '<section class="inquiry-entry"><strong>'+safe(title)+'</strong><span>'+lead.progress+' / 100</span>'+
    '<progress max="100" value="'+lead.progress+'"></progress><p>'+safe(disclosure(game,city,lead))+'</p>'+
    (track?'<small>'+safe((actor?.name||'主办')+' · '+waiting)+'</small>':'')+
    (canIssue && (assigned||!can)?'<small>'+safe(assigned?(assigned.targetId===lead.id?assigned.personName+' 本月追查中':'本月已有其他追查'):'暂无合适的主办人选')+'</small>':'')+
    (canIssue && (controls||track)?'<div class="inquiry-tools">'+controls+(track?
      button('inquiry-'+mode,city.id,track.paused?'继续':'暂停')+button('inquiry-stop',city.id,'撤回'):'')+'</div>':'')+'</section>';
}

export function discoveryPanel(game,city,pending) {
  const list=leads(city);
  if(pending.type==='investigate') {
    const lead=list.find(l=>l.id===pending.targetId);
    if(!lead) return '<p>线索已失效</p>';
    const period=pending.continueInquiry;
    const skill=lead.kind==='talent'?'魅力 · 游说':'智力 · 谋略';
    return '<div class="inquiry">'+entry(game,city,lead,0,false)+
      '<div class="realm-options pair">'+button('inquiry-period',0,'仅本月',toggle(!period))+
      button('inquiry-period',1,'逐月追查',toggle(period))+'</div><p>'+
      (period?'逐月占用主办 1 令、8 体力。手动下令优先，协办仅限本月。':'先选主办，可再选一名协办。')+
      '</p><small>主办 +25，'+skill+'。属性达 80、修习相符各 +5，协办 +10。</small></div>';
  }
  const direction=pending.direction||'balanced';
  const reason=searchReason(game,city,direction);
  const [,meet,person,get,item,event,other]=directions[direction];
  return '<div class="inquiry"><div class="realm-options">'+Object.entries(directions).map(([id,[label]])=>
    button('search-direction',id,label,toggle(id===direction))).join('')+'</div>'+
    (reason?'<p class="blocked">'+safe(reason)+'</p>':'<p>每城每月一次。连续两次未得本方向新发现，下次必得线索。</p>')+
    '<details><summary>寻访机缘</summary><p>遇贤 '+meet+'% · 人物线索 '+person+'%<br>得宝 '+get+'% · 宝物线索 '+item+'%<br>奇遇 '+event+'% · 零星收获或无消息 '+other+'%</p>'+
    '<small>以上为候选齐全时的机会。剔除不适用的结果，其余按比例分配。相遇后能否延请，还看智力、魅力或伯乐。</small></details>'+
    list.map((l,i)=>entry(game,city,l,i)).join('')+'</div>';
}

export function pursuitPreview(game,city,pending) {
  const lead=leads(city).find(l=>l.id===pending.targetId);
  const actor=city.generals.find(p=>p.id===pending.selectedIds[0]);
  if(!actor || !lead) return '先选主办';
  const gain=inquiryGain(game,actor,lead,pending.selectedIds.length>1);
  return '预计 '+lead.progress+' → '+Math.min(100,lead.progress+gain);
}

export function askInformant(game,query) {
  const name=query.trim();
  if(!name) return '可问武将姓名，探听方位。无需花费政令。';
  const arrival=game.state.arrivals?.find(a=>a.general.name===name);
  if(arrival) return name+'尚未登场，请待来日再问。';
  for(const c of game.cities) {
    const p=c.generals.find(g=>g.name===name);
    if(!p) continue;
    if(p.status==='free') {
      const region=c.owner===game.player?c.name+'一带':c.owner?c.owner+'治下':'无主之地';
      return '曾有人在'+region+'见过'+name+'。'+(p.patron?introduction(game,p):'可在当地访贤。');
    }
    if(p.status==='active') return name+'正效力于'+p.owner+'。'+(p.owner===game.player?'现驻'+c.name+'。':'');
    if(p.formerOwner===game.player && c.owner) return name+'被押在'+c.name+'，可从己城「外交 · 换俘赎将」接回。';
    return name+'眼下身陷囹圄。';
  }
  return '尚无此人的确切消息。';
}

export function discoveryArchive(game) {
  const cards=game.ownedCities().flatMap(city=>leads(city).map((l,i)=>entry(game,city,l,i)));
  return '<div class="inquiry"><label>向线人打听<input data-ask-officer placeholder="输入武将全名" maxlength="12" autocomplete="off"></label>'+
    '<p data-answer aria-live="polite">'+askInformant(game,'')+'</p>'+
    '<div class="command-detail-title">已知线索 '+cards.length+' 条</div>'+
    (cards.join('')||'<p>暂无传闻。可在己方城池的「内政 · 寻访」派人探听。</p>')+
    '<small>每城每月可另追查一条线索。暂停或撤回保留进度，已下达的政令本月照常执行。</small></div>';
}
