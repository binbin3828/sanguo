import {campaignRounds,defenseRounds} from '../game/FrontSupply.js';
import { convoyRoute } from '../game/Convoy.js';
import { companies } from '../game/Companies.js';
import { commandOf, developmentAbility } from '../game/Cultivation.js';
import { policies, governorFor, isFront, governanceSettings, troopVacancy, levyQuota } from '../game/Governance.js';
import { allocationModes } from '../game/Reinforcement.js';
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
    <strong>${groupNames[id]} · ${list.length}</strong><button data-action="realm-edit" data-id="${id}">批量设方针 ›</button></div>
    ${list.map(row).join('')}` : '';
  return `<section class="realm"><button class="realm-default" data-action="realm-edit" data-id="new">新占城池 <strong>${policyName(game.state.newCityPolicy)}　›</strong></button>
    ${front.length?'<button class="supply-entry" data-action="front-supply">前线补给 <strong>调粮与互济　›</strong></button>':''}
    ${region('front',front)}${region('rear',rear)}
    <p>共 ${cities.length} 城，${active.length} 城委派民政。兵额已扣除后备与本月归队伤兵，粮期按现有驻军估算。</p></section>`;
}

export function governanceDraft(game,id) {
  if (id==='new') return {scope:id,policy:game.state.newCityPolicy || 'manual'};
  if (id==='front' || id==='rear') return {scope:id,policy:null};
  const city=game.city(Number(id));
  if (!city || city.owner!==game.player) throw Error('这座城池已不在治下');
  return {scope:city.id,...governanceSettings(city)};
}

export function governanceEditor(game,d) {
  const single = typeof d.scope === 'number';
  const city = single && game.city(d.scope);
  const name = single ? '城池方针' : groupNames[d.scope];
  const manual = single ? !d.enabled : d.policy==='manual';
  const option = (key,value,text,selected)=>`<button data-action="realm-option" data-key="${key}" data-id="${value}" aria-pressed="${selected}">${text}</button>`;
  const selector = `<div class="realm-options">${Object.entries(policies).map(([id,[name]])=>option('policy',id,name,!manual && d.policy===id)).join('')}</div>`;
  const info = manual ? '本城民政由你亲自下令。' : d.policy ? policies[d.policy][1] : '选定方针后统一委派民政。';
  const choices = single ? `<div class="realm-caption">民政 <span>只用未接令武将</span></div>` :
    d.scope==='new' ? '<p>今后收复或归降的城池采用此方针，军务默认亲理。</p>' :
    `<p>${game.ownedCities().filter(c=>isFront(game,c)===(d.scope==='front')).map(c=>safe(c.name)).join('、')}</p>
      <p>只改民政方针。各城的军务授权和本月暂停状态保持原样。</p>`;
  const leading=single && governorFor(game,city,d.governor);
  const candidates=single ? game.generals(city.id).filter(p=>!game.onExpedition(p.id)) : [];
  const modes=[['default','君主优先，智者代理'],['command','自动任命 · 统率最高'],['civil','自动任命 · 开发能力最高'],
    ...candidates.map(p=>['person:'+p.id,`${p.name}　统 ${commandOf(p)}　开发 ${developmentAbility(game,p)}`])];
  if(single && !modes.some(([id])=>id===d.governor)) modes.push([d.governor,'原太守离城 · 暂由他人代理']);
  const governor=single?`<label class="realm-caption">太守任命<span>${leading ? '拟任 '+safe(leading.name) : '暂缺'}</span></label>
    <select aria-label="太守任命" data-realm-governor>${modes.map(([value,text],i)=>`<option value="${i}" ${value===d.governor?'selected':''}>${safe(text)}</option>`).join('')}</select>`:'';
  const routes=single ? game.ownedCities().filter(c=>convoyRoute(game,city.id,c.id)?.risk===0) : [];
  const body = `<section class="realm realm-edit">${governor}${choices}
    <details class="cp-policy"><summary>政令托管策略</summary>
    <p>月底只调派未接令武将。先救灾，再追查已知线索、执行分城方针。每城每月最多寻访一次。</p>
    <p>开垦、招商需 5 体力，寻访、追查需 8 体力。任务缺人且付得起宴请和政令时才宴请，每人 100 金。募兵、补兵、运粮须另行授权。</p></details>
    <div class="realm-options solo">${option('policy','manual','亲自下令',manual)}</div>${selector}
    <p>${info}</p>
    ${single && d.enabled && d.policy==='talent'?`<div class="realm-options pair">${option('treasures','no','优先访贤',!d.treasures)}${option('treasures','yes','优先寻宝',d.treasures)}</div>`:''}
    ${single ? `<div class="realm-caption">军务 <span>独立授权，手动政令优先</span></div>
      <div class="realm-options solo">${option('recruit',d.recruit?'no':'yes','自动募兵　'+(d.recruit?'已开启':'已关闭'),d.recruit)}</div>
      <p>本月可募 ${fmt(levyQuota({...city,governor:leading?.name,domesticDelegation:d}).remaining)} 兵。每月最多派一将补缺，预留城金，粮不足即停。</p>
      <div class="realm-caption">自动补兵 <span>仅用后备兵</span></div>
      <div class="realm-options supply">${Object.entries(allocationModes).map(([id,label])=>option('replenish',id,label,d.replenish===id)).join('')}</div>
      ${d.replenish==='company'?`<p>依编队顺序补兵，其余按战力。</p><div class="realm-options supply">${Object.entries(companies).map(([id,label])=>option('company',id,label,d.company===id)).join('')}</div>`:''}
      <div class="realm-caption">自动运粮 <span>只走安全路线</span></div>
      <select data-realm-route aria-label="自动运粮">
        <option value="">关闭</option>
        ${routes.map(c=>`<option value="${c.id}" ${d.routeId===c.id?'selected':''}>支援${safe(c.name)} · ${game.foodOutlook(c).needed?'缺 '+fmt(game.foodOutlook(c).needed)+' 粮':'粮足'}</option>`).join('')}
        ${d.routeId!=null&&!routes.some(c=>c.id===d.routeId)?`<option value="${d.routeId}" selected>线路暂停 · ${safe(game.city(d.routeId)?.name)}</option>`:''}
      </select>
      <p>${routes.length?'对方缺粮才派一将运送余粮。遇险暂停，安全后恢复。':'暂无安全路线，沿途城池均须远离敌城。'}</p>
      <div class="realm-options solo pause">${option('paused',d.paused?'no':'yes',d.paused?'本月暂停中 · 点此恢复':'本月暂停民政与军务',d.paused)}</div>
      <p>暂停只对本月生效，下月自动恢复。</p>` : ''}
    </section>`;
  return {name,body,modes,subtitle:single ? city.name+' · 太守 '+(city.governor || '暂缺') : '城池管理',valid:!!d.policy};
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
      (offers||(!f.need?'':f.isolated?'<button class="supply-entry" data-action="grain-ledger" data-id="'+f.id+'">查看本城粮账 <strong>就地买粮 ›</strong></button>':'<small>暂无更多粮队，可手动输送或就地买粮。</small>'))+'</section>';
  }).join('');
  const guide='<p>先补驻军口粮，再备 '+campaignRounds+' 回合军粮。缺口已扣在途粮，守粮预警不计险路来粮。</p>';
  const rules='<p>月底送达。后方最多调半仓。前线留足口粮和 '+campaignRounds+' 回合军粮，最多调三分之一，帮急缺城补至 '+defenseRounds+' 回合。灾城、暂停托管或已安排运粮的城池不调粮。</p>';
  return commandSheet(city,'前线补给','<div class="realm supply-plan">'+guide+
    (!fronts.length?'<p>当前没有与敌城接壤的前线。可从「内政 → 物资运输」调粮。</p>':'')+
    (total.length?'<button class="supply-entry" data-action="supply-all">已选 '+selected.length+' / '+total.length+' 路<strong>'+
      (selected.length===total.length?'取消全选':'全选')+'</strong></button>':'')+rows+rules+'</div>',{
    group:'front-supply',subtitle:'每路一令 · 耗 '+game.rules.transport.stamina+' 体力',backAction:'supply-back',backLabel:backLabel||'返回',
    primary:total.length ? btn(selected.length?'调拨 '+fmt(sum(selected))+' 粮':'请选择粮队','supply-send','primary',!selected.length) : ''
  });
}
