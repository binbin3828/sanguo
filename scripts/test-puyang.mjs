import { createBattleRun } from '../src/game/BattleSimulation.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { GameModel } from '../src/game/GameModel.js';
import { CITY_POSITIONS } from '../src/game/MapData.js';
import { makeBattleMap, movementCost, battleTerrainEffects, reachableTiles, distanceField, tileAt } from '../src/game/BattleCore.js';
import { makeLegacyBattleMap } from '../src/game/BattleMaps.js';
import { cameraFor } from '../src/jade/battle/projection.js';
import { puyangRect, enemyCoverage, courtBadgeX } from '../src/jade/battle/puyang.js';
import { paintInnerCourt } from '../src/jade/battle/fortress.js';

const id = name=>Object.keys(CITY_POSITIONS).indexOf(name);
const from=id('南皮'), east=id('徐州'), to=id('濮阳');
const coordinate=({x,y})=>x+','+y;
const map=makeBattleMap(from,to);

test('濮阳 · 放大后内城名牌让开相邻武将，靠近屏幕边缘仍可点选',()=>{
  assert.equal(courtBadgeX(195,170,390,[]),195);
  assert.equal(courtBadgeX(195,216,390,[[34,134]]),242);
  assert.equal(courtBadgeX(195,216,390,[[256,356]]),148);
  assert.equal(courtBadgeX(8,170,320,[]),89);
  assert.equal(courtBadgeX(318,170,320,[]),231);
});

test('濮阳 · 内城台基只占核心格，正视图不裁掉屋脊与角楼',()=>{
  const camera=cameraFor(map,390,550);
  let height=0;
  const points=[];
  const record=(x,y)=>points.push({x,y:y+height});
  const ctx={
    beginPath(){},closePath(){},fill(){},stroke(){},
    moveTo:record,lineTo:record,arc:record,
    createLinearGradient(){return {addColorStop(){}};},
    save(){},translate(x,y){height+=y;},restore(){height=0;}
  };
  const {plane}=camera;
  paintInnerCourt(ctx,plane);
  // Keep the front-facing single roof close to a mounted guard's height.
  assert.ok(Math.min(...points.map(p=>p.y))>=-51);
  for(const p of points){
    assert.ok(Math.abs(p.x)<52&&p.y>-84&&p.y<36);
  }
  // The first face is the foot of the courtyard, relative to the guard.
  const centre=plane.at(map.objective);
  assert.equal(points.slice(0,4).length,4);
  for(const p of points.slice(0,4)){
    const cell=plane.inverse({x:p.x+centre.x,y:p.y+centre.y});
    assert.equal(map.tiles[Math.round(cell.y)][Math.round(cell.x)],'city');
  }
});

test('濮阳 · 两条渡河路线各自接通，封门后均不能穿墙',()=>{
  const {tiles,objective}=map;
  const check=(crossing,gate)=>{
    const open=tiles.map((row,y)=>row.map((tile,x)=>{
      if(tile==='river'||tile==='ford'||tile==='bridge')return tile===crossing?tile:'wall';
      if(tile==='gate'&&x!==gate)return 'wall';
      return tile;
    }));
    const cost=distanceField({map:{...map,tiles:open}},{armsType:'步兵'},objective);
    return map.attackerSpawns.every(p=>cost.has(coordinate(p)));
  };
  assert.ok(check('bridge',4));
  assert.ok(check('ford',10));
  assert.equal(check('ford',-1),false);
  assert.equal(check('bridge',-1),false);
  assert.equal(check('',4),false);
  assert.equal(tiles.flat().filter(t=>t==='city').length,1);
  for(const [name,x,y] of map.routes)assert.equal(tiles[y][x],name==='西堤桥'?'bridge':'ford');
  for(const armsType of ['骑兵','步兵','弓兵','极兵','玄兵','水军']){
    const unit={armsType,...objective};
    assert.equal(battleTerrainEffects({map},unit).defense,armsType==='水军'?200:50);
    assert.equal(battleTerrainEffects({map},{...unit,x:objective.x-1}).defense,0);
    assert.equal(movementCost(unit,'wall'),Infinity);
  }
});

