import { adjust, record } from './Treaties.js';
import { monthIndex } from './Recovery.js';
import { civicDeed } from './OfficerCareer.js';
import { recordCampaignHoldings } from './CampaignChronicle.js';

const months = n => Math.floor((n-1)/12)+' 年 '+((n-1)%12+1)+' 月';
const maxWill=24;

export function audience(game, captive) {
  const city=game.city(captive.cityId);
  const now=monthIndex(game.state);
  const memory=captive.parley?.owner===city?.owner ? captive.parley : null;
  const allied=!!captive.formerOwner && game.cities.some(c=>c.owner===captive.formerOwner);
  // Old saves only recorded retry, two months after the failed attempt.
  const failedAt=memory && (memory.failedAt ?? memory.retry-2);
  const availableAt=failedAt===now ? now+1 : null;
  const reason=availableAt ? '本月劝降未成，'+months(availableAt)+' 可再劝' : '';
  const motive=!allied?'旧主已失势':captive.loyalty>=85?'忠于旧主':city?.calamity||city?.famine?'忧心城中困境':'尚在观望';
  return {reason,will:memory?.will||0,motive,allied,city,availableAt};
}

export function parleyChance(game, envoy, captive) {
  const {reason,city,will,allied}=audience(game,captive);
  if(reason || !city?.owner || city.owner!==envoy.owner || captive.status!=='captive') return 0;
  const temperament=[0,9,5,2,-8][captive.character]??0;
  const reputation=city.famine||city.calamity?-10:city.loyalty>=75?5:0;
  const ties=captive.patron===envoy.name ? 12 : 0;
  const score=57+(game.persuasion(envoy)-game.intelligence(captive))*0.5
    -0.53*captive.loyalty+temperament+reputation+ties+will+(allied?0:28);
  return Math.min(95,Math.max(3,Math.round(score)));
}

// One unsuccessful audience per batch. Every envoy sees the same odds quoted before dispatch.
export function decline(game,captive) {
  const {city,will,motive}=audience(game,captive);
  const failedAt=monthIndex(game.state);
  const retry=failedAt+1;
  captive.parley={owner:city.owner,will:Math.min(maxWill,will+8),failedAt,retry};
  return motive+'，意愿 '+captive.parley.will+'/'+maxWill+'，'+months(retry)+' 可再劝。';
}

export function clearParley(p) {
  delete p.capturedAt;
  delete p.parley;
}

export function displaced(game) {
  return game.cities.filter(c=>c.owner && c.owner!==game.player)
    .flatMap(c=>c.generals.filter(p=>p.status==='captive' && p.formerOwner===game.player));
}

function price(p) {
  return ([360,280,200,140,100][p.tier]??140)+10*Math.min(25,p.level||1);
}

export function offers(game,city,target) {
  const jail=game.city(target.cityId);
  const outgoings=game.ownedCities().flatMap(c=>c.generals.filter(p=>p.status==='captive' && p.formerOwner===jail.owner));
  return [null,...outgoings].map(other=>{
    const gold=Math.max(0,price(target)-(other?price(other):0));
    const reason=gold>city.money?'还差 '+(gold-city.money)+' 金':jail.money+gold>30000?'对方城库已满':'';
    return {other,gold,reason};
  });
}

export function rescueDraft(game,city,target,offer) {
  return {player:game.player,cityId:city.id,targetId:target.id,jailId:target.cityId,
    holder:game.city(target.cityId).owner,otherId:offer.other?.id,fromId:offer.other?.cityId,gold:offer.gold};
}

export function envoys(game,city) {
  return game.availableGenerals(city.id,'surrender').sort((a,b)=>game.persuasion(a)-game.persuasion(b));
}

function welcome(game,person,city) {
  game.stationExpedition(game.city(person.cityId),city,[person]);
  clearParley(person);
  person.status='active';
  person.owner=city.owner;
  person.formerOwner=null;
  person.loyalty=Math.min(100,person.loyalty+5);
}

export function recoverOfficer(game,draft) {
  const city=game.city(draft.cityId), jail=game.city(draft.jailId);
  const target=displaced(game).find(p=>p.id===draft.targetId && p.cityId===jail?.id);
  if(game.state.ruleset!=='baye2' || game.battle || game.state.winner || game.state.pendingMonth || game.state.succession || !target || jail.owner!==draft.holder ||
    city?.owner!==game.player || draft.player!==game.player) throw Error('局势已变，请重新商议');
  const offer=offers(game,city,target).find(o=>o.other?.id===draft.otherId && o.other?.cityId===draft.fromId);
  if(!offer || !Number.isSafeInteger(offer.gold) || offer.gold!==draft.gold) throw Error('交换条件已变，请重新商议');
  if(offer.reason) throw Error(offer.reason);
  const envoy=envoys(game,city).find(p=>p.id===draft.envoyId);
  if(!envoy) throw Error('请选择待命使者');
  const {gold,other}=offer;
  city.money-=gold;
  jail.money+=gold;
  envoy.stamina-=game.rules.surrender.stamina;
  if(other) welcome(game,other,jail);
  welcome(game,target,city);
  if(game.state.diplomacy) {
    adjust(game,game.player,jail.owner,4,3);
    record(game,game.player,jail.owner,'exchange',game.player+'与'+jail.owner+'议定'+(other?'换俘':'赎将')+'，关系 +4，信任 +3。');
  }
  recordCampaignHoldings(game.state);
  civicDeed(game.state,envoy,'迎回'+target.name);
  const order={type:other?'换俘':'赎将',cityId:city.id,personId:envoy.id,personName:envoy.name,resolved:true};
  game.orders.push(order);
  const cost=[other?'送还'+other.name:'',gold?'交付 '+gold+' 金':''].filter(Boolean).join('，');
  const summary=cost+'，'+target.name+'已回到'+city.name+'，忠诚 '+target.loyalty+'。';
  return game.report(order,summary,{status:'success',label:'旧部归队',summary,
    dialogue:cost+'。'+target.name+'，我们回'+city.name+'吧！',
    nextStep:target.name+'已回到'+city.name+' · 忠诚 '+target.loyalty,
    reply:{name:target.name,line:'还以为此生再难相见……今日归队，愿再效力！'}});
}
