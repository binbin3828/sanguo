import test from 'node:test';
import assert from 'node:assert/strict';
import {realCatalog} from './real-catalog.mjs';
import {GameModel} from '../src/game/GameModel.js';
import {armies,equipmentRestriction,equipmentBattlePreview,officerMovement} from '../src/game/ArmyTraining.js';
import {equipmentRatingChanges,equipmentBattleChanges} from '../src/jade/armyTraining.js';
import {combatRatings} from '../src/game/CombatRatings.js';
import {promoteRivals,activeBranch} from '../src/game/ArmyBranches.js';
import {loadoutOptions,recommendLoadout,loadoutReason,compareLoadouts,loadoutWishlist} from '../src/game/LoadoutCouncil.js';
import {perspective,awardRivalEquipment} from '../src/game/RivalCouncil.js';
import {studyRivals} from '../src/game/OfficerStudy.js';
import {prepareOfficer,tacticCost} from '../src/game/Cultivation.js';
import {SKILLS} from '../src/game/BattleCore.js';
import {officers} from '../src/game/OfficerDefinitions.js';
import {monthIndex} from '../src/game/Recovery.js';
import {parseImport} from '../src/game/SaveStore.js';
import {beginLedger,validateLedger,holdings} from '../src/game/TreasureLedger.js';

const catalog=await realCatalog();
const inventory=(name,i)=>({id:'vault-'+i,name,found:true,origin:'许昌府库'});
const cityOf=(game,name)=>game.cities.find(c=>c.name===name);
function fixture({name='赵云',army='骑兵',level=15,gear=[],vault=[],rival=false}={}) {
  const g=prepareOfficer({id:'hero',name,owner:'刘备',status:'active',armsType:army,level,
    cityId:0,loyalty:77,stamina:81,troops:1540,experience:35,
    equipment:gear.map((name,i)=>({id:'equipped-'+i,name,origin:'江夏旧藏'}))});
  const city={name:'江夏',id:0,owner:g.owner,items:vault.map(inventory),generals:[g],money:500,food:1200,troops:600};
  const game=Object.create(GameModel.prototype);
  game.state={ruleset:'baye2',goods:catalog.goods,player:rival?'曹操':'刘备',year:208,month:1,
    orders:[],messages:[],reports:[],cities:[city]};
  return {game,city,g};
}
function reload(game) {
  const parsed=parseImport(JSON.stringify({format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state:game.state}));
  return GameModel.restore(parsed.state,catalog);
}

test('武将详情显示实际坐骑增量及水面起步，试装和确认均采用整套装备的战场四维',()=>{
  const {game,city,g}=fixture({gear:['赤兔','双股剑'],vault:['方天画戟']});
  g.branches={骑兵:'scout'};
  g.research={command:24,vanguard:36};
  const before=structuredClone(game.state);
  assert.deepEqual(officerMovement(game,city,g),{plainMove:8,riverMove:null,mountGain:2});
  const plan=compareLoadouts(game,city,g,city.items[0]).find(p=>p.replace.name==='双股剑');
  const preview=equipmentRatingChanges(game,g,plan.after);
  const review=equipmentBattleChanges(game,city,g,plan.after);
  assert.ok(preview.length>0 && preview.every(line=>review.includes(line)));
  assert.deepEqual(game.state,before);
  const ratings=()=>combatRatings(game.battleUnits([g],'player',[{x:0,y:0}],city.owner)[0]);
  const a=ratings();
  game.manageItem(city.id,g.id,plan.item.id,'give',plan.replace.id);
  const b=ratings();
  assert.deepEqual(preview,Object.keys(a).filter(k=>a[k]!==b[k]).map(k=>k+' '+a[k]+' → '+b[k]));
  const navy=fixture({army:'水军',gear:['走舸']});
  navy.g.branches={水军:'marine'};
  assert.deepEqual(officerMovement(navy.game,navy.city,navy.g),{plainMove:5,riverMove:8,mountGain:0});
});

