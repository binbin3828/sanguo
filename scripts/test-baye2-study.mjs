import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {commandOf,prepareOfficer,train,trainingBonus,masteryOf} from '../src/game/Cultivation.js';
import {officers} from '../src/game/OfficerDefinitions.js';
import {recommend,studyRoster,studyBatch,studyPreview,studyOfficer,studyRivals,studyLock,validateStudies,bulkEligible,missingStudies} from '../src/game/OfficerStudy.js';
import {branchMultiplier,normalAttackDamage,battleTroopCapacity} from '../src/game/BattleCore.js';
import {rankOfficerOrder} from '../src/game/OfficerRosterOrder.js';
import {potentialOf,tacticCost} from '../src/game/Cultivation.js';
import {inquiryGain,followLead,checkLead} from '../src/game/Discovery.js';
import {BATTLE_SKILLS,skillError,availableSkills} from '../src/game/BattleCore.js';
import {makeField} from '../src/game/Formations.js';
import {promoteArmy} from '../src/game/ArmyBranches.js';
import {bestSkill} from '../src/game/BattleActionScores.js';
import {studyDraft,editStudyDraft} from '../src/jade/officerStudy.js';

function fixture(){
  const game=Object.create(GameModel.prototype);
  const cities=[['赵云','孙乾','张飞'],['刘备','关羽','周仓'],['曹操','郭嘉','于禁']].map((names,id)=>{
    const owner=id===2?'曹操':'刘备';
    const generals=names.map(name=>prepareOfficer({name,id:name,owner,status:'active',cityId:id,
      armsType:'骑兵',equipment:[],level:15,experience:36,stamina:85,troops:1600,loyalty:86}));
    return {id,name:['江夏','襄阳','濮阳'][id],owner,generals,troops:330,money:2000,items:[],food:4000};
  });
  game.state={ruleset:'baye2',player:'刘备',year:208,month:1,orders:[],goods:[],cities,messages:[]};
  const [g,s,z]=cities[0].generals;
  const choose=changes=>studyOfficer(game,0,g.id,changes);
  const deploy=(person=g)=>game.battleUnits([person],'player',[{x:2,y:2}],'刘备')[0];
  return {game,city:cities[0],g,s,z,choose,deploy};
}

test('全部人物的立志和精修推荐确定，与装备和临时加成无关',()=>{
  const {game}=fixture();
  const covered=new Set();
  for(const name of Object.keys(officers)){
    const g=prepareOfficer({name,level:15,status:'active',owner:'刘备',troops:1500,equipment:[]});
    const initial=JSON.stringify(g);
    const recommended=recommend(g);
    const plan=studyPreview(game,g,recommended);
    assert.equal(plan.changes.length,2);
    assert.equal(plan.returned,0);
    assert.equal(JSON.stringify(g),initial);
    assert.deepEqual(recommend({...g,equipment:[{name:'青虹剑'}]}),recommended);
    covered.add(recommended.mastery);
    validateStudies(game.state,{...g,studies:plan.studies});
  }
  assert.equal(covered.size,5);
  const xun=prepareOfficer({name:'荀彧'});
  assert.equal(recommend(xun).mastery,'harvest');
  assert.equal(recommend({...xun,path:'strategy',trainedMonth:1}).mastery,'insight');
  assert.equal(recommend(prepareOfficer({name:'孙乾'})).mastery,'eloquence');
  assert.equal(recommend(prepareOfficer({name:'曹仁'})).mastery,'bastion');
});

test('等级、接令、异城、战斗和月末结算不能被手选绕开',()=>{
  const {game,g,choose}=fixture();
  g.level=4;
  assert.throws(()=>choose({foundation:'strategy'}),/5 级/);
  g.level=5;
  assert.throws(()=>choose({foundation:'command',mastery:'drive'}),/15 级/);
  assert.equal(g.studies,undefined);
  assert.throws(()=>choose({foundation:'toString'}),/项目/);
  assert.throws(()=>studyOfficer(game,2,'曹操',{foundation:'command'}),/本城/);
  game.state.orders=[{personIds:[g.id],type:'battle'}];
  assert.throws(()=>choose({foundation:'strategy'}),/接令/);
  game.state.orders=[];
  for(const field of ['pendingMonth','winner','battle','rivalBattle','succession']){
    game.state[field]={};
    assert.throws(()=>choose({foundation:'strategy'}),/当前/);
    delete game.state[field];
  }
  choose({foundation:'command'});
  assert.ok(studyLock(game,g,'foundation'));
  assert.throws(()=>choose({foundation:'vanguard'}),/本月/);
  g.level=15;
  choose({mastery:'insight'});
  assert.equal(masteryOf(g),'insight');
  assert.throws(()=>choose({mastery:'insight'}),/新的/);
});

