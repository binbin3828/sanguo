import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../src/game/GameModel.js';
import { legends,rewardFor } from '../src/game/RelicStories.js';
import { localLegend,leads,validateDiscovery } from '../src/game/Discovery.js';
import { knownHoldings,validateLedger,holdings } from '../src/game/TreasureLedger.js';
import { askInformant,pursuitPreview } from '../src/jade/DiscoveryPanel.js';
import { tellOrders } from '../src/jade/orderStories.js';

function example(name='赤兔') {
  const person={id:'officer',name:'赵云',owner:'刘备',status:'active',cityId:0,level:2,stamina:100,
    intelligence:90,force:90,experience:0,loyalty:80,armsType:'骑兵',equipment:[]};
  const city={name:'成都',id:0,owner:'刘备',money:800,food:400,farming:100,farmingLimit:300,commerce:200,commerceLimit:300,
    disaster:70,loyalty:80,troops:200,items:[{id:'item',name,found:false},{id:'fruit',name:'武力果',found:true}],generals:[person]};
  const cities=[city,{...city,name:'长安',id:1,owner:'曹操',items:[],generals:[]}];
  const goods=[{name,type:'装备'},{name:'武力果',type:'使用',force:1}];
  const game=new GameModel({goods,scenarios:[{cities,rulers:['刘备'],year:208}]},0,'刘备',52);
  localLegend(game,game.city(0));
  return game;
}

for(const [name,story] of Object.entries(legends)) test('专属故事 '+story.title+' 的两条路线与原物归属',()=>{
  for(const route of ['swift','pledge']) {
    let g=example(name);
    const desired=rewardFor(g.city(0),story);
    const initial=g.city(0)[desired.key];
    const amount=route==='swift'?40:30;
    assert.equal(pursuitPreview(g,g.city(0),{targetId:'item',selectedIds:['officer'],legendRoute:route}),'预计 0 → '+amount);
    let outcome;
    for(let i=0;i<Math.ceil(100/amount);i++) {
      g.action(0,'investigate','officer',{targetId:'item',legendRoute:i?undefined:route});
      g=GameModel.restore(g.state);
      outcome=g.resolveOrders().at(-1);
      g.state.orders=[];
      if(!i) {
        const lead=leads(g.city(0))[0];
        assert.equal(lead.progress,amount);
        assert.equal(lead.route,route);
        assert.throws(()=>g.action(0,'investigate','officer',{targetId:'item',legendRoute:route==='swift'?'pledge':'swift'}),/路线/);
        assert.equal(g.generals(0)[0].stamina,92);
      }
      g.state.month++;
    }
    const city=g.city(0), item=city.items[0];
    assert.ok(item.found);
    assert.ok(item.origin.includes(story[route]));
    assert.equal(item.id,'item');
    assert.equal(city[desired.key],initial+(route==='pledge'?desired.value:0));
    assert.equal(outcome.resultDetail.itemName,name);
    assert.ok(outcome.resultDetail.dialogue.includes(name));
    assert.ok(tellOrders([outcome],g,()=> '追查').flat().some(s=>s.highlight===name));
    assert.equal(leads(city).length,0);
    assert.throws(()=>g.action(0,'investigate','officer',{targetId:'item'}));
    validateLedger(g.state);
  }
});

test('重建故事结算用实际余量，进度上限 45，线索冒名、路线伪造拒绝',()=>{
  const g=example(), c=g.city(0),l=leads(c)[0];
  l.route='other';assert.throws(()=>validateDiscovery(c),/路线/);
  delete l.route;l.name='鬼谷子';assert.throws(()=>validateDiscovery(c),/实物/);
  l.name='赤兔';l.progress=85;
  assert.equal(pursuitPreview(g,c,{targetId:'item',selectedIds:['officer','other'],legendRoute:'swift'}),'预计 85 → 100');
  g.action(0,'investigate','officer',{targetId:'item',legendRoute:'pledge'});
  c.farming=299;
  const report=g.resolveOrders()[0];
  assert.equal(c.farming,300);
  assert.equal(report.resultDetail.metrics[0].value,'+1');
});

test('追查、赏赐、在途、被俘、没收与消耗只在一处，非己方行踪保密',()=>{
  const g=example(), c=g.city(0), other=g.city(1), p=g.generals(0)[0];
  assert.match(askInformant(g,'赤兔'),/成都/);
  assert.equal(knownHoldings(g).length,1);
  const item=c.items[0];
  g.discoverItem(c,item,true);
  g.grantCityItem(c,p,item.id);
  g.grantCityItem(c,p,'fruit');
  assert.deepEqual(knownHoldings(g).map(r=>r.group),['worn','used']);
  const move={type:'move',traveler:p,resolved:false};
  g.orders.push(move);c.generals.splice(0,1);
  validateLedger(g.state);
  assert.match(askInformant(g,'赤兔'),/在途/);
  g.state.orders=[];other.generals.push(p);p.cityId=1;
  g.captureGeneral(p);
  assert.doesNotMatch(askInformant(g,'赤兔'),/长安|赵云/);
  g.stationExpedition(other,c,[p]);
  assert.equal(knownHoldings(g)[0].group,'captive');
  g.manageItem(c.id,p.id,item.id,'confiscate');
  assert.match(knownHoldings(g)[0].origin,/从赵云处收缴/);
  assert.equal(c.items[0].id,item.id);
  g.changeCustody(c);
  g.grantCityItem(c,p,item.id);
  assert.match(knownHoldings(g)[0].origin,/从赵云处收缴/);
  assert.equal(knownHoldings(g)[0].group,'worn');
  validateLedger(g.state);
  assert.equal([...holdings(g.state)].length,2);
  c.items.push({...g.state.usedItems[0],found:true});
  assert.throws(()=>validateLedger(g.state),/实例/);
  c.items=[];
  g.state.usedItems=[];
  assert.throws(()=>validateLedger(g.state),/遗失/);
});

test('即使使用不同实例编号，神器也不能重复或隐藏在未来登场者身上',()=>{
  const g=example();
  const arrival={general:{equipment:[{id:'other',name:'赤兔'}]}};
  g.state.arrivals.push(arrival);
  g.state.treasureIndex.push(['other','赤兔']);
  assert.throws(()=>validateLedger(g.state),/神器重复/);
});
