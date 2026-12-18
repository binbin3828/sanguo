import test from 'node:test';
import assert from 'node:assert/strict';
import {GameModel} from '../src/game/GameModel.js';
import {chapters,eligibleFollowers,mentors,students,paths,pledgeProgress,sagaOrder,settleSaga,validSaga,witnessBattle} from '../src/game/Saga.js';
import {campaignSummary,campaignArchive,saveCampaignSummary} from '../src/game/CampaignChronicle.js';
import {civicDeed} from '../src/game/OfficerCareer.js';
import {monthAudienceEntries} from '../src/game/MonthAudience.js';
import {readSlot,writeSlot,parseImport,exportSlot} from '../src/game/SaveStore.js';
import {conductDiplomacy} from '../src/game/DiplomacyAI.js';
import {advanceDiplomacy,canCombine,relation} from '../src/game/Treaties.js';
import {realCatalog} from './real-catalog.mjs';
import {stageView,aidPartners,vowOptions,tales} from '../src/game/SagaGoals.js';

const catalog=await realCatalog();
const game=(id=0,name='刘备')=>new GameModel(catalog,id,name,5801);
const town=(g,name)=>g.cities.find(c=>c.name===name);
const find=(g,name)=>g.cities.flatMap(c=>c.generals).find(p=>p.name===name);
const copy=value=>JSON.parse(JSON.stringify(value));

test('同袍研习只在同驻时生效，不可改约',()=>{
  const g=game(),control=game();
  const pick={id:'crossing',choice:'study'};
  assert.equal(tales.length,12);
  assert.ok(vowOptions(g.state,eligibleFollowers(g)).some(o=>o.tale.key===pick.id&&o.together));
  sagaOrder(g,'vow',pick);
  assert.throws(()=>sagaOrder(g,'vow',{...pick,choice:'field'}));
  for(const m of [g,control]){m.runAI=()=>{};m.endMonth();}
  for(const name of ['刘备','关羽']){
    const xp=p=>p.level*100+p.experience;
    assert.equal(xp(find(g,name))-xp(find(control,name)),4);
  }
  const p=find(g,'关羽');
  shift(g,p,g.cities.find(c=>c.id!==p.cityId));
  assert.equal(vowOptions(g.state,eligibleFollowers(g))[0].together,false);
});

test('临阵相援按人物、距离和控制判定，计谋点不溢出',()=>{
  const g=game();
  sagaOrder(g,'vow',{id:'crossing',choice:'field'});
  const units=g.state.saga.vows[0].ids.map((personId,i)=>({personId,x:2*i,y:0,troops:200,side:'player',mp:i,maxMp:2}));
  const round=()=>aidPartners(g.state,{units,bondRules:1},()=>{});
  units[1].x=3;round();assert.equal(units[0].mp,0);
  units[1].x=2;units[1].status={stone:1};round();assert.equal(units[0].mp,0);
  units[1].status={};round();assert.deepEqual(units.map(u=>u.mp),[2,2]);
});

test('本卷目标用实际政绩，库满、跳章和重复领赏不扣奖',()=>{
  const g=game(),city=g.ownedCities()[0],actor=eligibleFollowers(g)[0];
  const pick={id:String(city.id),path:'0',choice:'money'};
  assert.throws(()=>sagaOrder(g,'claim',pick));
  for(let i=0;i<4;i++)civicDeed(g.state,actor,'政务','administration');
  assert.equal(stageView(g.state).value,4);
  const events=[];
  settleSaga(g,events);
  settleSaga(g,events);
  assert.equal(events.filter(e=>e.title?.startsWith('本卷目标')).length,1);
  city.money=30000;
  assert.throws(()=>sagaOrder(g,'claim',pick),/库容/);
  assert.throws(()=>sagaOrder(g,'claim',{...pick,path:'1'}));
  city.money=100;sagaOrder(g,'claim',pick);
  assert.equal(city.money,160);
  assert.throws(()=>sagaOrder(g,'claim',pick));
  g.state.chronicle.officers[actor.id].career.damage=1600;
  const second={...pick,path:'1',choice:'food'};
  assert.throws(()=>sagaOrder(g,'claim',second));
  g.state.month++;
  const before=city.food;
  sagaOrder(g,'claim',second);
  assert.equal(city.food,before+300);
  g.state.month++;
  g.state.chronicle.officers[actor.id].career.wins=3;
  sagaOrder(g,'claim',{...pick,path:'2'});
  assert.equal(stageView(g.state),null);
});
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

