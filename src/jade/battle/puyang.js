import { settlementSize } from '../../game/TerrainShapes.js';
import { TILE_SIZE, dragThreshold } from './projection.js';
import { localGuard } from '../../game/CityService.js';
import { barrierAt, gateLane } from '../../game/TerrainKinds.js';
import { terrainVisual } from '../../game/TerrainVisuals.js';
import { frontRect, paintedFront } from './frontArt.js';
import {siteAt,works} from '../../game/FieldTactics.js';
import { threatField, occupantAt, terrainCombatModifiers, TERRAIN, battleTerrainName } from '../../game/BattleCore.js?v=20261212-joint-defense';

// Measured from the clean 941 × 1672 plate. The same survey is used for the
// command overview and the live stage. The extra scenery is outside hit space.
const survey = { left:26, top:172, dx:77, dy:58.5 };
export function puyangRect(map) {
  if(paintedFront(map))return frontRect(map);
  return [survey.left,survey.top,map.width*survey.dx,map.height*survey.dy];
}

export function reedbeds(PIXI,atlas,layers,map) {
  const sheet=layers.floor.addChild(new PIXI.Sprite(atlas.from(atlas.panorama)));
  sheet.texture.source.autoGenerateMipmaps=true;
  const [x,y,w,h]=puyangRect(map);
  const sx=map.width*TILE_SIZE/w,sy=map.height*TILE_SIZE/h;
  sheet.position.set(-x*sx,-y*sy);
  sheet.scale.set(sx,sy);
  return {
    set tint(value){sheet.tint=value;},
    align(plane,standards){
      // Pennant sockets exist only in the two original paintings.
      const columns = map.cityName === '徐州' ? [1, 6, 11] : map.cityName === '濮阳' ? [1, 7] : [];
      for (const col of columns) standards.push(plane.at({ x: (map.court?.x ?? 0) + col, y: 5.88 }));
    },
    animate(){} // Water, weather and banners share the landscape clock.
  };
}

export function drawPassages(guide,plane,map) {
  for(const [y,row] of map.tiles.entries())for(const [x,tile] of row.entries()){
    if(!tile||tile==='wall')continue;
    const wet=tile==='river';
    const route=['ford','bridge','gate'].includes(tile);
    const face=plane.corner(x,y).flatMap(p=>[p.x,p.y]);
    guide.poly(face).stroke({width:1.35,color:wet?0xb2ede3:0x493111,alpha:wet?.18:.32});
    if(route){
      guide.poly(face).stroke({width:1.6,color:0xffe9a9,alpha:.82});
      // Gate hinges and crossing edges identify the actual traversable cells.
      const horizontal=tile==='gate'
        ? [map.tiles[y-1]?.[x],map.tiles[y+1]?.[x]].some(t=>t==='wall')
        : tile==='bridge' && map.terrainGuide
        ? terrainVisual(map,x,y)==='bridge-h'
        : row[x-1]===tile||row[x+1]===tile||
          (map.tiles[y-1]?.[x]==='river'&&map.tiles[y+1]?.[x]==='river');
      for(const side of [-1,1]){
        if(tile!=='ford'&&(horizontal?map.tiles[y+side]?.[x]:row[x+side])===tile)continue;
        const edge=.5+side*.435;
        const a=horizontal?plane.world(x+.37,y+edge):plane.world(x+edge,y+.37);
        const b=horizontal?plane.world(x+.63,y+edge):plane.world(x+edge,y+.63);
        guide.moveTo(a.x,a.y).lineTo(b.x,b.y).stroke({width:4,color:0x563419,alpha:.82})
          .moveTo(a.x,a.y).lineTo(b.x,b.y).stroke({width:2,color:0xffdf88});
      }
    }
  }
}

// Slide the nameplate along the roof if a neighbouring sprite would be
// underneath it. Keep the tower beneath the label and stay inside the view.
export function courtBadgeX(center,width,viewWidth,obstacles) {
  const half=width/2;
  const origin=Math.max(half+4,Math.min(viewWidth-half-4,center));
  const min=Math.max(half+4,center-half+8),max=Math.min(viewWidth-half-4,center+half-8);
  let best=origin;
  const clear=x=>obstacles.every(([l,r])=>x+half<=l || x-half>=r);
  if(clear(origin))return origin;
  let distance=Infinity;
  for(const [l,r] of obstacles){
    for(const x of [l-half,r+half]){
      if(x<min||x>max||Math.abs(x-origin)>=distance||!clear(x))continue;
      best=x;
      distance=Math.abs(x-origin);
    }
  }
  return best;
}

