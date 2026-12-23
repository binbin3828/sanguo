import { officeSwitch } from './officeSwitch.js';
import { ledgerMark, positionSeal } from './commandBar.js';
import { amountSlider } from './provisions.js';
import { taskBanner } from './page.js';
import {campaignRounds,defenseRounds} from '../game/FrontSupply.js';
import { convoyRoute } from '../game/Convoy.js';
import { commandOf } from '../game/Cultivation.js';
import { policies, isFront, hasAutomation, governanceSettings, troopVacancy } from '../game/Governance.js';
import { autoReplenishEnabled } from '../game/Reinforcement.js';
import { leads } from '../game/Discovery.js';

const fmt = n => n.toLocaleString('zh-CN');
const safe = s => String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const policyName = id => policies[id]?.[0] || '亲理';
const groupNames = {front:'前线诸城',rear:'后方诸城',new:'新占城池'};

export function governanceList(game) {
  const cities = game.ownedCities();
  const active = cities.filter(c=>c.domesticDelegation?.enabled && !c.domesticDelegation.paused);
  const front = cities.filter(c=>isFront(game,c));
  const rear = cities.filter(c=>!front.includes(c));
  const row = city=>{
    const d = governanceSettings(city);
    const vacancy = troopVacancy(game,city);
    const {safeMonths,needed} = game.foodOutlook(city);
    const notes = [
      city.calamity && '灾情',city.famine ? '饥荒' : needed && '缺粮',city.loyalty<50 && '民忠低',
      city.disaster<40 && '防灾低',leads(city).some(l=>l.kind==='treasure') && '宝物线索'
    ].filter(Boolean);
    const tag = d.paused ? '本月暂停' : d.enabled ? policyName(d.policy) : '亲理';
    const permissions = [d.recruit && '募兵',d.replenish!=='off' && '补兵',d.routeId!=null && '运粮'].filter(Boolean);
    return `<button class="realm-row" data-action="realm-edit" data-id="${city.id}">
      <span><b>${safe(city.name)}</b><small>${safe(city.governor || '太守暂缺')}</small></span>
      <span><strong>${tag}</strong><small>${permissions.join(' · ') || '军务亲理'}</small></span>
      <span>缺 ${fmt(vacancy)} 兵<small>余粮 ${safeMonths}${safeMonths===12?'+':''} 月</small></span>
      ${notes.length?`<em>${notes.join('　')}</em>`:''}</button>`;
  };
  const region = (id,list)=>list.length ? `<div class="realm-region">
    <strong>${groupNames[id]} · ${list.length}</strong><button data-action="realm-edit" data-id="${id}">批量设策略</button></div>
    ${list.map(row).join('')}` : '';
  return `<section class="realm"><button class="realm-default" data-action="realm-edit" data-id="new">新占城池 <strong>${policyName(game.state.newCityPolicy)}</strong></button>
    ${front.length?'<button class="supply-entry" data-action="front-supply">前线补给 <strong>调粮与互济</strong></button>':''}
    ${region('front',front)}${region('rear',rear)}
    <p>共 ${cities.length} 城，${active.length} 城已开启内政托管。缺额已扣除后备、在途兵力与本月归队伤兵，粮期按现有驻军估算。</p></section>`;
}

export function governanceDraft(game,id) {
  if (id==='new') return {scope:id,policy:game.state.newCityPolicy || 'manual'};
  if (id==='front' || id==='rear') return {scope:id,policy:null};
  const city=game.city(Number(id));
  if (!city || city.owner!==game.player) throw Error('这座城池已不在治下');
  return {scope:city.id,...governanceSettings(city)};
}

const recommendedGrain=(game,target)=>({targetFood:isFront(game,target)?3000:1000,reserveFood:500});

export function reliefDraft(game,source,target,previous) {
  if(!convoyRoute(game,source.id,target.id))throw Error('粮道已中断，请重新选城');
  const saved=governanceDraft(game,source.id);
  const draft=previous?.scope===source.id ? previous : null;
  if(draft?.routeId===target.id)return draft;
  if(saved.routeId===target.id)return saved;
  // The reserve belongs to the sending city. Preserve an explicit zero, too.
  const {targetFood,reserveFood:minimum}=recommendedGrain(game,target);
  const reserveFood=draft?.reserveFood ?? (saved.routeId==null ? minimum : saved.reserveFood);
  return {...saved,routeId:target.id,allowRisk:true,reserveFood,targetFood};
}

const grainLabels=(city,target)=>({
  targetFood:target.name+'目标存粮',
  reserveFood:city.name+'最低留粮'
});

