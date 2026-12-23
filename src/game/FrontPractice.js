import { campaignFronts } from './BattleFronts.js';
import { GameModel } from './GameModel.js?v=20261212-chronicle';
import { showcaseRoutes } from './ShowcaseMaps.js';

function garrison(city) {
  return city.generals.filter(g => g.owner === city.owner && g.status === 'active');
}

// Move actual officers within the disposable scenario. Their IDs, equipment
// and city rosters must still agree when the normal campaign battle settles.
function transfer(general, from, to) {
  from.generals.splice(from.generals.indexOf(general), 1);
  general.cityId = to.id;
  general.owner = to.owner;
  to.generals.push(general);
}

function muster(game, city, participants, size) {
  const ranks = game.generals(city.id).slice(0, size);
  if (ranks.length < size) {
    // Call up friendly officers first. Small independent factions can also
    // borrow officers from a third army, never from another column or the enemy city.
    const reserves = game.cities.filter(c => c.owner && !participants.includes(c))
      .sort((a, b) => priority(b) - priority(a));
    function priority(c) {
      return c.owner === city.owner ? 2 : participants.some(p => p.owner === c.owner) ? 0 : 1;
    }
    for (const reserve of reserves) {
      for (const general of game.generals(reserve.id)) {
        if (general.name === reserve.owner) continue;
        transfer(general, reserve, city);
        ranks.push(general);
        if (ranks.length === size) break;
      }
      if (ranks.length === size) break;
    }
  }
  if (ranks.length < size) throw new Error(city.name + '演练武将不足');
  // Use equal starting strength for both sides of the drill.
  for (const general of ranks) general.troops = 1000;
  return ranks;
}

export function frontPractice(catalog, name, origin, otherOrigin, difficulty='standard') {
  if (!Object.hasOwn(campaignFronts, name)) throw new Error('未知演练战场');
  const roads = campaignFronts[name].roads;
  const preferred = name === '濮阳' ? '南皮' : showcaseRoutes[name]?.from;
  const from = [origin, preferred].find(city => Object.hasOwn(roads, city)) ?? Object.keys(roads)[0];
  const fromId = catalog.names.indexOf(from), toId = catalog.names.indexOf(name);
  const joint = otherOrigin !== from && Object.hasOwn(roads, otherOrigin);
  const flankId = joint ? catalog.names.indexOf(otherOrigin) : null;
  const columnSize = joint ? 4 : 6, guardSize = joint ? 8 : 6;
  // Prefer a period with real opponents. Vacant and allied destinations are
  // still playable, including 柴桑 and 豫章, which are never held together.
  function strength(scenario) {
    const source = scenario.cities[fromId], target = scenario.cities[toId];
    const home = Math.min(columnSize, garrison(source).length);
    const flank = joint && scenario.cities[flankId];
    const allies = flank && flank.owner === source.owner ? Math.min(columnSize, garrison(flank).length) : 0;
    const away = target.owner && target.owner !== source.owner ? Math.min(guardSize, garrison(target).length) : 0;
    return (home + allies) * 3 + away * 2 + (away ? 3 : 0);
  }
  const scenario = catalog.scenarios
    .filter(s => s.cities[fromId]?.owner && garrison(s.cities[fromId]).length && s.cities[toId])
    .sort((a, b) => strength(b) - strength(a))[0];
  if (!scenario) throw new Error(from + '无可演练的剧本');
  const game = new GameModel(catalog, scenario.id, scenario.cities[fromId].owner,undefined,difficulty);
  game.state.practice = true;
  const source = game.city(fromId), target = game.city(toId);
  if (!target.owner || target.owner === source.owner) {
    const opponent = [...game.adjacent(target), ...game.cities]
      .find(c => c.owner && c.owner !== source.owner && game.generals(c.id).length);
    if (!opponent) throw new Error(name + '无可演练的对手');
    for (const general of game.generals(toId)) transfer(general, target, source);
    target.owner = opponent.owner;
  }
  const sources = [source];
  if (joint) {
    const flank = game.city(flankId);
    if (flank.owner !== source.owner) {
      // An enemy's local troops withdraw to their own city before this
      // approach is assigned to the player. Never change a ruler's allegiance.
      const refuge = flank.owner === target.owner ? target :
        game.cities.find(c => c !== flank && c.owner === flank.owner);
      for (const general of game.generals(flank.id)) {
        if (refuge) transfer(general, flank, refuge);
        else game.releaseGeneral(general);
      }
      flank.owner = source.owner;
    }
    sources.push(flank);
  }
  const participants = [...sources, target];
  const columns = sources.map(city => {
    const attackers = muster(game, city, participants, columnSize);
    // A landing needs a naval escort. Keep the commander's own training.
    if (campaignFronts[name].seaSplit || roads[city.name].wade || name === '襄阳') attackers[1].armsType = '水军';
    return { source: city, attackers };
  });
  const defenders = muster(game, target, participants, guardSize);
  // The campaign fields every armed defender up to its larger deployment limit.
  for (const general of game.generals(toId)) {
    if (defenders.includes(general)) continue;
    target.troops += general.troops;
    general.troops = 0;
  }
  game.updateGovernors();
  target.food = 2500;
  if (joint) game.openJointAttackBattle(target, columns, 2500, 0);
  else game.openAttackBattle(source, target, columns[0].attackers, 2500, 0);
  game.battle.weather = '晴';
  return game;
}
