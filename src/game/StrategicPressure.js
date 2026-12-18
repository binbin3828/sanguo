import {difficultyOf} from './Difficulty.js';
import {monthIndex} from './Recovery.js';
import {capacity} from './Cultivation.js';

// Read-only projections must ignore foreign destinations even for a supply
// estimate. The issuing council keeps the shared ledger and pays real orders.
export function supplyView(view) {
  return Object.create(view,{orders:{value:view.orders.filter(o=>o.owner===view.player)}});
}

// All planning inputs below are public ownership, the ruler's own orders or
// reports brought back by its officers. The actual player has no special flag.
export function campaignFront(view,city) {
  const {state}=view,id=difficultyOf(state).id;
  const advanced=id==='veteran'||id==='expert';
  const months=Number.isInteger(state.scenarioStartYear)
    ? monthIndex(state)-state.scenarioStartYear*12 : Infinity;
  const holdings=new Map();
  for(const c of view.cities)if(c.owner)holdings.set(c.owner,(holdings.get(c.owner)||0)+1);
  const size=holdings.get(city.owner)||1;
  const attacks=advanced ? view.orders.filter(o=>o.owner===city.owner && o.type==='battle' &&
    !o.resolved && o.prepaid && view.city(o.cityId)?.owner===city.owner) : [];
  // Only public changes of hands and announced battles break a long stalemate.
  // Do not inspect the human ruler's reports or unannounced orders.
  const quiet=state.worldHistory?.length>=9 && state.worldHistory.slice(0,9).every(w=>
    !w.events?.some(e=>e.battleOutcome || e.type==='capture'));
  return {id,quiet,advanced,expert:id==='expert',novice:id==='novice',months,size,holdings,attacks};
}

export function counterWindow(city,target,now) {
  const repelled=city.repelled;
  return !!repelled && repelled.ruler===city.owner && repelled.enemy===target.owner &&
    repelled.target===target.id && now>repelled.month && now-repelled.month<=2;
}

// The garrison that held the walls may only have one exhausted officer.
// An expert can use its own other road into the attacking city instead.
// Share only the date of the defensive victory, never the enemy roster.
export function counterOrigin(view,city,target,now,expert) {
  if(counterWindow(city,target,now))return city;
  if(expert && target.owner)return view.adjacent(target).find(c=>c.owner===city.owner &&
    c!==city && counterWindow(c,target,now));
}

// Do not mistake thousands of unassigned reserves for another ten deployed
// officers. Use the scout's roster, including anyone still waiting to march.
// A real second column can face twice as many defenders. The scout's original
// transcript is kept verbatim; this estimate is for this assault alone.
export function expectedDefense(plan,intel,limit) {
  if(!plan.front.advanced && !plan.front.quiet || !intel.defenders.length)return intel.totalTroops;
  const slots=limit*(plan.support || plan.pincer ? 2 : 1);
  if(plan.front.quiet){
    // Fresh reconnaissance: count deployed units up to the battle limit,
    // allowing for some of the reserve being assigned before arrival.
    const field=intel.defenders.map(p=>p.troops).sort((a,b)=>b-a)
      .slice(0,slots).reduce((sum,value)=>sum+value,0);
    return Math.min(intel.totalTroops,field+Math.ceil((intel.troops||0)*.15));
  }
  const maximum=intel.defenders.map(p=>p.leadership==null ? intel.totalTroops :
      Math.max(p.troops,capacity(p.level,p.leadership))).sort((a,b)=>b-a)
    .slice(0,slots).reduce((sum,value)=>sum+value,0);
  return Math.min(maximum,intel.totalTroops);
}

