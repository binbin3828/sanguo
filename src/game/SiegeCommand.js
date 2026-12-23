import {
  actionBlocked, alive, battleMovementBudget, BATTLE_SKILLS, canAct, canAttack, distance,
  reachableTiles, skillLearningPath, tileAt
} from './BattleCore.js';
import { attackingSide, highlight } from './FieldTactics.js';
import { difficultyOf, validDifficulty } from './Difficulty.js';
import { fixedReedRanks, isSiege } from './SiegeScene.js';
import { gateHouses } from './TerrainKinds.js';
import {
  arrival, costAt, defenderSide, forceRatio, fraction, incomingFire, inCourt, key,
  liveTeam, readyNext, routeField, shortRations, survey
} from './SiegeIntel.js';

const tiers={novice:0,standard:1,veteran:2,expert:3};
export const commanded = b => b?.command?.version===1 && b.buildRules===1 && isSiege(b.map) && !!b.map.court;
// Automatic player orders never get less capable on an easier campaign.
export const commandTier = (b,side) => side==='player'&&!b.rival ? 2 : tiers[b.command.difficulty];
const band = ratio => ratio<.6?0:ratio<.9?1:ratio<1.2?2:3;
const closeToGate = (u,gate) => distance(u,gate)<=2;
const frontRank = u => u.troops*(u.branch==='shield'||u.branch==='pike'?1.3:1)*
  (rearRank(u) ? 0.55:1)*(u.leadership??70)/80;

export function rearRank(u) {
  if(['弓兵','玄兵'].includes(u.armsType) || u.fieldPath==='civil')return true;
  // Include specialty, trait and signature healers, not just a few named arts.
  for(const [id,level] of skillLearningPath(u)){
    const skill=BATTLE_SKILLS[id];
    if(level<=u.level && skill.target==='ally' && skill.power>0)return true;
  }
  return false;
}

// Sum pressure from the directions the columns can actually reach. A fast
// cavalry probe can draw the ordinary reserve; a veteran looks at the body
// following it and the cost of the remaining road to the shared objective.
export function approaches(b,attackers,tier) {
  const posts=survey(b.map).posts.map(g=>({...g,eta:Infinity,pressure:0,columns:new Map()}));
  for(const a of attackers){
    if(inCourt(b.map,a))continue;
    const u=readyNext(a);
    const near=posts.some(g=>distance(u,g)<=battleMovementBudget(b,u)+1);
    const moves=near?reachableTiles(b,u):undefined;
    const core=routeField(b,u,b.map.objective);
    const paths=posts.map(g=>{
      const eta=arrival(b,u,g,moves);
      const inside=costAt(core,g)/Math.max(1,battleMovementBudget(b,u)-1);
      return {g,eta,cost:eta+inside*(tier>=2 ? 0.55:.22)};
    });
    const min=Math.min(...paths.map(p=>p.cost));
    for(const {g,eta,cost} of paths){
      if(!Number.isFinite(cost))continue;
      g.eta=Math.min(g.eta,eta);
      const weight=(actionBlocked(u) ? 0.2:1)*u.troops/((1+eta)*(1+(cost-min)*2));
      g.pressure+=weight;
      const id=a.originCityId??b.fromId;
      g.columns.set(id,(g.columns.get(id)||0)+weight);
    }
  }
  return posts.sort((a,c)=>tier===0?a.eta-c.eta||c.pressure-a.pressure:
    tier===1?Math.floor(a.eta)-Math.floor(c.eta)||c.pressure-a.pressure:c.pressure-a.pressure);
}

function innerPost(b,u,gate,depth,used,attackers) {
  const {ground}=survey(b.map);
  const core=b.map.objective;
  const home=routeField(b,u,core), approach=routeField(b,u,gate);
  const limit=costAt(home,gate);
  const site=b.tactics?.sites[0];
  let best,score=Infinity;
  for(const p of ground){
    if(!inCourt(b.map,p)||used.has(key(p))||site&&distance(site,p)===0)continue;
    const d=costAt(home,p), steps=costAt(approach,p);
    if(!Number.isFinite(d+steps) || attackers.some(a=>distance(a,p)<3))continue;
    const detour=Math.max(0,d+steps-limit);
    const value=Math.abs(steps-depth)*3 + detour*1.2 +
      (tileAt(b,p.x,p.y)==='gate'?4:0) + (site?.kind==='camp'&&!site.broken&&distance(p,site)<=2?-1:0);
    if(value<score){score=value;best=p;}
  }
  return best;
}

