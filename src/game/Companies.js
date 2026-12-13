import { MAX_BATTLE_GENERALS } from './BattleCore.js?v=20261212-joint-defense';

export const companies={main:'主力',ride:'轻骑',river:'江防',border:'边防',train:'练兵'};
export const tactics={steady:'稳进',charge:'强袭',guard:'守势'};

export function validateCompanies(state) {
  if(state.companies===undefined)return;
  if(!state.companies || typeof state.companies!=='object' || Array.isArray(state.companies))throw Error('编队存档损坏');
  for(const [key,team] of Object.entries(state.companies)){
    if(!Object.hasOwn(companies,key) || !Object.hasOwn(tactics,team?.tactic) || !Array.isArray(team.members) ||
      !team.members.length || team.members.length>MAX_BATTLE_GENERALS ||
      team.members.some(p=>typeof p?.id!=='string'||!p.id||typeof p.name!=='string'||!p.name) ||
      new Set(team.members.map(p=>p.id)).size!==team.members.length)throw Error('编队成员损坏');
  }
}

function candidates(game,city,defense) {
  if(!city || city.owner!==game.player)throw Error('只能在己方城池编队');
  return defense ? game.battleDefenders(city) : game.availableGenerals(city.id,'battle');
}

export function saveCompany(game,city,key,ids,tactic='steady',defense=false) {
  if(!Object.hasOwn(companies,key)||!Object.hasOwn(tactics,tactic))throw Error('请选择编队和战术');
  if(!Array.isArray(ids)||!ids.length||ids.length>MAX_BATTLE_GENERALS||new Set(ids).size!==ids.length)
    throw Error('请选择不同的武将');
  const available=candidates(game,city,defense);
  const members=ids.map(id=>{
    const p=available.find(person=>person.id===id);
    if(!p)throw Error('编队中有无法到阵的武将');
    return {id,name:p.name};
  });
  (game.state.companies??={})[key]={members,tactic};
}

export function companyRoll(game,city,key,defense=false){
  const team=game.state.companies?.[key];
  if(!team)return null;
  const available=candidates(game,city,defense);
  const selectedIds=[], absent=[];
  for(const {id,name} of team.members){
    if(available.some(p=>p.id===id)){ selectedIds.push(id);continue; }
    const cityOf=game.cities.find(c=>c.generals.some(p=>p.id===id));
    const p=cityOf?.generals.find(p=>p.id===id);
    const reason=!p?'暂未归队':p.status==='captive'?'被俘':p.status!=='active'||p.owner!==game.player?'已离队':
      cityOf!==city?'驻'+cityOf.name:game.onExpedition(id)?'已出征':!p.troops?'无兵':
      game.orderFor(id)?'已接令':p.stamina<game.rules.battle.stamina?'体力不足':'无法出战';
    absent.push({id,name,reason});
  }
  const reserves=available.filter(p=>!selectedIds.includes(p.id)).sort((a,b)=>b.troops-a.troops).slice(0,absent.length);
  return {selectedIds,absent,reserves,tactic:team.tactic};
}

export function companyPriority(game,city) {
  const key=city.domesticDelegation?.company || 'main';
  const ids=game.state?.companies?.[key]?.members.map(p=>p.id) || [];
  return p=>ids.includes(p.id)?ids.indexOf(p.id):Infinity;
}
