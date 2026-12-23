import {localChapters} from './SagaChapters.js';
import {reviewLeads} from './Discovery.js';
import {adjust,isProtected,standings} from './Treaties.js';
import {monthIndex} from './Recovery.js';

// State belongs to one campaign. Replays, AI's temporary player views,
// tactical previews and the legacy engine never acquire a second diary.
const supported=s=>s.ruleset==='baye2'&&s.chronicle&&!s.practice&&!s.artPractice;
const now=s=>monthIndex(s.pendingMonth||s);
const onDuty=(s,g)=>g?.owner===s.player&&g.status==='active';
const rankNames=['诸侯','王','皇帝'];
export const titleOf=s=>s.saga?.rank ? rankNames[s.saga.rank] : s.saga?.marks.province ? '一方之主' : '诸侯';
export function beginSaga(s){
  if(supported(s))s.saga??={version:2,rank:0,marks:{},events:[],feuds:[]};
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

export function rematchLine(s,battle){
  if(!supported(s)||!s.saga?.feuds.length||!battle.tactics||battle.rival)return;
  const leader=battle.units.find(u=>u.side==='player'&&u.personId&&
    (battle.mode==='defend'||!battle.contingents||u.originCityId===battle.fromId))?.name;
  const enemy=battle.units.find(u=>u.side==='enemy'&&u.personId)?.name;
  const feud=s.saga.feuds.find(f=>f.a===leader&&f.b===enemy);
  if(feud)return leader+'：「'+enemy+'，'+feud.place+'一败，今日定要讨回来！」';
}

// Remember only unresolved rivalries. The defeat and rematch are both in the journal.
export function witnessBattle(s,battle,deployed,city,won){
  if(!supported(s)||!s.saga||!battle.tactics||battle.rival||!deployed.length)return;
  const leader=deployed[0].name,rival=battle.units.find(u=>u.side==='enemy'&&u.personId!=null)?.name;
  if(!rival||leader===rival)return;
  const list=s.saga.feuds,index=list.findIndex(l=>l.a===leader&&l.b===rival);
  if(won){
    if(index<0)return;
    const [old]=list.splice(index,1);
    entry(s,'reckoning','再会沙场',leader+'在'+city+'击败旧敌'+rival+'，洗雪'+old.place+'之败。',[leader,rival],city);
  }else{
    if(index>=0)list.splice(index,1);
    else entry(s,'feud','败军之约',leader+'记下了'+rival+'的旗号。再度领军击败这位对手，可了却旧怨。',[leader,rival],city);
    list.unshift({a:leader,b:rival,place:city});
    if(list.length>96)list.pop();
  }
}

const founders=['刘备','关羽','张飞'];
const numbered=['初访 · 柴门','再访 · 风雪','三顾茅庐'];
const letters=[
  '篱外一行新履印，止在溪头。刘备把名帖留在门上，叮嘱从者不要惊动村人。',
  '雪压竹梢，屋里只有一卷摊开的地图。刘备拂去席上落雪，在图上记下沿途流民的去处。',
  '诸葛亮把图转向刘备。两人先谈荆、益山川，待说到百姓归田，窗外已传来第一声鸡鸣。'
];

const milestones=[
  [3,'foothold','三城相望','三座城楼同时举火，信使第一次可以在自家驿站换马。'],
  [6,'province','一方之主','六城相连，四方诸侯遣使来贺。']
];

// Automatic stories never spend city resources, stamina or an officer's order.
export function settleSaga(game,events){
  const s=game.state;
  if(!supported(s))return;
  beginSaga(s);
  const cities=game.ownedCities(),marks=s.saga.marks;
  const announce=e=>events.push({type:'saga',ruler:s.player,title:e.title,text:e.text});
  let latest;
  for(const [need,key,title,text] of milestones){
    if(cities.length>=need&&!marks[key])latest=entry(s,'stage',title,text,[s.player],'',key);
  }
  if(latest)announce(latest);
  if(s.winner||cities.length===s.cities.length)return;
  const posts=new Map();
  for(const city of cities)for(const g of city.generals){
    if(onDuty(s,g)&&!game.onExpedition(g.id))posts.set(g.name,{city,g});
  }
  const together=names=>{
    const city=posts.get(names[0])?.city;
    return city&&names.every(n=>posts.get(n)?.city===city)?city:null;
  };
  const garden=together(founders);
  if(garden&&!marks.oath){
    for(const name of founders){
      const {g}=posts.get(name);
      g.stamina=Math.min(100,g.stamina+15);
    }
    announce(entry(s,'chapter','桃园结义','刘备、关羽、张飞同饮盟酒，誓共生死。三人各恢复至多 15 体力。',founders,garden.name,'oath'));
  }
  const host=posts.get('刘备');
  if(host&&!marks.visit3&&marks.visit1!==now(s)&&marks.visit2!==now(s)){
    const {city,g}=host;
    const scholar=city.generals.find(p=>p.name==='诸葛亮'&&p.status==='free'&&!p.owner);
    const serving=posts.get('诸葛亮');
    if(scholar||serving?.city===city){
      const n=scholar?(marks.visit2?3:marks.visit1?2:1):3;
      let text=letters[n-1];
      if(n===3&&scholar){
        game.meetOfficer(city,g,scholar,true);
        reviewLeads(game,city);
        game.updateGovernors();
        text+=' 诸葛亮应邀出仕。';
      }else if(!scholar){
        const gain=Math.min(5,100-serving.g.loyalty);
        serving.g.loyalty+=gain;
        if(gain)text+=' 孔明忠诚 +'+gain+'。';
      }
      announce(entry(s,'chapter',scholar?numbered[n-1]:'隆中旧话',text,['刘备','诸葛亮'],city.name,'visit'+n));
    }
  }
  // Minor anecdotes belong to the journal, not a queue of monthly popups.
  for(const [key,title,names,story] of localChapters){
    const seat=together(names);
    if(seat&&!marks[key])entry(s,'chapter',title,story,names,seat.name,key);
  }
}

const ranks=[
  {title:'受封为王',action:'接受王印',mark:'king',need:10,cost:200,loyalty:3,penalty:6},
  {title:'登坛称帝',action:'登坛称帝',mark:'emperor',need:23,cost:500,loyalty:5,penalty:12}
];

function eligibleCourt(game){
  const s=game.state,book=s.saga;
  if(!supported(s)||!book||s.battle||s.rivalBattle||s.pendingMonth||s.succession||s.winner)return;
  const rank=ranks[book.rank],cities=game.ownedCities();
  if(!rank||cities.length<rank.need||book.marks.king===monthIndex(s))return;
  const city=cities.filter(c=>c.money>=rank.cost&&(!book.rank||['长安','洛阳'].includes(c.name)))
    .sort((a,b)=>b.money-a.money)[0];
  if(city)return {...rank,city,count:cities.length};
}

// Open only after the month and any interrupted battles have fully settled.
export function inviteToCourt(game){
  const s=game.state,book=s.saga;
  if(!book)return;
  const month=monthIndex(s);
  delete book.invited;
  if(book.deferred&&month-book.deferred<3)return;
  if(eligibleCourt(game))book.invited=month;
}

export function courtOffer(game){
  if(game.state.saga?.invited===monthIndex(game.state))return eligibleCourt(game);
}

export function answerCourt(game,choice,mark,cityId){
  const s=game.state,offer=courtOffer(game);
  if(!offer||offer.mark!==mark||offer.city.id!==cityId||!['accept','defer'].includes(choice))
    throw Error('封爵条件已变，请重新核对。');
  const book=s.saga;
  delete book.invited;
  if(choice==='defer'){
    book.deferred=monthIndex(s);
    return '暂缓议礼，三个月后再议。';
  }
  delete book.deferred;
  const {city,cost,penalty,loyalty}=offer;
  city.money-=cost;
  book.rank++;
  for(const c of game.ownedCities())c.loyalty=Math.min(100,c.loyalty+loyalty);
  let offended=0;
  for(const {name} of standings(game)){
    if(name===game.player||isProtected(game,name,game.player))continue;
    adjust(game,game.player,name,-penalty,0);
    offended++;
  }
  const title=s.player+offer.title;
  entry(s,'chapter',title,city.name+'支出 '+cost+' 金，治下民忠各提高至多 '+loyalty+'。'+
    (offended?'有 '+offended+' 家诸侯拒贺，关系 −'+penalty+'。留意接壤诸侯合讨的消息。':'诸侯皆有约在身。'),[s.player],city.name,mark);
  return title+'，各城民忠至多提升 '+loyalty+' 点。';
}

export function trackCoalition(game,a,b,target){
  const s=game.state;
  if(!s.saga||![a,b,target].includes(s.player))return;
  entry(s,'coalition',target===s.player?'诸侯合讨':'联兵讨伐',a+'与'+b+'议定共讨'+target+'。四个月内两军可相邀合围，停战或疆界变化可能使军约失效。',[a,b,target]);
}

const tags=[...localChapters.map(c=>c[0]),'oath','visit1','visit2','visit3','king','emperor',...milestones.map(t=>t[1])];
const eventKinds=[...serviceKinds,'feud','reckoning','stage','chapter','coalition'];
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const string=(x,max=64)=>typeof x==='string'&&x.length<=max;
const array=(x,n)=>Array.isArray(x)&&x.length<=n;
export function validSaga(book,limit=1e7){
  if(book===undefined)return true;
  if(!book||book.version!==2||!integer(book.rank,0,2)||!array(book.events,72)||!array(book.feuds,96))return false;
  const m=book.marks,date=n=>integer(n,1,limit);
  if(book.invited!==undefined&&(!date(book.invited)||book.rank===2)||
    book.deferred!==undefined&&(!date(book.deferred)||book.rank===2||book.invited!==undefined&&book.invited-book.deferred<3))return false;
  if(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).some(k=>!tags.includes(k)||!date(m[k])))return false;
  if(!!m.king!==(book.rank>0)||!!m.emperor!==(book.rank===2)||m.emperor&&m.emperor<=m.king||
    m.visit2&&(!m.visit1||m.visit1>=m.visit2)||m.visit3&&m.visit1&&(m.visit2||m.visit1)>=m.visit3)return false;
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

  const pairs=new Set();
  for(const feud of book.feuds){
    if(!feud||!string(feud.a)||!string(feud.b)||feud.a===feud.b||!string(feud.place))return false;
    const key=JSON.stringify([feud.a,feud.b]);
    if(pairs.has(key))return false;
    pairs.add(key);
  }
  return true;
}

export function validateSaga(s){
  if(!validSaga(s.saga,monthIndex(s)))throw Error('人物纪事或封爵记录损坏');
}
