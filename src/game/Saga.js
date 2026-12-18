import {careerLevel} from './OfficerCareer.js';
import {vowOptions,paths as vowPaths,stageView,validGoals} from './SagaGoals.js';
import {arts,artId} from './BattleArts.js';
import {localChapters,localStories} from './SagaChapters.js';
import {reviewLeads} from './Discovery.js';
import {adjust,isProtected,standings} from './Treaties.js';
import {monthIndex} from './Recovery.js';

// State belongs to one campaign. Replays, AI's temporary player views,
// tactical previews and the legacy engine never acquire a second diary.
const supported=s=>s.ruleset==='baye2'&&s.chronicle&&!s.practice&&!s.artPractice;
const now=s=>monthIndex(s.pendingMonth||s);
const onDuty=(s,g)=>g?.owner===s.player&&g.status==='active';
const service=(s,id)=>s.chronicle?.officers[id]?.career;
const rankNames=['诸侯','王','皇帝'];
export const titleOf=s=>rankNames[s.saga?.rank??0];
export function beginSaga(s){
  if(supported(s))s.saga??={version:1,rank:0,marks:{},events:[],links:[],pledges:[]};
}
function entry(s,kind,title,text,names=[],place='',mark){
  const book=s.saga;
  if(!supported(s)||!book||mark&&book.marks[mark])return;
  const date=now(s);
  if(mark)book.marks[mark]=date;
  const event={date,kind,title,text,names,place};
  if(mark)event.mark=mark;
  book.events.unshift(event);
  // Preserve unique chapters and the latest personal letters.
  if(book.events.length>72)book.events.splice(book.events.findLastIndex(e=>!e.mark),1);
  return event;
}

const voices={
  刘备:['草履走过的路，备一寸也不敢忘。','百姓可曾出城？','同我一道回来的，还有几个乡亲。','叫旧部各安生计，莫要为我送命。'],
  关羽:['某只问，此旗之下，可容一个义字？','刀可以交，旧誓不可交。','重见故旗，关某今夜可安枕了。','去留自有分寸，旧恩容后再报。'],
  张飞:['先给俺看一看，哪一座桥最难守？','捆俺作甚，有胆量便来阵前！','快，给俺一匹马，去接剩下的弟兄！','这口气俺咽不下，走！'],
  诸葛亮:['地图先留下。今夜，我想再量一遍水程。','把那几卷粮册收好，切勿落入敌手。','草庐旧客，竟又劳诸君远迎。','此地已无从施展平生所学。'],
  赵云:['云愿先行，替百姓探一条平安的路。','后队已经过河，云无憾。','末将回来交令。','此去只为心中认定的那条路。'],
  曹操:['案上可有军簿？容我先看诸军虚实。','胜负未定，诸君莫急着庆功。','旧骑尚在，何愁不能再战！','此地再难容我。'],
  周瑜:['借我江上轻舟，去听一夜风声。','船沉了，人还在。','诸位辛苦，瑜以此曲相谢。','曲终了，各寻知音罢。'],
  张辽:['城中有多少可用之骑？','今日失了城门，文远记下了。','来日换我断后。','请收回印信，文远自去。'],
  吕布:['且看我一戟破阵。','缚得太紧，松一松！','牵马来，布还上得阵。','天下之大，岂无纵马之地？'],
  姜维:['请借我一卷兵书，今夜便读。','那张旧图，千万莫烧。','旧日的山路，维还记得。','维此去，欲求能尽我之用者。'],
  孙策:['给我一叶舟，便敢渡大江。','江东儿郎，自有来日。','今日之恩，来日江上相报。','这柄剑，还是随我过江罢。'],
  张角:['让乡里先把病弱之人送来。','符水已尽，愿乡亲无事。','药囊还在，先救伤者。','我自有要走的路。']
};
const serviceKinds=['joined','captured','rescued','betrayed'];
const captions=['投身帐下','兵败被执','故人归营','易帜而去'];
const fallback=['请容我与诸军同进退。','愿同袍平安归去。','多谢诸位不曾相弃。','人各有志，就此别过。'];
export function witness(s,g,kind,place,other=''){
  const i=serviceKinds.indexOf(kind);
  if(!s.saga||!supported(s)||i<0||s.battle&&!s.battle.tactics)return;
  // The location may be a captured town, not the officer's former post.
  const city=place||s.cities.find(c=>c.id===g.cityId)?.name||'';
  const named=Object.hasOwn(voices,g.name);
  const quote=(named?voices[g.name]:fallback)[i];
  const title=g.name+' · '+captions[i];
  const fact=[g.name+'加入'+s.player+'麾下。',g.name+'身陷敌营，攻回关押地可营救旧部。',
    g.name+'随城归队，重列军籍。',g.name+(other?'改投'+other+'。':'随太守另立旗号。')][i];
  entry(s,kind,title,fact+'「'+quote+'」',[g.name],city);
}

