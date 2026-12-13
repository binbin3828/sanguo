export const relicRank = Object.freeze({
  "方天画戟": "神器",
  "七星刀": "传世",
  "青龙刀": "神器",
  "丈八矛": "传世",
  "双股剑": "传世",
  "三尖刀": "珍宝",
  "双铁戟": "传世",
  "倚天剑": "神器",
  "青虹剑": "传世",
  "望月枪": "珍宝",
  "古淀刀": "传世",
  "六韬": "传世",
  "司马法": "珍宝",
  "孙子兵法": "神器",
  "范蠡兵法": "珍宝",
  "墨子": "珍宝",
  "吴子兵法": "传世",
  "鬼谷子": "神器",
  "孙膑兵法": "传世",
  "尉缭子": "精品",
  "商君书": "珍宝",
  "三略": "珍宝",
  "赤兔": "神器",
  "的卢": "传世",
  "绝影": "神器",
  "爪黄飞电": "传世",
  "王追": "珍宝",
  "惊帆": "珍宝",
  "白鸽": "良品",
  "快航": "精品",
  "铁骑兵符": "传世",
  "太玄兵符": "传世",
  "水战兵符": "珍宝",
  "火药弹": "传世",
  "武力果": "良品",
  "智力果": "良品",
  "统率力果": "精品",
  "骠骑玄铁枪": "传世",
  "开山斧": "珍宝",
  "火云刀": "传世",
  "孟德新书": "传世",
  "护心镜": "传世",
  "诸葛连弩": "神器",
  "白羽扇": "神器",
  "青囊书": "传世",
  "走舸": "珍宝"
});

export const relicText = Object.freeze({
  方天画戟: '普攻波及目标左右两格的敌军，各受实际主伤的35%',
  青龙刀: '普攻击退目标后，追击其相邻一敌，造成实际主伤的50%',
  赤兔: '本次位移至少3格，普攻伤害提高15%',
  青囊书: '治疗计谋恢复量提高20%'
});

// Side targets are determined before moving casualties off the board.
// One secondary effect per action, with no additional rolls or counters.
export function extraHits(battle, source, target, damage) {
  const gear = source.equipmentNames;
  if (!gear || source.leadership == null || !damage) return [];
  const cleave = gear.includes('方天画戟');
  const pursuit = gear.includes('青龙刀') && damage >= target.troops;
  if (!cleave && !pursuit) return [];
  const neighbors = battle.units.filter(u => u.side !== source.side && u.troops > 0 && !u.status?.rout &&
    Math.abs(u.x-target.x) + Math.abs(u.y-target.y) === 1).sort((a,b) => a.y-b.y || a.x-b.x);
  const horizontal = Math.abs(source.x-target.x) >= Math.abs(source.y-target.y);
  const flanks = cleave ? neighbors.filter(u => horizontal ? u.x === target.x : u.y === target.y) : [];
  const victims = flanks.length ? flanks : pursuit ? neighbors.slice(0,1) : [];
  const losses = Math.floor(Math.min(damage,target.troops) * (flanks.length ? 35 : 50) / 100);
  return losses ? victims.map(unit => ({unit, losses: Math.min(unit.troops,losses),
    reason: flanks.length ? '方天画戟溅射' : '青龙刀追击'})) : [];
}
