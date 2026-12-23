import { eastYards, pngIndex, yardOrigin } from './eastIndex.js';
import { campaignFronts, surveyFront } from '../../game/BattleFronts.js';
import { CITY_POSITIONS } from '../../game/MapData.js';
import { FRONTS } from '../../game/SiegeScene.js';
import { scrollHash } from './scrollHash.js';
import { scrollIndex } from './scrollIndex.js';

const cities = Object.keys(CITY_POSITIONS);
const dx=80,dy=58;
export const frontRect = map => [0,0,map.width*dx,map.height*dy];

// A save owns its board. Verify both links: saved tiles to the current
// survey, then that survey to the actual edition of the painted assets.
export function paintedFront(map) {
  if (map?.scene !== FRONTS || !Object.hasOwn(campaignFronts, map.cityName)) return false;
  const { cityName, court, fronts, width, height, tiles, objective } = map;
  const city = campaignFronts[cityName], index = pngIndex[cityName] ?? scrollIndex[cityName];
  if (index?.court !== scrollHash(city.court)) return false;
  if (!Array.isArray(fronts) || ![1,2].includes(fronts.length) || !court || !objective ||
      !Array.isArray(tiles) || tiles.length!==height) return false;
  const seen = new Set();
  for (const front of fronts) {
    if (!Number.isInteger(front?.sourceId) || cities[front.sourceId] !== front.sourceName ||
        !Object.hasOwn(city.roads, front.sourceName) || seen.has(front.sourceId) ||
        index.roads?.[front.sourceName] !== scrollHash(city.roads[front.sourceName].rows)) return false;
    seen.add(front.sourceId);
  }
  const expected = surveyFront(city,fronts);
  if (map.offshore!==expected.offshore || width!==expected.width || height!==expected.height || objective.x!==expected.objective.x ||
      objective.y!==expected.objective.y) return false;
  const aligned=(a,b)=>['x','y','width','height','cropX','plate','sourceId'].every(k=>a[k]===b[k]);
  return aligned(court,expected.court) && fronts.every((f,i)=>aligned(f,expected.fronts[i])) &&
    expected.tiles.every((row,y)=>Array.isArray(tiles[y]) && tiles[y].length===width &&
      row.every((t,x)=>tiles[y][x]===t));
}

export async function frontArt(map,load) {
  if (!paintedFront(map)) return null;
  if (!pngIndex[map.cityName]) return composeScroll(map, load);
  const xu=map.cityName==='徐州';
  const [city,roads,yards]=await Promise.all([
    load(xu?'xuzhou-court.png':'puyang.png'),
    map.fronts.some(f=>f.plate!=null) ? load(xu?'xuzhou-roads.png':'puyang-roads.png') : null,
    load('front-yards.png')
  ]);
  const canvas=document.createElement('canvas');
  canvas.width=map.width*dx;
  canvas.height=map.height*dy;
  const c=canvas.getContext('2d');
  c.imageSmoothingQuality='high';
  const court=map.court;
  const bottom=court.height*dy;
  const cw=court.width*dx;
  // Joint attacks share the last row outside the gates. Leave space for
  // the connecting lane, but never stamp a second copy of the fort.
  c.fillStyle='#243929';
  c.fillRect(0,0,canvas.width,canvas.height);
  if(map.fronts.length>1) {
    for(let x=0;x<canvas.width;x+=cw){
      c.drawImage(roads,3,3,roads.width/2-6,32,x,bottom-dy,cw,dy);
    }
  }
  const crop=xu?[0,108,city.width,city.height-108]:[26,172,847,468];
  c.drawImage(city,...crop,court.x*dx,0,cw,bottom);
  for(const front of map.fronts){
    const {x,y,width,height,plate}=front;
    if(plate==null){
      c.drawImage(city,26,640,847,819,x*dx,y*dy,width*dx,height*dy);
      continue;
    }
    const w=roads.width/2,h=roads.height/2;
    const clip=[(plate%2)*w+3,Math.floor(plate/2)*h+3,w-6,h-6];
    c.drawImage(roads,...clip,x*dx,y*dy,width*dx,height*dy);
    // Feather the first strip of open ground into the city apron. No gate,
    // crossing or resource is moved by the blend.
    const strip=dy*.43;
    for(let i=1;i<=strip;i++){
      c.globalAlpha=1-i/strip;
      c.drawImage(roads,clip[0],clip[1],clip[2],2,x*dx,y*dy-i,width*dx,1);
    }
    c.globalAlpha=1;
  }
  for(const [i,[name,from,x,y,w,h]] of eastYards.entries()){
    if(name!==map.cityName)continue;
    const part=from?map.fronts.find(f=>f.sourceName===from):court;
    if(part)c.drawImage(yards,...yardOrigin(i),w*dx,h*dy,(part.x+x)*dx,(part.y+y)*dy,w*dx,h*dy);
  }
  return canvas;
}

