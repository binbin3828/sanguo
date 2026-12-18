import {specialtyEffect} from './CitySpecialties.js';
import {commonEnemies, isProtected, relation, standings} from './Treaties.js';
import {rulerStyle} from './RivalStrategy.js';

// The map, treaties and past public conflicts are common knowledge. Military
// intelligence belongs to a particular city. Nothing here reads enemy orders,
// enemy treasuries, unseen garrisons or pending battlefield commands.
export function politicalMap(game) {
  const map=new Map(standings(game).map(row=>[row.name,{...row,neighbors:new Set(),fronts:new Set()}]));
  for(const city of game.cities) {
    if(!city.owner) continue;
    const own=map.get(city.owner);
    for(const other of game.adjacent(city)) {
      if(!other.owner || other.owner===city.owner) continue;
      own.neighbors.add(other.owner);
      if(!isProtected(game,city.owner,other.owner)) own.fronts.add(other.owner);
    }
  }
  return map;
}

const accept=reason=>({accept:true,reason});
const refuse=reason=>({accept:false,reason});
export const allied=bond=>bond.treaty?.kind==='alliance';
export const friendly=bond=>bond.relation+bond.trust*.7;
// This is also the preview, so evaluating it must not roll dice, spend money,
// issue a warning, or alter diplomatic history.
export function willingness(game,proposal,map=politicalMap(game)) {
  const {from,to,kind,target}=proposal;
  const own=map.get(to),other=map.get(from);
  if(!own || !other || from===to) return refuse('使者未找到可议事的君主。');
  const bond=relation(game,from,to);
  const style=rulerStyle(to);
  const prestige=game.state.ruleset==='baye2' && ['truce','alliance','campaign'].includes(kind) ?
    specialtyEffect(game.cities.find(c=>c.owner===from && c.name==='洛阳'),'prestige'):0;
  const credit=friendly(bond)+style.envoy+prestige;
  if(kind==='gift') return accept('礼尚往来，愿重开往来之路。');
  if(kind==='give') return accept('愿领援助，记下这份情谊。');
  if(bond.trust<=-25) return refuse('旧约被毁，须先修复信义。');
  if(kind==='request') {
    if(!allied(bond)) return refuse('尚未结盟，不能调拨军资。');
    if(credit<0) return refuse('两家尚有嫌隙，请先修好。');
    return accept('盟约尚在，可从本方余资中调拨。');
  }
  if(kind==='truce') {
    if(!own.neighbors.has(from)) return refuse('两境尚未接壤，暂无息兵之需。');
    const pressure=own.fronts.size>1 || other.count>own.count;
    if(credit+(pressure?14:0)<(map.size<=2?18:0))
      return refuse(credit<0?'两家积怨未消，暂不愿罢兵。':'只剩两家相争，须有足够交情才肯停战。');
    return accept(pressure?'边境承压，愿暂息兵戈。':'愿借停战之期整备城防。');
  }
  if(kind!=='campaign' && kind!=='alliance') return refuse('未识此议。');
  const common=commonEnemies(game,from,to);
  if(kind==='campaign' && !common.includes(target)) return refuse('两军无法同时抵达该势力的边境。');
  if(!common.length) return refuse('两家尚无共同迎战的边境。');
  const foe=kind==='campaign' ? map.get(target) :
    [...map.values()].find(r=>common.includes(r.name));
  const threat=foe.count>=Math.min(own.count,other.count) &&
    (foe.count>=2 || own.fronts.size>1 || other.fronts.size>1);
  // A public coronation breaks a tie between powers. Existing promises,
  // trust, common borders and the month of warning still apply.
  const challenge=kind==='campaign'&&game.state.saga?.rank&&foe.name===game.player&&foe.count>=10;
  const dominant=foe.count>=6 && (foe.count>Math.max(own.count,other.count)||
    challenge&&foe.count===Math.max(own.count,other.count));
  if(!threat && !allied(bond)) return refuse('共同对手势弱，劳师远征收益有限。');
  if(other.count>2*Math.max(own.count,foe.count) && !allied(bond))
    return refuse('贵军势大，恐合兵之后反受钳制。');
  if(credit+(dominant?24:foe.count>own.count?11:0)+(allied(bond)?16:0)<(kind==='campaign'?12:9))
    return refuse('共事尚缺信义，可先遣使修好。');
  return accept(dominant?'强敌临境，愿合兵牵制。':'两军可从不同边境出击，彼此策应。');
}