function outsidePosts(b,gate,u,used,attackers) {
  if(b.map.offshore)return [];
  const {ground,crossings}=survey(b.map);
  const home=routeField(b,u,gate);
  const open=ground.filter(p=>p.y>=b.map.court.height-1 && p.y<=b.map.court.height+2 &&
    !used.has(key(p)) && costAt(home,p)<=4 && attackers.every(a=>distance(p,a)>4));
  // Cover a landing or the exit from a bridge or ford. Never fill the
  // water, the bridge itself, or the only pass with the whole detachment.
  const rank=p=>Math.abs(costAt(home,p)-3)-(crossings.some(q=>distance(q,p)===1)?2:0);
  return open.sort((a,c)=>rank(a)-rank(c));
}

function positions(b,guards,attackers,roads) {
  const {map,command:c}=b,core=map.objective;
  const used=new Set([key(core)]);
  const points=new Map([[guards[0],core]]);
  const available=guards.slice(1);
  const selected=(u,p,g)=>{
    if(!p || used.has(key(p)))return false;
    points.set(u,p);
    used.add(key(p));
    available.splice(available.indexOf(u),1);
    c.posts[u.id]=g.index;
    return true;
  };
  const bestFor=(g,value)=>[...available].sort((a,d)=>{
    const rating=u=>value(u)*(u.againstSourceId!=null&&g.columns.get(u.againstSourceId)>g.pressure*.5?1.35:1);
    return rating(d)-rating(a);
  })[0];
  const primary=roads[0];
  const full=guards.length>=4&&c.band>0;
  const tier=commandTier(b,guards[0].side);
  const second=roads[1]&&guards.length>=(b.attackSourceIds?5:6)&&c.band>=2&&tier>0;
  // Two adjoining lanes share a gatehouse. Place the second detachment
  // at a distinct entrance, while retaining both lanes for movement and relief.
  const secondary=roads.find(g=>g.y!==primary.y || Math.abs(g.x-primary.x)>1)??roads[1];
  const lines=full?(second?[primary,secondary]:[primary]):[];
  for(const gate of lines){
    if(available.length<2)break;
    const front=bestFor(gate,frontRank);
    if(!front || attackers.some(a=>distance(a,gate)<3))continue;
    selected(front,gate,gate);
    const support=bestFor(gate,u=>u.troops*(rearRank(u)?3:1));
    const post=innerPost(b,support,gate,1,used,attackers);
    if(!post || distance(post,gate)>2){
      used.delete(key(gate));points.delete(front);available.push(front);delete c.posts[front.id];
      continue;
    }
    selected(support,post,gate);
  }
  if(guards.length>=7 && available.length>=3 && c.band>=2 && !c.urgent){
    const leader=bestFor(primary,frontRank);
    const options=outsidePosts(b,primary,leader,used,attackers);
    const wing=available.find(u=>u!==leader && !rearRank(u));
    const pair=options.find(p=>options.some(q=>p!==q && distance(p,q)===1));
    if(wing && !rearRank(leader) && pair){
      selected(leader,pair,primary);
      selected(wing,options.find(p=>distance(p,pair)===1),primary);
    }
  }
  for(const [i,u] of [...available].entries()){
    const g=second && i%2 ? secondary : primary;
    const d=costAt(routeField(b,u,core),g);
    const depth=!full?Math.max(1,d-(guards.length<=2?1:2)):Math.max(2,Math.round(d*.45));
    const p=innerPost(b,u,g,depth,used,attackers) ||
      map.defenderSpawns.find(p=>!used.has(key(p))&&attackers.every(a=>distance(a,p)>=3));
    if(!selected(u,p,g))throw Error('城防布阵空间不足');
  }
  for(const [u,{x,y}] of points)Object.assign(u,{x,y});
}

// A post needs a way back AND another unit that can actually engage the
// same approach. Verify after placement so a blocked retreat is not counted.
function checkForwardPosts(b,guards,attackers) {
  const {command:c,map}=b;
  const {posts}=survey(map);
  for(const u of guards.slice(1)){
    const g=posts[c.posts[u.id]];
    if(inCourt(map,u))continue;
    const home=routeField(b,u,map.objective);
    const moves=reachableTiles(b,u);
    const escape=moves.some(p=>costAt(home,p)<costAt(home,u));
    const approach={...attackers[0],x:g.x,y:g.y+1};
    const company=guards.some(v=>v!==u && canAct(v) && distance(v,u)<=2 &&
      (canAttack(b,v,approach)||reachableTiles(b,v).some(p=>distance(p,u)===1)));
    const unsafe=incomingFire(b,u,attackers).loss>=.8*u.troops;
    if(company && !unsafe && (escape || distance(u,g)===0 && !rearRank(u)))continue;
    const used=new Set(b.units.filter(alive).map(key));
    const post=innerPost(b,u,g,2,used,attackers);
    if(post)Object.assign(u,{x:post.x,y:post.y});
  }
}

