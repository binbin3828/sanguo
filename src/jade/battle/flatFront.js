import { frontArt } from './frontArt.js';
import { paintVerge } from './verge.js';
import { paintInnerCourt } from './fortress.js';
import { projection, TILE_SIZE } from './projection.js';
import { traceGround } from './terrainGuide.js';

// Keep the survey available when WebGL is disabled. The scene is immutable,
// but the visible canvas is replaced when an order or the weather changes.
const pages=new WeakMap();
async function image(name) {
  const art=new Image();
  art.src=new URL('../../assets/jade/battle/'+name,import.meta.url).href;
  await art.decode();
  return art;
}

// Draw the same outlines, ticks, flags and ripples on Canvas 2D.
function ink(c) {
  const css=color=>'#'+color.toString(16).padStart(6,'0');
  c.beginPath();
  return {
    rect(x,y,w,h){
      return {fill({color,alpha}){c.fillStyle=css(color);c.globalAlpha=alpha;c.fillRect(x,y,w,h);}};
    },
    circle(x,y,r){c.beginPath();c.arc(x,y,r,0,Math.PI*2);return this;},
    moveTo(x,y){c.moveTo(x,y);return this;},
    lineTo(x,y){c.lineTo(x,y);return this;},
    poly(points){
      c.beginPath();
      c.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
      c.closePath();
      return this;
    },
    fill(color){
      c.fillStyle=css(color);
      c.globalAlpha=1;
      c.fill();
      return this;
    },
    stroke({color,width,alpha=1,join='miter',cap='butt'}){
      c.strokeStyle=css(color);
      c.globalAlpha=alpha;
      c.lineWidth=width;
      c.lineJoin=join;
      c.lineCap=cap;
      c.stroke();
      c.beginPath();
      return this;
    }
  };
}

async function prepare(map) {
  const [painting,verge]=await Promise.all([
    frontArt(map,image).catch(()=>null),
    paintVerge(map,image).catch(()=>null)
  ]);
  const plane=projection(map.width,map.height);
  function annotate(canvas) {
    const c=canvas.getContext('2d');
    c.save();
    c.setTransform(canvas.width/plane.bounds.x,0,0,canvas.height/plane.bounds.y,0,0);
    if(verge)c.drawImage(verge,0,0,plane.bounds.x,plane.bounds.y);
    if(painting){
      c.save();
      const p=plane.at(map.objective);
      c.translate(p.x,p.y);
      paintInnerCourt(c,plane);
      c.restore();
    }
    const pen=ink(c);
    map.tiles.forEach((row,y)=>row.forEach((kind,x)=>{
      if(!kind&&!verge)pen.rect(x*TILE_SIZE,y*TILE_SIZE,TILE_SIZE,TILE_SIZE).fill({color:0x142b25,alpha:.93});
      traceGround(pen,x,y,kind,map);
    }));
    c.restore();
  }
  return {painting,annotate};
}

export function flatFront(map) {
  if(!pages.has(map))pages.set(map,prepare(map));
  return pages.get(map);
}
