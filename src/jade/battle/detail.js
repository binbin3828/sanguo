import { battleTerrainStyle, battleSeason } from '../../game/BattleTerrainStyles.js';
import { visualRoadCells } from '../../game/TerrainVisuals.js';

// Fine brushwork is a sparse, reusable second pass. These small textures
// avoid allocating an 8K ground map just to resolve pebbles at close zoom.
const noise = k => {
  const f=Math.sin(k*42.31932+1.71)*437.5;
  return f-Math.floor(f);
};

function dab(atlas,index,dry,season) {
  const canvas=document.createElement('canvas');
  canvas.width=240;canvas.height=120;
  const c=canvas.getContext('2d');
  c.scale(6,6);
  c.lineCap='round';
  const random=k=>noise(index*31.9+k);
  function shadow(x,y,r,ink){
    c.fillStyle=ink;
    c.beginPath();c.ellipse(x,y,r,r*.29,.08,0,Math.PI*2);c.fill();
  }
  if(index>=5) {
    for(let i=0;i<37;i++){
      const scale=random(i+4);
      const x=20+(random(i+9)-.5)*34,y=11+(random(i+51)-.5)*12;
      const r=Math.min(4,.32+6*scale**4);
      shadow(x+1,y+.3,r*1.25,'#4a301c69');
      shadow(x-.4,y,r,'#e9c38499');
      c.fillStyle=dry?'#986237':'#736c52';
      c.beginPath();c.moveTo(x-r,y);c.lineTo(x-r*.53,y-r*.64);c.lineTo(x+r*.52,y-r*.47);
      c.lineTo(x+r,y-r*.32);c.lineTo(x+r*.77,y+.2);c.lineTo(x,y+r*.31);
      c.fill();
      c.fillStyle=dry?'#e4a761':'#c7be93';
      c.beginPath();c.moveTo(x-r,y);c.lineTo(x-r*.53,y-r*.64);c.lineTo(x+r*.52,y-r*.47);
      c.lineTo(x,y);c.fill();
      shadow(x-r*.42,y-r*.32,r*.27,'#fff4bf');
    }
  } else {
    const ochre=dry||season==='autumn';
    for(let i=0;i<6;i++){
      const x=20+(random(i)-.5)*26, y=10+(random(i+19)-.5)*9;
      shadow(x,y,5,'#34331955');
      for(let j=0;j<12;j++){
        const len=(.4+random(i+j*4))*6;
        const lean=random(i*31+j*13)*8-3;
        const px=x+random(i*j+67)*7-3.5;
        c.strokeStyle=j%3===0?(ochre?'#845323':'#446731'):j%3===1?(ochre?'#b9952e':'#779240'):(ochre?'#fed475':'#c4d660');
        c.lineWidth=.4+random(j)*.54;
        c.beginPath();c.moveTo(px,y);
        c.quadraticCurveTo(px+lean*.32,y-len*.9,px+lean,y-len*.7);c.stroke();
        if (index===1&&j%5===0) {
          c.fillStyle='#fff5b2';
          c.beginPath();c.arc(px+lean,y-len*.7,.75,0,Math.PI*2);c.fill();
        }
      }
    }
  }
  const texture=atlas.from(canvas);
  texture.source.autoGenerateMipmaps=true;
  return texture;
}

export function brushDetails(PIXI,atlas,floor,map,month) {
  const profile=battleTerrainStyle(map.cityName,map.template);
  const samples=Array.from({length:9},(_,i)=>dab(atlas,i,profile?.climate==='dry',battleSeason(month)));
  const bed=floor.addChild(new PIXI.Container());
  const roads=visualRoadCells(map),patches=[];
  const seed=map.cityName?.codePointAt(0)??0;
  for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
    const terrain=map.tiles[y][x], hash=x*31+y*119+seed;
    const tree=terrain==='forest',road=roads.has(x+','+y);
    if(!['grass','plain','mountain','forest'].includes(terrain))continue;
    if(noise(hash)>(road?.25:tree?.48:.83))continue;
    const rock=terrain==='mountain'||(terrain==='plain'?noise(hash+11)>.33:noise(hash+19)>.85);
    const r=Math.floor(noise(hash+82)*(rock?4:5))+(rock?5:0);
    const s=bed.addChild(new PIXI.Sprite(samples[r]));
    const width=10+noise(hash-2)*17;
    s.anchor.set(.5,.68);
    s.width=width;s.height=width*.5;
    if(noise(hash-12)>.5)s.scale.x*=-1;
    s.alpha=.46+noise(hash-3)*.42;
    const p={x:x+(noise(hash+27)-.5)*.54, y:y+(noise(hash+39)-.5)*.48};
    patches.push({s,p});
  }
  return {
    align(plane){for (const {s,p} of patches){const q=plane.at(p);s.position.set(q.x,q.y);}},
    style(z){bed.visible=z>.55;}
  };
}
