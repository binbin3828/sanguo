import test from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {answerCourt,courtOffer,inviteToCourt,rematchLine,titleOf,settleSaga,validSaga,witnessBattle} from '../src/game/Saga.js';
import {campaignSummary,campaignArchive,saveCampaignSummary} from '../src/game/CampaignChronicle.js';
import {readSlot,writeSlot,parseImport,exportSlot} from '../src/game/SaveStore.js';
import {conductDiplomacy} from '../src/game/DiplomacyAI.js';
import {advanceDiplomacy,canCombine,relation} from '../src/game/Treaties.js';
import {realCatalog} from './real-catalog.mjs';

const catalog=await realCatalog();
const game=(id=0,name='刘备')=>new GameModel(catalog,id,name,5801);
const town=(g,name)=>g.cities.find(c=>c.name===name);
const find=(g,name)=>g.cities.flatMap(c=>c.generals).find(p=>p.name===name);
const copy=value=>JSON.parse(JSON.stringify(value));

const storage=new Map();
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
const resume=g=>{
  writeSlot(1,g.state);
  const state=parseImport(exportSlot(1)).state;
  assert.deepEqual(state.saga,readSlot(1).state.saga);
  return GameModel.restore(state,catalog);
};
function shift(g,p,to){
  const from=g.city(p.cityId);
  from.generals.splice(from.generals.indexOf(p),1);
  p.cityId=to.id;
  to.generals.push(p);
}

const answer=(g,choice='accept')=>{
  const offer=courtOffer(g);
  return answerCourt(g,choice,offer?.mark,offer?.city.id);
};

test('桃园须三人实际同城，月末自动恢复且读档不重复，不再存手动任务',()=>{
  const g=game(),s=g.state,p=find(g,'张飞');
  p.status='captive';
  settleSaga(g,[]);
  assert.equal(s.saga.marks.oath,undefined);
  Object.assign(p,{status:'active',stamina:68});
  const events=[];
  settleSaga(g,events);
  assert.equal(p.stamina,83);
  assert.equal(find(g,'刘备').stamina,100);
  assert.equal(events.filter(e=>e.title==='桃园结义').length,1);
  for(const key of ['pledges','vows','claims','notifiedStage'])assert.ok(!(key in s.saga));
  const restored=resume(g);
  settleSaga(restored,[]);
  assert.equal(find(restored,'张飞').stamina,83);
  assert.deepEqual(s.saga,restored.state.saga);
});

test('三顾逐月访贤，途中失城即停，保证招入原武将，清理追查，不复制装备或兵力',()=>{
  let g=game(1),seat=town(g,'徐州'),z=find(g,'诸葛亮');
  shift(g,z,seat);
  const count=g.cities.flatMap(c=>c.generals).length,level=z.level;
  seat.inquiries=[{kind:'talent',owner:g.player,id:z.id,name:z.name,progress:47}];
  seat.tracking={actor:find(g,'刘备').id,id:z.id,paused:false};
  for(let i=1;i<=3;i++){
    const old=find(g,'刘备').stamina;
    settleSaga(g,[]);
    settleSaga(g,[]);
    assert.equal(find(g,'刘备').stamina,old);
    assert.equal(g.state.saga.events.filter(e=>e.mark?.startsWith('visit')).length,i);
    g=resume(g);
    if(i<3){
      assert.equal(find(g,'诸葛亮').status,'free');
      g.state.month++;
      const c=town(g,'徐州');c.owner='吕布';
      settleSaga(g,[]);
      assert.ok(!g.state.saga.marks['visit'+(i+1)]);
      c.owner='刘备';
    }
  }
  z=find(g,'诸葛亮');
  assert.equal(z.owner,'刘备');
  assert.ok(z.level>=level);
  assert.equal(g.cities.flatMap(c=>c.generals).length,count);
  assert.equal(town(g,'徐州').tracking,undefined);
  assert.equal(g.state.saga.events.filter(e=>e.kind==='joined').length,1);
  assert.equal(g.state.chronicle.totals.searchRecruits,1);
  assert.equal(g.state.saga.events[0].mark,'visit3');
});

test('孔明已出仕自动重温隆中旧话，其他同城故事只写纪事，不扣粮或改民忠',()=>{
  let g=game(2),z=find(g,'诸葛亮');
  z.loyalty=84;
  settleSaga(g,[]);
  assert.equal(z.loyalty,89);
  assert.equal(g.state.chronicle.totals.searchRecruits,0);
  assert.ok(resume(g).state.saga.marks.visit3);
  for(const [id,ruler,chapter,companions] of [[1,'孙策','river',[]],[5,'张角','yellow',['张宝','张梁']],[6,'曹操','camp',[]]]){
    g=game(id,ruler);
    const c=g.city(find(g,ruler).cityId);
    if(companions.length){
      settleSaga(g,[]);
      assert.ok(!g.state.saga.marks[chapter]);
    }
    for(const name of companions)shift(g,find(g,name),c);
    c.food=59;c.loyalty=83;
    const notices=[];
    settleSaga(g,notices);
    settleSaga(g,notices);
    assert.equal(c.food,59);assert.equal(c.loyalty,83);
    const records=g.state.saga.events.filter(e=>e.mark===chapter);
    assert.equal(records.length,1);
    assert.ok(!notices.some(e=>e.title===records[0].title));
    if(!companions.length)assert.ok(resume(g).state.saga.marks[chapter]);
  }
});

