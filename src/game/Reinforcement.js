import { compareOfficerCombat } from './OfficerRosterOrder.js';

// Old saves keep their mode strings. Every enabled player mode now uses one order.
const enabledModes = new Set(['focus','strength','fair','company']);
export const autoReplenishEnabled = mode => enabledModes.has(mode);

// Split by vacancies. A stable tie goes to the earlier officer in combat order.
export function shareRecruits(rows,available) {
  const total=rows.reduce((sum,r)=>sum+r.need,0);
  if(!total)return;
  const pool=Math.min(total,available);
  let remaining=pool;
  for(const row of rows) {
    row.amount=Math.floor(pool*row.need/total);
    row.remainder=pool*row.need%total;
    remaining-=row.amount;
  }
  rows.sort((a,b)=>b.remainder-a.remainder);
  for(let i=0;i<remaining;i++)rows[i].amount++;
}

// RivalCouncil supplies its own strategy. Player previews and settlement use the city switch.
export function reinforcementPlan(game,city,rivalMode) {
  if (city.domesticDelegation?.paused || city.owner!==game.player ||
      !autoReplenishEnabled(rivalMode ?? city.replenish)) return [];
  if (!rivalMode) return game.distributionPlan(city.id).rows.filter(r=>r.amount>0);
  const rows=game.generals(city.id)
    .filter(p=>!game.onExpedition(p.id))
    .map(person=>({person,need:Math.max(0,game.maxTroops(person)-person.troops),amount:0}))
    .filter(r=>r.need>0)
    .sort((a,b)=>compareOfficerCombat(game,a.person,b.person));
  let available=city.troops;
  if (rivalMode==='fair') {
    shareRecruits(rows,available);
  } else {
    for (const row of rows) {
      row.amount=Math.min(available,row.need);
      available-=row.amount;
    }
  }
  return rows.filter(r=>r.amount>0);
}

export function reinforce(game,city,rivalMode,limit=city.troops) {
  const rows=reinforcementPlan(game,city,rivalMode);
  let assigned=0;
  for(const row of rows) {
    const amount=Math.min(row.amount,limit-assigned);
    city.troops-=amount;
    row.person.troops+=amount;
    assigned+=amount;
    if(assigned>=limit)break;
  }
  return assigned;
}