test('战术流派不改属性，改立志退兵且不刷新任何资源',()=>{
  const {game,city,g,choose,deploy}=fixture();
  const max=game.maxTroops(g),base=commandOf(g),mp=deploy().maxMp;
  const state=JSON.stringify(game.state);
  const preview=studyPreview(game,g,{foundation:'command',mastery:'insight'});
  assert.equal(preview.after.带兵上限,max+36);
  assert.equal(preview.after.计谋点,mp+8);
  assert.equal(JSON.stringify(game.state),state);
  choose({foundation:'command',mastery:'insight'});
  assert.equal(deploy().mp,mp+8);
  train(game,0,g.id,'command');
  assert.equal(commandOf(g),base+3);
  assert.equal(game.maxTroops(g),max+36);
  g.troops=max+36;
  game.state.month++;
  assert.equal(studyPreview(game,g,{foundation:'strategy'}).returned,36);
  choose({foundation:'strategy',mastery:'harvest'});
  assert.equal(trainingBonus(g,'strategy'),3);
  assert.equal(city.troops,366);
  train(game,0,g.id,'vanguard');
  assert.equal(g.troops,max);
  assert.equal(city.troops,366);
  assert.equal(battleTroopCapacity(deploy()),max);
  assert.deepEqual([g.experience,g.stamina,g.loyalty,city.money,city.food],[36,85,86,2000,4000]);
  assert.equal(game.orders.length,0);
  assert.equal(game.promotionStats(g,16).intelligence,game.intelligence(g));
});

test('跨城补选只补空缺，重点、已接令、俘虏与未达等级者不入批量名单',()=>{
  const {game,g,s,z}=fixture();
  g.focus=true;
  s.level=5;
  z.level=4;
  game.state.orders.push({type:'search',personId:'周仓'});
  game.city(1).generals[1].status='captive';
  studyOfficer(game,1,'刘备',{foundation:'strategy'});
  const roster=studyRoster(game);
  assert.deepEqual(roster.map(row=>row.g.name),['赵云','刘备','孙乾','周仓']);
  const selected=roster.filter(bulkEligible).map(row=>row.token);
  assert.throws(()=>studyBatch(game,[...selected,roster[0].token]),/名册/);
  assert.equal(s.studies,undefined);
  studyBatch(game,selected);
  const ruler=game.city(1).generals[0];
  assert.equal(ruler.studies.foundation.id,'strategy');
  assert.equal(masteryOf(ruler),'insight');
  assert.deepEqual(Object.keys(s.studies),['foundation']);
  assert.equal(g.studies,undefined);
  assert.throws(()=>studyBatch(game,selected),/名册/);
  assert.equal(studyRoster(game).filter(bulkEligible).length,0);
});

test('过期、重复或中途转为重点的整批申请不做部分写入',()=>{
  const {game,g}=fixture();
  const selected=studyRoster(game).map(r=>r.token);
  assert.throws(()=>studyBatch(game,[...selected,selected[0]]),/名册/);
  g.focus=true;
  assert.throws(()=>studyBatch(game,selected),/名册/);
  g.focus=false;
  game.state.month++;
  assert.throws(()=>studyBatch(game,selected),/名册/);
  assert.ok(game.ownedCities().every(c=>c.generals.every(p=>!p.studies)));
});

test('兴业进入开发排序与实际开发，雄辩影响外交和招降',()=>{
  const {game,city,g,s,z,choose}=fixture();
  g.intelligence=79;s.intelligence=80;z.intelligence=50;
  assert.equal(rankOfficerOrder(game,{cityId:0,type:'farm'}).ranked[0].general,s);
  const gain=game.developmentGain(g,5);
  choose({mastery:'harvest'});
  assert.equal(game.intelligence(g),79);
  assert.equal(game.developmentGain(g,5),Math.floor(gain*1.2));
  for(const type of ['farm','trade'])assert.equal(rankOfficerOrder(game,{cityId:0,type}).ranked[0].general,g);
  const captive={...z,status:'captive',owner:null,loyalty:80,intelligence:85,formerOwner:'曹操',character:1};
  city.generals.push(captive);
  const initial=[game.persuasion(g),game.diplomacyThreshold(g,captive,'canvass'),game.surrenderChance(g,captive)];
  game.state.month++;
  choose({mastery:'eloquence'});
  assert.equal(game.persuasion(g),initial[0]+8);
  assert.equal(game.diplomacyThreshold(g,captive,'canvass'),initial[1]+8);
  assert.equal(game.surrenderChance(g,captive),initial[2]+4);
  assert.equal(game.developmentGain(g,5),gain);
});

