import {activeMastery} from './Unrivaled.js';
import {combatRatings, usesRatings, damagePercent, isControlTactic} from './CombatRatings.js';
import { addTraitSkills, traitFactor, studyPower } from './OfficerTraits.js';
import { heroPower } from './HeroArts.js';
import { localGuard } from './CityService.js';
import { citySpecialty } from './CitySpecialties.js';
import {attackBondFactor,spellBond} from './OfficerBonds.js';
import {activeBranch,mysticBoost,advisorBoost,attacksAlongCharge} from './ArmyBranches.js';
import {fieldCenter,blockedSteps,fieldMultiplier,isFormation} from './Formations.js';
import { arts, cleansingArt, artId, ART_LEVEL, resolveValue, disabledBy, passDestination, pinned, chargeLength } from './BattleArts.js';
import { capacity, tacticCost } from './Cultivation.js';
import { hasRelic, troopDamage } from './Relics.js';
import { CLASSIC_ATTACK_ROWS } from './ClassicBattleRanges.js';
import { isRiverTile, isWaterway } from './TerrainKinds.js';
import { isSiege } from './SiegeScene.js';
import {
  ARMY_ORDER, ARMY_SKILL_IDS, TERRAIN_ORDER, ARMY_MOVES, MOVEMENT_COSTS, TERRAIN_DEFENSE, TERRAIN_COMBAT,
  ATTACK_COEFFICIENTS, DEFENSE_COEFFICIENTS, MATCHUPS, ATTACK_MASKS, FRONT_NAVY, FRONT_ATTACK, FRONT_DEFENSE,
  TERRAIN_ATTACK_MASKS, EQUIPMENT_ATTACK_MASKS, SKILL_VALUES, SKILL_MASKS
} from './Balance16BattleData.js?v=20261202-rules16';
import { makeLargeBattleMap, MAX_BATTLE_GENERALS } from './BattleMaps.js?v=20261212-joint-defense';

export { MAX_BATTLE_GENERALS };
export const WEATHER = ['晴', '阴', '风', '雨', '冰雹'];
const DEFAULT_ARMY = ARMY_ORDER.indexOf('步兵');
const WATER_ARMY = ARMY_ORDER.indexOf('水军');
const armyIndex = unit => {
  const index = ARMY_ORDER.indexOf(unit.armsType === '水兵' ? '水军' : unit.armsType);
  return index < 0 ? DEFAULT_ARMY : index;
};
export const matchupPercent=(source,target)=>Math.round(MATCHUPS[armyIndex(source)][armyIndex(target)]*100);
const PLAIN = TERRAIN_ORDER.indexOf('plain');
// Keep the original eight terrain columns in the combat and skill tables.
const combatTile = tile => tile === 'ford' ? 'river' : tile;
const terrainIndex = tile => {
  const index = TERRAIN_ORDER.indexOf(combatTile(tile));
  return index < 0 ? PLAIN : index;
};
const terrainNames = {
  plain: '平原', grass: '草地', mountain: '山地', forest: '森林', village: '村庄',
  city: '城池', camp: '营寨', river: '河流', ford: '浅滩', bridge: '桥梁', wall: '城墙', gate: '城门'
};
export const TERRAIN = Object.fromEntries(Object.entries(terrainNames)
  .map(([id, name]) => [id, { name, defense: TERRAIN_DEFENSE[terrainIndex(id)] }]));
// The sea uses the established water rules, including naval equipment.
export const battleTerrainName = (map,kind) => map.offshore && kind==='river' ? '海域' : TERRAIN[kind].name;

const terrainOf = (battle, unit) => terrainIndex(tileAt(battle, unit.x, unit.y));
const weatherIndex = battle => Math.max(0, WEATHER.indexOf(battle.weather));

export const MAX_GENERAL_LEVEL = 25;
// The 1.6 config sets the battle ration divisor to 2.
export const battleFoodConsumption = troops => Math.floor(Math.sqrt(Math.max(0, troops)) / 2);

export const SKILLS = Object.fromEntries(Object.entries(SKILL_VALUES).map(([id, values]) => {
  const [name, target, area, condition, power, supplies, cost, chance, weather, targetTerrain, sourceTerrain, targetArmy] = values;
  return [id, { id, name, target, area, condition, power, supplies, cost, chance, weather, targetTerrain, sourceTerrain, targetArmy }];
}));
export const BATTLE_SKILLS = { ...SKILLS, ...arts };
export const SKILL_CONDITION_TEXT = {
  dread: '本次应战不能移动，物理伤害降低四分之一', bind: '暂时无法移动', ward: '可穿过敌军相邻格，免受八阵图、定身、咒封、流言和石阵影响', silence: '暂时无法施计',
  confusion: '暂时无法行动', stone: '无法行动，换日损失当前兵力的 1/8', rout: '立即退场'
};

const skillIdsByName = new Map(Object.entries(SKILLS).map(([id, skill]) => [skill.name, id]));

export function skillLearningPath(unit) {
  if (unit.personId === null) return new Map();
  const branch = ARMY_SKILL_IDS[armyIndex(unit)];
  const specialty = unit.specialty ?? (unit.name === '诸葛亮' ? '石阵' : '');
  const ids = new Map();
  const art = artId(unit);
  if (art) ids.set(art, ART_LEVEL);
  if (skillIdsByName.has(specialty)) ids.set(skillIdsByName.get(specialty), 1);
  if (unit.isRuler) ids.set('recon', 1);
  branch.forEach((id, index) => {
    if (!ids.has(id)) ids.set(id, Math.max(1, Math.ceil(index * (MAX_GENERAL_LEVEL + 1) / branch.length)));
  });
  addTraitSkills(unit,ids);
  return ids;
}

