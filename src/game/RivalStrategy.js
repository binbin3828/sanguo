import {monthIndex} from './Recovery.js';
import {incomingSupplies} from './Convoy.js';

// Public geography and a short memory of the faction's own campaigns.
// Neither neighbouring troops nor enemy orders are inspected before scouting.
const hubs=new Set(['洛阳','长安','襄阳','许昌','建业','成都','邺']);
const sum=people=>people.reduce((n,p)=>n+p.troops,0);
const fronts=(view,c)=>view.expeditionTargets(c).filter(n=>n.owner).length;
const profile=ruler=>['吕布','董卓','马腾','公孙瓒'].includes(ruler)
  ? {pace:26,guard:0.21,ratio:0.88}
  : ['刘表','司马懿','刘璋'].includes(ruler)
    ? {pace:14,guard:0.36,ratio:1.16}
    : {pace:20,guard:0.27,ratio:1};

export function rememberMarch(game,source,target,ruler,won) {
  if(game.state.ruleset!=='baye2' || !ruler || ruler===game.player) return;
  const now=monthIndex(game.state);
  const old=source.marchHistory||[];
  const same=r=>r.target===target.id && r.ruler===ruler && r.enemy===target.owner;
  const last=old.find(same);
  const records=old.filter(r=>!same(r) && now-r.month<8);
  if(!won) records.push({target:target.id,ruler,enemy:target.owner,month:now,
    defeats:last && now-last.month<8?Math.min(2,last.defeats+1):1});
  source.marchHistory=records.slice(-8);
}

export function rivalTargets(view,city) {
  const now=monthIndex(view.state);
  const result=[];
  for(const target of view.expeditionTargets(city)) {
    const record=city.marchHistory?.find(r=>r.target===target.id && r.ruler===city.owner && r.enemy===target.owner);
    const age=record ? now-record.month : Infinity;
    if(record?.defeats>=2 && age<=3) continue;
    const neighbors=view.adjacent(target);
    const border=neighbors.filter(n=>n.owner && n.owner!==city.owner).length;
    const allies=neighbors.filter(n=>n.owner===city.owner).length;
    const hub=hubs.has(target.name);
    const lost=target.lostBy===city.owner && now-target.lostMonth<=4;
    const intel=city.recon;
    const superior=intel?.ruler===city.owner && intel.target===target.id && intel.enemy===target.owner &&
      now-intel.month<=2 && intel.troops>view.totalTroops(city)*0.8;
    const score=(superior?-45:0)+(!target.owner?95:0)+allies*14-border*6+
      (hub?(['曹操','袁绍'].includes(city.owner)?32:14):0)+(lost?24:0)-
      (age<=3?26:0);
    result.push({target,score,reason:!target.owner?'进驻空城':lost?'收复失地':allies>1?'邻城策应':hub?'争夺要地':'稳固边界'});
  }
  return result.sort((a,b)=>b.score-a.score||a.target.id-b.target.id);
}

// Reserve real officers, not just unassigned soldiers. The scouting officer
// remains on the defensive line. Avoid sending a lone governor to an empty city.
export function fieldPlan(view,city,foodCost,maxOfficers) {
  const troops=view.availableGenerals(city.id,'battle').sort((a,b)=>b.troops-a.troops);
  if(!troops.length || city.calamity || city.famine) return {blocked:'整备守军'};
  const all=view.battleDefenders(city);
  if(all.length<2) return {blocked:'须留守将'};
  const choice=rivalTargets(view,city)[0];
  if(!choice) return {blocked:'暂缓进军'};
  const {target}=choice;
  const style=profile(city.owner);
  const reserve=Math.ceil(sum(all)*Math.min(0.45,style.guard+Math.max(0,fronts(view,city)-1)*0.05));
  let remaining=sum(all);
  const party=[];
  const candidates=target.owner?troops:[...troops].reverse();
  for(const p of candidates) {
    if(party.length>=maxOfficers || (!target.owner && party.length)) break;
    if(remaining-p.troops<reserve || (!target.owner && p.troops<150)) continue;
    party.push(p);
    remaining-=p.troops;
  }
  const strength=sum(party);
  if(!party.length || (target.owner && strength<450)) return {blocked:'集结兵力'};
  // Take up to twenty turns of supplies. Time a shorter march only when
  // the remaining garrison can still reach the next harvest.
  const daily=foodCost(strength);
  const spare=Math.min(city.food,view.foodOutlook(city,city.food,-strength).minimum-1);
  const food=Math.min(spare,daily*(target.owner?20:3)+1);
  if(food<daily*(target.owner?14:3)+1) return {blocked:'留足收粮前军粮'};
  const scout=target.owner && view.availableGenerals(city.id,'scout').filter(p=>!party.includes(p))
    .sort((a,b)=>view.intelligence(b)-view.intelligence(a))[0];
  if(city.recon?.ruler===city.owner && city.recon.target===target.id && city.recon.enemy===target.owner &&
    monthIndex(view.state)-city.recon.month<=2 && strength<city.recon.troops*style.ratio)
    return {blocked:'增兵再议'};
  if(target.owner && (!scout || city.money<view.rules.scout.money)) return {blocked:'缺少侦察人手或经费'};
  return {...choice,party,strength,food,remaining,scout,ratio:style.ratio,pace:target.owner?style.pace:40};
}

