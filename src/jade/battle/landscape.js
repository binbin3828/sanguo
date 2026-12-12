import { bridgeRuns } from './ground.js';
import { add, interpolate, point, clamp } from './projection.js';
import { battleTerrainStyle, battleSeason } from '../../game/BattleTerrainStyles.js';
import { showcaseRoutes } from '../../game/ShowcaseMaps.js';
import { brushDetails } from './detail.js';

export const hull = points => points.flatMap(p => [p.x,p.y]);
export const xy = (graphic, p) => { graphic.position.set(p.x,p.y); return graphic; };
export const empty = layer => { for (const child of layer.removeChildren()) child.destroy({children:true}); };
const hue = (x,y) => {const v = Math.sin(x * 43.082 + 13.51 * y) * 413.62; return v - Math.floor(v);};
const line = (brush,a,b,color,width) => brush.moveTo(a.x,a.y).lineTo(b.x,b.y).stroke({color,width});

// Upright details are independent from the projected terrain underneath them.
// Walls and gates come only from gameplay tiles. No decorative city changes
// the area of the one-square objective or the width of its approaches.
function rampart(brush, plane, tile, x,y) {
  const corners = plane.corner(x,y);
  const h = tile === 'gate' ? 5 : 17;
  const top = corners.map(p => add(p,point(0,-h)));
  const side = (i,j,fill) => brush.poly(hull([corners[i],corners[j],top[j],top[i]])).fill(fill)
    .stroke({color:0x584235,width:1});
  if (tile === 'gate') {
    brush.poly(hull(corners)).fill({color:0xd9a449,alpha:.50}).stroke({color:0xffe4a5,width:1.7});
    // Leave the traversable centre open.
    for (const index of [1,3]) {
      const p = interpolate(corners[index],plane.at({x,y}),.21);
      const q = add(p,point(0,-26));
      line(brush,p,q,0x4c2519,7);
      line(brush,p,q,0xbe552c,4);
      brush.poly([q.x-8,q.y,q.x,q.y-8,q.x+8,q.y]).fill(0x1a4a47).stroke({color:0xeac16d,width:1});
    }
    return;
  }
  side(1,2,0x62564a);
  side(2,3,0x817062);
  brush.poly(hull(top)).fill(0xb5a58d).stroke({color:0x453831,width:1.2});
  for (let i=0;i<4;i++) {
    const a=top[i], b=top[(i+1)%4];
    line(brush,a,b,0x4c3e33,3);
    for (let n=0;n<3;n++) {
      const c=interpolate(a,b,n/3), d=interpolate(a,b,(n+.55)/3);
      const u=add(c,point(0,-4)), v=add(d,point(0,-4));
      brush.poly(hull([c,d,v,u])).fill(0x816649).stroke({color:0x483c30,width:.8});
      line(brush,u,v,0xe5cda4,2);
    }
  }
}