test('破锋与背水遵守距离和半兵阈值，预览直接反映叠加效果',()=>{
  const {game,g,s,choose,deploy}=fixture();
  choose({mastery:'drive'});
  studyOfficer(game,0,s.id,{mastery:'bastion'});
  const a=deploy(g),d={...deploy(s),x:3,id:'enemy-0',side:'enemy'};
  const b={units:[a,d],map:{tiles:Array.from({length:6},()=>Array(6).fill('plain'))}};
  game.state.battle=b;
  d.troops=Math.floor(battleTroopCapacity(d)/2)+1;
  assert.equal(branchMultiplier(b,a,d),1);
  a.moved=true;a.moveDistance=1;d.troops--;
  assert.equal(branchMultiplier(b,a,d),.82);
  a.moveDistance=2;
  assert.equal(branchMultiplier(b,a,d),1.12*.82);
  const p=game.battleStrikePreview(a,d);
  assert.equal(p.note,'破锋 · 背水');
  assert.equal(p.losses,normalAttackDamage(b,a,d));
});

test('诸侯按同一规则补选，侦察锁定实际统率和兵种，下一月不覆盖',()=>{
  const {game,g,city}=fixture();
  promoteArmy(game,0,g.id,'scout');
  studyRivals(game,city);
  assert.equal(g.studies,undefined);
  game.state.player='曹操';
  train(game,2,'郭嘉','civil');
  game.state.pendingMonth={};
  studyRivals(game,city);
  assert.deepEqual(missingStudies(g),[]);
  const info=game.recordCityIntel(city).defenders.find(p=>p.id===g.id);
  assert.equal(info.branch,'scout');
  assert.equal(game.maxTroops(info),game.maxTroops(g));
  assert.equal(game.force(info),game.force(g));
  const before=structuredClone(g.studies);
  game.state.month++;
  studyRivals(game,city);
  assert.deepEqual(g.studies,before);
});

test('损坏、篡改、未来月份与提前解锁的修习记录不能入档',()=>{
  const {game,g,choose}=fixture();
  choose({foundation:'command',mastery:'bastion'});
  validateStudies(game.state,g);
  for(const bad of [{level:14},{path:'unknown'},{mastery:'drive'},{studies:null},{studies:[]},{studies:{}},
    {studies:{mastery:{id:'missing',month:1}}},{studies:{foundation:{id:'envoy',month:59999}}},
    {studies:{cheat:{id:'drive',month:1}}}])assert.throws(()=>validateStudies(game.state,{...g,...bad}),/损坏/);
});

test('培养草案随亲选方向更新，仅联动未触碰的推荐项，取消或返回不写入武将',()=>{
  const {game,g,s}=fixture();
  g.level=25;
  const before=structuredClone(game.state);
  const draft=studyDraft(game,g,0,'academy');
  const tap=(key,id)=>editStudyDraft(game,g,draft,key,id);
  assert.deepEqual(draft.choices,{foundation:'vanguard',mastery:'drive',potential:'initiative'});
  tap('foundation','command');
  assert.deepEqual(draft.choices,{foundation:'command',mastery:'bastion',potential:'bulwark'});
  tap('mastery','insight');
  assert.equal(draft.choices.potential,'frugal');
  tap('potential','detect');
  tap('foundation','strategy');
  tap('mastery','harvest');
  assert.deepEqual(draft.choices,{foundation:'strategy',mastery:'harvest',potential:'detect'});
  tap('potential','detect');
  tap('mastery','drive');
  assert.deepEqual(draft.choices,{foundation:'strategy',mastery:'drive'});
  assert.deepEqual(game.state,before);
  assert.equal(studyDraft(game,s,0,'general').choices.mastery,'eloquence');
});

