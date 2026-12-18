import test from 'node:test';
import assert from 'node:assert/strict';
import {GameModel,battleFoodConsumption} from '../src/game/GameModel.js';
import {perspective} from '../src/game/RivalCouncil.js';
import {fieldPlan,rivalTargets,rulerStyle} from '../src/game/RivalStrategy.js';
import {conductDiplomacy,willingness} from '../src/game/DiplomacyAI.js';
import {adjust,advanceDiplomacy,canCombine,relation} from '../src/game/Treaties.js';
import {answerEnvoy,embassyOptions,sendEnvoy} from '../src/game/Diplomacy.js';
import {monthIndex} from '../src/game/Recovery.js';

function city(id,name,owner) {
  const generals=!owner?[]:[800,720,680,570].map((troops,i)=>({
    id:name+i,name:name+i,owner,cityId:id,status:'active',armsType:['骑兵','水军','步兵','弓兵'][i],troops,stamina:100,
    level:1,loyalty:90,experience:0,leadership:85,force:75,charisma:65,intelligence:85,politics:70,equipment:[]
  }));
  return {id,name,owner,governor:generals[0]?.name||'',generals,items:[],food:2000,money:700,troops:0,
    farming:2000,farmingLimit:2000,commerce:1000,commerceLimit:1000,disaster:80,
    population:100000,populationLimit:100000,loyalty:80};
}

// Two distinct approaches to 濮阳, one alternate road to the same power,
// a vacant city and an isolated observer with no route into the coalition.
function roads(g) {
  const edges=[[6,0],[6,3],[7,0],[6,7],[6,9]];
  g.adjacent=c=>edges.filter(edge=>edge.includes(c.id)).map(edge=>g.city(edge.find(id=>id!==c.id)));
  return g;
}

function world(player='孟获') {
  const names=['濮阳','洛阳','长安','北平','许昌','小沛','徐州','南皮','云南','下邳'];
  const cities=names.map((name,id)=>city(id,name,id<6?'曹操':['刘备','孙权','孟获',null][id-6]));
  const game=GameModel.restore({ruleset:'baye2',version:8,year:208,month:1,scenarioId:2,
    player,goods:[],cities,itemSystemInitialized:true,messages:[]});
  return roads(game);
}
function advance(game) {
  game.state.orders=[];
  game.state.month++;
  advanceDiplomacy(game,[]);
}
function pact(g) {
  conductDiplomacy(g);
  advance(g);
  conductDiplomacy(g);
}

test('抗强按实际城数选敌，玩家或电脑称雄均先预警，隔月再签约，旁观方不参战',()=>{
  for(const player of ['曹操','孟获']) {
    const g=world(player), events=[];
    conductDiplomacy(g,events);
    const d=g.state.diplomacy;
    assert.equal(d.warnings.length,1);
    const w=d.warnings[0];
    assert.equal(w.target,'曹操');
    assert.deepEqual(new Set([w.a,w.b]),new Set(['刘备','孙权']));
    assert.equal(d.treaties.length,0);
    assert.equal(g.orders.length,0);
    assert.match(events.at(0).text,/制衡曹操/);
    const copy=roads(GameModel.restore(g.state));
    advance(copy);
    conductDiplomacy(copy);
    assert.equal(canCombine(copy,'刘备','孙权','曹操'),true);
    assert.equal(copy.state.diplomacy.warnings.length,0);
    assert.equal(copy.orders.length,1);
    const [order]=copy.orders;
    assert.equal(order.ai,true);
    assert.equal(copy.city(order.cityId).money,680);
    const envoy=copy.generals(order.cityId).find(p=>p.id===order.personId);
    assert.equal(envoy.stamina,100-copy.rules.surrender.stamina);
    assert.equal(copy.orderFor(envoy.id),order);
    assert.deepEqual(roads(GameModel.restore(copy.state)).state.diplomacy,copy.state.diplomacy);
  }
});

