import {additionalOfficer,extraCast,disciplines59,arms59,customName} from './ScenarioPeople.js';
import {newStreams,draw} from './CampaignRandom.js';

export const scenarioNames=['董卓弄权','曹操崛起','赤壁之战','三国鼎立','群英荟萃','黄巾之乱','官渡之战','汉中之战','星落五丈原'];
// These are adaptations on the game's 38-city map. Each court's first
// settlement is its capital. Named detachments override their source roster.
export const chapters={
  4:{year:190,base:0,tag:'异世争锋',intro:'历代英杰齐聚，十二路诸侯分据四方。换一枚种子，重排主公、都城和军团。',
    founders:'刘备 曹操 孙权 董卓 袁绍 袁术 刘表 张角 马腾 刘禅 孙坚 曹丕 刘璋 孟获 吕布 公孙瓒 孙策 张鲁 司马懿 姜维 曹叡 诸葛亮 陆逊 邓艾',
    regions:['西凉 安定 天水','北平 襄平','南皮 邺 平原','洛阳 河内 晋阳','濮阳 许昌','徐州 下邳 北海','长安 汉中','成都 梓潼 巴郡','襄阳 宛城 江夏','寿春 庐江','建业 吴 会稽','长沙 武陵 零陵']},
  5:{year:184,base:0,tag:'苍天已死',intro:'张角据邺，二弟分守颍川、南阳。前两年，任一方据有三处坛场中的两处，便能按季募兵。',
    seats:{张角:'邺 许昌 宛城',何进:'洛阳 长安 河内',皇甫嵩:'濮阳 小沛',卢植:'北平 南皮',朱儁:'下邳 寿春',董卓:'安定 天水',刘备:'平原',曹操:'徐州',孙坚:'长沙',袁绍:'北海',刘焉:'成都 梓潼',刘表:'襄阳 江夏',马腾:'西凉'},
    posts:{邺:'张角 程远志 管亥 裴元绍',许昌:'张宝 波才 刘辟',宛城:'张梁 龚都',洛阳:'何进 王允 袁术',濮阳:'皇甫嵩 朱灵',北平:'卢植 公孙瓒',下邳:'朱儁 陶谦',徐州:'曹操 夏侯惇 夏侯渊 曹仁',平原:'刘备 关羽 张飞',安定:'董卓 李儒',北海:'袁绍 颜良 文丑'},
    transfers:{公孙瓒:'卢植',公孙度:'卢植',张杨:'何进',孔融:'袁绍',王匡:'何进',韩馥:'卢植',陶谦:'朱儁',刘岱:'皇甫嵩',袁术:'何进',张邈:'皇甫嵩'},
    points:['邺','许昌','宛城'],award:'兵',amount:150,interval:3,years:2,goal:'据有两处坛场，各增后备 150 兵',reason:'争夺坛场'},
  6:{year:200,base:1,tag:'乌巢断粮',intro:'袁绍自邺南下，曹操据许昌迎战。河内、濮阳是两路粮站，先夺其一，便可养兵持久。',
    seats:{袁绍:'邺 北平 晋阳 平原 南皮 河内 北海',曹操:'许昌 长安 洛阳 濮阳 徐州 下邳 宛城 寿春',马腾:'天水 西凉 安定',公孙度:'襄平',刘备:'小沛',张鲁:'汉中',孙权:'建业 吴 庐江 会稽',刘璋:'成都 梓潼 棉竹 巴郡',刘表:'襄阳 江夏 长沙'},
    posts:{邺:'袁绍 田丰 许攸',河内:'颜良 文丑 淳于琼 张郃 高览 沮授',濮阳:'曹仁 张辽 徐晃 于禁',许昌:'曹操 荀彧 荀攸 贾诩 张绣',小沛:'刘备 关羽 张飞 孙乾',建业:'孙权 周瑜 张昭 太史慈',北海:'袁谭',洛阳:'孔融'},
    transfers:{吕布:'曹操',张绣:'曹操',孙策:'孙权',韩玄:'刘表',袁术:'曹操',李傕:'曹操',孔融:'袁绍',张邈:'曹操'},
    absent:'吕布 高顺 陈宫 曹性 魏续 侯成 袁术 纪灵 俞涉 孙策 李傕 郭汜 典韦 张邈 张超 韩馥 刘岱 乔瑁 袁遗 牛辅 李肃 刘繇 杨奉 曹豹',
    points:['河内','濮阳'],award:'粮',amount:120,interval:3,years:4,goal:'各粮站每季补粮 120',reason:'截断粮道'},
  7:{year:219,base:2,tag:'定军夺隘',intro:'刘备出梓潼，夏侯渊守汉中。打通梓潼、汉中、长安一线，山道补给便可随军北上。',
    seats:{曹操:'长安 汉中 北平 晋阳 平原 南皮 北海 河内 邺 濮阳 徐州 洛阳 许昌 宛城 寿春 天水 西凉 安定 下邳 小沛 襄阳',刘备:'梓潼 成都 棉竹 巴郡 武陵 零陵',孙权:'建业 吴 江夏 庐江 会稽 长沙 柴桑 桂阳 豫章',公孙康:'襄平'},
    posts:{长安:'曹操 曹真 司马懿 贾诩',汉中:'夏侯渊 张郃 徐晃 郭淮 张鲁',梓潼:'刘备 黄忠 法正 赵云 魏延 马超',成都:'诸葛亮 李严 蒋琬 刘禅',巴郡:'张飞 马岱',武陵:'关羽 关平 周仓 廖化',襄阳:'曹仁 庞德 于禁 文聘',建业:'孙权 陆逊',江夏:'吕蒙 甘宁'},
    transfers:{马腾:'曹操',张鲁:'曹操',刘璋:'刘备',金旋:'刘备',刘度:'刘备',韩玄:'孙权',赵范:'孙权'},
    absent:'马腾 韩遂 周瑜 鲁肃 庞统 刘琦 荀彧 荀攸 孔融 张绣 曹纯 陈琳 黄盖 程普 太史慈 刘度 金旋 赵范 韩玄 高沛 杨怀 王累 张任 张松',
    points:['梓潼','汉中','长安'],award:'粮',amount:160,interval:3,years:5,goal:'占汉中及相邻一端，各补粮 160',reason:'扼守蜀道'},
  8:{year:234,base:3,tag:'北伐遗志',intro:'诸葛亮与姜维北出汉中，司马懿坐镇长安。首年末若诸葛亮与姜维同效力于汉中之主，姜维将承接兵法。启用史寿时，孔明年末辞世。',
    seats:{曹叡:'洛阳 北平 晋阳 平原 南皮 北海 天水 河内 长安 邺 濮阳 徐州 许昌 宛城 寿春 西凉 安定 下邳 小沛 襄阳',刘禅:'成都 汉中 梓潼 棉竹 巴郡 云南',孙权:'建业 吴 江夏 庐江 会稽 武陵 长沙 柴桑 零陵 桂阳 豫章',公孙渊:'襄平'},
    posts:{洛阳:'曹叡 司马师 司马昭',长安:'司马懿 郭淮 夏侯霸 孙礼',天水:'邓艾',成都:'刘禅 蒋琬 费祎 董允',汉中:'诸葛亮 姜维 魏延 王平 杨仪 吴懿 马岱',建业:'孙权 陆逊 诸葛恪',襄平:'公孙渊 公孙恭',襄阳:'文聘',云南:'孟获 祝融夫人'},
    transfers:{曹丕:'曹叡',公孙康:'公孙渊',孟获:'刘禅'},
    absent:'曹丕 公孙康 赵云 马超 马谡 张苞 关兴 张郃 曹仁 曹洪 曹休 曹彰 曹植 曹真 夏侯尚 陈琳 贾诩 许褚 程昱 乐进 徐晃 于禁 钟繇 蒯越 荀攸 毛玠 陈登 崔琰 郝昭 王双 王粲 杨松 张卫 王修 鲁肃 吕蒙 周泰 朱治 吕范 黄盖 韩当 程普 徐盛 凌统 蒋钦 陈武 简雍 李恢 高沛 杨怀 朵思大王 兀突骨 金环三结 董荼那 阿会喃 忙牙长 朱褒',
    points:['汉中','长安','天水'],award:'兵',amount:120,interval:3,years:3,goal:'据有两处要地，各增后备 120 兵',reason:'争夺陇右'}
};
const copy=obj=>JSON.parse(JSON.stringify(obj));
const split=s=>s?s.split(' '):[];
function shuffle(list,rng){
  for(let i=list.length-1;i>0;i--){
    const j=Math.floor(draw(rng,'world')*(i+1));
    [list[i],list[j]]=[list[j],list[i]];
  }
  return list;
}
const appoint=(g,c,owner)=>{
  Object.assign(g,{cityId:c.id,owner,status:owner?'active':'free',loyalty:owner?g.name===owner?100:Math.max(76,g.loyalty):0});
  if(owner)delete g.searchTroops;
  else g.searchTroops=100;
  c.generals.push(g);
};
const recompute=c=>{
  const staff=c.generals.filter(g=>g.owner);
  c.troops=(c.owner?1500:0)+staff.length*c.initialGeneralTroops;
  c.governor=staff.find(p=>p.name===c.owner)?.name||staff[0]?.name||'';
  if(c.owner){c.food=Math.max(950,c.food);c.money=Math.max(240,c.money);}
  delete c.inquiries;
};
const wholeRoster=s=>s.cities.flatMap(c=>c.generals).concat(s.arrivals.map(a=>a.general));
const detached=g=>({...copy(g),equipment:[],troops:0,age:Math.max(16,g.age||24)});
function setUp(s,seats){
  for(const c of s.cities){
    c.generals=[];c.owner=null;
  }
  for(const [owner,names] of Object.entries(seats))for(const name of split(names)){
    const city=s.cities.find(c=>c.name===name);
    if(!city||city.owner)throw Error('重叠封地 '+name);
    city.owner=owner;
  }
  s.rulers=Object.keys(seats);
}
function allStars(s,people,rng){
  const chapter=chapters[4];
  const rulers=shuffle(split(chapter.founders),rng).slice(0,chapter.regions.length);
  const seats=Object.fromEntries(rulers.map((name,i)=>[name,chapter.regions[i]]));
  setUp(s,seats);
  const army=s.cities.filter(c=>c.owner);
  for(const name of rulers){
    const city=army.find(c=>c.name===split(seats[name])[0]);
    appoint(people.get(name),city,name);
    people.delete(name);
  }
  const spots=shuffle(army,rng);
  for(const [i,g] of shuffle([...people.values()],rng).entries()){
    const city=spots[i%spots.length];
    // The final fifth remain available for searches across the map.
    if(i<Math.floor(people.size*.8))appoint(g,city,city.owner);
    else appoint(g,s.cities[Math.floor(draw(rng,'world')*s.cities.length)],null);
  }
  s.arrivals=[];
}

