import { legends, legendRoute, validateRoute, concludeLegend } from './RelicStories.js';
import { relicRank } from './Relics.js';
import { inquiryBonus } from './Cultivation.js';
import { treasureRumour } from './TreasureClues.js';

export const directions = {
  balanced: ['均衡',8,17,5,20,10,40],
  talent: ['访贤',12,28,2,8,10,40],
  treasure: ['寻宝',3,7,8,32,10,40]
};
export const itemTier=name=>relicRank[name] || '传世';
export const VISIT_ROLL=110;
// Legendary encounters are revealed by holding the city, never by a random search.
export function localLegend(game,city) {
  if(!city.owner || !city.generals.some(g=>g.owner===city.owner && g.status==='active')) return;
  const known=leads(city);
  const target=city.items.find(i=>hidden(i) && Object.hasOwn(legends,i.name) && !known.some(l=>l.id===i.id));
  if(!target) return;
  remember(city,'treasure',target);
  if(city.owner===game.player) game.log(city.name+' · '+legends[target.name].title+'。可在军情「访贤问宝」追查。');
}

const direct={良品:6,精品:3,珍宝:1};
const pick=(game,list)=>list[game.roll(list.length)];
function weighted(game,weights) {
  let value=game.roll(weights.reduce((a,b)=>a+b,0));
  return weights.findIndex(n=>(value-=n)<0);
}