export function stronghold(PIXI,atlas,layers,battle,living,plane) {
  const objective=battle.map.objective;
  const occupant=living.find(k=>k.x===objective.x&&k.y===objective.y)?.unit;
  const {x,y}=plane.at(objective);
  const {signs,pins}=layers;
  const root=signs.addChild(new PIXI.Container());
  root.position.set(x,y);
  const trim=pins.addChild(new PIXI.Graphics());
  const u=plane.world(1,0),v=plane.world(0,1);
  trim.setFromMatrix(new PIXI.Matrix(u.x/TILE_SIZE,u.y/TILE_SIZE,v.x/TILE_SIZE,v.y/TILE_SIZE,x,y));
  // These four corners survive unit art, a missing garrison and a hidden grid.
  for(const a of [-1,1])for(const b of [-1,1]){
    for(const [width,color] of [[6,0xa94c00],[4.5,0xffbd0a],[2.1,0xfffcbd]]){
      trim.moveTo(18*a,29*b).lineTo(29*a,29*b).lineTo(29*a,18*b).stroke({color,width});
    }
  }
  const badge=root.addChild(new PIXI.Container());
  const ally=occupant?.side==='player';
  const name=badge.addChild(atlas.tag(occupant?.name??'空城',occupant?(ally?'#7f2118':'#112f56'):'#523523','#fff1b7',15));
  const bonus=occupant?terrainCombatModifiers(occupant,'city',battle).defensePercent:Math.round((TERRAIN.city.defense-1)*100);
  const gold=badge.addChild(atlas.tag('内城核心  防御+'+bonus+'%','#ffe7a1','#502811',13));
  name.x=-gold.width/2;
  gold.x=name.width/2;
  const flag=pins.addChild(new PIXI.Graphics());
  flag.position.set(x,y);
  flag.moveTo(-25,-10).lineTo(-25,-46).stroke({width:3,color:0x553018})
    .moveTo(-25,-10).lineTo(-25,-46).stroke({width:1.3,color:0xffdf80})
    .poly([-25,-44,-43,-41,-38,-35,-43,-29,-25,-32]).fill(0xffc44a).stroke({width:1.6,color:0x733c12})
    .circle(-25,-46,2.4).fill(0xffe18d).stroke({width:1,color:0x542511});
  function place(camera){
    const z=camera.zoom;
    const p=camera.project(objective);
    const scale=Math.min(2.35,Math.max(.58,1/z));
    badge.scale.set(scale);
    badge.y=-Math.max(72,43/z);
    flag.visible=z>.36;
    const row=p.y+badge.y*z;
    const margin=badge.height*z/2+2;
    badge.visible=p.x>=0 && p.x<=camera.width && row>margin && row<camera.height-margin && !camera.inOverview;
    if(!badge.visible)return;
    const obstacles=[];
    for(const {p:q,unit} of living){
      if(unit===occupant)continue;
      const foot=p.y+(q.y-y)*z;
      if(foot+11*z<row-margin || foot-53*z>row+margin)continue;
      const cx=p.x+(q.x-x)*z;
      obstacles.push([cx-23*z,cx+23*z]);
    }
    badge.x=(courtBadgeX(p.x,badge.width*z,camera.width,obstacles)-p.x)/z;
  }
  // The cap above the general is also a direct inspection target.
  function contains(camera,q){
    if(!badge.visible)return false;
    const p=camera.project(battle.map.objective);
    const u=(q.x-p.x)/camera.zoom, v=(q.y-p.y)/camera.zoom;
    return Math.abs(u-badge.x)<=badge.width/2 && Math.abs(v-badge.y)<=badge.height/2;
  }
  return {place,contains};
}

// Only stationary normal attacks are promised by the overlay. Reuse the
// actual wall, weapon and range rules; never infer a radius from art.
export function enemyCoverage(battle) {
  return threatField(battle);
}

