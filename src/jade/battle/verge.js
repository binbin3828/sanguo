import { barrierAt } from '../../game/TerrainKinds.js';
import { FRONTS } from '../../game/SiegeScene.js';
import { battleTerrainStyle } from '../../game/BattleTerrainStyles.js';

// The cropped wilderness is decoration. A soft irregular lip may reach into
// the edge of an adjacent tile, but never over its centre or a gate sill.
const clamp=v=>Math.max(0,Math.min(1,v));
const mix=(a,b,t)=>a+(b-a)*t;
export async function paintVerge(map,load) {
  if(map.scene!==FRONTS||!map.tiles.some(row=>row.includes(null)))return null;
  const art=await load('front-verge.png');
  const {climate}=battleTerrainStyle(map.cityName,map.template);
  const cell=map.terrainGuide?72:40;
  const region=climate==='dry'?0:['徐州','濮阳'].includes(map.cityName)||climate==='continental'?1:
    climate==='humid'||climate==='maritime'?2:3;
  const surface=document.createElement('canvas');
  surface.width=cell*map.width;
  surface.height=cell*map.height;
  const c=surface.getContext('2d',{willReadFrequently:true});
  const w=art.width/2,h=art.height/2;
  const cut=[region%2*w+3,Math.floor(region/2)*h+3,w-6,h-6];
  const size=cell*14;
  for(let y=0;y*size<surface.height;y++)for(let x=0;x*size<surface.width;x++){
    c.save();
    c.translate((x+x%2)*size,(y+y%2)*size);
    c.scale(x%2?-1:1,y%2?-1:1);
    c.drawImage(art,...cut,0,0,size,size);
    c.restore();
  }
  for(const f of map.fronts||[]){
    if(!f.barrier)continue;
    const leaf=f.barrier==='密林';
    const part=leaf?(climate==='continental'?1:2):climate==='dry'?0:3;
    c.drawImage(art,(part%2)*w+3,Math.floor(part/2)*h+3,w-6,h-6,f.x*cell,f.y*cell,f.width*cell,f.height*cell);
  }
  const data=c.getImageData(0,0,surface.width,surface.height),pixels=data.data;
  const reefs=map.fronts?.some(f=>f.barrier==='礁岩') &&
    map.tiles.map((row,y)=>row.map((_,x)=>Number(barrierAt(map,x,y)==='礁岩')));
  const reefAt=(x,y)=>reefs[Math.max(0,Math.min(map.height-1,y))][Math.max(0,Math.min(map.width-1,x))];
  const voidAt=(x,y)=>map.tiles[Math.max(0,Math.min(map.height-1,y))][Math.max(0,Math.min(map.width-1,x))]===null?1:0;
  // Blend the occupancy field at cell centres. Break up the contour with
  // the value of the leaves and broad strokes along each side of the ridge.
  for(let j=0;j<surface.height;j++){
    const y=(j+.5)/cell-.5,top=Math.floor(y);
    const sway=.06*Math.sin(j*.19)+.04*Math.cos(j*.041);
    for(let i=0;i<surface.width;i++){
      const p=(j*surface.width+i)*4;
      const x=(i+.5)/cell-.5,left=Math.floor(x);
      const a=mix(voidAt(left,top),voidAt(left+1,top),x-left);
      const b=mix(voidAt(left,top+1),voidAt(left+1,top+1),x-left);
      const level=mix(a,b,y-top);
      if(level===0){pixels[p+3]=0;continue;}
      // Taper the irregular brush to zero at cell centres. A bright leaf
      // near a narrow pass must never darken the unit's actual footprint.
      const noise=sway+.043*Math.sin(i*.27)+.0011*(pixels[p+1]-90);
      const edge=level+4*level*(1-level)*noise;
      const shade=.47+.32*clamp((edge-.22)*4);
      pixels[p]*=shade;
      pixels[p+1]*=shade;
      pixels[p+2]*=shade;
      // Match the surf to the same irregular shoreline as the mask. A
      // nearest-cell tint leaves a square of blue inside a green fringe.
      if(reefs){
        const north=mix(reefAt(left,top),reefAt(left+1,top),x-left);
        const south=mix(reefAt(left,top+1),reefAt(left+1,top+1),x-left);
        const wet=clamp(mix(north,south,y-top)/level);
        if(wet){
          const wave=edge+.034*Math.sin(.43*i+.31*j)+.021*Math.cos(.63*i-.72*j);
          const surf=clamp(1-8*Math.abs(wave-.38));
          const rock=(pixels[p]+2*pixels[p+1]+pixels[p+2])*.27;
          pixels[p]=mix(pixels[p],rock*.88+143*surf,wet);
          pixels[p+1]=mix(pixels[p+1],rock+7+171*surf,wet);
          pixels[p+2]=mix(pixels[p+2],rock+10+177*surf,wet);
        }
      }
      pixels[p+3]=255*clamp((edge-.16)*4.8);
    }
  }
  c.putImageData(data,0,0);
  return surface;
}