// Use actual roads and only surplus assets. Planned transports are already paid,
// so count them at the receiving end without allowing forwarding in the same month.
export function rearSupport(view,source) {
  if(source.famine || source.calamity || view.expeditionTargets(source).length ||
     !view.availableGenerals(source.id,'move').length) return;
  const soldiers=view.totalTroops(source);
  const ownNeed=Math.max(50,view.garrisonFoodConsumption(source)*2);
  const spareFood=Math.max(0,Math.min(Math.floor(source.food/2),
    view.foodOutlook(source,source.food-incomingSupplies(view,source).food).minimum-ownNeed));
  const escort=view.availableGenerals(source.id,'transport').sort((a,b)=>(b.leadership||0)-(a.leadership||0))[0];
  const guards=view.battleDefenders(source);
  const choices=[];
  for(const {city,distance} of view.transportTargets(source.id)) {
    const pressure=fronts(view,city);
    const incoming=incomingSupplies(view,city);
    const expected=view.foodOutlook(city);
    const gap=Math.max(0,expected.needed-incoming.uncertain);
    if(!gap && !pressure) continue;
    const staff=view.generals(city.id);
    const inbound=view.orders.filter(o=>o.ai && o.owner===view.player && !o.resolved && o.targetId===city.id);
    const sentGold=inbound.reduce((v,o)=>v+(o.type==='transport'?o.cargo.money:0),0);
    const arrivals=inbound.filter(o=>o.type==='move').length;
    const present=view.totalTroops(city)+incoming.troops;
    const priority=pressure*20-distance*4+(hubs.has(city.name)?10:0);
    const intel=city.recon;
    const known=intel?.ruler===view.player && monthIndex(view.state)-intel.month<=4 &&
      view.expeditionTargets(city).some(c=>c.id===intel.target && c.owner===intel.enemy);
    const rally=known ? Math.min(12000,Math.ceil(intel.troops*1.5)) : 0;
    const demand=Math.max(0,Math.max(1800+pressure*650,rally)-present);
    if(escort) {
      const food=Math.min(spareFood,gap?gap+view.garrisonFoodConsumption(city):Math.max(0,100-expected.minimum-incoming.uncertain));
      const money=pressure ? Math.max(0,Math.min(source.money-200,120-city.money-sentGold)) : 0;
      const room=staff.reduce((n,p)=>n+view.maxTroops(p)-p.troops,0)-city.troops-incoming.reserve;
      let troops=Math.max(0,Math.min(source.troops,soldiers-600,demand,room,1000));
      if(!pressure || view.foodOutlook(city,city.food,troops).needed) troops=0;
      if(food>=20 || gap && food>0 || money>=30 || troops>=100) {
        choices.push({type:'transport',actor:escort,options:{targetId:city.id,food,money,troops},
          reason:gap?'补足粮期':'支援边军',score:priority+(gap && food?180:0)+troops/20+money/5});
      }
    }
    if(!pressure || arrivals || staff.length>=(rally?9:Math.min(6,pressure+3)) || guards.length<2) continue;
    const person=guards.find(p=>p.name!==source.owner && p.troops>=100 && sum(guards)-p.troops>=300 &&
      !view.orderFor(p.id) && !view.foodOutlook(city,city.food,p.troops).needed);
    if(person && (demand || staff.length<2)) choices.push({type:'move',actor:person,options:{targetId:city.id},
      reason:rally?'集结援军':'增派守将',score:priority+50+Math.min(100,demand/40)});
  }
  return choices.sort((a,b)=>b.score-a.score||a.options.targetId-b.options.targetId)[0];
}
