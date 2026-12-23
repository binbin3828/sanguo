// Four-neighbour footprints work on both the artists' letter grids and
// the expanded battle tiles. A diagonal corner never joins two outposts.
export function terrainGroups(rows,kinds) {
  const width=rows[0].length,seen=new Set(),groups=[];
  for(let y=0;y<rows.length;y++)for(let x=0;x<width;x++){
    const kind=rows[y][x];
    if(!kinds.includes(kind)||seen.has(y*width+x))continue;
    const cells=[{x,y}];
    let left=x,right=x,bottom=y;
    seen.add(y*width+x);
    for(const p of cells){
      for(const [u,v] of [[p.x-1,p.y],[p.x+1,p.y],[p.x,p.y-1],[p.x,p.y+1]]){
        const key=v*width+u;
        if(rows[v]?.[u]!==kind||seen.has(key))continue;
        seen.add(key);
        cells.push({x:u,y:v});
        left=Math.min(left,u);
        right=Math.max(right,u);
        bottom=Math.max(bottom,v);
      }
    }
    groups.push({kind,cells,left,right,top:y,bottom});
  }
  return groups;
}

// Fit one hall in a complete square. A narrow or concave village needs
// its busiest cell, since the centre of its bounding box can be a road.
export function settlementHall(rows,{kind,cells}) {
  const has=(x,y)=>rows[y]?.[x]===kind;
  const square=cells.find(({x,y})=>has(x+1,y)&&has(x,y+1)&&has(x+1,y+1));
  if(square)return {...square,side:2};
  const degree=({x,y})=>Number(has(x-1,y))+Number(has(x+1,y))+Number(has(x,y-1))+Number(has(x,y+1));
  const main=cells.reduce((best,p)=>degree(p)>degree(best)?p:best);
  return {...main,side:1};
}

// A short wide crossing may be wider than it is long. Follow the river,
// even on a square deck, and keep one orientation through both dry ramps.
const water=t=>t==='~'||t==='f'||t==='river'||t==='ford';
export function verticalDeck(rows,{left,right,top,bottom}) {
  for(let y=top;y<=bottom;y++)if(water(rows[y][left-1])&&water(rows[y][right+1]))return true;
  for(let x=left;x<=right;x++)if(water(rows[top-1]?.[x])&&water(rows[bottom+1]?.[x]))return false;
  return bottom-top>right-left;
}

const footprints=new WeakMap();
const linked=['village','camp','bridge','ford'];
export function footprintAt(map,x,y) {
  if(!map.terrainGuide||!linked.includes(map.tiles[y]?.[x]))return;
  if(!footprints.has(map)){
    const index=new Map();
    for(const area of terrainGroups(map.tiles,linked)){
      if(area.kind==='camp'||area.kind==='village')area.hall=settlementHall(map.tiles,area);
      for(const p of area.cells)index.set(p.y*map.width+p.x,area);
    }
    footprints.set(map,index);
  }
  return footprints.get(map).get(y*map.width+x);
}

export function settlementSize(map,x,y) {
  const t=map.tiles[y]?.[x];
  const n=(t==='camp'||t==='village')&&footprintAt(map,x,y)?.cells.length;
  return n>1?' · '+n+' 格':'';
}
