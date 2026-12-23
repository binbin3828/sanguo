import {
  actionBlocked, alive, battleMovementBudget, canAct, canAttack, distance, distanceField,
  movementCostKey, normalAttackDamage, reachableTiles, skillDamage, skillRecipients, skillSuccessChance,
  BATTLE_SKILLS, castingError, skillLearningPath, skillTargetError, tacticHit, tileAt
} from './BattleCore.js';
import { gateLane, isRiverTile } from './TerrainKinds.js';
import { chargeDirection } from './ArmyBranches.js';
import { counterField } from './Formations.js';
import { strikePlan } from './StrikePlan.js';
import { attackingSide, upkeep } from './FieldTactics.js';
import { pinned, resolveValue } from './BattleArts.js';

// Only immutable terrain is shared between orders. A preview, a loaded battle and
// an animated battle must recheck the same occupancy, status and skill rules.
const surveys = new WeakMap();
export const key = p => p.x+','+p.y;
export const costAt = (field,p) => field.get(key(p)) ?? Infinity;
export const liveTeam = (b,side) => b.units.filter(u=>u.side===side && alive(u));
export const fraction = u => u.troops / (u.initialTroops || u.troops);
export const defenderSide = b => b.mode==='attack' ? 'enemy' : 'player';
export const inCourt = (map,p) => survey(map).interior.has(p.y*map.width+p.x);

// Trace the ground enclosed by the actual perimeter. A moat, an exterior
// flank and a ship in a cove can all be inside the painting's rectangle.
function courtInterior(map,gates) {
  const {tiles,width,court,objective}=map;
  const inside=new Set(), boundary=new Set((map.posts??gates).map(g=>g.y*width+g.x));
  const queue=[objective];
  for(const {x,y} of queue){
    const id=y*width+x, t=tiles[y]?.[x];
    if(!t || t==='wall' || inside.has(id) || boundary.has(id) || y>=court.height)continue;
    if(!gates.length && (isRiverTile(t) || !map.offshore && y>=court.height-2))continue;
    inside.add(id);
    queue.push({x:x-1,y},{x:x+1,y},{x,y:y-1},{x,y:y+1});
  }
  // A contested beachhead alone should not recall the entire reserve.
  if(map.offshore)for(const id of inside){
    const x=id%width,y=Math.floor(id/width);
    if([tiles[y][x-1],tiles[y][x+1],tiles[y-1]?.[x],tiles[y+1]?.[x]].some(isRiverTile))inside.delete(id);
  }
  return inside;
}

export function survey(map) {
  let view=surveys.get(map);
  if(view)return view;
  const {court,tiles}=map;
  const gates=[], ground=[], crossings=[];
  tiles.forEach((row,y)=>row.forEach((t,x)=>{
    if(t==='gate' && y<court.height && (y===court.height-2 || x===court.x || x===court.x+court.width-1))
      gates.push({x,y});
    if(t==='bridge' || t==='ford')crossings.push({x,y});
    if(y<=court.height+3 && ['plain','grass','gate','camp','village','forest'].includes(t))
      ground.push({x,y});
  }));
  gates.sort((a,b)=>a.x-b.x);
  gates.forEach((g,i)=>{
    g.index=i;
    g.name=gateLane(map,g.x,g.y) ?? (gates.length===1?'正门':g.y<court.height-2?(g.x===court.x?'西门':'东门'):
      gates.some(p=>p.y<court.height-2)?'南门':i===0?'西门':i===gates.length-1?'东门':'中门');
  });
  // An open-sea start is different from crossing a bridge on a land route.
  const landing=map.deployments?.some(d=>d.spawns.length && d.spawns.every(p=>isRiverTile(tiles[p.y][p.x])));
  // The commander can protect flanks of an open town or landing beaches
  // without turning those cells into gates for combat or pathfinding.
  const posts=map.posts?.map((p,index)=>({...p,index}))??gates;
  view={gates,posts,ground,crossings,landing,interior:courtInterior(map,gates),fields:new Map()};
  surveys.set(map,view);
  return view;
}

export function routeField(b,u,goal) {
  const {fields}=survey(b.map);
  const id=movementCostKey(u)+'/'+key(goal);
  if(fields.has(id))return fields.get(id);
  const field=distanceField(b,u,goal);
  if(fields.size>=48)fields.delete(fields.keys().next().value);
  fields.set(id,field);
  return field;
}

// Use the legal first march when close enough for congestion or control to
// matter. Later turns estimate static travel; they never grant a free step.
export function arrival(b,u,goal,moves) {
  const field=routeField(b,u,goal);
  const pace=Math.max(1,battleMovementBudget(b,u)-1);
  const cost=costAt(field,u);
  if(!cost)return 0;
  if(!moves)return cost/pace;
  let left=cost;
  for(const p of moves)left=Math.min(left,costAt(field,p));
  return left===0 ? Math.min(1,cost/pace) : 1+left/pace;
}

export function movedBoard(b,u,spot) {
  if(spot===u)return {board:b,unit:u};
  const unit={...u,x:spot.x,y:spot.y,moved:true,moveDistance:distance(u,spot),chargeDir:chargeDirection(u,spot.path)};
  return {board:{...b,units:b.units.map(a=>a.id===unit.id?unit:a)},unit};
}

export function readyNext(u) {
  return {...u,moved:false,acted:false,moveDistance:0,chargeDir:undefined};
}