test('四剧本开局实物均符合限制，读取推荐不改变存档、随机流或未发现物品',()=>{
  for(const scenario of catalog.scenarios) {
    const game=new GameModel(catalog,scenario.id,scenario.rulers[0],55);
    const before=structuredClone(game.state);
    for(const city of game.cities.filter(c=>c.owner)) {
      const view=perspective(game,city.owner);
      for(const g of game.generals(city.id)) {
        assert.ok(g.equipment.filter(i=>game.good(i.name).speed).length<=1);
        assert.equal(new Set(g.equipment.map(i=>i.name)).size,g.equipment.length);
        for(const plan of loadoutOptions(view,city,g)) {
          assert.ok(city.items.includes(plan.item) && plan.item.found);
          assert.equal(view.good(plan.item.name).type,'装备');
          assert.equal(plan.after.equipment.length,Math.min(2,g.equipment.length+Number(!plan.replace)));
          assert.ok(plan.reason.length);
        }
      }
    }
    assert.deepEqual(game.state,before);
  }
});

test('40 件装备按六兵种遍历 4,680 对，双骑、同名与兵种冲突不越权，推荐与实装一致',()=>{
  const {game,city,g}=fixture();
  const items=game.state.goods.filter(i=>i.type==='装备');
  assert.equal(items.length,40);
  let checked=0,legal=0;
  for(const army of armies) {
    g.armsType=army;
    for(const [i,a] of items.entries()) {
      g.equipment=[{id:'first',name:a.name}];
      assert.ok(game.itemUseError(g,a));
      for(const b of items.slice(i+1)){
        checked++;
        if(equipmentRestriction(a.name,army))continue;
        const item=inventory(b.name,1);
        city.items=[item];
        const conflict=Boolean(equipmentRestriction(b.name,army));
        const twoMounts=!!(a.speed && b.speed);
        assert.equal(Boolean(game.itemUseError(g,b)),conflict || twoMounts);
        const plans=compareLoadouts(game,city,g,item);
        if(conflict){assert.deepEqual(plans,[]);continue;}
        assert.equal(plans.length,1);
        assert.equal(!!plans[0].replace,twoMounts);
        if(!twoMounts)legal++;
        const candidate=plans[0].after;
        const [unit]=game.battleUnits([candidate],'player',[{x:4,y:4}],city.owner);
        assert.equal(unit.force,game.force(candidate));
        assert.equal(unit.intelligence,game.intelligence(candidate));
        assert.equal(unit.speed,(twoMounts?0:a.speed)+b.speed);
        assert.ok(Number.isFinite(plans[0].score));
      }
    }
  }
  assert.equal(checked,4680);
  const expected=armies.reduce((n,army)=>{
    const valid=items.filter(i=>!equipmentRestriction(i.name,army));
    const mounts=valid.filter(i=>i.speed);
    return n+(valid.length*(valid.length-1)-mounts.length*(mounts.length-1))/2;
  },0);
  assert.equal(legal,expected);
  console.log('装备配对核对',JSON.stringify({checked,legal,rejected:checked-legal}));
});

test('两槽分别估值并显示实际损益，采纳前后仅更换选中实例，原物入库，忠诚不变',()=>{
  const {game,city,g}=fixture({gear:['王追','双股剑'],vault:['方天画戟','智力果']});
  const [oldMount,oldBlade]=g.equipment;
  oldBlade.recovered='吴 · 从俘虏处收缴';
  const before=structuredClone(game.state);
  const plans=loadoutOptions(game,city,g);
  assert.equal(plans.length,2);
  const pick=recommendLoadout(game,city,g,plans);
  assert.equal(pick.replace,oldBlade);
  assert.ok(pick.score>plans[1].score);
  assert.ok(plans[1].changes.some(s=>s.includes('平原移动')));
  assert.ok(pick.changes.includes('武力 '+game.force(g)+' → '+game.force(pick.after)));
  assert.equal(loadoutReason(game,city,g,plans),'');
  assert.deepEqual(before,game.state);
  game.manageItem(city.id,g.id,pick.item.id,'give',pick.replace.id);
  assert.deepEqual(g.equipment,pick.after.equipment);
  assert.equal(g.loyalty,77);
  assert.equal(g.equipment[0],oldMount);
  assert.deepEqual(city.items.at(-1),{...oldBlade,found:true});
  assert.equal(recommendLoadout(game,city,g),null);
  assert.equal(loadoutReason(game,city,g),'当前配装更合适');
});

