import test from 'node:test';
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {fixture,routes,pairs,simulate} from './balance/siege.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {createBattleRun} from '../src/game/BattleSimulation.js';
import {parseImport} from '../src/game/SaveStore.js';
import {ARMY_ORDER,MATCHUPS} from '../src/game/Balance16BattleData.js';
import {alive,rangeCells,reachableTiles,threatField,makeBattleMap,matchupPercent,distanceField,canAct} from '../src/game/BattleCore.js';
import {approach,combatReview} from '../src/jade/battle/tactics.js';
import {sitePlan,recordImpact,resolveSites,siteScore,upkeep,highlight,review} from '../src/game/FieldTactics.js';

const data=await realCatalog(),id=n=>data.names.indexOf(n);
const clone=v=>JSON.parse(JSON.stringify(v));
const roads=[['宛城','襄阳'],['云南','成都'],['许昌','建业']];
const trial=(i,mode='attack')=>fixture({from:roads[i][0],to:roads[i][1],mode});
const save=s=>parseImport(JSON.stringify({format:'sanguo-baye2-save',formatVersion:2,savedAt:Date.now(),state:s})).state;

test('勘察 · 108 条道路 × 6 兵种按真实移动耗费到唯一城核，倍率出自伤害表',()=>{
  assert.equal(routes.length,108);
  for(const {from,to} of routes){
    const map=makeBattleMap(id(from),id(to)),start=map.deployments[0].spawns[0];
    for(const [i,armsType] of ARMY_ORDER.entries()){
      const route=approach(map,armsType,start);
      assert.deepEqual(route.path.at(-1),map.objective);
      assert.ok(route.path.every(p=>map.tiles[p.y][p.x]&&map.tiles[p.y][p.x]!=='wall'));
      assert.ok(route.cost>=route.path.length-1);
      for(const [j,arm] of ARMY_ORDER.entries())assert.equal(matchupPercent({armsType},{armsType:arm}),Math.round(MATCHUPS[i][j]*100));
    }
  }
});

test('设施 · 单路双路均只有一个设施，满编不压出生位，不堵断其它门',()=>{
  let count=0;
  for(const {from,to,flank} of [...routes,...pairs]){
    const columns=[from,flank].filter(Boolean).map(n=>({sourceId:id(n),count:10}));
    const m=makeBattleMap(id(from),id(to),columns),sites=sitePlan(m);
    if(!roads.some(r=>r[1]===to)){assert.equal(sites.length,0);continue;}
    count++;
    assert.equal(sites.length,1);
    const [p]=sites, key=u=>u.x+','+u.y;
    assert.equal(m.tiles[p.y][p.x],'plain');
    assert.ok(![...m.attackerSpawns,...m.defenderSpawns,m.objective].some(u=>key(u)===key(p)));
    const board={map:m,cityDefense:true,rangeRule:'balance16'};
    const field=distanceField(board,{armsType:'步兵'},m.objective);
    assert.ok(Number.isFinite(field.get(key(p))));
    m.tiles[p.y][p.x]='wall';
    for(const col of m.deployments)assert.ok(approach(m,'步兵',col.spawns[0]));
  }
  assert.equal(count,41);
});

test('敌势 · 原地优先，移后按真实可达点、射程和墙去重，受控单位不超距',()=>{
  const b=trial(0).battle;
  const enemies=b.units.filter(u=>u.side==='enemy');
  enemies.forEach((u,i)=>{u.armsType=ARMY_ORDER[i];u.acted=true;u.moved=true;});
  enemies[0].status={stone:1};enemies[1].status={bind:1};enemies[2].branch='marksman';
  const before=JSON.stringify(b);
  const field=threatField(b);
  const expected={};
  for(const u of enemies){
    const ready={...u,acted:false,moved:false};
    if(!canAct(ready))continue;
    const seen=new Set();
    for(const p of [ready,...reachableTiles(b,ready)]){
      const moved=p===ready?ready:{...ready,x:p.x,y:p.y,moved:true};
      for(const {x,y} of rangeCells(b,moved)){
        const k=y*b.map.width+x;
        if(seen.has(k)||b.map.tiles[y][x]==='wall')continue;
        seen.add(k);
        (expected[k]??={direct:[],advance:[]})[p===ready?'direct':'advance'].push(u.name);
      }
    }
  }
  assert.deepEqual(Object.fromEntries(field),expected);
  assert.ok([...field.values()].some(t=>!t.direct.length&&t.advance.length));
  assert.equal(JSON.stringify(b),before);
});

