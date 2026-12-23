import { terrainVisual, visualRoadCells } from './TerrainVisuals.js?v=20261212-joint-expedition';
import { isRiverTile, isWaterway } from './TerrainKinds.js';
import { footprintAt } from './TerrainShapes.js';
import { battleSeason, battleTerrainStyle, terrainClimates } from './BattleTerrainStyles.js';

const CELL = 64;
const GROUND_MARKS = 3200;
const atlasUrls = {
  original: new URL('../assets/images/battle-terrain.webp', import.meta.url),
  regional: new URL('../assets/images/battle-terrain-regional.webp', import.meta.url),
  camp: new URL('../assets/images/battle-camp.webp', import.meta.url)
};

const weatherTone = {
  阴: ['#687e7c', .13],
  风: ['#c6c49e', .07],
  雨: ['#526f87', .15],
  冰雹: ['#b3c7d2', .15]
};
const directions = [
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 }
];
// Each square samples its four neighboring tile centers. Outline points lie
// halfway between different terrain types, so every tile keeps its real center.
const points = [
  [0, 0], [1, 0], [1, 1], [0, 1], [.5, 0], [1, .5], [.5, 1], [0, .5]
];
const regionsByCorners = [
  [], [[0, 4, 7]], [[4, 1, 5]], [[0, 1, 5, 7]],
  [[5, 2, 6]], [[0, 4, 7], [5, 2, 6]], [[4, 1, 2, 6]], [[0, 1, 2, 6, 7]],
  [[7, 6, 3]], [[0, 4, 6, 3]], [[4, 1, 5], [7, 6, 3]], [[0, 1, 5, 6, 3]],
  [[7, 5, 2, 3]], [[0, 4, 5, 2, 3]], [[4, 1, 2, 3, 7]], [[0, 1, 2, 3]]
];
const shoresByCorners = [
  [], [[4, 7]], [[4, 5]], [[5, 7]],
  [[5, 6]], [[4, 7], [5, 6]], [[4, 6]], [[6, 7]],
  [[6, 7]], [[4, 6]], [[4, 5], [6, 7]], [[5, 6]],
  [[5, 7]], [[4, 5]], [[4, 7]], []
];
const random = (x, y, salt = 0) => {
  let n = Math.imul(x + 931, 374761393) ^ Math.imul(y + 673, 668265263) ^ Math.imul(salt + 13, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const atlasPromises = new Map();
let paintedCache;

function loadAtlas(sheet) {
  if (atlasPromises.has(sheet)) return atlasPromises.get(sheet);
  const pending = new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => { atlasPromises.delete(sheet); resolve(null); };
    image.src = atlasUrls[sheet].href;
  });
  atlasPromises.set(sheet, pending);
  return pending;
}

function terrainCells(map, condition) {
  const area = new Path2D(), edge = new Path2D();
  const tile = (x, y) => map.tiles[Math.max(0, Math.min(y, map.height - 1))][Math.max(0, Math.min(x, map.width - 1))];
  for (let y = -1; y < map.height; y++) {
    for (let x = -1; x < map.width; x++) {
      let mask = 0;
      for (let i = 0; i < 4; i++) {
        const [dx, dy] = points[i];
        if (condition(tile(x + dx, y + dy))) mask |= 1 << i;
      }
      if (!mask) continue;
      const append = (path, vertices) => {
        for (let i = 0; i < vertices.length; i++) {
          const [px, py] = points[vertices[i]];
          if (i) path.lineTo(x + .5 + px, y + .5 + py);
          else path.moveTo(x + .5 + px, y + .5 + py);
        }
      };
      for (const polygon of regionsByCorners[mask]) {
        append(area, polygon);
        area.closePath();
      }
      for (const segment of shoresByCorners[mask]) append(edge, segment);
    }
  }
  return { area, edge };
}

