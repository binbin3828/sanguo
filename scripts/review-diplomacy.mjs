// Baseline 2ca8e35. Read-only diagnostics; no browser storage or production rules are changed.
import assert from 'node:assert/strict';
import {GameModel, ORDER_RULES} from '../src/game/GameModel.js';
import {realCatalog} from './real-catalog.mjs';
import {expandedCatalog,scenarioNames} from '../src/game/ScenarioExpansion.js';
import {isProtected} from '../src/game/Treaties.js';

const seed=5901;
const catalog=expandedCatalog(await realCatalog(),seed);
const share=(a,b)=>Object.entries({troops:50,cities:30,money:10,food:10}).reduce((n,[k,w])=>
  n+w*(a[k]+b[k]?a[k]/(a[k]+b[k]):.5),0);
console.log('2.0 指令成本', ['scout','alienate','canvass','induce'].map(k=>[k,ORDER_RULES[k].money,ORDER_RULES[k].stamina]));
// Use the strongest available negotiator per ruler as a fixed benchmark.
const targets=[];
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const bases=[95,90,85,70,55,40,25,15,8,3,0];
function proposal(game,actor,target,moderate=false){
  const diff=game.persuasion(actor)-game.intelligence(target);
  const loss=moderate?clamp(6+Math.round(diff/15),4,10):clamp(8+Math.round(diff/10),4,12);
  const city=game.city(actor.cityId);
  const bonus=city?.owner===actor.owner?game.localBenefit(city,'canvass'):0;
  const modifier=clamp(100+diff+[0,10,15,-5,-25][target.character]+bonus,55,145);
  return n=>{
    const loyalty=Math.max(0,target.loyalty-loss*n);
    const step=Math.floor(loyalty/10);
    const base=bases[step]+((bases[step+1]??0)-bases[step])*(loyalty%10)/10;
    const chance=loyalty===100?0:clamp(Math.round(base*modifier/100),1,95);
    return {loyalty,chance};
  };
}
const figures=[];
const sums={pairs:0,old:0,rounded:0,exact:0,extra:0,lost:0,single:0,major:0};
console.log('开局门槛统计列',Object.keys(sums).join(' '));
for(const [id,scenario] of catalog.scenarios.entries()){
  const result=Object.fromEntries(Object.keys(sums).map(k=>[k,0]));
  for(const ruler of scenario.rulers){
    const game=new GameModel(catalog,id,ruler,seed,'standard');
    const forces=game.worldSnapshot();
    const a=forces.get(ruler);
    const envoy=game.cities.filter(c=>c.owner===ruler).flatMap(c=>game.availableGenerals(c.id,'canvass'))
      .sort((x,y)=>game.persuasion(y)-game.persuasion(x))[0];
    if(envoy)for(const city of game.cities){
      if(!city.owner || city.owner===ruler || isProtected(game,ruler,city.owner))continue;
      for(const person of game.generals(city.id)){
        if(person.name===city.owner || person.owner!==city.owner || person.status!=='active')continue;
        const estimate=proposal(game,envoy,person);
        const moderate=proposal(game,envoy,person,true);
        targets.push([game.diplomacyChance(envoy,person,'alienate',true),game.diplomacyChance(envoy,person,'canvass',true),
          ...[0,1,3,5].map(n=>estimate(n).chance),...[1,3,5].map(n=>moderate(n).chance)]);
      }
    }
    for(const [enemy,b] of forces){
      if(enemy===ruler || isProtected(game,ruler,enemy))continue;
      const score=share(a,b);
      const old=a.cities>=2*b.cities;
      const qualify=score>=60;
      result.pairs++;
      result.old+=Number(old);
      result.rounded+=Number(Math.round(score)>=60);
      result.exact+=Number(qualify);
      result.extra+=Number(!old && qualify);
      result.lost+=Number(old && !qualify);
      result.single+=Number(qualify && a.cities===1 && b.cities===1);
      result.major+=Number(qualify && b.cities>=3);
      if(old!==qualify)figures.push([id,ruler,a.cities,enemy,b.cities,score.toFixed(2)]);
    }
  }
  for(const k in sums)sums[k]+=result[k];
  console.log(scenarioNames[id],Object.values(result).join(' '));
}
console.log(sums);
console.log('使者目标组合',targets.length,'显示 0%、中位数、至少 50% 的组合数');
for(const [index,label] of ['基线离间','基线招揽','直接招揽','离间一次','离间三次','离间五次','温和一次','温和三次','温和五次'].entries()){
  const sorted=targets.map(t=>t[index]).sort((a,b)=>a-b);
  const median=(sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
  console.log(label,sorted.filter(x=>!x).length,median+'%',sorted.filter(x=>x>=50).length);
}
console.log('赤壁之战门槛变化',figures.filter(x=>x[0]===2));
console.log('失去资格',figures.filter(x=>x[2]>=2*x[4]));
assert.equal(sums.exact,sums.old+sums.extra-sums.lost);
assert.ok(sums.rounded>=sums.exact);
const g=new GameModel(catalog,2,'刘备',seed);
const persons=g.cities.flatMap(c=>g.generals(c.id));
const z=persons.find(p=>p.name==='张辽');
const envoy=persons.find(p=>p.name==='诸葛亮');
const stats=[g.persuasion(envoy),g.intelligence(z),z.loyalty,z.character];
if(stats.some((v,i)=>v!==[100,82,91,4][i])) throw Error('样本属性已变化，请重新核对算例');

// Derive the exact probability using the current resolver and all 100 values
// of each independent roll, with the other two set to their best values.
function percent(type,target){
  const sample=Object.create(g);
  const passes=[0,1,2].map(index=>{
    let hits=0;
    for(let face=0;face<100;face++){
      let step=0;
      sample.random=()=>{
        const roll=step++;
        // Loyalty passes on a high roll, persuasion and character on low rolls.
        return roll===index?(face+0.5)/100:(roll===1 ? 0.995 : 0);
      };
      if(sample.rollDiplomacy(envoy,target,type,true))hits++;
    }
    return hits;
  });
  return passes.reduce((a,b)=>a*b,1)/10000;
}
console.log('诸葛亮交涉、张辽智力、忠诚、性格',stats);
for(const kind of ['alienate','canvass']){
  const value=percent(kind,z);
  assert.equal(Math.round(value),g.diplomacyChance(envoy,z,kind,true));
  console.log('基线',kind,value+'%','显示',g.diplomacyChance(envoy,z,kind,true)+'%');
}

// Isolated proposal, not used by the game. No gifts, movement or other intervening events.
const estimate=proposal(g,envoy,z);
const moderate=proposal(g,envoy,z,true);
for(let n=0;n<=5;n++){
  const {loyalty,chance}=estimate(n);
  console.log('候选方案：离间次数、剩余忠诚、招揽率',n,loyalty,chance+'%','温和方案',moderate(n));
}
for(const chance of [.05,.1,.2,.25,.35,.48]){
  console.log('单次概率、连续 3、4、12 次至少成功一次',chance,
    ...[3,4,12].map(k=>((1-(1-chance)**k)*100).toFixed(2)+'%'));
}
