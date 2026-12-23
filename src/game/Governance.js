import { companies } from './Companies.js';
import { specialtyEffect } from './CitySpecialties.js';
import { incomingSupplies } from './Convoy.js';
import { rosterScore } from './OfficerRosterOrder.js';
import { recoverySummary } from './Recovery.js';
import { autoReplenishEnabled } from './Reinforcement.js';

export const policies = {
  balanced: ['均衡发展','兼顾寻访、开垦与招商，每月最多寻访一次。'],
  farming: ['农业重镇','优先开垦保粮，粮足后兼顾招商与寻访。'],
  commerce: ['商业重镇','优先招商筹款，商贸兴旺后转寻访和开垦。'],
  military: ['军事重镇','三将待命时可派两将募兵，重视军费与粮草。募兵须另授权。'],
  frontier: ['前线要塞','提前治理隐患，屯粮备战。主力补兵须另授权。'],
  talent: ['访贤寻宝','按交涉能力访贤，可优先派高智者寻宝。']
};

export function governorFor(game,city) {
  const officers=game.generals(city.id).filter(p=>!game.onExpedition(p.id));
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
  const resume=d?.resume;
  if(resume!==undefined && (typeof resume?.enabled!=='boolean' || typeof resume.recruit!=='boolean' ||
    !['off','strength'].includes(resume.replenish) || (resume.routeId!==null &&
    (resume.routeId===city.id || !state.cities.some(c=>c.id===resume.routeId)))))throw Error('托管记录损坏');
  if(d?.company!==undefined && !Object.hasOwn(companies,d.company))throw Error('补兵编队损坏');
  if(d?.governor!==undefined && !['default','civil','command'].includes(d.governor) &&
    !(typeof d.governor==='string' && d.governor.startsWith('person:') && d.governor.length<120)) throw Error('任命记录损坏');
  if (city.replenish !== undefined && city.replenish !== 'off' && !autoReplenishEnabled(city.replenish)) throw Error('补兵设置损坏');
  if (city.drafted !== undefined && (!Number.isSafeInteger(city.drafted) || city.drafted < 0 || city.drafted % 10)) throw Error('征兵记录损坏');
  if (state.newCityPolicy !== undefined && state.newCityPolicy !== 'manual' && !Object.hasOwn(policies,state.newCityPolicy)) throw Error('新城方针损坏');
}

export const isFront = (game,city) => game.expeditionTargets(city).some(t=>t.owner && t.owner!==game.player);

export function governanceSettings(city) {
  const d = city.domesticDelegation;
  return {routeId:d?.routeId ?? null,allowRisk:!!d?.allowRisk,targetFood:d?.targetFood??0,reserveFood:d?.reserveFood??0,
    company:d?.company || 'main',enabled:!!d?.enabled, policy:d?.policy || 'balanced', paused:!!d?.paused, recruit:!!d?.recruit,
    treasures:!!d?.treasures, replenish:autoReplenishEnabled(city.replenish) ? 'strength' : 'off'};
}

export function hasAutomation(d) {
  return !!(d.enabled || d.recruit || d.routeId!=null || autoReplenishEnabled(d.replenish));
}

export function automationOn(city) {
  const d=governanceSettings(city);
  return !d.paused && hasAutomation(d);
}

// Only remember authorizations. The strategy, grain limits and risk preference stay in place.
export function closeAutomation(game,city) {
  const {enabled,recruit,replenish,routeId}=governanceSettings(city);
  assignPolicy(game,city.id,{enabled:false,recruit:false,replenish:'off',routeId:null,paused:false,
    resume:{enabled,recruit,replenish,routeId}});
}

