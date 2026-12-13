// Signature arts share targeting and effect playback with ordinary tactics.
// Resolve belongs to the combatant and is serialized with the battle.
export const ART_LEVEL = 12;

const art = (name, cue, target, area, power, mask, description) => ({
  name, cue, target, area, power, mask, description, resolveCost: 100, cost: 0,
  chance: 1, condition: '', supplies: 0,
  weather: Array(5).fill(100), sourceTerrain: Array(8).fill(100),
  targetTerrain: Array(8).fill(100), targetArmy: Array(6).fill(100)
});

export const arts = {
  tigerGuard: art('古之恶来','ward','ally',false,0,
    ['010','101','010'],
    '至下次己方行动前，为相邻的一名友军分担一半普攻伤害，至少保留自身1兵。若攻击者在本人射程内，首次可反击一次。不能相互护卫。'),
  bridgeStand: art('横刀守隘','ward','ally',false,0,
    ['000','010','000'],
    '固守至下次己方行动，受到的普攻减伤三成，桥梁、城门、浅滩减伤五成。可反击一次射程内的普攻。'),
  redCliffs: {...art('赤壁业火','wildfire','enemy',false,1050,
    ['0001000','0011100','0111110','1112111','0111110','0011100','0001000'],
    '焚烧一支敌军。下次己方行动前，仍在场的燃烧部队向相邻四格敌军各蔓延450伤害。分散队形、涉水、降雨或冰雹可阻断。'),
    weather:[100,100,115,0,0],targetTerrain:[100,100,100,100,100,100,100,0]},
  dragonPass: art('七进七出', 'breakFormation', 'enemy', false, 1,
    ['010','101','010'],
    '贯穿相邻敌军，造成强化普攻伤害，移至其正后方。不触发普攻附伤和反击。须有空地，不能穿墙、涉水或在被缚时施展。'),
  springCure: art('妙手回春', 'reinforcements', 'ally', true, 850,
    ['00100','01110','11111','01110','00100'],
    '为自身及两格内友军各救治至多850名本场伤兵，解除石阵、混乱、禁咒与束缚。保留奇门，不救已退场者。')
};
const signature = new Map([['赵云','dragonPass'],['华佗','springCure'],['典韦','tigerGuard'],['周仓','bridgeStand'],['周瑜','redCliffs']]);
export const artId = unit => unit?.leadership != null && unit.personId !== null && signature.get(unit.name);
export const hasArt = unit => Boolean(artId(unit)) && unit.level >= ART_LEVEL;
export const resolveValue = unit => hasArt(unit) ? Math.min(100, Math.max(0, unit.resolve ?? 28)) : 0;
export const disabledBy = unit => ['stone','confusion','bind','silence'].some(key => unit.status?.[key]);
export const passDestination = (unit,target) => ({x:2*target.x-unit.x, y:2*target.y-unit.y});

function gain(unit, amount) {
  if (hasArt(unit)) unit.resolve = Math.min(100,resolveValue(unit)+amount);
}
export function newRound(unit) {
  if (!hasArt(unit)) return;
  gain(unit,8);
  unit.hitsTaken = 0;
}
export function takeHit(unit) {
  if (!hasArt(unit) || (unit.hitsTaken || 0) >= 2) return;
  unit.hitsTaken = (unit.hitsTaken || 0)+1;
  gain(unit,8);
}
export function resolveAction(unit, effective, defeated, healing = false) {
  if (effective) gain(unit,(healing ? 12 : 15)+(defeated ? 15 : 0));
}

export const strongPoint = terrain => ['bridge','gate','ford'].includes(terrain);
export const fireproof = terrain => ['river','ford','wall'].includes(terrain);
export function supportValue(battle,unit,target,id) {
  const foes = battle.units.filter(u => u.side !== unit.side && u.troops > 0 && !u.status?.rout &&
    Math.abs(u.x-target.x)+Math.abs(u.y-target.y)<=3);
  if (!foes.length) return 0;
  if (id==='bridgeStand') {
    return (strongPoint(battle.map.tiles[unit.y][unit.x]) ? 240 : 80) * Math.min(3,foes.length);
  }
  if (id==='tigerGuard') {
    const priority = target.id.endsWith('-0') || target.troops < 800;
    return Math.min(unit.troops*.4, (priority ? 260 : 110) * Math.min(3,foes.length));
  }
  return 0;
}