function connect(s,kind,a,b,place){
  if(!s.saga||!a||!b||a===b||!supported(s))return;
  const list=s.saga.links;
  const existing=list.find(l=>l.kind===kind&&(l.a===a&&l.b===b||kind==='comrades'&&l.a===b&&l.b===a));
  if(existing){
    if(kind==='feud')delete existing.settled;
    existing.place=place;
    existing.count++;
    existing.last=now(s);
    return;
  }
  list.unshift({kind,a,b,place,count:1,last:now(s)});
  if(list.length>96)list.pop();
}

export function witnessBattle(s,battle,deployed,city,won){
  if(!supported(s)||!s.saga||!battle.tactics||battle.rival||!deployed.length)return;
  const [leader,second]=deployed;
  const rival=battle.units.find(u=>u.side==='enemy'&&u.personId!=null);
  if(won&&second)connect(s,'comrades',leader.name,second.name,city);
  if(!rival)return;
  const old=s.saga.links.find(l=>l.kind==='feud'&&l.a===leader.name&&l.b===rival.name);
  if(!won){
    const renewed=old?.settled;
    connect(s,'feud',leader.name,rival.name,city);
    if(!old||renewed)entry(s,'feud','败军之约',leader.name+'记下了'+rival.name+'的旗号。再度领军击败这位对手，可了却旧怨。',[leader.name,rival.name],city);
  }else if(old&&!old.settled){
    old.settled=now(s);
    entry(s,'reckoning','再会沙场',leader.name+'在'+city+'击败旧敌'+rival.name+'，洗雪'+old.place+'之败。',[leader.name,rival.name],city);
  }
}

export const paths={
  sword:{name:'破阵',text:'累计造成 800 点兵力损失',key:'damage',target:800},
  banner:{name:'常胜',text:'再赢得 2 场战斗',key:'wins',target:2},
  civil:{name:'经世',text:'再办成 3 件政务或差事',key:'deeds',target:3},
  aid:{name:'济军',text:'再治疗 300 兵',key:'healed',target:300},
  plot:{name:'运筹',text:'再成功施计 3 次',key:'tactics',target:3}
};
export function pledgeProgress(s,p){
  const path=paths[p.path];
  return p.done?path.target:Math.min(path.target,Math.max(0,(service(s,p.id)?.[path.key]||0)-p.base));
}
function finishPledges(s){
  for(const p of s.saga.pledges){
    if(p.done||pledgeProgress(s,p)<paths[p.path].target)continue;
    p.done=now(s);
    entry(s,'goal',p.name+' · '+paths[p.path].name,'军令簿上又添一笔。'+paths[p.path].text+'，此志已成。',[p.name]);
  }
}
export function eligibleFollowers(game){
  const s=game.state;
  return game.ownedCities().flatMap(c=>c.generals.filter(g=>onDuty(s,g)&&service(s,g.id)?.serving&&!game.onExpedition(g.id)));
}
export function mentors(game){
  const people=eligibleFollowers(game);
  return people.filter(m=>people.some(p=>p.cityId===m.cityId&&p.level+2<=m.level));
}
export function students(game,id){
  const people=eligibleFollowers(game),teacher=people.find(g=>g.id===id);
  return teacher?people.filter(p=>p.cityId===teacher.cityId&&p.level+2<=teacher.level):[];
}

