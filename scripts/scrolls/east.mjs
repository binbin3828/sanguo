// The original reed beds, wheat fields, villages and bridges are painted
// directly into their sheets. Supply only the newly occupied clearings.
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {campaignFronts} from '../../src/game/BattleFronts.js';
import {terrainGroups} from '../../src/game/TerrainShapes.js';
import {eastYards,pngIndex,yardOrigin} from '../../src/jade/battle/eastIndex.js';
import {scrollHash} from '../../src/jade/battle/scrollHash.js';
import {settlement} from './scenery.mjs';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const court={tree:1,village:3,camp:14};
const details={
  徐州:{内城:court,濮阳:{tree:10,village:2},北海:{tree:1,camp:9},下邳:{tree:3,camp:11}},
  濮阳:{内城:{tree:1,camp:13},邺:{tree:10,village:1},许昌:{tree:1,village:0},南皮:{tree:3,camp:8}}
};

export async function buildYards() {
  const dx=80,dy=58;
  const canvas=createCanvas(9*dx,Math.ceil(eastYards.length/3)*2*dy);
  const c=canvas.getContext('2d');
  for(const [i,[city,from,x,y,w,h]] of eastYards.entries()){
    const plan=campaignFronts[city],road=plan.roads[from];
    const rows=from?road.rows:plan.court;
    const hash=scrollHash(rows),index=pngIndex[city];
    if(hash!==(from?index.roads[from]:index.court))throw Error(city+' '+from+' 需要重新核对手绘图');
    const area=terrainGroups(rows,['V','K']).find(a=>a.left===x&&a.top===y);
    const style=details[city][from??'内城'];
    if(!area||area.right!==x+w-1||area.bottom!==y+h-1||w>3||h>2||!(area.kind==='K'?style.camp:style.village!=null)){
      throw Error(city+' '+from+' 村营位置与手绘图不符');
    }
    const art=await settlement({city,from,name:road?.name??plan.name,rows,dx,dy,hash},area,style,false);
    c.drawImage(art,...yardOrigin(i));
  }
  await writeFile(new URL('../../src/assets/jade/battle/front-yards.png',import.meta.url),canvas.toBuffer('image/png'));
}
