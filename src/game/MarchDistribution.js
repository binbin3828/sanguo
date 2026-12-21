import {MAX_BATTLE_GENERALS} from './BattleCore.js';
import {marchGuard,marchReview,recommendMarch} from './MarchCouncil.js';
import {shareRecruits} from './Reinforcement.js';

const strength=row=>row.person.troops+row.amount;
const troops=rows=>rows.reduce((n,r)=>n+strength(r),0);
const capacity=rows=>rows.reduce((n,r)=>n+r.vacancy-r.amount,0);

// Add to a trial allocation. Keep the actual officers and orders untouched.
function distribute(game,city,rows,target,selected,recruits){
  const stationed=rows.filter(r=>!r.onExpedition);
  const total=troops(stationed)+recruits;
  const {keep}=marchGuard(game,city,total);
  const ready=stationed.filter(({person:p})=>!game.orderFor(p.id) && p.stamina>=game.rules.battle.stamina &&
    (city.tracking?.paused || p.id!==city.tracking?.actor || selected.has(p.id)));
  const front=ready.filter(r=>selected.has(r.person.id));
  const limit=Math.min(MAX_BATTLE_GENERALS,stationed.length-1);
  const minimum=target && !target.owner ? 1 : 2;
  for(const row of ready){
    if(front.length>=limit || (front.length>=minimum && troops(front)+capacity(front)>=total-keep))break;
    if(!front.includes(row))front.push(row);
  }
  const home=stationed.filter(r=>!front.includes(r));
  // Cover the garrison deficit out of reserves. Existing and previously
  // accepted troops stay with their officers, even when only one can march.
  const guard=Math.min(recruits,capacity(home),Math.max(0,keep-troops(home)));
  const column=front.map(row=>({row,need:row.vacancy-row.amount,amount:0}));
  shareRecruits(column,recruits-guard);
  let left=recruits;
  for(const {row,amount} of column){
    row.amount+=amount;
    left-=amount;
  }
  for(const row of home){
    const n=Math.min(left,row.vacancy-row.amount);
    row.amount+=n;
    left-=n;
  }
  return rows;
}

function summary(city,rows,foodLimited=false){
  const receivers=rows.filter(r=>r.amount>0);
  const assigned=receivers.reduce((n,r)=>n+r.amount,0);
  return {rows,assigned,count:receivers.length,transferred:0,reserve:city.troops-assigned,foodLimited};
}

export function distributeForMarch(game,city,rows,draft){
  const target=game.city(draft.targetId);
  const selected=new Set(draft.adopted ? [] : draft.selectedIds);
  const stationed=rows.filter(r=>!r.onExpedition);
  let pool=Math.min(city.troops,capacity(stationed));
  if(!pool)return summary(city,rows);
  const propose=(base,n)=>distribute(game,city,base.map(r=>({...r})),target,selected,n);
  const full=propose(rows,pool);
  if(!target || stationed.length<2 || !full.some(r=>r.amount))return summary(city,full);

  // Preserve roster order for terrain tie-breaks. The city's total (assigned
  // plus reserve) stays constant, so the real harvest forecast still applies.
  const roster=game.generals(city.id);
  const original=selected.size ? null : recommendMarch(game,city,target);
  function assess(trial){
    const amounts=new Map(trial.filter(r=>!r.onExpedition).map(r=>[r.person,strength(r)]));
    const guards=roster.filter(p=>amounts.get(p)>0).map(p=>({...p,troops:amounts.get(p)}));
    const plan=selected.size ? {review:marchReview(game,city,target,[...selected],undefined,guards)}
      : recommendMarch(game,city,target,guards);
    if(!plan.review)return plan.foodLimited ? 'food' : 'unavailable';
    if(plan.review.suggested+plan.review.homeFood>city.food)return 'food';
    if(target.owner && original?.ids && (plan.ids.length<Math.min(2,original.ids.length) ||
      plan.review.combined<original.review.combined))return 'weaker';
    return 'ok';
  }
  const result=assess(full);
  if(result==='ok')return summary(city,full);

  // Reduce the draw from reserves, never the 30-turn ration or a manual load.
  // A higher guard threshold can leave another unit at home. Recheck the
  // remaining pool using the accepted integer allocations as the new base.
  let accepted=rows;
  while(pool>0){
    let low=0,high=pool+1,best;
    while(high-low>1){
      const mid=Math.floor((low+high)/2);
      const trial=propose(accepted,mid);
      if(assess(trial)==='ok'){low=mid;best=trial;}
      else high=mid;
    }
    if(!best)break;
    accepted=best;
    pool-=low;
  }
  return summary(city,accepted,result==='food');
}
