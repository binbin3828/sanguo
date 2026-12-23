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
  丈八矛: '主动普攻相邻敌军时，可贯穿其正后一格的一支敌军，造成35%实际主伤。城墙和河流阻断贯穿',
  三尖刀: '普攻或物理绝技命中相邻敌军时，若正对面的友军也能普攻该目标，本击无视15%物理防御。同类破防取较高值',
  青虹剑: '普攻和物理绝技无视目标20%的物理防御。同类破防取较高值，护心镜与固守仍可减免普攻伤害',
  望月枪: '普攻和物理绝技对骑兵伤害提高20%，对轻骑与重骑均有效',
  古淀刀: '兵力不超过入场兵力一半时，普攻和物理绝技伤害提高20%',
  孙子兵法: '普通计谋少消耗至多 2 点计谋点，原消耗高于 3 点时最低降至 3 点，对应天赋精通后最低 2 点',
  鬼谷子: '定身、咒封、流言、石阵少耗 2 点计谋点，最低 3 点，对应天赋精通后最低 2 点，仍受奇门与同类控制限制',
  墨子: '守城方驻守城池或城门时，承受的主动普攻伤害减少15%',
  三略: '已习得绝技的武将开战时额外获得12点战意，可与满级的百战叠加',
  赤兔: '本次位移至少3格，普攻和物理绝技伤害提高15%',
  的卢: '进入山地或森林每格少耗1点移动力，最低1点',
  绝影: '每场首次因兵损即将退场时保留1兵。单挑直接击溃和粮尽败退仍照常结算',
  爪黄飞电: '骑兵直线行军至少2格后，正前方的普攻和物理绝技伤害提高12%。可配合重骑冲阵，坐骑增伤同次取较高值',
  青囊书: '治疗计谋恢复量提高20%'
});

export function hasRelic(holder, name) {
  return holder?.equipmentNames?.includes(name) ?? holder?.equipment?.some(item => item.name === name) ?? false;
}

export const openingResolveBonus = holder => hasRelic(holder, '三略') ? 12 : 0;
export const tacticRefund = (holder, cost) => cost > 0 && hasRelic(holder, '白羽扇') ? Math.min(2, cost) : 0;

export function troopDamage(target, damage, remaining = target.troops) {
  const escaped = remaining > 0 && damage >= remaining && !target.status?.rout &&
    !target.shadowUsed && hasRelic(target, '绝影');
  return {losses: Math.min(damage, remaining - Number(escaped)), escaped};
}

// Side targets are determined before moving casualties off the board.
// One secondary effect per action, with no additional rolls or counters.
export function extraHits(battle, source, target, damage, defeated = damage >= target.troops) {
  const gear = source.equipmentNames;
  if (!gear || source.leadership == null || !damage) return [];
  const base = Math.min(damage, target.troops);
  const cleaveLoss = gear.includes('方天画戟') ? Math.floor(base * 35 / 100) : 0;
  const pursuitLoss = gear.includes('青龙刀') && defeated ? Math.floor(base / 2) : 0;
  if (!cleaveLoss && !pursuitLoss) return [];
  const neighbors = battle.units.filter(u => u.side !== source.side && u.troops > 0 && !u.status?.rout &&
    Math.abs(u.x-target.x) + Math.abs(u.y-target.y) === 1).sort((a,b) => a.y-b.y || a.x-b.x);
  const horizontal = Math.abs(source.x-target.x) >= Math.abs(source.y-target.y);
  const flanks = cleaveLoss ? neighbors.filter(u => horizontal ? u.x === target.x : u.y === target.y) : [];
  if (flanks.length) return flanks.map(unit => ({unit, losses:Math.min(unit.troops,cleaveLoss), reason:'方天画戟溅射'}));
  const first = neighbors[0];
  return first && pursuitLoss ? [{unit:first, losses:Math.min(first.troops,pursuitLoss), reason:'青龙刀追击'}] : [];
}
