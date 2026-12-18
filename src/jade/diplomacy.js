import { foreignOffice, embassyOptions, sendEnvoy, answerEnvoy } from '../game/Diplomacy.js';
import { EXPEDITION_ROUTES, WORLD_MAP_POSITIONS } from '../game/MapData.js';
import { monthIndex } from '../game/Recovery.js';
import { commonEnemies, resources } from '../game/Treaties.js';
import { portraitStyle } from './art.js';

const safe = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const tabs = {map:'舆图', relations:'关系', pacts:'盟约', inbox:'来书', military:'合作', history:'纪事'};
const tones = {own:'我方', alliance:'同盟', truce:'停战', friendly:'友好', hostile:'交恶', neutral:'中立', vacant:'无主'};
const signed = n => n > 0 ? '+' + n : String(n);
const date = n => Math.floor((n-1)/12) + ' 年 ' + ((n-1)%12+1) + ' 月';
const compact = n => n > 1 ? '余 ' + n + ' 月' : '本月到期';
const refusal = '双方关系 −2，三个月内不能再议。';
const publicView = {publicOnly:true};
const shipment = kind => ['gift','request','give'].includes(kind);
const unavailable = '对方暂时无法交割。未扣除金粮、兵力或使者体力。';
const includes = (pact,name) => pact.a === name || pact.b === name;
const counterpart = (pact,name) => pact.a === name ? pact.b : pact.a;
const cooperation = '同月攻打同一座城，可由两路合围，合计最多 20 将。先出兵的一方得城，盟军携余粮归建。';

function portrait(name) {
  const style = portraitStyle(name);
  return `<i class="fo-face" style="${style}" aria-hidden="true">${style?'':safe(name.charAt(0))}</i>`;
}
function badge(tone,text=tones[tone]) {
  return `<span class="fo-badge" data-tone="${tone}">${safe(text)}</span>`;
}
function mood(ruler,player) {
  if (!ruler) return 'vacant';
  if (ruler.name === player) return 'own';
  return ruler.treaty?.kind || (ruler.relation < 0 ? 'hostile' : ruler.relation > 0 ? 'friendly' : 'neutral');
}
function action(name,text,attributes='',classes='') {
  return `<button data-action="embassy-${name}" ${attributes} class="${classes}">${text}</button>`;
}
function approach(ruler,label) {
  return action('approach',safe(label),`data-ruler="${safe(ruler)}"`,'button primary');
}
function notices(office) {
  return office.warnings.map(w => `<p class="fo-alert">${safe(w.text)}${w.left>0?' · '+compact(w.left):''}</p>`).join('');
}
function dispatches(office,player,filter) {
  const entries = filter ? office.history.filter(h => includes(h,filter) && includes(h,player)).slice(0,4) : office.history;
  return entries.length ? `<ol class="fo-diary">${entries.map(h =>
    `<li><time>${date(h.month)}</time>${safe(h.text)}</li>`).join('')}</ol>` :
    `<p class="fo-empty">${filter?'两家往来将记于此。':'暂无外交纪事。使节往返、缔约和背约都会留在此处。'}</p>`;
}

function situation(office,byOwner) {
  const joint = office.rulers.filter(r=>r.count===office.size).length;
  return `<div class="fo-overview"><details class="fo-era">
    <summary><strong>${safe(office.stage)}</strong><span>${safe(office.leader)}${joint>1?'等 '+joint+' 家并列':'居首'} · ${office.size} 城</span></summary>
    <p>以领城最多的诸侯为准，连续两月达到新阶段才改判。</p>
    <ol>${['群雄割据','诸侯争霸','天下鼎立','一统之争'].map((name,i)=>
      `<li class="${office.stage===name?'now':''}">${name}<small>${['1 – 5 城','6 – 12 城','13 – 22 城','23 城起'][i]}</small></li>`).join('')}</ol>
  </details>${action('mode',byOwner?'看城名':'看诸侯',`aria-pressed="${!!byOwner}"`)}</div>
  ${office.pendingStage?`<p class="fo-alert">形势有变。若下月维持，天下将进入「${safe(office.pendingStage)}」。</p>`:''}`;
}

function ratings(ruler) {
  return `<div class="fo-ratings">${[['关系',ruler.relation],['信任',ruler.trust]].map(([label,value])=>
    `<span>${label} <b class="${value<0?'negative':''}">${signed(value)}</b></span>`).join('')}</div>`;
}

