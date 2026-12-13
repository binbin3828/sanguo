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
  dragonPass: art('七进七出', 'breakFormation', 'enemy', false, 1,
    ['010','101','010'],
    '贯穿相邻敌军，造成强化普攻伤害，移至其正后方。不触发普攻附伤和反击。须有空地，不能穿墙、涉水或在被缚时施展。'),
  springCure: art('妙手回春', 'reinforcements', 'ally', true, 850,
    ['00100','01110','11111','01110','00100'],
    '为自身及两格内友军各补充至多850兵，解除石阵、混乱、禁咒与束缚。保留奇门，不救已退场者。')
};
const signature = new Map([['赵云','dragonPass'],['华佗','springCure']]);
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
