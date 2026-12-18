import test from 'node:test';
import assert from 'node:assert/strict';
import { realCatalog } from './real-catalog.mjs';
import { EXPEDITION_NEIGHBORS, CITY_POSITIONS } from '../src/game/MapData.js';
import { buildFrontMap } from '../src/game/BattleFronts.js';
import { GameModel, battleFoodConsumption } from '../src/game/GameModel.js';
import { marchColumn, marchTerrain } from '../src/game/MarchTerrain.js';
import { fieldPlan, reviseColumn, rivalTargets } from '../src/game/RivalStrategy.js';
import { perspective } from '../src/game/RivalCouncil.js';
import { recommendMarch } from '../src/game/MarchCouncil.js';
import { parseImport } from '../src/game/SaveStore.js';
import { conquestPreview } from '../src/jade/marchIntel.js';
import { citySpecialty } from '../src/game/CitySpecialties.js';

const column = (from, to, arms, options={}) =>
  marchColumn({name:from}, {name:to, owner:'袁绍'}, arms.map(armsType=>({armsType,troops:800})),
    {budget:3000,limit:2,...options}).map(p=>p.armsType);

test('38 城 108 路按真实外场统计山、林、水、桥，不计内城或邻路',()=>{
  const names=Object.keys(CITY_POSITIONS);
  const count={river:0,hills:0,plain:0};
  for (const [name, sources] of Object.entries(EXPEDITION_NEIGHBORS)) {
    for (const source of sources) {
      const route=marchTerrain({name:source},{name});
      const map=buildFrontMap(names.indexOf(name),[{sourceId:names.indexOf(source),count:6}],null,0,6);
      const front=map.fronts[0];
      const cells=map.tiles.slice(front.y).flat();
      const total=(...kinds)=>cells.filter(cell=>kinds.includes(cell)).length;
      assert.equal(route.name,front.name);
      assert.equal(route.water,total('river','ford'));
      assert.equal(route.bridges,total('bridge'));
      assert.equal(route.forest,total('forest'));
      assert.equal(route.mountain,total('mountain'));
      assert.equal(route.open,total('grass','plain'));
      count[route.ground]++;
      const row=column(source,name,['骑兵','水军','弓兵','步兵']);
      assert.ok(row.includes(route.focus),source+'→'+name);
      assert.equal(new Set(row).size,2);
    }
  }
  assert.deepEqual(count,{river:58,hills:27,plain:23});
  assert.equal(marchTerrain({name:'成都'},{name:'洛阳'}),null);
});

test('同攻徐州，随来路换先锋，水兵兼容旧名且只优先一队，重兵不为兵种让位',()=>{
  const arms=['水兵','骑兵','水军','步兵'];
  assert.equal(column('濮阳','徐州',arms)[0],'骑兵');
  assert.equal(column('北海','徐州',arms)[0],'步兵');
  assert.deepEqual(column('小沛','徐州',arms),['水兵','骑兵']);
  assert.equal(column('长安','汉中',['骑兵','水军','弓兵'])[0],'弓兵');
  const army=[{troops:1100,armsType:'骑兵'},{troops:100,armsType:'水军'}];
  assert.equal(marchColumn({name:'小沛'},{name:'徐州',owner:'刘备'},army,{budget:1150,limit:1})[0],army[0]);
});

test('占领后适用的本地兵种影响阵容，不能绕过守军预算或窥探敌方库存',()=>{
  const source={name:'桂阳'};
  const target=new Proxy({id:33,name:'长沙',owner:'韩玄'},{
    get(obj,key){assert.ok(Object.hasOwn(obj,key),'偷看 '+String(key)); return obj[key];}
  });
  const arm=citySpecialty(target).arms[0];
  assert.equal(arm,'弓兵');
  const guards=[{troops:500,armsType:'步兵'},{troops:490,armsType:arm}];
  const pick=budget=>marchColumn(source,target,guards,{budget,limit:1});
  assert.equal(pick(510)[0],guards[1]);
  assert.deepEqual(pick(480),[]);
  const preview=conquestPreview(target,true);
  assert.match(preview,/先发/);
  assert.ok(citySpecialty(target).benefits.every(s=>preview.includes(s)));
  target.owner=null;
  guards[1].troops=500;
  assert.equal(pick(500)[0],guards[1]);
  guards[0].troops=150;
  assert.equal(pick(500)[0],guards[0]);
});