export function reliefRules(game,d) {
  const labels=grainLabels(game.city(d.scope),game.city(d.routeId));
  return `<p><strong>${safe(labels.targetFood)}</strong><br>希望受援城存下的粮食总量。每月底按缺口补粮，滑至最左端时只补下次收粮前缺的口粮。</p>
    <p><strong>${safe(labels.reserveFood)}</strong><br>运粮后出发城至少要留下的粮食。每月最多运出半仓，滑至最左端仍会预留驻军口粮。</p>
    <p>在途和其他城已安排的粮队会抵扣需求。优先派统率高的待命武将，实际人选和损失率按月底情况确定。</p>
    <p>新选支援城时默认允许走险路，遇劫会损失部分粮草。选「仅走安全路线」后，遇到险路就暂停发粮。</p>
    <p>保存粮道立即生效。预估按当前已保存的策略计算。</p>`;
}

function reliefEntry(game,city,d) {
  const target=d.routeId==null?null:game.city(d.routeId);
  const route=target && convoyRoute(game,city.id,target.id);
  const reachable=game.transportTargets(city.id).length;
  const info=!target?(reachable?'选择支援城':'无相连己城'):!route?'粮道中断':d.paused?'本月暂停':route.risk&&!d.allowRisk?'险路未授权':'支援'+safe(target.name);
  const toggle=officeSwitch({key:'grain',label:'自动运粮',hint:info,checked:!!target,
    action:target?'relief-off':'relief-map',disabled:!reachable&&!target});
  return `${toggle}
    ${target?`<div class="relief-actions"><button class="ink-key" data-action="relief-edit">查看粮道</button>
      <button class="ink-key" data-action="relief-map" ${reachable?'':'disabled'}>更换支援城</button></div>`:''}`;
}

const option = (key,value,text,selected)=>`<button data-action="realm-option" data-key="${key}" data-id="${value}" aria-pressed="${selected}">${text}</button>`;
export function grainPreview(game,d) {
  const city=game.city(d.scope);
  const plan=game.domesticDelegationPlans(d).find(p=>p.cityId===city.id);
  const shipment=plan?.orders.find(o=>o.type==='transport');
  const candidate=shipment ? city.generals.find(p=>p.id===shipment.personId) :
    game.availableGenerals(city.id,'transport').sort((a,b)=>commandOf(b)-commandOf(a))[0];
  const route=convoyRoute(game,city.id,d.routeId,candidate);
  const escort=route ? `<span>${candidate?'预计由 '+safe(candidate.name)+' 押运':'暂无待命武将'}</span>　
      <strong class="${route.risk?'grain-danger':''}" data-grain-risk>${route.risk?'遇劫率 '+route.risk+'%':'路线安全'}</strong>
      <small data-grain-loss>${route.risk?'若遇劫，损失本次运粮的 '+route.loss+'%。':'当前粮道没有遇劫风险。'}</small>` : '';
  const note=d.paused?'本月暂停，下月恢复运粮':
    shipment ? `预计送出 ${fmt(shipment.food)} 粮，${city.name}余 ${fmt(city.food-shipment.food)} 粮` :
    plan?.reliefReason || '本月无需发粮';
  const sent=!d.paused && shipment?.food;
  const target=game.city(d.routeId);
  const estimate=sent ? `<span>预计送出<b>${fmt(sent)}</b></span><span>${safe(city.name)}余粮<b>${fmt(city.food-sent)}</b></span>
    <span>${safe(target.name)}预计存粮<b>${fmt(target.food+sent)}</b></span>` : safe(note);
  return {note,route,escort,estimate};
}

export function reliefSheet(game,d,{commandSheet,btn,backLabel}) {
  const city=game.city(d.scope),target=game.city(d.routeId);
  const {estimate,route,escort}=grainPreview(game,d);
  const road=route?.road.map(id=>safe(game.city(id).name)).join(' → ');
  const labels=grainLabels(city,target);
  const defaults=recommendedGrain(game,target);
  const limit=key=>amountSlider('grain',key,labels[key],d[key],{recommended:defaults[key]});
  const body=`<section class="realm realm-edit grain-sheet">
    <div class="grain-route"><h3 class="leaf-topic">运粮路线</h3><button class="ink-key" data-action="relief-map">改选</button></div>
    ${route?`<p>${road}<small>${safe(city.name)}存粮 ${fmt(city.food)}　${safe(target.name)}存粮 ${fmt(target.food)}</small></p>
      <h3 class="leaf-topic">押运安排</h3>
      <p data-grain-escort>${escort}</p>`:
      '<p class="grain-danger">道路不通或受援城已易主，己方粮道恢复后自动续运。</p>'}
    <div class="realm-options pair">${option('allowRisk','yes','允许走险路',d.allowRisk)}${option('allowRisk','no','仅走安全路线',!d.allowRisk)}</div>
    <h3 class="leaf-topic">粮仓储备</h3>
    <div class="grain-limits">${limit('targetFood')}${limit('reserveFood')}</div>
    <small>每月最多送出半仓（${fmt(Math.floor(city.food/2))} 粮），按未遇劫估算。</small>
  </section>`;
  return commandSheet(city,'自动运粮',body,{
    group:'relief',backAction:'command-back',backLabel,
    banner:taskBanner(city.name+' → '+target.name,'月底按需运送'),
    tool:'<button class="task-link ink-key" data-action="task-help" aria-haspopup="dialog">规则</button>',
    summary:`<p class="grain-estimate" aria-live="polite">${estimate}</p>`,
    primary:btn('保存粮道','relief-save','primary')
  });
}

