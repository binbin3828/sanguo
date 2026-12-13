// Per-officer history belongs to this campaign. Combat counters stay on the
// deployed unit until settlement, independently of animation and replay.
const date=s=>{const {year,month}=s.pendingMonth||s; return year*12+month-1};
const mine=(s,g)=>s.chronicle && !s.practice && g?.owner===s.player && g.status==='active';
const place=(s,g)=>s.cities.find(c=>c.id===g.cityId)?.name || '';
const combat=['damage','routed','healed','rescues','tactics','arts','guards'];
const totals=[...combat,'attacks','defenses','wins','defenseWins','streak','longest','cores','awards','captures','returns','deeds','recruits','finds'];
const zero=keys=>Object.fromEntries(keys.map(k=>[k,0]));
const limits={battle:12,growth:10,award:5,service:12,civic:6};
const validNumber=n=>Number.isSafeInteger(n)&&n>=0;
const validCounters=(obj,keys)=>obj && keys.every(k=>validNumber(obj[k]));
export const careerBattles=c=>c.attacks+c.defenses;
export const merit=c=>c.wins*2+c.cores*3+c.routed*3+c.rescues+c.guards+c.deeds+Math.floor(c.damage/500)+Math.floor(c.healed/300);
export const careerFor=(s,id)=>Object.hasOwn(s.chronicle?.officers||{},id)?s.chronicle.officers[id].career:null;

export function validCareer(c){
  return c===undefined || (validCounters(c,totals) && typeof c.serving==='boolean' && validNumber(c.since) &&
    c.recruits+c.finds<=c.deeds && c.wins-c.defenseWins<=c.attacks &&
    validNumber(c.previous) && typeof c.partial==='boolean' && c.wins<=careerBattles(c) && c.defenseWins<=Math.min(c.wins,c.defenses) &&
    c.cores<=c.wins-c.defenseWins && c.streak<=c.longest && c.longest<=c.wins &&
    Array.isArray(c.events) && c.events.length<=45 && c.events.every(e=>e && typeof e.kind==='string' && Object.hasOwn(limits,e.kind) &&
      (e.kind!=='battle' || (typeof e.won==='boolean' && validCounters(e.result,combat))) &&
      validNumber(e.when) && typeof e.city==='string' && typeof e.text==='string' && e.text.length<=240));
}
export function validateService(battle){
  for(const u of battle?.units||[]){
    if(u.service!==undefined && (battle.rival || u.side!=='player' || !u.personId || !validCounters(u.service,combat)))
      throw Error('战场个人战绩损坏');
    for(const key of ['stoneSource','emberSource']){
      if(u[key]!==undefined && !battle.units.some(other=>other.id===u[key] && other.side==='player' && u.side==='enemy'))
        throw Error('战绩来源损坏');
    }
  }
}

function add(s,c,kind,city,text,extra){
  c.events.unshift({when:date(s),city,kind,text,...extra});
  const cap=limits[kind];
  let count=0;
  c.events=c.events.filter(e=>e.kind!==kind || ++count<=cap);
}

export function enlist(s,g,officer,partial=false){
  if(!mine(s,g))return;
  const c=officer.career;
  if(!c){
    officer.career={...zero(totals),since:date(s),previous:officer.battles,partial,serving:true,events:[]};
    if(!partial)add(s,officer.career,'service',place(s,g),'加入'+s.player+'麾下 · LV.'+officer.initialLevel);
  }else if(!c.serving){
    c.serving=true;
    c.returns++;
    add(s,c,'service',place(s,g),'重归'+s.player+'麾下 · LV.'+(g.level||1));
  }
}

export function careerEvent(s,g,text,kind='growth',city){
  if(!mine(s,g))return;
  const c=careerFor(s,g.id);
  if(!c?.serving)return;
  if(kind==='award')c.awards++;
  add(s,c,kind,city??place(s,g),text);
}

export function leaveService(s,g,text,city){
  if(!mine(s,g))return;
  const c=careerFor(s,g.id);
  if(!c?.serving)return;
  c.serving=false;
  if(text==='被俘')c.captures++;
  add(s,c,'service',city??place(s,g),text);
}

export function civicDeed(s,g,text,kind){
  if(!mine(s,g))return;
  const c=careerFor(s,g.id);
  if(!c?.serving)return;
  c.deeds++;
  if(kind==='recruit')c.recruits++;
  if(kind==='find')c.finds++;
  if(text)add(s,c,'civic',place(s,g),text);
}

export function careerLevel(s,g,artName,city){
  const event={5:'可立志',10:'可进阶兵种',12:artName && '习得'+artName,15:'可精修',
    20:artName && artName+'觉醒',25:'可突破潜能'}[g.level];
  if(event)careerEvent(s,g,'升至 LV.'+g.level+' · '+event,'growth',city);
}

function counters(s,u){
  if(!s.chronicle || s.practice || !s.battle || s.battle.rival || u?.side!=='player' || !u.personId ||
      !careerFor(s,u.personId)?.serving)return;
  return u.service??=zero(combat);
}

export function creditGuard(s,u){
  const a=counters(s,u);
  if(a)a.guards++;
}

export function creditCast(s,u,art){
  const a=counters(s,u);
  if(a)a[art?'arts':'tactics']++;
}

export function creditImpact(s,u,target,before,cleansed=false){
  const a=counters(s,u);
  if(!a || before<=0)return;
  if(target.side===u.side){
    const healed=Math.max(0,target.troops-before);
    a.healed+=healed;
    if(target!==u && (healed || cleansed))a.rescues++;
  }else{
    a.damage+=Math.max(0,before-Math.max(0,target.troops));
    if(target.personId && (target.troops<=0 || target.status?.rout))a.routed++;
  }
}

export function settleCareer(s,battle,unit,won,city,reason){
  const c=careerFor(s,unit.personId);
  if(!c?.serving || s.practice || battle.rival)return;
  const defense=battle.mode==='defend';
  const a=unit.service || zero(combat);
  for(const k of combat)c[k]+=a[k];
  c[defense?'defenses':'attacks']++;
  if(won){
    c.wins++;
    c.streak++;
    c.longest=Math.max(c.longest,c.streak);
    if(defense)c.defenseWins++;
  }else c.streak=0;
  const core=battle.map?.objective;
  const entered=won && !defense && reason==='攻占城池核心' && unit.x===core?.x && unit.y===core?.y && unit.troops>0 && !unit.status?.rout;
  if(entered)c.cores++;
  const role=defense?'守城':battle.attackSourceIds?.length>1?'合围':'攻城';
  const text=role+' · '+(entered?'亲取城池核心':reason || (won?'获胜':'战败'));
  add(s,c,'battle',city,text,{won,result:{...a}});
}
