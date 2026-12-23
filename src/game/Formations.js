import {activeMastery} from './Unrivaled.js';
import {isRiverTile} from './TerrainKinds.js';

export const formations = {
  hawkWatch:{name:'鹰视狼顾',label:'鹰视',hero:'司马懿',
    description:'随司马懿移动，持续两轮。两格内的敌军首次使用对敌普通计谋时，计谋失效，仍消耗计谋点和行动。可出阵施计或以低耗计谋破阵。绝技、援助、天变和谍报不受影响。'},
  tenVictories:{name:'十胜十败',label:'破绽',hero:'郭嘉',
    description:'标记三格内一敌，持续两轮。对其前两次直接普攻各增伤四成，单次最多多伤360兵。额外兵损只计入主目标。退离射程或击退郭嘉可化解。'},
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
  const perk=activeMastery(source,id);
  const record={id,side:source.side,sourceId:source.id,rounds:perk?.rounds??2};
  if(id==='tenVictories')Object.assign(record,{markedId:target.id,charges:perk?.charges??2});
  if(id==='eightGates')Object.assign(record,{x:target.x,y:target.y});
  return record;
}

// Never mutate field records. Simulations of a candidate move may share
// the records, but the moving banner always follows that board's commander.
export function fieldCenter(battle,field,unit) {
  const leader=unit?.id===field.sourceId ? unit : battle.units.find(u=>u.id===field.sourceId);
  if(!present(leader))return null;
  if(field.id==='tenVictories'){
    const marked=unit?.id===field.markedId?unit:battle.units.find(u=>u.id===field.markedId);
    return present(marked)?marked:null;
  }
  return field.id==='eightGates'?field:leader;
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
  if(field.id==='tenVictories')return [{x:center.x,y:center.y}];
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
    return center && (f.id==='tenVictories'?d(center,p)===0:inside(center,p)) && tile(battle,p)!=='wall';
  });
}

function affects(field,u) {
  if(field.id==='hawkWatch')return u.side!==field.side || u.id===field.sourceId;
  if(field.id==='tenVictories')return u.id===field.markedId;
  return field.id==='eightGates'?u.side!==field.side && !u.status?.ward:u.side===field.side;
}
export function fieldStatuses(battle,u){
  return fieldsAt(battle,u).filter(f=>affects(f,u)).map(f=>{
    const {label,description}=formations[f.id];
    const display=f.id==='hawkWatch' && f.side!==u.side?'反制':label;
    const hint=display==='反制'?'此处施放对敌普通计谋，必被司马懿抵消一次。可先走出敌阵，或用低耗计谋破阵。绝技与援助不受影响。':description;
    const detail=hint+' 剩 '+f.rounds+' 轮'+(f.charges?'、'+f.charges+' 次':'')+'。';
    return {key:f.id,name:display+'·'+(f.charges?f.charges+'次':f.rounds+'轮'),detail};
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
    } else if(f.id==='weiBanner' || f.id==='riverWall'){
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
  return center?battle.units.filter(u=>present(u) && inside(center,u) && affects(field,u)
    && (field.id!=='hawkWatch' || u.side!==field.side)):[];
}

// Field records are shared with speculative boards and queued effects.
// Never mutate a charge in place or a preview could consume the real mark.
export function counterField(battle,caster,skill){
  if(!battle.formations || skill?.target!=='enemy' || skill.resolveCost)return null;
  return battle.formations.find(f=>{
    if(f.id!=='hawkWatch' || f.side===caster.side)return false;
    const center=fieldCenter(battle,f);
    return center && inside(center,caster);
  }) || null;
}

export function focusField(battle,attacker,target){
  return battle.formations?.find(f=>f.id==='tenVictories' && f.side===attacker.side &&
    target.id===f.markedId && fieldCenter(battle,f,target));
}

export function spendField(battle,field){
  const next=battle.formations.flatMap(f=>{
    if(f!==field)return [f];
    return f.charges>1 && fieldCenter(battle,f)?[{...f,charges:f.charges-1}]:[];
  });
  if(next.length)battle.formations=next;
  else delete battle.formations;
}
