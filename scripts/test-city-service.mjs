import test from 'node:test';
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {CITY_POSITIONS,EXPEDITION_NEIGHBORS} from '../src/game/MapData.js';
import {frontPractice} from '../src/game/FrontPractice.js';
import {parseImport} from '../src/game/SaveStore.js';
import {specialtyGroups,citySpecialty,garrisonBenefits,specialtyEffect} from '../src/game/CitySpecialties.js';
import {borderWatch,fireSaving,localGuard} from '../src/game/CityService.js';
import {strategicCityValue,localPolicy} from '../src/game/CityStrategy.js';
import {tacticCost} from '../src/game/Cultivation.js';
import {normalAttackDamage,BATTLE_SKILLS,skillError} from '../src/game/BattleCore.js';
import {bestSkill} from '../src/game/BattleActionScores.js';
import {adjust} from '../src/game/Treaties.js';
import {willingness} from '../src/game/ForeignPolicy.js';
import {rulerStyle,rivalTargets} from '../src/game/RivalStrategy.js';
import {perspective} from '../src/game/RivalCouncil.js';

const catalog=await realCatalog();
const start=(player='曹操',scenario=2)=>new GameModel(catalog,scenario,player,5401);
const city=(game,name)=>game.cities.find(c=>c.name===name);
const load=state=>GameModel.restore(parseImport(JSON.stringify({
  format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state
})).state,catalog);
const army=(game,name)=>game.battleDefenders(city(game,name));
function assault(from,to,defend=false) {
  const scenario=catalog.scenarios[2];
  const game=start(city(scenario,defend?to:from).owner);
  const home=city(game,from),goal=city(game,to);
  assert.ok(game.adjacent(home).includes(goal));
  if(defend)game.startDefenseBattle(home,goal,army(game,from).slice(0,2),900);
  else game.openAttackBattle(home,goal,army(game,from).slice(0,2),900,0);
  return game;
}

test('四剧本各 38 城地名、城略、独立印记、说明和数值一一对应，零状态可变',()=>{
  const all=Object.keys(CITY_POSITIONS).map(citySpecialty);
  assert.equal(all.length,38);
  for(const list of [all.map(s=>s.title),all.map(s=>s.icon),all.map(s=>JSON.stringify([s.effects,s.arms]))])
    assert.equal(new Set(list).size,38);
  assert.deepEqual(new Set(all.map(s=>s.group)),new Set(Object.keys(specialtyGroups)));
  for(const scenario of catalog.scenarios)for(const c of scenario.cities) {
    const s=citySpecialty(c);
    assert.equal(s,all[c.id]);
    assert.ok(s.benefits.length>=1 && s.benefits.length<=2);
    assert.ok(s.benefits.every(b=>b && !b.includes('undefined')));
    assert.equal(s.benefits.length,Object.keys(s.effects).length);
    assert.ok(Object.isFrozen(s.effects) && Object.isFrozen(s.arms) && Object.isFrozen(s));
    assert.ok(Object.values(s.effects).every(n=>Number.isSafeInteger(n)&&n>0));
  }
  assert.equal(specialtyEffect({name:'假城'},'food'),0);
});

test('真实月末按最终在职驻地、现兵种结算城池加成，AI 与玩家同额，水兵旧名兼容',()=>{
  const game=start('孙权');
  game.runAI=()=>{};
  const samples=[['建业','水军',3,4],['江夏','水兵',4,0],['长沙','弓兵',4,0],
    ['北平','骑兵',2,5],['西凉','骑兵',4,0],['巴郡','步兵',4,0],['宛城','弓兵',1,6],
    ['晋阳','步兵',2,0],['长安','弓兵',0,7],['濮阳','步兵',0,4],['柴桑','水军',2,0]];
  const roster=samples.map(([name,type,xp,stamina])=>{
    const g=army(game,name)[0];
    // Isolate city benefits from the separate AI training bonus below level 12.
    Object.assign(g,{stamina:30,level:12,experience:0,armsType:type,equipment:[],focus:false});
    return [g,xp,stamina,name];
  });
  game.endMonth();
  for(const [g,xp,stamina,name] of roster) {
    assert.equal(g.experience,8+xp,name);
    assert.equal(g.stamina,50+stamina,name);
    const c=city(game,name);
    assert.deepEqual(garrisonBenefits(c,{...g,status:'captive'}),{experience:0,stamina:0});
    assert.equal(garrisonBenefits({...c,owner:null},g).experience,0);
  }
  const c=city(game,'云南'),g={owner:'孟获',status:'active'};
  for(const armsType of ['极兵','玄兵','步兵'])assert.equal(
    garrisonBenefits({...c,owner:g.owner},{...g,armsType}).experience,armsType==='步兵'?0:3);
});