function compose(catalog,id,seed){
  const part=chapters[id],s=copy(catalog.scenarios[part.base]);
  const people=new Map(),extra=new Map(),pool=new Map();
  for(const source of catalog.scenarios.slice(0,4))for(const g of wholeRoster(source))pool.set(g.name,detached(g));
  for(const name of Object.keys(extraCast))extra.set(name,additionalOfficer(name,'new-'+name));
  for(const c of s.cities)for(const g of c.generals){
    people.set(g.name,g);
    g.age=Math.max(1,g.age+part.year-s.year);
  }
  for(const a of s.arrivals){
    if(a.year<=part.year){
      a.general.age+=part.year-a.year;
      people.set(a.general.name,a.general);
    }
  }
  s.arrivals=s.arrivals.filter(a=>a.year>part.year);
  s.id=id;s.year=part.year;if(id===4)s.draftSeed=seed;
  if(id===4){
    for(const [name,g] of [...pool,...extra])if(!people.has(name))people.set(name,g);
    allStars(s,people,newStreams(seed));
  }else{
    if(id===5)for(const [name,g] of extra)people.set(name,g);
    setUp(s,part.seats);
    const absent=new Set(split(part.absent));
    for(const [cityName,keys] of Object.entries(part.posts)){
      const city=s.cities.find(c=>c.name===cityName);
      for(const name of split(keys)){
        const g=people.get(name)||pool.get(name);
        if(!g)throw Error('缺少列传 '+name);
        appoint(g,city,city.owner);
        people.delete(name);
        s.arrivals=s.arrivals.filter(a=>a.general.name!==name);
      }
    }
    for(const g of people.values()){
      const home=s.cities[g.cityId]||s.cities[[...g.name].reduce((n,ch)=>n+ch.codePointAt(0),0)%s.cities.length];
      if(absent.has(g.name)){
        home.items.push(...g.equipment.map(item=>({...item,found:false})));
        continue;
      }
      if(g.age<16){
        const year=part.year+16-g.age;
        Object.assign(g,{age:16,status:'free',owner:null,loyalty:0,searchTroops:100});
        s.arrivals.push({year,cityId:home.id,general:g});
        continue;
      }
      const ruler=part.transfers[g.owner]||g.owner;
      const lands=s.cities.filter(c=>c.owner&&c.owner===ruler);
      if(!lands.length)appoint(g,home,null);
      else {
        const capital=split(part.seats[ruler])[0];
        appoint(g,g.name===ruler?lands.find(c=>c.name===capital):
          home.owner===ruler?home:lands.sort((a,b)=>a.generals.length-b.generals.length)[0],ruler);
      }
    }
    // Fill outposts from their own capital, never by copying a commander.
    for(const c of s.cities)if(c.owner&&!c.generals.some(g=>g.owner)){
      const land=s.cities.filter(x=>x.owner===c.owner);
      const candidates=x=>x.generals.filter(g=>g.owner);
      const donor=land.sort((a,b)=>candidates(b).length-candidates(a).length)[0];
      const g=candidates(donor).reverse().find(p=>p.name!==c.owner);
      if(!g||candidates(donor).length<2)throw Error('空缺守将 '+c.name);
      donor.generals.splice(donor.generals.indexOf(g),1);
      appoint(g,c,c.owner);
    }
  }
  let index=0;
  for(const g of wholeRoster(s))g.id='exp-'+id+'-'+index++;
  for(const c of s.cities)recompute(c);
  for(const ruler of s.rulers)if(!s.cities.some(c=>c.owner===ruler&&c.generals.some(g=>g.name===ruler&&g.owner===ruler)))
    throw Error('君主未就位 '+ruler);
  return s;
}
export function expandedCatalog(catalog,seed=5901) {
  const base={...catalog,scenarios:catalog.scenarios.slice(0,4)};
  return {...base,scenarios:[...base.scenarios,...[4,5,6,7,8].map(id=>compose(base,id,seed))]};
}

