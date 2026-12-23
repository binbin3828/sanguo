import test from 'node:test';
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {parseImport} from '../src/game/SaveStore.js';
import {officers} from '../src/game/OfficerDefinitions.js';
import {officerTraits,traitsFor,traitFactor,liveTraitText,roleOf,screenValue,supportFor,studyPower,fieldPath,fieldStudy} from '../src/game/OfficerTraits.js';
import {officerPlan,companionWeight,columnAdvice} from '../src/game/OfficerPaths.js';
import {skillDamage,skillLearningPath,skillError,availableSkills,SKILLS} from '../src/game/BattleCore.js';
import {tacticCost,defaultPath} from '../src/game/Cultivation.js';
import {createBattleRun} from '../src/game/BattleSimulation.js';

const catalog=await realCatalog();
const names=Object.keys(officers);
function unit(name,side,x,y,n=0) {
  return {name,buildRules:1,id:side+'-'+n,personId:name,side,x,y,armsType:'步兵',level:14,
    troops:1800,initialTroops:1800,leadership:80,intelligence:85,force:80,mp:50,maxMp:50,status:{},equipmentNames:[]};
}
function board(){
  const s=unit('先锋','player',3,3),t=unit('守将','enemy',4,3);
  const a=unit('接应','player',3,2,1),d=unit('后卫','enemy',4,2,1);
  const map={width:9,height:8,hasWalls:true,objective:{x:7,y:6},tiles:Array.from({length:8},()=>Array(9).fill('plain'))};
  const b={buildRules:1,mode:'attack',fromId:0,toId:1,turn:4,turnLimit:30,rngState:152,units:[s,t,a,d],weather:'晴',map,
    log:[],supplies:{player:300,enemy:300},initialSupplies:{player:300,enemy:300}};
  const game=Object.create(GameModel.prototype);
  game.state={battle:b,cities:[0,1].map(id=>({id,generals:b.units.filter(u=>u.side===(id?'enemy':'player'))
    .map(u=>({id:u.personId,level:u.level,name:u.name,experience:0}))}))};
  game.beginBattleEffects();
  const tile=(u,type)=>map.tiles[u.y][u.x]=type;
  return {s,t,a,d,b,tile,game};
}

test('四剧本与 339 人名册逐一对应，30 种特性均有归属，名册不接受外部改写',()=>{
  const roll=catalog.scenarios.flatMap(s=>[...s.cities.flatMap(c=>c.generals),...s.arrivals.map(a=>a.general)]);
  assert.deepEqual(new Set(roll.map(g=>g.name)),new Set(names));
  assert.equal(names.length,339);
  assert.equal(new Set(officerTraits.map(t=>t.id)).size,30);
  const all=names.map(name=>traitsFor({name}));
  assert.equal(all.flat().length,382);
  assert.equal(all.filter(a=>a.length===2).length,43);
  assert.deepEqual(new Set(all.flat()),new Set(officerTraits));
  names.forEach((name,i)=>{
    assert.ok(all[i].length>=1 && all[i].length<=2,name);
    if(!officers[name][0])assert.equal(all[i].length,2,name);
    assert.ok(Object.isFrozen(all[i]));
    assert.ok(fieldStudy[defaultPath({name})]);
  });
  assert.equal(roleOf({name:'周仓'}),'护卫');
  assert.equal(roleOf({name:'华佗'}),'医者');
  assert.deepEqual(traitsFor({name:'新将'}),[]);
});

const triggers={
  break:({s})=>Object.assign(s,{moved:true,moveDistance:2}),
  finish:({t})=>t.troops=899,
  brawl:({b})=>b.units.push(unit('伏兵','enemy',2,3,2)),
  flank:({d})=>d.troops=0,
  snipe:({t})=>t.x=6,
  aim:({t})=>t.x=5,
  siege:({tile,t})=>tile(t,'city'),
  ambush:({tile,s})=>tile(s,'mountain'),
  landing:({tile,t})=>tile(t,'ford'),
  pin:({t})=>t.status.dread=1,
  blood:({t})=>t.troops=900,
  post:({tile,t})=>tile(t,'bridge'),
  ridge:({tile,t})=>tile(t,'forest'),
  hull:({tile,t})=>tile(t,'river'),
  shield:({s})=>s.x=2,
  duel:({t})=>t.moved=false
};
test('孙乾精通解厄后奇门实耗 3 → 2，只降低对应计谋的下限',()=>{
  const {s,b,a}=board();
  Object.assign(s,{name:'孙乾',mp:2,equipmentNames:['孙子兵法','鬼谷子']});
  assert.equal(tacticCost(s,SKILLS.ward),3);
  assert.equal(skillError(b,s,'ward',a),'计谋点不足');
  s.level=15;
  assert.equal(tacticCost({...s,equipmentNames:[]},SKILLS.ward),2);
  assert.equal(tacticCost(s,SKILLS.ward),2);
  assert.equal(tacticCost(s,SKILLS.seal),3);
  assert.equal(skillError(b,s,'ward',a),null);
  s.mp=1;
  assert.equal(skillError(b,s,'ward',a),'计谋点不足');
});

