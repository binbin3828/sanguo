import assert from 'node:assert/strict';
import test from 'node:test';
import {campaignFronts} from '../src/game/BattleFronts.js';
import {makeBattleMap,reachableTiles,battleTerrainEffects} from '../src/game/BattleCore.js';
import {ARMY_ORDER} from '../src/game/Balance16BattleData.js';
import {CITY_POSITIONS} from '../src/game/MapData.js';
import {barrierAt,gateHouses,gateLane} from '../src/game/TerrainKinds.js';
import {footprintAt,settlementSize,terrainGroups,verticalDeck} from '../src/game/TerrainShapes.js';
import {terrainGuide} from '../src/jade/battle/terrainGuide.js';
import {bridgeRuns} from '../src/jade/battle/ground.js';

const cities=Object.keys(CITY_POSITIONS);
const board=(city,from)=>makeBattleMap(cities.indexOf(from),cities.indexOf(city));
const soldier=(x,y)=>({x,y,side:'player',armsType:'步兵',troops:1000});
const battle=(map,units=[])=>({map,units,cityDefense:true,rangeRule:'balance16'});

test('实际村营按四邻连片，长按格数、单队防御和小图标都遵从真实边界',()=>{
  // Record the icons and tile tags produced by the same drawing pass used
  // on the battlefield. Diagonal corners and U shapes both occur in play.
  class Container{
    children=[];
    addChild(child){this.children.push(child);return child;}
  }
  class Graphics{
    ornaments=0;
    poly(){this.ornaments++;return this;}
    rect(){return this;}
    circle(){return this;}
    moveTo(){return this;}
    lineTo(){return this;}
    fill(){return this;}
    stroke(){return this;}
  }
  const sizes={camp:new Set(),village:new Set()};
  let sites=0,tiles=0;
  for(const [city,{roads}] of Object.entries(campaignFronts)){
    for(const [i,from] of Object.keys(roads).entries()){
      const map=board(city,from),b=battle(map);
      const areas=terrainGroups(map.tiles,['village','camp']);
      const scenery=new Container(),water=new Container(),tags=[];
      const atlas={tag(text){tags.push(text);return {position:{set(){}}};}};
      const guide=terrainGuide({Container,Graphics},atlas,{scenery,water},map);
      guide.style(.8,true,false);
      const root=scenery.children[0];
      assert.equal(root.children[0].ornaments,areas.length,city+from+' 每处只标一次');
      assert.equal(tags.filter(t=>t==='村'||t==='营').length,map.tiles.flat().filter(t=>t==='camp'||t==='village').length);
      guide.style(.8,false,true);
      assert.equal(root.visible,true);
      assert.equal(water.children[0].visible,true);
      assert.equal(root.children[0].visible,false);
      for(const {cells,kind,top,left,right,bottom} of areas){
        if(i&&top<map.court.height)continue;
        sizes[kind].add(cells.length);
        sites++;tiles+=cells.length;
        const area=footprintAt(map,cells[0].x,cells[0].y);
        const hall=area.hall;
        for(let j=0;j<hall.side;j++)for(let k=0;k<hall.side;k++){
          assert.equal(footprintAt(map,hall.x+k,hall.y+j),area,city+from+' 主屋越界');
        }
        for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
          const inside=cells.some(p=>p.x===x&&p.y===y);
          assert.equal(footprintAt(map,x,y)===area,inside,city+' '+from+' '+x+','+y);
          if(!inside)continue;
          assert.equal(settlementSize(map,x,y),cells.length===1?'':' · '+cells.length+' 格');
          for(const armsType of ARMY_ORDER){
            const effects=battleTerrainEffects(b,{x,y,armsType});
            assert.equal(effects.defense,kind==='camp'?20:10);
            assert.ok(Number.isFinite(effects.stepCost));
          }
        }
      }
    }
  }
  for(const set of Object.values(sizes))assert.deepEqual([...set].sort(),[1,2,3,4,5,6]);
  assert.deepEqual([sites,tiles],[327,987]);
  assert.equal(terrainGroups(['V.','.V'],['V']).length,2);
  assert.equal(terrainGroups(['K.K','KKK'],['K']).length,1);
});

test('每座双道桥和双道城门都可同时通过两队，横桥从西岸出发，纵桥从南岸出发',()=>{
  const counts={横桥:0,纵桥:0,城门:0};
  function cross(map,kind,x,y,length,horizontal){
    counts[kind]++;
    const u=[0,1].map(n=>soldier(horizontal?x-1:x+n,horizontal?y+n:y+1));
    const b=battle(map,u);
    for(let i=0;i<=length;i++)for(const unit of u){
      const a=unit.x+(horizontal?1:0),d=unit.y-(horizontal?0:1);
      const move=reachableTiles(b,unit).find(p=>p.x===a&&p.y===d);
      assert.ok(move,map.name+' '+kind+' '+a+','+d);
      unit.x=a;unit.y=d;
      if(i<length)assert.equal(battleTerrainEffects(b,unit).defense,0);
      assert.ok(u[0].x!==u[1].x||u[0].y!==u[1].y);
    }
  }
  for(const [city,{roads}] of Object.entries(campaignFronts)){
    for(const [i,from] of Object.keys(roads).entries()){
      const map=board(city,from);
      const bridgeLanes=bridgeRuns(map);
      if(!i)for(const g of gateHouses(map)){
        if(!g.pair)continue;
        assert.equal(gateLane(map,g.x,g.y),g.name+'西道');
        assert.equal(gateLane(map,g.x+1,g.y),g.name+'东道');
        cross(map,'城门',g.x,g.y,1,false);
      }
      for(const deck of terrainGroups(map.tiles,['bridge'])){
        const {left,right,top,bottom}=deck;
        if(i&&top<map.court.height)continue;
        const vertical=verticalDeck(map.tiles,deck);
        const lanes=bridgeLanes.filter(r=>r.x>=left&&r.x<=right&&r.y>=top&&r.y<=bottom);
        const pair=(vertical?right-left:bottom-top)===1;
        assert.deepEqual(lanes.map(r=>r.lane),pair?[1,2]:[0],map.name+' 备用桥面与通道不一致');
        assert.ok(lanes.every(r=>r.vertical===vertical&&r.n===(vertical?bottom-top:right-left)+1));
        if(!pair)continue;
        if(vertical)cross(map,'纵桥',left,bottom,bottom-top+1,false);
        else cross(map,'横桥',left,top,right-left+1,true);
      }
    }
  }
  assert.deepEqual(counts,{横桥:8,纵桥:27,城门:29});
});

test('海上礁岩和山上绝壁分开提示，水军也无法在礁石落位',()=>{
  const map=board('北海','徐州'),y=map.court.height;
  const ridge=board('西凉','安定');
  assert.equal(barrierAt(ridge,2,ridge.court.height+3),'绝壁');
  assert.equal(barrierAt(map,7,y+6),'礁岩');
  const u={...soldier(6,y+6),armsType:'水军'};
  const b=battle(map,[u]);
  assert.equal(battleTerrainEffects(b,u).defense,20);
  assert.equal(battleTerrainEffects(b,{...u,armsType:'骑兵'}).defense,-70);
  assert.ok(reachableTiles(b,u).every(p=>p.path.every(q=>!barrierAt(map,q.x,q.y))));
});