const founders=['刘备','关羽','张飞'];
function oathSeat(game){
  return game.ownedCities().find(c=>founders.every(name=>c.generals.some(g=>g.name===name&&onDuty(game.state,g)&&!game.onExpedition(g.id))));
}
function audience(game){
  const s=game.state;
  const seat=game.ownedCities().find(c=>c.generals.some(u=>u.name==='刘备'&&onDuty(s,u)&&!game.onExpedition(u.id)));
  const scholar=seat?.generals.find(g=>g.name==='诸葛亮'&&(g.status==='free'&&!g.owner||onDuty(s,g)&&!game.onExpedition(g.id)));
  const lord=seat?.generals.find(g=>g.name==='刘备'&&onDuty(s,g));
  return {seat,scholar,lord};
}
const numbered=['初访 · 柴门','再访 · 风雪','三顾茅庐'];
const letters=[
  '篱外一行新履印，止在溪头。刘备把名帖留在门上，叮嘱从者不要惊动村人。',
  '雪压竹梢，屋里只有一卷摊开的地图。刘备拂去席上落雪，在图上记下沿途流民的去处。',
  '诸葛亮把图转向刘备。两人先谈荆、益山川，待说到百姓归田，窗外已传来第一声鸡鸣。'
];
export function chapters(game){
  const s=game.state,book=s.saga,marks=book?.marks||{};
  const oath=oathSeat(game),{seat,lord,scholar}=audience(game);
  const visits=marks.visit3?3:marks.visit2?2:marks.visit1?1:0;
  const remembered=scholar?.owner===s.player&&!visits;
  const visitReason=!scholar?'刘备与诸葛亮须同在我方一城，孔明可在野或已效力。':
    marks['visit'+visits]===now(s)?'本月已访，下月再来。':lord.stamina<10?'刘备需 10 体力。':'';
  const count=game.ownedCities().length;
  const royal=book?.rank||0;
  const relief=game.ownedCities().filter(c=>c.money>=80&&c.food>=120).sort((a,b)=>a.loyalty-b.loyalty||b.food-a.food)[0];
  const capital=game.ownedCities().find(c=>c.name==='洛阳'||c.name==='长安');
  const need=royal?23:10;
  const seats=game.ownedCities().filter(c=>c.money>=(royal?500:200)&&(!royal||['洛阳','长安'].includes(c.name)));
  const court=seats.sort((a,b)=>b.money-a.money)[0];
  const why=count<need?'尚缺 '+(need-count)+' 城。':royal&&!capital?'须据洛阳或长安。':
    marks.king===now(s)?'封王后次月方可称帝。':!court?'所需金不足。':'';
  return {oath,seat,lord,scholar,court,visits,remembered,items:[
    ...localStories(game),
    ...(marks.foothold&&!marks.petition?[{key:'petition',title:'城外来书',name:s.player,seat:relief,done:false,
      why:relief?'':'须有一城备足 80 金与 120 粮。',rule:'乡里求援，军营也在募人。所选一城拨 80 金、120 粮，赈济可使民忠 +8，募勇可增后备 200 兵。',action:'赈济',other:'募勇'}]:[]),
    {key:'oath',title:'桃园结义',name:'关羽',done:!!marks.oath,why:oath?'':'刘备、关羽、张飞须同驻我方一城。',
      rule:'同饮一盏桃花酒，三人各恢复 15 体力。',action:'共饮盟酒'},
    {key:'visit',title:remembered?'三顾茅庐 · 隆中旧话':numbered[Math.min(visits,2)],name:'诸葛亮',done:!!marks.visit3,
      why:visitReason,rule:remembered?'孔明已出仕，刘备耗 10 体力重温当年对策，孔明忠诚 +5。':
        '每月可访一次，刘备每次耗 10 体力。三访后在野的孔明入仕，若已在职则忠诚 +5。',action:remembered?'重温旧话':'登门拜访'},
    {key:'rank',title:royal===2?'帝业已立':royal?'登坛称帝':'受封为王',name:s.player,done:royal===2,why,
      rule:royal?'据 23 城，洛阳或长安支出 500 金。各城民忠 +5，未缔约势力关系 −12，可能招致合讨。':
        '据 10 城，从一城支出 200 金。各城民忠 +3，未缔约势力关系 −6，可能招致合讨。',action:royal?'称帝':'封王'}
  ]};
}

