import {trackCoalition} from './Saga.js';
import { monthIndex } from './Recovery.js';
import { rulerStyle } from './RivalStrategy.js';
import { politicalMap, willingness } from './ForeignPolicy.js';
import { civicDeed } from './OfficerCareer.js';
import { road, cargoPlan, deliver } from './ForeignAid.js';
import { adjust, commonEnemies, record, reconcileDiplomacy, relation, resources, stages, standings, term } from './Treaties.js';
export { canCombine, isProtected, potentialAllies, commonEnemies, relation, standings, warnCoalition,
  recordConflict, inheritDiplomacy, restoreDiplomacy, advanceDiplomacy } from './Treaties.js';

const fee=20;
const now=game=>monthIndex(game.state);
const aid=kind=>kind==='request' || kind==='give';
const peace=kind=>['truce','campaign','alliance'].includes(kind);
const active=(game,name)=>game.cities.some(c=>c.owner===name);
const suspended=game=>game.state.ruleset!=='baye2' || game.battle || game.state.pendingMonth ||
  game.state.succession || game.state.rivalBattle || game.state.winner || game.state.practice;

function diplomat(game,city) {
  return game.availableGenerals(city.id,'surrender')
    .sort((a,b)=>game.persuasion(b)-game.persuasion(a))[0];
}

function proposal(game,city,{from,to,kind,target=null,resource=null,motive=''},publicOnly=false) {
  const terms={from,to,kind,target:kind==='campaign'?target:null,resource:aid(kind)?resource:null,motive,cityId:city.id};
  const seats=game.cities.filter(c=>c.owner===to);
  // An ally may supply from a second town if its nearest storehouse is
  // depleted. A player receiving a letter retains control of the stated town.
  if(aid(kind) && Object.hasOwn(resources,resource)) {
    const routes=seats.map(c=>road(game,city,to,c)).filter(path=>path.length).sort((a,b)=>a.length-b.length);
    const offers=routes.map(path=>({...terms,otherId:path.at(-1).id}));
    if(offers.length)return (!publicOnly && to!==game.player && offers.find(p=>!cargoPlan(game,p,fee).reason)) || offers[0];
  }
  return {...terms,otherId:seats[0]?.id};
}

function impediment(game,p,receiving=false,publicOnly=false) {
  const {from,to,kind,target}=p;
  if(suspended(game) || !from || !to || from===to || game.city(p.cityId)?.owner!==from ||
    game.city(p.otherId)?.owner!==to)return '局势已变，请重新商议';
  const {treaty,retry,aidRetry}=relation(game,from,to);
  if(kind==='break')return treaty?'':'双方并无条约';
  if(!receiving && game.state.diplomacy.inbox.some(i=>i.from===to && i.to===from))return '请先答复对方来使';
  const wait=Math.max(retry,aid(kind)?aidRetry:0)-now(game);
  if(wait>0)return '还需等 '+wait+' 个月再议';
  if(kind==='truce' && treaty)return '已有互不侵犯的条约';
  if(kind==='alliance' && treaty?.kind==='alliance')return '双方已经结盟';
  if(kind==='campaign') {
    if(treaty?.target)return '已约定联合讨伐'+treaty.target;
    if(!commonEnemies(game,from,to).includes(target))return '双方须各有道路可进攻同一势力，且与其无约';
  }
  if(aid(kind) && treaty?.kind!=='alliance')return '须先结为同盟';
  if((aid(kind) && !Object.hasOwn(resources,p.resource)) || !['truce','alliance','campaign','request','give','gift'].includes(kind))return '无效的国书';
  // A ruler asking the player for relief knows the route and its own need,
  // not the player's stocks. Check the requested amount only on the reply.
  if(!receiving && to===game.player && kind==='request') {
    return road(game,game.city(p.otherId),from,game.city(p.cityId)).length?'':'两境间没有连通的粮道';
  }
  if(kind==='gift' || aid(kind))return cargoPlan(game,p,receiving?0:fee,publicOnly).reason;
  return '';
}

