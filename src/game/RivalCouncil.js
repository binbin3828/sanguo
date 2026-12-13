import { leads, checkLead } from './Discovery.js';
import { planDomesticDelegation } from './DomesticDelegation.js';
import { reinforce } from './Reinforcement.js';
import { isFront } from './Governance.js';

// A rival uses the campaign's actual cities, order queue and RNG. Keep its
// private reports, reconnaissance and collection history out of the player's UI.
function perspective(game,ruler) {
  const view=Object.create(game);
  view.state={...game.state,player:ruler,cityIntel:{},messages:[],reports:[],chronicle:null};
  return view;
}

function issue(view,city,type,actor,options={}) {
  const order=view.action(city.id,type,actor.id,options);
  order.ai=true;
  order.owner=city.owner;
  return order;
}

function resupply(view,city) {
  const deficit=view.foodOutlook(city).needed;
  if(!deficit) return;
  const merchant=view.availableGenerals(city.id,'exchange').at(-1);
  const amount=Math.min(deficit+view.garrisonFoodConsumption(city),Math.floor(city.money/5));
  if(merchant && amount) issue(view,city,'exchange',merchant,{direction:'buy',amount});
}

function march(game,view,city,foodCost,maxOfficers) {
  const troops=view.availableGenerals(city.id,'battle').sort((a,b)=>b.troops-a.troops);
  if(troops.length<2 || city.calamity || city.famine || city.food<50) return;
  const neighbors=view.expeditionTargets(city);
  if(!neighbors.length || view.roll(100)>=18) return;
  const target=neighbors.find(t=>!t.owner) || neighbors[view.roll(neighbors.length)];
  const party=troops.slice(0,Math.min(troops.length-1,maxOfficers));
  const strength=party.reduce((n,p)=>n+p.troops,0);
  const food=Math.max(1,foodCost(strength)*(target.owner?20:3)+1);
  if(city.food<food+view.garrisonFoodConsumption(city)*3) return;
  if(target.owner) {
    if(strength<900 || city.money<view.rules.scout.money) return;
    const scout=view.availableGenerals(city.id,'scout').find(p=>!party.includes(p));
    if(!scout) return;
    const {scoutIntel:intel}=issue(view,city,'scout',scout,{targetId:target.id});
    if(strength<intel.totalTroops*0.9) {
      const officer=party.at(-1);
      const subject=intel.defenders.filter(p=>p.name!==intel.owner).sort((a,b)=>a.loyalty-b.loyalty)[0];
      if(subject && city.money>=100) issue(view,city,subject.loyalty<60?'canvass':'alienate',officer,
        {targetCityId:target.id,targetId:subject.id,targetOwner:target.owner});
      return;
    }
  }
  game.orderExpedition(city,target,party,food);
}

export function runRivalCouncil(game,events,foodCost,maxOfficers) {
  for(const city of game.cities) {
    if(!city.owner || city.owner===game.player || city.acted) continue;
    const view=perspective(game,city.owner);
    const front=isFront(view,city);
    const settings={enabled:true,policy:front?'frontier':'balanced',recruit:front,replenish:'strength'};
    const before=game.orders.length;
    const start={money:city.money,food:city.food,troops:view.totalTroops(city)};
    reinforce(view,city,'strength');
    resupply(view,city);
    const hasInquiry=leads(city).some(lead=>view.availableGenerals(city.id,'investigate')
      .some(person=>!checkLead(view,city,lead,person)));
    if(!city.calamity && !city.famine && !hasInquiry) {
      march(game,view,city,foodCost,maxOfficers);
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
    game.onCouncil?.({cityId:city.id,start,end:{money:city.money,food:city.food,troops:view.totalTroops(city,true)},
      orders:game.orders.slice(before),banquets:plan.orders.filter(o=>o.type==='banquet').length});
  }
}
