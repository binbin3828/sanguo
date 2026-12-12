import { showcaseRoutes } from './ShowcaseMaps.js';

// The hand-painted passes, forts and bridges use a common survey grid. Each
// boundary is specified in that grid, not a scale factor: one gate stays one
// tile wide and changing the approach cannot move the gates or the shoreline.
function region(left, top, width, height, tactic, routes, ford) {
  return { left, top, width, height, tactic, routes, ford };
}

const regions = {
  西凉: region(5, 0, 28, 33, '骑兵沿谷底穿关，步弓可据山肩侧击。'),
  北平: region(-2, 3, 36, 28, '南麓草场便于换翼，燕山口可扼住两翼来军。', [['燕山口', 16, 10], ['南麓草场', 15, 24]]),
  襄平: region(-4, 4, 35, 24, '南北桥相距较远，中段可涉浅滩抢渡。', [['北桥', 13, 10], ['辽水浅滩', 12, 17]], [11, 17, 14, 17]),
  安定: region(4, -2, 25, 37, '双峰之间仅一条谷道，先夺营寨再入谷。', [['北营', 15, 7], ['谷口', 18, 17]]),
  晋阳: region(-1, 2, 34, 29, '东桥接平川，南岭能掩护步弓接近城下。', [['东桥', 24, 15], ['南岭', 18, 24]]),
  平原: region(-4, 3, 40, 28, '西岸有两桥一滩，骑兵可在东岸开阔地换翼。', [['北桥', 12, 9], ['河湾浅滩', 8, 16]], [7, 16, 8, 16]),
  南皮: region(-4, 2, 39, 26, '南翼平畴适合驰突，西侧可借林村掩护。'),
  北海: region(0, 2, 34, 27, '海上无桥，水军可先控北滩，陆军从东滩展开。'),
  天水: region(-1, 4, 35, 27, '西桥出峡后是开阔谷地，东桥背靠山脊。', [['西峡桥', 5, 15], ['东桥', 20, 21]], [12, 17, 12, 19]),
  河内: region(-5, 4, 42, 24, '北岸山下是近路，南岸可借双渡迂回。', [['西渡', 8, 20], ['东渡', 23, 20]], [16, 21, 16, 24]),
  长安: region(-2, -2, 39, 35, '渭桥正对北门，东西两营可接应侧翼。', [['渭桥', 19, 9], ['西门', 12, 18]]),
  邺: region(1, -3, 30, 37, '中桥直通堤营，南侧浅滩可避开桥头守军。', [['中桥', 19, 16], ['漳水浅滩', 22, 21]], [21, 21, 23, 21]),
  濮阳: region(-2, -1, 36, 33, '两泽之间南北相通，东西窄堤须防堵截。', [['西堤', 7, 14], ['东堤', 25, 19]]),
  徐州: region(-3, 1, 37, 31, '泗水横断南路，中桥通城，西桥可绕至侧翼。', [['中桥', 19, 21], ['泗水浅滩', 12, 20]], [12, 19, 12, 21]),
  汉中: region(2, -3, 29, 38, '北路经过栈口，南路可沿谷地直逼城下。', [['北栈口', 15, 8], ['南谷', 14, 25]]),
  洛阳: region(0, 0, 37, 33, '东门容两队并行，北偏门狭窄，宜分兵牵制。'),
  许昌: region(-3, -1, 38, 32, '四门皆可入城，西营与南营可掩护转进。', [['西门', 11, 16], ['南门', 18, 20]]),
  小沛: region(3, -2, 29, 35, '北村便于步兵稳守，东南田野利于骑兵迂回。', [['北村', 14, 10], ['东南村', 24, 21]]),
  下邳: region(-5, 3, 37, 26, '弯河环城，北渡通城后，南桥可借村落立足。', [['北渡', 11, 10], ['南桥', 10, 20]]),
  梓潼: region(3, -3, 27, 37, '剑门两侧皆有山道，步弓可据岭护住谷口。', [['西栈', 11, 13], ['东隘', 24, 18]]),
  宛城: region(-1, -3, 34, 38, '南北双营夹城，东面村庄可掩护入盆地。', [['北营', 17, 11], ['南营', 14, 25]]),
  寿春: region(-3, -1, 39, 30, '淮上双桥皆长，水军可从桥侧压制渡河部队。', [['西长桥', 9, 13], ['东长桥', 23, 12]]),
  建业: region(-2, -2, 37, 34, '江桥直抵北营，东南还有一处渡口。', [['大江桥', 12, 8], ['东南渡', 26, 24]]),
  吴: region(-2, 5, 34, 24, '西岸沙洲直通半岛，水军可绕到东湾。', [['西岸沙洲', 8, 16], ['东湾', 29, 17]]),
  成都: region(0, -2, 36, 34, '东侧村道接近城门，南侧可借林田转向西门。', [['东门', 23, 14], ['西门', 11, 17]]),
  棉竹: region(-6, 5, 35, 24, '竹谷正道狭窄，北侧可穿林绕到高营。', [['竹谷村', 9, 19], ['北营', 19, 12]]),
  襄阳: region(-2, 1, 39, 29, '主桥适合陆军通过，上游浅滩可绕到桥后。', null, [24, 11, 24, 11]),
  江夏: region(-2, 1, 38, 31, '两江会口可水陆分进，西桥上游另有浅滩。', [['西桥', 12, 16], ['上游浅滩', 13, 12]], [12, 12, 14, 12]),
  庐江: region(-2, 2, 36, 29, '湖堤狭窄，先占堤头村庄可掩护后续部队。', [['湖堤', 8, 13], ['堤头村', 16, 12]]),
  会稽: region(2, -3, 26, 38, '北面林道通山营，南湾可沿岸登陆。', [['北林', 14, 9], ['南湾村', 13, 23]]),
  云南: region(4, 1, 28, 31, '山道从东北折入林间，骑兵可沿缓坡直取垭口。', [['林间缓坡', 21, 9], ['垭口', 17, 15]]),
  巴郡: region(-2, 2, 38, 27, '峡江两桥间有浅滩，登岸后可沿谷地进城。', [['西栈桥', 7, 19], ['峡江浅滩', 14, 20]], [14, 19, 14, 22]),
  武陵: region(-5, 1, 37, 29, '西林利于步兵，东溪浅滩能避开南北两桥。', [['西林口', 7, 17], ['东溪浅滩', 20, 16]], [20, 16, 21, 16]),
  长沙: region(1, -1, 39, 32, '湘江两桥间可涉浅滩，东路需绕过林丘。', [['湘江浅滩', 12, 14], ['南桥', 13, 20]], [10, 14, 14, 14]),
  柴桑: region(-1, -1, 34, 36, '港汊分割两岸，西桥出岸后可转向洲头。', [['西桥', 8, 15], ['南汊', 11, 25]]),
  零陵: region(-1, 3, 35, 27, '东面曲水多渡，向北绕行可经浅滩过河。', [['北浅滩', 20, 11], ['东桥', 21, 19]], [19, 11, 21, 11]),
  桂阳: region(-3, -1, 39, 28, '北口有营，山间草场可供骑兵横向驰援。', [['北口', 16, 9], ['南村', 14, 21]]),
  豫章: region(-3, -2, 33, 31, '北湖宜遣水军，西路可抢占溪桥和桥头村庄。', [['湖口', 16, 9], ['西溪桥', 8, 17]])
};