const key = (x, y) => `${x},${y}`;
export const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const alive = unit => Boolean(unit && unit.troops > 0 && !unit.status?.rout);
export const actionBlocked = unit => Boolean(unit?.status?.stone || unit?.status?.confusion);
export const canAct = unit => alive(unit) && !unit.acted && !actionBlocked(unit);
export const MAX_MISSED_ACTIONS = 2;
export const preventsAction = condition => condition === 'stone' || condition === 'confusion';
export function effectiveCondition(unit, skill) {
  return unit.missedActions >= MAX_MISSED_ACTIONS && preventsAction(skill.condition) ? null : skill.condition;
}

// Player orders are free-form. Enemies get one pass in order, so a later
// ally cleansing a skipped enemy cannot give it back that action.
export function countMissedAction(battle,unit) {
  if (battle.buildRules !== 1) return;
  if (alive(unit) && !unit.acted && actionBlocked(unit)) {
    unit.missedActions = Math.min(MAX_MISSED_ACTIONS, (unit.missedActions || 0) + 1);
  } else delete unit.missedActions;
}
export const tileAt = (battle, x, y) => battle.map?.tiles[y]?.[x] || null;
export const occupantAt = (battle, x, y) => battle.units.find(unit => alive(unit) && unit.x === x && unit.y === y);

// Only for a single board render. Preserve occupantAt's first living unit
// during overlapping replay frames, without keeping an index across moves.
export function battleOccupants({map:{width,height},units}) {
  const cells=new Array(width*height);
  for(const unit of units){
    const {x,y}=unit;
    if(alive(unit) && x>=0 && x<width && y>=0 && y<height && Number.isInteger(x) && Number.isInteger(y)){
      cells[y*width+x]??=unit;
    }
  }
  return cells;
}

export function battleFacing(from, to, facing = from.facing) {
  if (to.x === from.x) return facing;
  return to.x < from.x ? 'left' : 'right';
}

export function battlePathFacing(path, facing) {
  for (let index = 1; index < path.length; index++) {
    facing = battleFacing(path[index - 1], path[index], facing);
  }
  return facing;
}

export function makeBattleMap(fromId, toId, attackColumns, defenseColumns) {
  return makeLargeBattleMap(fromId, toId, attackColumns, defenseColumns);
}

export function riverStance(unit, terrain) {
  if (!isRiverTile(terrain)) return '';
  return unit.armsType === '水军' || unit.armsType === '水兵' ? 'aboard' : 'wading';
}

const isCampaignFront = battle => battle?.cityDefense && isSiege(battle.map) && battleRangeRule(battle) === 'balance16';

function baseMovementCost(unit, tile, battle) {
  if (!tile || tile === 'wall') return Infinity;
  const army = armyIndex(unit);
  if (tile === 'bridge' || tile === 'ford') return army === WATER_ARMY ? 1 : 2;
  if (army === WATER_ARMY && (tile === 'plain' || tile === 'gate') && isCampaignFront(battle)) return 1;
  return MOVEMENT_COSTS[army][terrainIndex(tile)];
}

function mountStepSaving(unit, tile, baseCost) {
  return (tile === 'mountain' || tile === 'forest') && baseCost > 1 && Number.isFinite(baseCost) && hasRelic(unit, '的卢') ? 1 : 0;
}

export function movementCost(unit, tile, battle) {
  const cost = baseMovementCost(unit, tile, battle);
  return cost - mountStepSaving(unit, tile, cost);
}

export const movementCostKey = unit => `${unit.armsType}:${hasRelic(unit, '的卢') ? 1 : 0}`;

export function marchMountSaving(battle, unit, path) {
  if (!hasRelic(unit, '的卢')) return 0;
  return path.slice(1).reduce((saving, {x,y}) => {
    const tile = tileAt(battle, x, y);
    return saving + mountStepSaving(unit, tile, baseMovementCost(unit, tile, battle));
  }, 0);
}

// Step costs are small positive integers. FIFO buckets keep equal-cost
// routes in the same order as a stable sort, including the two distinct
// direction orders used for goal estimates and actual march paths.
const fieldSteps = [[1,0],[-1,0],[0,1],[0,-1]];
const marchSteps = [[0,-1],[0,1],[-1,0],[1,0]];

// Reverse Dijkstra field lets AI judge a distant objective through bridges and mountain passes.
export function distanceField(battle, unit, target) {
  const costs = new Map([[key(target.x, target.y), 0]]);
  const pending = [[target]];
  for (let d=0; d<pending.length; d++) {
    if (!pending[d]) continue;
    for (const point of pending[d]) {
      if (d !== costs.get(key(point.x,point.y))) continue;
      const cost = d + movementCost(unit,tileAt(battle,point.x,point.y),battle);
      if (!Number.isFinite(cost)) continue;
      for (const [dx,dy] of fieldSteps) {
        const x = point.x + dx, y = point.y + dy;
        if (x < 0 || y < 0 || x >= battle.map.width || y >= battle.map.height || !tileAt(battle,x,y)) continue;
        const next = key(x,y);
        if (cost >= (costs.get(next) ?? Infinity)) continue;
        costs.set(next,cost);
        (pending[cost] ??= []).push({x,y});
      }
    }
  }
  return costs;
}

export function movementBudget(unit, speed = unit.speed || 0) {
  return Math.min(8, ARMY_MOVES[armyIndex(unit)] + speed + (activeBranch(unit)==='scout'?1:0));
}

export function battleMovementBudget(battle, unit) {
  const base = movementBudget(unit) + (unit.branch==='marine' && isRiverTile(tileAt(battle,unit.x,unit.y)) ? 1 : 0);
  if (!unit.equipmentNames?.includes('走舸')) return base;
  return riverStance(unit, tileAt(battle, unit.x, unit.y)) === 'aboard' ? base + 2 : base;
}

