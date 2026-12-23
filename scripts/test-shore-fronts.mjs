import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './balance/siege.mjs';
import {realCatalog} from './real-catalog.mjs';
import {battleTerrainName,riverStance} from '../src/game/BattleCore.js';
import {createBattleRun} from '../src/game/BattleSimulation.js';
import {frontPractice} from '../src/game/FrontPractice.js';
import {GameModel} from '../src/game/GameModel.js';
import {parseImport} from '../src/game/SaveStore.js';
import {updateFront,validateCommand} from '../src/game/SiegeCommand.js';
import {inCourt,key,survey} from '../src/game/SiegeIntel.js';
import {gateHouses,isRiverTile} from '../src/game/TerrainKinds.js';
import {paintedFront} from '../src/jade/battle/frontArt.js';

const tile=(map,{x,y})=>map.tiles[y]?.[x];
const catalog=await realCatalog();

test('北海两翼共享海面，换主攻不换岸线，四座岛上据点都和半岛隔水',()=>{
  const coast=(from,flank)=>fixture({to:'北海',from,flank}).battle.map;
  const bay=coast('北平','徐州'),reverse=coast('徐州','北平');
  assert.equal(bay.hasWalls,false);
  assert.deepEqual(bay.tiles,reverse.tiles);
  assert.deepEqual(bay.fronts,reverse.fronts);
  assert.equal(bay.width,bay.court.width);
  assert.equal(bay.tiles.flat().includes('gate'),false);
  assert.ok(bay.tiles.slice(0,bay.court.height).every(row=>row[0]==='river'&&row.at(-1)==='river'));
  const dry=bay.tiles.map(row=>row.map(t=>!!t&&!isRiverTile(t)));
  const islands=[];
  for(const [label,x,y] of [...bay.routes,['城核',bay.objective.x,bay.objective.y]]){
    assert.ok(dry[y][x],label+' 和另一处据点陆路相连');
    const cells=[{x,y}];
    dry[y][x]=false;
    for(const p of cells)for(const [i,j] of [[p.x-1,p.y],[p.x+1,p.y],[p.x,p.y-1],[p.x,p.y+1]]){
      if(dry[j]?.[i]){dry[j][i]=false;cells.push({x:i,y:j});}
    }
    islands.push(cells.length);
  }
  assert.equal(islands.length,5);
  assert.ok(islands.at(-1)>100);
  assert.ok(islands.slice(0,4).every(n=>n>=4 && n<40));
  for(const {sourceName,x,width,cropX} of bay.fronts){
    const single=coast(sourceName);
    for(let y=0;y<bay.height;y++)assert.deepEqual(bay.tiles[y].slice(x,x+width),single.tiles[y].slice(cropX,cropX+width));
  }
  for(const map of [bay,reverse,coast('北平'),coast('徐州')]){
    assert.ok(paintedFront(map));
    assert.ok(map.attackerSpawns.every(p=>tile(map,p)==='river'));
    assert.ok(map.defenderSpawns.every(p=>p.y<map.court.height&&!isRiverTile(tile(map,p))));
    assert.equal(battleTerrainName(map,'river'),'海域');
  }
  const shifted=structuredClone(bay);
  shifted.fronts[1].cropX--;
  assert.equal(paintedFront(shifted),false);
  const missing=structuredClone(bay);
  delete missing.tiles[12];
  assert.equal(paintedFront(missing),false);
});

test('守军守滩、守断墙，水上、离岛和防线本身均不触发突破军报',()=>{
  for(const [from,to,flank] of [['北平','北海','徐州'],['安定','西凉'],['徐州','小沛','下邳']]){
    for(const mode of ['attack','defend']){
      const g=fixture({from,to,flank,mode}),b=g.battle,m=b.map;
      const {gates,posts}=survey(m);
      assert.equal(gates.length,0);
      assert.equal(posts.length,2);
      assert.ok(posts.every(p=>!inCourt(m,p)));
      assert.doesNotMatch(b.command.notice.text,/门/);
      validateCommand(g.state);
      const first=b.units.find(u=>u.side===(mode==='attack'?'player':'enemy'));
      if(m.offshore){
        for(const [,x,y] of m.routes)assert.equal(inCourt(m,{x,y}),false);
        for(const p of [{x:9,y:11},{x:13,y:12},{x:13,y:15},{x:13,y:11}]){
          Object.assign(first,p);
          updateFront(g);
          assert.equal(b.command.breach,0);
        }
      }
      const {x,y}=m.objective;
      Object.assign(first,{x:x-1,y});
      updateFront(g);updateFront(g);
      assert.equal(b.command.breach,b.turn);
      assert.equal(b.log.filter(e=>/已登岸|已突入/.test(e.text)).length,1);
      assert.doesNotMatch(b.command.notice.text,/入城|城门/);
    }
  }
});

