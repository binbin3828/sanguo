import { companies } from './Companies.js';
import { specialtyEffect } from './CitySpecialties.js';
import { incomingSupplies } from './Convoy.js';
import { commandOf, developmentAbility } from './Cultivation.js';
import { recoverySummary } from './Recovery.js';
import { allocationModes } from './Reinforcement.js';

export const policies = {
  balanced: ['均衡发展','兼顾寻访、开垦与招商，每月最多寻访一次。'],
  farming: ['农业重镇','优先开垦保粮，粮足后兼顾招商与寻访。'],
  commerce: ['商业重镇','优先招商筹款，商贸兴旺后转寻访和开垦。'],
  military: ['军事重镇','增加可募兵额，重视军费与粮草。募兵须另授权。'],
  talent: ['寻访人才','按交涉能力访贤，可优先派高智者寻宝。'],
  frontier: ['前线要塞','提前治理隐患，屯粮备战。主力补兵须另授权。']
};

export function governorFor(game,city,mode=city.domesticDelegation?.governor || 'default') {
  const officers=game.generals(city.id).filter(p=>!game.onExpedition(p.id));
  const named=officers.find(p=>'person:'+p.id===mode);
  if(named) return named;
  if(['command','civil'].includes(mode)) {
    const score=mode==='civil'?g=>developmentAbility(game,g):commandOf;
    return officers.sort((a,b)=>score(b)-score(a) || game.intelligence(b)-game.intelligence(a))[0];
  }
  return officers.find(p=>p.name===city.owner) || officers.sort((a,b)=>game.intelligence(b)-game.intelligence(a))[0];
}

export function validateGovernance(state, city) {
  const d = city.domesticDelegation;
  if (d !== undefined && (typeof d?.enabled !== 'boolean' ||
    (d.policy !== undefined && !Object.hasOwn(policies,d.policy)) ||
    (d.cursor !== undefined && (!Number.isInteger(d.cursor) || d.cursor < 0 || d.cursor > 3)) ||
    ['paused','recruit','treasures','allowRisk'].some(k=>d[k] !== undefined && typeof d[k] !== 'boolean'))) throw Error('城池方针设置损坏');
  if(d?.routeId!=null && (!Number.isInteger(d.routeId)||d.routeId===city.id||!state.cities.some(c=>c.id===d.routeId)))throw Error('运粮线路损坏');
  for(const key of ['targetFood','reserveFood']){
    if(d?.[key]!==undefined && (!Number.isSafeInteger(d[key]) || d[key]<0 || d[key]>999999))throw Error('运粮数量须为 0 至 999999 的整数');
  }
  if(d?.company!==undefined && !Object.hasOwn(companies,d.company))throw Error('补兵编队损坏');
  if(d?.governor!==undefined && !['default','civil','command'].includes(d.governor) &&
    !(typeof d.governor==='string' && d.governor.startsWith('person:') && d.governor.length<120)) throw Error('任命记录损坏');
  if (city.replenish !== undefined && !Object.hasOwn(allocationModes,city.replenish)) throw Error('补兵设置损坏');
  if (city.drafted !== undefined && (!Number.isSafeInteger(city.drafted) || city.drafted < 0 || city.drafted % 10)) throw Error('征兵记录损坏');
  if (state.newCityPolicy !== undefined && state.newCityPolicy !== 'manual' && !Object.hasOwn(policies,state.newCityPolicy)) throw Error('新城方针损坏');
}

export const isFront = (game,city) => game.expeditionTargets(city).some(t=>t.owner && t.owner!==game.player);

export function governanceSettings(city) {
  const d = city.domesticDelegation;
  return {routeId:d?.routeId ?? null,allowRisk:!!d?.allowRisk,targetFood:d?.targetFood??0,reserveFood:d?.reserveFood??0,
    company:d?.company || 'main',governor:d?.governor || 'default',enabled:!!d?.enabled, policy:d?.policy || 'balanced', paused:!!d?.paused, recruit:!!d?.recruit,
    treasures:!!d?.treasures, replenish:city.replenish || 'off'};
}