function rulerInfo(ruler) {
  const treaty = ruler.treaty;
  return `<div class="fo-ruler">
    ${portrait(ruler.name)}
    <div><strong>${safe(ruler.name)}</strong> · ${ruler.count} 城
      ${badge(mood(ruler),treaty?tones[treaty.kind]+' · '+compact(treaty.left):undefined)}
      ${ratings(ruler)}</div>
  </div>`;
}

// Same roads as the campaign board. A small label nudge keeps 晋阳 and 河内 clear.
const points = {...WORLD_MAP_POSITIONS, 河内:[122,79]};
const roads = EXPEDITION_ROUTES.map(([a,b])=>{
  const [x,y] = points[a], [u,v] = points[b];
  return `M${x} ${y}L${u} ${v}`;
}).join('');

function cityPicker(cities,target) {
  return `<select data-embassy-field="city" aria-label="选择城池">${cities.map(c=>
    `<option value="${c.id}" ${c===target?'selected':''}>${safe(c.name)} · ${safe(c.owner||'无主')}</option>`).join('')}</select>`;
}

function scouting(game,city,target,choices) {
  if (!target || target.owner===game.player) return '';
  const intel=game.cityIntel(target);
  const report=intel ? `${game.currentCityIntel(target)?'本月侦察':'侦察旧报'} · ${intel.year} 年 ${intel.month} 月 · 守军 ${intel.totalTroops}` : '守军未知 · 暂无侦察记录';
  const rule=game.rules.scout;
  const reasons=[];
  if (city.owner!==game.player) reasons.push('请从己方城池出发');
  else if (!rule || game.battle || game.state.winner) reasons.push('当前无法执行侦察指令');
  else {
    if (city.money<rule.money) reasons.push(`金不足，尚缺 ${rule.money-city.money} 金`);
    if (city.acted) reasons.push('本城本月已行动');
    else if (!game.availableGenerals(city.id,'scout').length) reasons.push(`无可用武将，须有体力至少 ${rule.stamina} 的待命将`);
  }
  return `<section class="fo-scout">
    ${choices?`<label class="fo-pick">侦察目标${cityPicker(choices,target)}</label>`:''}
    <p>${safe(report)}</p>
    <div><span>${safe(city.name)}出发${rule?`<small>${rule.money} 金 · ${rule.stamina} 体力 · 一将一令</small>`:''}</span>
      <button data-action="scout-foreign" data-id="${target.id}" ${reasons.length?'disabled':''}>侦察${safe(target.name)}</button></div>
    ${reasons.length?`<p class="fo-alert">${reasons.join('；')}</p>`:''}
  </section>`;
}

function atlas(game,city,office,peers,draft,selection) {
  const rulers = new Map(office.rulers.map(r=>[r.name,r]));
  const selected = game.cities.find(c=>c.id===draft.cityId) ||
    game.cities.find(c=>c.owner===selection?.name);
  const ruler = rulers.get(selected?.owner);
  const markers = game.cities.map(c=>{
    if (!points[c.name]) return '';
    const [x,y] = points[c.name];
    const chosen = ruler && ruler.name===c.owner;
    const label = draft.byOwner ? c.owner || '无主' : c.name;
    return action('city',`<span class="${label.length>2?'fo-long':''}">${safe(label)}</span>`,
      `data-tone="${mood(rulers.get(c.owner),game.player)}" data-city="${c.id}" aria-pressed="${selected===c}"
       aria-label="${safe(c.name)}，${safe(c.owner||'无主')}" style="left:${x/3.6}%;top:${y/3}%"`,
      'fo-city'+(chosen?' fo-holding':''));
  }).join('');
  return situation(office,draft.byOwner) + notices(office) + `
    <div class="fo-atlas" role="group" aria-label="天下城池，点选城名可查归属">
      <svg viewBox="0 0 360 300" preserveAspectRatio="none" aria-hidden="true"><path d="${roads}"/></svg>
      ${markers}
    </div>
    ${scouting(game,city,selected)}
    <div class="fo-key">${Object.keys(tones).map(tone=>badge(tone)).join('')}</div>
    <div class="fo-pick">
      ${cityPicker(game.cities,selected)}
      <select aria-label="选择交涉诸侯" data-embassy-field="ruler">
        ${!ruler || ruler.name===game.player?'<option value="">选择诸侯</option>':''}
        ${peers.map(r=>`<option value="${safe(r.name)}" ${r.name===ruler?.name?'selected':''}>${safe(r.name)} · ${r.count} 城</option>`).join('')}
      </select>
    </div>
    ${ruler && ruler.name!==game.player?rulerInfo(ruler):selected?.owner?'<p class="fo-empty">点选他方城池或从名册中选择交涉对象。</p>':''}`;
}

