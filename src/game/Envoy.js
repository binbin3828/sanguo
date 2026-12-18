// Paid city reports never change. Contacts retain only the last known snapshot
// and the effects of our own actions, even if a later report omits the officer.
export const usesContacts=(game,type)=>game.state?.ruleset==='baye2' && (type==='alienate'||type==='canvass');

function remember(book,cityId,report){
  if(!report?.owner)return;
  const {owner,year,month}=report;
  for(const person of report.defenders||[]){
    if(!person?.id || person.name===owner)continue;
    book[person.id]={owner,cityId,year,month,person:{...person}};
  }
}

function fromCityReports(state){
  const book={};
  const entries=Object.entries(state.cityIntel||{}).filter(([,report])=>report?.owner);
  entries.sort(([,a],[,b])=>a.year-b.year || a.month-b.month);
  for(const [id,report] of entries)remember(book,Number(id),report);
  return book;
}

export function rememberScout(game,cityId,report){
  if(game.state.ruleset!=='baye2')return;
  const book=game.state.officerIntel??=fromCityReports(game.state);
  remember(book,cityId,report);
}

const contacts=game=>game.state.officerIntel??fromCityReports(game.state);

export function knownDefender(game,city,id,type){
  if(!city)return;
  if(!usesContacts(game,type))return game.currentCityIntel(city)?.defenders.find(p=>p.id===id);
  const entry=contacts(game)[id];
  if(entry?.cityId===city.id && entry.owner===city.owner)return entry.person;
}

export function contactReason(game,city,owner,id){
  const person=city?.generals.find(p=>p.id===id);
  if(city?.owner!==owner || person?.owner!==owner || person.status!=='active' || person.name===owner)
    return '去向有变，请重新侦察';
  return game.onExpedition(id)?'出征中，暂不可选':'';
}

export function knownContacts(game,protectedPair){
  const result=[];
  const own=new Set(game.ownedCities().flatMap(c=>c.generals.filter(p=>p.owner===game.player).map(p=>p.id)));
  for(const contact of Object.values(contacts(game))){
    const {cityId,owner,person,year,month}=contact;
    const city=game.city(cityId);
    if(!city || !person || own.has(person.id) || owner===game.player || protectedPair(game,game.player,owner))continue;
    const reason=contactReason(game,city,owner,person.id);
    const fresh=year===game.state.year && month===game.state.month;
    result.push({...contact,city,reason,fresh});
  }
  return result;
}

export function alienationLoss(game,actor,target){
  const difference=game.persuasion(actor)-game.intelligence(target);
  return Math.min(target.loyalty,Math.max(4,Math.min(10,6+Math.round(difference/15))));
}

// Use the shared monthly ledger, including already resolved commands.
export function alienationReason(game,target,owner,order){
  if(!target || target.name===owner)return '不能离间君主';
  const first=game.orders.find(o=>o.type==='alienate' && o.targetId===target.id);
  if(first && first!==order)return '本月已离间';
  return target.loyalty>0?'':'忠诚已为零';
}

export function noteLoss(game,order,loss){
  if(order.ai)return;
  const book=game.state.officerIntel??=fromCityReports(game.state);
  const known=book[order.targetId];
  if(known && known.cityId===order.targetCityId && known.owner===order.targetOwner)
    known.person.loyalty=Math.max(0,known.person.loyalty-loss);
}

export function alienationPreview(game,actor,target){
  const loss=alienationLoss(game,actor,target);
  const after={...target,loyalty:target.loyalty-loss};
  const chance=p=>game.diplomacyChance(actor,p,'canvass');
  return {loss,text:`忠 ${target.loyalty}→${after.loyalty}　招揽 ${chance(target)}%→${chance(after)}%`};
}