export function validateDiscovery(city) {
  if(city.searchMisses!==undefined && (!city.searchMisses || typeof city.searchMisses!=='object' ||
    Array.isArray(city.searchMisses) || Object.entries(city.searchMisses).some(([key,n])=>
      !Object.hasOwn(directions,key) || !Number.isInteger(n) || n<0 || n>2))) throw Error('寻访记录损坏');
  const seen=new Set();
  if(city.inquiries!==undefined && !Array.isArray(city.inquiries)) throw Error('线索格式损坏');
  for(const l of city.inquiries||[]) {
    if(!l || !['treasure','talent'].includes(l.kind) || typeof l.name!=='string' ||
      typeof l.id!=='string' || !l.id || seen.has(l.id) || l.owner!==city.owner ||
      !Number.isInteger(l.progress) || l.progress<0 || l.progress>=100) throw Error('线索进度损坏');
    const target=leadTarget(city,l);
    if(target && target.name!==l.name) throw Error('线索与实物不符');
    validateRoute(l,l.route);
    seen.add(l.id);
  }
  const track=city.tracking;
  if(track!==undefined && (!track || typeof track.actor!=='string' || !track.actor ||
    typeof track.paused!=='boolean' || !leads(city).some(l=>l.id===track.id))) throw Error('追查委派损坏');
}
const free=p=>p.status==='free' && !p.owner;
const hidden=i=>!i.found;
export function leadTarget(city,lead) {
  if (!lead || !city || lead.owner!==city.owner) return;
  return lead.kind==='talent' ? city.generals.find(p=>free(p)&&p.id===lead.id) :
    city.items.find(i=>hidden(i)&&i.id===lead.id);
}
export function leads(city) {
  const list=(city.inquiries||[]).filter(l=>leadTarget(city,l));
  // A rumour inherited from an earlier campaign may still live on the item.
  for(const item of city.items) {
    const stage=item.treasureLeads?.[city.owner];
    if(!item.found && stage && !list.some(l=>l.id===item.id))
      list.push({kind:'treasure',owner:city.owner,id:item.id,name:item.name,progress:stage==='narrowed'?75:0});
  }
  return list;
}
export function reviewLeads(game,city) {
  const live=leads(city);
  for(const old of city.inquiries||[]) {
    if (old.owner===game.player && !live.includes(old))
      game.log(city.name+'的'+old.name+'线索已中断，已撤回追查。');
  }
  city.inquiries=live;
  const track=city.tracking;
  if(track && !live.some(l=>l.id===track.id)) delete city.tracking;
}
export function setTracking(game,city,mode) {
  if(!city || city.owner!==game.player || game.state.pendingMonth || game.battle || !city.tracking)
    throw new Error('委派已失效');
  if(mode==='stop') delete city.tracking;
  else city.tracking.paused=mode==='pause';
}
// A missing introduction is not a licence to skip a living patron or a future arrival.
export function patronStatus(game,target) {
  if(!target?.patron) return '';
  const name=target.patron;
  if(game.state.arrivals?.some(a=>a.general.name===name)) return 'future';
  if(game.orders.some(o=>!o.resolved && o.traveler?.name===name)) return 'travel';
  const byName=n=>game.cities.flatMap(c=>c.generals).find(p=>p.name===n);
  const patron=byName(name);
  if(!patron) return 'lost';
  const seen=new Set([target]);
  for(let p=patron;p && free(p);p=p.patron && byName(p.patron)) {
    if(seen.has(p)) return 'cycle';
    seen.add(p);
  }
  return patron.status;
}
const alternate=(game,target)=>['lost','cycle'].includes(patronStatus(game,target));
export function introduction(game,target) {
  const status=patronStatus(game,target);
  if(!status) return '';
  const name=target.patron;
  if(status==='lost'||status==='cycle')
    return (status==='lost'?name+'已无从寻访':'旧识相互推托')+'，改请本城太守或交涉达 80 的武将走访乡老，每月进度减 10。';
  const reason={future:'尚未登场',travel:'正在途中',captive:'目前被俘',free:'尚在民间'}[status];
  return '须请'+name+'亲自前来'+(reason?'，此人'+reason:'');
}
export function inquiryGain(game,person,lead,assist=false,route) {
  const talent=lead.kind==='talent';
  const stat=talent?game.persuasion(person):game.intelligence(person);
  const city=game.city(person.cityId), target=leadTarget(city,lead);
  const bonus=city && legendRoute(city,lead,route)==='swift' ? 10 : 0;
  const gain=(alternate(game,target)?15:25)+(stat>=80?5:0)+(person.path===(talent?'envoy':'strategy')?5:0)+(assist?10:0);
  const local=target ? game.localBenefit(city,talent?'talent':'treasure') : 0;
  return Math.min(100-lead.progress,Math.min(45,gain+bonus)+inquiryBonus(person)+local);
}
export function disclosure(game,city,lead) {
  const target=leadTarget(city,lead);
  if(!target) return '旧闻已失效';
  if(target.patron) return introduction(game,target);
  if(lead.kind==='talent') return '据闻'+target.name+'隐居于'+city.name+'，寻到住处即可登门延请。';
  if(Object.hasOwn(legends,target.name)) return legends[target.name].title+' · '+legends[target.name].rumor;
  return treasureRumour(game.good(target.name))?.text || '当地故老曾见过'+target.name+'。';
}
export function checkLead(game,city,lead,actor) {
  const target=leadTarget(city,lead);
  if(!target) return '线索已失效';
  if(target.patron && target.patron!==actor?.name) {
    if(actor && alternate(game,target) && (actor.name===city.governor || game.persuasion(actor)>=80)) return '';
    return disclosure(game,city,lead);
  }
  return '';
}
function candidates(city,actor) {
  const known=new Set(leads(city).map(l=>l.id));
  const people=city.generals.filter(p=>free(p)&&!known.has(p.id));
  const items=city.items.filter(i=>hidden(i)&&itemTier(i.name)!=='神器'&&!known.has(i.id));
  const access=o=>!o.patron || o.patron===actor?.name;
  const directItems=items.filter(i=>access(i)&&direct[itemTier(i.name)]);
  return [people.filter(access),people,directItems,items];
}
export function searchReason(game,city,direction='balanced') {
  if (!Object.hasOwn(directions,direction)) return '请选择寻访方向';
  if(game.orders.some(o=>o.cityId===city.id && o.type==='search')) return '本月已派人寻访';
  const [,people,,items]=candidates(city);
  if ((direction==='treasure'||!people.length) && (direction==='talent'||!items.length))
    return '此方向暂无新消息，休整不耗令';
  return '';
}
const reply=(text,status,label)=>({text,detail:{status,label,summary:text}});
const matched=(direction,index)=>index<4 && (direction==='balanced'||(index<2?'talent':'treasure')===direction);
function remember(city,kind,target) {
  const lead={id:target.id,kind,name:target.name,owner:city.owner,progress:0};
  (city.inquiries??=[]).push(lead);
  return lead;
}