for(const trait of officerTraits){
  const {id,kind,base,peak,name}=trait;
  const who=names.find(name=>traitsFor({name}).includes(trait));
  test(who+' · '+name+' 逐项比对触发门槛、15 级精通和界面数值',()=>{
    const f=board(),{b,s,t,a,d}=f;
    const hero={attack:s,guard:t,tutor:s,cover:d,inspire:a}[kind];
    hero.name=who;
    for(const [level,amount] of [[14,base],[15,peak]]){
      hero.level=level;
      assert.ok(liveTraitText(trait,hero).includes(' '+amount+(trait.skill?' 点':'%')));
      if(kind==='tutor'){
        const skill=SKILLS[trait.skill];
        assert.equal(skill.name,trait.label);
        assert.equal(skillLearningPath({...hero,level:1}).get(trait.skill),1);
        const cost=Math.max(level>=15?2:3,skill.cost-amount);
        assert.equal(availableSkills(b,hero).find(s=>s.id===trait.skill).cost,cost);
        assert.equal(tacticCost({...hero,buildRules:undefined},skill),skill.cost);
        assert.equal(tacticCost({...hero,level:25,equipmentNames:['孙子兵法']},skill),Math.max(2,skill.cost-peak-2));
        if(level===15)assert.ok(cost<tacticCost({...hero,level:14},skill));
      }else if(['inspire','cover'].includes(kind)){
        const ally=kind==='inspire'?s:t;
        ally.moved=id==='banner';
        if(id==='rescue')ally.troops=900;
        if(id==='formation')ally.armsType='弓兵';
        assert.equal(supportFor(b,ally,kind)?.value,amount);
        assert.ok(screenValue(b,hero)>0);
        for(const key of ['rout','confusion','stone']){
          hero.status[key]=1;
          assert.equal(supportFor(b,ally,kind),undefined);
          delete hero.status[key];
        }
        hero.y--;
        assert.equal(supportFor(b,ally,kind),undefined);
        hero.y++;
        if(id==='escort'){
          b.attackCommanderIds=['enemy-1']; b.mode='defend';
          assert.equal(supportFor(b,ally,kind),undefined);
          b.attackCommanderIds.push(ally.id);
          assert.equal(supportFor(b,ally,kind)?.value,amount);
          b.mode='attack';
        }
      }else{
        const before=board(),notes=[];
        (kind==='attack'?before.s:before.t).name=who;
        if(id==='duel')before.t.moved=true;
        if(id==='finish')before.t.troops=900;
        traitFactor(before.b,before.s,before.t,notes);
        assert.ok(!notes.some(n=>n.startsWith(name)));
        if(level===14)triggers[id](f);
        const live=[];
        traitFactor(b,s,t,live);
        assert.ok(live.includes(name+(kind==='attack'?' +':' −')+amount+'%'),live.join(' '));
        assert.equal(traitFactor({...b,buildRules:undefined},s,t),1);
        assert.equal(traitFactor(b,s,a),1);
      }
    }
  });
}