export const defaultRules=()=>({shufflePeople:false,shuffleItems:false,single:false,years:0,
  lifetime:false,casualty:'normal',king:null,vassal:null});
const choices=['normal','safe','fierce'];
function verifyRules(o){
  const valid=p=>p===null || p&&customName(p.name)&&Object.hasOwn(disciplines59,p.build)&&arms59.includes(p.arms);
  if(!o||!['shufflePeople','shuffleItems','single','lifetime'].every(k=>typeof o[k]==='boolean')||
    ![0,5,10,15,20].includes(o.years)||!choices.includes(o.casualty)||
    !valid(o.king)||!valid(o.vassal)||o.king&&o.king.name===o.vassal?.name)
    throw Error('请核对开局规则。自建姓名须为 2 至 4 个汉字，不能与其他人物重名。');
}
export function validateReplay(s) {
  const r=s.replay;
  if(r===undefined&&s.scenarioId<4)return;
  verifyRules(r);
  const part=chapters[s.scenarioId];
  const candidates=s.scenarioId===4&&Number.isInteger(r.seed)&&r.seed>=0&&r.seed<=0xffffffff?
    shuffle(split(part.founders),newStreams(r.seed)).slice(0,part.regions.length):part?.seats?Object.keys(part.seats):null;
  if(candidates&&!candidates.includes(r.origin)||s.chronicle&&s.chronicle.founder!==(r.king?.name||r.origin)||
    r.king&&s.chronicle&&!Object.values(s.chronicle.officers).some(p=>p.name===r.origin)||
    !Number.isInteger(s.scenarioId)||s.scenarioId<0||s.scenarioId>=scenarioNames.length||
    r.version!==1||typeof r.origin!=='string'||!r.origin||r.origin.length>16||r.scenario!==s.scenarioId||
    !Number.isInteger(r.seed)||r.seed<0||r.seed>0xffffffff||
    r.years&&s.year>=s.scenarioStartYear+r.years&&!s.winner||
    s.scenarioStartYear!==([190,198,208,225][s.scenarioId]??chapters[s.scenarioId]?.year)||
    s.year<s.scenarioStartYear||r.lifetime&&s.scenarioId===4||
    r.timedOut!==undefined&&(r.timedOut!==true||!r.years||s.winner!=='defeat'||s.year<s.scenarioStartYear+r.years))
    throw Error('剧本与挑战记录损坏');
  for(const g of [...s.cities.flatMap(c=>c.generals),...s.orders.map(o=>o.traveler).filter(Boolean)]){
    if(['created-king','created-vassal'].includes(g.id)){
      const profile=r[g.id.slice(8)];
      if(!profile||g.name!==profile.name||g.tier!==2)throw Error('自建武将身份损坏');
    }
  }
}
function shuffleRoster(s,rng){
  const slots=s.cities.flatMap(c=>c.generals.flatMap((g,i)=>g.name===g.owner?[]:[{c,i,owner:g.owner}]));
  const pool=shuffle(slots.map(({c,i})=>c.generals[i]),rng);
  slots.forEach(({c,i,owner},index)=>{
    const g=pool[index];
    c.generals[i]=g;
    Object.assign(g,{cityId:c.id,status:owner?'active':'free',owner,loyalty:owner?80:0});
    if(owner)delete g.searchTroops;
    else g.searchTroops=100;
  });
}
function shuffleVaults(s,rng) {
  // Transfer complete items, never names or stats. Keep equipped heirlooms
  // with their current wearers and leave no old hints pointing at new vaults.
  const items=s.cities.flatMap(c=>c.items);
  for(const c of s.cities){c.items=[];delete c.inquiries;}
  const order=shuffle([...s.cities],rng);
  shuffle(items,rng).forEach((item,i)=>order[i%order.length].items.push(item));
}
export function campaignOpening(catalog,id,ruler,seed,options) {
  if(!Number.isInteger(id)||id<0||id>=scenarioNames.length)throw Error('无效的剧本或君主');
  if(id<4&&!options)return catalog.scenarios[id];
  const setup={...defaultRules(),...options};
  verifyRules(setup);
  if(id===4)setup.lifetime=false;
  const source=id>=4&&(!catalog.scenarios[id]||id===4&&catalog.scenarios[id].draftSeed!==seed)?
    compose(catalog,id,seed):catalog.scenarios[id];
  if(!source?.rulers.includes(ruler))throw Error('请按当前种子重新选择势力');
  const s=copy(source),rng=newStreams(seed);
  if(setup.shufflePeople)shuffleRoster(s,rng);
  if(setup.shuffleItems)shuffleVaults(s,rng);
  const home=s.cities.find(c=>c.owner===ruler&&c.generals.some(g=>g.name===ruler&&g.owner===ruler));
  if(!home)throw Error('未找到起兵城池');
  const king=setup.king?.name||ruler;
  for(const c of s.cities){
    if(c.owner!==ruler)continue;
    if(c!==home&&setup.single){
      c.owner=null;c.governor='';c.troops=0;
      delete c.inquiries;
      for(const g of c.generals)if(g.owner)Object.assign(g,{owner:null,loyalty:0,status:'free',searchTroops:100});
    }else if(king!==ruler){
      c.owner=king;
      for(const lead of c.inquiries||[])lead.owner=king;
      for(const g of c.generals)if(g.owner===ruler)g.owner=king;
    }
  }
  s.rulers=s.rulers.map(r=>r===ruler?king:r);
  for(const key of ['king','vassal'])if(setup[key]){
    const g=additionalOfficer(setup[key].name,'created-'+key,setup[key]);
    appoint(g,home,king);
    home.troops+=home.initialGeneralTroops;
  }
  s.replay={...setup,version:1,scenario:id,origin:ruler,seed};
  return s;
}
export function restoredOpening(catalog,state){
  const r=state.replay;
  return !catalog||!r?catalog?.scenarios[state.scenarioId]:
    campaignOpening(catalog,state.scenarioId,r.origin,r.seed,r);
}
export function activeCampaign(s){
  const part=chapters[s.scenarioId];
  return part?.points&&s.year<s.scenarioStartYear+part.years?part:null;
}
export function campaignPriority(s,target){
  const part=activeCampaign(s);
  if(!part?.points.includes(target.name))return 0;
  return s.scenarioId===7&&target.name==='汉中'?38:24;
}
export function campaignDue(s,c){
  const part=activeCampaign(s);
  if(!part||!c.owner||!part.points.includes(c.name))return false;
  const held=part.points.filter(name=>s.cities.some(city=>city.name===name&&city.owner===c.owner));
  return s.scenarioId===6||held.length>=2&&(s.scenarioId!==7||held.includes('汉中'));
}
export function chapterTick(game,events) {
  const s=game.state,part=activeCampaign(s);
  if(!part||s.month%part.interval!==0)return;
  const groups=new Map();
  for(const c of s.cities)if(campaignDue(s,c)){
    const key=part.award==='粮'?'food':'troops';
    c[key]+=part.amount;
    if(!groups.has(c.owner))groups.set(c.owner,[]);
    groups.get(c.owner).push(c);
  }
  for(const [owner,cities] of groups)events.push({type:'military',ruler:owner,cityId:cities[0].id,
    text:scenarioNames[s.scenarioId]+' · '+owner+'据守'+cities.map(c=>c.name).join('、')+'，各增'+part.amount+part.award+'。'});
  if(s.scenarioId===8&&s.year===234&&s.month===12){
    const city=s.cities.find(c=>c.name==='汉中');
    const generals=s.cities.flatMap(c=>c.generals).filter(g=>g.owner&&g.status==='active'&&g.owner===city.owner);
    const pupil=generals.find(g=>g.name==='姜维');
    if(pupil&&generals.some(g=>g.name==='诸葛亮')){
      const before=pupil.level;
      pupil.level=Math.min(25,pupil.level+2);
      events.push({type:'military',cityId:city.id,ruler:city.owner,text:'北伐遗志 · 汉中未失，姜维承武侯兵法，等级 '+before+' → '+pupil.level+'。'});
    }
  }
}