test('濮阳 · 非矩形边界、满编合围和双方布阵互不重叠',()=>{
  const columns=[from,east].map(sourceId=>({sourceId,count:10}));
  const battle={map:makeBattleMap(from,to,columns,columns.map(({sourceId})=>({againstSourceId:sourceId,count:10})))};
  const all=[...battle.map.attackerSpawns,...battle.map.defenderSpawns];
  assert.equal(new Set(all.map(coordinate)).size,40);
  assert.ok(all.every(({x,y})=>['city','plain','grass','forest'].includes(tileAt(battle,x,y))));
  assert.deepEqual(battle.map.defenderSpawns[0],battle.map.objective);
  assert.equal(battle.map.objective.x-battle.map.court.x,map.objective.x);
  const unit={x:2,y:20,speed:5,side:'player',troops:100,armsType:'骑兵',status:{}};
  const moves=reachableTiles({...battle,units:[unit]},unit);
  assert.ok(moves.length>0);
  assert.equal(map.tiles[20][1],null);
  assert.ok(moves.every(m=>m.path.every(({x,y})=>!!battle.map.tiles[y]?.[x])));
});

test('濮阳 · 画面上的主门、侧门、核心与过河位置落在按钮内',()=>{
  const legacy=makeLegacyBattleMap(from,to);
  const [l,t,w,h]=puyangRect(legacy);
  assert.deepEqual([l,t,w,h],[26,172,847,1287]);
  assert.deepEqual(puyangRect(map),[0,0,880,1276]);
  for(const [width,height] of [[320,300],[390,550],[430,675],[810,480]]){
    const cam=cameraFor(map,width,height);
    cam.view(cam.middle,cam.opening);
    const [a,b,c,d,e,f]=cam.matrix(48);
    for(const [px,py,type] of [[372,378,'city'],[373,550,'gate'],[812,388,'gate'],[370,730,'bridge'],[740,733,'ford']]){
      const u=(px-l)/w*map.width,v=(py-t)/h*map.height;
      const {x,y}=cam.unproject({x:(u*a+v*c)*48+e,y:(u*b+v*d)*48+f});
      assert.equal(map.tiles[Math.round(y)][Math.round(x)],type);
      assert.equal(legacy.tiles[Math.round(y)][Math.round(x)],type);
    }
    cam.focus(map.objective);
    assert.ok(cam.project(map.objective).y>75);
  }
});

test('濮阳 · 横竖屏切换重排开场，手动平移保留落点，核心定位恢复城防牌',()=>{
  const cam=cameraFor(map,390,550);
  const main=map.attackerSpawns[0];
  cam.openReedbeds(main);
  for(const [w,h] of [[320,287],[660,188],[393,550],[390,502]]){
    cam.resize(w,h);
    const p=cam.project(main);
    assert.ok(p.x>=20&&p.x<=w-20&&p.y>=48&&p.y<h-24);
    assert.ok(cam.zoom*62>=40);
  }
  cam.resize(320,287);
  cam.pan({x:5,y:8});
  cam.resize(320,295);
  assert.equal(cam.center.y,8);
  cam.view(cam.middle,cam.fit);
  cam.openReedbeds(main);
  assert.equal(cam.zoom,cam.opening);
  cam.resize(390,550);
  assert.ok(cam.project(main).y<550-24);
  cam.focus(map.objective);
  assert.ok(cam.project(map.objective).y>85*cam.zoom+14);
  cam.resize(320,287);
  assert.ok(cam.project(map.objective).y>85*cam.zoom+14);
});

