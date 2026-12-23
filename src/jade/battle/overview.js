import { isSiege } from '../../game/SiegeScene.js';
import { footprintAt } from '../../game/TerrainShapes.js';
import { puyangRect } from './puyang.js';
import { paintInnerCourt } from './fortress.js';
import { alive } from '../../game/BattleCore.js?v=20261212-joint-defense';

function drawSprite(context,texture,x,y,size) {
  const {source,frame}=texture;
  context.drawImage(source.resource,frame.x,frame.y,frame.width,frame.height,x,y,size,size);
}

const kinds={city:8,mountain:4,forest:3,camp:11,village:9};
const key={city:'#f1c066',mountain:'#6b9180',forest:'#427449',camp:'#bd7433',village:'#c69043',
  bridge:'#bc7d45',wall:'#685447',gate:'#fbca64',river:'#217d8c',ford:'#7bc0a8',grass:'#9bb565',plain:'#d6b870'};

// Keep both surveys in the same world space as the main camera. The canvas
// stays the same size during a pan. Allow extra room only when the camera
// sees beyond the board, so even a corner view has a complete frame.
export function insetView(camera) {
  const { plane, zoom } = camera;
  const mid = plane.at(camera.middle), center = plane.at(camera.center);
  const board = { x:mid.x-plane.bounds.x/2, y:mid.y-plane.bounds.y/2,
    width:plane.bounds.x, height:plane.bounds.y };
  const frame = { x:center.x-camera.width/(2*zoom), y:center.y-camera.height/(2*zoom),
    width:camera.width/zoom, height:camera.height/zoom };
  const left = Math.min(board.x,frame.x), top = Math.min(board.y,frame.y);
  const right = Math.max(board.x+board.width,frame.x+frame.width);
  const bottom = Math.max(board.y+board.height,frame.y+frame.height);
  // The small canvas uses half the resolution, with exactly the same aspect.
  const pad = 14;
  const width = 2*Math.ceil(board.width/6)+2*pad, height = 2*Math.ceil(board.height/6)+2*pad;
  const scale = Math.min((width-2*pad)/(right-left),(height-2*pad)/(bottom-top));
  const x = (width-(left+right)*scale)/2, y = (height-(top+bottom)*scale)/2;
  return { board, frame, width, height, scale, x, y };
}

// Use the painted canvas, excluding the touch button's frame and padding.
// The flat renderer keeps its original grid. Keyboard activation centres both.
export function insetTile(map, bounds, event, camera) {
  if (camera && event.detail && bounds.width && bounds.height) {
    const view = insetView(camera);
    const p = camera.plane.inverse({
      x: ((event.clientX-bounds.left)/bounds.width*view.width-view.x)/view.scale,
      y: ((event.clientY-bounds.top)/bounds.height*view.height-view.y)/view.scale
    });
    const x = Math.floor(p.x+.5), y = Math.floor(p.y+.5);
    if (x < 0 || x >= map.width || y < 0 || y >= map.height) return null;
    return { x, y };
  }
  const tile = (offset, size, cells) => Math.max(0, Math.min(cells - 1,
    Math.floor((event.detail && size ? offset / size : .5) * cells)));
  return {
    x: tile(event.clientX - bounds.left, bounds.width, map.width),
    y: tile(event.clientY - bounds.top, bounds.height, map.height)
  };
}

// Project the ground like the Pixi terrain layer, but keep the scenery upright.
function paintTerrain(background,map,ground,atlas,plane,board) {
  background.width=Math.ceil(board.width/3);
  background.height=Math.ceil(board.height/3);
  const c=background.getContext('2d');
  c.imageSmoothingQuality='high';
  c.scale(background.width/board.width,background.height/board.height);
  c.translate(-board.x,-board.y);
  const across=plane.world(1,0),down=plane.world(0,1);
  c.save();
  c.transform(across.x,across.y,down.x,down.y,0,0);
  const drawCourt=()=>{
    const {x,y}=plane.at(map.objective);
    c.save();
    c.translate(x,y);
    paintInnerCourt(c,plane);
    c.restore();
  };
  if (atlas.panorama) {
    if(isSiege(map))c.drawImage(atlas.panorama,...puyangRect(map),0,0,map.width,map.height);
    else c.drawImage(atlas.panorama,0,0,map.width,map.height);
    if(atlas.verge)c.drawImage(atlas.verge,0,0,map.width,map.height);
    c.restore();
    if(isSiege(map))drawCourt();
    return;
  }
  c.drawImage(ground,0,0,map.width,map.height);
  if(atlas.verge)c.drawImage(atlas.verge,0,0,map.width,map.height);
  else if(isSiege(map)){
    c.fillStyle='#162f28db';
    map.tiles.forEach((row,y)=>row.forEach((t,x)=>{if(!t)c.fillRect(x,y,1,1);}));
  }
  c.beginPath();
  c.rect(0,0,map.width,map.height);
  c.restore();
  c.save();
  c.clip();
  // Keep the regional peak and tree art in the survey view too. Vary each
  // outline within its cell so dense ridges do not form a checkerboard.
  const seed=(map.cityName||'').codePointAt(0)||17;
  const variation=(x,y)=>Math.abs(Math.sin((x+seed)*43.082+y*13.51)*413.62)%1;
  const scenery=[];
  for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
    const tile=map.tiles[y][x];
    if(tile==='city'&&isSiege(map)){drawCourt();continue;}
    let id=kinds[tile];
    if(id===undefined)continue;
    const hall=footprintAt(map,x,y)?.hall;
    if(hall){
      if(hall.x===x&&hall.y===y){
        const p=plane.at({x:x+(hall.side-1)/2,y:y+(hall.side-1)/2});
        scenery.push({id,x:p.x,y:p.y+18*hall.side,size:60*hall.side});
      }
      continue;
    }
    let k=tile==='city'?2.05:1.35, shift=0;
    if(tile==='forest'||tile==='mountain'){
      const v=variation(x,y);
      id=tile==='forest' ? (v<.65?3:v<.86?0:1) : (v<.58?4:v<.8?5:6);
      k=(tile==='mountain'?1.28:1.05)+variation(y+11,x)*.49;
      shift=(variation(x+7,y)-.5)*.25;
    }
    const p=plane.at({x,y});
    scenery.push({id,x:p.x+shift*50,y:p.y+13,size:50*k});
  }
  for(const s of scenery.sort((a,b)=>a.y-b.y))
    drawSprite(c,atlas.terrain[s.id],s.x-s.size*.5,s.y-s.size*.8,s.size);
  c.restore();
  c.strokeStyle='#f3cf84';c.lineWidth=9;c.stroke();
}

