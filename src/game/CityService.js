import {citySpecialty,specialtyEffect} from './CitySpecialties.js';

// Capture just the identity of a local drill, never a player-supplied multiplier.
// Contingents use the road they actually marched from, including allied columns.
function station(game,battle,unit) {
  const defending=unit.side===(battle.mode==='defend'?'player':'enemy');
  const home=game.battleUnitCity(battle,unit);
  const effects=citySpecialty(home)?.effects;
  return effects?.fire || defending && (effects?.ridge || effects?.pass) ? home.name : undefined;
}

export function musterLocalUnits(game,battle,units=battle.units) {
  if(!battle.cityRules)return;
  for(const unit of units) {
    const name=station(game,battle,unit);
    if(name)unit.fieldOrigin=name;
  }
}

export function validateLocalUnits(game,battle) {
  if(!battle)return;
  // Battles begun before the atlas retain their original rules, even if they
  // were saved at the defender selection screen.
  if(battle.cityRules!==undefined && (battle.cityRules!==1 || game.state.ruleset!=='baye2'))
    throw Error('城略版本不兼容');
  for(const unit of battle.units) {
    const expected=battle.cityRules?station(game,battle,unit):undefined;
    if(unit.fieldOrigin!==expected || expected && !game.battleUnitCity(battle,unit).generals.some(g=>g.id===unit.personId) ||
      battle.cityRules && unit.originCityId!==undefined &&
      (!battle.attackSourceIds?.includes(unit.originCityId) || unit.side===(battle.mode==='defend'?'player':'enemy')))
      throw Error('城略驻地记录损坏');
  }
}

export function localGuard(unit,tile) {
  if(!unit?.fieldOrigin)return 0;
  if(tile==='mountain' || tile==='forest')return specialtyEffect(unit.fieldOrigin,'ridge');
  if(tile==='gate' || tile==='camp')return specialtyEffect(unit.fieldOrigin,'pass');
  return 0;
}

const firePlans=new Set(['火攻','火箭','烈火','火艟','业火']);
export const fireSaving=(unit,skill)=>unit.fieldOrigin && firePlans.has(skill.name)?
  specialtyEffect(unit.fieldOrigin,'fire'):0;

// The watch observes the new month *after* treaties, resupply and garrison
// changes. Never write rival intelligence to the player's snapshot map.
export function borderWatch(game,events) {
  const city=game.cities.find(c=>game.localBenefit(c,'watch'));
  if(!city || !game.battleDefenders(city).length)return;
  const neighbors=game.expeditionTargets(city).filter(c=>c.owner).sort((a,b)=>a.id-b.id);
  if(!neighbors.length)return;
  const date=game.state.year*12+game.state.month;
  const target=neighbors[(date-1)%neighbors.length];
  if(city.owner===game.player) {
    const intel=game.recordCityIntel(target);
    events.push({type:'military',cityId:target.id,ruler:city.owner,
      text:city.name+'烽报 · '+target.name+'有守军 '+intel.totalTroops+' 兵，已更新城池情报。'});
  } else {
    city.recon={ruler:city.owner,target:target.id,enemy:target.owner,month:date,
      troops:game.totalTroops(target,true),arms:[...new Set(game.generals(target.id).map(p=>p.armsType))]};
  }
}
