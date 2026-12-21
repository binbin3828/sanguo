import test from 'node:test';
import assert from 'node:assert/strict';
import {GameModel,battleFoodConsumption} from '../src/game/GameModel.js';
import {perspective} from '../src/game/RivalCouncil.js';
import {incomingSupplies} from '../src/game/Convoy.js';
import {rememberMarch,rivalTargets,fieldPlan,rearSupport} from '../src/game/RivalStrategy.js';

function city(id,name,owner,staff) {
  const generals=staff.map((troops,i)=>({
    id:name+i,name:name+i,owner,cityId:id,status:'active',armsType:'步兵',troops,stamina:100,
    level:1,loyalty:90,experience:0,leadership:85,force:75,charisma:65,intelligence:85,politics:70,equipment:[]
  }));
  return {id,name,owner,governor:generals[0]?.name||'',generals,items:[],food:2000,money:1000,troops:0,
    farming:2000,farmingLimit:2000,commerce:1000,commerceLimit:1000,disaster:80,
    population:100000,populationLimit:100000,loyalty:80};
}

function fixture() {
  const cities=[city(0,'成都','曹操',[700,450]),city(1,'汉中','曹操',[700,500]),city(2,'长安','刘备',[300])];
  const g=GameModel.restore({ruleset:'baye2',version:8,year:208,month:1,scenarioId:2,player:'刘备',goods:[],
    cities,itemSystemInitialized:true,messages:[]});
  g.adjacent=c=>g.cities.filter(n=>Math.abs(n.id-c.id)===1);
  g.roll=()=>99;
  return g;
}

const field=g=>fieldPlan(perspective(g,'曹操'),g.city(1),battleFoodConsumption,10);

test('未侦察只看道路与归属，尚未离城的出征队也计入情报',()=>{
  const g=fixture(), target=g.city(2);
  const before=field(g);
  assert.equal(before.strength,700);
  assert.equal(before.remaining,500);
  target.generals[0].troops=1600;
  target.money=0;
  target.food=10;
  assert.equal(field(g).strength,before.strength);
  g.orderExpedition(target,g.city(1),target.generals,1);
  assert.equal(perspective(g,'曹操').recordCityIntel(target).totalTroops,1600);
  assert.equal(g.cityIntel(target),null);
});

test('双将小城侦察后才出兵，守将与粮期均有保障，独将不送空城',()=>{
  const g=fixture(), c=g.city(1);
  g.city(0).acted=true;
  g.roll=()=>0;
  const plan=field(g);
  g.runAI([]);
  assert.deepEqual(g.orders.map(o=>o.type),['scout','battle']);
  assert.equal(c.food,2000-plan.food);
  assert.equal(c.money,1000-g.rules.scout.money);
  assert.deepEqual(c.recon.arms,['步兵']);
  assert.equal(c.recon.troops,300);
  assert.equal(g.battleDefenders(c).length,1);
  assert.equal(g.battleDefenders(c)[0].stamina,100-g.rules.scout.stamina);
  assert.equal(g.cityIntel(g.city(2)),null);
  const other=fixture();
  other.city(1).food=1;
  assert.match(field(other).blocked,/军粮/);
  other.city(1).generals.pop();
  other.city(2).owner=null;
  assert.match(field(other).blocked,/留守/);
});

test('据侦察暂缓攻强，两个月后重新侦察，不读敌军后续变动',()=>{
  const g=fixture(), c=g.city(1);
  g.city(0).acted=true;
  g.city(2).generals[0].troops=1400;
  g.roll=()=>0;
  g.runAI([]);
  assert.equal(c.recon.troops,1400);
  assert.ok(!g.orders.some(o=>o.type==='battle'));
  g.city(2).generals[0].troops=50;
  g.state.orders=[];
  g.state.month=3;
  assert.equal(field(g).blocked,'增兵再议');
  g.state.month=4;
  assert.equal(field(g).target.id,2);
});

test('同路两败后暂停三个月，读档与继位保留战况，换敌重新评估',()=>{
  const g=fixture(), c=g.city(1), target=g.city(2);
  const choices=game=>rivalTargets(perspective(game,game.city(1).owner),game.city(1));
  rememberMarch(g,c,target,'曹操',false);
  assert.equal(choices(g).length,1);
  g.state.month=2;
  rememberMarch(g,c,target,'曹操',false);
  assert.equal(choices(g).length,0);
  const copy=GameModel.restore(g.state);
  copy.adjacent=city=>copy.cities.filter(n=>Math.abs(n.id-city.id)===1);
  copy.installSuccessor('曹操',copy.city(1).generals[0]);
  copy.state.month=5;
  assert.deepEqual(choices(copy),[]);
  copy.state.month=6;
  assert.equal(choices(copy).length,1);
  target.owner='孙权';
  assert.equal(choices(g).length,1);
});

