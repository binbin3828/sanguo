// After build.mjs, run node scripts/scrolls/proofs.mjs. Always read back the
// shipped WebPs: inspecting the pre-compression drawing would hide bad exports.
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { campaignFronts } from '../../src/game/BattleFronts.js';
import { newCities, segments } from './index.mjs';

const { createCanvas, loadImage, GlobalFonts } = createRequire(import.meta.url)('@napi-rs/canvas');
const inputs = new URL('../../src/assets/jade/battle/scrolls/', import.meta.url);
const output = new URL('../../docs/战场画卷/', import.meta.url);
const perSheet = 6;
const total = Math.ceil(newCities.length / perSheet);
const numerals = '一二三四五六七八九十';
const number = value => String(value).padStart(2, '0');
const families = new Set(GlobalFonts.families.map(font => font.family));
const sans = ['Hiragino Sans GB', 'PingFang SC', 'Noto Sans CJK SC', 'Source Han Sans SC',
  'Microsoft YaHei', 'WenQuanYi Zen Hei', 'Noto Sans SC', 'Arial Unicode MS'].find(f => families.has(f));
const serif = ['Songti SC', 'Noto Serif CJK SC', 'Source Han Serif SC', 'SimSun', 'Noto Serif SC']
  .find(f => families.has(f)) || sans;
if (!sans) throw new Error('图册需要中文字体，请安装思源黑体或 Noto Sans CJK SC。');

const width = 3720, margin = 88, gutter = 46, courtWidth = 930;
const header = 238, footer = 105, rowPadding = 129;
const paper = '#f4f0e4', tea = '#ebe3cf', ink = '#1f3631', pine = '#19372f';
const seal = '#9b3929', gold = '#c7a367', rule = '#cbbd9f', faded = '#5c685d';

const plateSize = s => [s.rows[0].length * s.dx, s.rows.length * s.dy];
const ratio = s => { const [w,h] = plateSize(s); return w / h; };
const readPlate = async spec => loadImage(await readFile(new URL(spec.file, inputs)));

function rowLayout(city) {
  const parts = segments.filter(spec => spec.city === city);
  const court = parts.find(spec => !spec.from);
  const roads = parts.filter(spec => spec.from);
  const slots = Math.max(roads.length, 3);
  const roadWidth = (width - margin*2 - courtWidth - slots*gutter) / slots;
  const height = Math.round(Math.min(642, Math.max(courtWidth / ratio(court),
    ...roads.map(s => roadWidth / ratio(s)))));
  return { city, court, roads, height, roadWidth };
}

// Each column gets the entire plate without stretching. Spare space in a row
// of one or two roads is reserved for labelled crops of actual route landmarks.
function details(roads) {
  if (roads.length > 2) return [];
  return roads.flatMap(spec => {
    const points = campaignFronts[spec.city].roads[spec.from].routes;
    return points.slice(0, roads.length === 1 ? 2 : 1).map(([name, x, y]) => ({ spec, name, x, y }));
  }).slice(0, 3-roads.length);
}