export function autoReplenishRow(mode, draft=false) {
  const enabled=autoReplenishEnabled(mode);
  return officeSwitch({key:'replenish',label:draft?'自动补兵':'月末自动补兵',hint:'仅用本城后备兵',
    checked:enabled,action:draft?'realm-option':'auto-replenish',value:enabled?'off':'strength'});
}

export function governanceEditor(game,d) {
  const single = typeof d.scope === 'number';
  const city = single && game.city(d.scope);
  const name = single ? '自动托管设置' : groupNames[d.scope];
  const manual = single ? !d.enabled : d.policy==='manual';
  const saved=single && governanceSettings(city);
  const configured=single && hasAutomation(saved);
  const pending=single && hasAutomation(d);
  const recommended=single && (isFront(game,city)?'frontier':'balanced');
  const selector = `<div class="realm-options policy-grid">${Object.entries(policies).map(([id,[name]])=>option('policy',id,name,!manual && d.policy===id)).join('')}</div>`;
  const info = manual ? (single ? `推荐「${policyName(recommended)}」。点选策略后保存生效，军务可单独设置。` : '内政由你手动下令，军务仍可单独启用。') : d.policy ? policies[d.policy][1] : '选定策略后统一托管内政。';
  const choices = single ? '' : d.scope==='new' ? '<p>今后收复或归降的城池采用此策略，军务默认亲理。</p>' :
    `<p>${game.ownedCities().filter(c=>isFront(game,c)===(d.scope==='front')).map(c=>safe(c.name)).join('、')}</p>
      <p>只改内政策略，各城的军务设置保持原样。</p>`;
  const manualOption=single?'':`<div class="realm-options solo">${option('policy','manual','关闭内政托管',manual)}</div>`;
  const policy=`${manualOption}${selector}
    <p>${info}</p>
    ${single && d.enabled && d.policy==='talent'?`<div class="realm-options pair">${option('treasures','no','优先访贤',!d.treasures)}${option('treasures','yes','优先寻宝',d.treasures)}</div>`:''}`;
  const controls=single && configured ? `<div class="realm-options pair automation-controls">
    <button data-action="realm-pause" ${pending?'':'disabled'}>${d.paused?'恢复执行':'本月暂停'}</button>
    <button data-action="realm-close">关闭托管</button>
    </div>` : '';
  const body = `<section class="realm realm-edit">${single?`
    <dl class="cp-strip">${[['总兵力',game.totalTroops(city)],['后备兵',city.troops],['粮草',city.food],['金钱',city.money]].map(([name,value])=>`<div><dt>${ledgerMark(name)}${name}</dt><dd>${fmt(value)}</dd></div>`).join('')}</dl>
    <p class="automation-note">${d.paused && pending?'本月暂停内政和军务，下月自动恢复。':'月末自动执行，手动命令优先。'}</p>
    ${!configured && city.domesticDelegation?.resume?'<button class="supply-entry" data-action="realm-restore">沿用上次托管设置<strong>载入</strong></button>':''}
    ${officeSwitch({key:'enabled',label:'内政自动策略',heading:true,checked:d.enabled})}
    ${policy}
    <h3 class="leaf-topic">军务自动执行</h3>
    ${officeSwitch({key:'recruit',label:'自动募兵',hint:'兵力不足时自动募兵，粮不足即停',checked:d.recruit})}
    ${autoReplenishRow(d.replenish,true)}
    ${reliefEntry(game,city,d)}
    ${controls}`:choices+policy}
    </section>`;
  const banner=single ? taskBanner(city.name,`太守 ${city.governor || '暂缺'} · 待命 ${game.availableCount(city.id)} 将`,'',positionSeal(game,city)) : '';
  if(single && d.closing)return {name,banner,valid:true,submit:'确认关闭',body:`<section class="realm realm-edit">
    <h3 class="leaf-topic">关闭本城托管？</h3>
    <p>停止自动内政、募兵、补兵和运粮，下月也不会恢复。保留上次保存的策略和军务设置，未保存的调整将舍弃。</p>
    </section>`};
  const submit=!single?'保存策略':!pending && configured?'保存调整':!configured?'开启托管':
    d.paused!==saved.paused?(d.paused?'确认暂停':'恢复执行'):'保存调整';
  return {name,body,banner,submit,subtitle:single ? city.name+' · 太守 '+(city.governor || '暂缺') : '城池管理',valid:!!d.policy && (!single || configured || pending)};
}