function line(ctx, path, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

function paintGround(ctx, map, palette) {
  ctx.fillStyle = palette.ground;
  ctx.fillRect(0, 0, map.width, map.height);
  for (let i = 0; i < 160; i++) {
    const x = random(i, 6) * map.width, y = random(i, 7) * map.height;
    const radius = .65 + random(i, 8) * 2.4;
    const wash = ctx.createRadialGradient(x, y, 0, x, y, radius);
    wash.addColorStop(0, i % 2 ? '#4b603633' : '#f6dfaa59');
    wash.addColorStop(1, '#0000');
    ctx.fillStyle = wash;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  for (const [type, color, opacity] of [
    ['grass', palette.grass, .86], ['forest', palette.wood, .90], ['mountain', palette.rock, .85]
  ]) {
    const { area } = terrainCells(map, tile => tile === type);
    ctx.globalAlpha = opacity;
    ctx.filter = 'blur(3px)';
    ctx.fillStyle = color;
    ctx.fill(area);
  }
  ctx.filter = 'none';
  for (let i = 0; i < GROUND_MARKS; i++) {
    const x = random(i, 1) * map.width, y = random(i, 2) * map.height;
    ctx.globalAlpha = .07 + random(i, 3) * .10;
    ctx.fillStyle = i % 3 ? '#3b5236' : '#f5dfa9';
    ctx.beginPath();
    ctx.ellipse(x, y, .035 + random(i, 4) * .35, .012 + random(i, 5) * .055, .13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function paintGrassBlades(ctx, map) {
  const blades = new Path2D();
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (map.tiles[y][x] !== 'grass' || random(x, y, 90) < .47) continue;
      const px = x + .25 + random(x, y, 91) * .50;
      const py = y + .35 + random(x, y, 92) * .35;
      const lean = .035 + random(x, y, 93) * .06;
      blades.moveTo(px - .07, py);
      blades.quadraticCurveTo(px - .065, py - .05, px - .04, py - .08);
      blades.moveTo(px, py);
      blades.quadraticCurveTo(px + .01, py - .085, px + lean, py - .13);
    }
  }
  line(ctx, blades, .024, '#445a397a');
}

function paintFields(ctx, map, palette, roads, season) {
  if (palette.details !== 'fields') return;
  for (let y = 0; y < map.height - 1; y += 2) {
    for (let x = 0; x < map.width - 1; x += 2) {
      const layout = random(x, y, 70);
      if (layout < .26) continue;
      const cells = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
      if (cells.some(([cx, cy]) => {
        const kind = map.tiles[cy][cx];
        return (kind !== 'plain' && kind !== 'grass') || roads.has(cx + ',' + cy);
      })) continue;
      ctx.save();
      ctx.translate(x + .18, y + .21);
      if (layout > .60) {
        ctx.translate(1.49, 0);
        ctx.rotate(Math.PI / 2);
      }
      ctx.fillStyle = season === 'winter' ? '#8b86733b' : season === 'autumn' ? '#d5b3766e' : '#77845345';
      ctx.fillRect(0, 0, 1.39, 1.08);
      const furrows = new Path2D();
      for (let i = 0; i < 6; i++) {
        const row = .13 + i * .16;
        furrows.moveTo(.09, row);
        furrows.quadraticCurveTo(.73, row - .025, 1.28, row + .015);
      }
      line(ctx, furrows, .023, '#665d3c45');
      ctx.restore();
    }
  }
}

function paintRiver(ctx, map, palette) {
  const { area, edge } = terrainCells(map, isWaterway);
  if (map.template === 5) {
    ctx.save();
    ctx.clip(terrainCells(map, tile => !isWaterway(tile)).area);
    ctx.filter = 'blur(4px)';
    line(ctx, edge, .85, palette.bank);
    line(ctx, edge, .31, '#ded0ac');
    ctx.restore();
  }
  ctx.filter = 'blur(3px)';
  line(ctx, edge, .28, palette.bank);
  ctx.filter = 'none';
  line(ctx, edge, .105, '#4f655e8c');
  ctx.fillStyle = palette.water;
  ctx.fill(area);
  ctx.save();
  ctx.clip(area);
  ctx.globalAlpha = .27;
  line(ctx, edge, .16, palette.ripple);
  const ripples = new Path2D(), shadow = new Path2D();
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (!isWaterway(map.tiles[y][x])) continue;
      if (map.tiles[y][x] === 'ford') {
        ctx.fillStyle = '#e8f9ca';
        ctx.fillRect(x, y, 1, 1);
      }
      const vertical = isWaterway(map.tiles[y - 1]?.[x]) && isWaterway(map.tiles[y + 1]?.[x]) &&
        !(isWaterway(map.tiles[y]?.[x - 1]) && isWaterway(map.tiles[y]?.[x + 1]));
      for (let i = 0; i < 8; i++) {
        const start = random(x, y, 11 + i);
        const along = random(x, y, 34 + i);
        const length = .13 + random(x, y, 60 + i) * .64;
        const path = i % 3 ? ripples : shadow;
        if (vertical) {
          path.moveTo(x + start, y + along);
          path.quadraticCurveTo(x + start - .085, y + along + length * .52, x + start - .035, y + along + length);
        } else {
          path.moveTo(x + along, y + start);
          path.quadraticCurveTo(x + along + length * .52, y + start - .085, x + along + length, y + start - .035);
        }
      }
    }
  }
  line(ctx, shadow, .047, '#263d4b');
  line(ctx, ripples, .017, palette.ripple);
  ctx.restore();
}

function sprite(ctx, atlas, column, row, x, y, width, height = width, mirror = false) {
  const sw = atlas.naturalWidth / 4;
  const sh = atlas.naturalHeight / 3;
  ctx.save();
  ctx.translate(x, y);
  if (mirror) ctx.scale(-1, 1);
  ctx.drawImage(atlas, column * sw + 1, row * sh + 1, sw - 2, sh - 2, -width / 2, -height / 2, width, height);
  ctx.restore();
}

function paintLandscape(ctx, map, palette, atlas, roads) {
  for (const [kind, row, size] of [['mountain', 1, 1.65], ['forest', 0, 1.62]]) {
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (map.tiles[y][x] !== kind) continue;
        const offset = random(x, y, row);
        const onRoad = roads.has(x + ',' + y);
        const neighbors = directions.filter(({ dx, dy }) => map.tiles[y + dy]?.[x + dx] === kind);
        const dense = neighbors.length >= 3;
        if (dense && offset < .31 && !onRoad) continue;
        const lean = neighbors.reduce((sum, { dx, dy }) => ({ x: sum.x + dx, y: sum.y + dy }), { x: 0, y: 0 });
        const px = x + .42 + offset * .17 + lean.x * .13;
        const py = y + .41 + random(x, y, 3) * .16 + lean.y * .08;
        const scale = size * (dense ? .91 + random(x, y, 5) * .39 : .67 + random(x, y, 5) * .16);
        ctx.globalAlpha = onRoad ? .77 : .87 + offset * .13;
        sprite(ctx, atlas, palette.column, row, px, py, scale, scale * .84, offset > .51);
      }
    }
  }
  ctx.globalAlpha = 1;
}

