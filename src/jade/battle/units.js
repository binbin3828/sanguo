import { isSiege } from '../../game/SiegeScene.js';
import { playbackClock } from '../../game/Presentation.js';
import { stronghold } from './puyang.js';
import {fieldCells,fieldCenter,fieldStatuses} from '../../game/Formations.js';
import { alive, battleTroopCapacity, riverStance } from '../../game/BattleCore.js?v=20261212-joint-defense';
import { activeBattleStatuses } from '../../game/BattleStatusArt.js';
import { add, clamp, interpolate, point, TILE_SIZE } from './projection.js';
import { empty, hull, xy } from './landscape.js';
import { vesselWake, waterTrail } from './water.js';

const pointKey = ({x,y}) => x + ',' + y;
// The board uses 62-unit cells. Keep the base inside the lower edge, leaving
// room for the crest and weapon to rise above the top of an open cell.
const feet = point(0,TILE_SIZE/2-13);
const footPosition = p => add(p,feet);
const stateInk = { weiBanner:'#824f24',riverWall:'#185665',eightGates:'#573372',dread:'#8a3028', stone:'#675d55', ward:'#376843', silence:'#765292', confusion:'#78422c', bind:'#583d38' };
const shapes = {
  movement:{ color:0x006458, edge:0xffffcd },
  attack:{ color:0xb7361b, edge:0xffdf9a },
  skills:{ color:0x5439a8, edge:0xffebff }
};

function hullAndWake(container,PIXI,team) {
  const bow=container.addChild(new PIXI.Graphics());
  bow.poly([-24,-12,-12,-7,21,-9,16,-1,10,3,-12,3,-21,-4]).fill(0x864325).stroke({color:0x422011,width:1.4});
  bow.poly([-23,-12,-12,-9,21,-10,19,-6,-14,-5]).fill(0xf1c17b).stroke({color:0x533219,width:1});
  bow.poly([-18,-5,18,-6,16,-3,-15,-2]).fill(team);
  for(let k=0;k<5;k++) {
    const x=-13+7*k;
    bow.moveTo(x,-4).lineTo(x+3,1).stroke({color:0xeab570,width:1.5});
    bow.circle(x,-4,1).fill(0xffefa7);
  }
  const oar=bow.addChild(new PIXI.Graphics());
  oar.moveTo(0,0).lineTo(12,9).stroke({width:2,color:0x503018})
    .poly([8,8,11,6,18,10,17,13,14,13]).fill(0xe6b369).stroke({color:0x603925,width:1});
  oar.position.set(-5,-6);
  return {bow,oar};
}

// Traces use interpolated world coordinates so spray and dust remain on
// the route even while the replay camera pans to follow the officer.
function movementTrace(brush,path,progress,route,hoof) {
  brush.clear();
  // Anchor each mark to the moment the foot touched the path. Wind drags
  // dust away from the print while a wake grows outwards along both gunwales.
  const newest=Math.floor(progress*12);
  for (let i=Math.max(0,newest-17);i<=newest;i++){
    const t=i/12, age=(progress-t)/1.5;
    if(t>=path.length-1 || route[Math.round(t)])continue;
    const a=Math.floor(t), p=interpolate(path[a],path[a+1],t-a);
    const dx=Math.sin(i*13.51)*(4+age*11)+age*6;
    const rise=Math.sin(age*2.7)*(hoof?16:10),life=1-age;
    if(i%3===0)brush.ellipse(p.x+(i%2?3:-3),p.y,2.1,1.3).fill({color:0x543717,alpha:life*.78});
    brush.ellipse(p.x+dx,p.y-rise+2,4+age*5,2+age*3).fill({color:0x92502b,alpha:.31*life});
    brush.ellipse(p.x+dx,p.y-rise,4+age*4,2+age*2.3).fill({color:0xf6d891,alpha:.61*life});
    brush.circle(p.x-dx,p.y-rise-3,1.25).fill({color:0xffefc1,alpha:life});
  }
}

