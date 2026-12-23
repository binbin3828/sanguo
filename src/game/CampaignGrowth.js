// A review belongs to the actual officer and month, irrespective of side,
// owner, appointment or number of sieges fought before the next monthly tick.
import {activeMastery} from './Unrivaled.js';
import {expansionTier,recognized} from './ScenarioPeople.js';
import {officers} from './OfficerDefinitions.js';
import {monthIndex} from './Recovery.js';
import {tuitionStory} from './BondStories.js';
import {arts,artId,AWAKEN_LEVEL} from './BattleArts.js';
import {MAX_GENERAL_LEVEL} from './BattleCore.js';

const formal=s=>s.ruleset==='baye2' && !s.practice && !s.artPractice && s.cities?.length===38;
const known=g=>g && g.tier!=null && g.tier===(officers[g.name]?.[0]??expansionTier(g.name,g.id));
const eligible=g=>known(g) && g.status==='active' && g.owner && g.level<MAX_GENERAL_LEVEL;
// The threshold belongs to the level being left. All sources preserve overflow.
const veteranCosts=[120,140,160,200,250];
export const experienceToNext=level=>veteranCosts[level-AWAKEN_LEVEL]??100;
export function experienceRemaining(g){
  let room=-(g.experience||0);
  for(let level=g.level;level<MAX_GENERAL_LEVEL;level++)room+=experienceToNext(level);
  return Math.max(0,room);
}
export function recordPromotion(s,g,city){
  const id=artId(g);
  queueAwakening(s,g,arts[id]?.name,activeMastery(g,id));
}
const fieldLimit=72;
// Reports saved before the balance change can show 200 XP and two promotions.
const maxRecordedAward=200;

// One action earns one reward. Weight the level gap by actual casualties so
// splash order, overkill and hitting an almost empty detachment cannot inflate it.
export function damageExperience(level,hits){
  let losses=0,weightedGap=0,rout=0;
  for(const hit of hits){
    if(!(hit.losses>0))continue;
    const gap=hit.level-level;
    losses+=hit.losses;
    weightedGap+=gap*hit.losses;
    if(hit.routed)rout=Math.max(rout,(gap>0?24:gap===0?16:8)*Math.min(1,hit.losses/50));
  }
  if(!losses)return 0;
  const base=Math.min(44,Math.floor(Math.sqrt(losses)));
  const gap=Math.round(weightedGap/Math.max(50,losses));
  const xp=base+Math.max(-Math.floor(base/2),gap)+Math.floor(rout);
  return level>=AWAKEN_LEVEL?Math.max(1,Math.floor(xp/2)):xp;
}

export const mentoringExperience=gap=>Math.round(4*Math.sqrt(Math.max(0,gap)));

export function settleCampaignGrowth(game,winner,reason,retreated){
  const s=game.state,b=s.battle,out=[];
  if(!formal(s) || b?.growthRules!==1 || b.buildRules!==1 || retreated || b.deployment ||
      !['player','enemy'].every(side=>b.initialSupplies?.[side]>0 &&
        b.units.some(u=>u.side===side && u.initialTroops>0)))return out;
  const now=monthIndex(s),opposition={player:0,enemy:0};
  for(const u of b.units)opposition[u.side==='player'?'enemy':'player']+=u.initialTroops;
  const site=game.city(b.toId)?.name;
  // Freeze levels before anyone collects the review. A mixed siege can have
  // two rulers on one side, and even a max-level officer can lead juniors.
  const roster=[];
  for(const u of b.units){
    if(!u.personId || !u.initialTroops)continue;
    const g=game.battleGeneral(u);
    if(!known(g) || !g.owner || g.status!=='active')continue;
    const core=winner===u.side && reason==='攻占城池核心' && u.x===b.map.objective.x && u.y===b.map.objective.y;
    const points=Math.min(fieldLimit,(u.fieldPractice||0)+(u.supportTurn?36:0)+(core?36:0));
    roster.push({u,g,points,level:u.initialLevel??u.level});
  }
  for(const {u,g,points,level} of roster){
    if(g.level>=MAX_GENERAL_LEVEL)continue;
    const scale=Math.min(1,opposition[u.side]/400)*(level>=AWAKEN_LEVEL?.25:1);
    const room=experienceRemaining(g);
    const earned=points && g.reviewMonth!==now ? Math.floor((16+points/2)*scale) : 0;
    const personal=Math.min(room,earned);
    let mentoring=0;
    if(g.mentorMonth!==now && room>personal){
      const party=roster.filter(p=>p.u.side===u.side && p.g.owner===g.owner);
      if(party.some(p=>p.points)){
        for(const senior of party){
          const share=mentoringExperience(senior.level-level);
          const strength=Math.min(1,u.initialTroops/100,senior.u.initialTroops/100);
          mentoring=Math.max(mentoring,Math.floor(share*strength*scale));
        }
        mentoring=Math.min(room-personal,mentoring);
      }
    }
    const amount=personal+mentoring;
    if(amount<=0)continue;
    // Merely accompanying a march must not exhaust the officer's own review.
    if(personal)g.reviewMonth=now;
    if(mentoring)g.mentorMonth=now;
    const from=g.level;
    g.experience=(g.experience||0)+amount;
    while(g.experience>=experienceToNext(g.level) && g.level<MAX_GENERAL_LEVEL){
      g.experience-=experienceToNext(g.level);
      ++g.level;
      if(!b.rival)recordPromotion(s,g,site);
    }
    if(!b.rival && g.owner===s.player)out.push({name:g.name,amount,from,to:g.level,...(mentoring?{mentoring}:{})});
  }
  return out;
}