test('被俘、攻回营救、敌方招揽改投走实际事务，离队不重复记作入仕',()=>{
  const g=game(),c=town(g,'平原'),p=find(g,'关羽'),rival=town(g,'濮阳');
  g.captureGeneral(p,c.name);
  assert.equal(g.state.saga.events[0].kind,'captured');
  g.liberateCaptives(c,g.player);
  assert.equal(g.state.saga.events[0].kind,'rescued');
  assert.equal(g.liberateCaptives(c,g.player).length,0);
  g.rollDiplomacy=()=>true;
  g.resolveDiplomacy({type:'canvass',cityId:rival.id},find(g,'曹操'),p,c,g.player);
  assert.equal(p.owner,'曹操');
  assert.deepEqual(g.state.saga.events.map(e=>e.kind),['betrayed','rescued','captured']);
  assert.ok(g.state.saga.events[0].text.includes('曹操'));
  assert.equal(resume(g).state.saga.events.length,3);
});

test('战场主将败后重逢洗雪旧怨，友军演练、旧档战斗不记',()=>{
  const g=game(),s=g.state,team=[find(g,'刘备'),find(g,'关羽')];
  const battle={units:[{side:'enemy',personId:'rival',name:'曹操'}]};
  witnessBattle(s,battle,team,'濮阳',false);
  assert.equal(s.saga.events.length,0);
  battle.tactics={version:1};
  for(const flag of ['practice','artPractice']){
    s[flag]=true;witnessBattle(s,battle,team,'濮阳',false);delete s[flag];
  }
  witnessBattle(s,{...battle,rival:{}},team,'濮阳',false);
  assert.equal(s.saga.feuds.length,0);
  witnessBattle(s,battle,team,'濮阳',false);
  battle.units.unshift({name:'刘备',side:'player',personId:team[0].id});
  assert.match(rematchLine(s,battle),/刘备.*曹操.*濮阳/);
  assert.equal(rematchLine(s,{...battle,rival:{}}),undefined);
  for(let i=0;i<2;i++){s.month++;witnessBattle(s,battle,team,'邺',true);}
  assert.equal(s.saga.events.filter(e=>e.kind==='reckoning').length,1);
  assert.equal(rematchLine(s,battle),undefined);
  assert.equal(s.saga.feuds.length,0);
  s.month++;witnessBattle(s,battle,team,'许昌',false);
  assert.equal(s.saga.feuds[0].place,'许昌');
  assert.ok(validSaga(s.saga));
});

test('三城与六城里程碑只播一次，失地不清除已获称号',()=>{
  const g=game(),events=[];
  for(const c of g.cities)if(g.ownedCities().length<3)c.owner=g.player;
  settleSaga(g,events);
  for(const c of g.cities)if(g.ownedCities().length<6)c.owner=g.player;
  settleSaga(g,events);
  const city=g.ownedCities()[0];
  city.owner=null;settleSaga(g,events);
  assert.equal(titleOf(g.state),'一方之主');
  city.owner=g.player;settleSaga(g,events);
  assert.deepEqual(events.filter(e=>['三城相望','一方之主'].includes(e.title)).map(e=>e.title),['三城相望','一方之主']);
});

test('月末来议封王，暂缓跨年三个月，读档、军报与库金变动均不能重复或误扣',()=>{
  const g=game(2,'曹操');
  g.runAI=()=>{};
  g.state.month=10;
  for(const c of g.ownedCities())c.money=1000;
  assert.ok(!courtOffer(g));
  g.endMonth();
  const restored=resume(g),s=restored.state;
  const {city,mark}=courtOffer(restored);
  const before=city.money;
  assert.throws(()=>answerCourt(restored,'accept','emperor',city.id));
  assert.throws(()=>answerCourt(restored,'accept',mark,city.id+1));
  assert.equal(city.money,before);
  answer(restored,'defer');
  assert.equal(city.money,before);
  assert.equal(s.saga.rank,0);
  assert.throws(()=>answer(restored));
  restored.runAI=()=>{};
  for(let i=1;i<=3;i++){
    restored.endMonth();
    assert.equal(!!courtOffer(restored),i===3);
  }
  const g2=resume(restored);
  const offer=courtOffer(g2);
  for(const c of g2.ownedCities())c.money=199;
  assert.throws(()=>answerCourt(g2,'accept',offer.mark,offer.city.id));
  assert.equal(g2.state.saga.rank,0);
});