test('亲选不补空格，原有精修不联动改写，本月锁定与未解锁不接受输入',()=>{
  const {game,g,choose}=fixture();
  g.focus=true;
  const focus=studyDraft(game,g,0,'general');
  editStudyDraft(game,g,focus,'foundation','command');
  assert.deepEqual(focus.choices,{foundation:'command'});
  assert.throws(()=>editStudyDraft(game,g,focus,'potential','bulwark'),/25 级/);
  g.level=25;g.focus=false;
  choose({mastery:'bastion'});
  const draft=studyDraft(game,g,0,'general');
  assert.throws(()=>editStudyDraft(game,g,draft,'mastery','drive'),/本月已选/);
  editStudyDraft(game,g,draft,'foundation','strategy');
  assert.deepEqual(draft.choices,{foundation:'strategy',mastery:'bastion',potential:'bulwark'});
  game.state.month++;
  editStudyDraft(game,g,draft,'mastery','drive');
  assert.equal(draft.choices.potential,'initiative');
  const {before,after}=studyPreview(game,g,draft.choices);
  assert.deepEqual([before.背水普攻减伤,after.背水普攻减伤,before.破锋普攻增伤,after.破锋普攻增伤],['18%','0%','0%','12%']);
  editStudyDraft(game,g,draft,'mastery','drive');
  assert.equal(draft.choices.mastery,'bastion');
  assert.equal(draft.choices.potential,'bulwark');
});

test('339 将满级可任选突破，所有推荐都有使用者，重点将不自动选',()=>{
  const {game,g,choose}=fixture();
  const kinds=new Set();
  for(const name of Object.keys(officers)){
    const officer=prepareOfficer({name,level:25,status:'active',owner:'刘备',troops:1000,equipment:[]});
    const plan=studyPreview(game,officer,recommend(officer));
    assert.equal(plan.changes.length,3);
    assert.equal(plan.returned,0);
    kinds.add(plan.studies.potential.id);
    validateStudies(game.state,{...officer,studies:plan.studies});
  }
  assert.equal(kinds.size,5);
  g.level=24;
  assert.throws(()=>choose({potential:'frugal'}),/25 级/);
  g.level=25;
  g.focus=true;
  const row=studyRoster(game).find(r=>r.g===g);
  assert.ok(!bulkEligible(row));
  assert.throws(()=>studyBatch(game,[row.token]),/名册/);
  choose({potential:'frugal'});
  assert.throws(()=>choose({potential:'initiative'}),/本月/);
  assert.equal(potentialOf(g),'frugal');
  assert.throws(()=>validateStudies(game.state,{...g,level:24}),/损坏/);
  assert.throws(()=>validateStudies(game.state,{...g,potential:'initiative'}),/损坏/);
  assert.throws(()=>validateStudies(game.state,{...g,studies:{potential:{id:'drive',month:1}}}),/损坏/);
  game.state.month++;
  game.state.orders.push({type:'search',personId:g.id});
  assert.throws(()=>choose({potential:'initiative'}),/接令/);
  game.state.orders[0]={type:'farm',personId:g.id,resolved:true};
  assert.throws(()=>choose({potential:'initiative'}),/接令/);
});

test('先声仅开战时生效，改选不会叠加，敌方补选尊重已有精修',()=>{
  const {game,g,choose,deploy}=fixture();
  g.level=25;
  assert.equal(deploy().resolve,28);
  choose({mastery:'bastion',potential:'initiative'});
  const u=deploy();
  assert.equal(u.resolve,52);
  assert.equal(u.mastery,'bastion');
  game.state.month++;
  choose({potential:'bulwark'});
  assert.equal(deploy().resolve,28);
  assert.equal(u.resolve,52);
  assert.equal(game.orders.length,0);
  const rival=game.city(2),v=rival.generals[0];
  v.level=25;
  v.studies={mastery:{id:'eloquence',month:1}};
  studyRivals(game,rival);
  assert.equal(potentialOf(v),'detect');
  assert.equal(masteryOf(v),'eloquence');
});