function courtAction(game,chapter,book){
  const s=game.state,{court,lord,seat,scholar,oath,visits,remembered}=chapter;
  if(chapter.choice==='oath'){
    for(const g of oath.generals)if(founders.includes(g.name)&&onDuty(s,g))g.stamina=Math.min(100,g.stamina+15);
    for(const [a,b] of [['刘备','关羽'],['关羽','张飞'],['张飞','刘备']])connect(s,'brothers',a,b,oath.name);
    return entry(s,'chapter','桃园结义','张飞把酒盏摆成一排。关羽添了第四盏，向地一倾。刘备说，愿来日过此园的人，不必再携刀出门。三人各恢复至多 15 体力。',founders,oath.name,'oath');
  }
  if(chapter.choice==='visit'){
    lord.stamina-=10;
    const n=remembered?3:visits+1;
    let text=letters[n-1];
    if(n===3){
      if(!scholar.owner){
        game.meetOfficer(seat,lord,scholar,true);
        reviewLeads(game,seat);
        game.updateGovernors();
        text+=' 诸葛亮应邀出仕。';
      }else{
        scholar.loyalty=Math.min(100,scholar.loyalty+5);
        text+=' 孔明忠诚提高至 '+scholar.loyalty+'。';
      }
      connect(s,'counsel','刘备','诸葛亮',seat.name);
    }
    return entry(s,'chapter',numbered[n-1]+(remembered?' · 旧话':''),text,['刘备','诸葛亮'],seat.name,'visit'+n);
  }
  const imperial=book.rank===1,price=imperial?500:200,penalty=imperial?12:6;
  court.money-=price;
  book.rank++;
  for(const city of game.ownedCities())city.loyalty=Math.min(100,city.loyalty+(imperial?5:3));
  let offended=0;
  for(const {name} of standings(game)){
    if(name===game.player||isProtected(game,name,game.player))continue;
    adjust(game,game.player,name,-penalty,0);
    offended++;
  }
  const title=s.player+(imperial?'登坛称帝':'受封为王');
  return entry(s,'chapter',title,court.name+'支出 '+price+' 金，治下民忠各提高至多 '+(imperial?5:3)+'。'+
    (offended?'有 '+offended+' 家诸侯拒贺，关系 −'+penalty+'。留意接壤诸侯合讨的消息。':'诸侯皆有约在身。'),[s.player],court.name,imperial?'emperor':'king');
}