test('单骑和满槽均只能以马换马，同名异物、陈旧引用与不兼容兵种不能绕过确认',()=>{
  for(const gear of [['王追'],['王追','六韬']]) {
    const {game,city,g}=fixture({gear,vault:['赤兔','王追','走舸']});
    const [red,duplicate,boat]=city.items;
    const plan=compareLoadouts(game,city,g,red);
    assert.equal(plan.length,1);
    assert.equal(plan[0].replace.name,'王追');
    assert.deepEqual(compareLoadouts(game,city,g,duplicate),[]);
    assert.deepEqual(compareLoadouts(game,city,g,boat),[]);
    assert.deepEqual(compareLoadouts(game,city,g,{...red}),[]);
    assert.throws(()=>game.manageItem(0,g.id,red.id,'give'));
    assert.throws(()=>game.manageItem(0,g.id,red.id,'give','equipped-1'));
    game.manageItem(0,g.id,red.id,'give','equipped-0');
    assert.equal(g.loyalty,77);
    assert.equal(g.equipment.length,gear.length);
    assert.equal(g.equipment[0].name,'赤兔');
    assert.throws(()=>game.manageItem(0,g.id,red.id,'give','equipped-0'));
  }
});

test('推荐尊重当月出征、城令、身份及存档阶段，未发现装备和消耗品不泄露',()=>{
  const {game,city,g}=fixture({vault:['铁骑兵符','武力果','鬼谷子','走舸']});
  city.items[2].found=false;
  assert.match(loadoutReason(game,city,g),/兵种/);
  city.items.pop();
  assert.match(loadoutReason(game,city,g),/暂无/);
  city.items[2].found=true;
  for(const key of ['battle','pendingMonth','rivalBattle','winner','succession']){
    game.state[key]={};
    assert.equal(recommendLoadout(game,city,g),null);
    delete game.state[key];
  }
  city.acted=true;
  assert.match(loadoutReason(game,city,g),/行动/);
  city.acted=false;
  game.orders.push({type:'battle',personIds:[g.id]});
  assert.match(loadoutReason(game,city,g),/出征/);
  game.orders[0].type='farm';
  assert.match(loadoutReason(game,city,g),/接令/);
  game.orders.length=0;
  for(const status of ['free','captive']){
    g.status=status;
    assert.deepEqual(loadoutOptions(game,city,g),[]);
  }
  g.status='active';
  game.state.player='曹操';
  assert.deepEqual(loadoutOptions(game,city,g),[]);
  game.state.player='刘备';
  game.state.ruleset='classic';
  assert.equal(recommendLoadout(game,city,g),null);
});

test('装备匹配战法、治疗、冲锋、护卫与进阶路线，重叠射程不重复算收益',()=>{
  function pick(name,army,gear,vault,branch){
    const {game,city,g}=fixture({name,army,gear,vault});
    if(branch)g.branches={[army]:branch};
    return recommendLoadout(game,city,g);
  }
  assert.equal(pick('华佗','玄兵',['三略'],['青囊书','双铁戟']).item.name,'青囊书');
  assert.equal(pick('周仓','步兵',['墨子'],['武力果','护心镜','吴子兵法'],'shield').item.name,'护心镜');
  assert.equal(pick('马超','骑兵',[],['爪黄飞电','六韬'],'lancer').item.name,'爪黄飞电');
  assert.equal(pick('黄忠','弓兵',[],['诸葛连弩'],'marksman'),null);
  assert.equal(pick('黄忠','弓兵',[],['诸葛连弩'],'volley').item.name,'诸葛连弩');
  const poison=pick('贾诩','玄兵',[],['鬼谷子','六韬']);
  assert.match(poison.reason,/乱武毒计.*20/);
  const aid=pick('华佗','玄兵',[],['三略']);
  assert.ok(aid.changes.includes('开战战意 28 → 40'));
  assert.match(aid.reason,/妙手回春/);
});

test('五条方向按实战条件解释装备，军师与鬼谷子显示实际减耗',()=>{
  const combos=[
    ['vanguard','赤兔',/破阵突击.*10%/],
    ['command','护心镜',/并肩护卫.*10%/],
    ['strategy','白羽扇',/定策制敌.*12%/],
    ['civil','青囊书',/随军救护.*15%/],
    ['envoy','三略',/激励三军.*9%/]
  ];
  const {game,city,g}=fixture({name:'诸葛亮',army:'玄兵',level:10,vault:[...combos.map(c=>c[1]),'鬼谷子']});
  for(const [path,name,pattern] of combos) {
    g.path=path;
    const item=city.items.find(i=>i.name===name);
    assert.match(compareLoadouts(game,city,g,item)[0].reason,pattern);
    g.level=4;
    assert.doesNotMatch(compareLoadouts(game,city,g,item)[0].reason,pattern);
    g.level=10;
  }
  g.branches={'玄兵':'advisor'};
  assert.match(compareLoadouts(game,city,g,city.items.at(-1))[0].reason,/石阵消耗 18 → 16 点/);
});

