import {isRiverTile} from './TerrainKinds.js';

export const formations = {
  weiBanner:{name:'魏武之威',label:'魏武',hero:'曹操',
    description:'随曹操移动，持续两轮。自身与两格内友军物攻提高，受到的物理伤害降低。离阵或曹操退场即失效。'},
  riverWall:{name:'江东壁垒',label:'江东',hero:'孙权',
    description:'随孙权移动，持续两轮。自身与两格内友军受到的物理伤害降低。处于河流、浅滩时减伤更强，物攻也提高。离阵或孙权退场即失效。'},
  eightGates:{name:'八阵图',label:'八阵',hero:'诸葛亮',
    description:'以选中的敌军脚下为阵心，固定两轮。两格内敌军物攻下降。踏入阵格即止步，仍可攻击施计。逐格走出或用奇门穿阵，击退诸葛亮也可破阵。'}
};
const d=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const present=u=>u?.troops>0 && !u.status?.rout;
const tile=(battle,p)=>battle.map.tiles[p.y]?.[p.x];
const inside=(center,p)=>d(center,p)<=2;
export const isFormation=id=>Object.hasOwn(formations,id);

export function makeField(id,source,target) {
  const record={id,side:source.side,sourceId:source.id,rounds:2};
  if(id==='eightGates')Object.assign(record,{x:target.x,y:target.y});
  return record;
}

// Never mutate field records. Simulations of a candidate move may share
// the records, but the moving banner always follows that board's commander.
export function fieldCenter(battle,field,unit) {
  const leader=unit?.id===field.sourceId ? unit : battle.units.find(u=>u.id===field.sourceId);
  return present(leader) ? field.id==='eightGates'?field:leader : null;
}

export function advanceFields(battle,side) {
  if(!battle.formations)return;
  const next=battle.formations.filter(f=>fieldCenter(battle,f) && (f.side!==side || f.rounds>1))
    .map(f=>f.side===side?{...f,rounds:f.rounds-1}:f);
  if(next.length)battle.formations=next;
  else delete battle.formations;
}

export function fieldCells(battle,field) {
  const center=fieldCenter(battle,field);
  if(!center)return [];
  const cells=[];
  for(let y=center.y-2;y<=center.y+2;y++)for(let x=center.x-2;x<=center.x+2;x++){
    const p={x,y};
    if(inside(center,p) && tile(battle,p) && tile(battle,p)!=='wall')cells.push(p);
  }
  return cells;
}

export function fieldsAt(battle,p) {
  return (battle.formations||[]).filter(f=>{
    const center=fieldCenter(battle,f,p);
    return center && inside(center,p) && tile(battle,p)!=='wall';
  });
}

function affects(field,u) {
  return field.id==='eightGates'?u.side!==field.side && !u.status?.ward:u.side===field.side;
}
export function fieldStatuses(battle,u){
  return fieldsAt(battle,u).filter(f=>affects(f,u)).map(f=>{
    const {label,description}=formations[f.id];
    return {key:f.id,name:label+'·'+f.rounds,detail:description+' 剩 '+f.rounds+' 轮。'};
  });
}

export function blockedSteps(battle,u) {
  if(!battle.formations || u.status?.ward)return [];
  return battle.formations.filter(f=>f.id==='eightGates' && affects(f,u)).flatMap(f=>fieldCells(battle,f));
}

// Friendly modifiers take the strongest value per stat. Crossing two
// hostile fields never doubles the penalty. Only physical damage is modified.
export function fieldMultiplier(battle,attacker,defender) {
  if(!battle.formations?.length)return 1;
  let attack=1, defense=1, penalty=1;
  for(const f of battle.formations){
    const center=fieldCenter(battle,f,attacker.id===f.sourceId?attacker:defender);
    if(!center)continue;
    if(f.id==='eightGates'){
      if(affects(f,attacker) && inside(center,attacker))penalty=.8;
    } else {
      if(f.side===attacker.side && inside(center,attacker)){
        attack=Math.max(attack,f.id==='weiBanner'?1.2:isRiverTile(tile(battle,attacker))?1.12:1);
      }
      if(f.side===defender.side && inside(center,defender)){
        defense=Math.min(defense,f.id==='weiBanner'?.85:isRiverTile(tile(battle,defender))?.65:.8);
      }
    }
  }
  return attack*defense*penalty;
}

export function beneficiaries(battle,field) {
  const center=fieldCenter(battle,field);
  return center?battle.units.filter(u=>present(u) && inside(center,u) && affects(field,u)):[];
}

export function fieldScore(battle,source,target,id) {
  const field=makeField(id,source,target);
  const members=beneficiaries(battle,field);
  if(id==='eightGates')return members.reduce((s,u)=>s+Math.min(240,75+u.troops*.09)+
    (d(u,battle.map.objective)<=2?100:0),0);
  const foes=battle.units.filter(u=>present(u) && u.side!==source.side);
  return members.reduce((s,u)=>{
    if(!foes.some(enemy=>d(enemy,u)<=4))return s;
    const water=id==='riverWall' && isRiverTile(tile(battle,u));
    return s+Math.min(290,60+u.troops*.11)*(water?1.4:1);
  },0);
}
