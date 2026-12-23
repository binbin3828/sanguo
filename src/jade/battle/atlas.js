import { paintVerge } from './verge.js';
import { FRONTS, isSiege } from '../../game/SiegeScene.js';
import { frontArt } from './frontArt.js';
import { PUYANG } from '../../game/Puyang.js';
import { cityScene } from './cityScenes.js';
import { battleArt } from '../art.js';
import { citadels, nativeTerrain, regionFrame } from './regions.js';

const officerTypes = { 骑兵:0, 步兵:1, 弓兵:2, 水兵:3, 水军:3, 极兵:5, 玄兵:6 };

export const asset = name => new URL('../../assets/jade/battle/' + name, import.meta.url).href;

function slice(PIXI, source, x, y, w, h) {
  return new PIXI.Texture({ source, frame:new PIXI.Rectangle(x, y, w, h) });
}

// A missing foliage sheet must not turn the gap between two approach roads
// into an apparent crossing. The survey and the live field share this mask.
function plainVerge(map) {
  const canvas = document.createElement('canvas'), cell = 8;
  canvas.width = map.width * cell;
  canvas.height = map.height * cell;
  const c = canvas.getContext('2d');
  c.fillStyle = '#162f28db';
  map.tiles.forEach((row, y) => row.forEach((tile, x) => {
    if (tile === null) c.fillRect(x * cell, y * cell, cell, cell);
  }));
  return canvas;
}