function terms(game,p,publicOnly=false) {
  const {kind,from,to,target}=p;
  const {treaty}=relation(game,from,to);
  let title,detail;
  if(kind==='truce') {
    title='议和停战';
    detail='含本月共 '+term.truce+' 个月，双方停止进攻、离间、招揽、策反与劝降。';
  } else if(kind==='alliance') {
    title='缔结同盟';
    detail='含本月共 '+term.alliance+' 个月，彼此休兵，可互援兵粮、约定合讨。';
  } else if(kind==='campaign') {
    title='联合讨伐'+(target||'');
    detail=(treaty?.kind==='alliance'?'同盟至少延至讨伐结束':'同时结盟 '+term.alliance+' 个月')+
      '，合讨 '+term.campaign+' 个月。各自筹兵，同月同城可合围，先发者得城，援军归建。';
  } else if(kind==='gift') {
    title='遣使修好';
    detail=from+'赠予'+to+' 100 金，关系 +15，信任 +6。';
  } else if(kind==='break') {
    title='撕毁'+(treaty?.kind==='alliance'?'同盟':'停战条约');
    detail='即刻解约并可出征。双方关系 −50、信任 −45，其余各家对我方信任 −12。六个月内不能再议。';
  } else {
    const cargo=cargoPlan(game,p,0,publicOnly);
    title=(kind==='request'?'请援':'支援')+' '+cargo.shipment;
    const route=publicOnly && from===game.player && cargo.route
      ? '就近可走 '+cargo.route+'，对方可改由其他相通城池交割'
      : cargo.route||'须有双方控制的连通道路';
    detail=route+'。同意即交割，三个月内不再互援。';
  }
  if(peace(kind))for(const t of game.state.diplomacy.treaties) {
    if(t.target===to && [t.a,t.b].includes(from) || t.target===from && [t.a,t.b].includes(to))
      detail+=' 此约将终止'+t.a+'与'+t.b+'对'+t.target+'的合讨，原同盟仍在。';
  }
  if(peace(kind) && game.orders.some(o=>!o.resolved && o.type==='battle' && o.owner===game.player &&
    game.city(o.targetId)?.owner===(from===game.player?to:from)))detail+=' 已发出征令将撤回，退还所携粮金，武将仍占本月行动。';
  return {title,detail};
}

function evaluate(game,p,map) {
  if(['gift','break'].includes(p.kind))return {accept:true,reason:'即刻生效'};
  return willingness(game,p,map);
}

function dispatchReason(city,p,envoy) {
  if(p.kind==='break')return '';
  if(!envoy)return '本城没有体力足够的待命使者';
  if(city.money<fee)return '出使须备 '+fee+' 金';
  return '';
}

export function embassyOptions(game,city,to,{publicOnly=false}={}) {
  if(!city || city.owner!==game.player || !to || to===game.player || !active(game,to))return [];
  const from=game.player;
  const envoy=diplomat(game,city);
  const {treaty}=relation(game,from,to);
  const map=politicalMap(game);
  const common=new Set(commonEnemies(game,from,to));
  const enemies=standings(game).map(r=>r.name).filter(name=>common.has(name));
  const items=[{kind:'gift'},{kind:'truce'},{kind:'alliance'},
    ...(enemies.length?enemies:[null]).map(target=>({kind:'campaign',target})),
    ...['request','give'].flatMap(kind=>['troops','food','money'].map(resource=>({kind,resource})))];
  if(treaty)items.push({kind:'break'});
  return items.map(item=>{
    const p=proposal(game,city,{from,to,...item},publicOnly);
    const reason=impediment(game,p,false,publicOnly) || dispatchReason(city,p,envoy);
    const answer=!reason && evaluate(game,p,map);
    const cost=p.kind==='break'?'君主亲决，不耗使者':(envoy?.name||'使者')+' · '+game.rules.surrender.stamina+' 体力 · '+fee+' 金';
    const response=answer?(answer.accept?'':'将被拒绝，关系 −2，三个月后可再议，仍耗出使费用。')+answer.reason:'';
    const key=[p.kind,p.target||p.resource||'',p.cityId,p.otherId,now(game),p.kind==='break'?treaty.until:envoy?.id].join('/');
    return {key,kind:p.kind,accepted:answer?.accept,...terms(game,p,publicOnly),reason,cost,response,p};
  });
}

function dispatch(game,p,envoy) {
  const city=game.city(p.cityId);
  city.money-=fee;
  envoy.stamina-=game.rules.surrender.stamina;
  const order={type:'出使',owner:p.from,ai:p.from!==game.player,personId:envoy.id,personName:envoy.name,
    cityId:city.id,targetName:p.to,resolved:true};
  game.orders.push(order);
  return order;
}

function recall(game,a,b) {
  for(const order of game.orders) {
    if(order.resolved || order.type!=='battle')continue;
    const target=game.city(order.targetId);
    if(!(order.owner===a && target?.owner===b || order.owner===b && target?.owner===a))continue;
    order.resolved=true;
    game.cancelExpedition(game.city(order.cityId),target,order,'双方已订约');
  }
}