export function namedTreasureRumours(game, query) {
  const name = query.trim();
  if (!game.player || !name || !game.good(name) || itemTier(name) === '神器') return [];
  return game.ownedCities().flatMap(city => {
    const known = new Set(leads(city).map(lead => lead.id));
    return city.items.filter(item => item.name === name && hidden(item) && !known.has(item.id))
      .map(item => ({city, item}));
  });
}

export function registerTreasureRumour(game, cityId, itemId, query) {
  const city = game.city(cityId);
  if (!game.player || city?.owner !== game.player || game.battle || game.state.rivalBattle ||
      game.state.pendingMonth || game.state.succession || game.state.winner) throw new Error('当前无法登记宝物线索');
  const name = query.trim();
  const target = city.items.find(item => item.id === itemId && item.name === name && hidden(item));
  if (!target || !game.good(name) || itemTier(name) === '神器') throw new Error('这条宝物传闻已失效');
  const known = leads(city).find(lead => lead.id === itemId);
  if (known) return known;
  const lead = remember(city, 'treasure', target);
  game.log(city.name + ' · 线人报出' + target.name + '的下落，可派人追查。');
  return lead;
}

function equipmentStat(good) {
  return good?.type === '装备' && ['speed','force','intelligence'].find(stat => good[stat] > 0);
}

export function treasureAlternatives(game, name) {
  const stat = equipmentStat(game.good(name));
  if (!game.player || !stat) return [];
  const routes = [];
  for (const city of game.ownedCities()) {
    const officers = game.itemTargets(city, 'give');
    const investigators = game.treasureInvestigator(city) ? [] : game.availableGenerals(city.id, 'investigate');
    const localLeads = leads(city);
    for (const item of city.items) {
      if (item.name === name) continue;
      const good = game.good(item.name);
      if (equipmentStat(good) !== stat || !officers.some(person =>
        !game.itemUseError(person,good) || game.equipmentReplacements(city,person,good).length)) continue;
      if (item.found) {
        routes.push({city,item,good,stat,months:0});
        continue;
      }
      const leadIndex = localLeads.findIndex(lead => lead.kind === 'treasure' && lead.id === item.id);
      if (leadIndex < 0) continue;
      const lead = localLeads[leadIndex];
      let actor;
      let gain = 0;
      for (const person of investigators) {
        if (checkLead(game,city,lead,person)) continue;
        const progress = inquiryGain(game,person,lead);
        if (progress > gain) {
          actor = person;
          gain = progress;
        }
      }
      if (actor) routes.push({city,item,good,stat,leadIndex,actor,months:Math.ceil((100-lead.progress)/gain)});
    }
  }
  routes.sort((a,b) => a.months-b.months || b.good[stat]-a.good[stat] ||
    a.item.name.localeCompare(b.item.name,'zh-CN') || a.city.id-b.city.id);
  const byName = new Map();
  for (const route of routes) if (!byName.has(route.item.name)) byName.set(route.item.name,route);
  return [...byName.values()].slice(0,3);
}

// A city changes the odds of finding a lead, never the underlying pool.
// The preview uses the same restricted pool and pity rule, without a draw.
function searchDraw(game,city,actor,direction) {
  const lists=candidates(city,actor);
  const weights=directions[direction].slice(1);
  weights[1]+=game.localBenefit(city,'talentLead');
  weights[3]+=game.localBenefit(city,'treasureLead');
  const pity=(city.searchMisses?.[direction]||0)>=2;
  return {lists,weights:weights.map((w,i)=>{
    if(i<4 && !lists[i].length) return 0;
    if(pity && (!matched(direction,i) || i%2===0)) return 0;
    return w;
  })};
}
export function searchChances(game,city,actor,direction='balanced') {
  const {weights}=searchDraw(game,city,actor,direction);
  const total=weights.reduce((sum,n)=>sum+n,0);
  if(!weights.some((w,i)=>w && matched(direction,i))) return null;
  return weights.map(w=>Math.round(w*1000/total)/10);
}

