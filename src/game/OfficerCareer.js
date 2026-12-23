import {confer,honors,pendingHonors} from './OfficerHonors.js';
import {validMemories,tuitionStory} from './BondStories.js';
import {bonds} from './OfficerBonds.js';
import {monthIndex} from './Recovery.js';
import {expansionTier,recognized} from './ScenarioPeople.js';
import {fieldStudy,TRAIT_LEVEL} from './OfficerTraits.js';
import {officers} from './OfficerDefinitions.js';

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

function validMilestones(c){
  if(c.original!==undefined && (typeof c.original!=='boolean' || (c.original && (!c.serving || c.returns))))return false;
  if(c.lastStand!==undefined && (c.lastStand!==true || !c.defenseWins))return false;
  if(c.bestRout!==undefined && (!validNumber(c.bestRout) || c.bestRout>c.routed))return false;
  if(c.administration!==undefined && (!validNumber(c.administration) || c.administration>c.deeds))return false;
  if(c.distinctions!==undefined && (!c.distinctions || typeof c.distinctions!=='object' || Array.isArray(c.distinctions) ||
    !Object.entries(c.distinctions).every(([id,n])=>validNumber(n) && n>=c.since &&
      honors.some(h=>h.id===id && id!=='founder' && h.count(c,false)>=h.goal))))return false;
  if(c.companions!==undefined && (!c.companions || typeof c.companions!=='object' || Array.isArray(c.companions) ||
    !Object.entries(c.companions).every(([id,n])=>bonds.some(b=>b.id===id) && validNumber(n) &&
      (id==='mentor'||n<=careerBattles(c)))))return false;
  return true;
}

export function validCareer(c,name){
  return c===undefined || (validCounters(c,totals) && typeof c.serving==='boolean' && validNumber(c.since) &&
    c.recruits+c.finds<=c.deeds && c.wins-c.defenseWins<=c.attacks &&
    validNumber(c.previous) && typeof c.partial==='boolean' && c.wins<=careerBattles(c) && c.defenseWins<=Math.min(c.wins,c.defenses) &&
    c.cores<=c.wins-c.defenseWins && c.streak<=c.longest && c.longest<=c.wins &&
    Array.isArray(c.events) && c.events.length<=45 && c.events.every(e=>e && typeof e.kind==='string' && Object.hasOwn(limits,e.kind) &&
      (e.kind!=='battle' || (typeof e.won==='boolean' && validCounters(e.result,combat))) &&
      validNumber(e.when) && typeof e.city==='string' && typeof e.text==='string' && e.text.length<=240) && validMilestones(c) && validMemories(c.memories,name));
}
export function validateService(battle){
  if(!validMemories(battle?.newStories))throw Error('同袍故事记录损坏');
  if(battle?.bondRules!==undefined && (battle.bondRules!==1 || battle.deployment))throw Error('战场羁绊记录损坏');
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
  c.original=false;
  if(text==='被俘')c.captures++;
  add(s,c,'service',city??place(s,g),text);
}

export function civicDeed(s,g,text,kind){
  // AI city views share actual officers but intentionally have no chronicle.
  // Record a successful assignment before filtering the player's diary.
  if(s.ruleset==='baye2' && !s.practice && !s.artPractice && s.cities?.length===38 &&
    g?.status==='active' && g.owner && g.level<25 && recognized(s,g.name,g.id) &&
    g.tier===(officers[g.name]?.[0]??expansionTier(g.name,g.id)))g.civicPracticeMonth=monthIndex(s);
  if(!mine(s,g))return;
  const c=careerFor(s,g.id);
  if(!c?.serving)return;
  const pending=pendingHonors(c);
  c.deeds++;
  if(kind==='recruit')c.recruits++;
  if(kind==='find')c.finds++;
  if(kind==='administration')c.administration=(c.administration||0)+1;
  confer(c,date(s),pending);
  if(text)add(s,c,'civic',place(s,g),text);
}

function countBond(c,id){
  const counts=c.companions??={};
  counts[id]=(counts[id]||0)+1;
}

