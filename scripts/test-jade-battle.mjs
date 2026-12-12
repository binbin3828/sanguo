// Run with node --experimental-default-type=module scripts/test-jade-battle.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CITY_POSITIONS, EXPEDITION_NEIGHBORS } from '../src/game/MapData.js';
import { makeBattleMap } from '../src/game/BattleCore.js';
import { cameraFor, point } from '../src/jade/battle/projection.js';
import { insetTile } from '../src/jade/battle/overview.js';

const names = Object.keys(CITY_POSITIONS);
const cityId = name => names.indexOf(name);
const views = [[320,248], [390,501], [414,844], [1120,512], [1580,880], [2560,1440]];
const epsilon = 1e-7;

function match(p, q) {
  assert.ok(Math.hypot(p.x-q.x,p.y-q.y) < epsilon,
    'Camera mismatch (' + [p.x,p.y].join(', ') + ') vs (' + [q.x,q.y].join(', ') + ')');
}

function checkPlane(camera, map) {
  // Screen-space centres of the HTML tile buttons, transformed exactly as
  // in .jade-viewport, must land on the same pixels as their GPU sprites.
  const [a,b,c,d,e,f] = camera.matrix(48);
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

test('Wide and tall maps pick exact cells at inset edges, with four camera bearings', () => {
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
      checkOverview(cam,map);
      cam.rotate();
    }
    assert.equal(viewsSeen.size,4);
    assert.equal(JSON.stringify(map),original,'Changing perspective mutated ' + name + ' terrain');
  }
  assert.equal(names.length,38);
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
