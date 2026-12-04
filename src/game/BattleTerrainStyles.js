// Art profiles describe the terrain already stored in the battle map.
const north = {
  sheet: 'regional', column: 0, climate: 'continental', details: 'fields',
  ground: '#b8ad77', grass: '#87935a', wood: '#566143', rock: '#a59c7b',
  bank: '#bcab81', road: '#d0b788', water: '#5c8290', ripple: '#c5d5c7'
};
const west = {
  sheet: 'original', column: 1, climate: 'dry', details: 'scrub',
  ground: '#c5a569', grass: '#9c9057', wood: '#696f43', rock: '#ab8360',
  bank: '#c2a177', road: '#d7ba83', water: '#577e8a', ripple: '#c4cdb6'
};
const shu = {
  sheet: 'original', column: 0, climate: 'temperate',
  ground: '#acba79', grass: '#779459', wood: '#466a48', rock: '#a1a58c',
  bank: '#c2b48d', road: '#cfba88', water: '#527f91', ripple: '#b4cfcd'
};
const woodedSouth = {
  sheet: 'regional', column: 1, climate: 'humid',
  ground: '#9eae70', grass: '#678d50', wood: '#375e42', rock: '#9caa97',
  bank: '#a6ac82', road: '#c5b388', water: '#538581', ripple: '#bad5b9'
};
const river = {
  ...north, climate: 'temperate', details: 'reeds',
  ground: '#b6b182', grass: '#858f58', wood: '#4b6848', rock: '#9e9b83',
  bank: '#c4b391', road: '#cdb789', water: '#557b90', ripple: '#c2d8ce'
};
const waterways = {
  sheet: 'original', column: 2, climate: 'humid', details: 'reeds',
  ground: '#9eaf7b', grass: '#698f63', wood: '#426e53', rock: '#82978d',
  bank: '#a8ae83', road: '#c1b78a', water: '#4e8283', ripple: '#b4d1c5'
};
const coast = {
  sheet: 'regional', column: 2, climate: 'maritime', details: 'shore',
  ground: '#a8af7f', grass: '#768f61', wood: '#446449', rock: '#899d98',
  bank: '#c7be9a', road: '#c5b897', water: '#487983', ripple: '#c5e0d7'
};
const imperialFort = { fort: { sheet: 'regional', column: 3 }, fortScale: 1.29 };
const capital = {
  ...north, ...imperialFort, climate: 'temperate',
  ground: '#b8ab80', grass: '#8e9762', wood: '#586a4b', rock: '#aba48b',
  bank: '#b8ad91', road: '#d3bea0', water: '#627e84', ripple: '#c2d4cb'
};
const northeastern = {
  ...north, ground: '#9fa889', grass: '#738b69', wood: '#4c6653', rock: '#9ba69e',
  bank: '#acac8e', road: '#c5b898', water: '#537986', ripple: '#c2d8d4'
};
const inlandPass = {
  ...shu, climate: 'continental',
  ground: '#a8ad75', grass: '#819262', wood: '#4b654a', rock: '#a59a7f',
  bank: '#b5ab8c', road: '#cabe92', water: '#597d89', ripple: '#b9d0c8'
};
const southRiver = {
  ...woodedSouth, details: 'reeds',
  ground: '#a5b280', grass: '#71965e', wood: '#426d50', rock: '#92a499',
  bank: '#adad88', road: '#c7b78a', water: '#4d808b', ripple: '#bfd7cf'
};

const cityStyles = new Map([
  [north, '南皮 邺 平原 濮阳 许昌 小沛'],
  [northeastern, '北平 襄平 晋阳'],
  [west, '西凉 安定 天水'],
  [inlandPass, '河内 汉中'],
  [shu, '梓潼 棉竹 巴郡'],
  [woodedSouth, '云南 武陵 零陵 桂阳'],
  [river, '徐州 下邳 寿春 襄阳'],
  [southRiver, '江夏 柴桑 长沙 豫章'],
  [waterways, '庐江 建业'],
  [coast, '北海 吴 会稽'],
  [capital, '洛阳 长安 宛城'],
  [{ ...shu, ...imperialFort }, '成都']
].flatMap(([style, cities]) => cities.split(' ').map(city => [city, style])));

const templateStyles = [north, west, woodedSouth, river, waterways, coast, capital];
export function battleTerrainStyle(cityName, template) {
  return cityStyles.get(cityName) ?? (Number.isInteger(template) ? templateStyles[template] : undefined);
}

// Seasonal tones are applied to land only. The weather layer has its own
// regional strength so e.g. a wet valley looks different from a dry pass.
export const terrainClimates = {
  continental: {
    spring: ['#a9c384', .16], summer: ['#6f8c56', .12],
    autumn: ['#c39960', .35], winter: ['#bfc9ce', .36], frost: .67, rain: .92, wind: 1.13
  },
  dry: {
    spring: ['#abb080', .10], summer: ['#c4a368', .19],
    autumn: ['#c79252', .22], winter: ['#aaaab1', .24], frost: .42, rain: .75, wind: 1.43
  },
  temperate: {
    spring: ['#b2cc85', .08], summer: ['#617b46', .12],
    autumn: ['#c59760', .24], winter: ['#a9aaad', .22], frost: .31, rain: 1, wind: 1
  },
  humid: {
    spring: ['#91bd87', .11], summer: ['#478653', .15],
    autumn: ['#b1a16a', .18], winter: ['#a4b7ab', .16], frost: 0, rain: 1.19, wind: .82
  },
  maritime: {
    spring: ['#a6c197', .11], summer: ['#629667', .13],
    autumn: ['#b6ae79', .19], winter: ['#a3bab5', .21], frost: .10, rain: 1.10, wind: 1.28
  }
};

export function battleSeason(month) {
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  return month <= 8 ? 'summer' : 'autumn';
}
