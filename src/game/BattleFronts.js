import { CITY_POSITIONS, expeditionApproach } from './MapData.js';
import { FRONTS } from './SiegeScene.js';
import { isRiverTile } from './TerrainKinds.js';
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

// No change of battle instance, turn, or supply pool at the gates. A second
// column adds its own valley and meets the first on the road below the walls.
function survey(city, columns) {
  const width = city.court[0].length;
  const height = city.court.length;
  const fronts = [...columns].sort((a,b)=>byBearing.indexOf(a.side)-byBearing.indexOf(b.side))
    .map(({sourceId,sourceName,side},i)=>{
      const {name,rows,plate,barrier} = city.roads[sourceName];
      return {sourceId,sourceName,side,name,x:i*(width+1),y:height,width,height:rows.length,
        ...(barrier ? {barrier} : {}),
        ...(plate == null ? {} : {plate})};
    });
  const span = fronts.at(-1).x+width;
  const court = {x:(span-width)/2,y:0,width,height};
  const rows = height+Math.max(...fronts.map(f=>f.height));
  const tiles = Array.from({length:rows},()=>Array(span).fill(null));
  let objective;
  function place(lines,offset) {
    lines.forEach((row,j)=>{
      for(let i=0;i<row.length;i++){
        const x=i+offset.x,y=j+offset.y;
        tiles[y][x]=terrain[row[i]];
        if(row[i]==='C')objective={x,y};
      }
    });
  }
  place(city.court,court);
  if(fronts.length>1){
    // Preserve the court footprint, including the bend below Puyang's
    // eastern gate. Only the apron outside it is widened for the wings.
    for(let x=0;x<span;x++) tiles[height-1][x] ??= 'plain';
  }
  const routes = fronts.flatMap(front=>{
    const road=city.roads[front.sourceName];
    place(road.rows,front);
    return road.routes.map(([label,x,y])=>[label,x+front.x,y+front.y]);
  });
  return {width:span,height:rows,court,fronts,tiles,objective,routes,terrainGuide:true};
}

// Only use connected ground. The sea approaches to Beihai are the one
// intentional exception: their attacking columns sail in from open water.
function connectedLand({tiles,objective}) {
  const cells=[objective], seen=new Set([key(objective)]);
  for(const {x,y} of cells){
    for(const p of [{x:x-1,y},{x:x+1,y},{x,y:y-1},{x,y:y+1}]){
      const t=tiles[p.y]?.[p.x];
      if(!t||t==='wall'||isRiverTile(t)||seen.has(key(p)))continue;
      seen.add(key(p));
      cells.push(p);
    }
  }
  return cells;
}

function deploy(map,attackColumns,defenseColumns,offshore,limit) {
  const {tiles,fronts,objective,court}=map;
  const terrainAt=p=>tiles[p.y][p.x];
  const land=connectedLand(map);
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
    const pool=(sea||land.filter(level)).filter(p=>inside(f,p)&&p.y>=f.y+f.height-7);
    // Long crossings can stage closer to the first bridge. Keep the same
    // deployment area, legal terrain, spacing and distance from defenders.
    const anchor={x:f.x+(rallyX ?? Math.floor(f.width/2)),y:f.y+f.height-4-advance};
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
  const map=survey(city,columns);
  const joint=columns.length>1;
  const road=city.roads[columns[0].sourceName];
  const tactic=joint ? map.fronts.map(f=>f.sourceName+'军走'+f.name).join('，')+'。两路在城下会合，夺取同一座内城核心。' : road.tactic;
  return {
    cityName,scene:FRONTS,name:cityName+'·'+(joint?city.name+'合围':road.name),template,showcase:true,
    ...(!joint && road.watchTurns ? {watchTurns:road.watchTurns} : {}),
    hasWalls:true,sourceMapId:null,approach:columns[0].side,tactic,...map,
    ...deploy(map,columns,defenseColumns,cityName==='北海',limit)
  };
}