// Each battlefield owns its GPU textures. A long campaign must release the
// previous map's pages when the next battle starts, including replay sheets.
export async function battlefieldAtlas(PIXI, units, map, month) {
  const labels = new Map(), people = new Map();
  const owned = new Set();
  const from = media => {
    const texture = PIXI.Texture.from(media, true);
    owned.add(texture);
    return texture;
  };
  async function imageFor(url) {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  }
  async function page(url) {
    const {source}=from(await imageFor(url));
    source.autoGenerateMipmaps=true;
    return source;
  }

  // A two-front siege can draw forty distinct officers from many source
  // sheets. Pack the active cast only, at native resolution. A sheet decoder
  // releases its source image before loading the next one, and no idle pages
  // from the rest of the roster are held on the GPU.
  async function castAtlas(){
    const pages=new Map(),names=new Set(units.map(u=>u.name));
    for (const name of names){
      const rect=battleArt(name);
      if(!rect)continue;
      if(!pages.has(rect.url))pages.set(rect.url,[]);
      pages.get(rect.url).push({...rect,name});
    }
    if(!pages.size)return;
    const boxes=[...pages.values()].flat(), gap=8;
    const size=Math.min(384,Math.max(...boxes.map(k=>Math.max(k.width,k.height))))+gap*2;
    const span=Math.min(Math.ceil(Math.sqrt(boxes.length)),Math.floor(2048/size));
    const sheets=[];
    boxes.forEach((entry,i)=>{
      const sheet=Math.floor(i/(span*span));
      if(!sheets[sheet]){
        const canvas=document.createElement('canvas');
        canvas.width=span*size;
        canvas.height=Math.min(span,Math.ceil((boxes.length-i)/span))*size;
        sheets[sheet]=canvas;
      }
      entry.u=i%span*size+gap;
      entry.v=Math.floor(i/span)%span*size+gap;
      entry.sheet=sheet;
    });
    const queue=Array.from(pages.entries());
    async function copyPage(){
      while(queue.length){
        const [url,frames]=queue.shift();
        try{
          const source=await imageFor(url);
          for(const f of frames){
            const ratio=Math.min(1,(size-2*gap)/Math.max(f.width,f.height));
            f.w=Math.round(f.width*ratio);f.h=Math.round(f.height*ratio);
            const c=sheets[f.sheet].getContext('2d');
            c.drawImage(source,f.x,f.y,f.width,f.height,f.u,f.v,f.w,f.h);
          }
        }catch(error){ console.warn('武将形象载入失败，使用兵种造型',url,error); }
      }
    }
    await Promise.all([copyPage(),copyPage(),copyPage()]);
    const sources=sheets.map(canvas=>{
      const {source}=from(canvas);
      source.autoGenerateMipmaps=true;
      return source;
    });
    for(const f of boxes)if(f.w&&f.h)people.set(f.name,{
      texture:slice(PIXI,sources[f.sheet],f.u,f.v,f.w,f.h),armsType:f.armsType
    });
  }
  // Decode the relevant sheets only, then pack the city's three small
  // frames into one texture. Do not retain unused regional pages on the GPU.
  async function district() {
    const city = citadels.get(map?.cityName);
    if (!city) return [];
    const { tree, crags } = nativeTerrain(map, month);
    const frames = [city, {page:'coast',index:tree}];
    if (crags !== null) frames.push({page:'coast',index:crags});
    const surface = document.createElement('canvas');
    const side = 336;
    surface.width = side * frames.length;
    surface.height = side;
    const ctx = surface.getContext('2d');
    for (const key of new Set(frames.map(item => item.page))) {
      const image = await imageFor(asset(key + '.webp'));
      frames.forEach(({page,index}, i) => {
        if (page !== key) return;
        const [x,y,w,h] = regionFrame(page,index);
        ctx.drawImage(image,x,y,w,h,i*side+8,8,320,320);
        // Break the rectangular foot of the illustrated peaks into the
        // ground wash. Buildings keep a solid sill and flagpole sockets.
        if (i === 2) {
          ctx.save();
          const fade=ctx.createLinearGradient(0,269,0,327);
          fade.addColorStop(0,'#ffffff00');
          fade.addColorStop(.68,'#ffffff5f');
          fade.addColorStop(1,'#fff');
          ctx.globalCompositeOperation='destination-out';
          ctx.fillStyle=fade;
          ctx.fillRect(i*side+8,269,320,59);
          ctx.restore();
        }
      });
    }
    const {source} = from(surface);
    source.autoGenerateMipmaps = true;
    return frames.map((_, i) => slice(PIXI, source, i*side+8,8,320,320));
  }
  // Share the same emblems with the HTML grid and the instruction strip.
  async function targetBadge(kind) {
    const image=await imageFor(new URL('../../assets/images/'+kind+'-target.svg',import.meta.url).href);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=96;
    canvas.getContext('2d').drawImage(image,0,0,96,96);
    const texture=from(canvas);
    texture.source.autoGenerateMipmaps=true;
    return texture;
  }
  const han = map.scene==='han-river-v1';
  const scene = cityScene(map);
  const painting = map.scene===PUYANG ? 'puyang.png' : han ? 'xiangyang.png' : scene && 'cities/'+scene.id+'.webp';
  let terrainPage, unitPage, regional, guardianPage, panorama, junk, verge, attackBadge, skillBadge;
  const dispose = () => {
    for (const page of owned) page.destroy(true);
    owned.clear();
  };
  try {
    const pages = await Promise.allSettled([page(asset('terrain.png')),page(asset('units.png')),
      district().catch(error => { console.warn('城楼画卷未载入，使用通用城楼',error); return []; }),
      page(asset('guardians.webp')).catch(() => null),
      (map.scene === FRONTS ? frontArt(map,name=>imageFor(asset(name))) : painting ? imageFor(asset(painting)) : Promise.resolve(null)).catch(error => { console.warn('战场画卷加载失败，使用地形视图',error); return null; }),
      han || scene?.sails ? imageFor(asset('han-junk.png')).catch(() => null) : null,
      paintVerge(map,name=>imageFor(asset(name))).catch(()=>plainVerge(map)),
      targetBadge('attack'),targetBadge('skill'),castAtlas()]);
    for(const p of pages)if(p.status==='rejected')throw p.reason;
    [terrainPage,unitPage,regional,guardianPage,panorama,junk,verge,attackBadge,skillBadge]=pages.map(p=>p.value);
  } catch (error) { dispose(); throw error; }
  const w = terrainPage.width / 4, h = terrainPage.height / 3;
  const terrain = Array.from({ length:12 }, (_,i) =>
    slice(PIXI, terrainPage, i % 4 * w, Math.floor(i / 4) * h, w, h));
  if (regional[0]) terrain[8] = regional[0];
  if (regional[1]) terrain[3] = regional[1];
  if (regional[2]) terrain[4] = regional[2];
  const x = [0,313,634,937,unitPage.width], y = [0,307,622,933,unitPage.height];
  const troops = Array.from({ length:16 }, (_,i) => {
    const c = i % 4, r = Math.floor(i / 4);
    return slice(PIXI, unitPage, x[c], y[r], x[c+1]-x[c], y[r+1]-y[r]);
  });

  // A thin backlight separates a mounted guard from the dark tiled roof.
  // Cache the small cutout, just like the officer labels, across turns.
  const guards=new Map();
  function outlinedGuard(texture){
    if(guards.has(texture))return guards.get(texture);
    const {source,frame}=texture;
    const canvas=document.createElement('canvas');
    const ratio=Math.min(1,192/Math.max(frame.width,frame.height));
    const w=canvas.width=Math.round(frame.width*ratio);
    const h=canvas.height=Math.round(frame.height*ratio);
    const ctx=canvas.getContext('2d');
    const draw=(x,y)=>ctx.drawImage(source.resource,frame.x,frame.y,frame.width,frame.height,x,y,w,h);
    for(let i=0;i<8;i++)draw(4*Math.cos(i*Math.PI/4),4*Math.sin(i*Math.PI/4));
    ctx.globalCompositeOperation='source-in';
    ctx.fillStyle='#ffe7aae0';
    ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='source-over';
    draw(0,0);
    const result=from(canvas);
    result.source.autoGenerateMipmaps=true;
    guards.set(texture,result);
    return result;
  }

  function soldier(unit, aboard, guard=false) {
    const slot = aboard ? 4 : officerTypes[unit.armsType] ?? 1;
    const enemy = unit.side === 'enemy';
    const named = people.get(unit.name);
    const mismatched = named && officerTypes[named.armsType] !== undefined && officerTypes[named.armsType] !== officerTypes[unit.armsType];
    const unique = isSiege(map) && mismatched ? null : named?.texture;
    const base = troops[(enemy ? 8 : 0) + (slot === 0 && unit.isRuler ? 7 : slot)];
    return {
      texture:guard ? outlinedGuard(unique || base) : unique || base,
      naturalRight:unique ? false : enemy,
      vessel:aboard&&!!unique,
      changed:unique && mismatched,
      size:aboard&&unique ? 51 : unit.isRuler ? 74 : (slot === 0 || aboard ? 70 : 67)
    };
  }

  // Cache rendered CJK labels, avoiding a new GPU allocation on every rerender.
  const textScale=6;
  function tag(text, background = '#173b36', fg = '#fff4c9', size = 14) {
    const key = [text,background,fg,size].join('|');
    if (!labels.has(key)) {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const font = 'bold ' + size + 'px KaiTi, STKaiti, "Microsoft YaHei", serif';
      ctx.font = font;
      const width = Math.ceil(ctx.measureText(text).width) + 13, height = size + 7;
      canvas.width = width * textScale;
      canvas.height = height * textScale;
      ctx.scale(textScale,textScale);
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.beginPath();
      ctx.moveTo(4, 1); ctx.lineTo(width-4, 1); ctx.lineTo(width-1, 4); ctx.lineTo(width-1, height-4);
      ctx.lineTo(width-4, height-1); ctx.lineTo(4, height-1); ctx.lineTo(1, height-4); ctx.lineTo(1, 4);
      ctx.closePath();
      ctx.fillStyle = background; ctx.fill();
      ctx.strokeStyle = fg; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = fg; ctx.fillText(text, width / 2, height / 2 + .5);
      const texture=from(canvas);
      texture.source.autoGenerateMipmaps=true;
      labels.set(key, texture);
    }
    const sprite = new PIXI.Sprite(labels.get(key));
    sprite.anchor.set(.5);
    sprite.scale.set(1/textScale);
    return sprite;
  }
  const guardians = guardianPage ? [0,1,2,3].map(i => {
    const w = guardianPage.width / 2, h = guardianPage.height / 2;
    return slice(PIXI, guardianPage, i%2*w, (i>>1)*h, w, h);
  }) : [];
  return { scene, panorama, junk, verge, terrain, soldier, tag, attackBadge, skillBadge, textScale, from, guardians, dispose };
}