// Keep each target large enough for a thumb. Pagination rather than shrinking
// nodes keeps the board legible even with 19 rulers in the opening scenario.
function relations(game,office,peers,draft) {
  const focus = office.rulers.find(r=>r.name===draft.focus)?.name || game.player;
  const pactWith = r => office.treaties.find(p=>includes(p,focus) && includes(p,r.name));
  const others = office.rulers.filter(r=>r.name!==focus).sort((a,b)=>
    Number(!!pactWith(b))-Number(!!pactWith(a)) || (b.name===game.player)-(a.name===game.player) || b.count-a.count);
  const pages = Math.max(1,Math.ceil(others.length/8));
  const page = Math.min(draft.page||0,pages-1);
  const list = others.slice(page*8,page*8+8);
  const rows = Math.max(3,Math.ceil(list.length/2));
  const paths = [];
  const nodes = list.map((r,i)=>{
    const right = i%2;
    const n = Math.ceil((list.length-right)/2);
    const y = (Math.floor(i/2)+.5+(rows-n)/2)*100/rows;
    const pact = pactWith(r);
    const ours = focus===game.player || r.name===game.player;
    const peer = r.name===game.player ? peers.find(p=>p.name===focus) : r;
    const tone = pact?.kind || (ours?mood(peer):'neutral');
    const status = pact ? tones[tone]+' '+pact.left+'月' : ours ? '关系 '+signed(peer.relation) : '无约';
    paths.push(`<path data-tone="${tone}" d="M50 50 L${right?71:29} ${y}"/>`);
    return action('focus',`<b>${safe(r.name)}${r.name===game.player?' · 我':''}</b><small>${status}</small>`,
      `data-ruler="${safe(r.name)}" data-tone="${tone}" style="${right?'right':'left'}:0;top:${y}%"`,'fo-node');
  }).join('');
  const pager = pages>1 ? `<div class="fo-pager">
    ${action('page','‹ 上页',`data-page="${page-1}" ${page?'':'disabled'}`)}
    <span>第 ${page+1} / ${pages} 页</span>
    ${action('page','下页 ›',`data-page="${page+1}" ${page+1<pages?'':'disabled'}`)}</div>` : '';
  const treaties = office.treaties.filter(p=>includes(p,focus));
  return `<div class="fo-bar"><strong>诸侯关系图</strong>${focus===game.player?'点选诸侯切换视角':
    action('focus','回到我方',`data-ruler="${safe(game.player)}"`)}</div>
    <div class="fo-network" style="--rows:${rows}">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${paths.join('')}</svg>
      <div class="fo-center">${portrait(focus)}<strong>${safe(focus)}</strong><small>${focus===game.player?'我方':'观察中'}</small></div>
      ${nodes}
    </div>${pager}
    ${focus!==game.player?rulerInfo(peers.find(p=>p.name===focus)):''}
    <h3>${safe(focus)}的盟约</h3>
    ${treaties.map(p=>pactRow(game,p,focus)).join('')||'<p class="fo-empty">尚未与其他诸侯订约。</p>'}`;
}

function pactRow(game,pact,focus) {
  const other = counterpart(pact,focus);
  const expiry = date(monthIndex(game.state)+pact.left-1);
  const ours = includes(pact,game.player);
  const party = ours ? counterpart(pact,game.player) : other;
  const names = focus ? other : pact.a+' · '+pact.b;
  return action(ours?'approach':'inspect',`<span><b>${safe(names)}</b> ${badge(pact.kind)}
    <small>${expiry}底届满 · ${compact(pact.left)}</small>
    ${pact.target?`<small class="fo-campaign">共讨${safe(pact.target)} · ${compact(pact.campaignLeft)}</small>`:''}
  </span><span>${ours?'交涉':'关系图'} ›</span>`,`data-ruler="${safe(party)}"`,'fo-row');
}

