import {GameModel} from '../../src/game/GameModel.js';
import {createBattleRun} from '../../src/game/BattleSimulation.js';
import {alive,distance,attackError,riverStance,tileAt,distanceField,reachableTiles,movementCostKey} from '../../src/game/BattleCore.js';
import {campaignFronts} from '../../src/game/BattleFronts.js';
import {CITY_POSITIONS} from '../../src/game/MapData.js';

const cities=Object.keys(CITY_POSITIONS);
export const routes=cities.flatMap(to=>Object.keys(campaignFronts[to].roads).map(from=>({from,to})));
export const pairs=cities.flatMap(to=>{
  const list=Object.keys(campaignFronts[to].roads);
  return list.flatMap((from,i)=>list.slice(i+1).map(flank=>({from,to,flank})));
});
const names={步:'步兵',骑:'骑兵',弓:'弓兵',水:'水军',极:'极兵',玄:'玄兵'};
// A common infantry commander / core guard isolates the composition of the five other slots.
export const rosters={均:'步步弓骑弓骑',步:'步步弓步步骑',骑:'步骑弓骑骑骑',弓:'步弓弓骑弓弓',水:'步水弓水水骑',极:'步极弓极极骑',玄:'步玄弓玄玄骑'};
function muster(name,owner,roster,troops,n,level,ability){
  const order=rosters[roster]??(/^单[水极玄]$/.test(roster)?'步'+roster[1]+'弓骑弓骑':null);
  if(!order)throw new Error('未知阵容 '+roster);
  const id=cities.indexOf(name);
  const generals=Array.from({length:n},(_,i)=>({
    id:id+'-'+i,name:owner+i+'号',cityId:id,owner,status:'active',armsType:names[order[i%6]],
    force:ability,intelligence:ability,leadership:80,level,troops,experience:0,equipment:[]
  }));
  return {name,id,owner,generals,food:2500,troops:0};
}
export function fixture({from,to,flank,mode='attack',att='均',def='均',seed=17,at=1000,dt=1000,n=6,level=4,ability=80,
  difficulty='standard',columnSize=flank?4:n,guardSize=flank?8:n,prepare,recommend=true}){
  const game=Object.create(GameModel.prototype);
  const source=muster(from,'攻',att,at,columnSize,level,ability);
  const target=muster(to,'守',def,dt,guardSize,level,ability);
  const armies=[source];
  if(flank)armies.push(muster(flank,mode==='defend'?'盟':'攻',att,at,columnSize,level,ability));
  prepare?.(armies,target);
  game.state={ruleset:'baye2',difficulty,cities:[...armies,target],orders:[],goods:[],player:mode==='attack'?'攻':'守'};
  game.roll=()=>seed;
  if(mode==='attack'){
    game.openJointAttackBattle(target,armies.map(source=>({source,attackers:source.generals})),2500,0);
  }else{
    // Two real enemy contingents open a combined deployment for the player.
    const columns=flank?armies.map(source=>({source,attackers:source.generals,
      order:{owner:source.owner,cargo:{food:1250,money:0}}})):null;
    game.startDefenseBattle(source,target,source.generals,2500,columns);
    if(game.battle.command)game.battle.deployment.recommend=recommend;
    game.deployDefenders(target.generals.map(g=>g.id));
  }
  const b=game.battle;
  b.weather=b.forecast='晴';
  b.rngState=seed;
  return game;
}