function signal(game,text) {
  const b=game.battle;
  if(!b || b.rival || b.tactics?.trial)return;
  const opening=!b.command.notice;
  b.command.notice={turn:b.turn,text,opening};
  game.battleLog(text);
  if(!opening)highlight(b,text);
}

function openingReport(game,guards) {
  const b=game.battle;
  const army=b.mode==='attack'?'敌军':'我军';
  const groups=survey(b.map).posts.map(g=>({g,n:guards.filter(u=>closeToGate(u,g)).length}))
    .sort((a,c)=>c.n-a.n);
  const first=groups[0],last=groups.at(-1);
  if(!first.n)signal(game,army+(b.map.posts?'退守城核，前沿空虚。':'退守内城，城门空虚。'));
  else if(first.n>last.n){
    const strong=first.g.name,weak=last.g.name;
    // Keep the weak lane visible beside the lens controls on small screens.
    signal(game,strong.length+weak.length<=4 ? army+'重守'+strong+'，'+weak+'较空。'
      : army+'在'+weak+'守备薄弱。');
  }
  else if(groups.length>1){
    const posts=b.map.offshore?'两岸':b.map.posts?'两翼':gateHouses(b.map).length===1?'两道':'各门';
    signal(game,army+'分守'+posts+(b.mode==='attack'?'，集中突破。':'，留意侧翼。'));
  }
  else if(b.map.posts)signal(game,army+'据守'+first.g.name+'。');
  else signal(game,b.mode==='attack'?'敌军守正门，可远射破阵。':'我军据守正门，后排接应。');
}

// Versioned once, on entry only. Loading an ongoing campaign never calls this.
export function openCommand(game) {
  const b=game.battle;
  if(!b?.cityDefense || b.buildRules!==1 || !isSiege(b.map) || !b.map.court || !survey(b.map).posts.length)return;
  b.command={version:1,difficulty:b.rival?'standard':difficultyOf(game.state).id};
  if(b.deployment)b.deployment.recommend=true;
  else deployCommand(game,true);
}

export function deployCommand(game,recommend) {
  const b=game.battle;
  if(!commanded(b))return;
  const side=defenderSide(b), guards=liveTeam(b,side), attackers=liveTeam(b,attackingSide(b));
  if(!guards.length||!attackers.length)return;
  const roads=approaches(b,attackers,commandTier(b,side));
  const c=b.command;
  Object.assign(c,{band:band(forceRatio(b,guards,attackers)),main:roads[0].index,posts:{},
    changed:0,lastContact:0,rotation:0,breach:0,urgent:shortRations(b,side,guards,roads[0].eta)});
  if(recommend && !fixedReedRanks(b.map)) {
    positions(b,guards,attackers,roads);
    checkForwardPosts(b,guards,attackers);
    // Keep the map's deployment ledger in the exact roster order. Preserve
    // unused slots on small single-column missions, without duplicate cells.
    const map=b.map;
    const occupied=new Set(guards.map(key));
    const spare=map.defenderSpawns.filter(p=>!occupied.has(key(p)));
    map.defenderSpawns=[...guards.map(({x,y})=>({x,y})),...spare].slice(0,map.defenderSpawns.length);
    let offset=0;
    for(const group of map.defenderDeployments){
      const end=offset+group.spawns.length;
      group.spawns=map.defenderSpawns.slice(offset,end);
      offset=end;
    }
  }else{
    // Keep the original positions in the painted double crossing and when
    // the human picked the historical deployment. Each wing still gets orders.
    for(const u of guards.slice(1)){
      const nearest=[...roads].sort((a,d)=>distance(u,a)-distance(u,d))[0];
      c.posts[u.id]=nearest.index;
    }
  }
  openingReport(game,guards);
}