function encounter(defending=false){
  const city=(name,owner)=>({
    name,id:id(name),owner,money:500,food:6000,troops:0,items:[],
    population:1000,populationLimit:2000,farming:100,commerce:100,disaster:100,loyalty:90,
    generals:Array.from({length:5},(_,i)=>({id:name+i,name:name+i,cityId:id(name),status:'active',owner,
      force:70,intelligence:80,troops:900,armsType:'步兵',level:1,experience:0,stamina:100,equipment:[]}))
  });
  const game=GameModel.restore({
    version:8,scenarioId:2,player:defending?'曹操':'袁绍',year:198,month:7,goods:[],messages:[],
    cities:[city('南皮','袁绍'),city('濮阳','曹操'),city('徐州','曹操')]
  });
  const attackers=game.generals(from).slice(0,4);
  if(defending){
    game.startDefenseBattle(game.city(from),game.city(to),attackers);
    game.deployDefenders(game.generals(to).map(g=>g.id));
  }else game.openAttackBattle(game.city(from),game.city(to),attackers,3000,0);
  return game;
}

test('濮阳 · 攻守换人，移动撤回，战中存档不改变占格',()=>{
  for(const defending of [true,false]){
    const game=encounter(defending);
    const b=game.battle;
    const guard=b.units.find(u=>coordinate(u)===coordinate(map.objective));
    assert.equal(guard.side,defending?'player':'enemy');
    const unit=b.units.find(u=>u.side==='player');
    const before=coordinate(unit);
    const target=reachableTiles(b,unit)[0];
    game.battleAction(unit.id,target.x,target.y);
    assert.equal(coordinate(unit),coordinate(target));
    const restored=GameModel.restore(JSON.parse(JSON.stringify(game.state)));
    assert.deepEqual(restored.battle.map,b.map);
    restored.battleUndoMove(unit.id);
    assert.equal(coordinate(restored.battle.units.find(u=>u.id===unit.id)),before);
  }
});

test('濮阳 · 进入相邻庭院不会误判，进入唯一核心格才夺城',()=>{
  const game=encounter();
  const {units}=game.battle;
  const attacker=units.find(u=>u.side==='player');
  const guard=units.find(u=>coordinate(u)===coordinate(map.objective));
  Object.assign(guard,{x:8,y:4});
  Object.assign(attacker,{x:3,y:4});
  game.battleAction(attacker.id,3,3);
  assert.ok(game.battle);
  game.battleUndoMove(attacker.id);
  Object.assign(attacker,{x:4,y:4});
  game.battleAction(attacker.id,4,3);
  assert.equal(game.city(to).owner,'袁绍');
  assert.ok(!game.battle);
});

test('濮阳 · 攻守两方快算均能走完全局，途中不会进入墙体或地图外',()=>{
  for(const defending of [false,true]){
    const game=encounter(defending);
    const battle=game.battle;
    const run=createBattleRun(game);
    while(!run.finished){
      run.step();
      for(const {x,y} of battle.units){
        const tile=tileAt(battle,x,y);
        assert.ok(tile&&tile!=='wall',coordinate({x,y}));
      }
    }
    assert.ok(run.actions>1);
    assert.ok(battle.turn<=battle.turnLimit+1);
  }
});

test('濮阳 · 敌势只标原地普攻，不标控制中的守军、墙体或地图外',()=>{
  const game=encounter();
  const archer=game.battle.units.find(u=>u.side==='enemy');
  Object.assign(archer,{armsType:'弓兵',x:4,y:7,acted:true});
  const b={...game.battle,units:[archer]};
  const before=JSON.stringify(b);
  const counts=enemyCoverage(b);
  assert.ok(counts.has(map.width*9+4));
  for(const key of counts.keys()){
    const t=map.tiles[Math.floor(key/map.width)][key%map.width];
    assert.ok(t&&t!=='wall');
  }
  assert.equal(JSON.stringify(b),before);
  archer.status.stone=1;
  assert.equal(enemyCoverage(b).size,0);
});