test('箭塔 · 可撤回移动，驻留才拆，推演不写实战，守军占格不拆',()=>{
  const game=trial(0),b=game.battle,[p]=b.tactics.sites,u=b.units[0];
  Object.assign(u,{x:p.x,y:p.y+1});
  game.battleAction(u.id,p.x,p.y);
  const previous=JSON.stringify(b);
  GameModel.commanderSurvivesEnemyTurn(b,77);
  assert.equal(JSON.stringify(b),previous);
  game.battleUndoMove(u.id);
  assert.equal(p.broken,0);
  resolveSites(game,'enemy');assert.equal(u.troops,1000);
  resolveSites(game,'player');assert.equal(u.troops,960);
  assert.equal(b.tactics.stats[u.id].taken,40);
  game.battleAction(u.id,p.x,p.y);
  assert.ok(siteScore(b,u,p)>0);
  game.endBattleTurn();
  assert.equal(p.broken,1);
  assert.equal(siteScore(b,u,p),0);
  assert.equal(b.tactics.events.filter(e=>e.text.includes('拆除')).length,1);
  const def=trial(0,'defend'),s=def.battle.tactics.sites[0],att=def.battle.units.find(u=>u.side==='enemy');
  Object.assign(def.battle.units[0],{x:s.x,y:s.y});
  Object.assign(att,{x:s.x,y:s.y+1,troops:1});
  resolveSites(def,'enemy');
  assert.equal(s.broken,0);assert.equal(att.troops,1);
  att.troops=3200;
  resolveSites(def,'enemy');assert.equal(att.troops,3140);
});

test('医营和粮仓 · 攻守换位、上限、结粮与当轮拆除顺序',()=>{
  for(const mode of ['attack','defend']){
    const attacker=mode==='attack'?'player':'enemy',defender=mode==='attack'?'enemy':'player';
    const game=trial(1,mode),b=game.battle,[p]=b.tactics.sites;
    const [a,c]=b.units.filter(u=>u.side===defender);
    Object.assign(a,{x:p.x,y:p.y+1,troops:910});
    Object.assign(c,{x:p.x+1,y:p.y,troops:995});
    resolveSites(game,attacker);assert.equal(a.troops,940);assert.equal(c.troops,995);
    a.troops=1000;
    resolveSites(game,attacker);assert.equal(c.troops,1000);
    const store=trial(2,mode),battle=store.battle,s=battle.tactics.sites[0];
    assert.equal(upkeep(battle,defender,1600),16);assert.equal(upkeep(battle,attacker,1600),20);
    Object.assign(battle.units.find(u=>u.side===attacker),{x:s.x,y:s.y});
    resolveSites(store,attacker);
    assert.equal(upkeep(battle,defender,1600),20);
  }
});

test('战功册 · 反击、控制、实际治疗、战报容量上限与安全显示',()=>{
  const b=trial(2).battle,[a]=b.units,v=b.units.at(-1);
  a.troops-=90;
  recordImpact(b,v,a,1000,'反击');
  a.troops+=70;
  recordImpact(b,a,a,910,'援军');
  recordImpact(b,a,v,v.troops,'落石','stone');
  assert.deepEqual(b.tactics.stats[a.id],{damage:0,taken:90,healed:70,control:1});
  assert.equal(b.tactics.stats[v.id].damage,90);
  for(let i=0;i<40;i++)highlight(b,'军报'+i);
  const result=review(b,'<退兵>');
  assert.equal(result.tactics.events.length,24);
  assert.match(result.tactics.events[0].text,/反击/);
  assert.doesNotMatch(combatReview(result,t=>t.replaceAll('<','&lt;')),/<退兵>/);
});

test('小沛水军攻建业 · 门口交锋时后排改走侧门，主将不再原地被堵三轮',()=>{
  const result=simulate({from:'小沛',to:'建业',mode:'attack',seed:1709,att:'水',level:4});
  assert.equal(result.jam,0);
});

test('真实战役 · 攻守中盘读档续战与一气快算一致，设施和战报篡改被拒绝',()=>{
  for(const [i,[from,to]] of roads.entries())for(const defend of [false,true]){
    const scenario=[0,3,1][i];
    const g=new GameModel(data,scenario,data.scenarios[scenario].cities[id(defend?to:from)].owner,5731);
    const a=g.city(id(from)),d=g.city(id(to));
    const team=g.battleDefenders(a).slice(0,4);
    d.food=2200;
    if(defend){
      g.startDefenseBattle(a,d,team,2000);
      g.deployDefenders(g.battleDefenders(d).slice(0,4).map(u=>u.id));
    }else g.openAttackBattle(a,d,team,2000,0);
    const b=g.battle,run=createBattleRun(g);
    while(g.battle&&b.turn<3)run.step();
    assert.ok(g.battle);
    for(const change of [t=>t.sites[0].x++,t=>t.sites[0].broken=80,t=>t.version++,t=>t.stats.bad={},t=>t.events.push({turn:40,text:'坏档'}),t=>t.sources['stone:bad']='bad']){
      const state=clone(g.state);change(state.battle.tactics);assert.throws(()=>save(state));
    }
    const saved=GameModel.restore(save(g.state),data),copy=createBattleRun(saved,run.selectedId);
    while(!run.finished)assert.deepEqual(copy.step(),run.step());
    assert.ok(copy.finished);
    const report=g.state.lastBattleReport;
    assert.deepEqual(clone(saved.state.lastBattleReport),clone(report));
    assert.equal(report.tactics.rows.length,b.units.length);
    assert.ok(report.tactics.rows.some(row=>row.damage));
    assert.deepEqual(save(g.state).lastBattleReport.tactics,clone(report.tactics));
    const broken=clone(g.state);
    broken.lastBattleReport.tactics.rows[0].damage=-1;
    assert.throws(()=>save(broken));
  }
});