test('五条修行从 5 级生效，兵种和宝物采用加强档，同类光环只让最强者出力',()=>{
  const {b,s,a,d,t}=board();
  Object.assign(s,{moved:true,moveDistance:2,fieldPath:'vanguard',level:4});
  assert.equal(fieldPath(s),undefined);
  assert.equal(traitFactor(b,s,t),1);
  s.level=5;
  assert.equal(traitFactor(b,s,t),1.06);
  s.equipmentNames=['赤兔'];
  assert.equal(traitFactor(b,s,t),1.10);
  s.branch='lancer';
  assert.equal(traitFactor(b,s,t),1.10);
  a.fieldPath='envoy';
  d.fieldPath='command';
  assert.equal(supportFor(b,s,'inspire').value,6);
  assert.equal(supportFor(b,t,'cover').value,7);
  a.equipmentNames=['三略'];
  d.equipmentNames=['护心镜'];
  assert.equal(supportFor(b,s,'inspire').value,9);
  assert.equal(supportFor(b,t,'cover').value,10);
  const escort=unit('周泰','enemy',5,3,2);
  b.units.push(escort);
  assert.equal(supportFor(b,t,'cover').unit,escort);
  assert.ok(Math.abs(traitFactor(b,s,t)-1.10*1.09*.88)<1e-8);
  s.moved=false;
  s.fieldPath='strategy';
  const fire=skillDamage(b,{...s,fieldPath:undefined},t,'fire');
  assert.equal(skillDamage(b,s,t,'fire'),Math.round(fire*1.08));
  s.equipmentNames=['白羽扇'];
  assert.equal(skillDamage(b,s,t,'fire'),Math.round(fire*1.12));
  assert.equal(studyPower(s,SKILLS.surround,'surround'),0);
  assert.equal(studyPower(s,{power:400,target:'enemy',resolveCost:100},'art'),0);
  assert.equal(skillDamage(b,{...s,moved:true},t,'fire'),fire);
  const heal=skillDamage(b,s,a,'reinforce');
  s.fieldPath='civil';
  assert.equal(skillLearningPath(s).get('reinforce'),5);
  assert.equal(skillDamage(b,s,a,'reinforce'),Math.round(heal*1.1));
  s.equipmentNames=['青囊书'];
  assert.equal(skillDamage(b,s,a,'reinforce'),Math.floor(Math.round(heal*1.15)*1.2));
});

for(const [army,id] of [['玄兵','trap'],['水军','volley']]){
  test(army+'联兵技区分个人专长，检查友军、地形、墙、控制和升级',()=>{
    const {s,t,a,b,tile}=board();
    Object.assign(s,{level:2,armsType:army});
    assert.match(skillError(b,s,id),/等级 3/);
    s.level=3;
    a.armsType=army;
    assert.match(skillError(b,s,id),/异兵种/);
    if(id==='volley'){
      a.armsType='水兵';
      assert.match(skillError(b,s,id),/异兵种/);
    }
    a.armsType='步兵';
    a.status.stone=1;
    assert.match(skillError(b,s,id),/异兵种/);
    a.status={};
    a.acted=true; // A supporting neighbour need not surrender their own action.
    assert.equal(skillError(b,s,id),null);
    t.x=id==='volley'?6:5;
    assert.equal(skillError(b,s,id,t),null);
    b.map.tiles[3][4]='wall';
    assert.match(skillError(b,s,id,t),/不在施展范围/);
    b.map.tiles[3][4]='plain';
    if(id==='trap'){
      for(const key of ['bind','ward']){
        t.status={[key]:1};
        assert.match(skillError(b,s,id,t),/奇门/);
      }
      t.status={};
      a.troops=0;
      s.level=6;
      assert.equal(skillError(b,s,id,t),null);
    }else{
      tile(s,'ford');
      assert.match(skillError(b,s,id),/上岸/);
      tile(s,'bridge');
      assert.equal(skillError(b,s,id),null);
      a.troops=0;
      s.level=25;
      assert.match(skillError(b,s,id),/异兵种/);
    }
    s.level=1;
    s.specialty=SKILLS[id].name;
    assert.equal(skillError(b,s,id),null);
  });
}

test('普攻预览与实战一致，邻军出力每轮仅获一次经验，敌我双方同样结算',()=>{
  const {game,b,s,t,a,d}=board();
  a.name='陈登';
  d.name='典韦';
  const before=structuredClone(b);
  const preview=game.battleStrikePreview(s,t);
  assert.deepEqual(b,before);
  assert.match(preview.note,/陈登·指挥/);
  assert.match(preview.note,/典韦·护主/);
  game.battleAttack(s,t);
  assert.equal(before.units[1].troops-t.troops,preview.losses);
  for(const u of [a,d]){
    assert.equal(u.supportTurn,4);
    assert.equal(u.experience,3);
    game.supportExperience({unit:u},u===d);
    assert.equal(u.experience,3);
  }
  b.turn++;
  game.supportExperience({unit:a},false);
  assert.equal(a.experience,6);
});

test('岐黄、经略、青囊书与真实救治、解控经验结算一致，不得靠自疗领取援助经验',()=>{
  const heal=(self,disabled,builds=true)=>{
    const {game,s,a,b}=board();
    s.name='华佗';
    s.fieldPath='civil';
    s.equipmentNames=['青囊书'];
    const target=self?s:a;
    target.troops=850;
    if(disabled)target.status.stone=1;
    if(!builds)delete b.buildRules;
    const forecast=game.battleStrikePreview(s,target,'remedy');
    assert.ok(forecast);
    assert.match(forecast.note,/岐黄省计/);
    assert.equal(forecast.cost,SKILLS.remedy.cost-2);
    const mp=s.mp;
    game.battleSkillForSide(s.id,'remedy',target.id,'player',()=>0);
    assert.equal(target.troops-850,forecast.healing);
    assert.equal(mp-s.mp,forecast.cost);
    assert.ok(!target.status.stone);
    return s.experience;
  };
  assert.equal(heal(false,true)-heal(false,true,false),10);
  assert.equal(heal(true,false),heal(true,false,false));
});

