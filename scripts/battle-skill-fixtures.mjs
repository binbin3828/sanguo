import { SKILLS, TERRAIN, WEATHER, skillError } from '../src/game/BattleCore.js';

function unit(id, side, x, y, fields = {}) {
  return { id, personId: id, name: side === 'player' ? '赵云' : '夏侯惇', side, x, y,
    force: 93, intelligence: 90, level: 25, troops: 2250, initialTroops: 2250,
    mp: 100, maxMp: 100, armsType: '步兵', facing: side === 'player' ? 'right' : 'left',
    moved: false, acted: false, equipmentNames: [], status: {}, ...fields };
}

export function skillFixture(skillId, side = 'player') {
  const skill = SKILLS[skillId];
  const other = side === 'player' ? 'enemy' : 'player';
  const distinct = Object.keys(TERRAIN).slice(0, 8);
  const sourceKind = skill.sourceTerrain[1] ? 'plain' : distinct.find((name,i) => skill.sourceTerrain[i]);
  const targetKind = skill.targetTerrain[1] ? 'plain' : distinct.find((name,i) => skill.targetTerrain[i]);
  const width = 22, height = 16;
  const water = sourceKind === 'river' || targetKind === 'river';
  const tiles = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    const bank = Math.round(Math.sin(x * .31) * 1.6);
    if (water && y >= 2 + bank && y <= 8 + bank) return 'river';
    if (y < 3 && (x < 4 || x > 12)) return 'mountain';
    if ((x < 4 && y > 7) || (x > 13 && y < 7)) return 'forest';
    if (y === 9 && x >= 9 && x <= 10) return 'village';
    return (x + y * 5) % 7 < 2 ? 'grass' : 'plain';
  }));
  const armsType = sourceKind === 'river' || ['flood','torrent','tsunami'].includes(skillId) ? '水军'
    : ['volley','arrows','fireArrows','sweep','barrage'].includes(skillId) ? '弓兵'
    : ['trample','charge','assault','onslaught','ambush','tyranny','breakFormation','breakEnemy'].includes(skillId) ? '骑兵'
    : ['struggle','surround','duel','deathmatch','logs','rock'].includes(skillId) ? '步兵' : '玄兵';
  const source = unit(side + '-0', side, 5, 5, { specialty: skill.name,
    armsType, intelligence: 94, isRuler: skillId === 'recon' });
  tiles[source.y][source.x] = sourceKind;
  const opposition = unit(other + '-0', other, 10, 8);
  const reserve = unit(side + '-reserve', side, 3, 6);
  const battle = { version: 2, mode: 'attack', fromId: 0, toId: 1, rangeRule: 'balance16',
    weather: WEATHER[skill.weather.findIndex(Boolean)], forecast: '晴', turn: 2, turnLimit: 30, rngState: 17,
    supplies: { player: 5000, enemy: 5000 }, initialSupplies: { player: 5000, enemy: 5000 },
    money: { player: 0, enemy: 0 }, units: [source, opposition, reserve],
    map: { width, height, tiles, name: '交锋', objective: { x: 12, y: 10 }, hasWalls: false } };
  if (skill.target === 'none') return { battle, source, targets: [] };
  const targetSide = skill.target === 'ally' ? side : other;
  // Keep an actual adjacent supporting unit for 围攻. All other recipients must satisfy the engine's mask.
  if (skillId === 'surround') {
    battle.units.push(unit(side + '-support', side, 6, 5), unit(side + '-wing', side, 7, 4));
  }
  const offsets = [[1,0],[2,0],[1,-1],[0,-1],[0,1],[1,1],[-1,0],[-1,-1],[0,2],[2,-1],[-2,0],[3,0],[-3,0],[0,-3],[0,3]];
  const targets = [];
  for (const [dx,dy] of offsets) {
    const x = source.x + dx, y = source.y + dy;
    if (battle.units.some(existing => existing.x === x && existing.y === y)) continue;
    const receiver = unit(targetSide + '-target-' + targets.length, targetSide, x, y,
      { troops: targetSide === side ? 470 : 2750, armsType: targetKind === 'river' ? '水军' : '步兵' });
    const oldTerrain = tiles[y][x];
    tiles[y][x] = targetKind;
    if (skillError(battle, source, skillId, receiver)) {
      tiles[y][x] = oldTerrain;
      continue;
    }
    targets.push(receiver);
    battle.units.push(receiver);
    if (targets.length === (skill.area ? 3 : 1)) break;
  }
  if (!targets.length || (skill.area && targets.length < 2)) throw new Error('No valid QA target for ' + skillId);
  return { battle, source, targets };
}
