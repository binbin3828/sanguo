// A review belongs to the actual officer and month, irrespective of side,
// owner, appointment or number of sieges fought before the next monthly tick.
import {expansionTier,recognized} from './ScenarioPeople.js';
import {officers} from './OfficerDefinitions.js';
import {monthIndex} from './Recovery.js';
import {careerLevel} from './OfficerCareer.js';
import {arts,artId,AWAKEN_LEVEL} from './BattleArts.js';
import {MAX_GENERAL_LEVEL} from './BattleCore.js';

const formal=s=>s.ruleset==='baye2' && !s.practice && !s.artPractice && s.cities?.length===38;
const known=g=>g && g.tier!=null && g.tier===(officers[g.name]?.[0]??expansionTier(g.name,g.id));
const eligible=g=>known(g) && g.status==='active' && g.owner && g.level<MAX_GENERAL_LEVEL;
const xpPerLevel=100;
const fieldLimit=72;
// A small grade advantage for participating in combat, never for waiting.
export const gradeExperience=g=>[8,6,4,2,0][g.tier]??0;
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
    const room=(MAX_GENERAL_LEVEL-g.level)*xpPerLevel-(g.experience||0);
    const earned=points && g.reviewMonth!==now ? Math.floor((16+points/2+gradeExperience(g))*scale) : 0;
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
    while(g.experience>=xpPerLevel && g.level<MAX_GENERAL_LEVEL){
      g.experience-=xpPerLevel;
      ++g.level;
      if(!b.rival)careerLevel(s,g,arts[artId(g)]?.name,site);
    }
    if(!b.rival && g.owner===s.player)out.push({name:g.name,amount,from,to:g.level,...(mentoring?{mentoring}:{})});
  }
  return out;
}

export function monthlyCivicExperience(s,g){
  if(!formal(s) || !eligible(g) || g.civicPracticeMonth!==monthIndex(s))return 0;
  return g.level>=AWAKEN_LEVEL ? 4 : 16;
}

// Small early catch-up only. Equipment cannot qualify a general for extra XP.
const rivalExperienceRates={novice:[0,0],standard:[2,6],veteran:[2,8],expert:[4,10]};
export function rivalTrainingExperience(game,g){
  const s=game.state;
  if(!formal(s) || g.owner===s.player || g.level>=12 || !eligible(g))return 0;
  const rates=rivalExperienceRates[s.difficulty??'standard'];
  return rates[g.tier<=1?1:0];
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
        r.to-r.from<Math.floor(r.amount/xpPerLevel) || r.to-r.from>Math.ceil(r.amount/xpPerLevel))))
    throw Error('战报历练记录损坏');
}
