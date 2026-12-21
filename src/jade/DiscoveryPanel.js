import {introduction, directions, leads, checkLead, disclosure, inquiryGain, searchReason, searchChances, itemTier, namedTreasureRumours, treasureAlternatives} from '../game/Discovery.js';

import {legendOf,legendRoute,rewardFor} from '../game/RelicStories.js';
import {knownHoldings,missingTreasureStores} from '../game/TreasureLedger.js';
const safe=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const attr=value=>safe(value).replaceAll('"','&quot;');
const button=(action,id,label,extra='')=>'<button type="button" data-action="'+action+'" data-id="'+id+'" '+extra+'>'+safe(label)+'</button>';
const toggle=b=>'aria-pressed="'+!!b+'"';
function legendChoice(city,lead,pending) {
  const story=legendOf(lead);
  if(!story) return '';
  const route=legendRoute(city,lead,pending.legendRoute);
  const benefit=rewardFor(city,story);
  const pay=benefit.label+(benefit.value?' +'+benefit.value:'已满');
  const effects={swift:'每月进度 +10，基础上限 45',pledge:'完成时'+pay};
  if(lead.route) return '<p class="legend-path">'+story[route]+' · '+effects[route]+'</p>';
  return '<div class="realm-options pair legend-path">'+['swift','pledge'].map(key=>
    '<button data-action="legend-route" data-id="'+key+'" '+toggle(route===key)+'><b>'+story[key]+'</b><span>'+
    (key==='swift'?'每月 +10，基础上限 45':pay)+'</span></button>').join('')+'</div>'+
    '<small>明察另加 10。首次推进后路线固定，城池收益以完成时为准。</small>';
}

function entry(game,city,lead,index,canIssue=true) {
  const track=city.tracking?.id===lead.id?city.tracking:null;
  const actor=track && game.generals(city.id).find(p=>p.id===track.actor);
  const assigned=game.treasureInvestigator(city);
  const scholar=lead.kind==='talent';
  const waiting=track && (track.paused?'已暂停':city.domesticDelegation?.paused?'本月暂停':!actor?'主办已离城':
    !assigned && (actor.stamina<8 || game.orderFor(actor.id))?'本月休整':'逐月追查');
  const story=legendOf(lead);
  const title=city.name+' · '+lead.name+'　'+(scholar?'访贤':itemTier(lead.name));
  const can=game.availableGenerals(city.id,'investigate').some(g=>!checkLead(game,city,lead,g));
  const controls=canIssue && !assigned && can && !city.acted ? button('pursue-treasure',index,track?'另派人选':'去追查','data-city="'+city.id+'"'):'';
  const mode=track?.paused?'resume':'pause';
  return '<section class="inquiry-entry"><strong>'+safe(title)+'</strong><span>'+lead.progress+' / 100</span>'+
    '<progress max="100" value="'+lead.progress+'"></progress><p>'+safe(disclosure(game,city,lead))+'</p>'+
    (canIssue && lead.route?'<small>已选 · '+story[lead.route]+'</small>':'')+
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
    const skill=lead.kind==='talent'?'交涉 · 游说':'智力 · 谋略';
    const bonus=game.localBenefit(city,lead.kind);
    return '<div class="inquiry">'+entry(game,city,lead,0,false)+legendChoice(city,lead,pending)+
      '<div class="realm-options pair">'+button('inquiry-period',0,'仅本月',toggle(!period))+
      button('inquiry-period',1,'逐月追查',toggle(period))+'</div><p>'+
      (period?'逐月占用主办 1 令、8 体力。手动下令优先，协办仅限本月。':'先选主办，可再选一名协办。')+
      '</p><small>主办基础 25，走访乡老改为 15。'+skill+'，属性达 80、修习相符各 +5。协办最多 +10，主办有明察另加 10。'+
      (bonus?safe(city.name)+'追查每月另加 '+bonus+'。':'')+'</small></div>';
  }
  const direction=pending.direction||'balanced';
  const reason=searchReason(game,city,direction);
  const actor=city.generals.find(p=>p.id===pending.selectedIds?.[0]);
  const chances=searchChances(game,city,actor,direction);
  const [meet,person,get,item,event,other]=chances || [];
  const bonus=person && game.localBenefit(city,'talentLead') || item && game.localBenefit(city,'treasureLead');
  const note=bonus?safe(city.name)+(game.localBenefit(city,'talentLead')?'的人物':'的宝物')+'线索权重已加 '+bonus+'。':'';
  const known=list.length ? '<div class="local-inquiries"><h3>本城线索 · '+list.length+' 条</h3>'+
    list.map((l,i)=>entry(game,city,l,i)).join('')+'</div><h3>寻访新消息</h3>' : '';
  return '<div class="inquiry">'+known+'<div class="realm-options">'+Object.entries(directions).map(([id,[label]])=>
    button('search-direction',id,label,toggle(id===direction))).join('')+'</div>'+
    (reason?'<p class="blocked">'+safe(reason)+'</p>':'<p>每城每月一次。连续两次未得本方向新发现，下次必得线索。</p>')+
    (chances && !reason?'<details><summary>寻访机缘</summary><p>遇贤 '+meet+'% · 人物线索 '+person+'%<br>得宝 '+get+'% · 宝物线索 '+item+'%<br>奇遇 '+event+'% · 零星收获或无消息 '+other+'%</p>'+
    '<small>'+note+(actor?'按'+safe(actor.name)+'出访估算。':'选将前不计须伯乐亲访的相遇与得宝。')+
    '月末以本城可访对象为准，遇贤后还须说服对方。</small></details>':'')+'</div>';
}

