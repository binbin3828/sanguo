import { GameModel } from './GameModel.js';
import { EXPEDITION_NEIGHBORS } from './MapData.js';
import { hasArt } from './BattleArts.js';

export const practiceCities = ['襄阳','长安','梓潼'];
const sides = [
  ['刘备','赵云','周仓','关羽','诸葛亮','华佗','张飞','黄忠','郭嘉'],
  ['曹操','周瑜','典韦','吕布','孙权','貂蝉','张辽','马超','司马懿']
];

// Local review only. The borrowed roster never shares references with the catalog.
export function artPractice(catalog,name,ready=false) {
  if (!practiceCities.includes(name)) throw Error('未知演练战图');
  const game = new GameModel(catalog,2,'刘备',208);
  game.state.practice = true;
  game.state.artPractice = true;
  const from = name === '襄阳' ? '宛城' : EXPEDITION_NEIGHBORS[name][0];
  const source = game.city(catalog.names.indexOf(from)), target = game.city(catalog.names.indexOf(name));
  const pool = new Map();
  for (const scenario of catalog.scenarios) {
    for (const officer of [...scenario.cities.flatMap(city=>city.generals), ...scenario.arrivals.map(a=>a.general)]) {
      if (!pool.has(officer.name) || scenario.id===2) pool.set(officer.name,officer);
    }
  }
  for (const city of game.cities) city.generals=city.generals.filter(p=>!sides.some(names=>names.includes(p.name)));
  for (const [i,city] of [source,target].entries()) {
    city.owner=sides[i][0];
    city.food=3000;
    city.generals=sides[i].map((name,index)=>{
      if (!pool.has(name)) throw Error('缺少演练武将 '+name);
      const officer=JSON.parse(JSON.stringify(pool.get(name)));
      return {...officer,id:'demo-'+i+'-'+index,owner:city.owner,cityId:city.id,status:'active',
        level:12,experience:0,troops:2200,stamina:100,loyalty:100};
    });
  }
  game.updateGovernors();
  game.openAttackBattle(source,target,source.generals,3000,0);
  const battle=game.battle;
  battle.rngState=208;
  battle.weather='晴';
  battle.forecast='风';
  if (ready) for (const u of battle.units) if (hasArt(u)) u.resolve=100;
  return game;
}
