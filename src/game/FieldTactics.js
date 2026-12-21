import {alive,distance,occupantAt,battleFoodConsumption} from './BattleCore.js';
import {isSiege} from './SiegeScene.js';

// Coordinates belong to the common inner court. A second column shifts the
// court horizontally but never duplicates the building or changes its rules.
export const works = {
  tower:{name:'樊堤箭塔',mark:'塔',radius:2,rule:'攻方阶段结束，射击两步内最近一队攻军，损失 4% 兵力（向上取整，最多 60，至少留 1 兵）。可绕东门。'},
  camp:{name:'锦桥医营',mark:'医',radius:2,rule:'攻方阶段结束，为两步内缺兵最多的一队守军恢复初始兵力的 3%（向下取整，不超出初始兵力）。可由东桥突进。'},
  store:{name:'秦淮粮仓',mark:'粮',radius:0,rule:'每轮结粮时，守军节省基础耗粮的 20%（向下取整）。久战宜先断粮，速攻可走中门。'}
};
const plans={襄阳:['tower',4,9],成都:['camp',4,8],建业:['store',13,8]};
export const demolition='攻方在己方阶段结束时驻留该格即可拆除，先拆后结算。可通行，沿用原地形，本战不重建。';
export function sitePlan(map) {
  const plan=plans[map?.cityName];
  if(!isSiege(map)||!Array.isArray(plan)||!map.court)return [];
  const [kind,dx,dy]=plan,x=map.court.x+dx,y=map.court.y+dy;
  if(!['plain','grass'].includes(map.tiles[y]?.[x]))return [];
  return [{kind,x,y,broken:0}];
}
export function openTactics(b) {
  if(b.growthRules!==1)return;
  b.tactics={version:1,sites:sitePlan(b.map),stats:{},events:[],sources:{}};
}
export function trialTactics(b) {
  return b.tactics?{tactics:{...b.tactics,sites:b.tactics.sites.map(p=>({...p})),trial:true,sources:{}}}:{};
}
export const attackingSide=b=>b.mode==='attack'?'player':'enemy';
export const siteAt=(b,x,y)=>b.tactics?.sites.find(p=>p.x===x&&p.y===y);
export function upkeep(b,side,troops) {
  const need=battleFoodConsumption(troops);
  return side!==attackingSide(b)&&b.tactics?.sites.some(p=>p.kind==='store'&&!p.broken)?need-Math.floor(need/5):need;
}

// A positional preference only. Existing safety, screening, reachability,
// kill and immediate victory checks still have priority.
export function siteScore(b,u,p) {
  const site=b.tactics?.sites[0];
  if(!site||site.broken)return 0;
  const d=distance(site,p);
  if(u.side===attackingSide(b))return d===0?26:site.kind==='tower'&&d<=2?-5:0;
  if(site.kind==='camp'&&d<=2&&u.troops<u.initialTroops)return 10;
  return !d && b.units.some(v=>alive(v)&&v.side!==u.side&&distance(v,site)<=4)?9:0;
}

const empty=()=>({damage:0,taken:0,healed:0,control:0});
const recording=b=>b?.tactics&&!b.rival&&!b.tactics.trial;
const tally=(b,u)=>b.tactics.stats[u.id]??=empty();
export function highlight(b,text) {
  if(!recording(b))return;
  const events=b.tactics.events;
  events.push({turn:b.turn,text});
  // Preserve the opening and the latest decisions without unbounded save growth.
  if(events.length>24)events.splice(1,1);
}
export function recordImpact(b,u,v,before,kind,condition) {
  if(b?.command && u && v.side!==u.side && (v.troops<before || condition))b.command.lastContact=b.turn;
  if(!recording(b))return;
  const delta=before-Math.max(0,v.troops);
  if(delta>0){
    tally(b,v).taken+=delta;
    if(u)tally(b,u).damage+=delta;
  }else if(delta<0&&u)tally(b,u).healed-=delta;
  const control=['bind','confusion','silence','stone','dread'].includes(condition);
  if(control&&u&&alive(v))tally(b,u).control++;
  if(!u||!before)return;
  if(!alive(v))highlight(b,u.name+'以'+kind+'击溃'+v.name);
  else if(control)highlight(b,u.name+'以'+kind+'牵制'+v.name);
  else if(delta<0)highlight(b,u.name+'为'+v.name+'恢复 '+(-delta)+' 兵');
  else if(delta>0&&(kind==='反击'||delta>=before*.4||!b.tactics.events.length))
    highlight(b,u.name+kind+'，'+v.name+'损失 '+delta+' 兵');
}
// Keep both sides' delayed damage independent of player-only career credit.
export function delayedSource(b,v,type,u) {
  if(!recording(b))return;
  const sources=b.tactics.sources,key=type+':'+v.id;
  if(u){sources[key]=u.id;return;}
  const owner=sources[key];
  if(type==='ember')delete sources[key];
  return owner&&b.units.find(a=>a.id===owner);
}
export function review(b,reason) {
  if(!recording(b))return {};
  highlight(b,reason);
  return {tactics:{version:1,events:b.tactics.events.slice(),sites:b.tactics.sites.map(p=>({...p})),
    rows:b.units.map(u=>({id:u.id,name:u.name,side:u.side,...(b.tactics.stats[u.id]||empty())}))}};
}