test('前线告急时后方送粮，风险物资不预支，抵达仅结算一次且不污染玩家战报',()=>{
  const g=fixture(), rear=g.city(0), border=g.city(1);
  border.food=0;
  border.acted=true;
  g.runAI([]);
  const o=g.orders.find(o=>o.type==='transport');
  assert.ok(o.cargo.food>0 && o.convoy.risk>0);
  assert.equal(rear.food,2000-o.cargo.food);
  assert.equal(incomingSupplies(perspective(g,'曹操'),border).uncertain,o.cargo.food);
  assert.equal(incomingSupplies(g,border).uncertain,0);
  assert.deepEqual(g.resolveOrders(),[]);
  assert.equal(border.food,o.cargo.food);
  g.resolveOrders();
  assert.equal(border.food+rear.food,2000);
  assert.equal(g.city(2).food,2000);
});

test('敌军运输目的地被我方夺取，货物退回敌城',()=>{
  const g=fixture(), border=g.city(1);
  border.food=0;
  border.acted=true;
  g.runAI([]);
  assert.ok(g.city(0).food<2000);
  border.owner=g.player;
  assert.deepEqual(g.resolveOrders(),[]);
  assert.equal(g.city(0).food,2000);
  assert.equal(border.food,0);
});

test('后方援将随真实移动令离城，读档后不丢失或复制，改道时有归处',()=>{
  for(const cut of [false,true]){
    const g=fixture();
    g.city(1).acted=true;
    const plan=rearSupport(perspective(g,'曹操'),g.city(0));
    assert.equal(plan.type,'move');
    g.runAI([]);
    const move=g.orders.find(o=>o.type==='move');
    assert.equal(move.traveler.id,plan.actor.id);
    assert.equal(g.generals(0).length,1);
    const copy=GameModel.restore(g.state);
    if(cut)copy.city(1).owner=g.player;
    assert.deepEqual(copy.resolveOrders(),[]);
    copy.resolveOrders();
    const instances=copy.cities.flatMap(c=>c.generals).filter(p=>p.id===plan.actor.id);
    assert.equal(instances.length,1);
    assert.equal(instances[0].cityId,cut?0:1);
    assert.equal(instances[0].troops,plan.actor.troops);
  }
});

test('可用粮只够短期远征时保留守军粮期，低于十四日则不出兵',()=>{
  const g=fixture(), c=g.city(1), cost=battleFoodConsumption(700);
  c.food=cost*16+1+g.garrisonFoodConsumption(c,500)*4+1;
  const plan=field(g);
  assert.ok(plan.food>=cost*14+1 && plan.food<cost*20);
  assert.ok(g.foodOutlook(c,c.food-plan.food,-plan.strength).minimum>0);
  c.food=cost*13;
  assert.match(field(g).blocked,/军粮/);
});

test('前线原本兵力充足，侦察到强敌才从腹地增援，过期情报不会持续抽兵',()=>{
  const g=fixture(), c=g.city(1), view=perspective(g,'曹操');
  c.generals[0].troops=c.generals[1].troops=1400;
  assert.equal(rearSupport(view,g.city(0)),undefined);
  c.recon={ruler:c.owner,month:208*12+1,enemy:'刘备',target:2,troops:4100,arms:['步兵']};
  assert.equal(rearSupport(view,g.city(0)).reason,'集结援军');
  view.state.month=6;
  assert.equal(rearSupport(view,g.city(0)),undefined);
});

test('后援押送比较实际统率，计入研修与立志，已接令者不得重复出发',()=>{
  const g=fixture(),rear=g.city(0),view=perspective(g,'曹操');
  g.city(1).food=0;
  const [first,trained]=g.generals(0);
  first.leadership=79;
  Object.assign(trained,{level:5,leadership:76,research:{command:12},studies:{foundation:{id:'command'}}});
  const supply=()=>rearSupport(view,rear);
  assert.equal(supply().type,'transport');
  assert.equal(supply().actor,trained);
  Object.assign(view.action(rear.id,'govern',trained.id),{ai:true,owner:rear.owner});
  assert.equal(supply().actor,first);
});

test('首选强城暂缓时重新计算备选路线，换路仍须侦察、备粮和留守',()=>{
  const g=fixture(),source=g.city(1),strong=g.city(2),other=g.city(0);
  other.owner='孙权'; other.name='梓潼';
  for(const p of other.generals){p.owner=other.owner;p.troops=90;}
  source.recon={ruler:source.owner,target:strong.id,enemy:strong.owner,month:208*12+1,troops:900,arms:['骑兵']};
  strong.generals[0].troops=900;
  other.acted=true;
  const view=perspective(g,source.owner);
  assert.equal(rivalTargets(view,source)[0].target,strong);
  const before=structuredClone(g.state);
  const alt=field(g);
  assert.equal(alt.target,other);
  assert.equal(alt.known,null);
  assert.ok(alt.scout && !alt.party.includes(alt.scout));
  assert.ok(alt.remaining>0 && alt.food>=battleFoodConsumption(alt.strength)*14+1);
  assert.deepEqual(g.state,before);
  other.generals[0].troops=9000;
  assert.equal(field(g).target,other);
  g.roll=()=>0;
  g.runAI([]);
  assert.equal(g.orders.find(o=>o.type==='scout' && o.cityId===source.id)?.targetId,other.id);
  assert.ok(!g.orders.some(o=>o.type==='battle' && o.cityId===source.id));
});
