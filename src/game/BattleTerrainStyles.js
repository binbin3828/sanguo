// Art profiles describe the terrain already stored in the battle map.
const north = {
  sheet: 'regional', column: 0, climate: 'continental', details: 'fields',
  ground: '#d2b884', grass: '#86a067', wood: '#365e48', rock: '#998882',
  bank: '#d8bd8e', road: '#ddb98a', water: '#387c9b', ripple: '#b4d8da'
};
const west = {
  sheet: 'original', column: 1, climate: 'dry', details: 'scrub',
  ground: '#dfbd86', grass: '#999b5d', wood: '#506543', rock: '#a27059',
  bank: '#d6af81', road: '#e1bd8b', water: '#387c92', ripple: '#b9d6ce'
};
const shu = {
  sheet: 'original', column: 0, climate: 'temperate',
  ground: '#c7b889', grass: '#82a162', wood: '#355f46', rock: '#91858b',
  bank: '#d2be90', road: '#dcbc8c', water: '#357b95', ripple: '#b9d8d3'
};
const woodedSouth = {
  sheet: 'regional', column: 1, climate: 'humid',
  ground: '#c0b58a', grass: '#73995c', wood: '#2f5e45', rock: '#88818b',
  bank: '#c8b68b', road: '#d9b98a', water: '#337c87', ripple: '#bbdad2'
};
const river = {
  ...north, climate: 'temperate', details: 'reeds',
  ground: '#d2bf92', grass: '#89a468', wood: '#37694e', rock: '#998b8c',
  bank: '#d7c497', road: '#e2bd8d', water: '#317b9a', ripple: '#bddfe1'
};
const waterways = {
  sheet: 'original', column: 2, climate: 'humid', details: 'reeds',
  ground: '#c8bc90', grass: '#83a16c', wood: '#376650', rock: '#878390',
  bank: '#d7c295', road: '#dfbb8b', water: '#337e90', ripple: '#bbdcda'
};
const coast = {
  sheet: 'regional', column: 2, climate: 'maritime', details: 'shore',
  ground: '#d3c497', grass: '#8da26e', wood: '#365f4e', rock: '#898690',
  bank: '#e7ce9c', road: '#dbbc91', water: '#256c83', ripple: '#b9e1dc'
};
const imperialFort = { fort: { sheet: 'regional', column: 3 }, fortScale: 1.29 };
const capital = {
  ...north, ...imperialFort, climate: 'temperate',
  ground: '#d7be90', grass: '#93a271', wood: '#42694e', rock: '#9c8984',
  bank: '#d7bd97', road: '#e6c59a', water: '#3b7890', ripple: '#c1deda'
};
const northeastern = {
  ...north, ground: '#c8ba98', grass: '#88a27a', wood: '#3d6256', rock: '#93899a',
  bank: '#d0bc9b', road: '#ddc098', water: '#36778d', ripple: '#c3dedd'
};
const inlandPass = {
  ...shu, climate: 'continental',
  ground: '#cfb988', grass: '#8b9f66', wood: '#3f654b', rock: '#9d8278',
  bank: '#d2bc8e', road: '#debd8e', water: '#397b94', ripple: '#bedbd5'
};
const southRiver = {
  ...woodedSouth, details: 'reeds',
  ground: '#c5b98c', grass: '#80a569', wood: '#36674e', rock: '#908691',
  bank: '#d3bc8c', road: '#ddbc8c', water: '#307994', ripple: '#bbdcd7'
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
