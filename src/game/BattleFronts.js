import { CITY_POSITIONS, expeditionApproach } from './MapData.js';
import { FRONTS } from './SiegeScene.js';
import { eastFronts } from './FrontsEast.js';
import { northFronts } from './FrontsNorth.js';
import { heartFronts } from './FrontsHeart.js';
import { southFronts } from './FrontsSouth.js';

export const campaignFronts = { ...northFronts, ...heartFronts, ...southFronts, ...eastFronts };
const cities = Object.keys(CITY_POSITIONS);
const terrain = {
  ' ':null, '#':'wall', '+':'gate', '.':'plain', g:'grass', F:'forest', M:'mountain',
  K:'camp', V:'village', '~':'river', f:'ford', b:'bridge', C:'city'
};
const distance = (a,b) => Math.abs(a.x-b.x) + Math.abs(a.y-b.y);
const key = p => p.x + ',' + p.y;
const byBearing = ['W','NW','SW','N','S','NE','SE','E'];

// Most armies meet below the ramparts. Fleets share one continuous bay.
// The artwork and the movement grid use the same sector boundaries.
export function surveyFront(city, columns) {
  const width = city.court[0].length;
  const height = city.court.length;
  const split = columns.length>1 && city.seaSplit;
  const fronts = [...columns].sort((a,b)=>byBearing.indexOf(a.side)-byBearing.indexOf(b.side))
    .map(({sourceId,sourceName,side},i)=>{
      const {name,rows,plate,barrier,wade} = city.roads[sourceName];
      const x=i*(split||width+1);
      return {sourceId,sourceName,side,name,x,y:height,width:split?(i?width-split:split):width,height:rows.length,
        ...(split ? {cropX:x} : {}),
        ...(wade ? {wade:true} : {}),
        ...(barrier ? {barrier} : {}),
        ...(plate == null ? {} : {plate})};
    });
  const span = fronts.at(-1).x+fronts.at(-1).width;
  const court = {x:(span-width)/2,y:0,width,height};
  const rows = height+Math.max(...fronts.map(f=>f.height));
  const tiles = Array.from({length:rows},()=>Array(span).fill(null));
  let objective;
  function place(lines,offset) {
    lines.forEach((row,j)=>{
      for(let i=0;i<offset.width;i++){
        const x=i+offset.x,y=j+offset.y;
        const code=row[i+(offset.cropX??0)];
        tiles[y][x]=terrain[code];
        if(code==='C')objective={x,y};
      }
    });
  }
  place(city.court,court);
  if(fronts.length>1&&!split){
    // Preserve the court footprint, including the bend below Puyang's
    // eastern gate. Only the apron outside it is widened for the wings.
    for(let x=0;x<span;x++) tiles[height-1][x] ??= 'plain';
  }
  const routes = fronts.flatMap(front=>{
    const road=city.roads[front.sourceName];
    place(road.rows,front);
    const left=front.cropX??0;
    return road.routes.map(([label,x,y])=>[label,x-left+front.x,y+front.y]);
  });
  const posts=city.posts?.map(([name,x,y])=>({name,x:x+court.x,y}));
  return {width:span,height:rows,court,fronts,tiles,objective,routes,terrainGuide:true,
    ...(posts?{posts}:{}),...(city.seaSplit?{offshore:true}:{})};
}

// Guards always have a dry route home. A mandatory crossing can separate
// an attacking column's dry deployment zone from the city.
function connectedGround({tiles,objective},allowFords=false) {
  const cells=[objective], seen=new Set([key(objective)]);
  for(const {x,y} of cells){
    for(const p of [{x:x-1,y},{x:x+1,y},{x,y:y-1},{x,y:y+1}]){
      const t=tiles[p.y]?.[p.x];
      if(!t||t==='wall'||t==='river'||(!allowFords&&t==='ford')||seen.has(key(p)))continue;
      seen.add(key(p));
      cells.push(p);
    }
  }
  return cells;
}

