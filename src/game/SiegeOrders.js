import {
  actionBlocked, alive, battleMovementBudget, canAct, canAttack, distance,
  reachableTiles, riverStance, skillDamage, skillRecipients, skillSuccessChance, skillStatus, tacticHit,
  terrainCombatModifiers, tileAt, BATTLE_SKILLS
} from './BattleCore.js';
import { attackScore, bestSkill } from './BattleActionScores.js';
import { strikePlan } from './StrikePlan.js';
import { assaultLeader } from './SiegeTactics.js';
import { commandTier, rearRank } from './SiegeCommand.js';
import { attackingSide, siteScore } from './FieldTactics.js';
import { passDestination, resolveValue } from './BattleArts.js';
import { siegeMarchField } from './SiegeMarch.js';
import {
  costAt, defenderSide, foodTurns, fraction, inCourt, incomingFire, liveTeam,
  movedBoard, reinforcements, routeField, survey
} from './SiegeIntel.js';

const nearest=(p,team)=>Math.min(...team.map(u=>distance(u,p)));
const byRange=(p,team)=>[...team].sort((a,c)=>distance(p,a)-distance(p,c));
const progress=(field,from,to)=>{
  const change=costAt(field,from)-costAt(field,to);
  return Number.isFinite(change)?change:0;
};

export function deploymentOrder(b,team,foes) {
  const attacking=team[0]?.side===attackingSide(b);
  const core=b.map.objective;
  const empty=!b.units.some(u=>alive(u)&&distance(u,core)===0);
  const rank=u=>{
    if(!canAct(u))return -1e5;
    if(empty && distance(u,core)<battleMovementBudget(b,u) &&
        reachableTiles(b,u).some(p=>distance(p,core)===0))return 1e5+u.troops;
    if(u.moved)return 8000;
    if(attacking && assaultLeader(b,u))return -500;
    if(!attacking && fraction(u)<.4 && distance(u,core)>0 && nearest(u,foes)<=4)return 650;
    const direct=foes.filter(v=>distance(u,v)<=4&&canAttack(b,u,v));
    const finishing=direct.some(v=>strikePlan(b,u,v).hit.losses>=v.troops);
    return (finishing?540:direct.length?150:0)+(resolveValue(u)===100?65:0)+
      (direct.length&&rearRank(u)?40:0)-Math.min(40,attacking?distance(u,core):nearest(u,foes));
  };
  const weights=new Map(team.map(u=>[u,rank(u)]));
  return [...team].sort((a,c)=>weights.get(c)-weights.get(a));
}

