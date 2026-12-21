// Run with node --experimental-default-type=module scripts/test-jade-battle.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CITY_POSITIONS, EXPEDITION_NEIGHBORS } from '../src/game/MapData.js';
import { makeBattleMap, battleOccupants, occupantAt } from '../src/game/BattleCore.js';
import { cameraFor, point } from '../src/jade/battle/projection.js';
import { insetTile, insetView } from '../src/jade/battle/overview.js';
import { citadelLayout } from '../src/jade/battle/regions.js';
import { battleTerrainStyle } from '../src/game/BattleTerrainStyles.js';

const names = Object.keys(CITY_POSITIONS);
const cityId = name => names.indexOf(name);
const views = [[320,248], [390,501], [414,844], [1120,512], [1580,880], [2560,1440]];
const epsilon = 1e-7;

test('战场重绘逐格匹配存活武将，重叠优先级与点选一致，移动后不残留旧位置',()=>{
  const battle={map:{width:5,height:7},units:[
    {x:0,y:1,troops:0},{x:0,y:1,troops:12,status:{rout:1}},
    {x:5,y:0,troops:9},{x:0,y:1,troops:120},{x:0,y:1,troops:60},
    {x:4,y:6,troops:14},{x:0,y:0,troops:44}
  ]};
  for(const x of [0,1,2]){
    battle.units[3].x=x;
    const board=battleOccupants(battle);
    assert.equal(board.length,35);
    for(let i=0;i<35;i++)assert.equal(board[i],occupantAt(battle,i%5,Math.floor(i/5)));
  }
});

function match(p, q) {
  assert.ok(Math.hypot(p.x-q.x,p.y-q.y) < epsilon,
    'Camera mismatch (' + [p.x,p.y].join(', ') + ') vs (' + [q.x,q.y].join(', ') + ')');
}

function checkPlane(camera, map) {
  // Screen-space centres of the HTML tile buttons, transformed exactly as
  // in .jade-viewport, must land on the same pixels as their GPU sprites.
  const [a,b,c,d,e,f] = camera.matrix(48);
  const side=62*camera.zoom;
  assert.ok(Math.abs(48*Math.hypot(a,b)-side)<epsilon);
  assert.ok(Math.abs(48*Math.hypot(c,d)-side)<epsilon);
  assert.ok(Math.abs(a*c+b*d)<epsilon);
  for (let y=0; y<map.height; y++) {
    for (let x=0; x<map.width; x++) {
      const X = 48*(x+.5), Y = 48*(y+.5);
      const centre = point(a*X+c*Y+e, b*X+d*Y+f);
      const tile = point(x,y);
      match(centre, camera.project(tile));
      match(tile, camera.unproject(centre));
    }
  }
}

function checkOverview(cam, map) {
  cam.view(cam.middle, cam.fit);
  assert.ok(cam.inOverview);
  for(const x of [-.5,map.width-.5]) for(const y of [-.5,map.height-.5]){
    const q=cam.project(point(x,y));
    const rim=70*cam.zoom;
    assert.ok(q.x>=rim && q.y>=rim && q.x<=cam.width-rim && q.y<=cam.height-rim,
      map.cityName + ' overview clipped a corner relief');
  }
}

test('Flat fallback picks exact cells at inset edges, all camera bearings fit the board', () => {
  for (const [width,height] of [[42,24],[24,42],[35,27],[32,32]]) {
    const map = { width, height };
    for (const [w,h] of views) {
      const cam = cameraFor(map,w,h);
      for (let n=0; n<4; n++) {
        checkOverview(cam,map);
        checkPlane(cam,map);
        cam.rotate();
        assert.ok(cam.inOverview);
      }
      for (const extent of [63,106,Math.min(w-66,404)]) {
        const scale = extent / Math.max(width,height);
        const bounds = { left:3.5, top:25.25, width:width*scale, height:height*scale };
        const pick = (x,y) => insetTile(map,bounds,{ detail:1,
          clientX:bounds.left+x*scale,clientY:bounds.top+y*scale });
        for (let x=0; x<width; x++) for (let y=0; y<height; y++) match(pick(x+.5,y+.5),point(x,y));
        match(pick(-2,height+2),point(0,height-1));
        match(pick(width,0),point(width-1,0));
        match(insetTile(map,bounds,{detail:0}),point(Math.floor(width/2),Math.floor(height/2)));
      }
    }
  }
});