function deploy(map,attackColumns,defenseColumns,limit) {
  const {tiles,fronts,objective,court,offshore}=map;
  const terrainAt=p=>tiles[p.y][p.x];
  const land=connectedGround(map);
  const level=p=>['plain','grass'].includes(terrainAt(p));
  const inside=(f,p)=>p.x>=f.x&&p.x<f.x+f.width&&p.y>=f.y&&p.y<f.y+f.height;
  const used=new Set();
  function select(pool,count,anchor,space=2) {
    const open=pool.filter(p=>!used.has(key(p)));
    const result=[];
    // Prefer staggered lines. Relax spacing before falling back to a distant
    // patch of land, e.g. on the narrow strip between two bends of a canal.
    // Leave one neighbouring slot for a sworn ally, then spread the rear ranks.
    const score=p=>distance(p,anchor)+(result.length<2?0:Math.max(0,space-Math.min(...result.map(q=>distance(p,q))))*3);
    while(result.length<count){
      if(!open.length)throw new Error('战场布阵空间不足');
      let best=0,low=Infinity;
      for(let i=0;i<open.length;i++){
        const s=score(open[i]);
        if(s<low){low=s;best=i;}
      }
      const [point]=open.splice(best,1);
      used.add(key(point));
      result.push(point);
    }
    return result;
  }
  const sea=offshore ? tiles.flatMap((row,y)=>row.flatMap((t,x)=>t==='river'?[{x,y}]:[])) : null;
  const deployments=attackColumns.map(({sourceId,count,side,advance,rallyX})=>{
    const f=fronts.find(front=>front.sourceId===sourceId);
    const places=sea||(f.wade?connectedGround(map,true):land).filter(level);
    const pool=places.filter(p=>inside(f,p)&&p.y>=f.y+f.height-7);
    // Long crossings can stage closer to the first bridge. Keep the same
    // deployment area, legal terrain, spacing and distance from defenders.
    const anchor={x:f.x-(f.cropX??0)+(rallyX ?? Math.floor(f.width/2)),y:f.y+f.height-4-advance};
    return {sourceId,side,spawns:select(pool,count,anchor)};
  });
  const attackerSpawns=deployments.flatMap(d=>d.spawns);
  const safe=land.filter(p=>level(p)&&attackerSpawns.every(q=>distance(p,q)>=3));
  const guards=safe.filter(p=>inside(court,p)&&p.y<court.height-1);
  const defenderDeployments=(defenseColumns||[{count:limit}]).map((column,i)=>{
    const f=fronts.find(front=>front.sourceId===column.againstSourceId)||fronts[0];
    const forward=safe.filter(p=>inside(f,p)&&p.y<f.y+Math.ceil(f.height/2));
    const count=column.count;
    const spawns=[];
    if(!i&&count){
      spawns.push(objective);
      used.add(key(objective));
    }
    if(offshore){
      const landing=deployments.find(d=>d.sourceId===f.sourceId).spawns[0]??objective;
      const beach=map.posts.reduce((a,b)=>distance(a,landing)<=distance(b,landing)?a:b);
      // Defend the threatened coast without stranding men on islands.
      spawns.push(...select(guards,count-spawns.length,beach));
      return {...(defenseColumns?column:{}),spawns};
    }
    // The commander holds the one true core. The vanguard watches the
    // named crossings, and the secondary force screens its own approach.
    const outposts=defenseColumns&&!i ? [] : map.routes.filter(([,x,y])=>inside(f,{x,y}));
    for(const [,x,y] of outposts){
      if(spawns.length>=count||forward.every(p=>used.has(key(p))))break;
      spawns.push(...select(forward,1,{x,y:Math.min(y,f.y+3)}));
    }
    const available=forward.filter(p=>!used.has(key(p)));
    if(i){
      const anchor={x:f.x+Math.floor(f.width/2),y:f.y+2};
      spawns.push(...select(available,Math.min(available.length,count-spawns.length),anchor));
    }
    spawns.push(...select(guards,count-spawns.length,objective));
    return {...(defenseColumns?column:{}),spawns};
  });
  return {deployments,defenderDeployments,attackerSpawns,defenderSpawns:defenderDeployments.flatMap(d=>d.spawns)};
}

export function buildFrontMap(toId, attackColumns, defenseColumns, template, limit) {
  const cityName=cities[toId],city=campaignFronts[cityName];
  if(!city)return null;
  const columns=attackColumns.map(({sourceId,count})=>({
    sourceId,count,sourceName:cities[sourceId],side:expeditionApproach(cities[sourceId],cityName),
    advance:city.roads[cities[sourceId]]?.advance ?? 0, rallyX:city.roads[cities[sourceId]]?.rallyX
  }));
  // Historic scenarios and scripted encounters can start off the road graph.
  if(columns.some(c=>!city.roads[c.sourceName]))return null;
  const map=surveyFront(city,columns);
  const joint=columns.length>1;
  const road=city.roads[columns[0].sourceName];
  const tactic=!joint ? road.tactic : city.jointTactic ??
    map.fronts.map(f=>f.sourceName+'军走'+f.name).join('，')+'。两路在城下会合，夺取同一座内城核心。';
  return {
    cityName,scene:FRONTS,name:cityName+'·'+(joint?city.name+'合围':road.name),template,showcase:true,
    ...(!joint && road.watchTurns ? {watchTurns:road.watchTurns} : {}),
    hasWalls:map.tiles.some(row=>row.includes('wall')),sourceMapId:null,approach:columns[0].side,tactic,...map,
    ...deploy(map,columns,defenseColumns,limit)
  };
}
