import test from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {assignPolicy} from '../src/game/Governance.js';
import {leads,localLegend,validateDiscovery,setTracking,investigateArea,searchReason} from '../src/game/Discovery.js';
import {askInformant} from '../src/jade/DiscoveryPanel.js';

function fixture() {
  const people=['甲','乙','丙','丁'].map((name,i)=>({id:name,name,status:'active',owner:'刘备',cityId:0,
    equipment:[],level:1,experience:0,leadership:80,intelligence:92-i*10,stamina:100,charisma:82,
    force:80,loyalty:90,path:'strategy',troops:100}));
  const city={id:0,name:'江夏',owner:'刘备',governor:'甲',money:1000,food:5000,troops:40,loyalty:80,disaster:80,
    farming:200,farmingLimit:200,commerce:200,commerceLimit:200,population:20000,populationLimit:100000,items:[],generals:people};
  const game=GameModel.restore({ruleset:'baye2',version:8,year:208,month:1,scenarioId:2,player:'刘备',goods:[],
    cities:[city,{...city,id:1,name:'洛阳',owner:'曹操',generals:[]}],itemSystemInitialized:true,messages:[]});
  game.runAI=()=>{};
  return game;
}
const guest=(city,patron='')=>city.generals.push({...city.generals[0],id:'guest',name:'访客',status:'free',owner:null,patron});
function clue(city) {
  city.items.push({name:'走舸',found:false,id:'boat'});
  city.inquiries=[{kind:'treasure',id:'boat',owner:city.owner,name:'走舸',progress:0}];
}

test('指定方向无候选及越权重复寻访均原子拒绝，钱粮充足也不空跑',()=>{
  const g=fixture(), c=g.city(0);
  guest(c);
  assert.throws(()=>g.action(0,'search','甲',{direction:'treasure'}),/暂无/);
  assert.throws(()=>g.issueOrders(0,'search',['甲','乙']),/一名/);
  assert.equal(c.generals[0].stamina,100);
  g.action(0,'search','甲',{direction:'talent'});
  assert.throws(()=>g.action(0,'search','乙'),/已派/);
  assignPolicy(g,0,{enabled:true});
  assert.equal(g.domesticDelegationPlans()[0].orders.length,0);
  assert.equal(c.generals[1].stamina,100);
});

test('三方向互斥抽样符合策划，第三次保护指向本城真实线索，已知目标不再抽取',()=>{
  for(const [direction,expected] of Object.entries({balanced:[8,17,5,20,10,40],talent:[12,28,2,8,10,40],treasure:[3,7,8,32,10,40]})) {
    const freq=[0,0,0,0,0,0];
    for(let x=0;x<100;x++) {
      const g=fixture(), c=g.city(0);
      guest(c);
      c.items.push({name:'走舸',found:false,id:'boat'});
      let first=true;
      g.roll=()=>{if(!first)return 0;first=false;return x};
      const {detail:d}=investigateArea(g,c,c.generals[0],direction);
      freq[d.joinedName?0:d.itemName?2:d.status==='lead'?leads(c)[0].kind==='talent'?1:3:d.label==='乡里解纷'?4:5]++;
    }
    assert.deepEqual(freq,expected);
    const g=fixture(), c=g.city(0);
    guest(c);
    c.items.push({name:'走舸',found:false,id:'boat'});
    g.roll=n=>n-1;
    for(let i=0;i<3;i++) investigateArea(g,c,c.generals[0],direction);
    assert.equal(leads(c).length,1);
    assert.equal(leads(c)[0].id,direction==='talent'?'guest':'boat');
    assert.equal(c.searchMisses[direction],0);
    assert.match(searchReason(g,c,leads(c)[0].kind),/暂无/);
  }
});

test('主办与协办只推进一次，读档保留逐月委派，暂停、手动抢令、恢复与入库',()=>{
  let g=fixture();
  clue(g.city(0));
  g.issueOrders(0,'investigate',['甲','乙'],{targetId:'boat',continueInquiry:true});
  assert.equal(g.city(0).generals[1].stamina,92);
  assert.equal(g.domesticDelegationPlans()[0].orders.length,0);
  g.endMonth();
  g=GameModel.restore(g.state);g.runAI=()=>{};
  const c=g.city(0);
  assert.equal(leads(c)[0].progress,45);
  validateDiscovery(c);
  setTracking(g,c,'pause');
  assert.equal(g.domesticDelegationPlans().length,0);
  setTracking(g,c,'resume');
  guest(c);
  g.action(0,'search','甲');
  assert.equal(g.domesticDelegationPlans()[0].orders.length,0);
  g.endMonth();
  assert.equal(leads(c)[0].progress,45);
  g.endMonth();
  assert.equal(leads(c)[0].progress,80);
  g.endMonth();
  assert.equal(c.items[0].found,true);
  assert.match(c.items[0].origin,/江夏追查/);
  assert.equal(c.tracking,undefined);
  assert.ok(!leads(c).some(l=>l.id==='boat'));
});