// All eligibility, capacity and balance checks precede the first debit.
// Invitations store only the terms; the recipient never gets charged on arrival.
function conclude(game,p,answer,events) {
  const {from:a,to:b,kind,target}=p;
  const d=game.state.diplomacy, date=now(game);
  const {treaty}=relation(game,a,b);
  const {title}=terms(game,p);
  let text;
  if(!answer.accept) {
    adjust(game,a,b,-2,0).retry=date+3;
    text=b+'婉拒'+a+'提出的「'+title+'」。'+answer.reason;
    record(game,a,b,'decline',text);
    return text;
  }
  if(kind==='break') {
    d.treaties=d.treaties.filter(t=>t!==treaty);
    d.inbox=d.inbox.filter(p=>p.from!==b || p.to!==a);
    adjust(game,a,b,-50,-45).retry=date+6;
    for(const {name} of standings(game))if(name!==a && name!==b)adjust(game,a,name,0,-12);
    text=a+'向'+b+'毁约，双方关系 −50、信任 −45，其余诸侯信任 −12。';
  } else if(peace(kind)) {
    const allied=kind!=='truce';
    const targetUntil=target?date+term.campaign:0;
    const until=treaty?.kind==='alliance'?Math.max(treaty.until,targetUntil):date+(allied?term.alliance:term.truce);
    d.treaties=d.treaties.filter(t=>t!==treaty);
    d.treaties.push({a,b,kind:allied?'alliance':'truce',until,target,campaignUntil:targetUntil});
    if(target)trackCoalition(game,a,b,target);
    adjust(game,a,b,allied?12:6,allied?8:4).retry=date+1;
    recall(game,a,b);
    text=a+'与'+b+(allied?'结盟':'停战')+' '+(until-date)+' 个月'+(target?'，共同讨伐'+target+' '+term.campaign+' 个月':'')+'。';
  } else {
    const plan=cargoPlan(game,p);
    deliver(plan);
    const pair=adjust(game,a,b,kind==='gift'?15:10,6);
    pair.retry=date+1;
    if(aid(kind))pair.aidRetry=date+3;
    text=plan.source.name+'向'+plan.dest.name+(kind==='gift'?'送礼':'拨付')+' '+plan.shipment+'，'+a+'与'+b+'关系 +'+(kind==='gift'?15:10)+'、信任 +6。';
  }
  record(game,a,b,kind,text,events);
  reconcileDiplomacy(game);
  return text;
}

export function sendEnvoy(game,city,other,key) {
  if(city!==game.city(city?.id) || suspended(game))throw Error('当前无法出使');
  const item=embassyOptions(game,city,other).find(item=>item.key===key);
  if(!item || item.reason)throw Error(item?.reason || '人选或局势已变，请重新商议');
  const {p}=item;
  if(p.kind==='break')return conclude(game,p,{accept:true});
  const envoy=diplomat(game,city), answer=evaluate(game,p);
  const order=dispatch(game,p,envoy);
  const text=conclude(game,p,answer);
  game.report(order,text,{status:answer.accept?'success':'failure',summary:text});
  if(answer.accept)civicDeed(game.state,envoy,item.title);
  return text;
}

export function proposeAI(game,offer,events) {
  const {from,to,kind}=offer;
  const d=game.state.diplomacy;
  if(!d || suspended(game) || kind==='break' || from===game.player || !active(game,to) ||
    to===game.player && (d.inbox.length>=3 || d.inbox.some(p=>p.from===from)))return false;
  const cities=game.cities.filter(c=>c.owner===from && !c.famine && !c.calamity && c.money>=fee+50)
    .sort((a,b)=>game.availableCount(b.id)-game.availableCount(a.id) || b.money-a.money);
  for(const city of cities) {
    const p=proposal(game,city,offer);
    const envoy=diplomat(game,city);
    if(impediment(game,p) || dispatchReason(city,p,envoy))continue;
    if(to===game.player) {
      dispatch(game,p,envoy);
      d.inbox.push({...p,id:d.nextId++,month:now(game),until:now(game)+3});
      record(game,from,to,'envoy',from+'派使来议「'+terms(game,p).title+'」，可在外交中答复。',events);
    } else {
      const response=evaluate(game,p);
      dispatch(game,p,envoy);
      conclude(game,p,response,events);
    }
    return true;
  }
  return false;
}

export function answerEnvoy(game,id,accept) {
  const d=game.state.diplomacy;
  const p=d?.inbox.find(p=>p.id===Number(id));
  if(!p || p.to!==game.player || p.until<=now(game) || typeof accept!=='boolean' || suspended(game))throw Error('来使已离去或当前不能答复');
  const reason=accept && impediment(game,p,true);
  if(reason)throw Error(reason);
  d.inbox=d.inbox.filter(i=>i!==p);
  return conclude(game,p,{accept,reason:''});
}

export function foreignOffice(game,{publicOnly=false}={}) {
  const d=game.state.diplomacy;
  const list=standings(game), top=list[0], date=now(game);
  const treaties=d.treaties.map(t=>({...t,left:t.until-date,campaignLeft:Math.max(0,t.campaignUntil-date)}));
  const rulers=list.map(r=>{
    const style=rulerStyle(r.name);
    const {relation:opinion,trust}=relation(game,r.name,game.player);
    const treaty=treaties.find(t=>[t.a,t.b].includes(r.name) && [t.a,t.b].includes(game.player));
    return {...r,style:style.name,policy:style.focus,weakness:style.weakness,relation:opinion,trust,
      treaty:r.name===game.player?null:treaty||null};
  });
  const inbox=d.inbox.map(p=>{
    const {title,detail}=terms(game,p,publicOnly);
    return {...p,title,detail:(p.motive?p.motive+' ':'')+detail,reason:impediment(game,p,true,publicOnly),left:p.until-date};
  });
  return {stage:stages[d.stage],pendingStage:stages[d.pending]||'',leader:top?.name||'',size:top?.count||0,rulers,treaties,
    inbox,history:d.history,warnings:d.warnings.map(w=>({...w,left:w.until-date}))};
}
