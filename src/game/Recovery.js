// A loss belongs to exactly one battle and can only return to a friendly
// city where the survivors actually regrouped. No recovery on capture.
export const monthIndex = state => state.year * 12 + state.month;

export function admitWounded(game,armies,winner,retreated) {
  const admitted = [];
  // The recovery schedule belongs to the same ruleset as the losses.
  const localCare = game.state.ruleset==='baye2' && (!game.battle || game.battle.cityRules===1);
  for (const side of ['player','enemy']) {
    const won = winner === side, withdrew = side === 'player' && !won && retreated;
    const rate = won ? 40 : withdrew ? 30 : 15;
    const duration = won || withdrew ? 2 : 3;
    const losses = new Map();
    for (const {unit,general} of armies[side]) {
      if (general.status !== 'active' || !general.owner) continue;
      const city = game.city(general.cityId);
      if (!city || city.owner !== general.owner || !city.generals.includes(general)) continue;
      const net = Math.max(0,unit.initialTroops-unit.troops);
      if (net) losses.set(city,(losses.get(city) || 0)+net);
    }
    for (const [city,net] of losses) {
      const bonus=localCare ? game.localBenefit(city,'recovery') : 0;
      const count = Math.floor(net*(rate+bonus)/100);
      if (!count) continue;
      const start = monthIndex(game.state)+1;
      const schedule = city.recovery ??= {};
      const portion = Math.floor(count/duration);
      for (let i=0;i<duration;i++) {
        const part = i===duration-1 ? count-portion*i : portion;
        if (part) schedule[start+i] = (schedule[start+i] || 0)+part;
      }
      const extra=count-Math.floor(net*rate/100);
      if (side==='player') admitted.push({cityId:city.id,count,duration,...(extra ? {extra} : {})});
    }
  }
  return admitted;
}

export function recoverySummary(city,state) {
  const total=Object.values(city.recovery || {}).reduce((n,x)=>n+x,0);
  return {total,due:city.recovery?.[monthIndex(state)] || 0};
}

export function recoverTroops(city,state) {
  if (!city.recovery) return 0;
  const key = monthIndex(state);
  const count = city.recovery[key] || 0;
  delete city.recovery[key];
  if (!Object.keys(city.recovery).length) delete city.recovery;
  if (!city.owner) return 0;
  city.troops += count;
  return count;
}

export function validateRecovery(city,state) {
  if (city.recovery === undefined) return;
  const now = monthIndex(state);
  if (!city.owner || !city.recovery || typeof city.recovery!=='object' || Array.isArray(city.recovery) ||
    Object.entries(city.recovery).some(([k,n])=>!/^\d+$/.test(k) || String(+k)!==k ||
      +k<now || +k>now+3 || !Number.isSafeInteger(n) || n<=0 || n>10000000)) throw Error('伤兵记录损坏');
}