test('预警留出破局时间，议和、道路中断及并列强国都阻止组建讨伐军',()=>{
  const g=world('曹操');
  conductDiplomacy(g);
  const option=embassyOptions(g,g.city(0),'刘备').find(o=>o.kind==='truce');
  assert.equal(option.reason,'');
  sendEnvoy(g,g.city(0),'刘备',option.key);
  assert.equal(g.state.diplomacy.warnings.length,0);
  advance(g);
  conductDiplomacy(g);
  assert.equal(canCombine(g,'刘备','孙权','曹操'),false);
  const isolated=world();
  conductDiplomacy(isolated);
  isolated.adjacent=()=>[];
  advance(isolated);
  conductDiplomacy(isolated);
  assert.equal(isolated.state.diplomacy.treaties.length,0);
  const tied=world();
  for(let i=0;i<5;i++) tied.cities.push(city(10+i,'蜀'+i,'孟获'));
  conductDiplomacy(tied);
  assert.equal(tied.state.diplomacy.warnings.length,0);
});

test('AI 不能代玩家入盟，来使可读档后答复，不答复也不会马上重送',()=>{
  const g=world('刘备');
  pact(g);
  const d=g.state.diplomacy;
  assert.equal(d.inbox.length,1);
  const letter=d.inbox[0];
  assert.equal(letter.from,'孙权');
  assert.equal(letter.kind,'campaign');
  assert.equal(letter.target,'曹操');
  assert.equal(d.treaties.length,0);
  const restored=roads(GameModel.restore(g.state));
  answerEnvoy(restored,letter.id,true);
  assert.equal(canCombine(restored,'孙权','刘备','曹操'),true);
  for(let i=0;i<6;i++) {
    advance(g);
    conductDiplomacy(g);
  }
  assert.equal(d.inbox.length,0);
  assert.equal(d.history.filter(h=>h.kind==='envoy').length,1);
});

test('外交意愿只看公开态势、信义和君主偏好，不依赖敌方库存、兵力、命令或随机流',()=>{
  const g=world('刘备');
  const offer={from:'刘备',to:'孙权',kind:'campaign',target:'曹操'};
  const initial=structuredClone(g.state);
  const answer=willingness(g,offer);
  assert.equal(answer.accept,true);
  assert.deepEqual(g.state,initial);
  g.city(0).generals[0].troops=3500;
  g.city(6).food=0;
  g.city(6).money=0;
  g.state.orders.push({type:'battle',owner:g.player,cityId:6,targetId:0});
  assert.deepEqual(willingness(g,offer),answer);
  adjust(g,'刘备','孙权',30,-45);
  assert.equal(willingness(g,offer).accept,false);
  assert.equal(willingness(g,{...offer,to:'孟获'}).accept,false);
  assert.ok(rulerStyle('吕布').pace>rulerStyle('司马懿').pace);
  assert.ok(rulerStyle('刘备').envoy>rulerStyle('董卓').envoy);
});

test('盟友夹攻优先同一敌城，主攻命令尚未公开也能会师，过期后重新择路',()=>{
  const g=world('刘备'), city=g.city(6);
  const plan=()=>fieldPlan(perspective(g,'刘备'),city,battleFoodConsumption,10);
  assert.equal(plan().target.id,9);
  pact(g);
  answerEnvoy(g,g.state.diplomacy.inbox[0].id,true);
  const allied=plan();
  assert.equal(allied.target.id,0);
  assert.equal(allied.pincer,true);
  assert.equal(allied.reason,'盟军夹击');
  assert.ok(allied.pace>rulerStyle('刘备').pace);
  assert.ok(allied.remaining>0 && allied.food<=city.food);
  const ag=perspective(g,'孙权');
  const before=rivalTargets(ag,g.city(7)).map(r=>r.score);
  g.queueExpedition(6,0,[city.generals[0].id]);
  assert.deepEqual(rivalTargets(ag,g.city(7)).map(r=>r.score),before);
  for(let i=0;i<4;i++) advance(g);
  assert.equal(plan().target.id,9);
  assert.equal(canCombine(g,'孙权','刘备','曹操'),false);
});