// A landing column needs a beachhead before its faster ships press inland.
// Compare the column's original trip and the current unit's distance to
// each friendly landing. Never rally at another column's beach.
function landingField(b,u,team,foes,tier,urgent) {
  if(!survey(b.map).landing || urgent || !tier || inCourt(b.map,u))return null;
  // A wading unit still needs its nearest exit, even if the ships have
  // gathered at the other landing. It must never turn round in the surf.
  if(riverStance(u,tileAt(b,u.x,u.y))==='wading' || foes.length===1 ||
    team.reduce((n,v)=>n+v.troops,0)>foes.reduce((n,v)=>n+v.troops,0)*1.3)return null;
  const id=u.originCityId??b.fromId;
  const road=b.map.fronts.find(f=>f.sourceId===id);
  const start=b.map.deployments.find(d=>d.sourceId===id);
  if(!road || !start || u.y<road.y || nearest(u,foes)<=3)return null;
  const column=team.filter(a=>(a.originCityId??b.fromId)===id);
  const foot=column.filter(a=>riverStance(a,'river')==='wading'&&!actionBlocked(a));
  const sailing=foot.filter(a=>riverStance(a,tileAt(b,a.x,a.y))==='wading').length;
  const rush=u.side==='player' && b.tactic==='charge';
  if(!sailing || column.some(a=>inCourt(b.map,a) || nearest(a,foes)<=2))return null;
  // A unit ashore on the far side of the inlet cannot cover this ship.
  const escort=column.filter(a=>a!==u && !actionBlocked(a) && a.y<=u.y+2 && distance(u,a)<=4 &&
    !riverStance(a,tileAt(b,a.x,a.y)) &&
    (distance(u,a)<=1 || costAt(routeField(b,a,u),a)<=battleMovementBudget(b,a)+1));
  const ready=rush ? sailing<=foot.length*.75 : escort.length && sailing<=foot.length*.4;
  if(ready || escort.length>=2)return null;
  const origin=start.spawns[0];
  let goal,score=Infinity;
  for(const [,x,y] of b.map.routes){
    if(x<road.x || x>=road.x+road.width || y<road.y)continue;
    const point={x,y};
    const routeCost=foot.reduce((sum,a)=>sum+costAt(routeField(b,a,point),origin)+
      costAt(routeField(b,a,b.map.objective),point)*.5,0);
    const cost=routeCost/foot.length + costAt(routeField(b,u,point),u)*.6;
    if(cost<score){goal=point;score=cost;}
  }
  if(!goal || u.y<goal.y-1 || nearest(goal,foes)<=3)return null;
  // Never wait on a blocked beach with no time left for the inland march.
  const remaining=Math.min(b.turnLimit-b.turn,foodTurns(b,u.side,team));
  const inland=costAt(routeField(b,u,b.map.objective),goal)/Math.max(1,battleMovementBudget(b,u)-1);
  if(remaining<=Math.ceil(inland)+5 || b.turn>Math.min(9,Math.max(4,origin.y-goal.y+1)))return null;
  return routeField(b,u,goal);
}

// A free or lightly held parallel gate can be worth a short detour. Keep
// the vanguard in contact, and release the rear of a real traffic jam.
function assaultField(b,u,team,foes,tier) {
  const core=b.map.objective;
  const base=routeField(b,u,core);
  const ordinary=siegeMarchField(b,u,base);
  const {gates}=survey(b.map);
  if(!tier||gates.length===1||inCourt(b.map,u)||nearest(u,gates)<=1||
    foes.some(v=>distance(u,v)<=3&&canAttack(b,u,v)))return ordinary;
  const column=team.filter(a=>a.originCityId===u.originCityId);
  const escort=column.filter(a=>a!==u && !assaultLeader(b,a));
  const lead=assaultLeader(b,u)&&escort.length && b.turn<b.turnLimit-2;
  const breached=column.filter(a=>inCourt(b.map,a));
  const candidates=gates.map(g=>{
    const field=routeField(b,u,g);
    const travel=costAt(field,u)+costAt(base,g);
    const friends=column.filter(a=>a!==u && distance(a,g)<=2).length;
    const guards=foes.filter(a=>distance(a,g)<=2 && !actionBlocked(a));
    const held=guards.some(a=>!distance(a,g));
    const danger=guards.reduce((n,a)=>n+Math.min(1.5,a.troops/u.troops),0);
    const tower=b.tactics?.sites.some(s=>s.kind==='tower'&&!s.broken&&distance(s,g)<=2);
    const wait=Math.max(0,friends-3);
    const rush=friends>0 && friends<=3 && !breached.length;
    const columnCost=column.reduce((sum,v)=>sum+costAt(routeField(b,v,g),v)+
      costAt(routeField(b,v,core),g),0)/column.length;
    const cost=(travel+columnCost)*.5+Math.min(8,danger*2.8+(held?1.7:0)+wait+(tower ? 0.8:0))-
      (rush?(lead?5:3):0)-(breached.some(a=>distance(a,g)<=4)?5:0);
    return {g,field,travel,cost};
  }).sort((a,c)=>a.cost-c.cost);
  const best=candidates[0];
  if(best.travel>costAt(base,u)+6 || candidates[1].cost-best.cost<.7)return ordinary;
  // Do not lead a whole column back out through another gate after a breach.
  return costAt(base,u)>costAt(base,best.g) && (ordinary===base||lead||nearest(u,gates)>4)?best.field:ordinary;
}