function paintRoads(ctx, map, palette, roads) {
  const road = new Path2D();
  for (const key of roads) {
    const [x, y] = key.split(',').map(Number);
    if (isWaterway(map.tiles[y][x])) continue;
    const exits = directions.filter(({ dx, dy }) =>
      roads.has((x + dx) + ',' + (y + dy)) ||
      (x + dx === map.objective.x && y + dy === map.objective.y));
    if (!exits.length) continue;
    const [a, b] = exits;
    if (exits.length === 2) {
      road.moveTo(x + .5 + a.dx * .51, y + .5 + a.dy * .51);
      road.quadraticCurveTo(x + .5, y + .5, x + .5 + b.dx * .51, y + .5 + b.dy * .51);
    } else {
      for (const { dx, dy } of exits) {
        road.moveTo(x + .5, y + .5);
        road.lineTo(x + .5 + dx * .51, y + .5 + dy * .51);
      }
    }
  }
  ctx.filter = 'blur(2px)';
  const width = palette.fortScale ? .27 : .18;
  line(ctx, road, width + .12, '#8b775480');
  ctx.filter = 'none';
  line(ctx, road, width, palette.road);
  line(ctx, road, .021, '#fbdfae5c');
}

function paintBridge(ctx, map, x, y) {
  const deck=footprintAt(map,x,y);
  const vertical=terrainVisual(map,x,y)==='bridge-v';
  const paired=deck&&(vertical ? deck.right>deck.left : deck.bottom>deck.top);
  if(paired&&(vertical ? x!==deck.left : y!==deck.top))return;
  ctx.save();
  ctx.translate(x+(paired&&vertical ? 1 : .5),y+(paired&&!vertical ? 1 : .5));
  if (vertical) ctx.rotate(Math.PI / 2);
  if (paired) ctx.scale(1,3);
  ctx.fillStyle = '#574a36';
  ctx.fillRect(-.54, -.29, 1.08, .58);
  ctx.fillStyle = '#d8ad6a';
  ctx.fillRect(-.54, -.24, 1.08, .48);
  const planks = new Path2D();
  for (let i = 0; i < 8; i++) {
    planks.moveTo(-.49 + i * .14, -.23);
    planks.lineTo(-.49 + i * .14, .23);
  }
  line(ctx, planks, .026, '#695137');
  ctx.restore();
}

