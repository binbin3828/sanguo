import assert from 'node:assert/strict';
import test from 'node:test';
import {GameModel} from '../src/game/GameModel.js';
import {reachableTiles} from '../src/game/BattleCore.js';
import {parseImport} from '../src/game/SaveStore.js';
import {realCatalog} from './real-catalog.mjs';

const data=await realCatalog();
function battle({defend=false, count=3, single=false, casualty='normal'}={}) {
  const game=new GameModel(data,2,defend?'曹操':'刘备',503,'standard',{single,casualty});
  const home=game.cities.find(c=>c.name==='江夏'),city=game.cities.find(c=>c.name==='襄阳');
  const attackers=game.battleDefenders(home).slice(0,count);
  if(defend){
    game.startDefenseBattle(home,city,attackers,950);
    game.deployDefenders(game.battleDefenders(city).slice(0,count).map(g=>g.id));
  }else game.openAttackBattle(home,city,attackers,950,25);
  return game;
}
const allies=g=>g.battle.units.filter(u=>u.side==='player' && u.personId);
const dice=(g,roll)=>{g.roll=max=>max===100?roll:0;};

test('开局撤军九将单人风险至多 1%，反复预览、读档均不掷骰，保留失利代价',()=>{
  const g=battle({count:9});
  const before=structuredClone(g.state.random);
  const preview=g.retreatOutlook();
  assert.equal(preview.opening,true);
  assert.equal(preview.risks.size,9);
  assert.ok([...preview.risks.values()].every(n=>n<=1));
  assert.deepEqual(g.retreatOutlook(),preview);
  assert.deepEqual(g.state.random,before);
  const saved=parseImport(JSON.stringify({format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state:g.state}));
  const restored=GameModel.restore(saved.state,data);
  assert.deepEqual(restored.retreatOutlook(),preview);
  const city=g.city(g.battle.toId);
  const remaining=g.battle.supplies.enemy+g.battle.supplies.player;
  dice(g,98);
  g.retreat();
  const report=g.state.lastBattleReport;
  assert.deepEqual(report.captured,[]);
  assert.equal(report.escaped.length,9);
  assert.equal(report.winner,'enemy');
  assert.equal(report.retreated,true);
  assert.equal(report.growth,undefined);
  assert.equal(city.food,remaining);
  assert.equal(report.moneySettled,25);
  dice(restored,99);
  restored.retreat();
  assert.equal(restored.state.lastBattleReport.captured.length,9);
});

test('移动、待机、双方兵损或回合推进均结束开局保护，撤销唯一一步可恢复',()=>{
  const g=battle(),[u,v]=allies(g);
  const step=reachableTiles(g.battle,u)[0];
  g.battleAction(u.id,step.x,step.y);
  assert.equal(g.retreatOutlook().opening,false);
  g.battleUndoMove(u.id);
  assert.equal(g.retreatOutlook().opening,true);
  const enemy=g.battle.units.find(t=>t.side==='enemy');
  enemy.troops--;
  assert.equal(g.retreatOutlook().opening,false);
  enemy.troops++;
  g.battle.turn=2;
  assert.equal(g.retreatOutlook().opening,false);
  g.battle.turn=1;
  g.battleWait(v.id);
  assert.equal(g.retreatOutlook().opening,false);
});

test('交战撤退逐将按智力和现有兵力折算，溃败或兵尽按原战败概率处理',()=>{
  for(const roll of [60,61,83,84,91,92]){
    const g=battle({count:4}),[a,b,c,d]=allies(g);
    for(const unit of [a,b,c,d]){
      g.battleGeneral(unit).intelligence=60;
      g.battleGeneral(unit).equipment=[];
      unit.initialTroops=unit.troops=1000;
    }
    b.troops=500;
    c.troops=0;
    d.status.rout=1;
    const {risks,routed}=g.retreatOutlook();
    assert.equal(routed,2);
    assert.deepEqual([...risks.values()],[8,16]);
    dice(g,roll);
    g.retreat();
    const expected=[a,b,c,d].filter((_,i)=>roll>=[92,84,61,61][i]).map(u=>u.name);
    assert.deepEqual(g.state.lastBattleReport.captured,expected);
  }
});

test('普通落败无额外宽免，敌将主动撤退与我方按相同规则处理',()=>{
  for (const retreated of [false,true]){
    const g=battle({defend:true});
    assert.equal(g.retreatOutlook('enemy').opening,true);
    dice(g,98);
    g.finishBattle('player',retreated?'主动撤军':'攻方失利',{retreated});
    const report=g.state.lastBattleReport;
    assert.equal(report.captured.length,retreated?0:3);
    assert.equal(report.escaped.length,retreated?3:0);
  }
});

test('开局弃守仍失城，最后一城即使首回合也无处撤离',()=>{
  for(const single of [false,true]){
    const g=battle({defend:true,single}),city=g.city(g.battle.toId);
    const {opening,risks}=g.retreatOutlook();
    assert.equal(opening,true);
    assert.equal(Math.max(...risks.values()),single?100:1);
    dice(g,1);
    g.retreat();
    assert.equal(city.owner,'刘备');
    const report=g.state.lastBattleReport;
    assert.equal(report.escaped.length,single?0:3);
    assert.equal(report.captured.length,single?3:0);
    assert.ok(report.escaped.every(p=>p.cityId!==city.id));
  }
});

test('激战阵亡下开局完整撤军不会阵亡，接战后逃脱失败再独立判定阵亡',()=>{
  for (const [opening,deathRoll,dies] of [[true,99,false],[false,95,false],[false,96,true]]){
    const g=battle({casualty:'fierce',count:1});
    const [u]=allies(g);
    if (!opening) g.battle.turn=2;
    const rolls=[99,deathRoll];
    g.roll=()=>rolls.shift();
    g.retreat();
    const report=g.state.lastBattleReport;
    assert.deepEqual(report.fallen,dies?[u.name]:[]);
    assert.deepEqual(report.captured,dies?[]:[u.name]);
    assert.equal(rolls.length,opening?1:0);
  }
});

test('激战阵亡下普通败亡、已溃败及无处可退仍沿用同一次掷骰',()=>{
  for(const kind of ['defeat','rout','noLand']){
    const g=battle({casualty:'fierce',count:1,defend:kind==='noLand',single:kind==='noLand'});
    const [u]=allies(g);
    if(kind==='rout')u.status.rout=1;
    const rolls=[99];
    g.roll=()=>rolls.shift();
    if(kind==='defeat')g.finishBattle('enemy','攻方失利');
    else g.retreat();
    assert.deepEqual(g.state.lastBattleReport.fallen,[u.name]);
  }
});