function defendPlan(b,u,team,foes,tier) {
  const c=b.command,core=b.map.objective;
  const {gates}=survey(b.map);
  const gate=gates[c.posts[u.id]??c.main];
  const guard=team.find(v=>distance(v,core)===0);
  const intruders=foes.filter(v=>inCourt(b.map,v));
  const nearestCore=nearest(core,foes);
  const screen=team.filter(a=>a!==guard && distance(a,gate)<distance(u,gate));
  const covering=tier<2 && screen.length>=(tier===0?2:3) && !c.urgent;
  const recall=!guard || intruders.length>0 || nearestCore<=3 || team.length<=3 || c.band===0 || covering;
  const relief=gate.index===c.main;
  const front=byRange(gate,foes)[0];
  const near=distance(gate,front);
  const short=c.urgent && !intruders.length && !!guard && u!==guard;
  const depth=u.side==='player' ? b.tactic==='guard'?1:b.tactic==='charge'?4:2 : 2;
  const reach=short?Infinity:recall?3:depth+(c.band===3?2:0);
  const home=routeField(b,u,core), approach=routeField(b,u,gate);
  const covered=team.some(v=>v!==u && distance(v,gate)===0 && !actionBlocked(v));
  const pressure=near<=(tier===0?1:tier===1?3:battleMovementBudget(b,front)+1);
  const wounded=fraction(u)<(tier ? 0.4:.2) || tier>=2 && fraction(u)<.7 && rearRank(u) && nearest(u,foes)<=2;
  const healing=b.tactics?.sites.find(s=>!s.broken&&s.kind==='camp'&&distance(u,s)<=4);
  const goal=short?byRange(u,foes)[0]:recall||wounded?core:gate;
  const field=goal===core?home:goal===gate?approach:routeField(b,u,goal);
  return {gate,guard,recall,short,reach,front,home,covered,pressure,wounded,relief,healing,field,covering,
    hold:!!guard&&!short&&!recall&&!pressure&&!wounded&&nearest(u,foes)>(tier===0?2:tier===1?3:6)&&
      (c.changed!==b.turn || !relief) && (inCourt(b.map,u)||distance(u,gate)===0||
        b.turn<=(b.map.watchTurns??2))};
}

// A shared priority, recalculated after each actual order. A target which has
// already fallen, or a rescuing unit which has acted, cannot count twice.
function priorities(b,u,team,foes,tier,defending) {
  const values=new Map();
  if(!tier)return values;
  const core=b.map.objective;
  const close=foes.filter(v=>distance(u,v)<=battleMovementBudget(b,u)+4);
  for(const v of close){
    const alone=!foes.some(a=>a!==v&&distance(a,v)<=2&&!actionBlocked(a));
    const near=distance(v,core);
    let value=(1-fraction(v))*70+(alone?36:0);
    if(defending && (near<=3 || inCourt(b.map,v)))value+=65+Math.max(0,4-near)*20;
    if(!defending && !near)value+=105;
    if(!defending && tileAt(b,v.x,v.y)==='gate')value+=44;
    if(tier>=2 && (alone || fraction(v)<.7 || assaultLeader(b,v)) && distance(u,v)<=5){
      const aid=reinforcements(b,team,v,u,defending?b.command.posts:null);
      const follow=aid.reduce((sum,a)=>sum+a.loss,0);
      if(follow)value+=Math.min(80,100*follow/v.troops);
      if(follow>=v.troops*.62)value+=60;
    }
    values.set(v.id,value);
  }
  return values;
}

