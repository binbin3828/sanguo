import assert from 'node:assert/strict';
import test from 'node:test';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {additionalOfficer,extraCast} from '../src/game/ScenarioPeople.js';
import {defaultPath,prepareOfficer,commandOf,openingResolve} from '../src/game/Cultivation.js';
import {artId,hasArt,awakenings} from '../src/game/BattleArts.js';
import {fieldPath,traitsFor} from '../src/game/OfficerTraits.js';
import {officers} from '../src/game/OfficerDefinitions.js';
const catalog=await realCatalog();
test('原始、扩展和自建武将都只有统武智，将略固定且无培养记录',()=>{
  const all=[...Object.keys(officers).map(name=>prepareOfficer({name})),
    ...Object.keys(extraCast).map(name=>additionalOfficer(name,name)),
    additionalOfficer('陈春','created-vassal',{build:'steward',arms:'步兵'})];
  for(const p of all){
    assert.ok(!('politics' in p || 'charisma' in p));
    assert.equal(p.path,defaultPath(p));
    for(const key of ['studies','research','focus','trainedMonth','researchPath'])assert.ok(!(key in p));
    assert.equal(defaultPath({...p,equipment:[{name:'护心镜'}],level:25}),p.path);
  }
});

test('实战将略仅随等级生效，升到满级保留品级和原始三维',()=>{
  const game=new GameModel(catalog,2,'刘备',451);
  const all=game.cities.flatMap(c=>c.generals);
  for(const [name,path] of Object.entries({赵云:'vanguard',张飞:'command',诸葛亮:'strategy',华佗:'civil',曹操:'envoy'})){
    const g=all.find(p=>p.name===name);
    assert.equal(g.path,path);
    const stats=()=>[commandOf(g),game.force(g),game.intelligence(g),g.tier];
    const before=stats();
    for(const level of [1,4,5,12,15,20,24,25]){
      g.level=level;
      assert.deepEqual(stats(),before);
      for(const side of ['player','enemy']){
        const [unit]=game.battleUnits([g],side,[{x:1,y:1}],g.owner);
        assert.equal(fieldPath(unit),level<5?undefined:path);
        assert.equal(openingResolve(unit,false),level===25?40:28);
        assert.ok(!('mastery' in unit || 'potential' in unit));
      }
    }
  }
});

test('扩展与自建武将的天生特性和战法在装备及上阵后保持一致',()=>{
  const game=new GameModel(catalog,2,'刘备',452);
  const all=[...Object.keys(extraCast).map(name=>additionalOfficer(name,'new-'+name)),
    ...['marshal','sage','rider','steward'].map(build=>additionalOfficer('苏毅','created-king',{build,arms:'步兵'}))];
  for(const g of all){
    const id=artId(g);
    assert.equal(id,g.force>=g.intelligence?'breakingRanks':'fieldAid');
    assert.ok(awakenings[id]);
    assert.ok(traitsFor(g).length);
    g.equipment=[{name:'方天画戟'}];
    for(const level of [11,12,20,25]){
      g.level=level;
      const [unit]=game.battleUnits([g],'enemy',[{x:0,y:0}],'曹操');
      assert.equal(artId(unit),id);
      assert.equal(hasArt(unit),level>=12);
      assert.deepEqual(traitsFor(unit),traitsFor(g));
    }
  }
});

test('满级后停止累积经验，百战从下一次出战生效',()=>{
  const game=new GameModel(catalog,2,'刘备',453);
  const city=game.cities.find(c=>c.name==='江夏');
  const target=game.cities.find(c=>c.name==='襄阳');
  const g=game.generals(city.id).find(g=>g.name==='赵云');
  Object.assign(g,{level:24,experience:248,troops:980,equipment:[]});
  game.openAttackBattle(city,target,[g],900,0);
  const u=game.battle.units.find(u=>u.personId===g.id),effect={};
  const initial=u.resolve;
  game.battleExperience(u,15,effect);
  assert.deepEqual([g.level,u.level,u.resolve,effect.experience.gained],[25,25,initial,2]);
  game.battleExperience(u,20);
  assert.deepEqual([g.experience,u.experience],[0,0]);
  assert.equal(game.battleUnits([g],'player',[{x:1,y:1}],game.player)[0].resolve,40);
});