function pacts(game,office) {
  const sorted = [...office.treaties].sort((a,b)=>a.left-b.left);
  const own = sorted.filter(p=>includes(p,game.player));
  const other = sorted.filter(p=>!includes(p,game.player));
  return notices(office) + `<h3>我方盟约 · ${own.length}</h3>
    ${own.map(p=>pactRow(game,p,game.player)).join('')||'<p class="fo-empty">尚无盟约。可从舆图选择诸侯，商议停战或结盟。</p>'}
    ${own.some(p=>p.target)?`<p class="fo-note">${cooperation}</p>`:''}
    <h3>各方盟约 · ${other.length}</h3>
    ${other.map(p=>pactRow(game,p)).join('')||'<p class="fo-empty">暂无其他势力订约。</p>'}`;
}

// The only information used here is public ownership and the campaign roads.
// Two rulers may border the same foe but have no common city to besiege.
function fronts(game,partner,target) {
  const frontier = name => new Set(game.cities.filter(c=>c.owner===name)
    .flatMap(c=>game.adjacent(c)).filter(c=>c.owner===target).map(c=>c.name));
  const ours=frontier(game.player), theirs=frontier(partner);
  const shared=[...ours].filter(name=>theirs.has(name));
  const separate = (name,places) => safe(name)+'可攻'+safe([...places].join('、'));
  const info=shared.length ? '两路均可攻'+safe(shared.join('、'))+'，同月合围最多 20 将。' :
    !ours.size || !theirs.size ? '战线已变，暂时无法同时进攻。' :
    '目前只能分兵牵制。'+separate('我方',ours)+'，'+separate(partner,theirs)+'。';
  return `<p class="fo-note">${info}</p>`;
}

function balance(game,p) {
  if (!p || !['request','give','gift'].includes(p.kind)) return '';
  const local = p.from===game.player;
  const seat=game.city(local?p.cityId:p.otherId);
  const resource=p.kind==='gift'?'money':p.resource;
  const [unit,quantity]=resources[resource];
  const receiving=(p.kind==='request')===local;
  if (!seat || seat.owner!==game.player) return '';
  return `<p class="${receiving?'fo-note':'fo-alert'}">履约时，${safe(seat.name)}${receiving?'收取':'拨出'} ${quantity} ${unit}。本城现有 ${seat[resource]} ${unit}。</p>`;
}

function military(game,peers) {
  const row=r=>{
    const pact=r.treaty;
    const targets=pact?.target?[]:commonEnemies(game,game.player,r.name);
    const detail=pact?.target?`共讨${pact.target} · ${compact(pact.campaignLeft)}`:
      targets.length?'共同战线：'+targets.join('、'):'暂无共同战线';
    return action('approach',`<span><b>${safe(r.name)}</b> ${badge(mood(r))}
      <small>${safe(detail)}</small></span><span>交涉 ›</span>`,`data-ruler="${safe(r.name)}"`,'fo-row')+
      (pact?.target?fronts(game,r.name,pact.target):'');
  };
  const allies=peers.filter(r=>r.treaty?.kind==='alliance');
  return `<h3>同盟与互援</h3><p class="fo-note">与盟友交涉，可请求或提供兵、粮、金。${cooperation}</p>
    ${allies.map(row).join('')||'<p class="fo-empty">尚无同盟。</p>'}
    <h3>商议合讨</h3><p class="fo-note">双方须各有道路可攻同一势力，且都未与其订约。</p>
    ${peers.filter(r=>!allies.includes(r)).map(row).join('')}`;
}

function letterCard(game,letter,direct=false) {
  const id = `data-id="${safe(letter.id)}"`;
  return `<article class="fo-letter">
    <div class="fo-bar">${portrait(letter.from)}<b>${safe(letter.from)}来使</b><em>${compact(letter.left)}</em></div>
    <strong>${safe(letter.title)}</strong><p>${safe(letter.detail)}</p>
    ${balance(game,letter)}
    ${letter.reason?`<p class="fo-alert">${safe(letter.reason)}</p>`:''}
    <div class="fo-replies${direct?' fo-direct':''}">
      ${direct?'':action('approach','查看诸侯',`data-ruler="${safe(letter.from)}"`)}
      ${action('reply','婉拒',id+' data-accept="no"')}
      ${action('reply','审阅答允',id+' data-accept="yes"'+(letter.reason?' disabled':''),'fo-yes')}
    </div>
  </article>`;
}