function bestAction(b,u,foes,values,tier,defending,considerSkills=true) {
  let best=null;
  const bonus=(v,loss)=>{
    if(!loss)return 0;
    const kill=loss>=v.troops;
    const lead=defending && assaultLeader(b,v);
    const pursuit=lead&&!kill&&tier<2?Math.min(340,loss*1.3)*(tier===0?1:.45):0;
    return (values.get(v.id)||0)*Math.min(1,loss*7/v.troops)+(kill&&tier?120:0)-pursuit;
  };
  for(const enemy of foes){
    if(distance(u,enemy)>4 || !canAttack(b,u,enemy))continue;
    const strike=strikePlan(b,u,enemy);
    const loss=strike.hit.losses;
    const score=attackScore(b,u,enemy,strike)+bonus(enemy,loss);
    if(!best||score>best.score)best={type:'attack',unitId:u.id,targetId:enemy.id,score};
  }
  if(considerSkills && !u.status?.silence && (u.mp||resolveValue(u)===100)){
    const skill=bestSkill(b,u,{autoBattle:u.side==='player'||tier>=2,targetValue:bonus});
    if(skill&&(!best||skill.score>best.score))best=skill;
  }
  return best;
}

function defensePosition(b,from,u,d,team,foes,act,tier) {
  const c=b.command;
  const core=b.map.objective;
  const {gate,field,guard,reach,healing}=d;
  const atGate=!distance(u,gate);
  const g=costAt(field,u);
  const step=progress(field,from,u);
  const backing=progress(d.home,from,u);
  const outside=!inCourt(b.map,u)&&!atGate;
  const closing=distance(u,core);
  const lone=team.every(a=>a.id===u.id||distance(a,u)>2||actionBlocked(a));
  const moved=from!==u;
  const shot=act && foes.some(v=>v.id===act.targetId);
  if(!moved && d.hold)return 90;
  if(moved&&!d.short){
    if(!guard && backing<=0 && !shot)return -Infinity;
    if(d.recall && closing>reach && backing<=0 && !shot)return -Infinity;
    if(!d.recall && outside && g>reach && step<=0)return -Infinity;
    if(!d.recall && outside && !act && !d.wounded && step<=0)return -Infinity;
    // Do not chase a bait unit out of the gate with the entire reserve.
    if(outside && lone && distance(u,gate)>1 && !d.recall)return -Infinity;
    if(atGate && (c.rotation===b.turn || (c.band<2||tier===0)&&c.rotation>0 || d.wounded) && !d.short)return -Infinity;
  }
  let score=step*(d.short?32:d.recall?36:17);
  if(!d.short){
    if(!guard)score+=backing*110;
    if(d.covering && closing>3 && backing<=0)score-=150;
    if(d.recall && g>2)score-=Math.min(12,g-2)*26;
    if(!d.recall && !d.wounded){
      const depth=d.covered?(rearRank(u)?1:2):rearRank(u)&&team.length>=3?1:0;
      score-=Math.min(7,Math.abs(g-depth))*12;
      if(atGate && !rearRank(u))score+=d.pressure?78:42;
      if(atGate && rearRank(u) && team.length>=3)score-=95;
      if(!moved && atGate)score+=40;
      if(outside)score-=lone?135:tier?35:0;
      if(!tier && !moved && !atGate && inCourt(b.map,u) && !d.pressure)score+=90;
      if(!d.pressure&&!d.relief&&moved)score-=55;
    }
    if(d.wounded){
      if(healing&&distance(u,healing)<=2)score+=95;
      if(outside||atGate)score-=fraction(u)<.2?160:75;
      if(inCourt(b.map,u)&&!lone)score+=40;
    }
    if(lone&&shot&&outside)score-=tier?130:75;
    if(!lone && nearest(u,foes)<=5)score+=22;
    if(!moved)score+=12;
  }
  return score;
}