test('神器有独立乡野事件，传世不直取，线索失效返还主协办体力',()=>{
  const g=fixture(), c=g.city(0);
  c.items.push({id:'mount',name:'赤兔',found:false});
  assert.ok(searchReason(g,c,'treasure'));
  localLegend(g,c);localLegend(g,c);
  assert.equal(leads(c).length,1);
  g.issueOrders(0,'investigate',['甲','乙'],{targetId:'mount',continueInquiry:true});
  c.items[0].found=true;
  g.resolveOrders();
  assert.deepEqual(c.generals.slice(0,2).map(p=>p.stamina),[100,100]);
  assert.equal(c.tracking,undefined);
  c.items.push({id:'ancient',name:'古淀刀',found:false});
  g.roll=()=>0;
  assert.equal(investigateArea(g,c,c.generals[0]).detail.status,'lead');
  assert.equal(c.items[1].found,false);
});

test('访贤不泄露将来地点，伯乐不能绕过，达标不再随机拒绝',()=>{
  const g=fixture(), c=g.city(0);
  guest(c,'乙');
  g.state.arrivals=[{year:220,general:{name:'未来人',cityId:0}}];
  assert.equal(askInformant(g,'未来人'),'未来人尚未登场，请待来日再问。');
  g.roll=()=>0;
  investigateArea(g,c,c.generals[0],'talent');
  assert.throws(()=>g.action(0,'investigate','甲',{targetId:'guest'}),/须请乙/);
  c.inquiries[0].progress=80;
  g.action(0,'investigate','乙',{targetId:'guest'});
  g.roll=n=>n-1;
  g.resolveOrders();
  assert.equal(c.generals.at(-1).owner,'刘备');
  assert.equal(leads(c).length,0);
  c.searchMisses={talent:3};
  assert.throws(()=>validateDiscovery(c),/寻访/);
});

test('敌军优先高智追查，三个月达标后按适配度赏赐，玩家看不到敌方线索',()=>{
  const g=fixture(), c=g.city(1);
  delete g.runAI;
  g.expeditionTargets=()=>[];
  c.generals=g.city(0).generals.slice(0,2).reverse().map(p=>({...p,owner:c.owner,cityId:1,
    name:'敌'+p.name,id:'敌'+p.id,armsType:'水兵'}));
  g.state.goods=[{name:'走舸',type:'装备',speed:2,force:0,intelligence:0}];
  clue(c);
  for(let turn=1;turn<=3;turn++) {
    g.runAI([]);
    const investigator=g.orders.find(o=>o.type==='investigate');
    assert.equal(investigator.personId,'敌甲');
    assert.equal(investigator.owner,'曹操');
    assert.equal(g.treasureInvestigator(c),undefined);
    assert.deepEqual(g.resolveOrders(),[]);
    g.settleMonthlyAIGrowth();
    if(turn<3) assert.equal(leads(c)[0].progress,turn*35);
    g.state.orders=[];
  }
  assert.equal(c.items.length,0);
  assert.equal(c.generals.flatMap(p=>p.equipment).filter(i=>i.id==='boat').length,1);
  assert.equal(g.reports.length,0);
});

test('伯乐已失联才可请乡老引见，低魅力非太守不能主办，出仕仍需完成追查',()=>{
  const g=fixture(),city=g.city(0);
  guest(city,'亡者');
  g.roll=()=>0;
  investigateArea(g,city,city.generals[0],'talent');
  assert.match(askInformant(g,'访客'),/乡老/);
  const lead=leads(city)[0];
  city.generals[1].charisma=55;
  assert.throws(()=>g.action(0,'investigate','乙',{targetId:lead.id}),/乡老/);
  g.action(0,'investigate','甲',{targetId:lead.id});
  g.resolveOrders();
  assert.equal(lead.progress,20);
  assert.equal(city.generals.at(-1).status,'free');
  lead.progress=90;
  g.state.orders=[];
  g.action(0,'investigate','甲',{targetId:lead.id});
  g.resolveOrders();
  assert.equal(city.generals.at(-1).status,'active');
  assert.equal(leads(city).length,0);
});

test('未登场、在路上和在押的伯乐不能冒名替代，互为伯乐可解',()=>{
  const g=fixture(),city=g.city(0);
  guest(city,'高人');
  const target=city.generals.at(-1);
  g.roll=()=>0;
  investigateArea(g,city,city.generals[0],'talent');
  const issue=()=>g.action(0,'investigate','甲',{targetId:target.id});
  const person={...target,id:'ref',name:'高人',patron:'访客'};
  g.state.arrivals=[{general:person,year:218}];
  assert.throws(issue,/尚未登场/);
  g.state.arrivals=[];
  g.orders.push({type:'move',traveler:person});
  assert.throws(issue,/正在途中/);
  g.orders.pop();
  person.status='captive';
  city.generals.push(person);
  assert.throws(issue,/被俘/);
  person.status='free';
  assert.match(askInformant(g,'访客'),/相互推托/);
  issue();
  assert.equal(g.orders.length,1);
});