function paintHarborPiers(ctx, map) {
  const { area, edge } = terrainCells(map, tile => tile === 'bridge');
  ctx.fillStyle = '#ceaa70';
  ctx.fill(area);
  ctx.save();
  ctx.clip(area);
  const planks = new Path2D();
  for (let x = 0; x < map.width; x += .19) {
    planks.moveTo(x, 0);
    planks.lineTo(x, map.height);
  }
  line(ctx, planks, .021, '#614e37');
  ctx.restore();
  line(ctx, edge, .08, '#66583f');
}

function paintStructures(ctx, map, palette, atlases) {
  const fort = palette.fort ?? palette;
  const fortScale = palette.fortScale ?? 1;
  const harbor = map.template === 5;
  if (harbor) paintHarborPiers(ctx, map);
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const kind = map.tiles[y][x];
      if (kind === 'bridge' && !harbor) paintBridge(ctx, map, x, y);
      if (kind === 'city') sprite(ctx, atlases[fort.sheet], fort.column, 2,
        x + .5, y + .26 - .55 * (fortScale - 1), 1.80 * fortScale, 1.65 * fortScale);
      if (kind !== 'village' && kind !== 'camp') continue;
      const hall = footprintAt(map,x,y)?.hall;
      if (hall && (hall.x !== x || hall.y !== y)) continue;
      ctx.save();
      ctx.translate(x,y);
      if (hall) {
        ctx.beginPath();
        ctx.rect(0,0,hall.side,hall.side);
        ctx.clip();
        ctx.scale(hall.side,hall.side);
      }
      if (kind === 'village') sprite(ctx, atlases.original, 3, 2, .5, .49, 1.26, 1.14);
      else paintCamp(ctx, 0, 0, atlases.camp);
      ctx.restore();
    }
  }
}