test('南皮出双渡优先水军，麦道优先骑兵，有效侦察改变兵种选择，过期即重评',()=>{
  const g=world(), c=g.city(7), view=perspective(g,'孙权');
  g.adjacent=city=>city.id===7?[g.city(0)]:[c];
  const plan=()=>fieldPlan(view,c,battleFoodConsumption,1);
  assert.equal(plan().ground,'river');
  assert.equal(plan().party[0].armsType,'水军');
  c.name='濮阳';
  g.city(0).name='徐州';
  assert.equal(plan().ground,'plain');
  assert.equal(plan().party[0].armsType,'骑兵');
  c.recon={ruler:c.owner,target:0,month:monthIndex(view.state),troops:200,enemy:'曹操',arms:['弓兵']};
  assert.equal(plan().party[0].armsType,'步兵');
  view.state.month+=3;
  assert.equal(plan().party[0].armsType,'骑兵');
});

test('短粮盟友发信求援，玩家未答应前不会动用粮仓，交割后遵守互援间隔',()=>{
  const g=world('刘备');
  const now=monthIndex(g.state);
  g.state.diplomacy.treaties.push({kind:'alliance',a:'孙权',b:'刘备',target:'曹操',until:now+8,campaignUntil:now+4});
  g.city(7).food=30;
  const initial=g.city(6).food;
  conductDiplomacy(g);
  const [p]=g.state.diplomacy.inbox;
  assert.equal(p.kind,'request');
  assert.equal(p.resource,'food');
  assert.equal(g.city(6).food,initial);
  answerEnvoy(g,p.id,true);
  assert.equal(g.city(6).food,initial-100);
  assert.equal(g.city(7).food,130);
  assert.equal(relation(g,'刘备','孙权').aidRetry,now+3);
  advance(g);
  conductDiplomacy(g);
  assert.equal(g.state.diplomacy.inbox.length,0);
});

test('限期合讨优先于寻宝，真正扣侦察经费、出征粮和体力，城中留守且不会重复派将',()=>{
  const g=world('刘备');
  pact(g);
  answerEnvoy(g,g.state.diplomacy.inbox[0].id,true);
  advance(g);
  for(const city of g.cities) city.acted=city.id!==7;
  const source=g.city(7), foe=g.city(0);
  for(const p of foe.generals) p.troops=200;
  source.items.push({id:'find',name:'走舸',found:false});
  source.inquiries=[{id:'find',name:'走舸',owner:'孙权',kind:'treasure',progress:0}];
  const stamina=new Map(g.generals(source.id).map(p=>[p.id,p.stamina]));
  g.roll=()=>0;
  let council;
  g.onCouncil=result=>{if(result.cityId===7)council=result;};
  g.runAI([]);
  assert.equal(council.decision,'盟军夹击');
  const march=council.orders.find(o=>o.type==='battle');
  assert.equal(march.targetId,foe.id);
  assert.equal(march.prepaid,true);
  assert.equal(source.food,council.start.food-march.cargo.food);
  assert.ok(council.start.money-source.money>=g.rules.scout.money);
  assert.equal(council.orders.find(o=>o.type==='scout').targetId,foe.id);
  const ids=council.orders.flatMap(o=>o.personIds||[o.personId]);
  assert.equal(new Set(ids).size,ids.length);
  assert.ok(g.battleDefenders(source).length>0);
  for(const id of march.personIds)
    assert.equal(g.generals(source.id).find(p=>p.id===id).stamina,stamina.get(id)-g.rules.battle.stamina);
});