test('天水斥候须确已奉命，调离、换兵、满级与读档不能叠领',()=>{
  const game=start('马腾',0);
  const a=city(game,'天水'),b=city(game,'安定');
  const [scout,idle,moving]=army(game,'天水');
  for(const g of [scout,idle,moving]){g.stamina=40;g.equipment=[];}
  game.action(a.id,'scout',scout.id,{targetId:city(game,'汉中').id});
  const before=scout.stamina;
  game.action(a.id,'move',moving.id,{targetId:b.id});
  const officer=army(game,'西凉')[0];
  Object.assign(officer,{armsType:'骑兵',level:25,experience:0,stamina:99});
  const restored=load(game.state);
  restored.runAI=()=>{};
  restored.endMonth();
  const next=load(restored.state);
  const get=g=>next.cities.flatMap(c=>c.generals).find(p=>p.id===g.id);
  assert.equal(get(scout).stamina,before+8+10);
  assert.equal(get(idle).stamina,60);
  assert.equal(get(moving).cityId,b.id);
  assert.equal(get(moving).stamina,48);
  assert.equal(get(officer).experience,0);
  assert.equal(get(officer).stamina,100);
  assert.equal(garrisonBenefits(city(game,'西凉'),{...officer,armsType:'步兵'}).experience,0);
});

test('襄平烽报只交给现主，须有驻军且不越过条约，侦报不会随敌军变化',()=>{
  const game=start('公孙度',0);
  game.runAI=()=>{};
  const home=city(game,'襄平'),target=city(game,'北平');
  assert.equal(game.cityIntel(target),null);
  const month=game.endMonth();
  assert.ok(month.events.some(e=>e.text.includes('襄平烽报')));
  const intel=game.currentCityIntel(target);
  assert.equal(intel.totalTroops,game.totalTroops(target,true));
  target.troops+=321;
  assert.equal(intel.totalTroops,game.totalTroops(target,true)-321);
  assert.deepEqual(load(game.state).currentCityIntel(target),intel);
  game.state.cityIntel={};
  game.state.diplomacy.treaties=[{a:home.owner,b:target.owner,kind:'truce',until:9999}];
  borderWatch(game,[]);
  assert.equal(game.cityIntel(target),null);
  game.state.diplomacy.treaties=[];
  game.generals(home.id).forEach(g=>g.troops=0);
  borderWatch(game,[]);
  assert.equal(game.cityIntel(target),null);
  const other=start('曹操',0);
  borderWatch(other,[]);
  assert.deepEqual(other.state.cityIntel,{});
  assert.equal(city(other,'襄平').recon.target,target.id);
  assert.equal(load(other.state).city(home.id).recon.troops,other.totalTroops(city(other,'北平')));
});

test('洛阳声望作用于提议的交涉评分，易主即失效，不消除背信拒绝',()=>{
  const game=start('董卓',0),proposal={from:'董卓',to:'曹操',kind:'truce'};
  const map=new Map([['董卓',{count:1}],['曹操',{count:1,neighbors:new Set(['董卓']),fronts:new Set(['董卓'])}],['孙坚',{}]]);
  adjust(game,'董卓','曹操',-3,0);
  assert.equal(willingness(game,proposal,map).accept,true);
  city(game,'洛阳').owner='孙坚';
  assert.equal(willingness(game,proposal,map).accept,false);
  city(game,'洛阳').owner='董卓';
  adjust(game,'董卓','曹操',50,-25);
  assert.equal(willingness(game,proposal,map).accept,false);
});