test('江夏同阵只给本城候选，优先羁绊和缺少的职责，编成提示玄兵攻城限制，预览不动随机进度',()=>{
  const game=new GameModel(catalog,2,'刘备',55);
  const city=game.cities.find(c=>c.name==='江夏');
  const who=name=>game.generals(city.id).find(g=>g.name===name);
  const before=JSON.stringify(game.state);
  const zhao=who('赵云'),party=[zhao,who('关羽')];
  const panel=officerPlan(game,city,zhao);
  assert.ok(Object.values(fieldStudy).includes(panel.ability));
  assert.equal(panel.paths,undefined);
  assert.ok(panel.partners.some(row=>row.person===party[1] && /五虎/.test(row.reason)));
  assert.ok(panel.partners.every(row=>row.person!==zhao && row.person.cityId===city.id));
  assert.ok(companionWeight(who('周仓'),[party[1]])>1);
  assert.equal(companionWeight(who('周仓'),party),1);
  assert.ok(companionWeight(who('张飞'),party)>1);
  assert.equal(companionWeight(who('张飞'),[]),1);
  assert.match(columnAdvice([...party,who('刘备')]),/刘备救援/);
  assert.match(columnAdvice(['甲','乙','丙'].map(name=>({name,armsType:'玄兵'}))),/陷阱受墙阻挡/);
  assert.equal(JSON.stringify(game.state),before);
});

function siege(){
  const game=new GameModel(catalog,2,'刘备',55);
  const city=game.cities.find(c=>c.name==='江夏');
  const target=game.cities.find(c=>c.name==='襄阳');
  const troops=game.battleDefenders(city).slice(0,4);
  for(const g of troops){g.troops=980;g.level=14;}
  game.openAttackBattle(city,target,troops,900,0);
  return game;
}
const unpack=state=>parseImport(JSON.stringify({format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state})).state;
test('战中 14 → 15 级立刻更新特性，读档后不重领同轮经验，后续每一条指令与原局一致',()=>{
  const game=siege();
  const zhao=game.battle.units.find(u=>u.name==='赵云');
  const g=game.battleGeneral(zhao);
  g.experience=zhao.experience=99;
  game.supportExperience({unit:zhao},true);
  assert.equal(zhao.level,15);
  assert.match(game.battle.log.map(entry=>entry.text).join(' '),/特性精通/);
  assert.match(liveTraitText(traitsFor(zhao)[0],zhao),/12%/);
  const resume=GameModel.restore(unpack(game.state),catalog);
  const copy=resume.battle.units.find(u=>u.name==='赵云');
  resume.supportExperience({unit:copy},true);
  assert.equal(copy.experience,zhao.experience);
  const auto=createBattleRun(game),replay=createBattleRun(resume);
  while(!auto.finished && !replay.finished)assert.deepEqual(auto.step(),replay.step());
  assert.ok(auto.finished && replay.finished);
  assert.deepEqual(resume.state.random,game.state.random);
  assert.deepEqual(resume.state.lastBattleReport,game.state.lastBattleReport);
});
test('外部存档禁止伪造战时特性、修行、兵种、配装、助战时间和版本标记',()=>{
  const game=siege();
  const state=unpack(game.state);
  for(const tamper of [
    (u,b)=>b.buildRules=2,
    u=>delete u.buildRules,
    u=>u.traits=['escort'],
    u=>u.path='strategy',
    u=>u.fieldPath='envoy',
    u=>u.level=18,
    u=>u.armsType='玄兵',
    u=>u.equipmentNames=['赤兔','护心镜'],
    u=>u.supportTurn=0,
    u=>u.supportTurn=2,
    (u,b,g)=>g.traits=['break'],
    (u,b,g)=>g.supportTurn=1
  ]){
    const copy=structuredClone(state),u=copy.battle.units[0];
    const g=copy.cities.flatMap(c=>c.generals).find(g=>g.id===u.personId);
    tamper(u,copy.battle,g);
    assert.throws(()=>unpack(copy),/损坏|不兼容/,String(tamper));
  }
});