export function reachableTiles(battle, unit) {
  if (!canAct(unit) || unit.moved || pinned(unit)) return [];
  // The reference only admits steps that leave positive movement power.
  const budget = unit.afterPass ? 3 : battleMovementBudget(battle, unit) - 1;
  const allies = new Set();
  const enemies = new Set();
  const controlled = new Set();
  for(const p of blockedSteps(battle,unit)) controlled.add(key(p.x,p.y));
  for (const other of battle.units) {
    if (!alive(other)) continue;
    const position = key(other.x, other.y);
    if (other.side === unit.side) {
      allies.add(position);
    } else {
      enemies.add(position);
      if (!unit.status?.ward) {
        for (const [dx,dy] of marchSteps) controlled.add(key(other.x + dx, other.y + dy));
      }
    }
  }
  const start = key(unit.x, unit.y);
  const origin = {x:unit.x, y:unit.y, cost:0};
  const routes = new Map([[start,origin]]);
  const pending = [[origin]];
  for (let d=0; d<pending.length; d++) {
    if (!pending[d]) continue;
    for (const current of pending[d]) {
      const position = key(current.x,current.y);
      if (routes.get(position) !== current || (d > 0 && controlled.has(position))) continue;
      for (const [dx,dy] of marchSteps) {
        const x = current.x + dx, y = current.y + dy;
        const next = key(x,y);
        if (enemies.has(next)) continue;
        const cost = d + movementCost(unit,tileAt(battle,x,y),battle);
        if (cost > budget || cost >= (routes.get(next)?.cost ?? Infinity)) continue;
        const step = {x,y,cost,previous:current};
        routes.set(next,step);
        (pending[cost] ??= []).push(step);
      }
    }
  }
  const moves = [];
  for (const [position, end] of routes) {
    if (position === start || allies.has(position)) continue;
    const path = [];
    for (let step=end; step; step=step.previous) path.push({x:step.x,y:step.y});
    moves.push({x:end.x,y:end.y,cost:end.cost,path:path.reverse()});
  }
  return moves;
}

// A second march can take the objective but never grants a second strike.
export function planAfterPass(battle,unit) {
  const goal=battle.map.objective;
  const enemies=battle.units.filter(u=>u.side!==unit.side && alive(u));
  const score=p=>-distance(goal,p)*3-8*enemies.filter(e=>distance(e,p)===1).length
    +(distance(p,goal)===0?1000:0);
  const best=reachableTiles(battle,unit).reduce((p,t)=>score(t)>score(p)?t:p,unit);
  return best===unit?{type:'wait',unitId:unit.id}:{...best,type:'move',unitId:unit.id};
}

export function battleRangeRule(battle) {
  const rule = battle?.rangeRule;
  return rule === 'classic' || rule === 'modern' ? rule : 'balance16';
}

function maskContains(rows, source, target) {
  const center = Math.floor(rows.length / 2);
  const x = target.x - source.x + center, y = target.y - source.y + center;
  return rows[y]?.[x] === '1';
}

function modernAttackRange(battle, unit, target) {
  const d = distance(unit, target);
  if (unit.armsType === '弓兵') return d >= 1 && d <= 3;
  if (unit.armsType === '玄兵') return d >= 1 && d <= 2;
  if (unit.armsType === '极兵') return d === 1 || d === 2 && (unit.x === target.x || unit.y === target.y);
  if (unit.armsType === '水军') return d === 1 || d === 2 && isWaterway(tileAt(battle, unit.x, unit.y));
  return d === 1;
}

function standardAttackMasks(unit, tile) {
  const army = armyIndex(unit);
  const terrainMask = TERRAIN_ATTACK_MASKS[combatTile(tile)]?.[ARMY_ORDER[army]];
  if (terrainMask) return [terrainMask];
  const equipmentMasks = (unit.equipmentNames || []).map(name => EQUIPMENT_ATTACK_MASKS[name]).filter(Boolean);
  return equipmentMasks.length ? equipmentMasks : [ATTACK_MASKS[army]];
}

export function attackRangeContains(battle, unit, target) {
  if (!unit || !target) return false;
  if (unit.armsType !== '弓兵' && wallBlocks(battle, unit, target)) return false;
  if (!unit.moved && (unit.x===target.x || unit.y===target.y)) {
    const d=distance(unit,target);
    if(d===3 && unit.armsType==='弓兵' && (unit.branch==='marksman'||unit.equipmentNames?.includes('诸葛连弩')))return true;
    if(d===2 && unit.branch==='tower' && isRiverTile(tileAt(battle,unit.x,unit.y)))return true;
    if(d===2 && unit.branch==='pike' && !occupantAt(battle,(unit.x+target.x)/2,(unit.y+target.y)/2))return true;
  }
  const rule = battleRangeRule(battle);
  if (rule === 'classic') return maskContains(CLASSIC_ATTACK_ROWS[unit.armsType] || CLASSIC_ATTACK_ROWS.步兵, unit, target);
  if (rule === 'modern') return modernAttackRange(battle, unit, target);
  return standardAttackMasks(unit, tileAt(battle, unit.x, unit.y)).some(rows => maskContains(rows, unit, target));
}

// Contact attacks and rolling obstacles need a clear path. Arrows can arc over walls.
const WALL_BLOCKED_SKILLS = new Set([
  'charge', 'trample', 'onslaught', 'assault', 'ambush', 'struggle', 'deathmatch',
  'surround', 'tyranny', 'breakFormation', 'duel', 'breakEnemy', 'rout',
  'ram', 'fireShip', 'logs', 'rock', 'chainStratagem', 'burningCamp', 'riverRaid', 'qilin', 'mountainRaid',
  'discord', 'beauty', 'ridingBow', 'luoSpirit', 'flameBlades', 'peerless', 'longRoar', 'breakingRanks'
]);

