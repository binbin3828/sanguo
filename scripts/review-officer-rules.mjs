// Compare attributes in isolation. No saves, RNG, simulated battles or balance changes.
import {officers} from '../src/game/OfficerDefinitions.js';
import {traitsFor} from '../src/game/OfficerTraits.js';
import {skillSuccessChance, SKILLS} from '../src/game/BattleCore.js';
import {combatRatings,damagePercent} from '../src/game/CombatRatings.js';
import {capacity, researchLimit} from '../src/game/Cultivation.js';

const cast=Object.entries(officers).map(([name,[tier,leadership,force,intelligence]])=>{
  const ratings=Object.values(combatRatings({leadership,force,intelligence}));
  return {name,tier,leadership,force,intelligence,
    ratings,traits:traitsFor({name}).length};
});
console.log('原名录人数、特性数、双特性人数',cast.length,cast.reduce((n,g)=>n+g.traits,0),cast.filter(g=>g.traits===2).length);
for(const g of cast.filter(g=>['张飞','张辽','诸葛亮','刘备','孙乾'].includes(g.name))){
  console.log(g.name,[g.leadership,g.force,g.intelligence],g.ratings);
}
const mean=values=>values.reduce((sum,n)=>sum+n,0)/values.length;
for(const level of [1,10,25]){
  const pairs=[];
  for(const a of cast)for(const b of cast){
    if(a===b)continue;
    const old=100*skillSuccessChance({intelligence:a.intelligence,level},{intelligence:b.intelligence,level},'fire');
    const delta=a.ratings[2]-b.ratings[3];
    const proposed=Math.min(95,Math.max(35,60+delta*0.6));
    const candidate=damagePercent(a,b,'fire',SKILLS.fire);
    pairs.push({old,proposed,candidate,delta});
  }
  for(const [key,rows] of [['全体',pairs],['谋攻低至少20',pairs.filter(r=>r.delta<=-20)],['谋攻高至少20',pairs.filter(r=>r.delta>=20)]]){
    const avg=k=>mean(rows.map(r=>r[k])).toFixed(2);
    console.log('火攻',level,key,rows.length,avg('old'),avg('proposed'),avg('candidate'));
  }
}
for(const tier of [0,1,2,3,4]){
  const limit=researchLimit({tier});
  const extra=capacity(25,80+limit)-capacity(25,80+12);
  console.log('品级、研修上限、普通月数、重点月数、相对25级旧版统军带兵差',tier,limit,6*limit,4*limit,extra);
}