function assaultPosition(b,from,u,field,team,foes,urgent,leader) {
  const step=progress(field,from,u);
  const close=nearest(u,foes);
  const core=b.map.objective;
  const site=b.tactics?.sites[0];
  const engaged=close<=4;
  const tactic=u.side==='player'?b.tactic:'steady';
  const weight=urgent?48:tactic==='charge'?36:tactic==='guard'?19:29;
  let score=step*weight+3*(distance(from,core)-distance(u,core));
  if(site && !site.broken && !distance(u,site) && step>=-1)
    score+=site.kind==='camp'?95:site.kind==='tower'?65:25;
  if(inCourt(b.map,u)&&!inCourt(b.map,from))score+=75;
  if(survey(b.map).landing){
    const stance=riverStance(u,tileAt(b,u.x,u.y));
    const previous=riverStance(from,tileAt(b,from.x,from.y));
    if(!stance && previous==='wading' && step>=-1)score+=engaged?185:48;
    if(stance==='wading' && engaged && !urgent)score-=previous?95:175;
    if(stance==='aboard' && engaged)score+=60;
  }
  if(engaged){
    const allies=team.filter(a=>a.id!==u.id&&distance(u,a)<=3&&!actionBlocked(a));
    if(allies.length)score+=Math.min(2,allies.length)*13;
    if(leader && !urgent && foes.length>1 && !inCourt(b.map,u)){
      if(!allies.length)score-=95;
      if(close<3)score-=(3-close)*21;
      if(!allies.some(a=>distance(a,core)<=distance(u,core)))score-=60;
    }
    if(from!==u && u.armsType==='弓兵' && tileAt(b,u.x,u.y)==='gate' && allies.length)score-=60;
  }
  return score;
}

// Project only public effects that are certain. This never executes the
// action, looks at a random stream, or advances the other side's controller.
function projectedReply(b,u,action) {
  const target=b.units.find(v=>v.id===action?.targetId);
  if(!target)return b;
  const changes=new Map();
  const lose=(v,hit,status=v.status)=>changes.set(v.id,{...v,troops:v.troops-hit.losses,status,
    ...(hit.escaped?{shadowUsed:true}:{})});
  if(action.type==='attack'){
    const plan=strikePlan(b,u,target);
    lose(target,plan.hit);
    for(const h of plan.secondary)lose(changes.get(h.unit.id)??h.unit,h);
  }else if(target.side!==u.side && skillSuccessChance(u,target,action.skillId)===1){
    const id=action.skillId,s=BATTLE_SKILLS[id];
    for(const v of skillRecipients(b,u,id,target)){
      const damage=skillDamage(b,u,v,id);
      lose(v,tacticHit(v,s,damage),skillStatus(v,id,u));
    }
    if(id==='dragonPass')changes.set(u.id,{...u,...passDestination(u,target)});
  }
  return {...b,units:b.units.map(v=>changes.get(v.id)||v)};
}

// A large area hit isn't necessarily decisive. A second live commander can
// keep a joint siege going even after the first has fallen.
function winsNow(b,u,action,foes,defending) {
  if(!action || !defending && foes.length>1 && !BATTLE_SKILLS[action.skillId]?.area)return false;
  const leaders=defending?foes.filter(v=>assaultLeader(b,v)):foes;
  if(!leaders.length || !leaders.some(v=>v.id===action.targetId))return false;
  if(leaders.length>1 && action.type==='skill' && !BATTLE_SKILLS[action.skillId].area)return false;
  const after=projectedReply(b,u,action);
  return !after.units.some(v=>v.side!==u.side && alive(v) && (!defending||assaultLeader(b,v)));
}