export function sagaOrder(game,action,{id,path,student,choice}={}){
  const s=game.state;
  if(!supported(s)||s.battle||s.pendingMonth||s.succession||s.winner||s.rivalBattle)throw Error('当前无法议事');
  const followers=eligibleFollowers(game);
  const person=followers.find(p=>p.id===id);
  const pledges=s.saga?.pledges||[];
  if(action==='vow'){
    const option=vowOptions(s,followers).find(o=>o.tale.key===id);
    if(!option?.together||option.vow||!Object.hasOwn(vowPaths,choice))throw Error('须两人同城在职，且未立过此约');
    beginSaga(s);
    const {pair,tale}=option,city=game.city(pair[0].cityId);
    (s.saga.vows??=[]).push({key:id,path:choice,date:now(s),ids:pair.map(g=>g.id)});
    return entry(s,'chapter',tale.title,tale.names.join('与')+'立约「'+vowPaths[choice]+'」。'+tale[choice],tale.names,city.name).text;
  }
  if(action==='claim'){
    const goal=stageView(s),city=game.ownedCities().find(c=>String(c.id)===id);
    if(!goal||String(goal.index)!==path||goal.value<goal.target||!city||!['money','food'].includes(choice)||
      s.saga?.claims?.at(-1)?.date===now(s))throw Error('请核对目标进度、入库城池和本月领取记录');
    beginSaga(s);
    if(city[choice]+goal[choice]>(choice==='money'?30000:65535))throw Error('库容不足，请换一座城或换一种赏赐');
    city[choice]+=goal[choice];
    (s.saga.claims??=[]).push({index:goal.index,city:city.name,date:now(s),choice});
    return entry(s,'goal',goal.title,city.name+'收到'+goal[choice]+(choice==='money'?'金':'粮')+'。',[],city.name).text;
  }
  if(action==='pledge'){
    if(!person||!Object.hasOwn(paths,path)||pledges.some(p=>p.id===id))throw Error('请选尚未立志的在职武将');
    if(pledges.filter(p=>!p.done).length>=3)throw Error('至多同时立下三志');
    beginSaga(s);
    s.saga.pledges.push({id,name:person.name,path,base:service(s,id)[paths[path].key],start:now(s)});
    return person.name+'立志 · '+paths[path].text;
  }
  if(action==='drop'){
    const index=pledges.findIndex(p=>p.id===id&&!p.done);
    if(index<0)throw Error('没有可撤下的志向');
    return pledges.splice(index,1)[0].name+'已撤下未竟之志。';
  }
  if(action==='teach'){
    const pupil=students(game,id).find(p=>p.id===student);
    if(!pupil||!person||person.stamina<15||s.saga?.lastLesson===now(s))throw Error('每月可授业一次，师者须高两级且有 15 体力');
    beginSaga(s);
    person.stamina-=15;
    s.saga.lastLesson=now(s);
    const city=game.city(person.cityId).name;
    connect(s,'mentor',person.name,pupil.name,city);
    // Apply the same 100 XP threshold immediately, before the ordinary monthly drill.
    pupil.experience=(pupil.experience||0)+12;
    if(pupil.experience>=100){
      pupil.level++;
      pupil.experience-=100;
      s.chronicle.officers[pupil.id].level=pupil.level;
      careerLevel(s,pupil,arts[artId(pupil)]?.name,city);
    }
    return entry(s,'mentor','灯下传书',person.name+'耗 15 体力，与'+pupil.name+'覆看旧战图。'+pupil.name+'获得 12 点经验。',[person.name,pupil.name],city).text;
  }
  const chapter=chapters(game),card=chapter.items.find(c=>c.key===action);
  if(!card||card.done)throw Error('此事已毕');
  if(card.why)throw Error(card.why);
  beginSaga(s);
  if(action==='petition'){
    if(!['relief','levy'].includes(choice))throw Error('请选择赈济或募勇');
    const c=card.seat,levy=choice==='levy',field=levy?'troops':'loyalty';
    const value=Math.min(levy?200:8,(levy?65535:100)-c[field]);
    if(value<=0)throw Error('已到上限，未支出钱粮。');
    c.money-=80;c.food-=120;c[field]+=value;
    return entry(s,'chapter',levy?'城外来书 · 募勇':'城外来书 · 赈济',
      (levy?'老兵在城门支起一张木案，把应募人的乡里和家书一并记下。':'开仓那天，守门的兵卒解下腰带，替老人扎牢了米袋。')+
      c.name+'支出 80 金、120 粮，'+(levy?'后备兵':'民忠')+' +'+value+'。',[s.player],c.name,'petition').text;
  }
  if(card.story){
    const city=card.seat;
    city.food-=60;
    city.loyalty=Math.min(100,city.loyalty+3);
    for(const g of city.generals)if(card.names.includes(g.name)&&onDuty(s,g))g.loyalty=Math.min(100,g.loyalty+3);
    for(const name of card.names.slice(1))connect(s,'counsel',card.names[0],name,city.name);
    return entry(s,'chapter',card.title,card.story+' '+city.name+'用粮 60，民忠与同议诸将忠诚各提高至多 3。',card.names,city.name,card.key).text;
  }
  return courtAction(game,{...chapter,choice:action},s.saga).text;
}

export const thresholds=[
  [3,'foothold','三城相望','三座城楼同时举火，信使第一次可以在自家驿站换马。'],
  [6,'province','一方之主','各地舆图已经铺满书案。诸侯往来问讯，也有人悄悄丈量边境。'],
  [13,'rivals','问鼎中原','军报从三面送到。今天新开的粮道，或许正是来日的命脉。'],
  [23,'hegemony','四海归心','使者携印绶而来，问旧日的郡守与吏员可否留任。']
];