test('孤垒仅在四邻无存活友军时减免普攻，预览标签与伤害一致',()=>{
  const {game,g,s,choose,deploy}=fixture();
  g.level=25;
  choose({potential:'bulwark'});
  const u=deploy(),v={...deploy(s),side:'enemy',id:'enemy-0',x:3};
  const ally={...deploy(s),id:'player-1',x:1,y:1};
  const b={units:[u,v,ally],map:{tiles:Array.from({length:6},()=>Array(6).fill('plain'))}};
  game.state.battle=b;
  const p=game.battleStrikePreview(v,u);
  assert.equal(branchMultiplier(b,v,u),.8);
  assert.equal(p.losses,normalAttackDamage(b,v,u));
  assert.match(p.note,/孤垒/);
  ally.y=2;
  assert.equal(branchMultiplier(b,v,u),1);
  ally.troops=0;
  assert.equal(branchMultiplier(b,v,u),.8);
  assert.equal(branchMultiplier(b,u,v),1);
});

test('巧算施放门槛、预览、反制和白羽扇返还都按实际费用',()=>{
  for(const outcome of ['counter','success']){
    const {game,g,s,choose,deploy}=fixture();
    g.level=25;
    g.armsType='步兵';
    choose({potential:'frugal'});
    const u={...deploy(),mp:11,equipmentNames:['白羽扇']};
    const enemy={...deploy(s),side:'enemy',name:'司马懿',id:'enemy-0',x:3};
    const b={units:[u,enemy],weather:'晴',map:{tiles:Array.from({length:6},()=>Array(6).fill('plain'))},
      mode:'attack',turn:1,log:[],supplies:{player:500,enemy:500}};
    game.state.battle=b;
    if(outcome==='counter')b.formations=[makeField('hawkWatch',enemy,enemy)];
    assert.match(skillError(b,u,'fire',enemy),/不足/);
    assert.equal(tacticCost(u,{cost:2}),2);
    assert.equal(tacticCost(u,{cost:4}),3);
    assert.equal(tacticCost(u,BATTLE_SKILLS.dragonPass),0);
    assert.equal(BATTLE_SKILLS.fire.cost,15);
    u.mp=12;
    assert.equal(availableSkills(b,u).find(s=>s.id==='fire').cost,12);
    const plan=game.battleStrikePreview(u,enemy,'fire');
    assert.equal(plan.cost,12);
    if(outcome==='counter')assert.match(plan.note,/消耗 12/);
    game.battleSkillForSide(u.id,'fire',enemy.id,u.side,()=>assert.fail('不应抽取命中率'));
    assert.equal(u.mp,outcome==='success'?2:0);
    assert.equal(u.acted,true);
    assert.equal(enemy.troops,outcome==='success'?1600-plan.losses:1600);
  }
});

test('孙子兵法与巧算叠加，白羽扇只在成功后返还，敌我共用结算', () => {
  for (const side of ['player', 'enemy']) for (const outcome of ['counter', 'success']) {
    const {game,g,s,choose,deploy} = fixture();
    g.level = 25;
    g.armsType = '步兵';
    choose({potential:'frugal'});
    g.equipment = [{id:'sun',name:'孙子兵法'},{id:'fan',name:'白羽扇'}];
    const otherSide = side === 'player' ? 'enemy' : 'player';
    const unit = {...deploy(),side,id:side+'-0',mp:9};
    const target = {...deploy(s),side:otherSide,id:otherSide+'-0',name:'司马懿',x:3};
    const map = {tiles:Array.from({length:6},()=>Array(6).fill('plain')),objective:{x:5,y:5}};
    const battle = {units:[unit,target],map,weather:'晴',mode:'attack',turn:1,log:[],supplies:{player:500,enemy:500}};
    game.state.battle = battle;
    if (outcome === 'counter') battle.formations = [makeField('hawkWatch',target,target)];

    assert.equal(tacticCost(g,BATTLE_SKILLS.fire),10);
    assert.equal(tacticCost(unit,{cost:7}),3);
    assert.equal(tacticCost(unit,BATTLE_SKILLS.dragonPass),0);
    assert.match(skillError(battle,unit,'fire',target),/不足/);
    unit.mp = 10;
    const preview = game.battleStrikePreview(unit,target,'fire');
    assert.equal(preview.cost,10);
    assert.equal(preview.refund,outcome === 'counter' ? 0 : 2);
    if (outcome === 'counter') assert.match(preview.note,/消耗 10/);
    else assert.equal(bestSkill(battle,unit)?.skillId,'fire');
    game.battleSkillForSide(unit.id,'fire',target.id,side,()=>assert.fail('不应抽取命中率'));
    assert.equal(unit.mp,outcome === 'success' ? 2 : 0);
    assert.equal(unit.acted,true);
    assert.equal(target.troops,outcome === 'success' ? 1600-preview.losses : 1600);
    assert.ok(battle.log.some(event => /孙子兵法节省 2/.test(event.text)));
    assert.equal(battle.log.some(event => /白羽扇返还 2/.test(event.text)),outcome === 'success');
  }
});

