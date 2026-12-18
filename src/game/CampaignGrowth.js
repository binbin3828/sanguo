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

export function settleCampaignGrowth(game,winner,reason,retreated){
  const s=game.state,b=s.battle,out=[];
  if(!formal(s) || b?.growthRules!==1 || b.buildRules!==1 || retreated || b.deployment ||
      !['player','enemy'].every(side=>b.initialSupplies?.[side]>0 &&
        b.units.some(u=>u.side===side && u.initialTroops>0)))return out;
  const now=monthIndex(s),opposition={player:0,enemy:0};
  for(const u of b.units)opposition[u.side==='player'?'enemy':'player']+=u.initialTroops;
  const site=game.city(b.toId)?.name;
  for(const u of b.units){
    if(!u.personId || !u.initialTroops)continue;
    const g=game.battleGeneral(u);
    if(!eligible(g) || g.reviewMonth===now)continue;
    const core=winner===u.side && reason==='攻占城池核心' && u.x===b.map.objective.x && u.y===b.map.objective.y;
    const points=Math.min(fieldLimit,(u.fieldPractice||0)+(u.supportTurn?36:0)+(core?36:0));
    if(!points)continue;
    // An undefended remnant cannot fund an entire promotion. Neither a win
    // nor a superior force gets an extra multiplier. Veterans slow at 20.
    const base=128+points;
    const scale=Math.min(1,opposition[u.side]/400);
    const earned=Math.floor(base*scale*(g.level>=AWAKEN_LEVEL?.25:1));
    const amount=Math.min(earned,(MAX_GENERAL_LEVEL-g.level)*xpPerLevel-(g.experience||0));
    if(amount<=0)continue;
    g.reviewMonth=now;
    const from=g.level;
    g.experience=(g.experience||0)+amount;
    while(g.experience>=xpPerLevel && g.level<MAX_GENERAL_LEVEL){
      g.experience-=xpPerLevel;
      ++g.level;
      if(!b.rival)careerLevel(s,g,arts[artId(g)]?.name,site);
    }
    if(!b.rival && g.owner===s.player)out.push({name:g.name,amount,from,to:g.level});
  }
  return out;
}

// Reward effective civic work and the first three monthly reviews following
// action. Do not turn empty orders, repeated commands or inactivity into XP.
export function monthlyDrill(s,g){
  if(!formal(s) || !eligible(g))return 0;
  const now=monthIndex(s),age=now-g.reviewMonth;
  const field=age>=0 && age<=2?36:0;
  const civic=g.civicPracticeMonth===now?16:0;
  return Math.floor(Math.max(field,civic)*(g.level>=AWAKEN_LEVEL?.25:1));
}

export function validateGrowth(s){
  const now=monthIndex(s);
  function checkOfficer(g){
    if(g.fieldPractice!==undefined || g.growthRules!==undefined)throw Error('驻将不能携带战时历练');
    for(const date of [g.reviewMonth,g.civicPracticeMonth]){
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
      if(u.reviewMonth!==undefined || u.civicPracticeMonth!==undefined || u.fieldPractice!==undefined &&
        (!formal(s) || battle.growthRules!==1 || battle.buildRules!==1 || !u.personId || !recognized(s,u.name,u.personId) ||
         !Number.isSafeInteger(u.fieldPractice) || u.fieldPractice<1 || u.fieldPractice>fieldLimit))throw Error('战场历练记录损坏');
    }
  }
  const rows=s.lastBattleReport?.growth;
  if(rows!==undefined && (!Array.isArray(rows) || rows.length>20 ||
      new Set(rows.map(row=>row?.name)).size!==rows.length ||
      rows.some(r=>!r || !recognized(s,r.name) || !Number.isInteger(r.from) || !Number.isInteger(r.to) ||
        r.from<1 || r.from>=MAX_GENERAL_LEVEL || r.to<r.from || r.to>MAX_GENERAL_LEVEL || r.to-r.from>2 ||
        !Number.isInteger(r.amount) || r.amount<1 || r.amount>128+fieldLimit ||
        r.to-r.from<Math.floor(r.amount/xpPerLevel) || r.to-r.from>Math.ceil(r.amount/xpPerLevel))))
    throw Error('战报历练记录损坏');
}