export function skillRangeContains(battle, unit, skillId, target) {
  return skillRangeError(battle, unit, skillId, target) === null;
}

function skillRangeError(battle, unit, skillId, target) {
  const skill = BATTLE_SKILLS[skillId];
  if (!skill || !unit || !target || skill.target === 'none' ||
      !maskContains(activeMastery(unit,skillId)?.mask || skill.mask || SKILL_MASKS[skillId], unit, target)) return '目标不在施展范围';
  const blockedByWalls = WALL_BLOCKED_SKILLS.has(skillId) || skill.throughWall === false ||
    ['redCliffs','eightGates','tenVictories'].includes(skillId) ||
    (unit.buildRules && (skillId === 'trap' || skillId === 'volley' && armyIndex(unit) === WATER_ARMY));
  if (tileAt(battle, target.x, target.y) === 'wall' || (blockedByWalls && wallBlocks(battle, unit, target)))
    return '城墙阻挡';
  if (skillId === 'dragonPass') {
    const landing = passDestination(unit,target);
    const blocked = point => [null,'wall','river','ford'].includes(tileAt(battle,point.x,point.y));
    if (blocked(unit) || blocked(target)) return '穿阵须在陆地';
    if (blocked(landing)) return '敌后无落脚地';
    if (occupantAt(battle,landing.x,landing.y)) return '敌后落点被占';
  }
  return null;
}

// Traverse cell boundaries. A diagonal can pass an open corner, but not two touching walls.
function wallBlocks(battle, source, target) {
  if (!battle?.map?.hasWalls) return false;
  const dx = target.x - source.x, dy = target.y - source.y;
  const sx = Math.sign(dx), sy = Math.sign(dy);
  let x = source.x, y = source.y, nx = 1, ny = 1;
  const solid = (px, py) => tileAt(battle, px, py) === 'wall';
  while (x !== target.x || y !== target.y) {
    const crossX = nx * Math.abs(dy), crossY = ny * Math.abs(dx);
    if (crossX === crossY && solid(x + sx, y) && solid(x, y + sy)) return true;
    if (crossX <= crossY) { x += sx; nx += 2; }
    if (crossY <= crossX) { y += sy; ny += 2; }
    if (solid(x, y)) return true;
  }
  return false;
}

export function skillAllowsTargetTerrain(skillId, terrain) {
  return Boolean(BATTLE_SKILLS[skillId]?.targetTerrain[terrainIndex(terrain)]);
}

// Bound the movement overlay by the largest actual attack mask, including
// stationary reach bonuses. It must use the same wall and equipment rules.
const reach=Math.max(3,...[...ATTACK_MASKS,...Object.values(EQUIPMENT_ATTACK_MASKS),
  ...Object.values(CLASSIC_ATTACK_ROWS),...Object.values(TERRAIN_ATTACK_MASKS).flatMap(Object.values)]
  .map(rows=>Math.floor(rows.length/2)));
export function threatField(battle) {
  const result=new Map(),{width,height,tiles}=battle.map;
  for(const enemy of battle.units){
    if(enemy.side!=='enemy')continue;
    const unit={...enemy,acted:false,moved:false};
    if(!canAct(unit))continue;
    const seen=new Set();
    for(const point of [unit,...reachableTiles(battle,unit)]){
      const moved=point===unit?unit:{...unit,x:point.x,y:point.y,moved:true};
      for(let y=Math.max(0,point.y-reach);y<=Math.min(height-1,point.y+reach);y++)
        for(let x=Math.max(0,point.x-reach);x<=Math.min(width-1,point.x+reach);x++){
          const key=y*width+x;
          if(seen.has(key)||!tiles[y][x]||tiles[y][x]==='wall'||!attackRangeContains(battle,moved,{x,y}))continue;
          seen.add(key);
          if(!result.has(key))result.set(key,{direct:[],advance:[]});
          result.get(key)[point===unit?'direct':'advance'].push(unit.name);
        }
    }
  }
  return result;
}

export function rangeCells(battle, unit, skillId = null) {
  if (!battle || !unit) return [];
  const cells = [];
  for (let y = 0; y < battle.map.height; y++) for (let x = 0; x < battle.map.width; x++) {
    const point = { x, y };
    if (!tileAt(battle,x,y)) continue;
    const inside = skillId ? skillRangeContains(battle, unit, skillId, point) && skillAllowsTargetTerrain(skillId, tileAt(battle, x, y))
      : attackRangeContains(battle, unit, point);
    if (inside) cells.push(point);
  }
  return cells;
}

export function attackError(battle, unit, target, { ignoreAction = false } = {}) {
  if (!battle || !alive(unit) || (!ignoreAction && unit.acted)) return '该部队已行动';
  if (unit.afterPass && !ignoreAction) return '穿阵后仅可移动或待机';
  if (actionBlocked(unit)) return '该部队当前无法行动';
  if (!alive(target) || unit.side === target.side) return '请选择敌军';
  if (!attackRangeContains(battle, unit, target)) return '目标不在攻击范围';
  if (battleRangeRule(battle) !== 'modern') return null;
  const steps = Math.max(Math.abs(target.x - unit.x), Math.abs(target.y - unit.y));
  if (steps <= 1) return null;
  for (let step = 1; step < steps; step++) {
    const x = Math.round(unit.x + (target.x - unit.x) * step / steps);
    const y = Math.round(unit.y + (target.y - unit.y) * step / steps);
    if (['mountain', 'city'].includes(tileAt(battle, x, y)) || occupantAt(battle, x, y)) return '射线被地形或部队阻挡';
  }
  return null;
}