function army(id,name,owner,types) {
  const generals=types.map((armsType,i)=>({
    id:name+i,name:name+i,owner,cityId:id,status:'active',armsType,troops:800,stamina:100,
    level:1,loyalty:90,experience:0,leadership:85,force:75,charisma:65,intelligence:85,politics:70,equipment:[]
  }));
  return {id,name,owner,governor:generals[0].name,generals,items:[],food:2000,money:700,troops:0,
    farming:2000,farmingLimit:2000,commerce:1000,commerceLimit:1000,disaster:80,
    population:100000,populationLimit:100000,loyalty:80};
}
function fixture() {
  const cities=[army(0,'濮阳','曹操',['骑兵','水军','步兵','弓兵']),army(1,'徐州','刘备',['弓兵'])];
  const g=GameModel.restore({ruleset:'baye2',version:8,year:208,month:1,scenarioId:2,player:'曹操',
    goods:[],cities,itemSystemInitialized:true,messages:[]});
  g.adjacent=c=>[g.city(1-c.id)];
  return g;
}

test('采纳建议只用当月侦察快照，过期、易主不凭旧军种改阵',()=>{
  const g=fixture(), source=g.city(0), target=g.city(1);
  const lead=()=>recommendMarch(g,source,target).ids[0];
  assert.equal(lead(),'濮阳0');
  g.recordCityIntel(target);
  assert.equal(lead(),'濮阳2');
  target.generals[0].armsType='步兵';
  assert.equal(lead(),'濮阳2');
  g.state.month++;
  assert.equal(lead(),'濮阳0');
  target.generals[0].armsType='弓兵';
  g.recordCityIntel(target);
  target.owner='袁绍';
  assert.equal(lead(),'濮阳0');
});

test('濮阳敌情相当时，缺粮优先南皮、缺金优先徐州，敌城隐藏资源不改变排序',()=>{
  const g=fixture(), source=g.city(0);
  g.cities.push(army(2,'南皮','刘备',['弓兵']));
  g.adjacent=c=>c===source ? [g.city(1),g.city(2)] : [source];
  const view=perspective(g,source.owner);
  const options=()=>rivalTargets(view,source).map(r=>[r.target.name,r.score,r.value]);
  source.food=100;
  assert.equal(options()[0][0],'南皮');
  source.food=3000;
  source.money=10;
  const known=options();
  assert.equal(known[0][0],'徐州');
  g.city(1).money=0;
  g.city(2).food=60000;
  g.city(2).generals[0].troops=5000;
  assert.deepEqual(options(),known);
});

test('诸侯本月付费侦察后复选，原目标、留守、侦察员和最低粮期受保护',()=>{
  const g=fixture(), source=g.city(0), target=g.city(1);
  const view=perspective(g,'曹操');
  const plan=fieldPlan(view,source,battleFoodConsumption,1);
  assert.equal(plan.party[0].armsType,'骑兵');
  const {scoutIntel}=view.action(source.id,'scout',plan.scout.id,{targetId:target.id});
  assert.equal(source.money,700-view.rules.scout.money);
  const revise=()=>reviseColumn(view,source,plan,scoutIntel,battleFoodConsumption,1);
  const next=revise();
  assert.equal(next.target,target);
  assert.equal(next.party[0].armsType,'步兵');
  assert.ok(!next.party.includes(plan.scout));
  assert.ok(next.strength<=plan.budget);
  assert.ok(next.food>=14*battleFoodConsumption(next.strength)+1);
  source.generals[2].troops=700;
  assert.equal(revise(),plan,'反制编队过弱，保留原本可行的军令');
});

test('四剧本进军选将、粮草、情报与既有出征令经导出再导入后保持一致',async()=>{
  const data=await realCatalog();
  const restore=g=>GameModel.restore(parseImport(JSON.stringify({format:'sanguo-baye2-save',
    formatVersion:2,savedAt:54,state:g.state})).state,data);
  for (const scenario of data.scenarios) {
    let checked=false;
    for(const ruler of scenario.rulers) {
      const g=new GameModel(data,scenario.id,ruler,540);
      const source=g.ownedCities().find(c=>g.expeditionTargets(c).some(t=>t.owner && recommendMarch(g,c,t).ids));
      if(!source)continue;
      const target=g.expeditionTargets(source).find(t=>t.owner && recommendMarch(g,source,t).ids);
      g.recordCityIntel(target);
      const before=JSON.stringify(g.state);
      const plan=recommendMarch(g,source,target);
      assert.equal(JSON.stringify(g.state),before);
      const copy=restore(g);
      assert.deepEqual(recommendMarch(copy,copy.city(source.id),copy.city(target.id)),plan);
      g.queueExpedition(source.id,target.id,plan.ids,{food:plan.food});
      const resumed=restore(g);
      assert.deepEqual(resumed.orders[0].personIds,plan.ids);
      assert.equal(resumed.orders[0].cargo.food,plan.food);
      checked=true;
      break;
    }
    assert.ok(checked,scenario.year);
  }
});
