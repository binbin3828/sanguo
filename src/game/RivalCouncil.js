import { rivalGrantPlan } from './LoadoutCouncil.js';
import {localPolicy} from './CityStrategy.js';
import { fieldPlan, reviseColumn, jointFronts, rearSupport, rulerStyle } from './RivalStrategy.js';
import { incomingSupplies } from './Convoy.js';
import { monthIndex } from './Recovery.js';
import { leads, checkLead } from './Discovery.js';
import { planDomesticDelegation } from './DomesticDelegation.js';
import { reinforce } from './Reinforcement.js';
import { isFront } from './Governance.js';

// A rival uses the campaign's actual cities, order queue and RNG. Keep its
// private reports, reconnaissance and collection history out of the player's UI.
export function perspective(game,ruler) {
  const view=Object.create(game);
  view.state={...game.state,player:ruler,cityIntel:{},messages:[],reports:[],chronicle:null};
  return view;
}

// Called once after orders and battles settle. The local view shares actual
// people and inventory, but never writes the rival's log into our chronicle.
export function awardRivalEquipment(game,city) {
  const s=game.state;
  if(s.ruleset!=='baye2' || s.winner || s.battle || s.rivalBattle || s.succession ||
    !city?.owner || game.city(city.id)!==city || city.owner===s.player || city.acted ||
    city.lastGrantMonth===monthIndex(s) || !city.items.some(i=>i.found))return;
  const view=perspective(game,city.owner);
  // Completed orders remain listed until upkeep. Only unfinished commitments
  // prevent a recipient from equipping gear after returning to the garrison.
  view.state.orders=s.orders.filter(o=>!o.resolved);
  if(s.pendingMonth && view.orders.length)return;
  delete view.state.pendingMonth;
  const plan=rivalGrantPlan(view,city);
  if(!plan)return;
  const {g,item,replace}=plan;
  // Consume seals/fruit against the real campaign so the first usedItems
  // entry cannot be stranded in a temporary perspective.
  const result=(replace?view:game).grantCityItem(city,g,item.id,replace?.id);
  city.lastGrantMonth=monthIndex(s);
  return result;
}

function issue(view,city,type,actor,options={}) {
  const order=view.action(city.id,type,actor.id,options);
  order.ai=true;
  order.owner=city.owner;
  return order;
}

function resupply(view,city) {
  const deficit=Math.max(view.foodOutlook(city).needed-incomingSupplies(view,city).uncertain,
    view.garrisonFoodConsumption(city)+1-city.food,0);
  if(deficit<=0) return;
  const merchant=view.availableGenerals(city.id,'exchange').at(-1);
  const amount=Math.min(deficit+view.garrisonFoodConsumption(city),view.exchangeLimit(city,'buy'));
  if(merchant && amount) issue(view,city,'exchange',merchant,{direction:'buy',amount});
}

function march(game,view,city,foodCost,maxOfficers) {
  const plan=fieldPlan(view,city,foodCost,maxOfficers);
  if(plan.blocked) return plan.blocked;
  const {target,scout}=plan;
  let {party,strength,food}=plan;
  if(!plan.support && view.roll(100)>=plan.pace) return '整军待机';
  if(target.owner) {
    const {scoutIntel:intel}=issue(view,city,'scout',scout,{targetId:target.id});
    city.recon={ruler:city.owner,target:target.id,enemy:intel.owner,month:monthIndex(game.state),
      troops:intel.totalTroops,arms:[...new Set(intel.defenders.map(p=>p.armsType))]};
    ({party,strength,food}=reviseColumn(view,city,plan,intel,foodCost,maxOfficers));
    if(strength+plan.support<intel.totalTroops*plan.ratio) {
      const officer=party.at(-1);
      const subject=intel.defenders.filter(p=>p.name!==intel.owner).sort((a,b)=>a.loyalty-b.loyalty)[0];
      if(subject && city.money>=100) issue(view,city,subject.loyalty<60?'canvass':'alienate',officer,
        {targetCityId:target.id,targetId:subject.id,targetOwner:target.owner});
      return '敌众暂缓';
    }
  }
  const order=game.orderExpedition(city,target,party,food);
  const invitee=!plan.support && plan.flanks.find(name=>name!==game.player);
  if(invitee) order.invited=invitee;
  city.lastMarch={ruler:city.owner,month:monthIndex(game.state),target:target.id,strength};
  return plan.reason;
}

export function runRivalCouncil(game,events,foodCost,maxOfficers) {
  // Budget rear relief before the border cities decide whether to buy grain.
  const cities=game.cities.filter(c=>c.owner && c.owner!==game.player && !c.acted);
  const border=new Set(cities.filter(c=>game.expeditionTargets(c).length));
  for(const city of cities.sort((a,b)=>Number(border.has(a))-Number(border.has(b)))) {
    const view=perspective(game,city.owner);
    const front=isFront(view,city);
    const small=view.generals(city.id).length<=3;
    const style=rulerStyle(city.owner);
    const settings={enabled:true,...localPolicy(city,front,style),
      recruit:front || (small && border.has(city)) || (style.levy && city.troops<800),
      replenish:small?'fair':'strength'};
    const before=game.orders.length;
    const start={money:city.money,food:city.food,troops:view.totalTroops(city)};
    reinforce(view,city,settings.replenish);
    resupply(view,city);
    const hasInquiry=leads(city).some(lead=>view.availableGenerals(city.id,'investigate')
      .some(person=>!checkLead(view,city,lead,person)));
    let decision=hasInquiry?'追查线索':'救灾';
    // The campaign can end before a multi-month treasure inquiry finishes.
    // Keep the army's opening, then let uncommitted officers follow the lead.
    const concert=hasInquiry && jointFronts(view,city.owner)
      .some(p=>view.expeditionTargets(city).some(t=>t.owner===p.target));
    if(!city.calamity && !city.famine && (!hasInquiry || concert)) {
      const aid=!border.has(city) && rearSupport(view,city);
      if(aid) {
        issue(view,city,aid.type,aid.actor,aid.options);
        decision=aid.reason;
      } else decision=border.has(city)?march(game,view,city,foodCost,maxOfficers):'休养生息';
      const envoy=view.availableGenerals(city.id,'surrender').sort((a,b)=>view.persuasion(b)-view.persuasion(a))[0];
      const captive=envoy && city.generals.find(p=>p.status==='captive' && view.surrenderChance(envoy,p)>0);
      if (captive && envoy && view.roll(100)<50) {
        const wasAlly=captive.formerOwner===game.player;
        issue(view,city,'surrender',envoy,{targetId:captive.id});
        if(captive.status==='active' && wasAlly)
          events.push({type:'general',cityId:city.id,ruler:city.owner,text:`${captive.name}已投效${city.owner}。`});
      }
    }
    const plan=planDomesticDelegation(view,city,view.rules,settings);
    for(const o of plan.orders) {
      if(o.type==='banquet') view.treatGeneral(city.id,o.personId);
      else issue(view,city,o.type,{id:o.personId},{recruitAmount:o.amount,targetId:o.targetId,direction:o.direction});
    }
    city.councilCursor=plan.cursor;
    game.onCouncil?.({decision,cityId:city.id,start,end:{money:city.money,food:city.food,troops:view.totalTroops(city,true)},
      orders:game.orders.slice(before),banquets:plan.orders.filter(o=>o.type==='banquet').length});
  }
}