export function assignPolicy(game, scope, patch) {
  if (game.battle || game.state.pendingMonth || game.state.winner || game.state.succession) throw Error('当前无法调整城池方针');
  const cities = game.ownedCities().filter(c=>c.id === scope || scope === 'all' ||
    (scope === 'front' && isFront(game,c)) || (scope === 'rear' && !isFront(game,c)));
  if (scope === 'new') {
    if (patch.policy !== 'manual' && !Object.hasOwn(policies,patch.policy)) throw Error('方针无效');
    game.state.newCityPolicy = patch.policy;
    return;
  }
  if (!cities.length) throw Error('当前没有符合条件的己方城池');
  const changes = cities.map(city=>{
    const {replenish, ...d} = {...governanceSettings(city),...patch};
    if (d.governor?.startsWith('person:') && d.governor!==city.domesticDelegation?.governor &&
      !game.generals(city.id).some(p=>'person:'+p.id===d.governor && !game.onExpedition(p.id))) throw Error('请选择本城在任且尚未出征的武将');
    const cursor = d.policy === governanceSettings(city).policy ? city.domesticDelegation?.cursor || 0 : 0;
    const next = {id:city.id,domesticDelegation:{...d,cursor},replenish};
    validateGovernance(game.state,next);
    return next;
  });
  cities.forEach((city,i)=>{
    Object.assign(city,changes[i]);
    city.governor=governorFor(game,city)?.name || '';
  });
}

export function resetAdministration(game, city) {
  delete city.recovery;
  delete city.councilCursor;
  delete city.tracking;
  delete city.inquiries;
  delete city.searchMisses;
  delete city.replenish;
  delete city.domesticDelegation;
  const policy = game.state.newCityPolicy;
  if (city.owner === game.player && policy && Object.hasOwn(policies,policy))
    city.domesticDelegation = {enabled:true,policy,cursor:0};
}

export function troopVacancy(game,city) {
  const capacity=game.generals(city.id).reduce((n,p)=>n+(game.onExpedition(p.id) ? 0 : game.maxTroops(p)),0);
  return Math.max(0,capacity-game.totalTroops(city)-incomingSupplies(game,city).reserve-recoverySummary(city,game.state).due);
}

// Divide whole ten-soldier lots, keeping any remainder with the first officers.
export function splitLevy(total,count) {
  if (!Number.isSafeInteger(total) || !Number.isSafeInteger(count) || count<1 || total<10*count || total%10) return [];
  const lots=total/10;
  return Array.from({length:count},(_,i)=>10*(Math.floor(lots/count)+(i<lots%count?1:0)));
}

function levyPerOfficer(city) {
  return Math.floor(city.loyalty * 2) * 10;
}

export function levyOfficers(city,total) {
  const capacity = levyPerOfficer(city);
  return capacity > 0 && Number.isSafeInteger(total) && total > 0 ? Math.ceil(total / capacity) : 0;
}

export function recruitLimits(city,count=1) {
  const quota = levyQuota(city);
  const perOfficer = levyPerOfficer(city);
  const officers = perOfficer * Math.max(0,count);
  const funds = Math.floor(city.money) * 10;
  const max = Math.min(officers, funds, quota.remaining);
  return { quota, perOfficer, officers, funds, max };
}

export function maxRecruitAmount(city,count=1) {
  return recruitLimits(city,count).max;
}

// Population represents a monthly pool, not a permanent loss. An occupation
// changes policy but does not refill the pool before the month closes.
export function levyQuota(city) {
  const governor=city.generals.find(g=>g.status==='active' && g.owner===city.owner && g.name===city.governor);
  const leadership=governor && Number.isFinite(governor.leadership) ? commandOf(governor) : 50;
  const policy=city.domesticDelegation;
  const bonus=policy?.enabled && !policy.paused && policy.policy==='military' ? 1.25 : 1;
  const population=Math.floor(city.population*0.04);
  const mobilized=Math.floor(city.loyalty*(150+leadership)*bonus/10);
  // Small towns are usually population-bound. Apply the same multiplier to
  // either bottleneck, then round down once to legal ten-person batches.
  const levy=city.owner ? specialtyEffect(city,'levy') : 0;
  const limit=Math.floor(Math.min(population,mobilized)*(100+levy)/1000)*10;
  return {limit,remaining:Math.max(0,limit-(city.drafted||0)),reason:population<mobilized?'人口':'民忠与太守统率'};
}

export function planLevy(game,city,standby,gold,cost) {
  const vacancy=troopVacancy(game,city);
  const quota=levyQuota(city);
  const member=standby.slice().reverse().find(m=>m.stamina>=cost);
  const blocked=vacancy<10?'缺额不足十人':!member?'无可征兵武将':!quota.remaining?'本月兵额已尽':
    !gold?'预留后金钱不足':city.famine || city.calamity?'灾情未平':'';
  if(blocked) return {blocked};
  // Find the largest ten-person batch whose upkeep is covered through harvest.
  let low=0, high=Math.floor(Math.min(vacancy,quota.remaining,city.loyalty*20,gold*10)/10);
  while(low<high) {
    const mid=Math.ceil((low+high)/2);
    if(game.foodOutlook(city,city.food,mid*10).needed) high=mid-1;
    else low=mid;
  }
  return low ? {member,amount:low*10} : {blocked:'粮草难以支撑'};
}