// Measure surviving numbers and projected normal damage on common ground.
// The hit formula already includes the level, weapon, branch and matchup.
export function forceRatio(b,guards,attackers) {
  const {ground}=survey(b.map);
  const plain=ground.find(p=>tileAt(b,p.x,p.y)==='plain') || b.map.objective;
  function strength(team,foes) {
    let men=0,fire=0;
    for(const [i,u] of team.entries()){
      men+=u.troops;
      if(actionBlocked(u)||!foes.length)continue;
      const source={...readyNext(u),...plain};
      const count=Math.min(foes.length,3);
      for(let j=0;j<count;j++){
        const target={...foes[(i+j)%foes.length],...plain};
        fire+=normalAttackDamage(b,source,target)/count;
      }
    }
    return Math.sqrt(men*Math.max(1,fire));
  }
  return strength(guards,attackers)/Math.max(1,strength(attackers,guards));
}

export function foodTurns(b,side,team) {
  const need=upkeep(b,side,team.reduce((n,u)=>n+u.troops,0));
  return need?Math.ceil(b.supplies[side]/need):Infinity;
}

export function shortRations(b,side,team,contact) {
  const turns=foodTurns(b,side,team);
  if(turns>b.turnLimit-b.turn)return false;
  const intel=side==='player'?b.enemySupplyIntel:null;
  if(intel?.round===b.turn && intel.amount<=upkeep(b,'enemy',liveTeam(b,'enemy').reduce((n,u)=>n+u.troops,0)) && turns>1)return false;
  return turns<=Math.max(3,Math.ceil(contact)+2);
}

// One attack per unit, one unit per firing cell. Prefer an alternative cell
// for a flexible shooter before excluding a second, stationary shooter.
function distinctShots(groups) {
  const occupied=new Set(),shots=[];
  groups.sort((a,b)=>b[0].loss-a[0].loss || a.length-b.length);
  for(const group of groups){
    const shot=group.find(s=>!occupied.has(s.cell));
    if(!shot)continue;
    occupied.add(shot.cell);
    shots.push(shot);
  }
  return shots;
}

// A single projected reply uses only current, public information. In particular
// there is no weather roll, next resolve gain, player order or hidden food here.
function shotAt(b,u,target,detail,skills) {
  const d=distance(u,target);
  if(!d||d>8)return;
  const hit=d<=4 && canAttack(b,u,target) ? strikePlan(b,u,target).hit.losses : 0;
  let loss=hit,area=0;
  if(skills){
    for(const [id,level] of skills){
      if(skillTargetError(b,u,id,target)||castingError(b,u,id,level))continue;
      const s=BATTLE_SKILLS[id];
      if(counterField(b,u,s))continue;
      const damage=tacticHit(target,s,skillDamage(b,u,target,id)).losses;
      const control=s.condition==='rout'?target.troops:
        ['stone','confusion'].includes(s.condition)?target.troops*.18:
        s.condition==='dread'?target.troops*.08:0;
      const value=Math.min(target.troops,damage+control)*skillSuccessChance(u,target,id);
      loss=Math.max(loss,value);
      if(detail>=2 && s.resolveCost && s.area && value && resolveValue(u)===100){
        const victims=skillRecipients(b,u,id,target);
        if(victims.length>1)area=Math.max(area,victims.length);
      }
    }
  }
  if(loss)return {cell:key(u),loss,area,unitId:u.id};
}

// detail 0 checks immediate normal fire, 1 adds movement/skills, 2 also
// measures the legal footprint of visible area arts for a staggered line.
export function incomingFire(b,target,opponents,detail=1) {
  const groups=[];
  let area=0;
  for(const foe of opponents){
    if(!alive(foe)||actionBlocked(foe))continue;
    const d=distance(foe,target);
    if(d>(detail?battleMovementBudget(b,foe)+7:4))continue;
    const u=readyNext(foe);
    const skills=detail && !u.status?.silence && (u.mp || resolveValue(u)===100) ?
      [...skillLearningPath(u)].filter(([id,level])=>level<=(u.level||1) && BATTLE_SKILLS[id].target==='enemy') : null;
    const shots=[];
    const direct=shotAt(b,u,target,detail,skills);
    if(direct)shots.push(direct);
    if(detail && !pinned(u) && !(foe.side!==attackingSide(b) && distance(foe,b.map.objective)===0)){
      for(const p of reachableTiles(b,u)){
        if(distance(p,target)>(skills?.length?5:4))continue;
        const {board,unit}=movedBoard(b,u,p);
        const shot=shotAt(board,unit,target,detail,skills);
        if(shot)shots.push(shot);
      }
    }
    if(shots.length){
      for(const s of shots)area=Math.max(area,s.area);
      groups.push(shots.sort((a,b)=>b.loss-a.loss));
    }
  }
  const shots=distinctShots(groups);
  return {loss:shots.reduce((n,s)=>n+s.loss,0),count:shots.length,area,shots};
}

// A location alone is not a reinforcement. The unit must still have a legal
// way to reach or cover the push on its assigned front, including firing lanes.
export function reinforcements(b,team,threat,except,gateById) {
  const groups=[];
  for(const u of team){
    if(u.id===except.id || !canAct(u) || gateById && gateById[u.id]!==gateById[except.id])continue;
    if(distance(u,threat)>battleMovementBudget(b,u)+4)continue;
    const options=[];
    if(canAttack(b,u,threat))options.push({cell:key(u),unitId:u.id,loss:strikePlan(b,u,threat).hit.losses});
    if(u.side===attackingSide(b)||distance(u,b.map.objective)>0){
      for(const p of reachableTiles(b,u)){
        if(distance(p,threat)>4)continue;
        const {board,unit}=movedBoard(b,u,p);
        if(canAttack(board,unit,threat))options.push({cell:key(p),unitId:u.id,loss:strikePlan(board,unit,threat).hit.losses});
      }
    }
    if(options.length)groups.push(options.sort((a,b)=>b.loss-a.loss));
  }
  return distinctShots(groups);
}