export function mapInset(map,ground,atlas) {
  const background=document.createElement('canvas');
  let paintedPlane;

  // Set the new dimensions before the HUD measures space for map labels.
  function layout(root,camera) {
    const view=insetView(camera);
    if (paintedPlane!==camera.plane) {
      paintTerrain(background,map,ground,atlas,camera.plane,view.board);
      paintedPlane=camera.plane;
    }
    root.style.setProperty('--map-ratio',view.width/view.height);
    for (const canvas of root.querySelectorAll('.battle-minimap, .battle-overview-map')){
      const ratio=canvas.classList.contains('battle-minimap')?.5:1;
      if(canvas.width!==view.width*ratio)canvas.width=view.width*ratio;
      if(canvas.height!==view.height*ratio)canvas.height=view.height*ratio;
    }
  }
  function legend(shell) {
    for(const sample of shell.querySelectorAll('[data-terrain-legend]')){
      const type=sample.dataset.terrainLegend;
      const icon=kinds[type];
      sample.parentElement.style.setProperty('--terrain-map-color',key[type]);
      if(icon!==undefined)drawSprite(sample.getContext('2d'),atlas.terrain[icon],0,0,sample.width);
    }
    for(const figure of shell.querySelectorAll('.battle-icon-legend .battle-figure')){
      const armsType=figure.parentElement.textContent.trim();
      const art=atlas.soldier({side:'player',armsType},false);
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=84;
      canvas.className='jade-legend-piece';
      canvas.setAttribute('aria-hidden','true');
      drawSprite(canvas.getContext('2d'),art.texture,0,0,canvas.width);
      figure.replaceWith(canvas);
    }
  }
  function paint(root,camera,battle){
    const view=insetView(camera);
    const {board,frame}=view;
    for (const canvas of root.querySelectorAll('.battle-minimap, .battle-overview-map')){
      const ctx=canvas.getContext('2d');
      const small=canvas.classList.contains('battle-minimap');
      const ratio=canvas.width/view.width;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.save();
      ctx.translate(view.x*ratio,view.y*ratio);
      ctx.scale(view.scale*ratio,view.scale*ratio);
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(background,board.x,board.y,board.width,board.height);
      ctx.globalCompositeOperation='source-atop';
      ctx.fillStyle=small?'#09291e45':'#082b261c';
      ctx.fillRect(board.x,board.y,board.width,board.height);
      ctx.globalCompositeOperation='source-over';
      const pen=1/view.scale;
      ctx.beginPath();ctx.rect(frame.x,frame.y,frame.width,frame.height);
      ctx.fillStyle='#fff8d932';ctx.fill();
      ctx.lineWidth=(small?19:6)*pen;ctx.strokeStyle='#281c11db';ctx.stroke();
      ctx.lineWidth=(small?10:3.5)*pen;ctx.strokeStyle='#fffcee';ctx.stroke();
      for(const u of battle.units.filter(alive)){
        const {x,y}=camera.plane.at(u);
        ctx.beginPath();
        const radius=small?32:23;
        if(u.side==='player')ctx.arc(x,y,radius,0,Math.PI*2);
        else {
          const r=radius*1.1;
          ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();
        }
        ctx.fillStyle=u.side==='player'?'#e43711':'#104fb6';ctx.fill();
        ctx.lineWidth=(small?3.2:1.5)*pen;ctx.strokeStyle='#fff6d6';ctx.stroke();
      }
      for(const site of battle.tactics?.sites||[]){
        if(site.broken)continue;
        const {x,y}=camera.plane.at(site);
        const radius=small?45:31;
        ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);
        ctx.lineWidth=(small?11:5)*pen;ctx.strokeStyle='#4e240d';ctx.stroke();
        ctx.lineWidth=(small?6:3)*pen;ctx.strokeStyle='#ffdd87';ctx.stroke();
      }
      // Draw the objective last. A defender on that square still needs
      // its side marker, so leave the centre of the gold outline open.
      if (map.objective) {
        const {x,y}=camera.plane.at(map.objective);
        const half=small?80:39;
        ctx.strokeStyle='#49240e';ctx.lineWidth=(small?15:6)*pen;
        ctx.strokeRect(x-half,y-half,half*2,half*2);
        ctx.strokeStyle='#ffdf67';ctx.lineWidth=(small?9:3.5)*pen;
        ctx.strokeRect(x-half,y-half,half*2,half*2);
      }
      ctx.restore();
    }
  }
  return {layout,paint,legend};
}
