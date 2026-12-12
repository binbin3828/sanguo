import { battleSeason, battleTerrainStyle } from '../../game/BattleTerrainStyles.js';

// Sprite boundaries follow the clear gutters in each original painting.
// The last ten slots on the coastal sheet are vegetation and rock formations.
const provinces = {
  north: {
    names: '洛阳 长安 邺 许昌 北平 襄平 晋阳 南皮 平原 濮阳 小沛 徐州 下邳 寿春 河内 宛城',
    x: [0,315,630,946,1261], y: [0,330,623,904,1247]
  },
  pass: {
    names: '西凉 天水 安定 汉中 成都 梓潼 棉竹 巴郡 云南 武陵 零陵 桂阳 襄阳 江夏 柴桑 长沙',
    x: [0,313,627,940,1254], y: [0,308,627,940,1254]
  },
  coast: {
    names: '北海 吴 会稽 庐江 建业 豫章',
    x: [0,331,635,941,1254], y: [0,313,605,903,1254]
  }
};
export const citadels = new Map();
for (const [page, row] of Object.entries(provinces)) {
  row.names.split(' ').forEach((name, index) => citadels.set(name, { page, index }));
}

export function regionFrame(page, index) {
  const { x: bounds, y } = provinces[page];
  const x = page === 'coast' && index >= 8 ? [0,312,624,943,1254] : bounds;
  const i = index % 4, j = Math.floor(index / 4);
  return [x[i]+1, y[j]+1, x[i+1]-x[i]-2, y[j+1]-y[j]-2];
}

export function nativeTerrain(map, month) {
  const { climate, details } = battleTerrainStyle(map.cityName, map.template) || {};
  const season = battleSeason(month);
  const frost = season === 'winter' && climate === 'continental';
  const gorge = ['成都','梓潼','棉竹','巴郡','汉中'].includes(map.cityName);
  const broadleaf = climate === 'humid' || gorge;
  const tree = frost ? 11 : climate === 'dry' ? 8 : season === 'autumn' ? 10 :
    details === 'reeds' ? 9 : broadleaf ? 7 : 6;
  const crags = frost ? 13 : climate === 'dry' ? 12 : broadleaf ? 14 : climate === 'maritime' ? 15 : null;
  return { tree, crags };
}