test('章回预览纯读，桃园须三人同城，恢复封顶且读档不重复',()=>{
  const g=game(),s=g.state,p=find(g,'张飞');
  const before=copy(s);
  assert.ok(!chapters(g).items.find(e=>e.key==='oath').why);
  assert.deepEqual(copy(s),before);
  p.status='captive';
  assert.throws(()=>sagaOrder(g,'oath'),/同驻/);
  Object.assign(p,{status:'active',stamina:68});
  sagaOrder(g,'oath');
  assert.equal(p.stamina,83);
  assert.equal(find(g,'刘备').stamina,100);
  assert.equal(s.saga.links.length,3);
  const restored=resume(g);
  assert.throws(()=>sagaOrder(restored,'oath'),/已毕/);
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
    sagaOrder(g,'visit');
    assert.equal(find(g,'刘备').stamina,old-10);
    assert.throws(()=>sagaOrder(g,'visit'),i<3?/本月已访/:/已毕/);
    g=resume(g);
    if(i<3){
      assert.equal(find(g,'诸葛亮').status,'free');
      g.state.month++;
      const c=town(g,'徐州');c.owner='吕布';
      assert.throws(()=>sagaOrder(g,'visit'),/同在/);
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

test('208 已出仕走隆中旧话，198 江东双璧实际扣粮，184 黄巾兄弟来自新剧本',()=>{
  let g=game(2),z=find(g,'诸葛亮');
  z.loyalty=84;
  sagaOrder(g,'visit');
  assert.equal(z.loyalty,89);
  assert.equal(g.state.chronicle.totals.searchRecruits,0);
  assert.equal(resume(g).state.saga.events.length,1);
  for(const [id,ruler,chapter,companions] of [[1,'孙策','river',[]],[5,'张角','yellow',['张宝','张梁']],[6,'曹操','camp',[]]]){
    g=game(id,ruler);
    const c=g.city(find(g,ruler).cityId);
    if(companions.length)assert.throws(()=>sagaOrder(g,chapter),/同驻/);
    for(const name of companions)shift(g,find(g,name),c);
    c.food=59;assert.throws(()=>sagaOrder(g,chapter),/60/);
    c.food=500;c.loyalty=83;
    sagaOrder(g,chapter);
    assert.equal(c.food,440);assert.equal(c.loyalty,86);
    assert.throws(()=>sagaOrder(g,chapter),/已毕/);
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
  assert.equal(s.saga.links.length,0);
  witnessBattle(s,battle,team,'濮阳',false);
  for(let i=0;i<2;i++){s.month++;witnessBattle(s,battle,team,'邺',true);}
  assert.equal(s.saga.events.filter(e=>e.kind==='reckoning').length,1);
  assert.equal(s.saga.links.find(l=>l.kind==='comrades').count,2);
  s.month++;witnessBattle(s,battle,team,'许昌',false);
  assert.ok(!s.saga.links.find(l=>l.kind==='feud').settled);
  assert.ok(validSaga(s.saga));
});

test('师承固定一月一次，师者耗体力，弟子跨级并随存档延续',()=>{
  let g=game(2);
  const teacher=find(g,'诸葛亮'),pupil=find(g,'关平');
  teacher.level=10;teacher.stamina=21;pupil.level=8;pupil.experience=95;
  assert.ok(mentors(g).includes(teacher)&&students(g,teacher.id).includes(pupil));
  const payload={id:teacher.id,student:pupil.id};
  sagaOrder(g,'teach',payload);
  assert.deepEqual([teacher.stamina,pupil.level,pupil.experience],[6,9,7]);
  assert.throws(()=>sagaOrder(g,'teach',payload),/授业/);
  g=resume(g);
  assert.equal(g.state.saga.links[0].kind,'mentor');
  assert.equal(find(g,'关平').experience,7);
});

test('立志只统计立志后实际生涯增量，三席上限、撤下、完成与月报均可回读',()=>{
  let g=game(2);
  const [a,b,c,d]=eligibleFollowers(g);
  civicDeed(g.state,a,'旧功','administration');
  for(const x of [a,b,c])sagaOrder(g,'pledge',{id:x.id,path:'civil'});
  assert.throws(()=>sagaOrder(g,'pledge',{id:d.id,path:'plot'}),/三志/);
  const p=g.state.saga.pledges[0];
  assert.equal(pledgeProgress(g.state,p),0);
  for(let i=1;i<=3;i++)civicDeed(g.state,a,'新功','administration');
  assert.equal(pledgeProgress(g.state,p),paths.civil.target);
  const events=[];
  settleSaga(g,events);settleSaga(g,events);
  assert.equal(events.filter(e=>e.type==='saga'&&e.title==='将星有志').length,1);
  assert.ok(monthAudienceEntries({month:1,events},g,()=>{}).flat().some(e=>e.title==='将星有志'));
  g=resume(g);
  assert.throws(()=>sagaOrder(g,'drop',{id:a.id}),/没有/);
  sagaOrder(g,'drop',{id:b.id});
  sagaOrder(g,'pledge',{id:b.id,path:'sword'});
  assert.ok(!g.state.saga.pledges.find(p=>p.id===b.id).done);
});

test('封王称帝分别收金和调整条约外关系，须隔月且不因失地反复领奖',()=>{
  const g=game(2,'曹操'),p=g.player,s=g.state;
  const [ally,foe]=[...new Set(g.cities.map(c=>c.owner).filter(o=>o&&o!==p))];
  s.diplomacy.treaties.push({a:p,b:ally,until:3000,kind:'alliance'});
  const before=chapters(g).court,money=before.money;
  sagaOrder(g,'rank');
  assert.equal(before.money,money-200);
  assert.equal(relation(g,p,ally).relation,0);
  assert.equal(relation(g,p,foe).relation,-6);
  for(const c of g.cities)if(c.owner!==p&&g.ownedCities().length<23)c.owner=p;
  const capital=town(g,'洛阳');capital.owner=p;capital.money=2700;
  assert.throws(()=>sagaOrder(g,'rank'),/次月/);
  s.month++;sagaOrder(g,'rank');
  assert.equal(s.saga.rank,2);
  assert.ok(validSaga(s.saga));
  assert.throws(()=>sagaOrder(g,'rank'),/已毕/);
  const events=[];settleSaga(g,events);settleSaga(g,events);
  assert.equal(events.length,1);
  assert.ok(s.saga.marks.hegemony);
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
  sagaOrder(g,'rank');
  conductDiplomacy(g,[]);
  assert.equal(s.diplomacy.warnings[0]?.target,'曹操');
  assert.equal(s.diplomacy.treaties.filter(t=>t.target).length,0);
  s.month++;advanceDiplomacy(g,[]);conductDiplomacy(g,[]);
  assert.ok(canCombine(g,'刘备','孙权','曹操'));
  assert.equal(s.saga.events.filter(e=>e.kind==='coalition').length,1);
});

test('旧档恢复不注入或补写往事，损坏的时间、阶段、志向与人物身份被拒绝',()=>{
  const g=game();
  const old=copy(g.state);delete old.saga;
  const fromOld=GameModel.restore(old,catalog);assert.ok(!fromOld.state.saga);
  assert.throws(()=>sagaOrder(fromOld,'visit'),/同在/);
  assert.ok(!fromOld.state.saga);
  sagaOrder(fromOld,'oath');
  assert.equal(fromOld.state.saga.events.length,1);
  sagaOrder(g,'oath');
  sagaOrder(g,'pledge',{id:find(g,'关羽').id,path:'banner'});
  for(const mutate of [b=>b.rank=2,b=>b.events[0].date++,b=>b.marks.oath--,b=>b.pledges[0].base=-1,
    b=>b.pledges[0].name='马超',b=>b.pledges[0].path='constructor',b=>b.links[0].kind='unknown',b=>b.pledges.push({...b.pledges[0]})]){
    const state=copy(g.state);mutate(state.saga);
    assert.throws(()=>GameModel.restore(state,catalog),/人物故事/);
  }
});

test('统一结局冻结纪事，分支继续游玩不改旧卷；坏卷与旧版卷互不影响',()=>{
  const g=game(2);sagaOrder(g,'oath');
  const record=campaignSummary(g.state,catalog.scenarios[2]);
  sagaOrder(g,'visit');
  assert.equal(record.saga.events.length,1);
  saveCampaignSummary(record);
  const old={...record,id:'older'};delete old.saga;
  saveCampaignSummary(old);
  saveCampaignSummary({...record,id:'broken',saga:{rank:99}});
  const archive=campaignArchive();
  assert.deepEqual(archive.map(o=>o.id),['older',record.id]);
  assert.equal(archive[1].saga.events.length,1);
});

test('三城请命的赈济与募勇互斥，按所选城实际扣费，满额不吞金粮',()=>{
  const g=game(1);
  settleSaga(g,[]);
  assert.ok(g.state.saga.marks.foothold);
  const charged=chapters(g).items.find(c=>c.key==='petition').seat;
  for(const c of g.ownedCities())c.loyalty=c===charged?56:80;
  for(const choice of ['relief','levy']){
    const branch=resume(g),city=branch.city(charged.id);
    const before=[city.money,city.food,city.troops,city.loyalty];
    sagaOrder(branch,'petition',{choice});
    assert.deepEqual([city.money,city.food,city.troops,city.loyalty],
      [before[0]-80,before[1]-120,before[2]+(choice==='levy'?200:0),before[3]+(choice==='relief'?8:0)]);
    assert.throws(()=>sagaOrder(resume(branch),'petition',{choice}),/已毕/);
  }
  for(const c of g.ownedCities())c.loyalty=100;
  const old=copy(g.state);
  assert.throws(()=>sagaOrder(g,'petition',{choice:'relief'}),/上限/);
  assert.deepEqual(copy(g.state),old);
});

test('真实月末结算自主记功，临统一最后一场达标时无需再过一个月',()=>{
  const g=game(1);
  g.runAI=()=>{};
  const world=g.endMonth();
  assert.ok(world.events.some(e=>e.type==='saga'));
  const actor=eligibleFollowers(g)[0];
  sagaOrder(g,'pledge',{id:actor.id,path:'civil'});
  for(let i=0;i<3;i++)civicDeed(g.state,actor,'政务','administration');
  for(const c of g.cities)c.owner=g.player;
  g.checkWinner();
  assert.equal(g.state.winner,'victory');
  assert.ok(g.state.saga.pledges[0].done);
  const summary=campaignSummary(g.state,catalog.scenarios[1]);
  assert.equal(summary.cityCount,38);
  assert.ok(summary.saga.marks.hegemony);
  assert.equal(summary.saga.events.filter(e=>e.kind==='goal').length,1);
  saveCampaignSummary(summary);
  assert.ok(campaignArchive()[0].saga.pledges[0].done);
});

test('任意重复交战只保留有界回顾，永久章节独立保留',()=>{
  const g=game(),s=g.state,team=[find(g,'刘备'),find(g,'关羽')];
  sagaOrder(g,'oath');
  for(let i=0;i<160;i++){
    const b={tactics:{version:1},units:[{side:'enemy',personId:'r'+i,name:'将'+i}]};
    witnessBattle(s,b,team,'平原',false);
  }
  const book=resume(g).state.saga;
  assert.equal(book.events.length,72);
  assert.equal(book.links.length,96);
  assert.ok(book.events.find(e=>e.mark==='oath'));
});