export const battleRegion = name => regions[name];

function sculpt(name, put) {
  // Continue the valley beyond the survey's edge, with a second approach
  // through the woods. Individual ridges remain useful to archers.
  function grove(kind, x, y, rx, ry) {
    for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) {
      if ((i / rx) ** 2 + (j / ry) ** 2 <= 1) put(x+i, y+j, kind);
    }
  }
  switch (name) {
    case '云南':
      for (let y = 1; y <= 17; y++) {
        const x = Math.round(30 - y * .86 + 1.4 * Math.sin(y * .51));
        for (let dx = -1; dx <= 1; dx++) put(x + dx, y, dx ? 'grass' : 'plain');
      }
      break;
    case '长沙':
      grove('forest', 32, 9, 5, 3);
      grove('mountain', 29, 14, 2, 2);
      grove('grass', 35, 16, 3, 3);
      break;
    case '武陵':
      grove('grass', -3, 17, 4, 3);
      grove('forest', 1, 12, 3, 4);
      break;
    case '棉竹':
      grove('grass', -2, 18, 5, 3);
      grove('forest', -3, 14, 3, 3);
      break;
    case '南皮':
      grove('grass', -1, 20, 4, 3);
      grove('forest', 0, 11, 3, 2);
      break;
    case '洛阳':
      grove('forest', 32, 8, 5, 3);
      grove('grass', 32, 16, 6, 3);
      break;
    case '襄阳':
      grove('grass', 32, 15, 4, 3);
      grove('forest', 33, 9, 3, 3);
      break;
    case '河内':
      grove('grass', 33, 15, 4, 3);
      grove('forest', -3, 9, 3, 4);
      break;
  }
}

export function shapeRegion(city, source, objective) {
  const region = regions[city];
  if (!region) return { tiles: source, objective };
  const { left, top, width, height, tactic, ford } = region;
  const maxX = source[0].length - 1, maxY = source.length - 1;
  const tiles = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    const a = x + left, b = y + top;
    const sx = Math.min(maxX, Math.max(0, a)), sy = Math.min(maxY, Math.max(0, b));
    const tile = source[sy][sx];
    // Never replicate single buildings or bridges into a line of villages.
    if ((sx !== a || sy !== b) && !['river','forest','mountain','grass'].includes(tile)) return 'plain';
    return tile;
  }));
  function put(x, y, kind) {
    const row = tiles[y-top], i = x-left;
    if (kind === 'ford' ? row?.[i] === 'river' : ['plain','grass','mountain','forest'].includes(row?.[i])) row[i] = kind;
  }
  sculpt(city, put);
  if (ford) {
    const [x0, y0, x1, y1] = ford;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, 'ford');
  }
  const routes = (region.routes || showcaseRoutes[city].routes).map(([label,x,y]) => [label,x-left,y-top]);
  return { tiles, routes, tactic, objective: { x: objective.x-left, y: objective.y-top } };
}
