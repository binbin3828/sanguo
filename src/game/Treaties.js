import { monthIndex } from './Recovery.js';

export const stages=['群雄割据','诸侯争霸','天下鼎立','一统之争'];
export const term={truce:3,alliance:8,campaign:4};
export const resources={food:['粮',100,65535],money:['金',100,30000],troops:['后备兵',300,65535]};
const kinds=['truce','alliance','campaign','gift','give','request'];
const level=count=>count>=23?3:count>=13?2:count>=6?1:0;
const same=(p,a,b)=>p.a===a && p.b===b || p.a===b && p.b===a;
const clamp=n=>Math.max(-100,Math.min(100,n));
const today=game=>monthIndex(game.state);

export function standings(game) {
  const counts=new Map();
  for(const {owner} of game.cities) if(owner) counts.set(owner,(counts.get(owner)||0)+1);
  return [...counts].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count);
}

// Store relations independently of expiring contracts. The UI and the AI read
// implicit neutral pairs without touching the save or advancing a random stream.
export function relation(game,a,b) {
  const d=game.state.diplomacy;
  const pair=d?.pairs.find(p=>same(p,a,b));
  const treaty=d?.treaties.find(p=>same(p,a,b) && p.until>today(game))||null;
  return {relation:0,trust:0,retry:0,aidRetry:0,...pair,treaty};
}

export function isProtected(game,a,b) {
  return !!(a && b && a!==b && game.state?.ruleset==='baye2' &&
    game.state.diplomacy?.treaties.some(t=>same(t,a,b) && t.until>today(game)));
}

export function canCombine(game,a,b,enemy) {
  if(!enemy || !isProtected(game,a,b) || isProtected(game,a,enemy) || isProtected(game,b,enemy))return false;
  const {treaty}=relation(game,a,b);
  return treaty.kind==='alliance' && treaty.target===enemy && treaty.campaignUntil>today(game);
}

// Only a deliberate invitation discloses this army to another court. A
// treaty alone never gives access to an ally's queue or unrevealed garrison.
export function potentialAllies(game,target,ruler=game.player) {
  if(!target?.owner || !game.state.diplomacy)return [];
  const borders=game.cities.filter(c=>c.owner && c.owner!==ruler &&
    canCombine(game,ruler,c.owner,target.owner) && game.adjacent(c).includes(target));
  return [...new Set(borders.map(c=>c.owner))];
}

export function commonEnemies(game,a,b) {
  const borders=ruler=>new Set(game.cities.filter(c=>c.owner===ruler).flatMap(c=>game.adjacent(c))
    .map(c=>c.owner).filter(name=>name && name!==a && name!==b && !isProtected(game,ruler,name)));
  const second=borders(b);
  return [...borders(a)].filter(name=>second.has(name));
}

export function adjust(game,a,b,opinion,trust) {
  const {pairs}=game.state.diplomacy;
  let p=pairs.find(item=>same(item,a,b));
  if(!p) {
    p={a,b,relation:0,trust:0,retry:0,aidRetry:0};
    pairs.push(p);
  }
  p.relation=clamp(p.relation+opinion);
  p.trust=clamp(p.trust+trust);
  return p;
}

export function record(game,a,b,kind,text,events) {
  const {history}=game.state.diplomacy;
  history.unshift({a,b,kind,text,month:today(game)});
  if(history.length>96)history.length=96;
  if(events)events.push({type:'diplomacy',ruler:a,text});
  if([a,b].includes(game.player))game.log(text);
}

export function recordConflict(game,a,b,covert=false) {
  if(!a || !b || a===b || !game.state.diplomacy || game.state.ruleset!=='baye2')return;
  const kind=covert?'intrigue':'war';
  if(game.state.diplomacy.history.some(h=>h.month===today(game) && h.a===a && h.b===b && h.kind===kind))return;
  adjust(game,a,b,covert?-8:-15,covert?-5:-3);
  record(game,a,b,kind,a+(covert?'派人游说':'出兵进攻')+b+(covert?'，关系 −8，信任 −5。':'，关系 −15，信任 −3。'));
}

