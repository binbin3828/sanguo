import { EXPEDITION_NEIGHBORS } from './MapData.js?v=20261202-monthly-orders';

// The id is the only persisted setting. No stat or resource multipliers are stored.
const level=(id,name,tagline,description,...features)=>Object.freeze({
  id,name,tagline,description,features:Object.freeze(features)
});
export const difficulties=Object.freeze([
  level('novice','初入乱世','从容立足','适合初次执掌一方，先熟悉治城、访贤和用兵。',
    '开局邻国较少主动进犯，给孤城留出整军时间。','诸侯进攻更谨慎，受挫后休整更久。','守军主要盯住最近一路，换门突进较容易。'),
  level('standard','群雄逐鹿','标准对局','诸侯依各自性情、兵粮和外交关系取舍。',
    '诸侯会争空城、侦察边境并调拨军需。','连败后重新估量目标，强邻扩张会招来制衡。','守军会互援、换防，佯攻可调走援兵。'),
  level('veteran','诸侯争霸','争夺先机','适合熟悉调粮、侦察与合围的玩家。',
    '诸侯更主动侦察，调兵补给后再寻战机。','邻国伺机反攻，盟军会争取两路合围。','守军会留预备队、集火落单部队，提防满战意的群攻。'),
  level('expert','乱世枭雄','多线博弈','适合同时应对多线战事和诸侯结盟的玩家。',
    '诸侯统筹多条战线，避开反复失利的进路。','强邻扩张更容易招致合讨，发兵前仍有预警。','守军会估计出手后的反击风险，抓住局部优势反攻。')
]);
const byId=new Map(difficulties.map(d=>[d.id,d]));
export const validDifficulty=id=>byId.has(id);
export function difficultyOf(state){
  const id=state?.difficulty;
  if(id===undefined)return difficulties[1];
  if(!validDifficulty(id))throw Error('难度设置无效');
  return byId.get(id);
}

const vacantAdvice='邻近有空城。人手不足时先访贤，给本城留足守军，再派一将带粮进驻。';

export function openingRisk(scenario,ruler){
  const list=scenario.cities.filter(c=>c.owner===ruler);
  const owners=new Map(scenario.cities.map(c=>[c.name,c.owner]));
  const cities=list.length;
  const officers=list.reduce((n,c)=>n+c.generals.filter(g=>g.owner===ruler && g.status==='active').length,0);
  const fronts=list.filter(c=>(EXPEDITION_NEIGHBORS[c.name]||[]).some(name=>owners.get(name) && owners.get(name)!==ruler)).length;
  const rivals=cities===1?new Set((EXPEDITION_NEIGHBORS[list[0].name]||[])
    .map(name=>owners.get(name)).filter(name=>name && name!==ruler)).size:0;
  if(cities===1 && rivals===1 && EXPEDITION_NEIGHBORS[list[0].name]?.length===1)
    return {cities,officers,fronts,label:'孤城险局',advice:'唯一出路由邻国把守。开局可从「选项 → 战局难度」查看停战国书，趁休兵招将、征兵和侦察。'};
  if(rivals>=2 && officers>=8)return {cities,officers,fronts,label:'一城多敌',
    advice:'城中将多兵少，先征兵再分兵。与一侧停战，侦察另一路，主力出城前留兵守家。'};
  if(cities===1){
    const label=officers<=5?'孤城求生':'一城立足';
    if(!rivals)return {cities,officers,fronts,label,advice:vacantAdvice};
    const advice=officers<=5?'先补城防、访贤。可向一侧邻国求和，出兵时留人守家。':
      '留足守军，侦察邻城后再出兵。败退时要有第二座落脚城。';
    return {cities,officers,fronts,label,advice};
  }
  if(cities>=8)return {cities,officers,fronts,label:'大国多线',advice:'后方托管、前线互济。先稳粮道，再集中攻一路，留意合讨预警。'};
  if(fronts===cities)return {cities,officers,fronts,label:'四面临敌',advice:'先与一侧停战，把余粮和可用武将集中到最有把握的一路。'};
  return {cities,officers,fronts,label:'进退有据',advice:'后城开垦募兵，接济前线。优先争取能连通腹地的城池。'};
}

// Advice uses public borders and the player's own holdings, never enemy orders.
export function campaignGuidance(game){
  const own=game.ownedCities(),s=game.state;
  const threatened=s.diplomacy?.warnings?.some(w=>w.target===game.player && w.until>s.year*12+s.month);
  if(threatened)return {title:'合讨在即',text:'先到「天下 → 外交总览」查看预警，尝试与一路停战。给另一路留足守军和军粮。'};
  const hungry=own.find(c=>c.famine || !c.food || game.foodOutlook(c).needed>0);
  if(hungry)return {title:hungry.name+'缺粮',text:'先查粮账与前线补给。援粮未到前，可在当地买粮，暂缓征兵。'};
  const recent=game.cities.find(c=>c.lostBy===game.player && c.owner!==game.player && s.year*12+s.month-c.lostMonth<=3);
  if(recent)return {title:'重整防线',text:'失去'+recent.name+'后，先等伤兵归队，向盟友求援，再侦察旧城决定是否反攻。'};
  if(own.length>=15)return {title:'分治前后方',text:'在「天下 → 城池管理」批量托管后方，前线优先补兵和转运。调走主将前，先核对留守兵力。'};
  if(own.length===1){
    const home=own[0],targets=game.expeditionTargets(home);
    const rivals=new Set(targets.map(c=>c.owner).filter(Boolean));
    if(rivals.size>=2)return {title:home.name+'多面受敌',
      text:'尚有 '+rivals.size+' 家邻国可交战。先与一家停战，征兵后给守将分兵，再查另一路的守军。'};
    if(home.generals?.some(p=>p.status==='captive'))return {title:'孤城补将',
      text:'到人事查看俘虏能否招降。补充守将后再出兵，先保住唯一的城池。'};
    if(targets.some(c=>!c.owner))return {title:'孤城自保',text:rivals.size?
      '先侦察邻国守军，给本城留足兵粮，再派一将进驻空城。':vacantAdvice};
    const exits=game.adjacent?.(home).length;
    if(!rivals.size && exits)return {title:'休兵整备',text:'邻境暂时休兵。查看条约到期时间，先征兵和访贤，分兵时给守将留足兵力。'};
    if(exits===1)return {title:'守住'+home.name,text:'只有一条出路，攻下邻城才有退路。可先争取三个月停战，补将养兵，期满前侦察守军。'};
    return {title:'孤城自保',text:'不要让主将带走全城兵粮。先侦察邻城，给本城留足守军。'};
  }
  if(own.every(c=>!game.expeditionTargets(c).length))return {title:'休兵整备',text:'趁边境暂时平静，修习主力、征集军粮，查看条约何时到期。'};
  return {title:'先取一线',text:'先看相邻城池的来路和驻军情报。后方调粮，边城留守，再与友军约定攻期。'};
}