export function frontPressure(view,city,target,front,now) {
  const {advanced,expert,novice,size,holdings,months,attacks}=front;
  const opposing=holdings.get(target.owner)||0;
  const cautious=opposing===1 && months<=(novice?12:5) && (novice || size>=4);
  const origin=advanced && counterOrigin(view,city,target,now,expert);
  const counter=!!origin;
  const parallel=!!target.owner && expert && attacks.some(o=>o.targetId!==target.id &&
    view.city(o.targetId)?.owner===target.owner);
  // The second column opens another front, never counts a separate battle's
  // strength towards its own odds. An allied invitation is handled separately.
  const duplicate=attacks.some(o=>o.targetId===target.id);
  const leader=opposing>=6 && opposing>size && opposing===Math.max(...holdings.values());
  const priority=(parallel?48:0)+(leader&&advanced?expert?27:14:0)+
    (counter?expert?84:47:0)-(cautious?30:0);
  return {counter,repelledMonth:origin?.repelled?.month,parallel,duplicate,priority,cautious};
}

// Mobilization affects when a column marches, never its damage, stats or cost.
// A beaten force first waits for stragglers. Two recent defeats impose the
// longer hard pause in rivalTargets even for an expert counterattack.
export function approach(view,city,choice,basePace,baseRatio,baseGuard) {
  const {front,pressure,recent,campaign,pincer,support,target}=choice;
  const {counter,parallel,cautious}=pressure;
  const {expert,novice,advanced,size}=front;
  const lost=choice.lost || counter;
  const heavy=target.owner && size>=8 && size>(front.holdings.get(target.owner)||0)*2;
  let pace=target.owner?basePace:40;
  let guard=baseGuard,ratio=baseRatio;
  if(novice) {
    pace*=target.owner ? .57 : .78;
    guard+=.06;
    ratio+=.12;
  }else if(advanced){
    pace+=expert?14:8;
    if(campaign || pincer)pace+=expert?22:12;
    if(counter)pace+=expert?52:29;
    if(parallel)pace+=25;
    if(!lost && !campaign && !parallel && size===1)guard+=.04;
    if(expert && (counter || parallel))ratio=Math.min(ratio,Math.max(.87,ratio-.08));
  }
  if(front.quiet && target.owner && !recent){
    pace=Math.max(pace,novice?32:expert?62:advanced?54:46);
    guard=Math.min(guard,size>1?.16:.25);
    ratio=Math.min(ratio,novice?.91:advanced?.77:.82);
  }
  if(cautious && !lost && !campaign)pace*=novice ? .35 : .65;
  if(heavy && !lost && !campaign && !parallel)pace*=.83;
  if(recent && !support) {
    pace*=novice ? .2 : .38;
    ratio+=.15;
  }
  if(advanced && city.lastMarch?.ruler===city.owner && monthIndex(view.state)-city.lastMarch.month===1 &&
     !counter && !support && !campaign)guard+=.06;
  return {pace:support?100:Math.max(1,Math.min(100,Math.round(pace))),
    ratio,guard:Math.min(advanced||novice ? .49 : .45,guard)};
}

// A marginal first probe on an exposed front can be turned into a defensive
// stand. The scouting order is still paid. A repeat visit with recent intel,
// a real allied column or a counterstroke is not held up. The opponent
// remains free to ignore the bait, and no bonus is applied to the siege.
export function holdForCounter(view,city,plan,strength,observed) {
  if(!plan.front.expert || plan.known || plan.lost || plan.campaign || plan.support ||
    plan.pressure.counter || plan.pressure.parallel || !observed ||
    strength<plan.ratio*observed || strength>=observed*1.16) return false;
  return plan.front.size===1 || view.expeditionTargets(city).filter(c=>c.owner).length>1;
}

// A stand-alone scout must be able to return useful information for a later
// attack or supply column. Preserve the last available domestic officer and
// gold for local government. Stagger visits without rolling the campaign RNG.
export function patrol(view,city,choice) {
  if(!choice?.front.advanced || !choice.target.owner || choice.known ||
     city.money<view.rules.scout.money+150 || supplyView(view).foodOutlook(city).needed) return;
  const now=monthIndex(view.state);
  if(city.recon?.ruler===city.owner && now-city.recon.month<2)return;
  if(!choice.pressure.counter && (now+city.id)%(choice.front.expert?2:3)!==0)return;
  const staff=view.availableGenerals(city.id,'scout');
  if(staff.length<2)return;
  const actor=staff.sort((a,b)=>view.intelligence(b)-view.intelligence(a))[0];
  return {actor,target:choice.target};
}
