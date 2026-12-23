import { isSiege } from '../../game/SiegeScene.js';
import { PUYANG } from '../../game/Puyang.js';
import { reedbeds, drawPassages } from './puyang.js';
import { cityScroll } from './cityScroll.js';
import { hanRiver } from './hanRiver.js';
import { bridgeRuns } from './ground.js';
import { add, point, clamp } from './projection.js';
import { fortifications, paintInnerCourt } from './fortress.js';
import { battleRim } from './rim.js';
import { footprintAt } from '../../game/TerrainShapes.js';
import { gateHouses, isRiverTile } from '../../game/TerrainKinds.js';
import { battleTerrainStyle, battleSeason } from '../../game/BattleTerrainStyles.js';
import { showcaseRoutes } from '../../game/ShowcaseMaps.js';
import { brushDetails } from './detail.js';
import { citadelLayout } from './regions.js';

export const hull = points => points.flatMap(p => [p.x,p.y]);
export const xy = (graphic, p) => { graphic.position.set(p.x,p.y); return graphic; };
export const empty = layer => { for (const child of layer.removeChildren()) child.destroy({children:true}); };
const hue = (x,y) => {const v = Math.sin(x * 43.082 + 13.51 * y) * 413.62; return v - Math.floor(v);};
const line = (brush,a,b,color,width) => brush.moveTo(a.x,a.y).lineTo(b.x,b.y).stroke({color,width});

// The sill, shadow and stone steps all use the same two ground axes.
function citySteps(brush,{gate,across,depth,span}) {
  const at=(u,v)=>point(gate.x+u*across.x+v*depth.x,gate.y+u*across.y+v*depth.y);
  const strip=(width,a,b,color,alpha=1)=>brush.poly(hull([
    at(-width,a),at(width,a),at(width,b),at(-width,b)
  ])).fill({color,alpha});
  const half=Math.abs(span.x/across.x)*.5;
  strip(half,-.42,.12,0x1c271f,.22);
  strip(half*.98,-.23,.054,0x392114,.42);
  strip(.27,0,.36,0x443324,.86);
  for(let i=0;i<4;i++){
    const t=i*.085;
    strip(.2+i*.015,t,t+.06,0xbba685);
    line(brush,at(-.21,t+.06),at(.21,t+.06),0xffdf9e,.75);
  }
}

// Only clear the part of the wall between the camera and a rear rank.
// Keep the atlas intact for the survey, and reuse this canvas across turns.
function cityCover(atlas) {
  const texture=atlas.terrain[8], {frame}=texture;
  let mask, previous;
  return (layout,bodies,cells)=>{
    const {gate,span,height,anchor,obscures}=layout;
    const guards=bodies.filter(k=>obscures(k.p)), targets=cells.filter(k=>obscures(k.p));
    if(!guards.length&&!targets.length)return texture;
    if(!mask){
      const surface=document.createElement('canvas');
      surface.width=frame.width;surface.height=frame.height;
      mask=atlas.from(surface);
      mask.source.autoGenerateMipmaps=true;
    }
    const positions=list=>list.map(k=>k.x+','+k.y).join(';');
    const key=span.x+'/'+positions(guards)+'/'+positions(targets);
    if(previous===key)return mask;
    const c=mask.source.resource.getContext('2d');
    c.clearRect(0,0,frame.width,frame.height);
    c.drawImage(texture.source.resource,frame.x,frame.y,frame.width,frame.height,0,0,frame.width,frame.height);
    c.save();
    // Invert the sprite transform so the fade stays round in screen space.
    c.translate(anchor.x*frame.width,anchor.y*frame.height);
    c.scale(frame.width/span.x,frame.height/height);
    c.transform(1,-span.y/span.x,0,1,0,0);
    c.translate(-gate.x,-gate.y);
    c.globalCompositeOperation='destination-out';
    function soften(x,y,r,strength){
      const fade=c.createRadialGradient(x,y,r*.45,x,y,r);
      fade.addColorStop(0,'rgba(0,0,0,'+strength+')');
      fade.addColorStop(1,'transparent');
      c.fillStyle=fade;
      c.fillRect(x-r,y-r,2*r,2*r);
    }
    for(const {p} of targets)soften(p.x,p.y,32,.64);
    for(const {p} of guards)soften(p.x,p.y-12,40,.84);
    c.restore();
    mask.source.update();
    previous=key;
    return mask;
  };
}

