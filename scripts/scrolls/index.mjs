import {campaignFronts} from '../../src/game/BattleFronts.js';
import {scrollHash} from '../../src/jade/battle/scrollHash.js';
import {CITY_POSITIONS} from '../../src/game/MapData.js';
import {writeFileSync} from 'node:fs';
export const cities=Object.keys(CITY_POSITIONS);
export const newCities=cities.filter(n=>!['濮阳','徐州'].includes(n));
export const segments=newCities.flatMap(city=>{
  const design=campaignFronts[city];
  const create=(from,rows,name)=>({
    city,from,rows,name,dx:80,dy:58,hash:scrollHash(rows),
    file:cities.indexOf(city)+'/'+(from?cities.indexOf(from):'court')+'.webp'
  });
  return [create(null,design.court,design.name),...Object.entries(design.roads).map(([from,road])=>create(from,road.rows,road.name))];
});
export function writeIndex(){
  const data={};
  for(const {city,from,hash} of segments){
    if(!from)data[city]={court:hash,roads:{}};
    else data[city].roads[from]=hash;
  }
  writeFileSync(new URL('../../src/jade/battle/scrollIndex.js',import.meta.url),
    '// Generated from the painted surveys. Rebuild with scripts/scrolls/build.mjs.\nexport const scrollIndex = {\n'+
    Object.entries(data).map(([city,entry])=>'  '+city+': '+JSON.stringify(entry)).join(',\n')+'\n};\n');
}
