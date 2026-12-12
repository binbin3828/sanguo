import { alive } from '../../game/BattleCore.js?v=20261212-joint-defense';

function drawSprite(context,texture,x,y,size) {
  const {source,frame}=texture;
  context.drawImage(source.resource,frame.x,frame.y,frame.width,frame.height,x,y,size,size);
}

const kinds={city:8,mountain:4,forest:3,camp:11,village:9};
const key={city:'#f1c066',mountain:'#6b9180',forest:'#427449',camp:'#bd7433',village:'#c69043',
  bridge:'#bc7d45',wall:'#685447',gate:'#fbca64',river:'#217d8c',ford:'#7bc0a8',grass:'#9bb565',plain:'#d6b870'};

// Use the painted canvas, excluding the touch button's frame and padding.
// Keyboard activation has no pointer location and focuses the centre.
export function insetTile(map, bounds, event) {
  const tile = (offset, size, cells) => Math.max(0, Math.min(cells - 1,
    Math.floor((event.detail && size ? offset / size : .5) * cells)));
  return {
    x: tile(event.clientX - bounds.left, bounds.width, map.width),
    y: tile(event.clientY - bounds.top, bounds.height, map.height)
  };
}

export function mapInset(map,ground,atlas) {
  // Both inset sizes reuse this north-up painting; only units and the
  // viewfinder change while zooming, panning or watching a replay.
  const background=document.createElement('canvas');
  const cell=20;
  background.width=map.width*cell;
  background.height=map.height*cell;
  const c=background.getContext('2d');
  c.imageSmoothingQuality='high';
  c.drawImage(ground,0,0,background.width,background.height);
  // Keep the regional peak and tree art in the survey view too. Vary each
  // outline within its cell so dense ridges do not form a checkerboard.
  const seed=(map.cityName||'').codePointAt(0)||17;
  const variation=(x,y)=>Math.abs(Math.sin((x+seed)*43.082+y*13.51)*413.62)%1;
  for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
    const tile=map.tiles[y][x];
    let id=kinds[tile];
    if(id===undefined)continue;
    let k=tile==='city'?2.05:1.35, shift=0;
    if(tile==='forest'||tile==='mountain'){
      const v=variation(x,y);
      id=tile==='forest' ? (v<.65?3:v<.86?0:1) : (v<.58?4:v<.8?5:6);
      k=(tile==='mountain'?1.28:1.05)+variation(y+11,x)*.49;
      shift=(variation(x+7,y)-.5)*.25;
    }
    drawSprite(c,atlas.terrain[id],(x+.5+shift-k*.5)*cell,(y+.79-k*.8)*cell,cell*k);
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
    for (const canvas of root.querySelectorAll('.battle-minimap, .battle-overview-map')){
      const ctx=canvas.getContext('2d');
      const small=canvas.classList.contains('battle-minimap');
      const dx=canvas.width/map.width,dy=canvas.height/map.height;
      ctx.drawImage(background,0,0,canvas.width,canvas.height);
      ctx.fillStyle=small?'#09291e59':'#082b261c';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.beginPath();
      for(const [x,y] of [[0,0],[camera.width,0],[camera.width,camera.height],[0,camera.height]]){
        const p=camera.unproject({x,y});
        ctx.lineTo((p.x+.5)*dx,(p.y+.5)*dy);
      }
      ctx.closePath();ctx.fillStyle='#fff8d932';ctx.fill();
      ctx.lineWidth=small?8:5;ctx.strokeStyle='#372712bb';ctx.stroke();
      ctx.lineWidth=small?4:2.8;ctx.strokeStyle='#fff2cb';ctx.stroke();
      for(const u of battle.units.filter(alive)){
        const x=(u.x+.5)*dx,y=(u.y+.5)*dy;
        ctx.beginPath();
        const radius=Math.min(dx,dy)*(small?.65:.44);
        if(u.side==='player')ctx.arc(x,y,radius,0,Math.PI*2);
        else {
          const r=radius*1.1;
          ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();
        }
        ctx.fillStyle=u.side==='player'?'#e43711':'#104fb6';ctx.fill();
        ctx.lineWidth=small?1.6:1.25;ctx.strokeStyle='#fff6d6';ctx.stroke();
      }
      // Draw the objective last. A defender on that square still needs
      // its side marker, so leave the centre of the gold outline open.
      if (map.objective) {
        const x=(map.objective.x+.5)*dx, y=(map.objective.y+.5)*dy;
        const half=small ? dx*1.3 : dx*.71;
        ctx.strokeStyle='#49240e';ctx.lineWidth=small?8:6;
        ctx.strokeRect(x-half,y-half,half*2,half*2);
        ctx.strokeStyle='#ffdf67';ctx.lineWidth=small?5:3.5;
        ctx.strokeRect(x-half,y-half,half*2,half*2);
      }
    }
  }
  return {paint,legend};
}