export function canAttack(battle, unit, target) {
  return attackError(battle, unit, target, { ignoreAction: true }) === null;
}

export function availableSkills(battle, unit) {
  if (!alive(unit)) return [];
  return [...skillLearningPath(unit)].map(([id, level]) => ({
    id, level, ...BATTLE_SKILLS[id], cost:tacticCost(unit,BATTLE_SKILLS[id]), available: castingError(battle,unit,id,level)===null
  }));
}

// Callers scanning several legal origins can reuse the learned level, but
// must recheck casting terrain, adjacent support and targets at each origin.
export function castingError(battle,unit,skillId,level) {
  const skill = BATTLE_SKILLS[skillId];
  if (!skill || !level) return '此武将未习得该计谋';
  if ((unit.level || 1) < level) return `需要等级 ${level}`;
  if (unit.afterPass) return '穿阵后仅可移动或待机';
  if (!canAct(unit)) return '该部队当前无法行动';
  if (unit.status?.silence) return '武将被禁咒';
  if (unit.buildRules && level===3 && (skillId==='volley' || skillId==='trap' && unit.level<6)) {
    if(skillId==='volley' && isRiverTile(tileAt(battle,unit.x,unit.y)))return '上岸后才能协射';
    if(!battle.units.some(p=>p.side===unit.side && armyIndex(p)!==armyIndex(unit) &&
      alive(p) && !actionBlocked(p) && distance(unit,p)===1))return '须与未受混乱或石化的异兵种友军相邻';
  }
  if (skillId==='supplyTrain') {
    if (unit.supplied) return '本场已经运粮';
    if (!(battle.initialSupplies?.[unit.side]>battle.supplies?.[unit.side])) return '本方粮草尚足';
  }
  if (skillId === 'dragonPass' && pinned(unit)) return '被束缚时不能穿阵';
  if (isFormation(skillId) && battle.formations?.some(f=>f.sourceId===unit.id && fieldCenter(battle,f))) return '阵法仍在生效';
  if (skill.resolveCost && resolveValue(unit) < skill.resolveCost) return '战意未满';
  if (unit.mp < tacticCost(unit,skill)) return '计谋点不足';
  if (!skill.weather[weatherIndex(battle)]) return `${battle.weather}天气无法施展${skill.name}`;
  if (!skill.sourceTerrain[terrainOf(battle, unit)]) return '当前地形无法施展该计谋';
  return null;
}

export function skillError(battle,unit,skillId,target=null) {
  const error=castingError(battle,unit,skillId,unit && skillLearningPath(unit).get(skillId));
  return error || skillTargetError(battle,unit,skillId,target);
}

export {isControlTactic};

// Use only after the caster has passed the same checks at this position.
export function skillTargetError(battle,unit,skillId,target,explainRange=false) {
  const skill=BATTLE_SKILLS[skillId];
  if (skill.target === 'none' || !target) return null;
  if (!alive(target)) return explainRange ? '目标已退场' : '目标不在施展范围';
  const rangeError = skillRangeError(battle,unit,skillId,target);
  if (rangeError) return explainRange ? rangeError : '目标不在施展范围';
  if ((skill.target === 'ally') !== (unit.side === target.side)) return '目标阵营不符';
  if (!skillAllowsTargetTerrain(skillId, tileAt(battle, target.x, target.y))) return '目标地形不适用';
  if (!skill.targetArmy[armyIndex(target)]) return '目标兵种不适用';
  if (skill.condition && !skill.power && !skill.supplies && !effectiveCondition(target,skill))
    return '目标已连续两次无法行动，请改选其他敌军';
  if (skill.guards && (unit.guarding || target.guarding ||
      battle.units.some(u => alive(u) && (u.guarding === unit.id || u.guarding === target.id)))) return '不能重复或相互护卫';
  if (skillId==='riverSong' && (target.personId===null || !(target.mp<target.maxMp))) return '该部队无需恢复计谋点';
  if (skillId==='duel' && usesRatings(unit) && target.troops*5>2*(target.initialTroops??battleTroopCapacity(target)))
    return '单挑仅限剩余兵力不超过入场四成的敌军';
  if (((battle.cityDefense || usesRatings(unit)) && isControlTactic(skillId)) || skill.heroControl || ['discord','beauty','luoSpirit'].includes(skillId)) {
    if(target.status?.ward)return '奇门护身，请改选其他敌军';
    if (target.status?.[skill.condition] || (skill.condition === 'confusion' && target.status?.stone)) return '目标已受此类限制';
  }
  if(unit.buildRules && skillId==='trap' && (target.status?.bind || target.status?.ward))return '已被定身或受奇门保护';
  if (skillId === 'redCliffs' && target.ember) return '该部队已被点燃';
  if (skillId==='eightGates' && target.status?.ward) return '奇门可破八阵，请改选其他敌军';
  if ((cleansingArt(skillId) || unit.leadership != null && ['reinforce','reinforcements','harmony'].includes(skillId)) &&
      !disabledBy(target) && target.troops >= recoveryLimit(target)) return '该部队无需救治';
  if (skillId === 'surround' && !surroundAttackers(battle, unit, target).length) return '目标相邻格需要我军';
  return null;
}