function moveBorder(brush, cell, corners, shown, col, edge) {
  [[0,-1],[1,0],[0,1],[-1,0]].forEach(([dx,dy],i)=>{
    if(shown.has((cell.x+dx) + ',' + (cell.y+dy)))return;
    const a=corners[i],b=corners[(i+1)%4];
    for (const [width,color] of [[4.2,col],[1.35,edge]]) brush.moveTo(a.x,a.y).lineTo(b.x,b.y).stroke({color,width});
  });
}

export function armyLayers(PIXI, atlas, layers, camera, world) {
  const { ranges, pins, pieces, signs, fx } = layers;
  const entries = [];
  const moveTiles=new Map();
  let ring, pointer, targets, terrainInspect, currentBattle, core;
  const painted=()=>isSiege(currentBattle.map);

  function spriteFor(entry, stance) {
    const {sprite,unit}=entry;
    const art=atlas.soldier(unit,stance==='aboard',entry.guard&&!entry.walking);
    sprite.texture=art.texture;
    sprite.anchor.set(.5,art.vessel?1.05:stance==='wading'?.84:.94);
    entry.shadow.texture=art.texture;
    entry.shadow.anchor.copyFrom(sprite.anchor);
    // Reuse the ground shadow as a compressed, mirrored reflection.
    entry.shadow.anchor.y=stance?.94:sprite.anchor.y;
    entry.shadow.skew.x=stance?.04:.58;
    entry.shadow.tint=stance?0x86d9df:0x271b16;
    entry.shadow.alpha=stance?.4:.31;
    entry.shadow.position.set(stance?0:5,stance?5:3);
    entry.pad.scale.set(1,stance?.65:1);
    entry.aboard.visible=art.vessel;
    entry.waterline.visible=!!stance;
    entry.waterline.y=stance==='aboard'?5:1;
    entry.waterline.tint=unit.armsType==='玄兵'?0x85ffdf:0xffffff;
    // With a neighbour directly above, leave its base visible.
    const span=entry.stacked ? Math.min(TILE_SIZE-1,art.size) : art.size;
    const ratio=span/Math.max(art.texture.width,art.texture.height);
    entry.scale=ratio;entry.naturalRight=art.naturalRight;entry.changed=art.changed;entry.stance=stance;
    face(entry,unit.facing);
  }
  function face(entry,direction) {
    entry.sprite.scale.set(entry.scale*((direction==='right')===entry.naturalRight ? 1 : -1),entry.scale);
    entry.shadow.scale.set(entry.sprite.scale.x*.98,entry.scale*(entry.stance?-.38:.39));
    entry.aboard.scale.x=direction==='right'?-1:1;
  }

  function addUnit(battle,unit,tile,position,busy,stacked) {
    const node = xy(pieces.addChild(new PIXI.Container()),position);
    const isAlly=unit.side==='player', color = isAlly ? 0xae331c : 0x214d8a;
    const selected=tile.classList.contains('selected') && !busy;
    const target=tile.classList.contains('targetable'), inspected=tile.classList.contains('is-inspected');
    const commander=tile.querySelector('.battle-commander-mark');
    const shadow=node.addChild(new PIXI.Sprite());
    shadow.position.set(5,3);
    shadow.skew.x=.58;
    shadow.tint=0x271b16;shadow.alpha=.31;
    const pad=node.addChild(new PIXI.Graphics());
    if(!painted())pad.ellipse(2,3.6,22,9.3).fill({color:0x17231d,alpha:.48})
      .ellipse(0,2,20.5,8.6).fill(0x4c2e1a)
      .ellipse(0,0,20,8.4).fill(color).stroke({color:selected?0xffed64:0xffe4ad,width:selected?2.4:1.25})
      .ellipse(0,0,17,6.7).fill({color:0x191619,alpha:.23}).stroke({color:0xffe7a8,width:.7,alpha:.6})
      .moveTo(-17,4).quadraticCurveTo(-3,11,17,4).stroke({color:isAlly?0xff7549:0x6dbafb,width:2})
      .moveTo(-10,7).quadraticCurveTo(-3,9,3,8.4).stroke({color:0xffeda8,width:1.4});
    if(painted()){
      pad.ellipse(0,1,20,7).fill({color:0x322012,alpha:.27})
        .stroke({width:selected?3:1.8,color:selected?0xfff4a0:color});
      if(selected)pad.ellipse(0,1,22,9).stroke({color:0xffb410,width:1.7});
    }
    // Even under colour blindness, allied bases have a round gold pin
    // and enemy bases have the diamond used in the overview legend.
    if(isAlly)pad.circle(0,8,2.2);
    else pad.poly([-3,8,0,5,3,8,0,11]);
    pad.fill(0xffe8a5).stroke({color:0x4f3419,width:.85});
    const motion=node.addChild(new PIXI.Container());
    const sprite=motion.addChild(new PIXI.Sprite());
    const {bow:aboard,oar}=hullAndWake(motion,PIXI,color);
    const waterline=node.addChild(new PIXI.Graphics());
    waterline.ellipse(0,-1,19,5)
      .fill({color:0x429da4,alpha:.35}).stroke({color:0xc8ffff,width:1.2,alpha:.75})
      .moveTo(-19,-4).quadraticCurveTo(-11,0,-4,-4).quadraticCurveTo(3,-8,10,-3).quadraticCurveTo(15,-1,19,-4)
      .stroke({color:0xeaffff,width:1.4});
    const hp=node.addChild(new PIXI.Graphics());
    const label=xy(signs.addChild(atlas.tag(unit.name, selected?'#ffdc86':isAlly?'#98291a':'#123c72',selected?'#5c270f':'#fff8e2')),add(position,point(0,9)));
    const entry={node,pad,motion,sprite,shadow,hp,unit,label,tile,selected,inspected,target,commander,aboard,oar,waterline,stacked,
      guard:isSiege(battle.map) && tile.classList.contains('objective'),
      beat:(unit.x*11.73+unit.y*3.7)%6.28,
      figure:tile.querySelector('.battle-figure'),logo:tile.querySelector('.battle-unit-logo')};
    const stance=riverStance(unit,battle.map.tiles[unit.y][unit.x]);
    spriteFor(entry,stance);
    if (commander) {
      const seal=commander.classList.contains('is-ally')?'#155849':isAlly?'#992812':'#133767';
      entry.crest=xy(node.addChild(atlas.tag(commander.textContent,seal,'#ffdf95',11)),point(21,stacked?-32:-42));
      entry.crest.scale.set(.9/atlas.textScale);
    }
    const inactive=unit.acted || unit.status?.stone || unit.status?.confusion;
    if (inactive) { sprite.tint = 0xb4b3ad; pad.alpha=.67; }
    if (unit.status?.stone) sprite.tint=0x92999a;
    if (selected&&!painted()) {
      pointer=node.addChild(new PIXI.Graphics());
      const tip=-sprite.height*sprite.anchor.y-3;
      pointer.poly([-8,tip-10,0,tip,8,tip-10,0,tip-7]).fill(0xffe773).stroke({color:0x8f3517,width:1.8});
    }
    if (entry.changed) entry.role=xy(node.addChild(atlas.tag(unit.armsType[0],isAlly?'#922f18':'#123e71','#fff6d5',11)),point(18,-10));
    if (target) {
      const skill=tile.classList.contains('skill-target');
      const corners=xy(node.addChild(new PIXI.Graphics()),point(0,-feet.y));
      // Leave the lower right open for the emblem. All marks stay in the hit cell.
      for(const [x,y] of [[-1,-1],[1,-1],[-1,1]]){
        for(const [width,color] of [[6,skill?0x201039:0x681708],[3,skill?0x8effff:0xffe57a]]){
          corners.moveTo(x*14,y*27).lineTo(x*27,y*27).lineTo(x*27,y*14)
            .stroke({width,color,join:'round'});
        }
      }
      entry.corners=corners;
      targets.push(entry);
      entry.badge=signs.addChild(new PIXI.Sprite(skill?atlas.skillBadge:atlas.attackBadge));
      entry.badge.anchor.set(1);
    }
    updateState(entry);
    entries.push(entry);
  }

  function updateState(entry) {
    const {unit,hp,node} = entry;
    const life=clamp(0,1,unit.troops/Math.max(1,battleTroopCapacity(unit)));
    hp.clear().rect(-23.5,-31,4.6,29).fill(0x282319).stroke({color:0xffedc7,width:1});
    if(life>0)hp.rect(-22.45,-3-27*life,2.6,27*life).fill(unit.side==='player'?0xff6749:0x5fbdff)
      .rect(-22.45,-3-27*life,2.6,Math.min(1.3,27*life)).fill(0xffefc4);
    if(painted()){
      const top=entry.stacked ? 0 : entry.guard ? 8 : -Math.ceil(entry.sprite.height*entry.sprite.anchor.y)-6;
      entry.barTop=top;
      hp.clear().rect(-17,top,34,4.7).fill(0x311e16).stroke({color:0xfff3d6,width:1})
        .rect(-16,top+1,32*life,2.7).fill(unit.side==='player'?0xff3928:0x3989ff);
    }
    if(entry.effects){entry.effects.destroy({children:true});entry.effects=null;}
    const status=[...fieldStatuses(currentBattle,unit),...activeBattleStatuses(unit.status)];
    if(status.length) {
      entry.effects=node.addChild(new PIXI.Container());
      status.slice(0,3).forEach(({key,name},idx)=>{
        const badge=entry.effects.addChild(atlas.tag(name[0],stateInk[key]||'#664932','#fff4c6',10));
        badge.scale.set(.84/atlas.textScale);
        xy(badge,point(-15+idx*14,-19));
      });
    }
  }

  // The HTML battle controls are authoritative about enabled moves, targeting,
  // previews and selection. Do not run a second rules engine in the artwork.
  function refresh(battle, grid, busy, tiles) {
    currentBattle=battle;
    for (const layer of [ranges,pins,pieces,signs]) empty(layer);
    moveTiles.clear();
    entries.length=0;pointer=ring=terrainInspect=null;targets=[];
    const {at,corner}=camera.plane;
    const surface=ranges.addChild(new PIXI.Graphics()), marks=pins.addChild(new PIXI.Graphics());
    const preview=grid.dataset.fieldPreview && JSON.parse(grid.dataset.fieldPreview);
    const fields=preview?[...(battle.formations||[]),preview]:battle.formations||[];
    for(const field of fields) {
      const center=fieldCenter(battle,field);
      if(!center)continue;
      const cells=fieldCells(battle,field);
      const filled=new Set(cells.map(pointKey));
      const trap=field.id==='eightGates';
      const color=field.id==='hawkWatch'?0x203663:field.id==='tenVictories'?0x973325:trap?0x66348c:field.id==='riverWall'?0x086478:0x986016;
      const border=field.side==='player'?0xffeda0:0x9bcaff;
      for(const p of cells){
        const face=corner(p.x,p.y);
        surface.poly(hull(face)).fill({color,alpha:field===preview?.29:.16});
        moveBorder(marks,p,face,filled,color,border);
      }
      const origin=at(center);
      // A fixed compass distinguishes a trapping field from a moving banner.
      if(field.id==='tenVictories'){
        const {x,y}=origin;
        for(const dx of [-1,1])for(const dy of [-1,1]){
          marks.moveTo(x+dx*9,y+dy*10).lineTo(x+dx*19,y+dy*10).lineTo(x+dx*19,y+dy*4)
            .stroke({color:0xffd27c,width:2});
        }
      }
      if(trap){
        for(const r of [19,15])marks.ellipse(origin.x,origin.y,r,r*.68)
          .stroke({color:border,width:1.45,alpha:.95});
        for(let i=0;i<8;i++){
          const a=Math.PI*i/4, dx=Math.cos(a), dy=.68*Math.sin(a);
          marks.moveTo(origin.x+12*dx,origin.y+12*dy).lineTo(origin.x+22*dx,origin.y+22*dy)
            .stroke({color:border,width:2});
        }
      }
    }
    const highlighted=Array.from(grid.querySelectorAll('.tile:is(.reachable,.range-covered)'),tile=>{
      const x=Number(tile.dataset.x), y=Number(tile.dataset.y);
      return {x,y,p:at({x,y}),tile};
    });
    const shown=new Set(highlighted.map(pointKey));
    for(const entry of highlighted){
      const {x,y,p,tile}=entry;
      const face=corner(x,y);
      const move=tile.classList.contains('reachable');
      if(move)moveTiles.set(pointKey(entry),tile);
      const {color,edge}=move && painted() ? {color:0x13ceb0,edge:0xbcfff3} : move ? shapes.movement : tile.classList.contains('range-attack') ? shapes.attack : shapes.skills;
      surface.poly(hull(face)).fill({color,alpha:move?.24:.34}).stroke({color:edge,width:1.45,alpha:.71});
      moveBorder(surface,entry,face,shown,color,edge);
      if(move&&!painted())marks.circle(p.x,p.y,3).fill(0xfff9d2).stroke({color:0x15463c,width:1.5});
    }
    const {x:cx,y:cy}=battle.map.objective;
    // The gate stands on the rear part of the objective. Keep its floor
    // highlight beneath the masonry instead of drawing across the door.
    surface.poly(hull(corner(cx,cy))).fill({color:0xffcd59,alpha:isSiege(battle.map)?.08:.31}).stroke({color:0x8a321a,width:4});
    surface.poly(hull(corner(cx,cy))).stroke({color:0xffef99,width:2});
    const inspected=grid.querySelector('.is-terrain-inspected');
    if(inspected){
      terrainInspect=point(+inspected.dataset.x,+inspected.dataset.y);
      const layer=terrainInspect.x===cx&&terrainInspect.y===cy?surface:marks;
      layer.poly(hull(corner(terrainInspect.x,terrainInspect.y))).stroke({color:0xfff9d2,width:3});
    }
    const living=battle.units.filter(alive).map(unit=>({x:unit.x,y:unit.y,unit,p:at(unit)})).sort((a,b)=>a.p.y-b.p.y);
    world.reveal(battle.weather,living,highlighted);
    for(const {unit,x,y,p} of living) {
      const tile=tiles[y*battle.map.width+x];
      if(!tile)continue;
      const yes=tile.classList.contains('selected')&&!busy;
      const target=tile.classList.contains('targetable');
      if(yes||target||tile.classList.contains('is-inspected')){
        const frame=(x===cx&&y===cy?ranges:pins).addChild(new PIXI.Graphics());
        const innerCourt=isSiege(battle.map) && x===cx && y===cy;
        const skill=tile.classList.contains('skill-target');
        frame.poly(hull(corner(x,y))).fill({color:skill?0x5532c1:target?0xc5311b:0xffbc29,alpha:innerCourt&&!target?.08:.52})
          .stroke({color:skill?0x291458:0x783314,width:5});
        frame.poly(hull(corner(x,y))).stroke({color:skill?0x83faff:target?0xffd679:0xfff4a9,width:2.6});
        if(yes&&!target)ring=frame;
        if(yes&&painted()&&!target)frame.alpha=.3;
      }
      const stacked=living.some(other=>other.x===x && other.y===y-1);
      addUnit(battle,unit,tile,footPosition(p),busy,stacked);
    }
    const active=entries.find(e=>e.selected);
    if(active){
      pieces.setChildIndex(active.node,pieces.children.length-1);
      signs.setChildIndex(active.label,signs.children.length-1);
    }
    core=isSiege(battle.map)?stronghold(PIXI,atlas,layers,battle,living,camera.plane):null;
  }

  function setStyle(names) {
    const z=camera.zoom;
    for(const entry of entries) {
      const {node,label,unit,selected,target,inspected,commander}=entry;
      node.scale.set(z<.42&&!target?1.07:1);
      if(entry.badge)entry.badge.scale.set(clamp(22,32,21/z)/entry.badge.texture.width);
      label.visible=(names===2&&z>=.62)||(names===1&&z>=.47&&(selected||target||inspected||unit.isRuler));
      label.scale.set(clamp(.76,1.14,1/z)/atlas.textScale);
      if(commander){
        entry.crest.visible=z>.5;
        entry.crest.scale.set(clamp(.64,.92,1.03/z)/atlas.textScale);
      }
      const thin=clamp(.72,1,1.35/z);
      entry.hp.scale.x=thin;
      entry.hp.x=-21*(1-thin);
      const onCore=entry.guard;
      if(onCore)label.visible=false;
      if(painted()){
        entry.hp.x=0;
        label.visible=!onCore&&!camera.inOverview&&(names===2||inspected||target||selected);
        label.scale.set(clamp(.78,1.65,.89/z)/atlas.textScale);
        let side=0;
        entry.labelOffset=entry.barTop-16;
        if(entry.stacked){
          // Keep a stacked nameplate clear of the next head and the screen edge.
          const p=camera.project(unit);
          const below=entries.some(e=>e.unit.x===unit.x&&e.unit.y===unit.y+1);
          if(below || p.y+(feet.y+23+label.height/2)*z>camera.height){
            const inward=p.x<camera.width/2?1:-1;
            side=[inward,-inward].find(dx=>currentBattle.map.tiles[unit.y]?.[unit.x+dx] &&
              !entries.some(e=>e.unit.x===unit.x+dx && e.unit.y===unit.y));
          }
          entry.labelOffset=side?-24:below?-16:23;
        }
        label.x=node.x+(side?side*(30+label.width/2):0);
        label.y=node.y+entry.labelOffset;
      }
    }
  }
  function updatePoses() {
    for(const entry of entries){
      const {node,tile,motion,sprite,figure,logo,label}=entry;
      // BattleEffects supplies CSS-pixel offsets, including its frame-by-frame
      // hit recoil. Only read authored inline values; never force a reflow.
      const transform=figure?.style.getPropertyValue('--battle-figure-motion');
      if (transform) {
        const m=new DOMMatrix(transform);
        motion.position.set(m.e/camera.zoom,m.f/camera.zoom);
        motion.rotation=Math.atan2(m.b,m.a);
        motion.scale.set(Math.hypot(m.a,m.b),Math.hypot(m.c,m.d));
      } else {motion.position.set(0,0);motion.rotation=0;motion.scale.set(1);}
      const brightness=Number(figure?.style.getPropertyValue('--battle-impact-brightness')||1);
      // An additive copy preserves the silhouette and uses the same atlas frame.
      // Avoid a per-unit color-matrix filter (and its intermediate render texture).
      if(brightness>1&&!entry.flash){
        const flash=entry.flash=motion.addChild(new PIXI.Sprite(sprite.texture));
        flash.blendMode='add';
        flash.tint=0xffdda2;
        flash.anchor.copyFrom(sprite.anchor);
      }
      if(entry.flash){
        const flash=entry.flash;
        flash.visible=brightness>1;
        if(flash.visible){
          flash.alpha=Math.min(.8,brightness-1);
          flash.position.copyFrom(sprite.position);
          flash.scale.copyFrom(sprite.scale);
          flash.rotation=sprite.rotation;
        }
      }
      // A cavalry charge can cross an entire cell. Fade its start badge
      // and use one instance of the existing texture as an ink afterimage.
      const travel=Math.hypot(motion.x,motion.y);
      if(travel>8&&!entry.echo&&!entry.stance){
        const echo=entry.echo=new PIXI.Sprite(sprite.texture);
        echo.anchor.copyFrom(sprite.anchor);
        echo.tint=entry.unit.side==='player'?0xffcc91:0x9fdabb;
        node.addChildAt(echo,node.getChildIndex(motion));
      }
      if(entry.echo){
        const echo=entry.echo;
        echo.visible=travel>8;
        if(echo.visible){
          echo.scale.copyFrom(sprite.scale);
          echo.position.set(motion.x*.53,motion.y*.53);
          echo.rotation=motion.rotation*.72;
          echo.alpha=clamp(0,.32,(travel-8)/64);
        }
      }
      const base=clamp(.16,1,1-(travel-6)/22);
      if(entry.crest)entry.crest.alpha=base;
      if(entry.role)entry.role.alpha=base;
      entry.hp.alpha=base;
      entry.shadow.position.set(motion.x+(entry.stance?0:5),entry.stance?5-motion.y*.38:motion.y+3);
      node.alpha=Number(tile.style.getPropertyValue('--battle-retreat-opacity')||logo?.style.opacity||1);
      label.alpha=node.alpha*base;
    }
  }

  function idle(time) {
    if(ring)ring.alpha=(painted()?.28:.88)+.12*Math.sin(time*.0045);
    if(pointer)pointer.y=2.7*Math.sin(time*.005);
    for (const {corners} of targets) corners.alpha=.86+.14*Math.cos(time*.006);
    if(camera.zoom<.58)return;
    for(const e of entries){
      if(e.walking || (!e.stance && (e.unit.status?.stone || e.unit.acted)))continue;
      const beat=Math.sin(time*(e.stance?.0038:.0028)+e.beat);
      e.sprite.y=e.unit.status?.stone?0:(beat-1)*(e.stance?.73:.4);
      if(e.stance){
        e.aboard.y=e.sprite.y;
        e.oar.rotation=.08*beat;
        e.shadow.skew.x=.12*beat;
        e.shadow.scale.y=-e.scale*(.37+.047*beat);
        e.shadow.alpha=.37+.07*beat;
        e.waterline.scale.x=1+.09*beat;
        e.waterline.alpha=.77+.22*beat;
      }
    }
  }

  async function march(unit,path,ms,view,onDraw,onStep,rate) {
    const entry=entries.find(e=>e.unit.id===unit.id);
    if(!entry||!path||path.length<2)return;
    const {node,label,sprite}=entry;
    const hoof=unit.armsType==='骑兵';
    entry.walking=true;
    if(entry.guard){
      spriteFor(entry,entry.stance);
      node.scale.set(1);
    }
    const trail=fx.addChild(new PIXI.Graphics());
    const trace=fx.addChild(new PIXI.Graphics());
    pieces.setChildIndex(node,pieces.children.length-1);
    const xyPath=path.map(p=>footPosition(camera.plane.at(p)));
    const route=path.map(p=>riverStance(unit,view.jadeLayer.map.tiles[p.y][p.x]));
    if(route.some(Boolean))trail.alpha=.43;
    trail.moveTo(xyPath[0].x,xyPath[0].y);
    for(const p of xyPath.slice(1))trail.lineTo(p.x,p.y);
    trail.stroke({color:0xe6a547,width:3.5}).stroke({color:0xfff0ae,width:1.4});
    for(const p of xyPath)trail.circle(p.x,p.y,3.4).fill(0xffea9e).stroke({color:0x714921,width:1.4});
    if(ring)ring.visible=false;
    let frame,finish;
    const onVisibility=()=>{if(document.hidden)finish();};
    try {
      const elapsed=playbackClock(rate);
      await new Promise((resolve,reject)=>{
        finish=()=>resolve();
        document.addEventListener('baye-skip',finish);
        document.addEventListener('visibilitychange',onVisibility);
        function step(now) {
          if(!view.isConnected||document.hidden) return resolve();
          try {
            const amount=clamp(0,path.length-1,elapsed(now)/ms);
            const index=Math.min(path.length-2,Math.floor(amount)), phase=amount-index;
            const a=xyPath[index],b=xyPath[index+1];
            // One hoof beat per tile, with the last fraction absorbing the
            // landing. Segment duration and arrival time stay unchanged.
            const stride=phase-.034*Math.sin(phase*Math.PI*2);
            const pos=interpolate(a,b,stride);
            const stance=route[Math.round(amount)];
            onStep?.(Math.round(amount));
            if(stance!==entry.stance)spriteFor(entry,stance);
            if(Math.abs(a.x-b.x)>3)face(entry,b.x>a.x?'right':'left');
            const lift=Math.sin(phase*Math.PI),kick=Math.sin(phase*Math.PI*2);
            const lean=Math.sign(b.x-a.x);
            const land=phase>.72?Math.sin((phase-.72)/.28*Math.PI):0;
            sprite.y= -lift*(stance?1.3:hoof?6.5:3.8)+land*.77;
            sprite.rotation=lean*(stance?.025*kick:hoof?-.084*kick:.082*lift);
            entry.aboard.y=stance?sprite.y:0;
            entry.shadow.alpha=stance?.38:.33-.16*lift;
            entry.shadow.x=stance?kick:5-lift*2.4*lean;
            entry.shadow.skew.x=stance?.15*kick:.58;
            movementTrace(trace,xyPath,index+stride,route,hoof);
            const near=camera.zoom>=.65;
            waterTrail(trace,route,xyPath,index+stride,unit.armsType,near);
            if(stance==='aboard'){
              entry.oar.rotation=.48*kick;
              entry.aboard.rotation=.048*kick;
              vesselWake(trace,pos,a,b,stride,near);
            }
            if(!stance && phase>.65) {
              const r=(phase-.65)/.35;
              trace.ellipse(pos.x,pos.y+1,16+17*r,6+8*r)
                .stroke({color:0xffe89e,width:2,alpha:.88*(1-r)});
            }
            xy(node,pos);xy(label,add(pos,point(0,entry.labelOffset??9)));
            const cell=camera.plane.inverse(point(pos.x,pos.y-feet.y)),screen=camera.project(cell);
            const dx=screen.x-clamp(53,camera.width-57,screen.x);
            const dy=screen.y-clamp(86,camera.height-48,screen.y);
            if(dx||dy)camera.pan(camera.plane.inverse(add(camera.plane.at(camera.center),point(dx/camera.zoom,dy/camera.zoom))));
            onDraw();
            if (amount>=path.length-1)resolve();else frame=requestAnimationFrame(step);
          } catch(error) { reject(error); }
        }
        frame=requestAnimationFrame(step);
      });
    } finally {
      cancelAnimationFrame(frame);
      document.removeEventListener('baye-skip',finish);
      document.removeEventListener('visibilitychange',onVisibility);
      entry.walking=false;
      sprite.y=sprite.rotation=entry.aboard.y=0;
      entry.oar.rotation=entry.aboard.rotation=0;
      entry.shadow.x=entry.stance?0:5;entry.shadow.alpha=entry.stance?.38:.31;
      trail.destroy();
      trace.destroy();
      if(ring)ring.visible=true;
    }
  }

  function hit(q) {
    const cell=camera.unproject(q);
    const nearest=point(Math.round(cell.x),Math.round(cell.y));
    // 整个占位格优先，邻格伸过来的武器、名牌和城防牌不能截走点击。
    const occupant=entries.find(e=>e.unit.x===nearest.x&&e.unit.y===nearest.y);
    if(occupant)return occupant.tile;
    // 名牌常横跨一整格，不能让它截走已经高亮的落脚点。
    const move=moveTiles.get(pointKey(nearest));
    if(move)return move;
    const dot=camera.project(nearest),z=camera.zoom;
    if(Math.hypot(dot.x-q.x,dot.y-q.y)<10*z)return null;
    for(let i=entries.length-1;i>=0;i--){
      const {label,unit,tile,sprite}=entries[i], p=camera.project(unit);
      const footY=p.y+feet.y*z;
      if ((label.visible&&Math.abs(q.x-label.x*z-camera.offset.x)<label.width*z/2&&Math.abs(label.y*z+camera.offset.y-q.y)<label.height*z/2)||
          (Math.abs(q.x-p.x)<17*z&&q.y<footY+6*z&&q.y>footY-sprite.height*sprite.anchor.y*z))return tile;
    }
    return null;
  }
  function placeMarkers(){
    core?.place(camera);
    // When the viewport cuts through a target, slide its emblem inward, never
    // onto a neighbouring tile. Keep the rest of the board fixed.
    const z=camera.zoom,offset=camera.offset;
    const right=(camera.width-offset.x-1)/z,bottom=(camera.height-offset.y-1)/z;
    const inset=TILE_SIZE/2-1;
    for(const {badge,node} of targets){
      const x=node.x,y=node.y-feet.y;
      badge.position.set(clamp(x-inset+badge.width,x+inset,right),
                         clamp(y-inset+badge.height,y+inset,bottom));
    }
  }
  return {refresh,setStyle,idle,march,hit,placeMarkers,hitCore(q){return core?.contains(camera,q);},
    impact(){for(const entry of entries)updateState(entry);},
    pose(effect){
      if (!effect) { updatePoses(); return; }
      const from=camera.project(effect.from), to=camera.project(effect.to);
      if(Math.abs(from.x-to.x)>1){
        for (const e of entries){
          const {x,y}=e.unit;
          if(x===effect.from.x&&y===effect.from.y) face(e,to.x>from.x?'right':'left');
          if(effect.type==='hit'&&x===effect.to.x&&y===effect.to.y)face(e,to.x>from.x?'left':'right');
        }
      }
      updatePoses();
    }
  };
}
