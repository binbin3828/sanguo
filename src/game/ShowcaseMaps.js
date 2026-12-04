// Landmarks are fixed in destination coordinates, regardless of the entry road.
export const showcaseRoutes = {
  北海: { from: '北平', routes: [['北滩登陆', 17, 11], ['东滩迂回', 22, 15]] },
  西凉: { from: '安定', routes: [['谷底快骑', 22, 21], ['山肩步弓', 17, 20]] },
  襄阳: { from: '江夏', routes: [['争夺桥头', 24, 15], ['上游侧渡', 24, 11]] },
  南皮: { from: '平原', routes: [['南翼骑行', 12, 20], ['林角推进', 10, 13]] },
  洛阳: { from: '许昌', routes: [['东面正门', 21, 15], ['北面偏门', 13, 9]] }
};

export function shapeShowcase(city, tiles, core) {
  function rect(x, y, width, height, kind) {
    for (let row = y; row < y + height; row++) tiles[row].fill(kind, x, x + width);
  }
  if (city === '北海') {
    // A narrow northern spit, a longer eastern landing broad enough for two ranks.
    rect(16, 11, 3, 2, 'river');
    rect(17, 11, 1, 3, 'plain');
    rect(16, 13, 1, 1, 'mountain');
    rect(20, 15, 3, 3, 'grass');
    rect(19, 16, 2, 1, 'plain');
  } else if (city === '西凉') {
    rect(21, 20, 3, 5, 'grass');
    rect(19, 18, 4, 3, 'plain');
    rect(17, 17, 3, 2, 'grass');
    rect(18, 20, 3, 3, 'mountain');
    rect(16, 19, 2, 4, 'mountain');
    rect(15, 19, 1, 3, 'forest');
    rect(25, 27, 1, 1, 'bridge');
  } else if (city === '襄阳') {
    rect(23, 9, 3, 10, 'river');
    rect(23, 15, 3, 1, 'bridge');
    rect(21, 14, 2, 3, 'plain');
    rect(26, 14, 2, 3, 'grass');
    rect(23, 11, 1, 1, 'plain');
    rect(25, 11, 1, 1, 'grass');
    rect(22, 11, 1, 1, 'forest');
    rect(21, 12, 1, 1, 'mountain');
  } else if (city === '南皮') {
    rect(12, 13, 6, 5, 'grass');
    rect(6, 19, 15, 3, 'plain');
    rect(11, 16, 2, 5, 'grass');
    rect(6, 12, 5, 3, 'forest');
    rect(11, 12, 2, 2, 'grass');
    rect(8, 15, 2, 2, 'village');
    rect(13, 17, 7, 1, 'plain');
  } else if (city === '洛阳') {
    const { x, y } = core;
    rect(x - 7, y - 7, 15, 15, 'river');
    rect(x - 6, y - 6, 13, 13, 'wall');
    rect(x - 5, y - 5, 11, 11, 'grass');
    rect(x + 6, y, 1, 2, 'gate');
    rect(x + 7, y, 1, 2, 'bridge');
    rect(x - 2, y - 6, 1, 1, 'gate');
    rect(x - 2, y - 7, 1, 1, 'bridge');
    rect(x - 2, y - 5, 1, 6, 'plain');
    rect(x - 2, y, 8, 2, 'plain');
    rect(x + 8, y - 1, 2, 4, 'plain');
    rect(x - 3, y - 9, 3, 2, 'forest');
  }
  tiles[core.y][core.x] = 'city';
}