// Only the settlement of the synthetic campaign is intercepted. All movement,
// attacks, counters, weather, promotions, food and victory checks run in GameModel.
export function simulate(options,trace){
  const game=fixture(options), b=game.battle, map=b.map;
  const side=b.mode==='attack'?'player':'enemy';
  const attackers=b.units.filter(u=>u.side===side), defenders=b.units.filter(u=>u.side!==side);
  const gates=[];
  const court=campaignFronts[options.to].court;
  const offset=map.court?.x??0;
  for(const [y,row] of court.entries())for(const {index:x} of row.matchAll(/\+/g)){
    if(y===court.length-2||x===0||x===row.length-1)gates.push({x:x+offset,y});
  }
  if(!gates.length)throw Error(map.name+'缺外门');
  const inside=u=>u.y<court.length-2&&u.x>offset&&u.x<offset+court[0].length-1;
  const outerCount=gates.length;
  map.tiles.forEach((row,y)=>row.forEach((tile,x)=>{
    if(tile==='gate'&&!gates.some(g=>g.x===x&&g.y===y))gates.push({x,y});
  }));
  const queue=new Map(), peak=new Map();
  let reach=0,enter=0,stall=0,blocked=0,win,reason,firstHit=0;
  let last=new Map(attackers.map(u=>[u.id,[u.x,u.y]]));
  const fighting=new Set();
  // Observe the board while this unit can still move. Counterfactual movement
  // removes friendlies only, leaving terrain, enemy control and skills intact.
  const fields=new Map(), obstructed=new Set(), streaks=new Map();
  let jam=0, innerJam=0, fieldJam=0;
  function checkProgress(unit){
    if(!unit || unit.side!==side || unit.moved ||
        !gates.some(g=>distance(unit,g)<=2) || unit.status?.bind || unit.status?.dread) return;
    const key=movementCostKey(unit);
    if(!fields.has(key))fields.set(key,distanceField(b,unit,map.objective));
    const cost=p=>fields.get(key).get(p.x+','+p.y)??Infinity;
    const closer=p=>cost(p)<cost(unit);
    if(reachableTiles(b,unit).some(closer))return;
    const alone={...b,units:b.units.filter(u=>u===unit||u.side!==side)};
    if(reachableTiles(alone,unit).some(closer))obstructed.add(unit.id);
  }
  if(b.mode==='attack'){
    const wait=game.battleWait;
    game.battleWait=function(id){checkProgress(attackers.find(u=>u.id===id));return wait.call(this,id);};
  }else{
    const move=game.moveEnemy;
    game.moveEnemy=function(battle,unit,...args){
      checkProgress(unit);
      return move.call(this,battle,unit,...args);
    };
  }
  let wadingLoss=0, aboardLoss=0;
  const apply=game.applyTroopDamage;
  game.applyTroopDamage=function(unit, hit) {
    if(unit.side===side){
      const stance=riverStance(unit,tileAt(b,unit.x,unit.y));
      if(stance==='wading') wadingLoss+=hit.losses;
      if(stance==='aboard') aboardLoss+=hit.losses;
    }
    return apply.call(this,unit,hit);
  };
  for(const name of ['battleAttack','battleSkillForSide']){
    const act=game[name];
    game[name]=function(...args){
      const who=name==='battleAttack'?args[0]:b.units.find(u=>u.id===args[0]);
      if(who?.side===side)fighting.add(who.id);
      return act.apply(this,args);
    };
  }
  function measure(day) {
    const living=attackers.filter(alive);
    if(!firstHit&&b.units.some(u=>u.troops<u.initialTroops))firstHit=day;
    if(!enter&&living.some(inside))enter=day;
    for(const [i,gate] of gates.entries()){
      const outer=i<outerCount;
      const near=living.filter(u=>(!outer||!inside(u))&&distance(u,gate)<=2);
      if(outer&&!reach&&(near.length||enter))reach=day;
      const waiting=near.filter(u=>{
        const prev=last.get(u.id);
        return prev&&u.x===prev[0]&&u.y===prev[1]&&!fighting.has(u.id)&&
          !u.status?.bind&&!u.status?.confusion&&!u.status?.stone&&
          !defenders.some(d=>alive(d)&&!attackError(b,u,d,{ignoreAction:true}));
      });
      // A fight at a gate is not a jam. Count only a stationary rear rank
      // with an ally ahead at the same gate and no normal attack available.
      const rear=waiting.filter(u=>near.some(v=>v!==u&&distance(v,gate)<distance(u,gate)));
      const stuck=rear.length>0;
      for(const u of rear)if(obstructed.has(u.id)){
        const key=i+'-'+u.id, previous=streaks.get(key);
        const length=previous?.day===day-1?previous.length+1:1;
        streaks.set(key,{day,length});
        if(outer)jam=Math.max(jam,length);
        else if(gate.y<court.length)innerJam=Math.max(innerJam,length);
        else fieldJam=Math.max(fieldJam,length);
      }
      if(!outer)continue;
      queue.set(i,stuck?(queue.get(i)||0)+1:0);
      peak.set(i,Math.max(peak.get(i)||0,near.length));
      if(stuck)blocked++;
      stall=Math.max(stall,queue.get(i));
    }
    trace?.(day,b,queue);
    fighting.clear(); obstructed.clear();
    last=new Map(living.map(u=>[u.id,[u.x,u.y]]));
  }
  game.finishBattle=(winner,why)=>{win=+(side===winner);reason=why;game.state.battle=null;return true;};
  const run=createBattleRun(game);
  while(!run.finished){
    const day=b.turn;
    run.step();
    if(run.finished||b.turn!==day)measure(day);
  }
  const end=reason.includes('坚守')?'时限':reason.includes('主将')?'主将':reason.includes('核心')?'夺城':reason.includes('粮')?'断粮':'全歼';
  const strength=units=>units.filter(alive).reduce((s,u)=>s+u.troops,0);
  return {...options,win,end,wadingLoss,aboardLoss,days:b.turn,reach,enter,firstHit,stall,jam,innerJam,fieldJam,blocked,peak:Math.max(...peak.values()),
    attackLeft:strength(attackers),defenseLeft:strength(defenders)};
}