export function toggleAutomation(game,city) {
  const d=governanceSettings(city);
  const saved=city.domesticDelegation?.resume;
  if(!d.paused && hasAutomation(d)){
    closeAutomation(game,city);
  }else if(d.paused && hasAutomation(d)){
    assignPolicy(game,city.id,{paused:false});
  }else if(saved){
    assignPolicy(game,city.id,{enabled:saved.enabled,recruit:saved.recruit,replenish:saved.replenish,
      routeId:saved.routeId,paused:false});
  }else{
    assignPolicy(game,city.id,{enabled:true,paused:false});
  }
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
    delete d.governor; // Ignore legacy appointment overrides.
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
  delete city.regroupMonth;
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

export function levyPerOfficer(city,modern=true) {
  const bonus=modern && city.owner ? specialtyEffect(city,'levy') : 0;
  return Math.floor(city.loyalty*2*(100+bonus)/100)*10;
}

export function levyOfficers(city,total,modern=true) {
  const capacity = levyPerOfficer(city,modern);
  return capacity > 0 && Number.isSafeInteger(total) && total > 0 ? Math.ceil(total / capacity) : 0;
}

export function recruitLimits(city,count=1,modern=true) {
  const perOfficer = levyPerOfficer(city,modern);
  const officers = perOfficer * Math.max(0,count);
  const funds = Math.floor(city.money) * 10;
  return { perOfficer, officers, funds, max:Math.min(officers,funds) };
}

export function maxRecruitAmount(city,count=1,modern=true) {
  return recruitLimits(city,count,modern).max;
}

// Price the whole batch against the same vacancy and harvest forecast.
function sustainableLevy(game,city,limit) {
  let low=0, high=Math.floor(Math.min(troopVacancy(game,city),limit)/10);
  while(low<high) {
    const mid=Math.ceil((low+high)/2);
    if(game.foodOutlook(city,city.food,mid*10).needed) high=mid-1;
    else low=mid;
  }
  return low*10;
}

export function recruitDraft(game,city,marchIds=[]) {
  const modern=game.state.ruleset==='baye2';
  const staff=game.availableGenerals(city.id,'recruit');
  const priority=p=>Number(marchIds.includes(p.id))*2+Number(!!p.focus);
  staff.sort((a,b)=>priority(a)-priority(b) || rosterScore(game,a)-rosterScore(game,b));
  // Keep the strongest available commander for the next march, even when
  // a weaker officer is marked for training.
  const commander=staff.reduce((best,p)=>!best || rosterScore(game,p)>rosterScore(game,best)?p:best,null);
  const ids=staff.filter(p=>p!==commander).map(p=>p.id);
  if(commander)ids.push(commander.id);
  // A partial last batch still spends a whole command. Leave it to the player.
  const cap=levyPerOfficer(city,modern);
  const limit=Math.min((city.money-50)*10,(ids.length-1)*cap);
  const affordable=sustainableLevy(game,city,limit);
  const count=cap ? Math.floor(affordable/cap) : 0;
  const preset=Object.fromEntries(ids.slice(0,count).map(id=>[id,cap]));
  return {
    type:'recruit',cityId:city.id,preset,recruitAmounts:{...preset},
    get selectedIds(){return Object.keys(this.recruitAmounts);}
  };
}

// The selected amounts are the source of truth. Editing a row releases only
// that officer's budget, never another officer's allocation.
export function recruitBudget(game,draft) {
  const city=game.city(draft.cityId);
  const cap=levyPerOfficer(city,game.state.ruleset==='baye2');
  const total=Object.values(draft.recruitAmounts).reduce((sum,n)=>sum+n,0);
  const balance=city.money-total/10;
  const next=Math.min(cap,Math.max(0,Math.floor(balance)*10));
  return {cap,total,balance,next};
}

export function toggleRecruit(game,draft,id) {
  const amounts=draft.recruitAmounts;
  if(Object.hasOwn(amounts,id)) {
    delete amounts[id];
    return;
  }
  const {next}=recruitBudget(game,draft);
  if(next && game.availableGenerals(draft.cityId,'recruit').some(p=>p.id===id)) amounts[id]=next;
}

export function planLevy(game,city,standby,gold,cost,limit) {
  const members=standby.slice().reverse().filter(m=>m.stamina>=cost).slice(0,limit);
  const capacity=levyPerOfficer(city);
  const blocked=troopVacancy(game,city)<10?'缺额不足十人':!members.length?'无可征兵武将':!capacity?'民忠不足':
    !gold?'预留后金钱不足':city.famine || city.calamity?'灾情未平':'';
  if(blocked) return {blocked};
  const amount=sustainableLevy(game,city,Math.min(members.length*capacity,gold*10));
  if(!amount)return {blocked:'粮草难以支撑'};
  return {members,amount};
}
