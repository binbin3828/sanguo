// A saved battle keeps its own tiles and survey id. Never select art by city
// name alone: pre-reedbeds saves use the original two-lake map.
export const PUYANG = 'puyang-reedbeds-v1';
// A space is scenery outside the battle. Keep its index for save files,
// path finding, and the shared HTML / GPU camera transform.
const legend = {
  ' ':null,
  '#':'wall', '.':'plain', '+':'gate', C:'city', b:'bridge', f:'ford',
  '~':'river', g:'grass', F:'forest'
};
export const puyangSurvey = [
  '###########',
  '#.........#',
  '#.........#',
  '#...C.....+',
  '#........#.',
  '#........#.',
  '####+#####.',
  '  gg.gggg..',
  '  ~~b~~~~f~',
  ' ~~~b~~~~f~',
  ' ~~~b~~~~f~',
  '  ~~b~~~~f ',
  '  gg.gggg. ',
  'Fggg.gggg.g',
  'ggg.gggggg.',
  'gggggggggg ',
  'gggggggggg ',
  ' ggggggggg ',
  ' Fggggggggg',
  ' gggggggggg',
  '  ggggggggg',
  '  ggggggg  '
];
export const puyangRegion = {
  left:0, top:0, width:puyangSurvey[0].length, height:puyangSurvey.length,
  tactic:'西堤桥直抵南门。东浅滩可绕入侧门，涉水时注意敌军反击。',
  routes:[['西堤桥',4,9],['东浅滩',9,10]]
};

const point = ([x,y]) => ({x,y});
const guards = [[4,3],[4,7],[9,7],[2,3],[7,3],[1,5],[6,5],[8,2],[1,1],[7,7]];
const reserve = [[10,5],[8,4],[6,2],[8,1],[8,5],[5,1],[3,5],[1,2],[5,7],[3,7]];
const south = [[2,16],[4,14],[7,14],[6,17],[9,16],[1,14],[4,18],[8,19],[2,20],[6,20]];
const west = [[2,16],[4,14],[1,14],[4,17],[1,18],[3,19],[5,19],[2,21],[4,21],[5,15]];
const east = [[8,16],[9,14],[7,14],[6,17],[9,18],[7,19],[8,21],[10,20],[6,21],[6,15]];

export function puyangBattlefield() {
  return {
    name:'双渡争城', scene:PUYANG, hasWalls:true,
    tiles:puyangSurvey.map(row=>[...row].map(c=>legend[c])),
    guards:guards.map(point), reserve:reserve.map(point),
    // Both roads start south of the river. In a pincer each column
    // gets its own crossing, even when the source cities lie to the north.
    ranks: [south,west,east].map(rank=>rank.map(point))
  };
}