function riskScore(choice,ctx) {
  const {board,unit,action}=choice;
  const {defending,leader,tier,urgent,team,foes,defense,origin}=ctx;
  const projected=tier>=3||leader||!defending && tier>=2;
  const after=projected?projectedReply(board,unit,action):board;
  const target=projected?after.units.find(v=>v.id===unit.id):unit;
  const threats=projected?liveTeam(after,foes[0].side):foes;
  const detail=tier>=2?2:tier;
  const risk=incomingFire(after,target,threats,detail);
  const close=nearest(target,threats);
  const caught=risk.loss>=target.troops;
  const lonely=team.every(v=>v.id===unit.id||actionBlocked(v)||distance(v,target)>2);
  const moved=origin!==unit;
  const offensive=action&&foes.some(v=>v.id===action.targetId);
  if(!threats.length)return 0;
  const areaRisk=risk.area>=3?Math.min(300,unit.troops*.16)*(risk.area-2):0;
  let cost=areaRisk;
  if(defending){
    const outside=!inCourt(board.map,target)&&distance(target,defense.gate)>0;
    const retreat=fraction(unit)<.2 && team.length>1;
    const forced=defense.short||!defense.guard;
    const multi=risk.count>=2;
    if(moved && !forced && outside && multi && risk.loss>=unit.troops*.6)cost+=unit.troops;
    if(moved && !forced && outside && risk.count && lonely)cost+=unit.troops*.4;
    if(moved && !forced && outside && offensive && risk.count && !lonely && tier){
      const foe=threats.find(v=>v.id===action.targetId);
      const support=foe && reinforcements(after,team,foe,unit,board.command.posts);
      if(!support?.length && multi)cost+=Math.min(360,unit.troops*.24);
      if(support?.length && board.command.band===3 && risk.count<=support.length+1)cost-=65;
    }
    const danger=retreat||defense.wounded ? 0.85:outside ? 0.6:.3;
    cost+=Math.min(unit.troops,risk.loss)*(forced ? 0.13:danger);
    if(caught && !forced && (outside || tier>0 && retreat))cost+=unit.troops*.35+125;
    if(defense.wounded && moved && close<=1 && !offensive)cost+=60;
  }else{
    const aggressive=urgent || threats.length===1 || team.length>threats.length*1.5;
    if(leader){
      cost+=risk.loss*(aggressive ? 0.06:risk.count===1&&fraction(unit)>.5 ? 0.18:.45);
      if(caught)cost+=unit.troops+1200;
      if(risk.count>=2 && !urgent)cost+=80;
      // A commander who barely survives a volley may have no legal way out
      // next turn. Leave a margin while an escort can still finish the siege.
      if(tier>=2 && !caught && !urgent && risk.loss>=unit.troops*.6)
        cost+=Math.min(320,Math.max(240,unit.troops*.4+75));
    }else{
      const guard=unit.side==='player'&&board.tactic==='guard';
      const charge=unit.side==='player'&&board.tactic==='charge';
      cost+=Math.min(risk.loss,unit.troops)*(guard ? 0.4:charge||aggressive ? 0.055:offensive ? 0.13:.18);
      if(caught&&!urgent&&moved&&!offensive)cost+=150;
    }
  }
  return cost;
}