test('三略在攻守入场时只加一次，与先声叠加并保留读档战意', () => {
  for (const mode of ['attack', 'defend']) {
    const {game,city,g,s,choose,deploy} = fixture();
    Object.assign(game.state,{version:8,scenarioId:2});
    g.level = 25;
    choose({potential:'initiative'});
    g.equipment.push({id:'strategies-player',name:'三略'});
    s.level = 11;
    s.equipment.push({id:'strategies-unlearned',name:'三略'});
    assert.equal(deploy(s).resolve,undefined);
    const rival = game.city(2);
    const officer = rival.generals[0];
    officer.equipment.push({id:'strategies-enemy',name:'三略'});
    if (mode === 'attack') game.openAttackBattle(city,rival,[g,s],800,0);
    else {
      game.startDefenseBattle(rival,city,[officer],800);
      game.deployDefenders([g.id,s.id]);
    }
    const actor = game.battle.units.find(unit => unit.personId === g.id);
    const enemy = game.battle.units.find(unit => unit.personId === officer.id);
    assert.equal(actor.resolve,64);
    assert.equal(enemy.resolve,40);
    const openingLogs = () => game.battle.log.filter(event => /三略出战/.test(event.text));
    assert.equal(openingLogs().length,2);
    assert.ok(openingLogs().every(event => /\+12/.test(event.text)));
    actor.resolve = 31;
    const restored = GameModel.restore(game.state);
    assert.equal(restored.battle.units.find(unit => unit.id === actor.id).resolve,31);
    assert.deepEqual(restored.battle.log,game.battle.log);
    delete actor.resolve;
    assert.equal(GameModel.restore(game.state).battle.units.find(unit => unit.id === actor.id).resolve,52);
  }
});

test('惠民只在实际开发时生效，开垦招商共享上限，跳过不收钱',()=>{
  for(const [type,field] of [['farm','farming'],['trade','commerce']]){
    const {game,g,choose,city}=fixture();
    g.level=25;
    choose({potential:'benevolent'});
    Object.assign(city,{loyalty:99,[field]:90,[field+'Limit']:100});
    game.state.reports=[];
    game.roll=()=>0;
    assert.match(game.rankedGenerals(0,type).find(r=>r.general===g).reason,/惠民 \+1/);
    const order=game.action(0,type,g.id);
    assert.match(order.result,/惠民使民忠增加 1/);
    assert.equal(city.loyalty,100);
    assert.equal(city[field],100);
    city.loyalty=20;
    game.state.orders=[];
    const gold=city.money;
    assert.throws(()=>game.action(0,type,g.id),/已达上限/);
    assert.equal(city.money,gold);
    city[field]=99;
    const batch=game.issueOrders(0,type,['孙乾',g.id]);
    assert.equal(batch[1].resultDetail.status,'skipped');
    assert.equal(city.loyalty,20);
    assert.equal(city.money,gold-game.rules[type].money);
  }
});

test('明察主办人物与宝物追查增加十点，协办和路线叠加封顶，不绕过伯乐',()=>{
  for(const kind of ['talent','treasure']){
    const {game,g,choose,city}=fixture();
    g.level=25;
    const target={id:'hidden',name:kind==='talent'?'荀彧':'古淀刀',status:'free',found:false};
    (kind==='talent'?city.generals:city.items).push(target);
    const lead={kind,id:target.id,name:target.name,owner:city.owner,progress:0};
    city.inquiries=[lead];
    g.path=kind==='talent'?'envoy':'strategy';
    g.intelligence=90;
    const before=inquiryGain(game,g,lead,true);
    choose({potential:'detect'});
    assert.equal(inquiryGain(game,g,lead,true),before+10);
    assert.equal(before+10,55);
    assert.equal(inquiryGain(game,g,lead,false),45);
    const order={targetId:target.id,assisted:true};
    target.patron='张飞';
    assert.ok(checkLead(game,city,lead,g));
    assert.equal(followLead(game,city,g,order),null);
    delete target.patron;
    followLead(game,city,g,order);
    assert.equal(lead.progress,55);
  }
});