export function resolveSites(game,side) {
  const b=game.battle;
  if(!b.tactics||attackingSide(b)!==side)return;
  for(const site of b.tactics.sites){
    if(site.broken)continue;
    const {name,radius}=works[site.kind];
    const occupant=occupantAt(b,site.x,site.y);
    let note;
    if(occupant?.side===side){
      site.broken=b.turn;
      note=occupant.name+'拆除'+name+'，本战失效。';
    }else if(radius){
      const tower=site.kind==='tower';
      const candidates=b.units.filter(u=>alive(u)&&(u.side===side)===tower&&distance(u,site)<=radius);
      const missing=u=>u.initialTroops-u.troops;
      const target=candidates.sort((a,c)=>tower?distance(a,site)-distance(c,site):missing(c)-missing(a))[0];
      if(!target)continue;
      const before=target.troops;
      const change=tower?-Math.min(before-1,60,Math.ceil(before/25)):Math.max(0,Math.min(missing(target),Math.floor(target.initialTroops*3/100)));
      if(!change)continue;
      target.troops+=change;
      recordImpact(b,null,target,before,name);
      game.battleEffects?.push({type:tower?'hit':'city-recovery',kind:'facility',armsType:'弓兵',
        from:{x:site.x,y:site.y},...game.battleImpact(target,before)});
      note=name+(tower?'射击':'救治')+target.name+'，'+(tower?'损失 ':'恢复 ')+Math.abs(change)+' 兵。';
    }
    if(note){
      game.battleLog(note);
      highlight(b,note);
    }
  }
}

const validInt=(n,max=1e9)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const validStats=row=>row&&Object.keys(empty()).every(k=>validInt(row[k]));
const validList=(value,max)=>Array.isArray(value)&&value.length<=max;
function check(value){if(!value)throw Error('战术设施或战况记录损坏');}
function checkRecord(t,turn) {
  check(t?.version===1&&validList(t.events,24)&&validList(t.sites,1));
  let time=1;
  for(const e of t.events){
    check(validInt(e?.turn,turn)&&e.turn>=time&&typeof e.text==='string'&&e.text.length<=200);
    time=e.turn;
  }
  for(const p of t.sites)check(p&&Object.hasOwn(works,p.kind)&&validInt(p.x,128)&&validInt(p.y,128)&&validInt(p.broken,turn));
}
export function validateTactics(s) {
  for(const b of [s.battle,s.rivalBattle]){
    if(b?.tactics===undefined)continue;
    const t=b.tactics;
    checkRecord(t,b.turn);
    const expected=sitePlan(b.map);
    check(!t.trial&&b.growthRules===1&&t.sites.length===expected.length&&
      t.sites.every((p,i)=>['kind','x','y'].every(k=>p[k]===expected[i][k]))&&
      (!expected.length||b.map.cityName===s.cities.find(c=>c.id===b.toId)?.name));
    const ids=new Map(b.units.map(u=>[u.id,u.side]));
    for(const data of [t.stats,t.sources])check(data&&typeof data==='object'&&!Array.isArray(data));
    for(const [id,row] of Object.entries(t.stats))check(ids.has(id)&&validStats(row));
    for(const [key,id] of Object.entries(t.sources)){
      const [kind,target,...extra]=key.split(':');
      check(!extra.length&&['stone','ember'].includes(kind)&&ids.has(id)&&ids.has(target)&&ids.get(id)!==ids.get(target));
    }
  }
  const r=s.lastBattleReport;
  if(r?.tactics!==undefined){
    const t=r.tactics;
    checkRecord(t,r.round);
    check(validList(t.rows,64)&&t.rows.length&&new Set(t.rows.map(row=>row?.id)).size===t.rows.length);
    for(const row of t.rows)check(validStats(row)&&typeof row.id==='string'&&typeof row.name==='string'&&
      row.name.length<=64&&['player','enemy'].includes(row.side));
  }
}