function mailbox(game,office) {
  return notices(office) + `<h3>待复国书 · ${office.inbox.length}</h3>
    ${office.inbox.map(letter=>letterCard(game,letter)).join('') || '<p class="fo-empty">暂无来使。各方提议会在这里等候答复，逾期自行失效。</p>'}`;
}

function profile(game,city,ruler,office,draft) {
  const options = embassyOptions(game,city,ruler.name,publicView);
  const order = (o,body,style) => action('case',body,
    `data-key="${safe(o.key)}" data-kind="${o.kind}" ${o.reason?'disabled':''}`,style);
  const group = (title,kinds) => {
    const choices = options.filter(o=>kinds.includes(o.kind));
    if (!choices.length) return '';
    return `<h3>${title}</h3>`+choices.map(o=>order(o,
      `<span><b>${safe(o.title)}</b>${o.detail?`<small>${safe(o.detail)}</small>`:''}
        ${o.reason?`<small class="fo-reason">${safe(o.reason)}</small>`:o.response?`<small class="${o.accepted===false?'fo-reason':'fo-forecast'}">${safe(o.response)}</small>`:''}</span>
       <span aria-hidden="true">${o.reason?'—':'›'}</span>`,'fo-row')).join('');
  };
  const supplies = (title,kind) => {
    const choices = options.filter(o=>o.kind===kind);
    if (!choices.length) return '';
    const common = choices.every(o=>o.reason===choices[0].reason) && choices[0].reason;
    return `<h3>${title}</h3>${common?`<p class="fo-reason">${safe(common)}</p>`:''}
      <div class="fo-aid">${choices.map(o=>{
        const [unit,amount]=resources[o.p.resource];
        const hint=common?'':o.reason || (o.accepted===false?'将被拒绝':'查看条件 ›');
        return order(o,`<b>${amount} ${unit}</b>${hint?`<small class="${o.reason||o.accepted===false?'fo-reason':'fo-forecast'}">${safe(hint)}</small>`:''}`,'');
      }).join('')}</div>`;
  };
  const cities = game.cities.filter(c=>c.owner===ruler.name);
  const target = cities.find(c=>c.id===draft.cityId) || cities[0];
  const treaty = ruler.treaty;
  const release = options.find(o=>o.kind==='break');
  return rulerInfo(ruler)+`
    <div class="fo-style"><p><b>${safe(ruler.style)}</b>　${safe(ruler.policy)}</p>
      ${ruler.weakness?`<p>弱点　${safe(ruler.weakness)}</p>`:''}
      <div class="fo-bar"><details><summary>辖城 · ${cities.length}</summary><p>${safe(cities.map(c=>c.name).join('、'))}</p></details>
        ${release?order(release,'毁约条件 ›','fo-release'):''}</div>
    </div>
    ${office.inbox.some(p=>p.from===ruler.name)?action('pending','使者正在等候答复　查看国书 ›','','fo-pending'):''}
    ${scouting(game,city,target,cities)}
    ${treaty?.target?`<p class="fo-note">共讨${safe(treaty.target)} · ${compact(treaty.campaignLeft)}。${cooperation}</p>${fronts(game,ruler.name,treaty.target)}`:''}
    ${treaty?.kind==='alliance'?'':group('修好与缔约',['truce','alliance','gift'])}
    ${!treaty?.target?group('联合讨伐',['campaign']):''}
    ${supplies('请求支援','request')}
    ${supplies('援助对方','give')}
    ${treaty?.kind==='alliance'?group('赠送礼金',['gift']):''}
    <h3>近期往来</h3>${dispatches(office,game.player,ruler.name)}`;
}