export function warnCoalition(game,a,b,target,events) {
  const d=game.state.diplomacy;
  if(!d || !commonEnemies(game,a,b).includes(target) || d.warnings.some(w=>same(w,a,b)))return false;
  const text=a+'与'+b+'正商议联手制衡'+target+'。'+(target===game.player?'可抢先与一方议和，化解夹击。':'尚未订盟。');
  d.warnings.push({a,b,target,month:today(game),until:today(game)+3,text});
  record(game,a,b,'warning',text,events);
  return true;
}

export function reconcileDiplomacy(game) {
  const d=game.state.diplomacy;
  if(!d)return;
  const live=new Set(game.cities.map(c=>c.owner).filter(Boolean));
  // A prepaid last column can still take a new seat this month.
  for(const o of game.orders)if(!o.resolved && o.type==='battle')live.add(o.owner);
  const present=p=>live.has(p.a) && live.has(p.b);
  d.pairs=d.pairs.filter(present);
  d.treaties=d.treaties.filter(present);
  for(const t of d.treaties)if(t.target && (!live.has(t.target) || isProtected(game,t.a,t.target) || isProtected(game,t.b,t.target))) {
    record(game,t.a,t.b,'withdraw',t.a+'、'+t.b+'停止讨伐'+t.target+'，原同盟继续有效。');
    t.target=null;
    t.campaignUntil=0;
  }
  for(const o of game.orders)if(!o.resolved && o.invited && !canCombine(game,o.owner,o.invited,game.city(o.targetId)?.owner)) {
    o.result='约定已变，撤回邀军，按原令独自进军。';
    delete o.invited;
  }
  d.warnings=d.warnings.filter(p=>present(p) && live.has(p.target) && p.until>today(game) &&
    commonEnemies(game,p.a,p.b).includes(p.target) && !canCombine(game,p.a,p.b,p.target));
  d.inbox=d.inbox.filter(p=>live.has(p.from) && live.has(p.to) && (!p.target || live.has(p.target)) &&
    game.city(p.cityId)?.owner===p.from && game.city(p.otherId)?.owner===p.to);
}

export function inheritDiplomacy(game,oldName,successor) {
  const d=game.state.diplomacy;
  if(!d || oldName===successor)return;
  // A dead faction's old name can reappear as a new ruler. Its former
  // obligations must not be merged with those of the inherited realm.
  for(const key of ['pairs','treaties','warnings','inbox']) {
    const fields=key==='inbox'?['from','to','target']:['a','b','target'];
    d[key]=d[key].filter(row=>!fields.some(f=>row[f]===successor));
    for(const row of d[key])for(const f of fields)if(row[f]===oldName)row[f]=successor;
  }
  // A letter has named parties and a specific treasury. Renegotiate on succession.
  d.inbox=d.inbox.filter(p=>![p.from,p.to,p.target].includes(successor));
  for(const order of game.orders)if(!order.resolved && order.invited===oldName)order.invited=successor;
  for(const w of d.warnings)w.text=w.a+'与'+w.b+'正商议联手制衡'+w.target+'。';
}

export function advanceDiplomacy(game,events) {
  if(game.state.ruleset!=='baye2')return;
  const d=game.state.diplomacy, now=today(game);
  reconcileDiplomacy(game);
  const top=standings(game)[0];
  const current=level(top?.count||0);
  if(current===d.stage)d.pending=null;
  else if(current===d.pending) {
    d.stage=current;
    d.pending=null;
    record(game,top.name,'','stage','天下进入「'+stages[current]+'」，'+top.name+'领有 '+top.count+' 城。',events);
  } else d.pending=current;
  for(const t of d.treaties) {
    if(t.until<=now) {
      adjust(game,t.a,t.b,3,5);
      record(game,t.a,t.b,'expired',t.a+'与'+t.b+'的'+(t.kind==='alliance'?'同盟':'停战')+'已到期，守信双方信任 +5。',events);
    } else if(t.target && t.campaignUntil<=now) {
      record(game,t.a,t.b,'withdraw',t.a+'、'+t.b+'合讨'+t.target+'期满，同盟仍在。',events);
      t.target=null;
      t.campaignUntil=0;
    }
  }
  d.treaties=d.treaties.filter(t=>t.until>now);
  for(const p of d.inbox)if(p.until<=now)record(game,p.from,p.to,'lapsed',p.from+'来使未获答复，已离去。',events);
  d.inbox=d.inbox.filter(p=>p.until>now);
  if(now%4===0)for(const pair of d.pairs) {
    if(pair.relation<0)pair.relation++;
    if(pair.trust<0)pair.trust++;
  }
}

