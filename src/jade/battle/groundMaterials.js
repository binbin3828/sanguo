import { FRONTS } from '../../game/SiegeScene.js';

// One sample per underpainting texel. A sheet is decoded only once for the
// whole campaign, then passed to the same renderer on either thread.
const side=256;
let decoded;
export function groundMaterials(map) {
  if(map.scene!==FRONTS)return null;
  return decoded??=load().catch(error=>{
    console.warn('战场地表纹理未载入，使用地形底色',error);
    return null;
  });
}

async function load() {
  const art=new Image();
  art.src=new URL('../../assets/jade/battle/front-ground.png',import.meta.url).href;
  await art.decode();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=side;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  c.imageSmoothingQuality='high';
  const w=art.width/2,h=art.height/2;
  return Array.from({length:4},(_,i)=>{
    c.drawImage(art,(i%2)*w+5,Math.floor(i/2)*h+5,w-10,h-10,0,0,side,side);
    return c.getImageData(0,0,side,side).data;
  });
}

// Mirror sampling removes seams without introducing visible 1-cell repeats.
// The terrain weights used by the river bank and the paint come from the
// same four points, so the geometric centre of each cell keeps its material.
const fold=v=>(v&side)?side-1-(v&(side-1)):v&(side-1);
export function groundSampler(map,profile,swatches) {
  if(!swatches)return null;
  const [straw,clay,clover,paving]=swatches;
  const lush=['humid','maritime'].includes(profile.climate);
  const materials={plain:clay,forest:clover,grass:lush?clover:straw,mountain:clay,city:paving,
    gate:paving,camp:clay,village:paving,wall:paving};
  const lane=(map.court.height-1)*32;
  const seed=map.cityName.codePointAt(0);
  const local=(t,inside)=>inside&&(t==='plain'||t==='city')?paving:materials[t]||straw;
  return (i,j,px,py,a,b,c,d,out,t)=>{
    const inside=j<lane;
    const u=local(a,inside),v=local(b,inside),w=local(c,inside),z=local(d,inside);
    const index=(fold(i+seed)+side*fold(j+(seed>>2)))*4;
    const weight=inside?.52:.65;
    for(let k=0;k<3;k++){
      const h=index+k;
      const top=u[h]+(v[h]-u[h])*px;
      const bottom=w[h]+(z[h]-w[h])*px;
      out[t+k]+=weight*(top+(bottom-top)*py-out[t+k]);
    }
  };
}