test('内城边界沿墙体收缩，许昌城濠、田坞外侧、双桥桥头均在墙外',()=>{
  for(const [from,to,x,y] of [['邺','平原',1,3],['成都','棉竹',1,4],['建业','会稽',0,7],
    ['濮阳','许昌',1,5],['濮阳','许昌',4,10],['濮阳','许昌',10,10]]){
    const {map}=fixture({from,to}).battle;
    assert.ok(map.tiles[y][x]);
    assert.equal(inCourt(map,{x,y}),false,to);
    assert.ok(inCourt(map,map.objective));
    if(to!=='许昌')assert.deepEqual(gateHouses(map).map(g=>g.pair),[true]);
  }
});

test('重城要逐层过关，水陆各格都计入绕行检查',()=>{
  for(const [from,to,depth] of [['邺','洛阳',3],['洛阳','长安',2],['天水','安定',2]]){
    const {map}=fixture({from,to}).battle;
    const costs=new Map([[key(map.objective),0]]),queue=[map.objective];
    for(const u of queue){
      for(const p of [{x:u.x+1,y:u.y},{x:u.x-1,y:u.y},{x:u.x,y:u.y+1},{x:u.x,y:u.y-1}]){
        const kind=tile(map,p);
        if(!kind||kind==='wall')continue;
        const n=costs.get(key(u))+Number(kind==='gate'&&p.y<map.court.height);
        if((costs.get(key(p))??Infinity)<=n)continue;
        costs.set(key(p),n);
        queue.push(p);
      }
    }
    for(const u of map.attackerSpawns)assert.equal(costs.get(key(u)),depth,to);
  }
});

test('无桥横渡只给对应演练队配水军，浅滩仍按水面作战',()=>{
  for(const [from,to,flank] of [['会稽','柴桑','豫章'],['寿春','建业','许昌']]){
    const {map,units}=frontPractice(catalog,to,from,flank).battle;
    const front=map.fronts.find(f=>f.sourceName===from);
    assert.ok(front.wade);
    assert.equal(map.fronts.find(f=>f.sourceName===flank).wade,undefined);
    const rows=map.tiles.slice(front.y,front.y+front.height).map(row=>row.slice(front.x,front.x+front.width));
    assert.ok(rows.some(row=>row.every(isRiverTile)));
    assert.equal(rows.flat().includes('bridge'),false);
    assert.equal(battleTerrainName(map,'river'),'河流');
    const column=units.filter(u=>u.side==='player'&&u.originCityId===front.sourceId);
    assert.equal(riverStance(column[1],'ford'),'aboard');
    assert.equal(riverStance({armsType:'步兵'},'ford'),'wading');
  }
});

test('正式海战保存后能接着走，拒绝越界、重复、落水的防区',()=>{
  const game=new GameModel(catalog,0,'公孙瓒',177);
  const src=game.city(catalog.names.indexOf('北平')),dst=game.city(catalog.names.indexOf('北海'));
  game.openAttackBattle(src,dst,game.battleDefenders(src).slice(0,4),2000,0);
  const run=createBattleRun(game);
  run.step();
  const stored=parseImport(JSON.stringify({format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state:game.state})).state;
  const resumed=GameModel.restore(structuredClone(stored),catalog);
  assert.deepEqual(resumed.battle.map.posts,game.battle.map.posts);
  assert.deepEqual(resumed.battle.command,game.battle.command);
  assert.deepEqual(createBattleRun(resumed,run.selectedId).step(),run.step());
  for(const invalid of [[],null,[{x:-1,y:1,name:'海'}],[{x:0,y:0,name:'海'}],Array(2).fill(stored.battle.map.posts[0])]){
    const bad=structuredClone(stored);
    bad.battle.map.posts=invalid;
    assert.throws(()=>GameModel.restore(bad,catalog),/战场布防记录损坏/);
  }
});
