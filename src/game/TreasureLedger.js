import { relicRank } from './Relics.js';

// Enumerate physical items only. A battle, a scout report and a chronicle contain references.
export function* holdings(state) {
  for(const city of state.cities) {
    for(const item of city.items) yield {item,city};
    for(const person of city.generals) for(const item of person.equipment)
      yield {item,person,city};
  }
  for(const order of state.orders) if(!order.resolved && order.traveler)
    for(const item of order.traveler.equipment) yield {item,person:order.traveler,travel:true};
  for(const {general} of state.arrivals||[]) for(const item of general.equipment||[])
    yield {item,person:general,future:true};
  for(const item of state.usedItems||[]) yield {item,used:true};
}

export function beginLedger(state) {
  state.treasureIndex=[];
  for(const {item,person,city} of holdings(state)) {
    state.treasureIndex.push([item.id,item.name]);
    if(person) item.origin=person.name+'旧藏';
    else if(item.found) item.origin=city.name+'府库';
  }
  validateLedger(state);
}

export function validateLedger(state) {
  const known=new Map(state.goods.map(g=>[g.name,g]));
  const ids=new Set(),unique=new Set();
  const register=state.treasureIndex && new Map(state.treasureIndex);
  for(const {item,used} of holdings(state)) {
    if(typeof item?.id!=='string'||!item.id||ids.has(item.id)||!known.has(item.name) ||
      register && register.get(item.id)!==item.name) throw Error('宝物实例与登记不符');
    if(used && (known.get(item.name).type!=='使用'||typeof item.recipient!=='string'||
      typeof item.place!=='string'||typeof item.date!=='string'||typeof item.owner!=='string')) throw Error('道具消耗记录损坏');
    ids.add(item.id);
    if(relicRank[item.name]!=='神器') continue;
    if(unique.has(item.name)) throw Error('神器重复投放');
    unique.add(item.name);
  }
  if(register && state.treasureIndex.length!==ids.size) throw Error('宝物遗失或重复登记');
}

export function consumeItem(state,city,person,item) {
  (state.usedItems??=[]).push({id:item.id,name:item.name,origin:item.origin,
    recipient:person.name,place:city.name,owner:city.owner,date:state.year+'年'+state.month+'月'});
}

// Never tell the player about hidden stores, future arrivals or enemy acquisitions.
export function knownHoldings(game) {
  const list=[];
  for(const {item,city,person,used,future,travel} of holdings(game.state)) {
    if(future) continue;
    const row={itemId:item.id,name:item.name,origin:[item.origin,item.recovered].filter(Boolean).join(' · '),rank:relicRank[item.name]||'道具'};
    if(used) {
      if(item.owner===game.player) list.push({...row,group:'used',location:item.date+' · '+item.place+' · '+item.recipient+'已使用'});
    } else if(person) {
      if(person.owner===game.player && person.status==='active')
        list.push({...row,group:'worn',location:person.name+' · '+(travel?'在途':city.name)});
      else if(person.status==='captive' && city?.owner===game.player) {
        const canConfiscate=!city.acted && !game.orderFor(person.id) && !game.battle &&
          !game.state.pendingMonth && !game.state.rivalBattle && !game.state.succession && !game.state.winner;
        const location=city.name+' · '+person.name+'携带'+(canConfiscate?'，可没收':'');
        list.push({...row,group:'captive',cityId:city.id,personId:person.id,personName:person.name,canConfiscate,location});
      }
    } else if(item.found && city.owner===game.player)
      list.push({...row,group:'stored',location:city.name+' · 可赏赐'});
  }
  return list;
}

// Check the original city register against the local vault and known holdings.
// An unconfirmed destination must never depend on where an enemy item is now.
export function missingTreasureStores(game,name,knownIds) {
  const registered=new Map(game.state.treasureIndex);
  if(!registered.size || !game.openingCities) return [];
  const openingById=new Map(game.openingCities.map(city=>[city.id,city]));
  return game.ownedCities().filter(city=>openingById.get(city.id)?.items.some(item=>
    item.name===name && registered.get(item.id)===name && !knownIds.has(item.id) &&
    !city.items.some(present=>present.id===item.id))).map(city=>city.name);
}
