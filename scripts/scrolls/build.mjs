// Offline only. The game ships the flattened WebP plates, never the source sheets.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {segments,writeIndex} from './index.mjs';
import {paintWater} from './water.mjs';
import {paintRamparts} from './ramparts.mjs';
import {paintLand} from './land.mjs';
import {paintScenery} from './scenery.mjs';
import {design} from './designs.mjs';
import {buildYards} from './east.mjs';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const root=new URL('../../src/assets/jade/battle/scrolls/',import.meta.url);
export async function renderScroll(spec){
  const canvas=createCanvas(spec.rows[0].length*spec.dx,spec.rows.length*spec.dy);
  const ctx=canvas.getContext('2d');
  await paintLand(ctx,spec);
  paintWater(ctx,spec);
  await paintScenery(ctx,spec);
  paintRamparts(ctx,spec);
  return canvas;
}

async function build(city){
  if(['濮阳','徐州'].includes(city))return buildYards();
  if(!city)await buildYards();
  const batch=segments.filter(s=>!city||s.city===city);
  if(!batch.length)throw new Error('没有找到画卷 '+city);
  const seen=new Set();
  let bytes=0;
  for(const spec of batch){
    const {sheet,row,col}=design(spec);
    const id=[sheet,row,col].join('/');
    if(seen.has(id))throw new Error('地表画卷重复 '+id);
    seen.add(id);
    const canvas=await renderScroll(spec);
    const buffer=canvas.toBuffer('image/webp',90);
    const file=new URL(spec.file,root);
    await mkdir(new URL('./',file),{recursive:true});
    await writeFile(file,buffer);
    bytes+=buffer.byteLength;
    console.log(spec.city,spec.from??'内城',spec.name,spec.file,canvas.width,canvas.height,buffer.length);
  }
  if(!city)writeIndex();
  console.log(batch.length+' 幅，'+(bytes/1048576).toFixed(2)+' MiB');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await build(process.argv[2]);
