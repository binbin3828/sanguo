// A ford is open water for combat, equipment and skills. A bridge has a dry deck.
export const isRiverTile = tile => tile === 'river' || tile === 'ford';
export const isWaterway = tile => isRiverTile(tile) || tile === 'bridge';

// A cutout in a surveyed approach is still null to every movement rule.
// The space between two columns and the empty corners of the court are off-map.
export function barrierAt(map,x,y) {
  if(map.tiles[y]?.[x]!==null)return;
  const front=map.fronts?.find(f=>f.barrier && x>=f.x && x<f.x+f.width && y>=f.y && y<f.y+f.height);
  if(front?.barrier!=='礁岩')return front?.barrier;
  // On a landing map only the rocks that touch the sea have a surf line.
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
    if(isRiverTile(map.tiles[j]?.[i]))return '礁岩';
  }
  return '绝壁';
}

// Gatehouses are distinct from lanes. A single roof gets one map label,
// but each of its lanes can be held and targeted independently.
const houses=new WeakMap();
export function gateHouses(map) {
  if(!map.terrainGuide||!map.court)return [];
  if(houses.has(map))return houses.get(map);
  const {x:left,width,height}=map.court, right=left+width-1,south=height-2;
  const gates=[];
  for(let y=0;y<=south;y++)for(let x=left;x<=right;x++){
    if(map.tiles[y][x]!=='gate'||(y!==south&&x!==left&&x!==right))continue;
    const pair=map.tiles[y][x+1]==='gate';
    gates.push({x,y,pair});
    if(pair)x++;
  }
  gates.sort((a,b)=>a.x-b.x);
  const side=gates.some(g=>g.y<south),mixed=gates.length===2&&gates[0].pair!==gates[1].pair;
  for(const [i,g] of gates.entries()){
    const direction=i===0?'西':i===gates.length-1?'东':'中';
    g.name=gates.length===1?'正门':side?(g.y===south?'南门':direction+'门'):
      mixed?(g.pair?'正门':direction+'偏门'):direction+'门';
  }
  houses.set(map,gates);
  return gates;
}

export function gateLane(map,x,y) {
  if(!map.terrainGuide||map.tiles[y]?.[x]!=='gate')return;
  const g=gateHouses(map).find(g=>g.y===y&&(x===g.x||g.pair&&x===g.x+1));
  if(g)return g.name+(g.pair?(x===g.x?'西道':'东道'):'');
}