export async function renderSheet(page, load = readPlate) {
  const start = (page - 1) * perSheet;
  const cities = newCities.slice(start, start + perSheet);
  if (!Number.isInteger(page) || page < 1 || !cities.length) throw new RangeError('画卷页码超出范围');
  const rows = cities.map(rowLayout);
  const roads = rows.reduce((n, r) => n + r.roads.length, 0);
  const height = header + rows.reduce((h, row) => h + row.height + rowPadding, 0) + footer;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.textBaseline = 'middle';

  function rect(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  function line(color, x1,y1, x2,y2, weight = 2) {
    ctx.beginPath();
    ctx.moveTo(x1,y1);
    ctx.lineTo(x2,y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
  function text(str, x, y, size, color = ink, face = sans, bold = false, align = 'left') {
    ctx.textAlign = align;
    ctx.font = (bold ? 'bold ' : '') + size + 'px "' + face + '"';
    ctx.fillStyle = color;
    ctx.fillText(str,x,y);
    return ctx.measureText(str).width;
  }
  function frame(x,y,w,h) {
    rect('#52371722',x-2,y,w+6,h+5);
    rect('#847455',x-3,y-3,w+6,h+6);
    rect('#fffbeb',x-2,y-2,w+4,h+4);
  }
  function full(image, x,y, w,h) {
    const scale = Math.min(w/image.width,h/image.height);
    const dw = Math.round(image.width*scale), dh = Math.round(image.height*scale);
    const left = Math.round(x + (w-dw)/2), top = Math.round(y + (h-dh)/2);
    frame(left,top,dw,dh);
    ctx.drawImage(image,left,top,dw,dh);
  }
  function detail(image, {spec,x,y}, left,top,w,h) {
    // Art and route coordinates share an unpadded survey. Clamp a single crop
    // rectangle at the borders, so edge landmarks never introduce blank pixels.
    const scale = Math.max(w/image.width,h/image.height) * 1.92;
    const sw = w/scale, sh = h/scale;
    const sx = Math.min(image.width-sw, Math.max(0, (x+.5)*spec.dx-sw/2));
    const sy = Math.min(image.height-sh, Math.max(0, (y+.5)*spec.dy-sh/2));
    frame(left,top,w,h);
    ctx.drawImage(image,sx,sy,sw,sh,left,top,w,h);
  }
  function journey(spec, end, y) {
    const size = 30;
    const titleWidth = text(spec.city,end,y,size,faded,sans,false,'right');
    const x = end-titleWidth-12;
    line(seal,x-35,y,x,y,2.8);
    line(seal,x-10,y-8,x,y,2.8);
    line(seal,x-10,y+8,x,y,2.8);
    text(spec.from,x-46,y,size,faded,sans,false,'right');
  }

  // Title band and folio. A single, quiet paper tint distinguishes the common
  // inner court from the alternative approaches depicted to its right.
  rect(paper,0,0,width,height);
  rect(tea,0,header,margin+courtWidth+gutter/2,height-header-footer);
  rect(pine,0,0,width,header);
  rect(gold,0,header-8,width,4);
  rect(seal,margin,53,112,112);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#f0c692';
  ctx.strokeRect(margin+6,59,100,100);
  for (const [i,glyph] of [...'三国霸业'].entries()) {
    text(glyph,margin+34+(i%2)*44,85+Math.floor(i/2)*46,42,'#f7e8c8',serif,true,'center');
  }
  text('战场画卷',margin+155,105,92,paper,serif,true);
  line(gold,margin+583,62,margin+583,157);
  text('卷' + numerals[page-1],margin+625,105,56,'#e7ce99',serif,true);
  text(cities.join('　·　'),margin+938,109,44,'#ece8d5',serif);
  text(cities.length+' 城　 /　 '+roads+' 条来路',width-margin,109,37,'#e7ce99',sans,false,'right');

  let y = header;
  for (const [i,row] of rows.entries()) {
    const { city, court, roads, height: h, roadWidth: w } = row;
    const images = new Map();
    for (const spec of [court,...roads]) {
      const image = await load(spec);
      const [expectedW,expectedH] = plateSize(spec);
      if (image.width !== expectedW || image.height !== expectedH) {
        throw new Error('战场成品尺寸与地格不符 ' + spec.file + '，应为 ' + expectedW + '×' + expectedH);
      }
      images.set(spec,image);
    }
    const cy = y+52, top = y+95;
    if (i) line(rule,margin,y,width-margin,y);
    text(number(start+i+1),margin,cy,32,seal,sans,true);
    text(city,margin+76,cy-2,53,ink,serif,true);
    rect(seal,margin+221,cy-22,89,45);
    text('内城',margin+265,cy,28,paper,sans,true,'center');
    text(court.name,margin+337,cy,39,ink,serif,true);
    text(court.rows[0].length+' × '+court.rows.length+' 格',margin+courtWidth,cy,27,faded,sans,false,'right');
    full(images.get(court),margin,top,courtWidth,h);

    for (const [j,spec] of roads.entries()) {
      const x = Math.round(margin+courtWidth+gutter+j*(w+gutter));
      text(spec.name,x,cy,roads.length > 4 ? 36 : 41,ink,serif,true);
      journey(spec,x+w,cy);
      full(images.get(spec),x,top,w,h);
    }
    for (const [j,close] of details(roads).entries()) {
      const x = Math.round(margin+courtWidth+gutter+(roads.length+j)*(w+gutter));
      text(close.name,x,cy,39,ink,serif,true);
      text(close.spec.name+'  ·  局部',x+w,cy,28,seal,sans,false,'right');
      detail(images.get(close.spec),close,x,top,Math.round(w),h);
    }
    y += h + rowPadding;
  }
  line(gold,margin,y,width-margin,y,3);
  text('首列为内城。箭头从出兵城指向目标城。“局部”展示对应战场的地标近景。',margin,y+50,29,faded);
  text(number(page)+'   /   '+number(total),width-margin,y+50,32,seal,sans,true,'right');
  return canvas;
}

async function main() {
  // Refuse an incomplete source set before touching any previously built sheet.
  for (const spec of segments) await access(new URL(spec.file, inputs));
  await mkdir(output, { recursive: true });
  for (let page = 1; page <= total; page++) {
    const names = newCities.slice((page-1)*perSheet,page*perSheet);
    const name = number(page)+'-'+names[0]+'至'+names.at(-1)+'.jpg';
    const sheet = await renderSheet(page);
    const jpg = await sheet.encode('jpeg',91);
    await writeFile(new URL(name,output),jpg);
    console.log(name, sheet.width+'×'+sheet.height, Math.round(jpg.length/1024)+' KiB');
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