export function drawCoverage(ink,plane,columns,counts) {
  ink.clear();
  for(const [key,{direct,advance}] of counts){
    const now=direct.length>0,count=direct.length+advance.length;
    const x=key%columns,y=Math.floor(key/columns);
    ink.poly(plane.corner(x,y).flatMap(p=>[p.x,p.y]))
      .fill({color:now?0xb32613:0xf0a527,alpha:Math.min(.4,.18+count*.06)})
      .stroke({color:0xffd4a5,width:1,alpha:.69});
    // Hatching stays distinguishable from solid movement/attack tiles.
    for(const n of [.25,.75,1.25,1.75]){
      const a=plane.world(x+Math.max(0,n-1),y+(now?Math.min(n,1):1-Math.min(n,1)));
      const b=plane.world(x+Math.min(n,1),y+(now?Math.max(0,n-1):1-Math.max(0,n-1)));
      ink.moveTo(a.x,a.y).lineTo(b.x,b.y).stroke({width:1.7,color:now?0x9b1c10:0xffdf74,alpha:.8});
    }
  }
}

// This preview uses the current DOM movement order and the same terrain
// multipliers as combat. Holding a tile must never also confirm a march.
export function terrainHold(view,state) {
  const {signal}=state.binding;
  const preview=document.createElement('div');
  preview.className='march-preview';
  preview.hidden=true;
  preview.setAttribute('role','status');
  view.parentElement.append(preview);
  let timer,origin,held=false;
  function clear(){
    clearTimeout(timer);
    origin=null;
    preview.hidden=true;
  }
  function show(tile){
    const {battle,camera}=state;
    const x=Number(tile.dataset.x),y=Number(tile.dataset.y);
    const kind=battle.map.tiles[y]?.[x];
    const active=state.buttons.querySelector('.tile.selected');
    const unit=active&&occupantAt(battle,+active.dataset.x,+active.dataset.y);
    const barrier=barrierAt(battle.map,x,y);
    if(!unit||(!kind&&!barrier))return;
    const cost=tile.dataset.marchCost;
    const lines=[barrier||gateLane(battle.map,x,y)||(kind==='city'?'内城核心':battleTerrainName(battle.map,kind)+settlementSize(battle.map,x,y))];
    if(barrier||kind==='wall')lines.push('不可通行');
    else {
      if(cost)lines.push('行军耗 '+cost+' 步');
      const {attackPercent,defensePercent}=terrainCombatModifiers(unit,kind,battle);
      for(const [label,delta] of [['攻击',attackPercent],['防御',defensePercent]]){
        if(delta)lines.push(label+(delta>0?'+':'')+delta+'%');
      }
      const guard=localGuard(unit,kind);
      if(guard)lines.push('守军普攻减伤 '+guard+'%');
      if(!attackPercent&&!defensePercent&&!guard)lines.push('攻防不变');
      if(kind==='city')lines.push('攻方占领即胜');
      const threats=state.coverage().get(y*battle.map.width+x);
      if(threats)for(const [label,names] of [['原地',threats.direct],['移后',threats.advance]]){
        if(names.length)lines.push(label+'普攻 '+names.length+' 队 · '+names.slice(0,3).join('、'));
      }
      const site=siteAt(battle,x,y);
      if(site)lines.push(works[site.kind].name+(site.broken?'已拆':' · 攻方阶段末驻留可拆'));
    }
    held=true;
    preview.textContent=unit.name+' · '+lines.join('  ');
    preview.style.left='0';
    preview.hidden=false;
    const p=camera.project({x,y});
    const w=preview.offsetWidth,h=preview.offsetHeight;
    preview.style.left=Math.max(4,Math.min(camera.width-w-4,p.x-w/2))+'px';
    preview.style.top=(p.y>h+76?p.y-65-h:p.y+34)+'px';
  }
  view.addEventListener('pointerdown',event=>{
    clear();
    held=false;
    const tile=event.target.closest('.tile:not(:disabled)');
    if(!tile||!event.isPrimary||event.button!==0||state.busy||state.marching||state.casting)return;
    origin={x:event.clientX,y:event.clientY};
    timer=setTimeout(()=>show(tile),380);
  },{signal});
  view.addEventListener('pointermove',event=>{
    if(origin&&Math.hypot(origin.x-event.clientX,origin.y-event.clientY)>=dragThreshold(event))clear();
  },{signal});
  for(const type of ['pointerup','pointercancel','pointerleave'])view.addEventListener(type,clear,{signal});
  view.addEventListener('contextmenu',event=>event.preventDefault(),{signal});
  view.addEventListener('click',event=>{
    if(held&&event.detail){
      event.stopImmediatePropagation();
      event.preventDefault();
      held=false;
    }
  },{signal,capture:true});
  signal.addEventListener('abort',()=>{ clear();preview.remove(); },{once:true});
}