export function settleSaga(game,events){
  const s=game.state;
  if(!supported(s))return;
  beginSaga(s);
  const count=game.ownedCities().length;
  const fresh=thresholds.filter(([need,key])=>count>=need&&!s.saga.marks[key]);
  const goal=stageView(s);
  if(goal&&goal.value>=goal.target&&s.saga.notifiedStage!==goal.index&&!s.winner){
    s.saga.notifiedStage=goal.index;
    events.push({type:'saga',ruler:s.player,title:'本卷目标 · '+goal.title,
      text:'目标已达成。点君主头像，在「大事」中选城领取 '+goal.money+' 金或 '+goal.food+' 粮。'});
  }
  for(const [,key,title,text] of fresh)entry(s,'stage',title,text,[s.player],'',key);
  if(fresh.length){
    const [,,title,text]=fresh.at(-1);
    events.push({type:'saga',ruler:s.player,title,text});
  }
  const prior=s.saga.pledges.filter(p=>p.done).length;
  finishPledges(s);
  const completed=s.saga.pledges.filter(p=>p.done).length-prior;
  if(completed)events.push({type:'saga',ruler:s.player,title:'将星有志',text:completed+' 位武将完成志向，可从君主头像查看。'});
}
export function trackCoalition(game,a,b,target){
  const s=game.state;
  if(!s.saga||![a,b,target].includes(s.player))return;
  entry(s,'coalition',target===s.player?'诸侯合讨':'联兵讨伐',a+'与'+b+'议定共讨'+target+'。四个月内两军可相邀合围，停战或疆界变化可能使军约失效。',[a,b,target]);
}

const tags=[...localChapters.map(c=>c[0]),'petition','oath','visit1','visit2','visit3','king','emperor',...thresholds.map(t=>t[1])];
const eventKinds=[...serviceKinds,'feud','reckoning','goal','mentor','stage','chapter','coalition'];
const linkKinds=['mentor','feud','comrades','brothers','counsel'];
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const string=(x,max=64)=>typeof x==='string'&&x.length<=max;
const array=(x,n)=>Array.isArray(x)&&x.length<=n;
export function validSaga(book,limit=1e7,officers){
  if(book===undefined)return true;
  if(!book||book.version!==1||!integer(book.rank,0,2)||!array(book.events,72)||!array(book.links,96)||!array(book.pledges,1000))return false;
  const m=book.marks,date=n=>integer(n,1,limit);
  if(!validGoals(book,date,officers))return false;
  if(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).some(k=>!tags.includes(k)||!date(m[k])))return false;
  if(m.petition&&(!m.foothold||m.petition<m.foothold))return false;
  if(!!m.king!==(book.rank>0)||!!m.emperor!==(book.rank===2)||m.emperor&&m.emperor<=m.king||
    m.visit2&&(!m.visit1||m.visit1>=m.visit2)||m.visit3&&m.visit1&&(!m.visit2||m.visit2>=m.visit3)||
    book.lastLesson!==undefined&&!date(book.lastLesson))return false;
  const seen=new Set();
  let last=limit;
  for(const e of book.events){
    if(!e||!eventKinds.includes(e.kind)||!date(e.date)||e.date>last||!string(e.title,128)||!string(e.text,512)||
      !string(e.place)||!array(e.names,3)||!e.names.every(n=>string(n)))return false;
    if(e.mark!==undefined){
      if(!tags.includes(e.mark)||seen.has(e.mark)||m[e.mark]!==e.date)return false;
      seen.add(e.mark);
    }
    last=e.date;
  }
  if(seen.size!==Object.keys(m).length)return false;
  for(const l of book.links)if(!l||!linkKinds.includes(l.kind)||!string(l.a)||!string(l.b)||l.a===l.b||
    !string(l.place)||!date(l.last)||!integer(l.count,1,1e7)||(l.settled!==undefined&&(l.kind!=='feud'||!date(l.settled)||l.settled<l.last)))return false;
  const ids=new Set();
  for(const p of book.pledges){
    if(!p||!string(p.id)||!string(p.name)||ids.has(p.id)||!Object.hasOwn(paths,p.path)||!date(p.start)||!integer(p.base,0,1e9)||
      p.done!==undefined&&(!date(p.done)||p.done<p.start))return false;
    if(officers){
      const officer=Object.hasOwn(officers,p.id)&&officers[p.id];
      if(!officer?.career||officer.name!==p.name||officer.career[paths[p.path].key]<p.base+(p.done?paths[p.path].target:0))return false;
    }
    ids.add(p.id);
  }
  return book.pledges.filter(p=>!p.done).length<=3;
}

export function validateSaga(s){
  if(s.saga!==undefined&&!validSaga(s.saga,monthIndex(s),s.chronicle?.officers))throw Error('人物故事或阶段成就记录损坏');
}
