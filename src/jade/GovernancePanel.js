import { policies, isFront, governanceSettings, troopVacancy, levyQuota } from '../game/Governance.js';
import { allocationModes } from '../game/Reinforcement.js';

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
      city.disaster<40 && '防灾低',game.treasureLead(city) && '宝物线索'
    ].filter(Boolean);
    const tag = d.paused ? '本月暂停' : d.enabled ? policyName(d.policy) : '亲理';
    const permissions = [d.recruit && '募兵',d.replenish!=='off' && '补兵'].filter(Boolean);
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
  const name = single ? city.name+'治略' : groupNames[d.scope];
  const manual = single ? !d.enabled : d.policy==='manual';
  const option = (key,value,text,selected)=>`<button data-action="realm-option" data-key="${key}" data-id="${value}" aria-pressed="${selected}">${text}</button>`;
  const selector = `<div class="realm-options">${Object.entries(policies).map(([id,[name]])=>option('policy',id,name,!manual && d.policy===id)).join('')}</div>`;
  const info = manual ? '本城民政由你亲自下令。' : d.policy ? policies[d.policy][1] : '选定方针后统一委派民政。';
  const choices = single ? `<div class="realm-caption">民政 <span>只用未接令武将</span></div>` :
    d.scope==='new' ? '<p>今后收复或归降的城池采用此方针，军务默认亲理。</p>' :
    `<p>${game.ownedCities().filter(c=>isFront(game,c)===(d.scope==='front')).map(c=>safe(c.name)).join('、')}</p>
      <p>只改民政方针。各城的军务授权和本月暂停状态保持原样。</p>`;
  const body = `<section class="realm realm-edit">${choices}
    <div class="realm-options solo">${option('policy','manual','亲自下令',manual)}</div>${selector}
    <p>${info}</p>
    ${single && d.enabled && d.policy==='talent'?`<div class="realm-options pair">${option('treasures','no','优先访贤',!d.treasures)}${option('treasures','yes','优先寻宝',d.treasures)}</div>`:''}
    ${single ? `<div class="realm-caption">军务 <span>独立授权，手动政令优先</span></div>
      <div class="realm-options solo">${option('recruit',d.recruit?'no':'yes','自动募兵　'+(d.recruit?'已开启':'已关闭'),d.recruit)}</div>
      <p>本月可募 ${fmt(levyQuota({...city,domesticDelegation:d}).remaining)} 兵。每月最多派一将补缺，预留城金，粮不足即停。</p>
      <div class="realm-caption">自动补兵 <span>仅用后备兵</span></div>
      <div class="realm-options supply">${Object.entries(allocationModes).map(([id,label])=>option('replenish',id,label,d.replenish===id)).join('')}</div>
      <div class="realm-options solo pause">${option('paused',d.paused?'no':'yes',d.paused?'本月暂停中 · 点此恢复':'本月暂停民政与军务',d.paused)}</div>
      <p>暂停只对本月生效，下月自动恢复。</p>` : ''}
    </section>`;
  return {name,body,subtitle:single ? '太守 · '+(city.governor || '暂缺') : '天下治略',valid:!!d.policy};
}