test('两本兵书更换不同部位时，计谋消耗逐项与实装一致，保留巧算、军师和下限',()=>{
  const {game,city,g}=fixture({name:'诸葛亮',army:'玄兵',level:25,gear:['孙子兵法','白羽扇'],vault:['鬼谷子']});
  g.branches={玄兵:'advisor'};
  g.studies={potential:{id:'frugal',month:1}};
  const initial=structuredClone(game.state);
  const plans=compareLoadouts(game,city,g,city.items[0]);
  assert.equal(plans.find(p=>p.replace.name==='孙子兵法').reason,'控制计谋耗点不变');
  const plan=plans.find(p=>p.replace.name==='白羽扇');
  assert.equal(plan.reason,'石阵消耗 13 → 11 点');
  assert.deepEqual(game.state,initial);
  const cost=()=>tacticCost(game.battleUnits([g],'player',[{x:4,y:4}],city.owner)[0],SKILLS.stone);
  assert.equal(cost(),13);
  game.manageItem(city.id,g.id,plan.item.id,'give',plan.replace.id);
  assert.equal(cost(),11);
});

test('339 将六兵种的目标配装不读取府库，排除冲突、已装备、非本方武将与消耗品',()=>{
  const {game,city,g}=fixture();
  Object.defineProperty(city,'items',{get:()=>assert.fail('配装图鉴不可读取府库')});
  const pairs=new Set();
  for(const name of Object.keys(officers))for(const armsType of armies) {
    const person=prepareOfficer({...g,name,armsType});
    const choices=loadoutWishlist(game,person);
    assert.equal(choices.length,2,name);
    assert.notEqual(choices[0].name,choices[1].name);
    const goods=choices.map(i=>game.good(i.name));
    assert.ok(goods.every(item=>item.type==='装备' && !equipmentRestriction(item.name,armsType)));
    assert.ok(choices.every(i=>i.reason && !i.origin && !i.id));
    assert.ok(goods.filter(i=>i.speed).length<=1);
    pairs.add(choices.map(i=>i.name).sort().join('+'));
  }
  assert.ok(pairs.size>10);
  console.log('目标配装核对',JSON.stringify({officers:Object.keys(officers).length,armies:armies.length,pairs:pairs.size}));
  g.equipment=loadoutWishlist(game,g);
  const alternative=loadoutWishlist(game,g);
  assert.ok(alternative.every(i=>!g.equipment.some(w=>i.name===w.name)));
  game.state.player='曹操';
  assert.deepEqual(loadoutWishlist(game,g),[]);
});

test('实际弓兵与水军换装建议映射到战场的平原射程和水面移动',()=>{
  const game=new GameModel(catalog,2,'刘备',55),city=cityOf(game,'江夏');
  for(const i of city.items)i.found=true;
  for(const [name,item,change] of [['赵云','火药弹','平原原地可攻 8 → 24 格'],['周仓','走舸','水面起步 5 → 7']]) {
    const g=city.generals.find(p=>p.name===name);
    const plan=recommendLoadout(game,city,g);
    assert.equal(plan.item.name,item);
    assert.ok(plan.changes.includes(change));
    const expected=equipmentBattlePreview(game,city,plan.after);
    game.manageItem(city.id,g.id,plan.item.id,'give');
    assert.deepEqual(g.equipment,plan.after.equipment);
    assert.equal(g.loyalty,plan.after.loyalty);
    const loaded=reload(game);
    const next=loaded.city(city.id);
    assert.deepEqual(equipmentBattlePreview(loaded,next,next.generals.find(p=>p.id===g.id)),expected);
    validateLedger(loaded.state);
  }
});