function bridge(brush, plane, run, flags) {
  const {x,y,dx,dy,n} = run;
  const deck = (i, offset) => plane.world(x + i*dx + (.5+offset)*dy, y + i*dy + (.5+offset)*dx);
  for (const offset of [-.33,.33]) {
    const l=deck(-.14,offset), r=deck(n+.14,offset);
    const count=n*2+2;
    for(let i=0;i<=count;i++){
      const p=interpolate(l,r,i/count),q=add(p,point(0,-11));
      line(brush,p,q,0x572d12,4.4);line(brush,add(p,point(-1,0)),add(q,point(-1,0)),0xd88b3f,1.6);
      brush.circle(q.x,q.y,i%4?1.8:3).fill(0xffd37e).stroke({color:0x66381c,width:1});
    }
    for(let [j,col,h] of [[9,0x693220,3.8],[10,0xffcf7a,1.2]])line(brush,add(l,point(0,-j)),add(r,point(0,-j)),col,h);
  }
  if(n>1) flags.push(deck(-.14,-.33), deck(n+.14,-.33));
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
  const sheet = new PIXI.Sprite(atlas.from(ground));
  sheet.texture.source.autoGenerateMipmaps = true;
  const shelf = floor.addChild(new PIXI.Graphics());
  floor.addChild(sheet);
  const details=brushDetails(PIXI,atlas,floor,map,month);
  const brush = floor.addChild(new PIXI.Graphics());
  const ripples = water.addChild(new PIXI.Graphics());
  const air = layers.banners.addChild(new PIXI.Graphics());
  const guides = grid.addChild(new PIXI.Graphics());
  const profile = battleTerrainStyle(map.cityName, map.template) || battleTerrainStyle('',0);
  const season = battleSeason(month);
  const runs = bridgeRuns(map);
  const streams = [], objects = [], sights = [], flags = [], dwellings = [];
  let gust=1;
  const oakTone = season === 'autumn' ? 0xffcc94 : season === 'winter' ? 0xc7e1ed : 0xf5f8eb;
  const rockTone = {dry:0xfbc381,continental:0xead9cf,maritime:0xc0dce9}[profile.climate] || 0xf5fbef;
  const tint = { 晴:0xffffff, 风:0xfaf8e8, 阴:0xe2ecee, 雨:0xc3dade, 冰雹:0xd2e2f4 };

  function landmark(plane, name, x, y, rise, city = false) {
    const p=plane.at({x,y});
    const pin=labels.addChild(atlas.tag(name,city?(defending?'#8b321c':'#153b66'):'#113d36','#ffe8af',city?18:14));
    const rod=labels.addChild(new PIXI.Graphics());
    sights.push({ p,pin,rod,rise,city });
  }
  function rebuild(plane) {
    streams.length = objects.length = flags.length = sights.length = dwellings.length = 0;
    empty(scenery); empty(labels);
    const v=plane.world(1,0),w=plane.world(0,1),cell=ground.width/map.width;
    sheet.setFromMatrix(new PIXI.Matrix(v.x/cell,v.y/cell,w.x/cell,w.y/cell,0,0));
    details.align(plane);
    const outline=hull([plane.world(0,0),plane.world(map.width,0),
      plane.world(map.width,map.height),plane.world(0,map.height)]);
    shelf.clear();
    for(const [offset,col] of [[18,0x453820],[16,0x946735],[13,0x67472b],[8,0x8c6034],[5,0xcaa368]]){
      shelf.poly(outline.map((a,i)=>i%2?a+offset:a)).fill(col);
    }
    brush.clear().poly(outline).stroke({color:0x593d23,width:5}).poly(outline).stroke({color:0xffdf8d,width:2});
    guides.clear();
    for (const [slide,color,width,alpha] of [[0,0x1d4635,1.1,.32],[.018,0xfff8ce,.92,.39]]) {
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
    for (const run of runs) bridge(brush, plane, run, flags);
    const shadow=scenery.addChild(new PIXI.Graphics());
    const seed=(map.cityName||'').codePointAt(0)||17;
    map.tiles.forEach((row,y)=>row.forEach((type,x)=>{
      const v=hue(x+seed,y),p=plane.at({x,y});
      if(type==='river') {
        if (v>.4) streams.push({x:p.x+(hue(y,x)-.5)*36,y:p.y+(v-.65)*22,seed:v});
        return;
      }
      if(type==='wall' || type==='gate'){
        rampart(brush, plane, type, x,y);
        if(type==='gate') flags.push(add(p,point(10,0)));
        return;
      }
      let n,w,h;
      if(type==='forest'){
        const blossoms = season==='spring' ? .31 : profile.climate==='dry' ? .025 : .13;
        n=v<blossoms?2:v<.46?0:v<.72?3:1; w=49+hue(x+4,y)*17;h=w*(.78+hue(y,x)*.2);
      } else if(type==='mountain'){
        n=v<.25?5:v<.56?6:4;w=81+v*22;h=w*(n===6?.77:1.11);
      } else if(type==='village'){
        n=v<.5?9:10;w=68;h=61;
      } else if(type==='city'){
        n=8;w=profile.fort?151:133;h=w;
        landmark(plane,map.cityName||'城池',x,y,h+13,true);
      } else if(type==='camp'){
        n=11;w=78;h=74;
        landmark(plane,'营寨',x,y,73);
      } else if(type==='grass' && v<.075){
        n=7;w=12+v*149;h=w*.67;
      } else return;
      const sprite=new PIXI.Sprite(atlas.terrain[n]);
      const shift=n===8?point(0,-30):n===7?point(12,6):type==='forest'?point((v-.5)*9,0):point(0,0);
      const loc=add(p,shift);
      sprite.width=w;sprite.height=h;
      sprite.anchor.set(.5,n===8?.84:n<=3?.76:.79);
      xy(sprite,loc);
      if(v<.38&&n<8)sprite.scale.x*=-1;
      sprite.tint=type==='forest'?oakTone:type==='mountain'?rockTone:0xfffaef;
      shadow.ellipse(loc.x+w*.04,loc.y+h*.066,w*.41,h*.14).fill({color:0x263424,alpha:.22});
      objects.push({sprite,x,y,p,w,h,type});
      if(['city','village','camp'].includes(type))dwellings.push({sprite,loc,w,h,type});
    }));
    objects.sort((a,b)=>a.p.y-b.p.y).forEach(k=>scenery.addChild(k.sprite));
    if (map.showcase) {
      for (const [label,x,y] of showcaseRoutes[map.cityName]?.routes || []) {
        const text=label==='争夺桥头'?'主桥':label==='上游侧渡'?'侧渡':label;
        landmark(plane,text,x,y,map.tiles[y][x]==='gate'?52:39);
      }
    } else {
      for (const {x,y,dx,dy,n} of runs.filter(r=>r.n>1).sort((a,b)=>b.n-a.n).slice(0,2)) {
        landmark(plane,'桥头',x+dx*(n-1)/2,y+dy*(n-1)/2,42);
      }
    }
  }

  function reveal(weather, bodies, cells) {
    sheet.tint = tint[weather] ?? 0xffffff;
    gust=weather==='风'?1.67:weather==='雨'?1.25:1;
    for (const {sprite,x,y,p,w,h,type} of objects) {
      const city=type==='city';
      const occupied=bodies.some(k=>k.x===x&&k.y===y);
      const covers=bodies.some(k=>Math.abs(k.p.x-p.x)<w*.44+11&&p.y>k.p.y-14&&p.y<k.p.y+h*.76);
      const obstructs=cells.some(k=>Math.abs(k.p.x-p.x)<w*.45&&p.y>k.p.y&&p.y<k.p.y+h*.68);
      const onSquare=cells.some(k=>k.x===x&&k.y===y);
      sprite.alpha = city ? (obstructs ? .55 : 1) : occupied ? .2 : onSquare ? .37 : covers ? .42 : obstructs ? .52 : 1;
    }
    for (const sight of sights) {
      const {p,rise}=sight;
      sight.covered=bodies.some(k=>Math.abs(k.p.x-p.x)<51&&Math.abs(k.p.y-18-p.y+rise)<36);
    }
  }

  function style(scale, showGrid, showLabels) {
    details.style(scale);
    grid.visible=showGrid&&scale>.38;
    const s=clamp(.83,2.1,1/scale);
    for (const {p,pin,rod,rise,city,covered} of sights) {
      pin.visible=rod.visible=(showLabels||city) && !covered && (scale>.44||city);
      if (!pin.visible) continue;
      const dy=p.y-rise-(scale<.42?10:0);
      xy(pin,point(p.x,dy));pin.scale.set(s/atlas.textScale);
      rod.clear().moveTo(p.x,dy+10*s).lineTo(p.x,dy+24*s).stroke({color:0xffdd9b,width:s*1.8})
        .poly([p.x-3*s,dy+24*s,p.x,dy+27*s,p.x+3*s,dy+24*s,p.x,dy+21*s]).fill(0xffecb3).stroke({color:0x553420,width:.85*s});
    }
  }

  function animate(time, camera) {
    ripples.clear();air.clear();
    if (camera.zoom<.34) return;
    const offset = camera.offset;
    for (const {sprite,loc,w,h,type} of dwellings) {
      if(type==='city'){
        const phase=time*.0046*gust;
        standard(air,loc.x-.295*w,loc.y-.718*h,.168*w,phase,defending);
        standard(air,loc.x+.21*w,loc.y-.718*h,.168*w,phase-.94,defending);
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
      const s=(time/2250+seed*29)%1,q=1-Math.abs(s*2-1),a=x+6*s-4;
      if(q>.15)ripples.moveTo(a-7*q,y-1).quadraticCurveTo(a,y+1.2,a+10*q,y-.6).stroke({color:0xfffbe3,width:1.65,alpha:q*.73});
      if(seed>.77&&q>.68)ripples.moveTo(a,y-4).lineTo(a,y+3).stroke({color:0xfffce6,width:1.4,alpha:(q-.68)*2.85});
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
  return { rebuild, reveal, style, animate };
}
