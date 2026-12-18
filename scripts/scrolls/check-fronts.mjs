// Decode the files through the live compositor. Test exact registration on
// every single/paired map, including shorter wings and irregular voids.
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {makeBattleMap} from '../../src/game/BattleCore.js';
import {frontArt} from '../../src/jade/battle/frontArt.js';
import {paintVerge} from '../../src/jade/battle/verge.js';
import {cities,newCities,segments} from './index.mjs';
import {surveyTrails} from './land.mjs';

const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
globalThis.document={createElement(name){assert.equal(name,'canvas');return createCanvas(1,1);}};
const root=new URL('../../src/assets/jade/battle/',import.meta.url);
let singles=0,pairs=0,centres=0,masked=0,roads=0,steps=0;
const id=name=>cities.indexOf(name);
for(const city of newCities){
  const group=segments.filter(s=>s.city===city),sources=group.filter(s=>s.from).map(s=>s.from);
  const cache=new Map(),samples=new Map();
  const load=name=>{
    if(!cache.has(name))cache.set(name,loadImage(fileURLToPath(new URL(name,root))));
    return cache.get(name);
  };
  const pixels=canvas=>canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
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
      const expected=samples.get(part.sourceName??null);
      for(const [y,line] of expected.entries())for(const [x,pixel] of line.entries()){
        const index=((y+part.y+.5)*58*page.width+(x+part.x+.5)*80)*4;
        for(let k=0;k<4;k++)assert.equal(rgba[index+k],pixel[k],city+' '+first+' '+second+' '+x+','+y);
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
assert.equal(singles,100);
assert.equal(pairs,113);
console.log({singles,pairs,centres,masked,roads,steps});
