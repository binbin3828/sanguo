import {citySpecialty} from './CitySpecialties.js';

// A small tie-breaker, weaker than a coalition, recovery of lost ground or a
// credible scouting warning. Only geography and our own resources are read.
export function strategicCityValue(view,source,target,style={}) {
  const site=citySpecialty(target);
  if(!site || !source?.owner || view.state.ruleset!=='baye2')return 0;
  const officers=view.generals(source.id);
  const needFood=source.food<Math.max(400,view.totalTroops(source)/4);
  const poor=source.money<300;
  const {group,arms,effects}=site;
  const synergy=arms.length?officers.filter(g=>arms.includes(g.armsType==='水兵'?'水军':g.armsType)).length:0;
  const borders=view.adjacent(target).filter(c=>c.owner && c.owner!==source.owner).length;
  let score=4;
  if(effects.food || effects.upkeep)score+=needFood?9:2;
  if(effects.money || effects.sell || effects.buy)score+=poor?8:2;
  if(group==='talent')score+=officers.length<4?7:2;
  if(group==='supply')score+=Math.min(6,view.adjacent(target).filter(c=>c.owner===source.owner).length*2);
  if(group==='defense')score+=Math.min(8,borders*3);
  if(group==='training' || arms.length)score+=Math.min(9,synergy*3);
  if(effects.stamina && officers.some(g=>g.stamina<35))score+=4;
  if(effects.recovery && borders>=2)score+=3;
  if(({talent:'talent',farming:'produce',commerce:'commerce',military:'training',frontier:'defense'})[style.policy]===group)score+=5;
  if(style.terrain==='river' && arms.includes('水军') || style.terrain==='plain' && arms.includes('骑兵') ||
    style.terrain==='hills' && (effects.ridge || effects.pass))score+=5;
  return Math.min(score,22);
}

// A threatened city keeps its defensive budget. Rear governors specialise
// only when they can actually use the crop, market or a remaining local lead.
export function localPolicy(city,front,style) {
  if(front)return {policy:'frontier'};
  const effects=citySpecialty(city)?.effects;
  if(effects) {
    if((effects.treasureLead || effects.treasure) && city.items.some(i=>!i.found))
      return {policy:'talent',treasures:true};
    if((effects.talentLead || effects.talent) && city.generals.some(g=>!g.owner && g.status==='free'))
      return {policy:'talent'};
    if(effects.food && city.farming<city.farmingLimit && (!effects.money || city.food<1000))
      return {policy:'farming'};
    if(effects.money && city.commerce<city.commerceLimit)return {policy:'commerce'};
  }
  return {policy:style.policy};
}
