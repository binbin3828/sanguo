import { battleSeason, battleTerrainStyle } from '../../game/BattleTerrainStyles.js';
import { add, point, scale } from './projection.js';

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

// Door sills and flagpole sockets in the original paintings, in the same
// order as provinces. The gutters and entrance offsets vary between cities.
const sills = {
  north: [
    [162,314],[464,308],[773,309],[1096,311],
    [152,598],[472,602],[783,600],[1090,595],
    [158,890],[466,889],[777,884],[1094,882],
    [151,1196],[463,1189],[772,1196],[1089,1191]
  ],
  pass: [
    [150,272],[472,267],[776,270],[1095,270],
    [148,590],[465,590],[780,593],[1065,596],
    [151,901],[465,899],[781,899],[1093,899],
    [153,1216],[466,1225],[756,1223],[1092,1223]
  ],
  coast: [
    [154,271],[458,284],[775,295],[1090,283],[167,583],[477,585]
  ]
};
const sockets={
  north:[
    [80,100,260,96], [374,78,568,77], [686,137,873,132], [1014,82,1183,81],
    [77,383,166,379], [408,391,552,388], [704,376,857,380], [1014,443,1154,444],
    [104,682,216,679], [389,729,558,733], [677,737,878,736], [1011,729,1179,734],
    [88,1013,232,1014], [374,1007,571,1024], [743,951,847,948], [995,1008,1205,1028]
  ],
  pass:[
    [87,85,258,90], [389,60,546,77], [670,111,895,105], [1031,147,1151,151],
    [67,395,244,399], [412,371,530,368], [688,430,876,426], [1059,418,1132,342],
    [65,755,249,760], [354,786,569,783], [681,737,887,739], [1029,696,1166,697],
    [75,1008,243,1009], [412,988,521,989], [682,1069,859,971], [1013,1014,1171,1014]
  ],
  coast:[
    [93,94,272,103], [400,123,546,122], [697,155,876,156], [1041,95,1174,114],
    [77,370,261,374], [396,387,573,383]
  ]
};

// The broad, camera-facing edge of the core carries the facade. The other
// axis leads from the threshold down the steps to the exact tile centre.
export function citadelLayout(plane, tile, name, imperial) {
  const u=plane.world(1,0), v=plane.world(0,1);
  const [across,depth]=Math.abs(u.x)>=Math.abs(v.x) ? [u,v] : [v,u];
  const span=scale(across,imperial?2.08:1.86);
  const height=imperial?127:114;
  const center=plane.at(tile);
  const gate=add(center,scale(depth,-.32));
  const frame=citadels.get(name);
  let anchor=point(.5,.86), posts=[];
  if(frame){
    const {page,index}=frame;
    const [x,y,w,h]=regionFrame(page,index);
    const [gx,gy]=sills[page][index];
    anchor=point((gx-x)/w,(gy-y)/h);
    const socket=(px,py)=>add(add(gate,scale(span,(px-gx)/w)),point(0,height*(py-gy)/h));
    const [x1,y1,x2,y2]=sockets[page][index];
    posts=[socket(x1,y1),socket(x2,y2)];
  }
  // A unit on the doorstep is in front of the wall. Fade the building only
  // when a position behind its projected facade would appear on the roof.
  function obscures(p) {
    const u=(p.x-gate.x)/span.x;
    const rise=gate.y+span.y*u-p.y;
    return u+anchor.x>.03 && u+anchor.x<.97 && rise>0 && rise<height*(anchor.y-.09);
  }
  return {gate,span,height,anchor,posts,across,depth,obscures};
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