export function paintCityWalls(ctx, map) {
  if (!map.hasWalls) return;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const kind = map.tiles[y][x];
    if (kind !== 'wall' && kind !== 'gate') continue;
    if (kind==='gate' && map.terrainGuide && map.tiles[y][x-1]==='gate') continue;
    const pair = kind==='gate' && map.terrainGuide && map.tiles[y][x+1]==='gate';
    ctx.save();
    ctx.translate(x + (pair ? 1 : .5), y + .5);
    if (pair) ctx.scale(2,1);
    const horizontal = ['wall', 'gate'].includes(map.tiles[y][x - 1]) || ['wall', 'gate'].includes(map.tiles[y][x + 1]);
    if (!horizontal) ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#443d34';
    ctx.fillRect(-.5, -.33, 1, .72);
    ctx.fillStyle = '#918572';
    ctx.fillRect(-.5, -.37, 1, .46);
    for (const dx of [-.48, -.12, .24]) {
      ctx.fillStyle = '#595044';
      ctx.fillRect(dx, -.44, .22, .17);
      ctx.fillStyle = '#c3b39a';
      ctx.fillRect(dx, -.45, .22, .07);
    }
    if (kind === 'gate') {
      ctx.fillStyle = '#b89a68';
      ctx.fillRect(-.32, -.48, .64, .96);
      ctx.fillStyle = '#693d29';
      ctx.fillRect(-.38, -.39, .09, .7);
      ctx.fillRect(.29, -.39, .09, .7);
    }
    ctx.restore();
  }
}

function paintCamp(ctx, x, y, art) {
  if (art) {
    const width = 1.28;
    const height = width * art.naturalHeight / art.naturalWidth;
    // Keep the entrance near the tile's front edge, with overhang above and to the sides.
    ctx.drawImage(art, x + (1 - width) / 2, y + .98 - height, width, height);
    return;
  }

  ctx.save();
  ctx.translate(x, y);
  for (const [left, top] of [[.17, .45], [.43, .18]]) {
    const tent = new Path2D();
    tent.moveTo(left, top + .30);
    tent.lineTo(left + .18, top);
    tent.lineTo(left + .36, top + .10);
    tent.lineTo(left + .48, top + .37);
    tent.closePath();
    ctx.fillStyle = '#bb9360';
    ctx.fill(tent);
    line(ctx, tent, .027, '#665541');
    const seam = new Path2D();
    seam.moveTo(left + .18, top);
    seam.lineTo(left + .28, top + .34);
    line(ctx, seam, .025, '#e9cf9d');
  }
  ctx.restore();
}

function paintBankDetails(ctx, map, palette, atlas) {
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const kind = map.tiles[y][x];
      if (kind !== 'grass' && kind !== 'plain') continue;
      const shore = directions.find(({ dx, dy }) => isRiverTile(map.tiles[y + dy]?.[x + dx]));
      const shoreDensity = palette.details === 'reeds' || palette.details === 'shore' ? .57 : .28;
      if (!shore || random(x, y, 15) > shoreDensity) continue;
      const rocky = palette.details === 'scrub' || palette.details === 'shore';
      const rocks = random(x, y, 16) < (rocky ? .88 : .35);
      sprite(ctx, atlas, 3, rocks ? 1 : 0, x + .5 + shore.dx * .30, y + .5 + shore.dy * .30, .52, .37);
    }
  }
}

function paintSeason(ctx, map, climate, season) {
  if (!season) return;
  const [color, opacity] = climate[season];
  const { area } = terrainCells(map, tile => !isWaterway(tile));
  ctx.fillStyle = color;
  ctx.globalAlpha = opacity * .68;
  ctx.fill(area);
  ctx.globalAlpha = 1;
  if (season !== 'winter' || !climate.frost) return;

  const frost = new Path2D();
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const tile = map.tiles[y][x];
      if (tile !== 'grass' && tile !== 'mountain') continue;
      if (random(x, y, 77) >= climate.frost) continue;
      frost.moveTo(x + .34, y + .46);
      frost.quadraticCurveTo(x + .5, y + .38, x + .65, y + .44);
      frost.moveTo(x + .42, y + .56);
      frost.lineTo(x + .73, y + .55);
    }
  }
  line(ctx, frost, .032, '#e7e9db76');
}