export function frontSupplySheet(game,city,draft,{commandSheet,btn,backLabel}){
  const {fronts,excluded}=draft;
  const total=fronts.flatMap(f=>f.columns);
  const selected=total.filter(c=>!excluded.has(c.from));
  const sum=list=>list.reduce((n,c)=>n+c.food,0);
  const rows=fronts.map(f=>{
    const selectedFood=sum(f.columns.filter(c=>!excluded.has(c.from)));
    const remaining=f.need-selectedFood;
    const relieved=f.urgent && selectedFood+f.transit>0 && selectedFood>=f.relief;
    const warning=f.needed?'预计 '+f.firstShortage+' 月断粮':f.rounds?'守粮约 '+f.rounds+' 回合':'守粮不足 1 回合';
    const offers=f.columns.map(c=>{
      const picked=!excluded.has(c.from);
      const path=c.road.map(id=>safe(game.city(id).name)).join(' → ');
      return '<button class="supply-route" data-action="supply-toggle" data-id="'+c.from+'" aria-pressed="'+picked+'">'+
        '<b aria-hidden="true">'+(picked?'✓':'')+'</b><span><strong>'+safe(c.source)+' · '+safe(c.person)+'</strong>'+
        '<em>'+fmt(c.food)+' 粮</em><small>'+path+'</small>'+
        (c.front?'<small>前线互济 · 调后留 '+fmt(game.city(c.from).food-c.food)+' 粮</small>':'')+
        '<small>遇劫率 '+c.risk+'%　遇劫损失 '+fmt(Math.floor(c.food*c.loss/100))+' 粮</small></span></button>';
    }).join('');
    return '<section><div class="realm-caption"><strong>'+safe(f.name)+'</strong><b class="'+(remaining?'short':'ready')+'">'+
      (!f.need?'粮足':remaining?'还缺 '+fmt(remaining)+' 粮':'预计补足')+'</b></div>'+
      '<p>现粮 '+fmt(f.stock)+(f.transit?' · 在途 '+fmt(f.transit):'')+' · 驻军 '+fmt(f.garrison)+' · 出战 '+fmt(f.reserve)+'</p>'+
      (relieved?'<small>如全数送达，预计可保口粮'+(f.cost?'和 '+defenseRounds+' 回合守粮':'')+'。</small>':
        f.urgent?'<small class="supply-danger">'+warning+(f.isolated?' · 孤城无援路':'')+'</small>':'')+
      (offers||(!f.need?'':f.isolated?'<button class="supply-entry" data-action="grain-ledger" data-id="'+f.id+'">查看本城粮账 <strong>就地买粮</strong></button>':'<small>暂无更多粮队，可手动输送或就地买粮。</small>'))+'</section>';
  }).join('');
  const guide='<p>先补驻军口粮，再备 '+campaignRounds+' 回合军粮。缺口已扣在途粮，守粮预警不计险路来粮。</p>';
  const rules='<p>月底送达。后方最多调半仓。前线留足口粮和 '+campaignRounds+' 回合军粮，最多调三分之一，帮急缺城补至 '+defenseRounds+' 回合。灾城或已安排运粮的城池不调粮。</p>';
  return commandSheet(city,'前线补给','<div class="realm supply-plan">'+guide+
    (!fronts.length?'<p>当前没有与敌城接壤的前线。可从「内政 → 物资运输」调粮。</p>':'')+
    (total.length?'<button class="supply-entry" data-action="supply-all">已选 '+selected.length+' / '+total.length+' 路<strong>'+
      (selected.length===total.length?'取消全选':'全选')+'</strong></button>':'')+rows+rules+'</div>',{
    group:'front-supply',subtitle:'每路一令 · 耗 '+game.rules.transport.stamina+' 体力',backAction:'supply-back',backLabel:backLabel||'返回',
    primary:total.length ? btn(selected.length?'调拨 '+fmt(sum(selected))+' 粮':'请选择粮队','supply-send','primary',!selected.length) : ''
  });
}