// Resolve the complete footprint before inflicting damage. Focused arts can have
// different outcomes for two legal targets even with the same success chance.
export function skillRecipients(battle,source,id,target,eligible) {
  const skill=BATTLE_SKILLS[id];
  if(!skill.area)return [target];
  const others=(eligible || battle.units.filter(u=>!skillTargetError(battle,source,id,u)))
    .filter(u=>u.id!==target.id);
  if(!skill.focus)return [target,...others];
  const nearest=point=>(a,b)=>distance(a,point)-distance(b,point)||a.y-b.y||a.x-b.x;
  others.sort(nearest(target));
  switch(skill.focus){
    case 'camp':return [target,...others.filter(u=>distance(u,target)===1)];
    case 'follow':return source.moved?[target,...others.slice(0,1)]:[target];
    case 'blades':return [target,...others.slice(0,(activeMastery(source,id)?.blades??3)-1)];
    case 'chain':{
      const chain=[target],limit=activeMastery(source,id)?.chain??3;
      for(let i=0;i<chain.length && chain.length<limit;i++){
        for(const u of others){
          if(!chain.includes(u) && distance(chain[i],u)===1)chain.push(u);
          if(chain.length===limit)break;
        }
      }
      return chain;
    }
    default:throw Error('未知战法范围');
  }
}

// Capacity is for the HUD. Only casualties from this battle are healable.
export function recoveryLimit(unit) {
  const limit = battleTroopCapacity(unit);
  return unit.leadership != null && Number.isFinite(unit.initialTroops) ? Math.min(limit,unit.initialTroops) : limit;
}

export function battleTroopCapacity(unit) {
  // The city garrison has no general growth cap.
  if (unit.personId === null) return unit.initialTroops;
  if (unit.leadership != null) return capacity(unit.level,unit.leadership);
  return (unit.level || 1) * 130 + ((unit.force || 0) + (unit.intelligence || 0)) * 10;
}

function combatOn(army, tile, front) {
  if (front && army === WATER_ARMY) return FRONT_NAVY[combatTile(tile)] ?? FRONT_NAVY.plain;
  return TERRAIN_COMBAT[army][terrainIndex(tile)];
}

export function terrainCombatModifiers(unit, tile, battle) {
  return combatOn(armyIndex(unit), tile, isCampaignFront(battle));
}

function attackMaskArea(masks) {
  const offsets = new Set();
  for (const rows of masks) {
    const center = Math.floor(rows.length / 2);
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
      if (rows[y][x] === '1') offsets.add(key(x - center, y - center));
    }
  }
  return offsets.size;
}

export function battleTerrainEffects(battle, unit) {
  const tile = tileAt(battle, unit.x, unit.y);
  const combat = terrainCombatModifiers(unit, tile, battle);
  const rangeRule = battleRangeRule(battle);
  let rangeChange = 0;
  if (rangeRule === 'balance16' && TERRAIN_ATTACK_MASKS[combatTile(tile)]?.[ARMY_ORDER[armyIndex(unit)]]) {
    rangeChange = Math.sign(attackMaskArea(standardAttackMasks(unit, tile)) - attackMaskArea(standardAttackMasks(unit, 'plain')));
  } else if (rangeRule === 'modern' && armyIndex(unit) === WATER_ARMY && isWaterway(tile)) {
    rangeChange = 1;
  }
  const baseCost = baseMovementCost(unit, tile, battle);
  const mountSaving = mountStepSaving(unit, tile, baseCost);
  return {
    tile, attack: combat.attackPercent, defense: combat.defensePercent,
    stepCost: baseCost - mountSaving, plainStepCost: movementCost(unit, 'plain', battle), mountSaving, rangeChange
  };
}

function battleAttribute(value, unit, coefficient, shift, scale) {
  const base = Math.trunc(Math.fround(value * ((unit.level || 1) + 10) * coefficient));
  return Math.trunc(Math.fround((base >> shift) * scale));
}

export function attackDamage(battle, source, target, multiplier = 1, ignoreCover = false, defenseFactor = 1) {
  const a = armyIndex(source), b = armyIndex(target);
  const front = isCampaignFront(battle);
  const from = combatOn(a, tileAt(battle, source.x, source.y), front);
  const to = combatOn(b, tileAt(battle, target.x, target.y), front);
  const strength = usesRatings(source) ? combatRatings(source).物攻 : source.force;
  const attack = battleAttribute(strength || 0, source, (front ? FRONT_ATTACK : ATTACK_COEFFICIENTS)[a], from.shift, from.attackScale);
  const weightedDefense = usesRatings(target) ? combatRatings(target).物防 : Math.floor((target.force || 0) * 3 / 10) + Math.floor((target.leadership ?? target.intelligence ?? 0) * 7 / 10);
  const defenseAt = terrain => battleAttribute(weightedDefense,target,(front ? FRONT_DEFENSE : DEFENSE_COEFFICIENTS)[b],terrain.shift,terrain.defenseScale);
  const terrainDefense = ignoreCover ? Math.min(defenseAt(to), defenseAt(combatOn(b, 'plain', front))) : defenseAt(to);
  const defense = Math.max(1, terrainDefense * defenseFactor);
  const base = Math.trunc(Math.fround(Math.fround(attack / defense) * Math.floor(source.troops / 8)));
  const damage = Math.trunc(Math.fround(base * MATCHUPS[a][b])) + 10;
  return Math.max(1, Math.round(damage * multiplier * fieldMultiplier(battle,source,target) * (source.status?.dread ? .75 : 1) * (target.status?.dread===2 ? 1.1 : 1)));
}

export function heartMirrorReady(unit) {
  return !unit.heartMirrorUsed && unit.equipmentNames?.includes('护心镜');
}