function terms(game,ruler,option,issue) {
  const danger = option.kind==='break';
  const problem=option.reason || issue;
  return rulerInfo(ruler)+`<article class="fo-letter">
    <h3>拟呈国书</h3><strong>${safe(option.title)}</strong>
    <p>${safe(option.detail)}</p>
    ${option.kind==='campaign'?fronts(game,ruler.name,option.p.target):''}
    ${balance(game,option.p)}
    ${option.response?`<p class="${danger||option.accepted===false?'fo-alert':'fo-note'}">${safe(option.response)}${option.accepted===false?'被拒后'+refusal:''}</p>`:''}
    <div class="fo-cost">${safe(option.cost)}</div>
    ${problem?`<p class="fo-alert" role="status">${safe(problem)}</p>`:''}
  </article>
  <p class="fo-footnote">${danger?'毁约立即生效，其他诸侯也会降低对我方的信任。':
    shipment(option.kind)?'确认时复核交割条件。无法交割则不遣使，也不收费。':'确认后立即遣使，消耗使者本月行动。'}</p>`;
}

// All UI state is transient. Only confirmed orders and replies touch the game.
export function diplomacySheet(game,city,draft,{commandSheet,btn}) {
  const office = foreignOffice(game,publicView);
  const peers = office.rulers.filter(r=>r.name!==game.player);
  const pane = draft.tab || 'map';
  const direct = draft.letterId!=null;
  const owner = pane==='map' && draft.cityId!=null ? game.city(draft.cityId)?.owner : draft.ruler;
  const current = peers.find(r=>r.name===owner);
  const selected = current || (draft.cityId==null && peers[0]);
  const origin=safe(draft.originLabel || '返回外交');
  let title = '外交总览', group = pane, backLabel = origin, primary = '';
  let subtitle = date(monthIndex(game.state))+' · '+office.rulers.length+' 家诸侯';
  let body;
  if (draft.receipt) {
    group='receipt'; title='使节回报'; backLabel=direct?origin:'返回';
    body=`<article class="fo-letter"><h3>国书已复</h3><p role="status">${safe(draft.receipt)}</p></article>`+
      (current?rulerInfo(current):'');
    if (!direct && office.inbox.length) primary=btn('外交来书','embassy-pending','primary');
  } else if (direct && !draft.reply) {
    const letter=office.inbox.find(l=>String(l.id)===String(draft.letterId) && l.left>0);
    group='letter-'+draft.letterId; title='待复国书'; subtitle=date(monthIndex(game.state));
    body=letter?letterCard(game,letter,true):'<p class="fo-alert">这封国书已失效或已答复。</p>';
  } else if (draft.reply) {
    const letter = office.inbox.find(l=>String(l.id)===draft.reply.id && l.left>0);
    group='confirm'; title=draft.reply.accept?'答允来使':'婉拒来使'; backLabel='暂不答复';
    const problem = draft.reply.accept && (letter?.reason || draft.issue);
    const blocked = !letter || !!problem;
    body=letter?`<article class="fo-letter"><div class="fo-bar">${portrait(letter.from)}<b>${safe(letter.from)}来使</b><em>${compact(letter.left)}</em></div>
      <strong>${safe(letter.title)}</strong><p>${safe(letter.detail)}</p>
      ${letter.kind==='campaign'?fronts(game,letter.from,letter.target):''}
      ${draft.reply.accept?balance(game,letter):''}
      ${problem?`<p class="fo-alert" role="status">${safe(problem)}</p>`:''}
      <p class="fo-cost">${draft.reply.accept?'答允后立即履约。':'婉拒后'+refusal}</p></article>`:'国书已失效。';
    primary=btn(draft.reply.accept?'确认答允':'确认婉拒','embassy-answer','primary',blocked);
  } else if (current && draft.key!=null) {
    const option = embassyOptions(game,city,current.name,publicView).find(o=>o.key===draft.key);
    group='confirm'; title='核定国书'; backLabel='返回修改';
    subtitle=city.name+' · 城库 '+city.money+' 金';
    body=option?terms(game,current,option,draft.issue):'条件已变，请回到诸侯详情重新商议。';
    primary=btn(option?.kind==='break'?'确认毁约':option?.accepted===false?'仍要遣使':'确认遣使','embassy-dispatch',
      'primary'+(option?.kind==='break'?' fo-break':''),!option||!!option.reason||!!draft.issue);
  } else if (current && draft.profile) {
    group='profile-'+current.name; title='与'+current.name+'交涉'; backLabel=draft.directProfile?origin:'返回'+tabs[pane];
    subtitle=city.name+' · 城库 '+city.money+' 金';
    body=profile(game,city,current,office,draft);
  } else {
    const nav = Object.entries(tabs).map(([id,text])=>action('tab',
      text+(id==='inbox' && office.inbox.length?`<i>${office.inbox.length}</i>`:''),
      `data-tab="${id}" aria-pressed="${pane===id}"`)).join('');
    body=`<nav class="fo-tabs" aria-label="外交总览">${nav}</nav>`;
    if (pane==='map') {
      body+=atlas(game,city,office,peers,draft,selected);
      if (selected) primary=approach(selected.name,'与'+selected.name+'交涉');
    } else if (pane==='relations') {
      body+=relations(game,office,peers,draft);
      if (peers.some(r=>r.name===draft.focus)) primary=approach(draft.focus,'与'+draft.focus+'交涉');
    } else if (pane==='pacts') body+=pacts(game,office);
    else if (pane==='inbox') body+=mailbox(game,office);
    else if (pane==='military') body+=military(game,peers);
    else body+='<h3>诸侯往来</h3>'+dispatches(office,game.player);
  }
  return commandSheet(city,title,`<div class="fo">${body}</div>`,{
    group:'embassy-'+group,subtitle,backAction:'embassy-back',backLabel,primary
  });
}