test('山地与城门守备仅适用于指定格子的直接普攻，攻方、城核、反击无额外减伤',()=>{
  const sites=[['晋阳','forest',9],['天水','mountain',6],['汉中','forest',8],['梓潼','gate',10]];
  for(const [name,kind,n] of sites) {
    const game=frontPractice(catalog,name,EXPEDITION_NEIGHBORS[name][0]);
    const b=game.battle,a=b.units.find(u=>u.side==='player'),d=b.units.find(u=>u.side==='enemy');
    const y=b.map.tiles.findIndex(row=>row.includes(kind));
    assert.ok(y>=0,name);
    Object.assign(d,{x:b.map.tiles[y].indexOf(kind),y});
    assert.equal(localGuard(d,kind),n);
    assert.equal(localGuard(a,kind),0);
    assert.equal(localGuard(d,'city'),0);
    assert.equal(localGuard(d,'plain'),0);
    const plain=normalAttackDamage(b,a,{...d,fieldOrigin:undefined}),notes=[];
    const boosted=normalAttackDamage(b,a,d,1,notes);
    assert.ok(boosted<plain && notes.some(t=>t.includes(n+'%')),name);
  }
});

test('旧版战中、未部署守城保持旧规则，新开攻守重载均取真实驻地，篡改拒绝',()=>{
  for(const defend of [true,false]) {
    const game=assault('天水','汉中',defend);
    const old=structuredClone(game.state);
    delete old.battle.cityRules;
    old.battle.units.forEach(u=>delete u.fieldOrigin);
    const legacy=load(old),current=load(game.state);
    if(defend)for(const g of [legacy,current])g.deployDefenders([army(g,'汉中')[0].id]);
    assert.ok(legacy.battle.units.every(u=>!u.fieldOrigin));
    for(const unit of current.battle.units)assert.equal(unit.fieldOrigin,
      unit.side===(defend?'player':'enemy')?'汉中':undefined);
    assert.deepEqual(load(current.state).battle.units,current.battle.units);
    current.battle.units[0].fieldOrigin='柴桑';
    assert.throws(()=>load(current.state),/损坏/);
    legacy.battle.cityRules=9;
    assert.throws(()=>load(legacy.state),/损坏/);
  }
});

test('柴桑起兵或驻防只减五种火计，计划、施计与读档一致，主副路不共享',()=>{
  for(const defend of [false,true]) {
    const game=defend?assault('长沙','柴桑',true):assault('柴桑','长沙');
    if(defend)game.deployDefenders([army(game,'柴桑')[0].id]);
    const next=load(game.state),b=next.battle;
    for(const u of b.units)for(const [key,skill] of Object.entries(BATTLE_SKILLS)){
      const saving=u.side==='player' && ['fire','fireArrows','blaze','fireShip','wildfire'].includes(key)?3:0;
      assert.equal(fireSaving(u,skill),saving,key);
      assert.equal(tacticCost(u,skill),tacticCost({...u,fieldOrigin:undefined},skill)-saving,key);
    }
  }
  for(const origins of [['柴桑','江夏'],['江夏','柴桑']]){
    const g=frontPractice(catalog,'长沙',...origins);
    const b=GameModel.restore(g.state).battle;
    for(const u of b.units)assert.equal(fireSaving(u,BATTLE_SKILLS.fire),
      u.originCityId===city(g,'柴桑').id?3:0);
  }
});