// Physical arts inherit offensive growth, but not defenses exclusive to normal attacks.
export function branchMultiplier(battle,source,target,notes,offenseOnly=false){
  let factor=1;
  const apply=(value,text)=>{factor*=value;notes?.push(text);};
  const terrain=tileAt(battle,target.x,target.y);
  if(!offenseOnly){
    const guard=localGuard(target,terrain);
    if(guard)apply(1-guard/100,citySpecialty(target.fieldOrigin).title+'减伤 '+guard+'%');
  }
  switch(source.branch){
    case 'lancer': if(attacksAlongCharge(source,target))apply(1.25,'重骑冲阵');break;
    case 'scout': if(isolated(battle,target))apply(1.1,'轻骑绕袭');break;
    case 'marksman': if(distance(source,target)>=3)apply(1.15,'神射远狙');break;
    case 'volley': if(distance(source,target)===2)apply(1.2,'连弩连发');break;
    case 'marine': if(!isRiverTile(terrain))apply(1.15,'锦帆抢滩');break;
    case 'siege': apply(terrain==='city'||terrain==='gate'?1.3:1.05,'破阵攻坚');break;
  }
  if(offenseOnly)return factor;
  if(target.exposed)apply(1.3,'裸战易伤');
  if(target.branch==='shield' && ['bridge','ford','gate','city'].includes(terrain))apply(.75,'重盾据险');
  if(target.branch==='pike' && source.armsType==='骑兵')apply(.75,'长枪拒马');
  if(target.branch==='tower' && isRiverTile(terrain))apply(.85,'楼船锁江');
  if(battle.units?.some(u=>u.branch==='guard' && u.side===target.side && u.id!==target.id &&
    alive(u) && !actionBlocked(u) && distance(u,target)===1))apply(.85,'虎卫拱卫');
  return factor;
}

export function normalAttackDamage(battle, source, target, multiplier = 1, notes, onBond) {
  return directDamage(battle,source,target,{multiplier,notes,onBond});
}

function directDamage(battle, source, target, {multiplier=1, notes, onBond, art=false, ignoreCover=false, defenseFactor=1}) {
  multiplier *= traitFactor(battle,source,target,notes,art);
  multiplier *= branchMultiplier(battle, source, target, notes,art);
  multiplier *= attackBondFactor(battle, source, target, notes, onBond,art);
  const gear = source.leadership == null ? null : source.equipmentNames;
  let weaponBonus = 0;
  if (gear?.includes('青虹剑')) {
    defenseFactor = Math.min(defenseFactor,.8);
    notes?.push('青虹剑破防');
  } else if (gear?.includes('三尖刀') && distance(source, target) === 1) {
    const opposite = passDestination(source, target);
    const ally = occupantAt(battle, opposite.x, opposite.y);
    if (ally?.side === source.side && ally.id !== source.id && canAttack(battle, ally, target)) {
      defenseFactor = Math.min(defenseFactor,.85);
      notes?.push('三尖刀夹击破防');
    }
  }
  if (gear?.includes('望月枪') && target.armsType === '骑兵') {
    weaponBonus += .2;
    notes?.push('望月枪克骑');
  }
  if (gear?.includes('古淀刀') && source.troops * 2 <= (source.initialTroops ?? battleTroopCapacity(source))) {
    weaponBonus += .2;
    notes?.push('古淀刀背水');
  }
  if (source.moveDistance >= 3 && gear?.includes('赤兔')) multiplier *= 1.15;
  else if (source.armsType === '骑兵' && gear?.includes('爪黄飞电') && attacksAlongCharge(source,target)) {
    multiplier *= 1.12;
    notes?.push('爪黄飞电冲锋');
  }
  if (art) return attackDamage(battle,source,target,multiplier * (1 + weaponBonus),ignoreCover,defenseFactor);
  const defending = target.side === (battle.mode === 'defend' ? 'player' : 'enemy');
  if (defending && hasRelic(target, '墨子') && ['city', 'gate'].includes(tileAt(battle, target.x, target.y))) {
    multiplier *= .85;
    notes?.push('墨子守城');
  }
  const damage = attackDamage(battle, source, target, multiplier * (1 + weaponBonus), false, defenseFactor);
  return heartMirrorReady(target) ? Math.ceil(damage * 2 / 3) : damage;
}

export function counterattackChance(battle, defender, attacker) {
  // Original iBaye FgtDrvCmd/CMD_ATK resolves a single attack without retaliation.
  // The optional mobile range keeps its light counterattack.
  if (battleRangeRule(battle) !== 'modern' || !alive(defender) || !alive(attacker) ||
      defender.acted || defender.countered || pinned(defender) || !canAttack(battle, defender, attacker)) return 0;
  return .3;
}

export function surroundDamage(battle,unit,target) {
  const damage=attackDamage(battle,unit,target);
  return usesRatings(unit) ? Math.round(damage*.54) : damage;
}

export function surroundAttackers(battle, source, target) {
  return battle.units.filter(unit => unit.side === source.side && alive(unit) && distance(unit, target) === 1);
}

export function knockback(battle,source,target,damage) {
  if (damage>=target.troops || distance(source,target)!==1) return null;
  const landing=passDestination(source,target);
  for(const p of [target,landing]){
    const tile=tileAt(battle,p.x,p.y);
    if(!tile || tile==='city' || tile==='river' || tile==='ford' || tile==='wall' ||
      battle.map.objective && !distance(p,battle.map.objective)) return null;
  }
  return occupantAt(battle,landing.x,landing.y)?null:landing;
}

export function isolated(battle,target) {
  return !battle.units.some(u=>u.side===target.side && alive(u) && distance(target,u)===1);
}

// Shared by both AIs and the live cast. An ordinary hostile spell cannot
// remove a fixed-duration roar. A friendly cleansing spell still can.
export function skillStatus(recipient,skillId,source) {
  const skill=BATTLE_SKILLS[skillId], previous=recipient.status || {};
  if (skill.condition && !effectiveCondition(recipient,skill)) return previous;
  if(skill.resolveCost && skill.condition) return {...previous,[skill.condition]:activeMastery(source,skillId)?.dread??1};
  if(cleansingArt(skillId)) return previous.ward?{ward:previous.ward}:{};
  if(skill.resolveCost || skillId==='surround') return previous;
  const result=skill.condition?{[skill.condition]:1}:{};
  if(skill.target==='enemy' && previous.dread) result.dread=previous.dread;
  return result;
}