test('未邀不窥探，明确邀军后只计公开的那一队，盟友仍须付侦察费、备粮、留守',()=>{
  function command(invited) {
    const g=world('刘备');
    pact(g);
    answerEnvoy(g,g.state.diplomacy.inbox[0].id,true);
    advance(g);
    const source=g.city(7), target=g.city(0);
    for(const c of g.cities) if(c.owner!==g.player && c!==source) c.acted=true;
    source.recon={ruler:'孙权',month:monthIndex(g.state),enemy:'曹操',target:0,
      troops:g.totalTroops(target),arms:['骑兵','水军','步兵','弓兵']};
    const lead=g.queueExpedition(6,0,[g.city(6).generals[0].id],{invited});
    g.roll=()=>99;
    return {g,lead,source};
  }
  const secret=command();
  const plan=({g,source})=>fieldPlan(perspective(g,'孙权'),source,battleFoodConsumption,10);
  secret.g.expeditionAttackers=()=>assert.fail('不得读取未公开的军令');
  assert.equal(plan(secret).blocked,'增兵再议');
  const open=command('孙权');
  const {g,source}=open;
  const response=plan(open);
  assert.equal(response.support,800);
  assert.equal(response.reason,'应邀合围');
  assert.equal(response.pace,100);
  const money=source.money,food=source.food;
  source.food=1;
  assert.match(plan(open).blocked,/军粮/);
  source.food=food;
  g.runAI([]);
  const marches=g.orders.filter(o=>o.type==='battle' && o.targetId===0);
  assert.deepEqual(marches.map(o=>o.owner),['刘备','孙权']);
  assert.ok(!marches[1].invited);
  assert.ok(source.money<=money-g.rules.scout.money);
  assert.equal(source.food,food-marches[1].cargo.food);
  assert.ok(g.battleDefenders(source).length);
  assert.equal(rivalTargets(perspective(g,'孙权'),source).some(r=>r.target.id===0),false);
});

test('两支电脑盟军同月首路发请，后路只应邀一次，不用玩家下令',()=>{
  const g=world('孟获');
  pact(g);
  advance(g);
  for(const c of g.cities) if(![6,7].includes(c.id)) c.acted=true;
  for(const p of g.city(0).generals) p.troops=400;
  g.roll=()=>0;
  const decisions=[];
  g.onCouncil=({decision})=>decisions.push(decision);
  g.runAI([]);
  const columns=g.orders.filter(o=>o.type==='battle' && o.targetId===0);
  assert.deepEqual(columns.map(o=>o.owner),['刘备','孙权']);
  assert.equal(columns[0].invited,'孙权');
  assert.equal(columns[1].invited,undefined);
  assert.deepEqual(decisions,['盟军夹击','应邀合围']);
});

test('使者占用本城主将时，出征队保留真正可侦察的将领',()=>{
  const g=world();
  const city=g.city(7);
  city.generals[0].troops=3000;
  g.orders.push({type:'出使',personId:city.generals[0].id,owner:city.owner,cityId:7,resolved:true});
  g.adjacent=c=>c.id===7?[g.city(0)]:[city];
  const plan=fieldPlan(perspective(g,'孙权'),city,battleFoodConsumption,10);
  assert.equal(plan.scout.id,city.generals[3].id);
  assert.equal(plan.strength,1400);
  assert.equal(plan.remaining,3570);
  assert.ok(!plan.party.includes(plan.scout));
});

test('六城领先时入门暂缓合讨，挑战可在首阶段制衡，双方都不能越过预警直接开战',()=>{
  for(const difficulty of ['novice','standard','veteran','expert']){
    const g=world('曹操');
    g.state.difficulty=difficulty;
    g.state.diplomacy.stage=0;
    conductDiplomacy(g);
    assert.equal(g.state.diplomacy.warnings.length,difficulty==='expert'?1:0);
    assert.ok(!g.state.diplomacy.treaties.some(t=>t.target==='曹操'));
    const late=world('曹操');
    late.state.difficulty=difficulty;
    conductDiplomacy(late);
    assert.equal(late.state.diplomacy.warnings.length,difficulty==='novice'?0:1);
  }
});