export function restoreDiplomacy(game) {
  if(game.state.ruleset!=='baye2')return;
  if(game.state.diplomacy===undefined) {
    game.state.diplomacy={version:1,stage:level(standings(game)[0]?.count||0),pending:null,
      pairs:[],treaties:[],inbox:[],warnings:[],history:[],nextId:1};
    return;
  }
  const d=game.state.diplomacy, now=today(game);
  const check=ok=>{if(!ok)throw Error('外交记录或条约损坏');};
  const integer=(n,min,max)=>Number.isSafeInteger(n) && n>=min && n<=max;
  const name=s=>typeof s==='string' && s.length>0 && s.length<=48;
  const text=s=>typeof s==='string' && s.length<=512;
  const pair=p=>name(p?.a) && name(p.b) && p.a!==p.b;
  const target=p=>name(p.target) && p.target!==p.a && p.target!==p.b;
  check(d?.version===1 && integer(d.stage,0,3) && (d.pending===null || integer(d.pending,0,3)) &&
    integer(d.nextId,1,1e8));
  for(const [key,cap] of Object.entries({pairs:1024,treaties:1024,warnings:1024,history:96,inbox:3})) {
    check(Array.isArray(d[key]) && d[key].length<=cap);
    if(['pairs','treaties','warnings'].includes(key)) {
      const seen=new Set();
      for(const p of d[key]) {
        check(pair(p));
        const id=JSON.stringify([p.a,p.b].sort());
        check(!seen.has(id));
        seen.add(id);
      }
    }
  }
  for(const p of d.pairs)check(integer(p.relation,-100,100) && integer(p.trust,-100,100) &&
    integer(p.retry,0,now+6) && integer(p.aidRetry,0,now+3));
  for(const p of d.treaties)check(['truce','alliance'].includes(p.kind) &&
    integer(p.until,now+1,now+term[p.kind]) && (p.target===null ? p.campaignUntil===0 :
      p.kind==='alliance' && target(p) && integer(p.campaignUntil,now+1,Math.min(now+term.campaign,p.until))));
  for(const p of d.warnings)check(target(p) && integer(p.month,now-2,now) && p.until===p.month+3 && text(p.text));
  for(const h of d.history)check(name(h?.a) && (name(h.b)||h.b==='') && name(h.kind) && text(h.text) && integer(h.month,0,now));
  const live=new Set(game.cities.map(c=>c.owner).filter(Boolean));
  // During a siege, an extinguished realm can still have a paid column in
  // flight. Validate its final standing after the month has fully settled.
  const settled=!game.state.pendingMonth && !game.state.battle && !game.state.rivalBattle && !game.state.succession;
  for(const o of game.orders)if(o.invited!==undefined) {
    check(o.type==='battle' && name(o.invited) && o.invited!==o.owner && o.prepaid);
    if(settled && !o.resolved)check(potentialAllies(game,game.city(o.targetId),o.owner).includes(o.invited));
  }
  if(settled)for(const row of [...d.pairs,...d.treaties,...d.warnings]) {
    check(live.has(row.a) && live.has(row.b) && (!row.target || live.has(row.target)));
  }
  for(const t of d.treaties)if(t.target)check(!isProtected(game,t.a,t.target) && !isProtected(game,t.b,t.target));
  const seen=new Set();
  for(const p of d.inbox) {
    check(integer(p?.id,1,d.nextId-1) && !seen.has(p.id) && !seen.has(p.from) && name(p.from) &&
      p.to===game.player && p.to!==p.from && kinds.includes(p.kind) && text(p.motive) &&
      integer(p.month,now-2,now) && p.until===p.month+3 && game.city(p.cityId)?.id===p.cityId &&
      game.city(p.otherId)?.id===p.otherId && p.cityId!==p.otherId &&
      (p.kind==='campaign'?name(p.target) && ![p.from,p.to].includes(p.target):p.target===null) &&
      (['give','request'].includes(p.kind)?Object.hasOwn(resources,p.resource):p.resource===null));
    if(settled)check(game.city(p.cityId).owner===p.from && game.city(p.otherId).owner===p.to && (!p.target || live.has(p.target)));
    seen.add(p.id);
    seen.add(p.from);
  }
}