test('封王称帝分别收金和调整条约外关系，须隔月且不因失地反复领奖',()=>{
  const g=game(2,'曹操'),p=g.player,s=g.state;
  const [ally,foe]=[...new Set(g.cities.map(c=>c.owner).filter(o=>o&&o!==p))];
  s.diplomacy.treaties.push({a:p,b:ally,until:3000,kind:'alliance'});
  inviteToCourt(g);
  const before=courtOffer(g).city,money=before.money;
  answer(g);
  assert.equal(before.money,money-200);
  assert.equal(relation(g,p,ally).relation,0);
  assert.equal(relation(g,p,foe).relation,-6);
  for(const c of g.cities)if(c.owner!==p&&g.ownedCities().length<23)c.owner=p;
  const capital=town(g,'洛阳');capital.owner=p;capital.money=2700;
  inviteToCourt(g);assert.ok(!courtOffer(g));
  s.month++;
  const chang=town(g,'长安');chang.money=0;capital.money=499;
  inviteToCourt(g);assert.ok(!courtOffer(g));
  capital.money=500;
  inviteToCourt(g);answer(g);
  assert.equal(capital.money,0);
  assert.equal(s.saga.rank,2);
  assert.ok(validSaga(s.saga));
  assert.throws(()=>answer(g));
  const events=[];settleSaga(g,events);settleSaga(g,events);
  assert.equal(events.filter(e=>e.title==='一方之主').length,1);
  assert.ok(s.saga.marks.emperor);
});

test('两家并列称雄，封王令接壤诸侯预警，隔月再合讨，非邻国不入会',()=>{
  const g=game(2,'曹操'),s=g.state;
  const copyFrom=g.ownedCities().find(c=>g.generals(c.id).length>=3);
  const names=['曹操','刘备','孙权','孟获'];
  for(const c of g.cities){
    c.owner=names[Math.floor(c.id/10)];
    c.money=2000;c.food=3000;
    c.generals=copyFrom.generals.slice(0,3).map((p,i)=>({...p,id:c.name+i,owner:c.owner,cityId:c.id,status:'active',stamina:100}));
  }
  const roads=[[0,10],[0,20],[10,20]];
  g.adjacent=c=>roads.filter(pair=>pair.includes(c.id)).map(pair=>g.city(pair.find(other=>other!==c.id)));
  s.diplomacy.inbox=[];s.diplomacy.pairs=[];s.diplomacy.treaties=[];
  inviteToCourt(g);answer(g);
  conductDiplomacy(g,[]);
  assert.equal(s.diplomacy.warnings[0]?.target,'曹操');
  assert.equal(s.diplomacy.treaties.filter(t=>t.target).length,0);
  s.month++;advanceDiplomacy(g,[]);conductDiplomacy(g,[]);
  assert.ok(canCombine(g,'刘备','孙权','曹操'));
  assert.equal(s.saga.events.filter(e=>e.kind==='coalition').length,1);
});

test('拒绝伪造的月份、阶段和纪事',()=>{
  const g=game();
  settleSaga(g,[]);
  for(const mutate of [b=>b.rank=2,b=>b.events[0].date++,b=>b.marks.oath--,
    b=>b.invited=1e9,b=>b.deferred=-1,b=>b.feuds.push({a:'甲',b:'甲',place:'城'})]){
    const state=copy(g.state);mutate(state.saga);
    assert.throws(()=>GameModel.restore(state,catalog));
  }
});

test('统一结局保留最后一战与人物纪事，续玩不改已保存卷册',()=>{
  const g=game(2);
  settleSaga(g,[]);
  for(const c of g.cities)c.owner=g.player;
  g.checkWinner();
  assert.equal(g.state.winner,'victory');
  assert.ok(!courtOffer(g));
  const record=campaignSummary(g.state,catalog.scenarios[2]);
  assert.equal(record.cityCount,38);
  assert.ok(record.saga.marks.province);
  assert.ok(record.saga.marks.oath);
  const size=record.saga.events.length;
  g.state.saga.events.pop();
  assert.equal(record.saga.events.length,size);
  saveCampaignSummary(record);
  saveCampaignSummary({...record,id:'broken',saga:{rank:99}});
  assert.equal(campaignArchive()[0].saga.events.length,size);
});

test('任意重复交战只保留有界回顾，永久章节独立保留',()=>{
  const g=game(),s=g.state,team=[find(g,'刘备'),find(g,'关羽')];
  settleSaga(g,[]);
  for(let i=0;i<160;i++){
    const b={tactics:{version:1},units:[{side:'enemy',personId:'r'+i,name:'将'+i}]};
    witnessBattle(s,b,team,'平原',false);
  }
  const book=resume(g).state.saga;
  assert.equal(book.events.length,72);
  assert.equal(book.feuds.length,96);
  assert.ok(book.events.find(e=>e.mark==='oath'));
});