test('The survey and minimap match screen directions and keep the entire viewport in frame', () => {
  for (const map of [{width:42,height:24},{width:24,height:42},{width:32,height:32}]) {
    for (const [w,h] of views) {
      const cam=cameraFor(map,w,h);
      for(let i=0;i<4;i++){
        for (const [center,zoom] of [[cam.middle,cam.scale],[point(0,0),2.35],
          [point(map.width-1,map.height-1),.75],[cam.middle,cam.fit]]) {
          cam.view(center,zoom);
          const v=insetView(cam);
          const {frame}=v;
          const onInset=p=>point(p.x*v.scale+v.x,p.y*v.scale+v.y);
          const tl=onInset(frame),br=onInset(point(frame.x+frame.width,frame.y+frame.height));
          assert.ok(tl.x>0 && tl.y>0 && br.x<v.width && br.y<v.height);
          assert.ok(Math.abs((br.x-tl.x)/(br.y-tl.y)-w/h)<epsilon);
          for(const extent of [63,106,404]){
            const s=extent/Math.max(v.width,v.height);
            const bounds={left:11.25,top:3.75,width:v.width*s,height:v.height*s};
            const pick=p=>insetTile(map,bounds,{detail:1,
              clientX:bounds.left+p.x*s,clientY:bounds.top+p.y*s},cam);
            assert.equal(pick(point(0,0)),null);
            match(insetTile(map,bounds,{detail:0},cam),point(Math.floor(map.width/2),Math.floor(map.height/2)));
            for(const x of [0,8,map.width-1]) for(const y of [0,12,map.height-1]){
              const tile=point(x,y);
              const p=onInset(cam.plane.at(tile));
              assert.ok(p.x>0 && p.y>0 && p.x<v.width && p.y<v.height);
              match(pick(p),tile);
              match(point((p.x-tl.x)*w/(br.x-tl.x),(p.y-tl.y)*h/(br.y-tl.y)),cam.project(tile));
            }
          }
        }
        cam.rotate();
      }
    }
  }
});

test('All city maps use matching tile, sprite and effect coordinates at every bearing', () => {
  for(const [to,name] of names.entries()){
    const from=cityId(EXPEDITION_NEIGHBORS[name][0]);
    const map=makeBattleMap(from,to);
    const original=JSON.stringify(map);
    const [width,height]=views[to % views.length];
    const cam=cameraFor(map,width,height);
    const viewsSeen=new Set();
    const anchor=map.attackerSpawns[0];
    for(let i=0;i<4;i++){
      viewsSeen.add(cam.plane.degrees);
      cam.focus(anchor);
      checkPlane(cam,map);
      const inset = insetView(cam);
      const bounds = {left:0, top:0, width:inset.width, height:inset.height};
      for(const tile of [map.objective, ...map.attackerSpawns, ...map.defenderSpawns]){
        const world = cam.plane.at(tile);
        const event = {detail:1, clientX:world.x*inset.scale+inset.x, clientY:world.y*inset.scale+inset.y};
        match(insetTile(map,bounds,event,cam),tile);
      }
      checkOverview(cam,map);
      cam.rotate();
    }
    assert.equal(viewsSeen.size,4);
    assert.equal(JSON.stringify(map),original,'Changing perspective mutated ' + name + ' terrain');
  }
  assert.equal(names.length,38);
});