// Two flowing ribbons pinned to the actual poles in the palace artwork.
// Their poses differ because the downwind pole follows the gust later.
function standard(brush,x,y,width,phase,allied) {
  const line1=[],line2=[],shine=[];
  for(let i=0;i<=14;i++){
    const f=i/14;
    const lift=Math.sin(f*8-phase)*(.08+.13*f)+Math.sin(f*11-1.3*phase)*f*.073;
    const p=point(x+width*f,y+(.031*f+lift*.13)*width);
    line1.push(p);
    line2.unshift(point(p.x,p.y+width*(.426-.195*f)));
    shine.push(point(p.x,p.y+width*.136));
  }
  brush.poly(hull([...line1,...line2])).fill(allied?0xad311b:0x174487)
    .stroke({color:allied?0x852115:0x123469,width:.69});
  brush.moveTo(x,shine[0].y);
  for(const p of shine)brush.lineTo(p.x,p.y);
  brush.stroke({color:allied?0xee8960:0x779edd,width:1.38,alpha:.87});
  brush.moveTo(x,line1[0].y);
  for(const p of line1)brush.lineTo(p.x,p.y);
  brush.stroke({color:0xffdf8f,width:.74});
}

export function landscape(PIXI, atlas, layers, map, month, ground, defending) {
  const { floor, water, grid, scenery, labels } = layers;
  const profile = battleTerrainStyle(map.cityName, map.template) || battleTerrainStyle('',0);
  const reeds=isSiege(map);
  const scroll = atlas.panorama && (reeds ? reedbeds : atlas.scene ? cityScroll : hanRiver)(PIXI,atlas,layers,map);
  const terrain = scroll ? null : floor.addChild(new PIXI.Container());
  const verge=atlas.verge ? floor.addChild(new PIXI.Sprite(atlas.from(atlas.verge))) : null;
  if(verge)verge.texture.source.autoGenerateMipmaps=true;
  let sheet, rim, details;
  if (terrain) {
    const trim = layers.banners.addChild(new PIXI.Container());
    rim = battleRim(PIXI,atlas,{floor:terrain, banners:trim},map,profile);
    sheet = terrain.addChild(new PIXI.Sprite(atlas.from(ground)));
    sheet.texture.source.autoGenerateMipmaps = true;
    details = brushDetails(PIXI,atlas,terrain,map,month);
  }
  const ripples = water.addChild(new PIXI.Graphics());
  const air = layers.banners.addChild(new PIXI.Graphics());
  const guides = grid.addChild(new PIXI.Graphics());
  const season = battleSeason(month);
  const runs = bridgeRuns(map);
  const foundation=terrain?.addChild(new PIXI.Graphics());
  const court=reeds?innerCourt(PIXI,atlas,floor,map.objective):null;
  const cover=cityCover(atlas);
  const streams = [], objects = [], sights = [], flags = [], dwellings = [], standards = [];
  let gust=1, precipitation=false;
  const oakTone = season === 'autumn' ? 0xffcc94 : season === 'winter' ? 0xc7e1ed : 0xf5f8eb;
  const rockTone = {dry:0xf1d3a6,continental:0xead9cf,maritime:0xc0dce9}[profile.climate] || 0xf5fbef;
  const tint = { 晴:0xffffff, 风:0xfaf8e8, 阴:0xe2ecee, 雨:0xc3dade, 冰雹:0xd2e2f4 };

  function landmark(name, p, rise, city = false, entrance = false) {
    const color=city?(defending?'#8b321c':'#153b66'):entrance?'#56311d':'#113d36';
    const pin=labels.addChild(atlas.tag(name,color,'#ffe8af',city?18:14));
    const rod=labels.addChild(new PIXI.Graphics());
    sights.push({ p,pin,rod,rise,city,entrance });
  }
  function rebuild(plane) {
    const v=plane.world(1,0),w=plane.world(0,1);
    if(sheet){
      const cell=ground.width/map.width;
      sheet.setFromMatrix(new PIXI.Matrix(v.x/cell,v.y/cell,w.x/cell,w.y/cell,0,0));
    }
    if(verge){
      const scale=map.width/atlas.verge.width;
      verge.setFromMatrix(new PIXI.Matrix(v.x*scale,v.y*scale,w.x*scale,w.y*scale,0,0));
    }
    court?.align(plane);
    if(scroll)scroll.align(plane,standards);
    else { details.align(plane); rim(plane); }
    guides.clear();
    if(reeds)drawPassages(guides,plane,map);
    else for (const [slide,color,width,alpha] of [[0,0x163d33,1.05,.30],[.018,0xfff8ce,.86,.27]]) {
      for(let i=1;i<map.width;i++) {
        const a=plane.world(i+slide,0),b=plane.world(i+slide,map.height);
        guides.moveTo(a.x,a.y).lineTo(b.x,b.y);
      }
      for(let i=1;i<map.height;i++) {
        const a=plane.world(0,i+slide),b=plane.world(map.width,i+slide);
        guides.moveTo(a.x,a.y).lineTo(b.x,b.y);
      }
      guides.stroke({color,width,alpha});
    }
    // The Puyang painting needs two extra wall cells to close the parapet.
    if(terrain || (reeds && map.cityName==='濮阳')){
      const crossings=(terrain || floor).addChild(new PIXI.Container());
      const structures=fortifications(PIXI,atlas,map,runs);
      if(terrain)structures(plane,crossings,objects,flags,standards);
      else structures(plane,crossings,objects,flags,standards,
        (x,y,type)=>type==='wall'&&x===(map.court?.x??0)+9&&(y===4||y===5));
    }
    const shadow=terrain && scenery.addChild(new PIXI.Graphics());
    const seed=(map.cityName||'').codePointAt(0)||17;
    const variant = terrain && new Int8Array(map.width*map.height).fill(-1);
    map.tiles.forEach((row,y)=>row.forEach((type,x)=>{
      const v=hue(x+seed,y),p=plane.at({x,y});
      if(reeds && !type){
        if(verge || scroll)return;
        foundation.poly(hull(plane.corner(x,y))).fill({color:0x172e27,alpha:.78});
        return;
      }
      if(isRiverTile(type)) {
        if (v>.32) streams.push({x:p.x+(hue(y,x)-.5)*25,y:p.y+(v-.65)*19,seed:v});
        return;
      }
      if(scroll){
        if(type==='city'&&!reeds)landmark(map.cityName,p,112,true);
        return;
      }
      // If the painting is missing, keep one building per courtyard.
      const hall=(type==='village'||type==='camp')&&footprintAt(map,x,y)?.hall;
      if(hall&&(hall.x!==x||hall.y!==y))return;
      let n,w,h;
      if(type==='forest'||type==='mountain'){
        const index=y*map.width+x, forest=type==='forest';
        const blossoms = season==='spring' ? .24 : profile.climate==='humid' ? .055 : .006;
        n=forest ? (v<blossoms?2:v<.38?0:v<.79?3:1) : (v<.23?5:v<.48?6:4);
        // A different silhouette beside the previous one, even along a
        // straight ridge. Anchors remain inside their tactical cells.
        const west=x ? variant[index-1] : -1, north=variant[index-map.width];
        for(let i=0;i<2&&(n===west||n===north);i++)n=forest?(n===3?0:n===0?1:3):4+(n-3)%3;
        variant[index]=n;
        const density=Number(row[x-1]===type)+Number(map.tiles[y-1]?.[x]===type)
          +Number(row[x+1]===type)+Number(map.tiles[y+1]?.[x]===type);
        const scale=hue(x+seed*.31,y+74);
        w=forest?46+scale*16+density*3:68+scale*19+density*4;
        h=forest?w*(.78+hue(y,x)*.27):w*((n===6?.62:.8)+hue(y,x+1)*.31);
      } else if(type==='village'){
        n=v<.5?9:10;w=68;h=61;
      } else if(type==='city'){
        if(reeds)return;
        const texture=atlas.terrain[8];
        const name=texture.source!==atlas.terrain[0].source ? map.cityName : null;
        const layout=citadelLayout(plane,{x,y},name,profile.fort);
        const {gate,anchor,span,height,posts}=layout;
        const sprite=new PIXI.Sprite(texture);
        sprite.anchor.set(anchor.x,anchor.y);
        sprite.setFromMatrix(new PIXI.Matrix(span.x/texture.width,span.y/texture.width,
          0,height/texture.height,gate.x,gate.y));
        sprite.tint=0xfffaef;
        citySteps(foundation,layout);
        w=Math.abs(span.x);
        objects.push({sprite,x,y,p,w,h:height,type,layout});
        dwellings.push({sprite,loc:gate,w,h:height,type,posts});
        landmark(map.cityName||'城池',gate,height*anchor.y+21,true);
        return;
      } else if(type==='camp'){
        n=11;w=78;h=74;
        if(!reeds)landmark('营寨',p,73);
      } else if(type==='grass' && v<.075){
        n=7;w=12+v*149;h=w*.67;
      } else return;
      const sprite=new PIXI.Sprite(atlas.terrain[n]);
      const shift=n===7?point(12,6):n<7?point((hue(y+71,x)-.5)*15,(hue(x+11,y)-.5)*10):point(0,0);
      const loc=hall?plane.at({x:x+(hall.side-1)/2,y:y+(hall.side-1)/2}):add(p,shift);
      if(hall){w=61*hall.side;h=58*hall.side;}
      sprite.width=w;sprite.height=h;
      sprite.anchor.set(.5,hall ? .5 : n<=3 ? .76 : .79);
      xy(sprite,loc);
      if(hue(x,y+4)<.46&&n<8)sprite.scale.x*=-1;
      sprite.tint=type==='forest'?oakTone:type==='mountain'?rockTone:0xfffaef;
      const foot=loc.y+h*(hall ? .32 : .066);
      const r=.132;
      shadow.ellipse(loc.x+w*.1,foot+2,w*.51,h*r*1.3).fill({color:0x24382f,alpha:.105});
      shadow.ellipse(loc.x+w*.04,foot,w*.415,h*r).fill({color:0x1e3025,alpha:.22});
      objects.push({sprite,x,y,p:hall?loc:p,w,h,type});
      if(type==='village'||type==='camp')dwellings.push({sprite,loc,w,h,type});
    }));
    objects.sort((a,b)=>a.p.y-b.p.y).forEach(k=>scenery.addChild(k.sprite));
    for(const {x,y,name,pair} of gateHouses(map)){
      landmark((pair?'双道':'')+name,plane.at({x:pair?x+.5:x,y}),-49,false,true);
    }
    for(const {x,y,name} of map.posts??[]){
      landmark(name,plane.at({x,y}),-49,false,true);
    }
    const routes=map.routes ?? (map.showcase && showcaseRoutes[map.cityName]?.routes);
    if (routes?.length) {
      for (const [label,x,y] of routes) {
        if (!map.tiles[y]?.[x]) continue;
        const text=label==='争夺桥头'?'主桥':label==='上游侧渡'?'侧渡':label;
        if(map.tiles[y][x]==='gate') {
          // Keep the route marker above both eaves and the two sentry flags.
          const alongY=['gate','wall'].includes(map.tiles[y+1]?.[x]);
          const dx=alongY?0:1, dy=alongY?1:0;
          const half=map.tiles[y+dy]?.[x+dx]==='gate' ? .5 : 0;
          const postRise=plane.world(dx,dy).y*(1+half);
          landmark(text,plane.at(point(x+dx*half,y+dy*half)),Math.max(94,72+postRise));
        } else if(map.scene===PUYANG&&scroll) {
          const p=plane.at({x,y});
          const dx=map.tiles[y][x]==='bridge'?1:-1;
          const pin=labels.addChild(atlas.tag(text,'#fbe9bd','#442609',13));
          sights.push({p:point(p.x+dx*85,p.y),pin,rod:labels.addChild(new PIXI.Graphics()),rise:0,route:true});
        } else if(map.terrainGuide){
          // Anchor a group at its north edge so the tag leaves both lanes
          // and all the landing bonuses visible.
          const area=footprintAt(map,x,y);
          const anchor=area?.cells[0]??{x,y};
          let end=anchor.x;
          while(area&&map.tiles[anchor.y][end+1]===area.kind)end++;
          landmark(text,plane.at({x:(anchor.x+end)/2,y:anchor.y}),56);
        } else landmark(text,plane.at({x,y}),['camp','mountain','village'].includes(map.tiles[y][x])?65:39);
      }
    } else {
      for (const {x,y,dx,dy,n} of runs.filter(r=>r.n>1).sort((a,b)=>b.n-a.n).slice(0,2)) {
        landmark('桥头',plane.at(point(x+dx*(n-1)/2,y+dy*(n-1)/2)),42);
      }
    }
  }

  function reveal(weather, bodies, cells) {
    const tone=tint[weather] ?? 0xffffff;
    if(scroll)scroll.tint=tone;
    else sheet.tint=tone;
    if(verge)verge.tint=tone;
    court?.reveal(tone,bodies,cells);
    gust=weather==='风'?1.67:weather==='雨'?1.25:1;
    precipitation=weather==='雨'||weather==='冰雹';
    for (const {sprite,x,y,p,w,h,type,layout} of objects) {
      if(type==='wall')continue;
      if(type==='city'){
        sprite.texture=cover(layout,bodies,cells);
        continue;
      }
      const occupied=bodies.some(k=>k.x===x&&k.y===y);
      const covers=bodies.some(k=>Math.abs(k.p.x-p.x)<w*.44+11&&p.y>k.p.y-14&&p.y<k.p.y+h*.76);
      const obstructs=cells.some(k=>Math.abs(k.p.x-p.x)<w*.45&&p.y>k.p.y&&p.y<k.p.y+h*.68);
      const onSquare=cells.some(k=>k.x===x&&k.y===y);
      sprite.alpha = occupied ? .2 : onSquare ? .37 : covers ? .42 : obstructs ? .52 : 1;
    }
    for (const sight of sights) {
      const {p,rise}=sight;
      sight.covered=bodies.some(k=>Math.abs(k.p.x-p.x)<51&&Math.abs(k.p.y-18-p.y+rise)<36);
      if(sight.entrance)sight.covered ||= cells.some(k=>Math.abs(k.p.x-p.x)<62&&Math.abs(k.p.y-p.y+rise)<34);
    }
  }

  function style(scale, showGrid, showLabels) {
    details?.style(scale);
    guides.alpha=!!scroll&&!reeds ? .52 : 1;
    grid.visible=showGrid&&scale>.38;
    const s=clamp(.83,5,1/scale);
    for (const sight of sights) {
      const {p,pin,rod,rise,city,covered}=sight;
      sight.enabled=(showLabels||city) && !covered && (scale>.44||city||!!scroll&&!sight.entrance);
      if (!sight.enabled) continue;
      const dy=p.y-Math.max(rise,city?40*s:rise);
      xy(pin,point(p.x,dy));pin.scale.set(s/atlas.textScale);
      if(sight.route||sight.entrance)continue;
      rod.clear().moveTo(p.x,dy+10*s).lineTo(p.x,dy+24*s).stroke({color:0xffdd9b,width:s*1.8})
        .poly([p.x-3*s,dy+24*s,p.x,dy+27*s,p.x+3*s,dy+24*s,p.x,dy+21*s]).fill(0xffecb3).stroke({color:0x553420,width:.85*s});
    }
  }

  function placeLabels(camera,obstacles) {
    const {zoom,offset,width,height}=camera;
    const taken=[...obstacles];
    for (const {pin,rod,enabled} of sights) {
      const x=pin.x*zoom+offset.x,y=pin.y*zoom+offset.y;
      const w=pin.width*zoom*.5, h=pin.height*zoom*.5;
      pin.visible=rod.visible=enabled && x>w && x<width-w && y>h && y<height-h &&
        !taken.some(rect=>x+w>rect.x && x-w<rect.right && y+h>rect.y && y-h<rect.bottom);
      if(pin.visible)taken.push({x:x-w-2,y:y-h-2,right:x+w+2,bottom:y+h+2});
    }
  }

  function animate(time, camera) {
    ripples.clear();air.clear();
    if(scroll)scroll.animate(time,gust,camera,precipitation);
    if (camera.zoom<.34 && !scroll) return;
    const offset = camera.offset;
    for (const p of standards) {
      const x=p.x*camera.zoom+offset.x,y=p.y*camera.zoom+offset.y;
      if(x< -45||x>camera.width+10||y< -30||y>camera.height+100)continue;
      air.ellipse(p.x+3,p.y+1,6,2).fill({color:0x271d12,alpha:.35});
      const top=add(p,point(0,-29));
      line(air,p,top,0x46261a,2.5);
      line(air,add(p,point(-.49,0)),add(top,point(-.49,0)),0xd8ab69,.81);
      air.circle(top.x,top.y,1.84).fill(0xf5bc5c).stroke({color:0x58301d,width:.72});
      standard(air,top.x+.15,top.y+2.8,20,time*.0048*gust+p.x,defending);
    }
    for (const {sprite,loc,w,h,type,posts} of dwellings) {
      if(type==='city'){
        const phase=time*.0046*gust;
        if(posts.length){
          for(const [i,foot] of posts.entries()){
            const top=add(foot,point(0,-.155*h));
            line(air,foot,top,0x412612,2.3);
            line(air,add(foot,point(-.4,0)),add(top,point(-.4,0)),0xffcb6a,.83);
            air.circle(top.x,top.y,1.64).fill(0xffd983).stroke({color:0x57301b,width:.8});
            standard(air,top.x+.53,top.y+2.35,.153*w,phase-i*.94,defending);
          }
        }else{
          standard(air,loc.x-.295*w,loc.y-.718*h,.168*w,phase,defending);
          standard(air,loc.x+.21*w,loc.y-.718*h,.168*w,phase-.94,defending);
        }
      } else if(sprite.alpha>.7) {
        const sx=loc.x*camera.zoom+offset.x,sy=loc.y*camera.zoom+offset.y;
        if(sx< -80||sx>camera.width+80||sy< -100||sy>camera.height+200)continue;
        for(let i=0;i<7;i++){
          const s=(time/3400+i/7+Math.abs(loc.x*.118))%1;
          const p=point(loc.x+w*.14+s*14*gust+Math.sin(s*8+loc.y)*1.8,loc.y-h*.51-s*32);
          air.ellipse(p.x,p.y,1.4+s*6,1.5+s*6).fill({color:0xfff4de,alpha:.44*(1-s)});
        }
      }
    }
    for(const {x,y,seed} of streams){
      const u=x*camera.zoom+offset.x,v=y*camera.zoom+offset.y;
      if(u< -30||v< -30||u>camera.width+30||v>camera.height+30) continue;
      if(precipitation && time){
        const beat=time/(880+seed*690)+seed*47;
        const f=beat%1, cycle=Math.floor(beat);
        if(f>.78) continue;
        const a=x+12*Math.sin(cycle+seed*54),b=y+7*Math.cos(cycle*1.7);
        const r=1+f*13;
        ripples.ellipse(a,b,r,r*.38).stroke({color:0xe6ffff,width:1.15,alpha:(.8-f)*.86});
        if(f<.22)ripples.circle(a,b-f*15,1.15).fill({color:0xf1ffff,alpha:.9-4*f});
        continue;
      }
      const s=(time*gust/(2110+seed*940)+seed*29)%1,q=Math.sin(Math.PI*s),a=x+10*s-6;
      if(q>.15){
        ripples.moveTo(a-8*q,y-1).quadraticCurveTo(a,y+1.2,a+10*q,y-.6).stroke({color:0xfffbe3,width:1.38,alpha:q*.68});
        ripples.moveTo(a-4*q,y+2.7).quadraticCurveTo(a,y+3.7,a+3*q,y+2.6).stroke({color:0xd1ffff,width:1,alpha:q*.5});
      }
      if(!precipitation&&seed>.78&&q>.72){
        const sparkle=(q-.72)*3.48, ray=sparkle*4;
        ripples.moveTo(a,y-ray).lineTo(a,y+ray).stroke({color:0xfffce6,width:1.4,alpha:sparkle});
      }
    }
    for (const p of flags) {
      const top=add(p,point(0,-31));
      line(ripples,p,top,0x4d2913,2.4);
      line(ripples,add(p,point(-.55,0)),add(top,point(-.55,0)),0xffce71,.8);
      const band=[],trim=[];
      for(let i=0;i<=10;i++){
        const v=i/10,q=point(top.x-17*v,top.y+3+Math.sin(time*.0031*gust+v*6.4+p.x)*v*2.2);
        band.push(q);trim.unshift(add(q,point(0,8*(1-v)+1)));
      }
      ripples.poly(hull([...band,...trim])).fill(0xd29938).stroke({color:0x71461e,width:.9});
      ripples.circle(top.x,top.y,2).fill(0xffcf64).stroke({color:0x623512,width:.8});
    }
  }
  return { rebuild, reveal, style, placeLabels, animate };
}

function innerCourt(PIXI,atlas,floor,objective) {
  const canvas=document.createElement('canvas');
  const scale=4;
  canvas.width=104*scale;
  canvas.height=120*scale;
  const ctx=canvas.getContext('2d');
  const keep=floor.addChild(new PIXI.Sprite(atlas.from(canvas)));
  keep.texture.source.autoGenerateMipmaps=true;
  keep.anchor.set(.5,.7);
  keep.scale.set(1/scale);
  return {
    align(plane){
      xy(keep,plane.at(objective));
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height*.7);
      paintInnerCourt(ctx,plane);
      keep.texture.source.update();
    },
    reveal(tint,bodies,cells){
      keep.tint=tint;
      const behind=({p})=>Math.abs(keep.x-p.x)<33 && keep.y-p.y>22 && keep.y-p.y<74;
      keep.alpha=(bodies.some(behind)||cells.some(behind)) ? .55 : 1;
    }
  };
}
