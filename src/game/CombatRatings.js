// Campaign callers pass effective attributes. Battle units already include training and equipment.
export const usesRatings = unit => unit.leadership != null || !!unit.buildRules;
export function combatRatings({force=0,intelligence=0,leadership=force}) {
  const l=leadership ?? force;
  return {
    物攻: Math.round((10*l+90*force)/100),
    物防: Math.round((55*l+30*force+15*intelligence)/100),
    谋攻: Math.round((10*l+90*intelligence)/100),
    谋防: Math.round((30*l+10*force+60*intelligence)/100)
  };
}

const controls = new Set(['bind','seal','rumor','stone']);
export const isControlTactic = id => controls.has(id);
const physical = new Set([
  'trample','charge','assault','ambush','struggle','volley','arrows','ram','onslaught',
  'deathmatch','barrage','breakFormation','sweep','breakEnemy','surround',
  'riverRaid','tigerFury','qilin','mountainRaid','swallow','ridingBow','flameBlades',
  'breakingRanks','crescent','longRoar','peerless','ironRide','eagleEye','loneHunt','dragonPass',
  'valleyAmbush','unbroken','rapidMarch','axebreak','shiftingLine','loneRider','coffinOath',
  'littleConqueror','riverTiger','twinBows','whiteHorse','breakerCamp','southernKing','liangTyrant'
]);
export const isPhysical = id => !id || physical.has(id);
export function damagePercent(source,target,id,skill) {
  if (!usesRatings(source)) return 100;
  if (skill.target==='ally') {
    if (['reinforce','reinforcements','prayer'].includes(id)) return 75;
    return id==='harmony' ? 80 : 100;
  }
  if (skill.target!=='enemy' || id==='duel') return 100;
  // Physical arts and encirclement already use the normal attack/defense ratio.
  if (skill.resolveCost && isPhysical(id)) return 100;
  const a=combatRatings(source), b=combatRatings(target);
  const delta=isPhysical(id) ? a.物攻-b.物防 : a.谋攻-b.谋防;
  if (skill.resolveCost) return Math.max(80,Math.min(120,100+.4*delta));
  return Math.max(25,Math.min(90,(id==='rout'?80:54)+.6*delta));
}