// Only use chances already visible when selecting this officer. No preview
// draw, hidden identities or advance knowledge of who will accept an offer.
export function searchMerit(game,city,actor,direction='balanced') {
  const [meet,person,get,item]=searchChances(game,city,actor,direction)||[0,0,0,0];
  const appeal=game.persuasion(actor);
  const talent=meet*Math.min(VISIT_ROLL,appeal)/VISIT_ROLL;
  if(direction==='treasure')return {score:get+item,reason:'得宝 '+get+'% · 线索 '+item+'%'};
  if(!meet && direction==='balanced')return {score:get+person+item,reason:'得宝 '+get+'% · 线索 '+(Math.round((person+item)*10)/10)+'%'};
  const reason='交涉 '+appeal+' · 遇贤 '+meet+'%';
  return {score:direction==='talent'?talent+person:talent+get+person+item,reason};
}
export function investigateArea(game,city,actor,direction='balanced') {
  const {lists,weights}=searchDraw(game,city,actor,direction);
  if(!weights.some((w,i)=>w && matched(direction,i))) return null;
  const misses=city.searchMisses??={};
  const index=weighted(game,weights);
  misses[direction]=matched(direction,index)?0:(misses[direction]||0)+1;
  if(index===4) {
    const before=city.loyalty;
    city.loyalty=Math.min(100,before+3);
    if(city.loyalty>before) return reply('走访乡里，调停乡争。民忠 +'+(city.loyalty-before)+'。','success','乡里解纷');
  }
  if(index>=4) {
    const key=game.roll(2)?'food':'money';
    const amount=Math.min((key==='money'?30000:65535)-city[key],10+game.roll(21));
    if(amount<=0 || game.roll(3)===0) return reply('此行暂无新消息。','empty','无所得');
    city[key]+=amount;
    const result=reply('乡老相赠 '+amount+(key==='money'?' 金':' 粮')+'。','success','寻得物资');
    result.detail.metrics=[{label:key==='money'?'寻得金钱':'寻得粮草',value:amount}];
    return result;
  }
  if(index===2) {
    const kinds=Object.keys(direct).filter(k=>lists[2].some(i=>itemTier(i.name)===k));
    const tier=kinds[weighted(game,kinds.map(k=>direct[k]))];
    return game.discoverItem(city,pick(game,lists[2].filter(i=>itemTier(i.name)===tier)));
  }
  const target=pick(game,lists[index]);
  if(index===0) {
    const result=game.meetOfficer(city,actor,target);
    if(result.detail.status==='lead') remember(city,'talent',target);
    return result;
  }
  const lead=remember(city,index===1?'talent':'treasure',target);
  const result=reply('访得'+target.name+'的下落。'+disclosure(game,city,lead),'lead','访得线索');
  result.detail.nextStep='军情 · 访贤问宝中可委派追查';
  return result;
}
export function followLead(game,city,actor,order) {
  reviewLeads(game,city);
  const lead=city.inquiries.find(l=>l.id===order.targetId);
  if(checkLead(game,city,lead,actor)) return null;
  const target=leadTarget(city,lead);
  const route=legendRoute(city,lead,order.legendRoute);
  if(route) lead.route=route;
  const gain=inquiryGain(game,actor,lead,order.assisted);
  lead.progress=Math.min(100,lead.progress+gain);
  if(lead.progress<100) return reply(lead.name+' · 追查 '+lead.progress+' / 100，本月推进 '+gain+'。','lead','循迹追查');
  city.inquiries=city.inquiries.filter(l=>l!==lead);
  if(city.tracking?.id===lead.id) delete city.tracking;
  if(lead.kind==='talent') {
    const substitute=target.patron && target.patron!==actor.name;
    const result=game.meetOfficer(city,actor,target,true);
    if(substitute && result.detail.status==='success') {
      result.detail.dialogue='几番走访，乡老终于肯为我引见。先生可愿出山？';
      result.detail.reply={name:target.name,line:'乡亲们都说你们待人以诚，我愿前往效力。'};
    }
    return result;
  }
  const result=game.discoverItem(city,target,true);
  concludeLegend(city,lead,target,result);
  return result;
}