export const civicExperienceForLevel=level=>level>=AWAKEN_LEVEL ? 1 : 2;

export function monthlyCivicExperience(s,g){
  if(!formal(s) || !eligible(g) || g.civicPracticeMonth!==monthIndex(s))return 0;
  return civicExperienceForLevel(g.level);
}

// Small early catch-up only. Equipment cannot qualify a general for extra XP.
const rivalExperienceRates={novice:0,standard:2,veteran:2,expert:4};
export function rivalTrainingExperience(game,g){
  const s=game.state;
  if(!formal(s) || g.owner===s.player || g.level>=12 || !eligible(g))return 0;
  return rivalExperienceRates[s.difficulty??'standard'];
}

// A report omits starting XP, which can be anywhere below the first threshold.
function plausiblePromotion({from,to,amount}){
  let spent=0;
  for(let level=from;level<to;level++)spent+=experienceToNext(level);
  return amount+experienceToNext(from)>spent &&
    (to===MAX_GENERAL_LEVEL ? amount<=spent : amount<spent+experienceToNext(to));
}

export function validateGrowth(s){
  const now=monthIndex(s);
  function checkOfficer(g){
    if(g.fieldPractice!==undefined || g.growthRules!==undefined)throw Error('驻将不能携带战时历练');
    for(const date of [g.reviewMonth,g.mentorMonth,g.civicPracticeMonth]){
      if(date!==undefined && (!formal(s) || !known(g) || !Number.isSafeInteger(date) || date<1 || date>now))
        throw Error('武将历练月份损坏');
    }
  }
  for(const c of s.cities)for(const g of c.generals)checkOfficer(g);
  for(const order of s.orders || [])if(order.traveler)checkOfficer(order.traveler);
  for(const battle of [s.battle,s.rivalBattle]){
    if(!battle)continue;
    if(battle.growthRules!==undefined && (battle.growthRules!==1 || s.ruleset!=='baye2'))
      throw Error('战场历练版本不兼容');
    for(const u of battle.units){
      if(u.reviewMonth!==undefined || u.mentorMonth!==undefined || u.civicPracticeMonth!==undefined ||
        u.initialLevel!==undefined && (!Number.isInteger(u.initialLevel) || u.initialLevel<1 || u.initialLevel>u.level) ||
        u.fieldPractice!==undefined &&
        (!formal(s) || battle.growthRules!==1 || battle.buildRules!==1 || !u.personId || !recognized(s,u.name,u.personId) ||
         !Number.isSafeInteger(u.fieldPractice) || u.fieldPractice<1 || u.fieldPractice>fieldLimit))throw Error('战场历练记录损坏');
    }
  }
  const rows=s.lastBattleReport?.growth;
  if(rows!==undefined && (!Array.isArray(rows) || rows.length>20 ||
      new Set(rows.map(row=>row?.name)).size!==rows.length ||
      rows.some(r=>!r || !recognized(s,r.name) || !Number.isInteger(r.from) || !Number.isInteger(r.to) ||
        r.from<1 || r.from>=MAX_GENERAL_LEVEL || r.to<r.from || r.to>MAX_GENERAL_LEVEL || r.to-r.from>2 ||
        !Number.isInteger(r.amount) || r.amount<1 || r.amount>maxRecordedAward ||
        r.mentoring!==undefined && (!Number.isInteger(r.mentoring) || r.mentoring<1 ||
          r.mentoring>Math.min(r.amount,mentoringExperience(MAX_GENERAL_LEVEL-1))) ||
        !plausiblePromotion(r))))
    throw Error('战报历练记录损坏');
}

const mine=(s,g)=>s.chronicle && !s.practice && g?.owner===s.player && g.status==='active';

export function civicDeed(s,g){
  if(formal(s) && eligible(g) && recognized(s,g.name,g.id))g.civicPracticeMonth=monthIndex(s);
}

export function recordTuition(s,city,student){
  if(!mine(s,student))return;
  const teacher=city.generals.find(g=>g.name==='诸葛亮' && mine(s,g));
  if(teacher)tuitionStory(s,teacher,student,city);
}

// Only the live campaign consumes these notices. Reloads and speculative
// boards cannot replay promotions from the real roster.
const notices=new WeakMap();
export function takeAwakenings(state){
  const pending=notices.get(state)||[];
  notices.delete(state);
  return pending;
}
function queueAwakening(s,g,artName,perk){
  if(perk && mine(s,g) && !s.artPractice){
    const queue=notices.get(s)||[];
    queue.push({name:g.name,armsType:g.armsType,artName,text:perk.text});
    notices.set(s,queue);
  }
}

// Temporary battle contribution is used only for monthly growth.
function creditDrill(s,u,points){
  if(points>0 && u?.personId && s.battle?.growthRules===1 && s.battle.buildRules===1 &&
    s.ruleset==='baye2' && !s.practice && !s.artPractice && s.cities?.length===38 &&
    recognized(s,u.name,u.personId))u.fieldPractice=Math.min(72,(u.fieldPractice||0)+points);
}

export function creditGuard(s,u){
  creditDrill(s,u,36);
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
}