export function battleDeath(state,noLand,chance){
  const mode=state.replay?.casualty;
  return mode!=='safe'&&((noLand&&chance===0)||mode==='fierce'&&chance>=96);
}
export function timeExpired(s){
  return !!s.replay?.years&&s.year>=s.scenarioStartYear+s.replay.years;
}

// Scenario chronology uses the last December of service. For minor officers
// without an authored year, their 75th winter is the game fallback.
export const finalWinter={
  张角:184,张宝:184,张梁:184,波才:184,程远志:184,何进:189,孙坚:191,董卓:192,卢植:192,
  皇甫嵩:195,朱儁:195,典韦:197,吕布:198,陈宫:198,高顺:198,袁术:199,孙策:200,颜良:200,文丑:200,
  袁绍:202,郭嘉:207,刘表:208,周瑜:210,马腾:212,荀彧:212,庞统:214,荀攸:214,鲁肃:217,
  关羽:219,夏侯渊:219,庞德:219,曹操:220,黄忠:220,吕蒙:220,法正:220,张飞:221,张辽:222,马超:222,
  刘备:223,曹仁:223,曹丕:226,马谡:228,赵云:229,张郃:231,诸葛亮:234,魏延:234,公孙渊:238,曹叡:239,
  蒋琬:246,陆逊:245,司马懿:251,孙权:252,费祎:253,司马师:255,姜维:264,邓艾:264,钟会:264,司马昭:265,刘禅:271
};
export function closeWinter(game,events,leaveService){
  const s=game.state;
  if(!s.replay?.lifetime||s.month!==12||s.winner)return;
  const rulers=[];
  for(const c of s.cities){
    const departing=c.generals.filter(g=>{
      const end=finalWinter[g.name];
      return end&&end>=s.scenarioStartYear?end===s.year:g.age>=76;
    });
    for(const g of departing){
      const owner=g.owner;
      // A secret free officer should not expose his city, name or equipment.
      if(owner){
        leaveService(s,g,'病逝',c.name);
        if(g.name===owner)rulers.push(owner);
        if(g.name===owner||owner===s.player)events.push({type:'military',cityId:c.id,ruler:owner,
          text:g.name+'于'+s.year+'年冬辞世。'+(g.name===owner?'诸将共议继任。':'所部已转后备。')});
      }
      c.troops+=g.troops;
      for(const item of g.equipment)c.items.push({...item,found:!!owner,...(owner?{recovered:g.name+'遗物'}:{})});
      c.generals.splice(c.generals.indexOf(g),1);
      if(c.inquiries)c.inquiries=c.inquiries.filter(l=>l.id!==g.id);
    }
  }
  for(const ruler of rulers)game.handleLostRuler(ruler,events);
}
