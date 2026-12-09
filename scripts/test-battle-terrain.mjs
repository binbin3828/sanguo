import assert from 'node:assert/strict';
import { attackDamage, battleTerrainEffects } from '../src/game/BattleCore.js';
import { GameModel } from '../src/game/GameModel.js';

const armies = ['骑兵', '步兵', '弓兵', '水军', '极兵', '玄兵'];
const neutral = armies.map(() => [0, 0]);
const expected = {
  plain: neutral, grass: neutral, bridge: neutral, gate: neutral,
  mountain: [[-60,-50], [0,30], [0,30], [-60,-50], [-50,-35], [0,30]],
  forest: [[-50,-42.5], [0,15], [0,15], [-50,-42.5], [-50,-42.5], [0,15]],
  village: [[0,10], [0,10], [0,10], [100,120], [0,10], [0,10]],
  city: [[0,50], [0,50], [0,50], [100,200], [0,50], [0,50]],
  camp: [[0,20], [0,20], [0,20], [100,140], [0,20], [0,20]],
  river: [[-70,-70], [-60,-65], [-60,-65], [100,60], [-50,-60], [-50,-60]]
};

const map = { width: 2, height: 1, tiles: [['plain', 'plain']] };
const battle = { mode: 'attack', rangeRule: 'balance16', map };
for (const [tile, row] of Object.entries(expected)) {
  map.tiles[0][0] = tile;
  armies.forEach((armsType, i) => {
    const { attack, defense } = battleTerrainEffects(battle, { armsType, x: 0, y: 0 });
    assert.deepEqual([attack, defense], row[i], armsType + ' / ' + tile);
  });
}

// These are the equipped level-one stats in the 190 scenario. The save data also uses 水兵.
const navy = { id: 'player-0', name: '甘宁', side: 'player', armsType: '水兵', level: 1,
  force: 93, intelligence: 49, troops: 1000, x: 0, y: 0 };
const cavalry = { id: 'enemy-0', name: '刘备', side: 'enemy', armsType: '骑兵', level: 1,
  force: 85, intelligence: 76, troops: 1000, x: 1, y: 0 };
battle.units = [navy, cavalry];
map.tiles[0] = ['plain', 'plain'];
assert.equal(attackDamage(battle, navy, cavalry), 84);

map.tiles[0] = ['river', 'river'];
assert.equal(attackDamage(battle, cavalry, navy), 75);
const game = Object.create(GameModel.prototype);
game.state = { cities: [], battle };
assert.equal(game.battleStrikePreview(navy, cavalry).losses, 507);
game.battleAttack(navy, cavalry);
assert.equal(cavalry.troops, 493);

console.log('Validated terrain percentages for every army, and preview and damage for the 190 river battle.');
