import { companionWeight } from './OfficerPaths.js';
import { campaignFronts } from './BattleFronts.js';
import { ARMY_ORDER, MATCHUPS } from './Balance16BattleData.js';
import { normalizeArmy as normalize } from './ArmyBranches.js';
import { citySpecialty } from './CitySpecialties.js';

const routes = new WeakMap();

// Use the chosen approach, never the target's garrison or a second road.
// Ignore scenery and impassable walls. A bridge is a crossing, not a river tile.
export function marchTerrain(source, target) {
  const road = campaignFronts[target.name]?.roads[source.name];
  if (!road) return null;
  if (!routes.has(road)) {
    const cells = road.rows.join('').replace(/[ #]/g, '');
    const count = pattern => (cells.match(pattern) || []).length;
    const water = count(/[~f]/g), bridges = count(/b/g);
    const forest = count(/F/g), mountain = count(/M/g), open = count(/[.g]/g);
    const ground = water + bridges >= cells.length * .09 ? 'river' :
      forest + mountain >= cells.length * .21 ? 'hills' : 'plain';
    const focus = ground === 'river' ? '水军' :
      ground === 'plain' ? '骑兵' : mountain > forest ? '弓兵' : '步兵';
    routes.set(road, Object.freeze({name:road.name,ground,water,bridges,forest,mountain,open,focus}));
  }
  return routes.get(road);
}

// Apply the front's advantage most strongly to the first specialist. A second
// naval officer cannot cover another crossing on the same tile. Avoid crowding
// the column with one arm, but never exchange a veteran for a token detachment.
function fitness(arm, route, observed, local) {
  const army = ARMY_ORDER.indexOf(arm);
  const matchup = army >= 0 && observed.length ?
    observed.reduce((sum, i) => sum + MATCHUPS[army][i], 0) / observed.length : 1;
  const terrain = route?.focus === arm ? (arm === '水军' ? 1.32 : 1.15) :
    route?.ground === 'hills' ? ({'骑兵':.78,'水军':.78,'弓兵':1.09,'步兵':1.09}[arm] ?? 1) : 1;
  // Occupation utility is a small preference, never a combat buff.
  return {base:matchup * Math.min(1, terrain), first:matchup * terrain * (local ? 1.08 : 1)};
}

// Candidates and troop budget are determined by each council. Re-evaluate
// marginal value after every choice; never mutate the roster or consume RNG.
export function marchColumn(source, target, candidates, {budget, limit, arms = [], enough, minimum = 0}) {
  const local = citySpecialty(target)?.arms || [];
  const fits = arm => local.includes(arm);
  if (!target.owner) {
    const eligible = candidates.filter(p => p.troops >= minimum && p.troops <= budget);
    return eligible.sort((a,b) => a.troops - b.troops ||
      Number(fits(normalize(b.armsType))) - Number(fits(normalize(a.armsType)))).slice(0, 1);
  }
  const route = marchTerrain(source, target);
  const observed = arms.map(type => ARMY_ORDER.indexOf(normalize(type))).filter(i => i >= 0);
  const pool = candidates.map(p => {
    const arm = normalize(p.armsType);
    return {p, arm, ...fitness(arm, route, observed, fits(arm))};
  });
  const seen = new Map(), party = [];
  let strength = 0;
  while (party.length < limit) {
    let best = -1, value = 0;
    for (const [index, {p, arm, first, base}] of pool.entries()) {
      if (strength + p.troops > budget) continue;
      const count = seen.get(arm) || 0;
      const score = p.troops * companionWeight(p,party) * (count ? base * (1 - .10 * Math.min(2, count)) : first);
      if (score > value) { best = index; value = score; }
    }
    if (best < 0) break;
    const [{p, arm}] = pool.splice(best, 1);
    party.push(p);
    seen.set(arm, (seen.get(arm) || 0) + 1);
    strength += p.troops;
    if (enough?.(party.length, strength)) break;
  }
  return party;
}