test('诸侯月末从本城实物选装，满槽更换旧物，收支、忠诚、原令与玩家纪事保持不变',()=>{
  const {game,city,g}=fixture({rival:true,gear:['王追','双股剑'],vault:['方天画戟','智力果']});
  beginLedger(game.state);
  game.state.pendingMonth={events:[]};
  game.orders.push({type:'farm',personId:g.id,resolved:true});
  const saved=structuredClone(game.state),ids=[...holdings(game.state)].map(r=>r.item.id).sort();
  game.awardAICityItem(city);
  assert.deepEqual(g.equipment.map(i=>i.name),['王追','方天画戟']);
  assert.equal(city.items.at(-1).name,'双股剑');
  assert.equal(g.loyalty,77);
  assert.equal(city.lastGrantMonth,monthIndex(game.state));
  for(const key of ['pendingMonth','orders','messages','reports'])assert.deepEqual(game.state[key],saved[key]);
  for(const key of ['food','money','troops'])assert.equal(city[key],saved.cities[0][key]);
  const once=structuredClone(game.state);
  game.awardAICityItem(city);
  assert.deepEqual(game.state,once);
  game.state.month++;
  game.awardAICityItem(city);
  assert.equal(game.state.usedItems[0].name,'智力果');
  assert.equal(g.loyalty,85);
  const after=structuredClone(g.equipment);
  game.state.month++;
  game.awardAICityItem(city);
  assert.deepEqual(g.equipment,after);
  assert.deepEqual([...holdings(game.state)].map(r=>r.item.id).sort(),ids);
  validateLedger(game.state);
});

test('诸侯不会挪用玩家物品、重复授予、覆盖未决出征和强换已进阶兵种',()=>{
  const {game,city,g}=fixture({gear:['青龙刀'],vault:['铁骑兵符','赤兔']});
  beginLedger(game.state);
  const before=structuredClone(game.state);
  awardRivalEquipment(game,city);
  assert.deepEqual(game.state,before);
  game.state.player='曹操';
  game.orders.push({personIds:[g.id],type:'battle',resolved:false});
  assert.equal(awardRivalEquipment(game,city),undefined);
  game.orders.length=0;
  city.items[1].found=false;
  g.branches={'骑兵':'lancer'};
  assert.equal(awardRivalEquipment(game,city),undefined);
  delete g.branches;
  const sealId=city.items[0].id;
  awardRivalEquipment(game,city);
  assert.equal(g.armsType,'极兵');
  assert.equal(game.state.usedItems[0].id,sealId);
  assert.equal(game.state.usedItems.length,1);
  validateLedger(game.state);
});

test('诸侯按现有装备和职责补选，长弩避开重复射程，护卫与医者有各自路线',()=>{
  for(const [name,army,gear,branch,study] of [
    ['黄忠','弓兵',['诸葛连弩'],'volley','vanguard'],['华佗','玄兵',['青囊书'],'advisor','civil'],
    ['周仓','步兵',['墨子'],'shield','command'],['甘宁','水兵',['走舸'],'marine','vanguard']
  ]) {
    const {game,city,g}=fixture({name,army,gear,rival:true,level:25});
    studyRivals(game,city);
    promoteRivals(game,city);
    assert.equal(activeBranch(g),branch,name);
    assert.equal(g.path,study,name);
    assert.equal(g.trainedMonth,monthIndex(game.state));
    assert.equal(g.studies.foundation.id,study==='civil'?'strategy':study,name);
    const saved=structuredClone(g);
    game.state.month++;
    studyRivals(game,city);
    promoteRivals(game,city);
    assert.deepEqual(g,saved);
  }
});