function paintWeather(ctx, map, weather, climate) {
  const [color, baseOpacity] = weatherTone[weather];
  const strength = weather === '风' ? climate.wind : weather === '雨' ? climate.rain : 1;
  ctx.globalAlpha = baseOpacity * strength;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, map.width, map.height);
  ctx.globalAlpha = 1;
  if (weather === '雨') paintRainRipples(ctx, map, strength);
}

function paintRainRipples(ctx, map, strength) {
  const drops = new Path2D();
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (!isRiverTile(map.tiles[y][x]) || random(x, y, 81) > strength * .43) continue;
      const cx = x + .31 + random(x, y, 82) * .36;
      const cy = y + .31 + random(x, y, 83) * .36;
      drops.moveTo(cx + .10, cy);
      drops.ellipse(cx, cy, .10, .047, 0, 0, Math.PI * 2);
    }
  }
  line(ctx, drops, .015, '#d7e7e191');
}

function paintGrid(ctx, map) {
  const grid = new Path2D();
  for (let x = 1; x < map.width; x++) {
    grid.moveTo(x, 0);
    grid.lineTo(x, map.height);
  }
  for (let y = 1; y < map.height; y++) {
    grid.moveTo(0, y);
    grid.lineTo(map.width, y);
  }
  line(ctx, grid, .024, '#2435293b');
}

function renderTerrain(map, palette, atlases, season, climate) {
  const bitmap = document.createElement('canvas');
  bitmap.width = map.width * CELL;
  bitmap.height = map.height * CELL;
  const ctx = bitmap.getContext('2d');
  ctx.scale(CELL, CELL);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.imageSmoothingQuality = 'high';
  const roads = visualRoadCells(map);
  paintGround(ctx, map, palette);
  paintFields(ctx, map, palette, roads, season);
  paintGrassBlades(ctx, map);
  paintSeason(ctx, map, climate, season);
  paintLandscape(ctx, map, palette, atlases[palette.sheet], roads);
  paintRiver(ctx, map, palette);
  paintBankDetails(ctx, map, palette, atlases[palette.sheet]);
  paintRoads(ctx, map, palette, roads);
  paintStructures(ctx, map, palette, atlases);
  paintCityWalls(ctx, map);
  return bitmap;
}

export async function drawPaintedTerrain(canvas, battle, cityName, month, painting) {
  const { map } = battle;
  const palette = battleTerrainStyle(cityName, map.template);
  if (!palette) return false;
  const climate = terrainClimates[palette.climate];
  if (painting) return drawSurface(canvas, battle, painting, climate);
  const sheets = new Set(['original', palette.sheet, palette.fort?.sheet ?? palette.sheet]);
  if (map.tiles.some(row => row.includes('camp'))) sheets.add('camp');
  const entries = await Promise.all([...sheets].map(async sheet => [sheet, await loadAtlas(sheet)]));
  if (!canvas.isConnected || entries.some(([sheet, atlas]) => sheet !== 'camp' && !atlas)) return false;
  const atlases = Object.fromEntries(entries);
  const season = battleSeason(month);
  if (paintedCache?.map !== map || paintedCache.palette !== palette || paintedCache.season !== season
    || paintedCache.campArt !== atlases.camp) {
    const bitmap = renderTerrain(map, palette, atlases, season, climate);
    paintedCache = { map, palette, season, campArt: atlases.camp, bitmap };
  }
  return drawSurface(canvas,battle,paintedCache.bitmap,climate);
}

function drawSurface(canvas,{map,weather},bitmap,climate) {
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0);
  ctx.scale(canvas.width/map.width, canvas.height/map.height);
  ctx.lineCap = 'round';
  if (Object.hasOwn(weatherTone, weather)) {
    paintWeather(ctx, map, weather, climate);
  }
  paintGrid(ctx, map);
  canvas.classList.add('is-painted');
  return true;
}