export function tacticHit(target, skill, damage) {
  if (skill.condition === 'rout') return {losses: Math.min(target.troops, damage), escaped: false};
  return troopDamage(target, damage);
}

// One offensive strike per recipient. No extra weapon hits, marks, guard or counters.
// Add each art's flat damage after scaling so low troop counts still have a finisher.
function artStrike(battle,source,target,scale,ignoreCover=false,defenseFactor=1) {
  const base = directDamage(battle,source,target,{art:true,ignoreCover,defenseFactor});
  return Math.round(base * scale);
}

export function skillDamage(battle, source, target, skillId, amount = BATTLE_SKILLS[skillId].power) {
  const base=baseSkillDamage(battle,source,target,skillId,amount);
  const perk=BATTLE_SKILLS[skillId].resolveCost && activeMastery(source,skillId);
  return perk?.percent && (!perk.when || perk.when(battle,source,target))
    ? Math.round(base*(100+perk.percent)/100) : base;
}

function baseSkillDamage(battle,source,target,skillId,amount){
  if(BATTLE_SKILLS[skillId].hero)amount=heroPower(battle,source,target,skillId,amount,artStrike);
  if (skillId==='riverRaid') {
    const afloat=[source,target].some(u=>isRiverTile(tileAt(battle,u.x,u.y)));
    return artStrike(battle,source,target,afloat?2.35:1.35)+160;
  }
  if(skillId==='tigerFury')return artStrike(battle,source,target,2.65)+220;
  if(skillId==='qilin')return artStrike(battle,source,target,1.5)+135+(source.mp*2<=source.maxMp?350:0);
  if(skillId==='mountainRaid'){
    const flank=source.moved && ['mountain','forest'].includes(tileAt(battle,source.x,source.y));
    return artStrike(battle,source,target,flank?2.15:1.35,flank)+190;
  }
  if(skillId==='swallow')return artStrike(battle,source,target,chargeLength(source)>=2?2.1:1.4)+140;
  if(skillId==='ridingBow')return artStrike(battle,source,target,1.25)+140;
  if(skillId==='flameBlades')return artStrike(battle,source,target,1.1)+115;
  if (skillId==='benevolence' && target.troops<=battleTroopCapacity(target)*.4) amount=900;
  if (skillId === 'breakingRanks') return artStrike(battle,source,target,1.35) + 120;
  if (skillId === 'crescent') return artStrike(battle,source,target,2) + 200;
  if (skillId === 'longRoar') return artStrike(battle,source,target,1.15) + 150;
  if (skillId === 'peerless') return artStrike(battle,source,target,1.5) + 200;
  if (skillId === 'ironRide') return artStrike(battle,source,target,(14+2*chargeLength(source))/10) + 150;
  if (skillId === 'eagleEye') return artStrike(battle,source,target,1.85,true) + 200;
  if (skillId === 'loneHunt') return artStrike(battle,source,target,isolated(battle,target)?2.4:1.2) + 130;
  if (skillId === 'dragonPass') return artStrike(battle,source,target,1.7) + 200;
  if (skillId === 'surround') {
    return surroundAttackers(battle, source, target).reduce((total, unit) => total + surroundDamage(battle, unit, target), 0);
  }
  const skill = BATTLE_SKILLS[skillId];
  const factors = [skill.weather[weatherIndex(battle)], skill.targetArmy[armyIndex(target)],
    skill.targetTerrain[terrainOf(battle, target)], skill.sourceTerrain[terrainOf(battle, source)]];
  const boost=amount===skill.power ? studyPower(source,skill,skillId) : 0;
  const base = factors.reduce((power, percent) => Math.trunc(Math.fround(power * Math.fround(percent / 100))), amount);
  const result=Math.round(base*(100+boost)*damagePercent(source,target,skillId,skill)/10000);
  if(amount===skill.power && spellBond(battle,source,skillId,skill)){
    return Math.round(result*(mysticBoost(source,skillId)?1.15:1)*1.12);
  }
  if(mysticBoost(source,skillId))return Math.round(result*1.15);
  return skill.target === 'ally' && source.leadership != null && source.equipmentNames?.includes('青囊书')
    ? Math.floor(result * 1.2) : result;
}

export function skillSuccessChance(source, target, skillId, notes) {
  if (usesRatings(source)) return 1;
  const { chance } = BATTLE_SKILLS[skillId];
  if (chance != null) {
    const advisor = advisorBoost(source, skillId);
    const controlRelic = isControlTactic(skillId) && hasRelic(source, '鬼谷子');
    if (!advisor && !controlRelic) return chance;
    const base = Math.min(100, Math.round(chance * 100) + (advisor ? 8 : 0));
    const bonus = controlRelic ? Math.min(10, Math.max(0, 95 - base)) : 0;
    if (bonus) notes?.push(`鬼谷子提高 ${bonus} 个百分点`);
    return (base + bonus) / 100;
  }
  const ceiling = Math.floor((source.intelligence + (source.level || 1) + 5) / 2) + 1;
  const baseChance = Math.min(1, ceiling / (target.intelligence + (target.level || 1) + 25));
  const oddsMultiplier = 1.65;
  return oddsMultiplier * baseChance / (1 + (oddsMultiplier - 1) * baseChance);
}

export function battleRoll(battle) {
  battle.rngState = (Math.imul(battle.rngState || 0, 1664525) + 1013904223) >>> 0;
  return battle.rngState / 0x100000000;
}

export function nextWeather(battle) {
  return WEATHER[Math.floor(battleRoll(battle) * WEATHER.length)];
}