test('Each city gate sits inside its core and faces along the grid at every bearing', () => {
  for (const [to,name] of names.entries()) {
    const map=makeBattleMap(cityId(EXPEDITION_NEIGHBORS[name][0]),to);
    const cam=cameraFor(map,390,501), core=map.objective;
    const imperial=battleTerrainStyle(name,map.template)?.fort;
    for(let i=0;i<4;i++){
      const {plane}=cam;
      const {gate,span,anchor,posts,obscures}=citadelLayout(plane,core,name,imperial);
      const foot=plane.inverse(gate);
      const axis=plane.inverse(point(gate.x+span.x,gate.y+span.y));
      const alongX=Math.abs(axis.x-foot.x)>epsilon;
      assert.ok(anchor.x>0 && anchor.x<1 && anchor.y>0 && anchor.y<1,name);
      assert.ok(Math.abs(core.x-foot.x)<.5 && Math.abs(core.y-foot.y)<.5,name);
      assert.ok(Math.abs(span.x)>Math.abs(span.y) && Math.abs(span.x)>0,name);
      assert.ok(Math.abs(alongX?axis.y-foot.y:axis.x-foot.x)<epsilon,name);
      assert.ok(Math.abs(alongX?core.x-foot.x:core.y-foot.y)<epsilon,name);
      assert.equal(posts.length,2);
      assert.ok(posts.every(p=>Number.isFinite(p.x) && p.y<gate.y),name);
      assert.equal(obscures(plane.at(core)),false,name);
      assert.equal(obscures(plane.at(point(core.x-(alongX?0:1),core.y-(alongX?1:0)))),true,name);
      cam.rotate();
    }
  }
});

test('Zoom preserves the ground point under a gesture, pan and resize stay inside the map', () => {
  const map=makeBattleMap(cityId('江夏'),cityId('襄阳'));
  for(const [w,h] of views){
    const cam=cameraFor(map,w,h);
    for(let i=0;i<4;i++){
      cam.view(cam.middle,1);
      const p=point(w*.29,h*.66);
      const anchor=cam.unproject(p);
      cam.zoomAt(p,1.54);
      match(cam.project(anchor),p);
      cam.zoomAt(p,1/1.54);
      match(cam.center,cam.middle);
      cam.view(point(-200,200));
      assert.ok(cam.center.x >= -.5 && cam.center.y <= map.height-.5);
      cam.view(cam.middle,cam.fit);
      cam.pan(point(200,200));
      match(cam.center,cam.middle);
      cam.resize(h,w);
      checkOverview(cam,map);
      cam.resize(w,h);
      cam.rotate();
    }
  }
});

test('A two-column attack and two defending formations each keep 20 addressable tiles', () => {
  const from=cityId('江夏'),other=cityId('宛城'),ids=[from,other];
  const map=makeBattleMap(from,cityId('襄阳'),
    ids.map(sourceId => ({sourceId,count:10})),
    ids.map(againstSourceId => ({againstSourceId,count:10})));
  const points=[...map.attackerSpawns,...map.defenderSpawns];
  assert.equal(points.length,40);
  const cam=cameraFor(map,390,501);
  for(let i=0;i<4;i++){
    cam.view(cam.middle,cam.fit);
    const locations=new Set();
    for(const officer of points){
      const p=cam.project(officer);
      match(officer,cam.unproject(p));
      locations.add([Math.round(p.x),Math.round(p.y)].join(','));
    }
    assert.equal(locations.size,40);
    cam.rotate();
  }
});

test('行军跟随不重置玩家缩放，视野内不移动，视野外平移到位',()=>{
  const map=makeBattleMap(cityId('安定'),cityId('西凉'));
  const cam=cameraFor(map,390,550);
  for(let i=0;i<4;i++){
    for(const z of [.55,.7,1.6]){
      cam.view(cam.middle,z);
      const anchor=cam.center;
      cam.follow(point(cam.middle.x+1,cam.middle.y));
      assert.equal(cam.center,anchor);
      cam.follow(map.attackerSpawns[0]);
      const {x,y}=cam.project(map.attackerSpawns[0]);
      assert.ok(x>=24&&x<366&&y>=48&&y<526);
      assert.equal(cam.zoom,z);
    }
    cam.rotate();
  }
});