export function pursuitPreview(game,city,pending) {
  const lead=leads(city).find(l=>l.id===pending.targetId);
  const actor=city.generals.find(p=>p.id===pending.selectedIds[0]);
  if(!actor || !lead) return '先选主办';
  if(checkLead(game,city,lead,actor))return '请先选择合适的主办';
  const gain=inquiryGain(game,actor,lead,pending.selectedIds.length>1,pending.legendRoute);
  return '预计 '+lead.progress+' → '+Math.min(100,lead.progress+gain);
}

export function askInformant(game,query) {
  const name=query.trim();
  if(!name) return '打听武将或宝物，不消耗政令。';
  if(game.good(name)) return treasureReply(game,name,namedTreasureRumours(game,name)).text;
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

function canStartPursuit(game, city, lead) {
  const assigned = game.treasureInvestigator(city);
  return assigned ? assigned.targetId === lead.id
    : game.availableGenerals(city.id,'investigate').some(person => !checkLead(game,city,lead,person));
}

function treasureReply(game, name, rumours) {
  const holdings = knownHoldings(game).filter(row => row.name === name);
  const locations = holdings.map(row => row.location);
  const knownIds = new Set(holdings.map(row => row.itemId));
  const confiscations = holdings.filter(row => row.canConfiscate);
  let accessible = confiscations.length>0 || holdings.some(row => row.group === 'stored' || row.group === 'worn');
  for (const city of game.ownedCities()) for (const lead of leads(city)) {
    if (lead.kind !== 'treasure' || lead.name !== name) continue;
    knownIds.add(lead.id);
    const canPursue = canStartPursuit(game,city,lead);
    accessible ||= canPursue;
    locations.push(city.name+' · 已有线索'+(canPursue ? '，可追查' : '，本月暂无主办'));
  }
  for (const {city,item} of rumours) {
    knownIds.add(item.id);
    const candidate = {kind:'treasure',id:item.id,owner:city.owner};
    accessible ||= canStartPursuit(game,city,candidate);
  }
  for (const cityName of new Set(rumours.map(row => row.city.name))) locations.push(cityName+' · 可登记传闻');
  for (const cityName of missingTreasureStores(game,name,knownIds)) locations.push(cityName+' · 原藏已不在本城，去向待查');
  if (locations.length) return {text: name+'　'+locations.join('。'), accessible, confiscations};
  const hint = itemTier(name)==='神器' ? '神器随持有者流转，或在驻军后传出专属故事。'
    : '可在「内政 · 寻访」选择寻宝。';
  return {text:'尚无确切消息。'+hint, accessible:false, confiscations};
}

const equipmentLabels = {speed:'移动力',force:'武力',intelligence:'智力'};

function alternativeOptions(routes, equipmentEffects) {
  if (!routes.length) return '';
  return '<section class="inquiry-alternatives"><h3 class="command-detail-title">己城备选 · '+equipmentLabels[routes[0].stat]+'</h3>'+
    routes.map(({city,item,good,stat,leadIndex,actor,months}) => {
      const details = equipmentEffects?.(good.name).join(' · ') || equipmentLabels[stat]+' +'+good[stat];
      const source = city.name+' · '+(actor ? '已有线索' : '府库可赏赐');
      const timing = actor ? '<small>'+safe(actor.name)+'主办约 '+months+' 次有效追查</small>' : '';
      const action = actor ? button('pursue-treasure',leadIndex,'去追查','data-city="'+city.id+'" data-person="'+attr(actor.id)+'"')
        : button('inquiry-award',attr(item.id),'选受赏武将','data-city="'+city.id+'"');
      return '<div class="inquiry-entry"><strong>'+safe(good.name)+'</strong><span>'+safe(source)+'</span>'+
        '<p>'+safe(details)+'</p>'+timing+'<div class="inquiry-tools">'+action+'</div></div>';
    }).join('')+'</section>';
}

export function informantReply(game, query, equipmentEffects) {
  const name = query.trim();
  const rumours = namedTreasureRumours(game, name);
  const treasure = game.good(name) && treasureReply(game,name,rumours);
  return {
    text: treasure ? treasure.text : askInformant(game,name),
    actions: [
      ...rumours.map(({city,item}) =>
        button('inquiry-register',attr(item.id),city.name+' · 登记线索','data-city="'+city.id+'"')),
      ...(treasure?.confiscations || []).map(row =>
        button('review-confiscate-item',attr(row.itemId),'从'+row.personName+'处没收',
          'data-city="'+row.cityId+'" data-person="'+attr(row.personId)+'"'))
    ].join(''),
    alternatives: treasure && !treasure.accessible ? alternativeOptions(treasureAlternatives(game,name),equipmentEffects) : ''
  };
}

export function discoveryArchive(game, query = '', equipmentEffects) {
  const cards=game.ownedCities().flatMap(city=>leads(city).map((l,i)=>entry(game,city,l,i)));
  const reply = informantReply(game,query,equipmentEffects);
  return '<div class="inquiry"><label>向线人打听<input data-ask-officer value="'+attr(query)+'" placeholder="输入武将或宝物全名" maxlength="12" autocomplete="off"></label>'+
    '<p data-answer aria-live="polite">'+safe(reply.text)+'</p>'+
    '<div class="inquiry-tools named-rumours" data-inquiry-options>'+reply.actions+'</div>'+
    '<div data-inquiry-alternatives>'+reply.alternatives+'</div>'+
    '<button class="treasure-book-link" data-action="open-command" data-id="treasure-book">宝物簿　·　查看去向与来源　›</button>'+
    '<div class="command-detail-title">已知线索 '+cards.length+' 条</div>'+
    (cards.join('')||'<p>暂无传闻。可在己方城池的「内政 · 寻访」派人探听。</p>')+
    '<small>每城每月可另追查一条线索。暂停或撤回保留进度，已下达的政令本月照常执行。</small></div>';
}

const sections={stored:'城中府库',worn:'武将随身',captive:'在押携带',used:'已经使用'};
const ranks=['神器','传世','珍宝','精品','良品'];
export function treasureBook(game,itemPicture,effects) {
  const rows=knownHoldings(game).sort((a,b)=>ranks.indexOf(a.rank)-ranks.indexOf(b.rank)||a.name.localeCompare(b.name,'zh-CN'));
  const count=rows.filter(r=>r.group==='stored'||r.group==='worn').length;
  const blocks=Object.entries(sections).map(([key,label])=>{
    const group=rows.filter(r=>r.group===key);
    if(!group.length) return '';
    return '<details '+(key==='stored'||key==='worn'?'open':'')+'><summary>'+label+'　'+group.length+' 件</summary>'+
      group.map(row=>{
        const good=game.good(row.name);
        const text=effects(game,row.name).join(' · ')||good?.description||'';
        return '<article class="treasure-line" data-rank="'+row.rank+'">'+itemPicture(row.name)+
          '<div><strong>'+safe(row.name)+'</strong><em>'+row.rank+'</em>　'+safe(row.location)+
          (text?'<p>'+safe(text)+'</p>':'')+
          '<small>'+safe(row.origin||'来历待考')+'</small></div></article>';
      }).join('')+'</details>';
  }).join('');
  return '<section class="inquiry treasure-book"><div>现有 <b>'+count+'</b> 件 · 不含在押与已用</div>'+
    (blocks||'<p>尚无宝物记载，可在「内政 · 寻访」寻宝。</p>')+'</section>';
}
