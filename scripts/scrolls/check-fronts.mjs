// Decode the files through the live compositor. Test exact registration on
// every single/paired map, including shorter wings and irregular voids.
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {makeBattleMap} from '../../src/game/BattleCore.js';
import {frontArt} from '../../src/jade/battle/frontArt.js';
import {paintVerge} from '../../src/jade/battle/verge.js';
import {cities,segments} from './index.mjs';
import {campaignFronts} from '../../src/game/BattleFronts.js';
import {eastYards,yardOrigin} from '../../src/jade/battle/eastIndex.js';
import {surveyTrails} from './land.mjs';

const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
globalThis.document={createElement(name){assert.equal(name,'canvas');return createCanvas(1,1);}};
const root=new URL('../../src/assets/jade/battle/',import.meta.url);
let singles=0,pairs=0,centres=0,masked=0,roads=0,steps=0;
const id=name=>cities.indexOf(name);
for(const city of cities){
  const group=segments.filter(s=>s.city===city),plan=campaignFronts[city],sources=Object.keys(plan.roads);
  const cache=new Map(),samples=new Map();
  const load=name=>{
    if(!cache.has(name))cache.set(name,loadImage(fileURLToPath(new URL(name,root))));
    return cache.get(name);
  };
  const pixels=canvas=>canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
  if(!group.length){
    // Original hand-painted courts use a supplemental atlas. The transparent
    // corners of an L, hook or staggered row may not paint another cell.
    const art=await load('front-yards.png');
    const page=createCanvas(art.width,art.height);
    page.getContext('2d').drawImage(art,0,0);
    const data=pixels(page);
    for(const [i,[target,from,x,y,w,h]] of eastYards.entries()){
      if(target!==city)continue;
      const [u,v]=yardOrigin(i);
      const rows=from?plan.roads[from].rows:plan.court;
      for(let j=0;j<h;j++)for(let k=0;k<w;k++){
        const offset=((v+(j+.5)*58)*page.width+u+(k+.5)*80)*4;
        assert.equal(data[offset+3]>0,'VK'.includes(rows[y+j][x+k]),city+' '+from+' 院落位置 '+k+','+j);
      }
    }
  }
  for(const spec of group){
    const {rows,dx,dy}=spec,w=rows[0].length,all=rows.join('');
    const paths=surveyTrails(spec);
    assert.ok(paths.some(p=>!p.spur),spec.name+' 没有主路');
    for(const {lane} of paths){
      roads++;
      for(const [i,p] of lane.entries()){
        assert.ok('.gVKbf+C'.includes(all[p]),spec.name+' 小径穿越了 '+all[p]);
        if(i){
          const q=lane[i-1];
          assert.equal(Math.abs(q%w-p%w)+Math.abs(Math.floor(q/w)-Math.floor(p/w)),1,spec.name+' 跳格');
        }
        steps++;
      }
    }
    const original=await load('scrolls/'+spec.file),c=createCanvas(original.width,original.height);
    c.getContext('2d').drawImage(original,0,0);
    const rgba=pixels(c);
    samples.set(spec.from,rows.map((line,y)=>Array.from(line,(_,x)=>{
      const i=((y+.5)*dy*c.width+(x+.5)*dx)*4;
      return rgba.slice(i,i+4);
    })));
  }
  for(const [i,first] of sources.entries())for(const second of [null,...sources.slice(i+1)]){
    const columns=[first,second].filter(Boolean).map(from=>({sourceId:id(from),count:4}));
    const map=makeBattleMap(id(first),id(city),columns);
    const page=await frontArt(map,load);
    assert.ok(page,city+' '+first+' '+second);
    const rgba=pixels(page);
    for(const part of [map.court,...map.fronts]){
      const name=part.sourceName??null;
      if(!group.length&&!samples.has(name)){
        // The original sheets are cropped and rescaled by the compositor.
        // A wing must preserve all the same centres in a two-arm battle.
        const single=second?await frontArt(makeBattleMap(id(name),id(city)),load):page;
        const base=second?pixels(single):rgba;
        const rows=name?plan.roads[name].rows:plan.court;
        samples.set(name,rows.map((line,y)=>Array.from(line,(_,x)=>{
          const pos=((y+part.y+.5)*58*single.width+(x+.5)*80)*4;
          return base.slice(pos,pos+4);
        })));
      }
      const expected=samples.get(name);
      for(const [y,line] of expected.entries())for(let x=0;x<part.width;x++){
        const pixel=line[x+(part.cropX??0)];
        const index=((y+part.y+.5)*58*page.width+(x+part.x+.5)*80)*4;
        for(let k=0;k<4;k++){
          // Subpixel sampling of a scaled PNG at a different origin may
          // round RGB up/down by one. WebP tiles and all alpha stay exact.
          const tolerance=!group.length&&k<3?1:0;
          assert.ok(Math.abs(rgba[index+k]-pixel[k])<=tolerance,city+' '+first+' '+second+' '+x+','+y);
        }
        centres++;
      }
    }
    const verge=await paintVerge(map,load);
    if(verge){
      const data=pixels(verge),size=verge.width/map.width;
      for(const [y,line] of map.tiles.entries())for(const [x,kind] of line.entries()){
        const offset=((y+.5)*size*verge.width+(x+.5)*size)*4;
        assert.equal(data[offset+3],kind===null?255:0,city+' '+first+' '+second+' 遮罩 '+x+','+y);
        if(kind===null)masked++;
      }
    }
    if(second)pairs++;else singles++;
  }
}
assert.equal(singles,108);
assert.equal(pairs,125);
console.log({singles,pairs,centres,masked,roads,steps});