export function updateFront(game) {
  const b=game.battle;
  if(!commanded(b)||b.deployment)return;
  const c=b.command,side=defenderSide(b),tier=commandTier(b,side);
  const guards=liveTeam(b,side),attackers=liveTeam(b,attackingSide(b));
  if(!guards.length||!attackers.length)return;
  const roads=approaches(b,attackers,tier);
  const main=roads.find(g=>g.index===c.main),next=roads[0];
  const ratio=forceRatio(b,guards,attackers);
  const current=band(ratio);
  if(current===c.band)delete c.pending;
  else if(c.pending===current || Math.abs(current-c.band)>=2){
    c.band=current;
    delete c.pending;
  }else c.pending=current;
  const nearest=Math.min(...attackers.map(u=>distance(u,b.map.objective)));
  const inside=attackers.some(u=>inCourt(b.map,u));
  c.urgent=shortRations(b,side,guards,inside?nearest/3:next.eta);
  const quiet=b.turn-c.lastContact>=2;
  const blocked=!guards.some(u=>canAct(u) && distance(u,main)<=3);
  const shift=next!==main && c.changed!==b.turn && (blocked || next.eta+1<=main.eta ||
    next.pressure>main.pressure*(tier>=2?1.55:1.18) && (quiet||next.eta<2));
  if(shift){
    c.main=next.index;
    c.changed=b.turn;
  }
  const primary=shift?next:main;
  const reserve=guards.filter(u=>distance(u,b.map.objective)>0&&canAct(u));
  const forward=reserve.filter(u=>closeToGate(u,primary)).length;
  // Do not move anyone here. Reassign a finite reserve; the next order still
  // has to pay for the entire walk, including crossing from a feint.
  if(!inside && primary.eta<=3 && (shift||forward<2||quiet)){
    const relief=reserve.filter(u=>c.posts[u.id]!==primary.index &&
      !attackers.some(a=>canAttack(b,u,a)) && (tier<2||!roads.some(g=>
        g.index===c.posts[u.id] && closeToGate(u,g) && g.eta<=1.5)));
    relief.sort((a,d)=>arrival(b,a,primary)-arrival(b,d,primary));
    const count=tier>=2&&forward>=2?0:1;
    for(const u of relief.slice(0,count))c.posts[u.id]=primary.index;
  }
  if(inside&&!c.breach){
    c.breach=b.turn;
    const change=b.map.offshore?'已登岸':b.map.posts?'已突入':'已入城';
    signal(game,b.mode==='attack'?'我军'+change+'，直取城核！':'敌军'+change+'，速援城核！');
  }
}

export function recordManeuver(game,u,from) {
  const b=game.battle;
  if(!commanded(b)||u.side!==defenderSide(b))return;
  const c=b.command;
  const posts=survey(b.map).posts;
  const main=posts[c.main];
  const army=u.side==='enemy'?'敌军':'我军';
  if(posts.some(g=>!distance(u,g)) && distance(u,from)>0)c.rotation=b.turn;
  if(c.notice?.turn===b.turn)return;
  if(distance(u,b.map.objective)===0)signal(game,u.name+'回援，守住城核。');
  else if(closeToGate(u,main)&&!closeToGate(from,main)&&!c.breach)
    signal(game,army+u.name+'驰援'+main.name+'。');
  else if((fraction(u)<.4 || c.breach) && posts.some(g=>closeToGate(from,g)&&!closeToGate(u,g)) && inCourt(b.map,u))
    signal(game,army+u.name+(b.map.posts?'退守城核。':'退回内城。'));
}

export function validateCommand(state) {
  const check=value=>{if(!value)throw Error('战场布防记录损坏');};
  const number=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
  for(const b of [state.battle,state.rivalBattle]){
    // A running battle owns its saved coastline, even after a new survey.
    const map=b?.map;
    if(map?.posts!==undefined || map?.offshore!==undefined){
      const {posts,court,tiles,offshore}=map;
      check(court && Array.isArray(posts) && posts.length && posts.length<=court.width &&
        (offshore===undefined || offshore===true) && !gateHouses(map).length);
      const occupied=new Set();
      for(const p of posts){
        check(p && typeof p.name==='string' && p.name.trim() && p.name.length<=12 &&
          number(p.x-court.x,court.width-1) && Number.isSafeInteger(p.x) && number(p.y,court.height-1) &&
          ['plain','grass','village','camp','forest'].includes(tiles[p.y]?.[p.x]) && !occupied.has(key(p)));
        occupied.add(key(p));
      }
    }
    if(b?.command===undefined)continue;
    const c=b.command;
    check(commanded(b) && b.cityDefense && state.ruleset==='baye2' && validDifficulty(c.difficulty) &&
      c.difficulty===(b.rival?'standard':difficultyOf(state).id));
    if(b.deployment){
      check(typeof b.deployment.recommend==='boolean');
      continue;
    }
    const n=survey(b.map).posts.length;
    check(number(c.main,n-1)&&number(c.band,3)&&(c.pending===undefined||number(c.pending,3))&&
      ['changed','lastContact','rotation','breach'].every(k=>number(c[k],b.turn))&&typeof c.urgent==='boolean');
    check(c.posts&&typeof c.posts==='object'&&!Array.isArray(c.posts));
    const ids=b.units.filter(u=>u.side===defenderSide(b)).slice(1).map(u=>u.id);
    check(Object.keys(c.posts).length===ids.length&&ids.every(id=>number(c.posts[id],n-1)));
    if(c.notice!==undefined)check(number(c.notice?.turn,b.turn)&&typeof c.notice.opening==='boolean'&&
      typeof c.notice.text==='string'&&c.notice.text.length<=100);
  }
}
