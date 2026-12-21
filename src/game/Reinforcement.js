import { companyPriority } from './Companies.js';
import { compareOfficerCombat } from './OfficerRosterOrder.js';

export const allocationModes = { off:'关闭', focus:'主力', strength:'战力', fair:'均衡', company:'编队' };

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

// Preview and execution use the same integer apportionment, with no donor troops.
export function reinforcementPlan(game,city,mode=city.replenish) {
  if (city.domesticDelegation?.paused || city.owner!==game.player || !Object.hasOwn(allocationModes,mode) || mode==='off') return [];
  const priority=companyPriority(game,city);
  const rows=game.generals(city.id)
    .filter(p=>!game.onExpedition(p.id))
    .map(person=>({person,need:Math.max(0,game.maxTroops(person)-person.troops),amount:0}))
    .filter(r=>r.need>0)
    .sort((a,b)=>(mode==='company' ? priority(a.person)-priority(b.person) : 0) || (mode==='focus' ? Number(!!b.person.focus)-Number(!!a.person.focus) : 0) ||
      compareOfficerCombat(game,a.person,b.person));
  let available=city.troops;
  if (mode==='fair') {
    shareRecruits(rows,available);
  } else {
    for (const row of rows) {
      row.amount=Math.min(available,row.need);
      available-=row.amount;
    }
  }
  return rows.filter(r=>r.amount>0);
}

export function reinforce(game,city,mode=city.replenish) {
  const rows=reinforcementPlan(game,city,mode);
  for(const {person,amount} of rows) {
    city.troops-=amount;
    person.troops+=amount;
  }
  return rows.reduce((n,r)=>n+r.amount,0);
}
