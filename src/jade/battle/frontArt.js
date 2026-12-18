import { campaignFronts } from '../../game/BattleFronts.js';
import { CITY_POSITIONS } from '../../game/MapData.js';
import { FRONTS } from '../../game/SiegeScene.js';
import { scrollHash } from './scrollHash.js';
import { scrollIndex } from './scrollIndex.js';

const cities = Object.keys(CITY_POSITIONS);
// These two original PNGs predate the per-road WebP build. Pin the measured
// surveys separately so a future map edit cannot reuse an old painted gate.
const pngIndex = {
  濮阳: { court: 's1-b2969187', roads: { 邺: 's1-0145a5fc', 徐州: 's1-fb1ab2f1', 许昌: 's1-cfb0ad12', 南皮: 's1-36e82c26' } },
  徐州: { court: 's1-8624144a', roads: { 濮阳: 's1-0733f205', 北海: 's1-3da178bb', 小沛: 's1-c0419546', 下邳: 's1-a0e4a50b' } }
};
const terrain = {
  ' ': null, '#': 'wall', '+': 'gate', '.': 'plain', g: 'grass', F: 'forest', M: 'mountain',
  K: 'camp', V: 'village', '~': 'river', f: 'ford', b: 'bridge', C: 'city'
};
const dx=80,dy=58;
export const frontRect = map => [0,0,map.width*dx,map.height*dy];

// A save owns its board. Verify both links: saved tiles to the current
// survey, then that survey to the actual edition of the painted assets.
export function paintedFront(map) {
  if (map?.scene !== FRONTS || !Object.hasOwn(campaignFronts, map.cityName)) return false;
  const { cityName, court, fronts, width, height, tiles, objective } = map;
  const city = campaignFronts[cityName], index = pngIndex[cityName] ?? scrollIndex[cityName];
  if (index?.court !== scrollHash(city.court)) return false;
  const w = city.court[0].length, h = city.court.length;
  if (!Array.isArray(fronts) || ![1, 2].includes(fronts.length) || !court ||
      !Array.isArray(tiles) || tiles.length !== height || !objective ||
      width !== (w + 1) * fronts.length - 1 || court.width !== w || court.height !== h ||
      court.x !== (width - w) / 2 || court.y !== 0) return false;
  const roads = [];
  for (const [i, front] of fronts.entries()) {
    if (!Number.isInteger(front?.sourceId) || cities[front.sourceId] !== front.sourceName ||
        !Object.hasOwn(city.roads, front.sourceName)) return false;
    const road = city.roads[front.sourceName];
    if (roads.includes(road) || front.x !== i * (w + 1) || front.y !== h ||
        front.width !== w || front.height !== road.rows.length || front.plate !== road.plate ||
        index.roads?.[front.sourceName] !== scrollHash(road.rows)) return false;
    roads.push(road);
  }
  if (height !== h + Math.max(...roads.map(r => r.rows.length))) return false;
  const empty = ' '.repeat(w);
  for (let y = 0; y < height; y++) {
    const row = tiles[y];
    if (!Array.isArray(row) || row.length !== width) return false;
    let line = y < h ? city.court[y].padStart(court.x + w).padEnd(width) :
      roads.map(road => road.rows[y - h] ?? empty).join(' ');
    if (fronts.length > 1 && y === h - 1) line = line.replaceAll(' ', '.');
    for (let x = 0; x < width; x++) {
      if (row[x] !== terrain[line[x]] || (line[x] === 'C' && (x !== objective.x || y !== objective.y))) return false;
    }
  }
  return true;
}

export async function frontArt(map,load) {
  if (!paintedFront(map)) return null;
  if (!pngIndex[map.cityName]) return composeScroll(map, load);
  const xu=map.cityName==='徐州';
  const [city,roads]=await Promise.all([
    load(xu?'xuzhou-court.png':'puyang.png'),
    load(xu?'xuzhou-roads.png':'puyang-roads.png')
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
    const strip=dy*.52;
    for(let i=1;i<=strip;i++){
      c.globalAlpha=1-i/strip;
      c.drawImage(roads,clip[0],clip[1],clip[2],2,x*dx,y*dy-i,width*dx,1);
    }
    c.globalAlpha=1;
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
    if (image?.width !== part.width * dx || image.height !== part.height * dy) {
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
  for (const [i, part] of parts.entries()) c.drawImage(images[i], part.x * dx, part.y * dy);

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
    const row = campaignFronts[map.cityName].roads[front.sourceName].rows[0];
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