test('火营减耗进入双方 AI 与真实施计，不将省下的计谋点重复返还',()=>{
  for(const side of ['player','enemy']){
    const game=assault('柴桑','长沙');
    const b=game.battle,[caster]=b.units,foe=b.units.find(u=>u.side==='enemy');
    b.units=[caster,foe];
    Object.assign(caster,{side,level:8,x:2,y:2,armsType:'步兵',mp:11,specialty:'火攻',equipmentNames:[],troops:1000});
    Object.assign(foe,{side:side==='player'?'enemy':'player',x:3,y:2,troops:1200});
    b.map={width:6,height:6,tiles:Array.from({length:6},()=>Array(6).fill('plain')),objective:{x:5,y:5}};
    b.weather='晴';
    assert.match(skillError(b,caster,'fire',foe),/不足/);
    caster.mp=12;
    assert.equal(game.battleStrikePreview(caster,foe,'fire').cost,12);
    assert.equal(bestSkill(b,caster)?.skillId,'fire');
    game.battleSkillForSide(caster.id,'fire',foe.id,side,()=>1);
    assert.equal(caster.mp,0);
    assert.ok(b.log.some(e=>e.text.includes('浔阳火营')));
  }
});

test('各剧本战略评分只看己方资源和公开地理，前线不为特产放弃守备',()=>{
  for(const scenario of catalog.scenarios){
    const game=start(scenario.rulers[0],scenario.id);
    const initial=structuredClone(game.state);
    for(const c of game.cities.filter(c=>c.owner)){
      const style=rulerStyle(c.owner),view=perspective(game,c.owner);
      assert.equal(localPolicy(c,true,style).policy,'frontier');
      for(const r of rivalTargets(view,c)){
        const value=strategicCityValue(view,c,{name:r.target.name,id:r.target.id,owner:r.target.owner},style);
        assert.ok(value>=0 && value<=22);
        assert.equal(r.value,value);
      }
    }
    assert.deepEqual(game.state,initial);
  }
  const game=start();
  assert.equal(localPolicy(city(game,'徐州'),false,{}).policy,'commerce');
  assert.equal(localPolicy(city(game,'许昌'),false,{}).policy,'farming');
  assert.equal(localPolicy(city(game,'洛阳'),false,{}).policy,'talent');
});

test('正式存档拒绝调换城名、伪造增益或将战时驻地永久写入武将',()=>{
  const game=start(),a=city(game,'西凉'),b=city(game,'北平');
  [a.name,b.name]=[b.name,a.name];
  assert.throws(()=>load(game.state),/城池数据/);
  [a.name,b.name]=[b.name,a.name];
  a.specialtyEffects={food:500};
  assert.throws(()=>load(game.state),/城略/);
  delete a.specialtyEffects;
  a.generals[0].fieldOrigin='柴桑';
  assert.throws(()=>load(game.state),/驻将/);
});

test('诸侯战中存档在柴桑、汉中保留各自城略与已付军令，分段续算与整场同果',async()=>{
  const {stepRivalBattle}=await import('../src/game/RivalBattle.js');
  for(const [from,to] of [['柴桑','长沙'],['天水','汉中']]) {
    const begin=defer=>{
      const g=start();
      g.deferRivalBattles=defer;
      const c=city(g,from),target=city(g,to);
      g.orderExpedition(c,target,army(g,from).slice(0,2),Math.min(200,c.food));
      g.state.pendingMonth={year:g.state.year,month:g.state.month,events:[],reports:[],before:[...g.worldSnapshot()]};
      g.resolveOrders(g.state.pendingMonth.events);
      return g;
    };
    const reference=begin(false);
    let game=begin(true);
    assert.ok(game.state.rivalBattle.units.some(u=>u.fieldOrigin));
    stepRivalBattle(game,0);
    const bad=structuredClone(game.state);
    bad.rivalBattle.units.find(u=>u.fieldOrigin).fieldOrigin='洛阳';
    assert.throws(()=>load(bad),/损坏/);
    game=load(game.state);
    while(game.state.rivalBattle) stepRivalBattle(game,0);
    for(const key of ['cities','random','pendingMonth','orders'])assert.deepEqual(game.state[key],reference.state[key],key);
  }
});