test('诸侯择向遵守五级、城令和个人命令，尊重内政、外交与手动修习，超编原数归城',()=>{
  for(const [name,path] of [['荀彧','civil'],['孙乾','envoy']]) {
    const {game,city,g}=fixture({name,rival:true,gear:['护心镜']});
    studyRivals(game,city);
    assert.equal(g.path,path);
    assert.equal(g.studies.foundation.id,'strategy');
  }
  const {game,city,g}=fixture({rival:true,level:4,gear:['赤兔']});
  g.path='command';
  const unchanged=()=>{
    const state=structuredClone(game.state);
    studyRivals(game,city);
    assert.deepEqual(game.state,state);
  };
  unchanged();
  g.level=5;
  city.acted=true;
  unchanged();
  city.acted=false;
  game.orders.push({type:'battle',personIds:[g.id]});
  unchanged();
  game.orders.length=0;
  g.troops=game.maxTroops(g);
  const total=g.troops+city.troops;
  studyRivals(game,city);
  assert.equal(g.path,'vanguard');
  assert.equal(g.studies.foundation.id,'vanguard');
  assert.equal(g.trainedMonth,monthIndex(game.state));
  assert.equal(g.troops,game.maxTroops(g));
  assert.equal(city.troops,600);
  assert.equal(g.troops+city.troops,total);
  g.equipment[0].name='青囊书';
  unchanged();
  game.state.month++;
  unchanged();
  delete g.trainedMonth;
  g.studies.foundation.id='command';
  studyRivals(game,city);
  assert.equal(g.path,'command');
  assert.equal(g.studies.foundation.month,monthIndex(game.state)-1);
  delete g.studies;
  g.path='strategy';
  studyRivals(game,city);
  assert.equal(g.path,'strategy');
  assert.equal(g.studies.foundation.id,'strategy');
  game.state.player=g.owner;
  delete g.trainedMonth;
  delete g.studies;
  unchanged();
});

test('历史双坐骑存档保全实物，可用原剑逐步换回合规搭配',()=>{
  const original=new GameModel(catalog,2,'刘备',55);
  const city=cityOf(original,'江夏'),other=cityOf(original,'襄阳');
  const liu=city.generals.find(p=>p.name==='刘备');
  const [horse]=other.items.splice(other.items.findIndex(i=>i.name==='绝影'),1);
  const sword=liu.equipment[0];
  city.items.push({...sword,found:true});
  liu.equipment[0]={id:horse.id,name:horse.name,origin:horse.origin};
  const game=reload(original),next=game.city(city.id),g=next.generals.find(p=>p.id===liu.id);
  assert.deepEqual(g.equipment.map(i=>i.name),['绝影','的卢']);
  const item=next.items.find(i=>i.id===sword.id);
  const options=compareLoadouts(game,next,g,item);
  assert.equal(options.length,2);
  game.manageItem(next.id,g.id,item.id,'give',horse.id);
  assert.deepEqual(g.equipment.map(i=>i.name),['双股剑','的卢']);
  assert.equal(compareLoadouts(game,next,g,next.items.find(i=>i.id===horse.id)).length,1);
  validateLedger(reload(game).state);
});

test('实库授予经战局导入保留唯一实物与本月记录，未来日期或重复登记不能入档',()=>{
  const game=new GameModel(catalog,2,'刘备',55),city=cityOf(game,'襄阳');
  const horse=city.items.find(i=>i.found && i.name==='绝影');
  const chronicle=structuredClone(game.state.chronicle),player=structuredClone(game.ownedCities());
  game.settleMonthlyAIGrowth();
  assert.ok(game.generals(city.id).some(g=>g.equipment.some(i=>i.id===horse.id)));
  assert.equal(city.items.some(i=>i.id===horse.id),false);
  assert.deepEqual(game.state.chronicle,chronicle);
  assert.deepEqual(game.ownedCities(),player);
  const loaded=reload(game),next=loaded.city(city.id);
  assert.equal(next.lastGrantMonth,monthIndex(game.state));
  next.items[0].found=true;
  const before=structuredClone(next);
  loaded.awardAICityItem(next);
  assert.deepEqual(next,before);
  next.lastGrantMonth++;
  assert.throws(()=>reload(loaded),/赏赐月份/);
  next.lastGrantMonth--;
  next.items.push({...next.items[0]});
  assert.throws(()=>reload(loaded),/损坏|不符/);
});

test('208 年正月自然结算后，襄阳绝影离库入将、物品账与下月存档一致',()=>{
  const game=new GameModel(catalog,2,'刘备',55),city=cityOf(game,'襄阳');
  const date=monthIndex(game.state),horse=city.items.find(i=>i.found && i.name==='绝影');
  game.endMonth();
  assert.equal(monthIndex(game.state),date+1);
  const loaded=reload(game),next=loaded.city(city.id);
  assert.equal(next.lastGrantMonth,date);
  assert.equal(next.items.some(i=>i.id===horse.id),false);
  assert.equal(next.generals.filter(g=>g.equipment.some(i=>i.id===horse.id)).length,1);
  validateLedger(loaded.state);
});