export function recordTuition(s,city,student){
  if(!mine(s,student))return;
  const teacher=city.generals.find(g=>g.name==='诸葛亮' && mine(s,g));
  if(!teacher)return;
  tuitionStory(s,teacher,student,city);
  for(const g of [teacher,student]){
    const c=careerFor(s,g.id);
    if(!c?.serving)continue;
    countBond(c,'mentor');
    if(c.companions.mentor===1)careerEvent(s,g,g===student?'师从诸葛亮':'传授兵法于姜维');
  }
}

// Only the live campaign consumes these notices. Reloads and speculative
// boards cannot replay promotions from the real roster.
const notices=new WeakMap();
export function takeAwakenings(state){
  const pending=notices.get(state)||[];
  notices.delete(state);
  return pending;
}
export function careerLevel(s,g,artName,city,perk){
  if(perk && mine(s,g) && !s.artPractice){
    const queue=notices.get(s)||[];
    queue.push({name:g.name,armsType:g.armsType,artName,text:perk.text});
    notices.set(s,queue);
  }
  // An imported battle keeps its old rules through settlement, including the officer's diary.
  const event={5:fieldStudy[g.path]?.[0],10:'可进阶兵种',12:artName && '习得'+artName,
    [TRAIT_LEVEL]:(!s.battle || s.battle.buildRules===1) && '特性精通',
    20:artName && artName+'觉醒',25:'百战 · 开战战意 +12'+(perk?'，'+artName+'无双觉醒。'+perk.text:'')}[g.level];
  if(event)careerEvent(s,g,'升至 LV.'+g.level+' · '+event,'growth',city);
}

function counters(s,u){
  if(!s.chronicle || s.practice || !s.battle || s.battle.rival || u?.side!=='player' || !u.personId ||
      !careerFor(s,u.personId)?.serving)return;
  return u.service??=zero(combat);
}

// Keep one bounded score per combatant. Counters in the personal chronicle
// only represent our own side, while field experience must work for both.
function creditDrill(s,u,points){
  if(points>0 && u?.personId && s.battle?.growthRules===1 && s.battle.buildRules===1 &&
    s.ruleset==='baye2' && !s.practice && !s.artPractice && s.cities?.length===38 &&
    recognized(s,u.name,u.personId))u.fieldPractice=Math.min(72,(u.fieldPractice||0)+points);
}

export function creditGuard(s,u){
  creditDrill(s,u,36);
  const a=counters(s,u);
  if(a)a.guards++;
}

export function creditCast(s,u,art){
  const a=counters(s,u);
  if(a)a[art?'arts':'tactics']++;
}

export function creditImpact(s,u,target,before,cleansed=false){
  if(u && before>0 && target!==u && s.battle?.growthRules===1){
    if(target.side===u.side) {
      creditDrill(s,u,Math.ceil(Math.max(0,target.troops-before)/8)+(cleansed?36:0));
    }else{
      const harm=Math.max(0,before-Math.max(0,target.troops));
      const disabled=['bind','confusion','silence','stone','dread'].some(id=>target.status?.[id]);
      creditDrill(s,u,Math.ceil(harm/8)+(disabled && !harm?36:0));
      creditDrill(s,target,Math.ceil(harm/16));
    }
  }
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

export function settleCareer(s,battle,unit,won,city,reason,team){
  const c=careerFor(s,unit.personId);
  if(!c?.serving || s.practice || battle.rival)return;
  const defense=battle.mode==='defend';
  const pending=pendingHonors(c);
  const a=unit.service || zero(combat);
  // Older records only retain the last twelve battles. Preserve the known peak.
  c.bestRout=Math.max(c.bestRout??Math.max(0,...c.events.filter(e=>e.kind==='battle').map(e=>e.result.routed)),a.routed);
  if(defense && won && s.cities.filter(t=>t.owner===s.player).length===1)c.lastStand=true;
  if(battle.bondRules)for(const b of team)if(b.names.includes(unit.name))countBond(c,b.id);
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
  return confer(c,date(s),pending);
}