// Both controllers use this order. Movement is always one of reachableTiles;
// executing it consumes no follow-up until the model has rechecked the action.
export function siegeOrder(b,u,foes) {
  const team=liveTeam(b,u.side);
  const tier=commandTier(b,u.side);
  const defending=u.side===defenderSide(b);
  const core=b.map.objective;
  const holds=defending&&distance(u,core)===0;
  const moves=holds?[]:reachableTiles(b,u);
  const win=moves.find(p=>distance(p,core)===0);
  if(win)return {type:'move',unitId:u.id,...win};
  const defense=defending?defendPlan(b,u,team,foes,tier):null;
  const days=Math.min(b.turnLimit-b.turn,foodTurns(b,u.side,team));
  const urgent=defending?defense.short:days<=3;
  const beach=!defending && landingField(b,u,team,foes,tier,urgent);
  const field=defending?defense.field:beach||assaultField(b,u,team,foes,tier);
  const leader=!defending && assaultLeader(b,u) && !urgent && b.buildRules===1 &&
    !team.some(a=>a!==u&&assaultLeader(b,a)) && team.length>1 &&
    (fraction(u)>=.25 || team.reduce((n,v)=>n+2*v.troops-v.initialTroops,0)>=0 ||
     team.reduce((n,v)=>n+(v===u?0:v.troops),0)>foes.reduce((n,v)=>n+v.troops,0)*1.4);
  const ctx={team,foes,origin:u,tier,leader,defending,defense,urgent};
  const values=priorities(b,u,team,foes,tier,defending);
  const wait={type:'wait',unitId:u.id};
  const choices=[];
  const near=nearest(u,foes);
  const aid=team.some(v=>fraction(v)<.9 || actionBlocked(v));
  const skills=aid||near<=battleMovementBudget(b,u)+7||resolveValue(u)===100;
  const anticipate=!defending || tier>=2 || resolveValue(u)===100 ||
    aid && u.armsType!=='弓兵' && rearRank(u);
  const frozen=defense?.hold && (!aid || tier<2) && resolveValue(u)<100;
  if(frozen)return bestAction(b,u,foes,values,tier,defending)||wait;
  for(const p of [u,...moves]){
    const {board,unit}=movedBoard(b,u,p);
    // The first two tiers pick a defensive march by the line and ordinary
    // reach. They can still cast after arriving. Reinforcement and a visible
    // signature opportunity can justify leaving the line at every level.
    const action=skills?bestAction(board,unit,foes,values,tier,defending,anticipate||p===u):null;
    if(!moves.length)return action||wait;
    if(winsNow(board,unit,action,foes,defending))
      return p===u?action:{type:'move',unitId:u.id,...p,follow:action};
    const site=siteScore(board,unit,unit);
    const cover=terrainCombatModifiers(unit,tileAt(b,p.x,p.y),b).defensePercent;
    const terrain=site+cover*(near<=6 ? 0.4:.1);
    const position=defending?defensePosition(b,u,unit,defense,team,foes,action,tier):
      assaultPosition(b,u,unit,field,team,foes,urgent,leader);
    if(!Number.isFinite(position))continue;
    if(!defending && p===u && action && !leader && assaultLeader(b,u) && fraction(u)<.25)return action;
    const holdBonus=p===u && action && !defending?12:0;
    const commit=!defending && action && !(leader&&fraction(u)<.4) ? 85 : 0;
    const tooFar=beach && p!==u && nearest(unit,foes)<=3 && !team.some(v=>
      v!==u&&!actionBlocked(v)&&distance(v,unit)<=3);
    const score=(action?.score||0)+terrain+position+holdBonus+commit-(p===u?0:p.cost*1.25)-
      (tooFar?Math.min(600,u.troops*.5):0);
    choices.push({point:p,board,unit,action,score});
  }
  choices.sort((a,c)=>c.score-a.score);
  // Bound expensive counterplay by candidate count, never by elapsed time.
  // Include holding and a retreat among the finalists even at a crowded gate.
  const hold=choices.find(a=>a.point===u);
  const top=choices.slice(0,tier>=3||leader?3:tier===0?1:2);
  if(!top.includes(hold))top.push(hold);
  if(leader||defense?.wounded){
    const escape=choices.reduce((a,v)=>nearest(a.unit,foes)>=nearest(v.unit,foes)?a:v);
    if(!top.includes(escape))top.push(escape);
  }
  const review=near<=battleMovementBudget(b,u)+8 &&
    (defending||leader||tier>=3||near<=6||foes.some(v=>resolveValue(v)===100));
  if(review){
    for(const choice of top)choice.score-=riskScore(choice,ctx);
    top.sort((a,c)=>c.score-a.score);
  }
  const best=top[0];
  if(best.point===u)return best.action||wait;
  const follow=defending && tier<2 ? bestAction(best.board,best.unit,foes,values,tier,true) : best.action;
  return {type:'move',unitId:u.id,...best.point,follow};
}