export function diplomacyAction(game,city,draft,element) {
  const {action,tab,ruler,page,key,id,accept,embassyField} = element.dataset;
  delete draft.issue;
  if (embassyField==='ruler') {
    if (element.value) Object.assign(draft,{ruler:element.value,cityId:null});
  } else if (action==='embassy-tab' || action==='embassy-pending') {
    Object.assign(draft,{tab:tab||'inbox',profile:false,directProfile:false,key:null,reply:null,receipt:null});
  } else if (action==='embassy-city' || embassyField==='city') {
    const target = game.city(Number(element.dataset.city ?? element.value));
    Object.assign(draft,{cityId:target.id,ruler:target.owner});
  } else if (action==='embassy-mode') {
    draft.byOwner=!draft.byOwner;
  } else if (action==='embassy-focus' || action==='embassy-inspect') {
    Object.assign(draft,{focus:ruler,page:0,tab:'relations'});
  } else if (action==='embassy-page') {
    draft.page=Number(page);
  } else if (action==='embassy-approach') {
    const keep=draft.cityId!=null && game.city(draft.cityId)?.owner===ruler;
    Object.assign(draft,{profile:true,ruler,cityId:keep?draft.cityId:null});
  } else if (action==='embassy-case') {
    draft.key=key;
  } else if (action==='embassy-reply') {
    if (draft.letterId==null || String(id)===String(draft.letterId)) draft.reply={id:String(id),accept:accept==='yes'};
  } else if (action==='embassy-dispatch' || action==='embassy-answer') {
    let message;
    if (action==='embassy-dispatch') {
      const option=embassyOptions(game,city,draft.ruler,publicView).find(o=>o.key===draft.key);
      if (!option || option.reason) throw Error(option?.reason || '条件已变，请重新商议');
      // The preview binds the ruler, origin, resource, envoy and month.
      // The engine may choose another reachable storehouse on their side.
      const actual=shipment(option.kind) ? embassyOptions(game,city,draft.ruler)
        .find(o=>o.kind===option.kind && o.p.resource===option.p.resource) : option;
      if(!actual || actual.reason) {
        draft.issue=unavailable;
        return {};
      }
      message=sendEnvoy(game,city,draft.ruler,actual.key);
    } else {
      const letter=foreignOffice(game).inbox.find(l=>String(l.id)===draft.reply?.id);
      if (!letter || letter.left<=0) throw Error('这封国书已失效');
      if(draft.reply.accept && letter.reason) {
        const visible=foreignOffice(game,publicView).inbox.find(l=>l.id===letter.id);
        draft.issue=visible?.reason || unavailable;
        return {};
      }
      message=answerEnvoy(game,letter.id,draft.reply.accept);
      draft.ruler=letter.from;
      draft.cityId=null;
    }
    Object.assign(draft,{receipt:message,key:null,reply:null});
    return {message};
  } else if (action==='embassy-back') {
    if (draft.receipt && draft.letterId!=null) return {back:true};
    if (draft.receipt) draft.receipt=null;
    else if (draft.reply) draft.reply=null;
    else if (draft.key!=null) draft.key=null;
    else if (draft.profile && !draft.directProfile) draft.profile=false;
    else return {back:true};
  }
  return {};
}
