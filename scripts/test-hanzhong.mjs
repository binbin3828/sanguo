import test from 'node:test';
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {frontPractice} from '../src/game/FrontPractice.js';
import {createBattleRun} from '../src/game/BattleSimulation.js';
import {alive,battleTerrainEffects,makeBattleMap,movementCost,reachableTiles} from '../src/game/BattleCore.js';
import {ARMY_ORDER} from '../src/game/Balance16BattleData.js';
import {barrierAt,gateLane} from '../src/game/TerrainKinds.js';
import {CITY_POSITIONS} from '../src/game/MapData.js';
import {terrainVisual} from '../src/game/TerrainVisuals.js';
import {paintedFront} from '../src/jade/battle/frontArt.js';

const cities=Object.keys(CITY_POSITIONS);
const roads=['天水','长安','宛城','梓潼'];
const board=from=>makeBattleMap(cities.indexOf(from),cities.indexOf('汉中'));

test('两列可同时登汉津浮桥、进正门，桥面与浅滩分别结算',()=>{
  const map=board('宛城');
  const y=map.court.height;
  const b={map,rangeRule:'balance16',cityDefense:true,units:[]};
  const defense=(x,row,armsType='步兵')=>battleTerrainEffects(b,{x,y:row,armsType}).defense;
  for(const x of [4,5]){
    for(const j of [y+8,y+9]){
      assert.equal(terrainVisual(map,x,j),'bridge-v');
      assert.equal(defense(x,j),0);
    }
    assert.equal(gateLane(map,x,y-2),x===4?'正门西道':'正门东道');
  }
  assert.equal(gateLane(map,9,y-2),'东偏门');
  for(const row of [y+10,y-1]){
    b.units=[4,5].map(x=>({x,y:row,side:'player',troops:1000,armsType:'步兵'}));
    for(const u of b.units){
      const step=reachableTiles(b,u).find(p=>p.x===u.x&&p.y===row-1);
      assert.ok(step);
      Object.assign(u,{y:step.y});
    }
    assert.deepEqual(b.units.map(u=>u.y),[row-1,row-1]);
  }
  for(const x of [6,10]){
    assert.equal(defense(x,y+9),-65);
    assert.equal(defense(x,y+9,'骑兵'),-70);
    assert.equal(defense(x,y+9,'水军'),20);
  }
  for(const dx of [0,1])for(const dy of [0,1]){
    assert.equal(defense(3+dx,y+5+dy),20);
    assert.equal(defense(7+dx,y+10+dy),10);
  }
});

test('同一幅村营图能同时驻扎四队，满员后不能重叠落位',()=>{
  const map=board('宛城');
  for(const [x,y,bonus] of [[3,map.court.height+5,20],[7,map.court.height+10,10]]){
    const units=[-1,2].flatMap(dx=>[0,1].map(dy=>({
      x:x+dx,y:y+dy,side:'player',troops:1000,armsType:'步兵'
    })));
    const b={map,rangeRule:'balance16',cityDefense:true,units};
    for(const u of units){
      const target=u.x<x?x:x+1;
      assert.ok(reachableTiles(b,u).some(p=>p.x===target&&p.y===u.y));
      u.x=target;
      assert.equal(battleTerrainEffects(b,u).defense,bonus);
    }
    const relief={x:x-1,y,side:'player',troops:1000,armsType:'步兵'};
    units.push(relief);
    const inYard=p=>p.x>=x&&p.x<x+2&&p.y>=y&&p.y<y+2;
    assert.equal(reachableTiles(b,relief).some(inYard),false);
    units.shift();
    assert.deepEqual(reachableTiles(b,relief).filter(inYard).map(p=>[p.x,p.y]),[[x,y]]);
  }
});

test('绝壁和密林对六兵种均封闭，合围分隔区不属于任何一条来路',()=>{
  for(const name of roads){
    const map=board(name);
    assert.ok(map.terrainGuide && paintedFront(map));
    let barriers=0;
    map.tiles.forEach((row,y)=>row.forEach((t,x)=>{
      if(!barrierAt(map,x,y))return;
      barriers++;
      for(const armsType of ARMY_ORDER)assert.equal(movementCost({armsType},t),Infinity);
    }));
    assert.ok(barriers>0,name);
  }
  const [first,second]=['天水','宛城'].map(from=>({sourceId:cities.indexOf(from),count:4}));
  const map=makeBattleMap(first.sourceId,cities.indexOf('汉中'),[first,second]);
  const left=map.fronts[0];
  assert.equal(barrierAt(map,left.width,left.y+3),undefined);
  assert.equal(makeBattleMap(cities.indexOf('汉中'),cities.indexOf('天水')).terrainGuide,true);
});

test('汉中六组合围按两种指挥顺序均可完成实战结算',async()=>{
  const catalog=await realCatalog();
  for(const from of roads)for(const flank of roads){
    if(from===flank)continue;
    const game=frontPractice(catalog,'汉中',from,flank);
    const b=game.battle;
    b.rngState=502;
    b.forecast='晴';
    const run=createBattleRun(game);
    while(!run.finished){
      const occupied=new Set();
      for(const u of b.units.filter(alive)){
        const key=u.x+','+u.y;
        assert.ok(!occupied.has(key));
        occupied.add(key);
        assert.ok(Number.isFinite(movementCost(u,b.map.tiles[u.y]?.[u.x],b)));
      }
      run.step();
    }
    const report=game.state.lastBattleReport;
    assert.ok(report.round<=b.turnLimit && !report.retreated,from+'、'+flank);
  }
});