// The new surveys have no frame or bleed. Keep pixel-to-cell scale exact,
// including the shorter half of an asymmetric two-column siege.
async function composeScroll(map, load) {
  const base = 'scrolls/' + cities.indexOf(map.cityName) + '/';
  const parts = [map.court, ...map.fronts];
  const images = await Promise.all(parts.map(async part => {
    const name = base + (part === map.court ? 'court' : part.sourceId) + '.webp';
    const image = await load(name);
    if (image?.width !== map.court.width * dx || image.height !== part.height * dy) {
      throw new Error('画卷尺寸与战场不符 ' + name);
    }
    return image;
  }));
  const canvas = document.createElement('canvas');
  canvas.width = map.width * dx;
  canvas.height = map.height * dy;
  const c = canvas.getContext('2d');
  c.fillStyle = '#243929';
  c.fillRect(0, 0, canvas.width, canvas.height);
  for (const [i, part] of parts.entries()) {
    if (part.cropX==null) c.drawImage(images[i], part.x * dx, part.y * dy);
    else {
      const w=part.width*dx, h=part.height*dy;
      c.drawImage(images[i],part.cropX*dx,0,w,h,part.x*dx,part.y*dy,w,h);
    }
  }
  if (map.offshore) return canvas;

  const court = images[0], apron = court.height - dy;
  const wing = map.court.x * dx;
  if (wing) {
    // Joint assaults extend the apron with plain cells only. Sample bare
    // earth away from the grass fringe and from the roads at gate sills.
    const rows = campaignFronts[map.cityName].court;
    const soil = [...rows.at(-1).matchAll(/\./g)].map(m=>m.index)
      .filter(x=>rows.at(-2)[x] !== '+');
    for (let x = 0; x < map.court.x; x++) {
      for (const col of [x, map.width - 1 - x]) {
        const src = soil[col % soil.length] * dx;
        c.drawImage(court, src + 10, apron + 10, dx - 20, dy - 14, col * dx, apron, dx, dy);
      }
    }
  }
  // Fade only the open road into the last pixels of the apron. Never copy
  // a ford, object, shoreline or off-board texture into a playable cell.
  for (const [i, front] of map.fronts.entries()) {
    const edge = map.tiles[map.court.height-1];
    const row = campaignFronts[map.cityName].roads[front.sourceName].rows[0]
      .replace(/[.g]/g,(t,x)=>['plain','grass'].includes(edge[front.x+x])?t:' ');
    for (const match of row.matchAll(/[.g]+/g)) {
      const x = match.index * dx, span = match[0].length * dx;
      for (let j = 0; j < 10; j++) {
        c.globalAlpha = (10 - j) / 11;
        c.drawImage(images[i + 1], x, j, span, 1, front.x * dx + x, court.height - 1 - j, span, 1);
      }
    }
  }
  c.globalAlpha = 1;
  return canvas;
}
