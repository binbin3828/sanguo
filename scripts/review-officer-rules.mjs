// Compare attributes in isolation. No saves, RNG, simulated battles or balance changes.
import {officers} from '../src/game/OfficerDefinitions.js';
import {traitsFor} from '../src/game/OfficerTraits.js';
import {skillSuccessChance} from '../src/game/BattleCore.js';
import {capacity, pathBonus} from '../src/game/Cultivation.js';

const cast=Object.entries(officers).map(([name,[tier,leadership,force,intelligence,politics,charisma]])=>{
  const [l,f,i]=[leadership,force,intelligence];
  const ratings=[10*l+90*f,55*l+30*f+15*i,10*l+90*i,30*l+10*f+60*i];
  return {name,tier,leadership,force,intelligence,politics,charisma,
    ratings:ratings.map(v=>Math.round(v/100)),traits:traitsFor({name}).length};
});
console.log('原名录人数、特性数、双特性人数',cast.length,cast.reduce((n,g)=>n+g.traits,0),cast.filter(g=>g.traits===2).length);
for(const g of cast.filter(g=>['张飞','张辽','诸葛亮','刘备','孙乾'].includes(g.name))){
  console.log(g.name,[g.leadership,g.force,g.intelligence],g.ratings);
}
console.log('政治与智力相差至少 15、魅力与智力相差至少 15',
  ...['politics','charisma'].map(k=>cast.filter(g=>Math.abs(g[k]-g.intelligence)>=15).length));
const mean=values=>values.reduce((sum,n)=>sum+n,0)/values.length;
for(const level of [1,10,25]){
  const pairs=[];
  for(const a of cast)for(const b of cast){
    if(a===b)continue;
    const old=100*skillSuccessChance({...a,level},{...b,level},'fire');
    const delta=a.ratings[2]-b.ratings[3];
    const proposed=Math.min(95,Math.max(35,60+delta*0.6));
    const candidate=Math.min(90,Math.max(25,54+delta*0.6));
    pairs.push({old,proposed,candidate,delta});
  }
  for(const [key,rows] of [['全体',pairs],['谋攻低至少20',pairs.filter(r=>r.delta<=-20)],['谋攻高至少20',pairs.filter(r=>r.delta>=20)]]){
    const avg=k=>mean(rows.map(r=>r[k])).toFixed(2);
    console.log('火攻',level,key,rows.length,avg('old'),avg('proposed'),avg('candidate'));
  }
}
for(const [tier,limit] of [30,25,20,15,10].entries()){
  const extra=capacity(25,80+limit)-capacity(25,80+pathBonus({level:25}));
  console.log('品级、研修上限、普通月数、重点月数、相对25级现行统军带兵差',tier,limit,6*limit,4*limit,extra);
}
