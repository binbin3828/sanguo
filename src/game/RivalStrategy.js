import {campaignPriority} from './ScenarioExpansion.js';
import {monthIndex} from './Recovery.js';
import {incomingSupplies} from './Convoy.js';
import {marchColumn, marchTerrain} from './MarchTerrain.js';
import {strategicCityValue} from './CityStrategy.js';
import {canCombine,relation} from './Treaties.js';
import {campaignFront,frontPressure,approach,counterWindow,supplyView} from './StrategicPressure.js';
import {difficultyOf} from './Difficulty.js';
import {commandOf} from './Cultivation.js';

// Public geography and a short memory of the faction's own campaigns.
// Neither neighbouring troops nor enemy orders are inspected before scouting.
const hubs=new Set(['洛阳','长安','襄阳','许昌','建业','成都','邺']);
const sum=people=>people.reduce((n,p)=>n+p.troops,0);
const fronts=(view,c)=>view.expeditionTargets(c).filter(n=>n.owner).length;
// Pace is the monthly chance to mobilize when the army is ready. Guard is
// the minimum share left behind. Ratio is checked *after* paid reconnaissance.
function style(name,focus,weakness,pace,guard,ratio,traits={}) {
  return {name,focus,weakness,pace,guard,ratio,envoy:0,policy:'balanced',...traits};
}
const steady=style('审势而进','相邻城池相互策应','战线过长时缩兵',20,.27,1);
const cautious=style('安民守土','囤粮固守，遇强求和','出击迟缓，易失先手',14,.36,1.16,
  {policy:'farming',envoy:6});
const river=style('据江拓土','遣水军夺渡，沿江通商','远离水路时趋于保守',21,.29,1,
  {terrain:'river',policy:'commerce',envoy:5});
const statesmen={
  卢植:style('持重围城','重用人才，结援守边','孤城缺粮时难以出击',17,.35,1.12,{policy:'talent',envoy:9,concert:7}),
  朱儁:style('平乱追击','重视平原机动与友军策应','留守兵力较少',23,.24,.99,{terrain:'plain',concert:7}),
  公孙渊:style('辽东伺变','沿边积粮，优先反攻旧地','面对强军趋于保守',16,.34,1.14,{policy:'frontier',frontier:true,counter:true}),
  姜维:style('出陇奋战','争夺山路，整军北进','战线拉长后会缺粮',24,.26,1.02,{policy:'military',terrain:'hills',muster:1.2}),
  邓艾:style('潜行奇袭','集中兵力突破山路','边地守备相对较少',24,.23,1.01,{terrain:'hills',duel:true}),
  陆逊:style('持重待机','沿江驻防，等待反攻','主动出击较少',17,.36,1.11,{terrain:'river',counter:true}),
  诸葛亮:style('积粮北伐','粮足后争夺山隘，重视合盟','缺粮时倾向休兵',18,.34,1.07,{terrain:'hills',policy:'farming',envoy:8,concert:7}),
  张角:style('三坛聚众','争夺三处坛场，借后备军扩张','补给线易遭截断',26,.27,.98,{muster:1.3,policy:'military',counter:true}),
  皇甫嵩:style('破围追击','优先夺回坛场，聚骑兵驰援','远征余粮较少',25,.25,1,{terrain:'plain',concert:9}),
  何进:style('拱卫京畿','据守两京，联兵讨伐','独立进攻谨慎',16,.37,1.16,{hub:28,concert:12}),
  曹叡:style('西线拒蜀','扼守山隘，优先夺回重镇','平原突进较慢',19,.34,1.07,{counter:true,terrain:'hills',policy:'frontier'}),
  曹操:style('据险求贤','多路争夺要地，广纳贤才','分兵过多时粮道吃紧',23,.25,1,
    {hub:34,policy:'talent'}),
  袁绍:style('聚众压境','集结重兵后争夺枢纽','集结较慢，怕被牵制',17,.24,1.16,
    {hub:30,muster:1.4}),
  刘备:style('结义兴师','优先会盟，借友军夹攻','独自出击时更为谨慎',16,.31,1.08,
    {envoy:12,policy:'talent',concert:12}),
  刘表:cautious,
  刘璋:style('固守蜀道','屯粮守山道，等敌疲再进','平原推进慢',14,.38,1.17,
    {terrain:'hills',policy:'farming',envoy:4}),
  刘焉:style('据蜀养兵','依山募兵，聚众后再出关','远离山道倾向留守',17,.33,1.1,
    {terrain:'hills',policy:'military',muster:1.25}),
  刘禅:style('托盟固疆','借盟军策应，屯粮保境','独立进攻须有兵力优势',14,.36,1.16,
    {policy:'farming',envoy:6,concert:7}),
  孙权:river,
  孙策:style('渡江争先','快攻渡口，沿江扩军','后方留兵偏少',28,.22,.93,
    {terrain:'river',policy:'military',envoy:1}),
  孙坚:style('江上先锋','争渡口与要地，敢战强敌','深入内陆放慢攻势',25,.25,.97,
    {terrain:'river',hub:24,duel:true}),
  公孙度:style('据边屯粮','先保边城，兵足才出击','容易错过战机',15,.37,1.12,
    {policy:'farming',frontier:true}),
  公孙康:style('辽东自守','留重兵守边，优先收复失地','少主动争夺腹地',16,.35,1.13,
    {frontier:true,counter:true,policy:'farming'}),
  张杨:style('并州驰援','从开阔地出兵，积极响应合讨','离开平地趋于保守',22,.28,1,
    {terrain:'plain',concert:9}),
  孔融:style('延贤睦邻','求贤修好，借盟军解围','孤军不轻战',15,.34,1.12,
    {envoy:10,concert:12,policy:'talent'}),
  王匡:style('河内扼要','就近争夺交通要地','兵力不足时宁守不进',18,.31,1.06,{hub:27}),
  韩馥:style('屯田自保','保住粮仓，遇强休兵','需有兵力优势才出战',14,.38,1.18,
    {envoy:5,policy:'farming'}),
  陶谦:style('安徐通商','通商积财，优先和邻','主动攻势偏慢',15,.35,1.1,
    {envoy:8,policy:'commerce'}),
  张鲁:style('守关蓄力','倚山守关，失地后择机反扑','平原不利主动出击',16,.36,1.12,
    {terrain:'hills',counter:true,policy:'farming'}),
  刘岱:style('逐鹿中原','从平原出击，争夺中原要地','山林与水路放慢推进',23,.25,.98,
    {terrain:'plain',hub:28}),
  袁术:style('重兵夺隘','扩军集结，重兵攻取要地','整备时间较长',19,.24,1.08,
    {policy:'military',muster:1.35,levy:true,hub:30,envoy:-3}),
  张邈:style('结邻求援','经营商贸，携盟友共进','单独进军偏慢',16,.31,1.06,
    {policy:'commerce',envoy:7,concert:14}),
  李傕:style('强兵争关','积极征兵，强攻交通要地','后方守军较少',27,.21,.91,
    {policy:'military',hub:29,levy:true,envoy:-5}),
  张绣:style('乘隙复地','平原抢攻，优先收复失城','不擅水路推进',21,.29,1.01,
    {terrain:'plain',counter:true}),
  韩玄:style('据郡练兵','募兵保境，集结后再战','不轻易离城',18,.32,1.08,
    {policy:'military',muster:1.2}),
  金旋:style('武陵策应','邻军合讨时积极出兵','单独出兵倾向留守',20,.27,1,
    {concert:10,policy:'balanced'}),
  刘度:style('南境屯守','以农养兵，优先保全本境','兵力相当时少主动进攻',15,.36,1.14,
    {policy:'farming',frontier:true,envoy:3}),
  赵范:style('联邻自保','通商求和，倚靠邻军夹击','缺少盟友时谨慎',16,.33,1.08,
    {policy:'commerce',envoy:6,concert:11}),
  孟获:style('据险伏击','优先争夺山林险道','平原用兵较为谨慎',22,.29,.98,{terrain:'hills'}),
  吕布:style('逢强争先','敢以少击多，迎战强敌','后方留守兵力偏少',32,.18,.82,
    {envoy:-7,duel:true}),
  董卓:style('强征拓境','重征兵，频繁向外用兵','后方民生承压',29,.2,.88,
    {envoy:-6,policy:'military',levy:true}),
  马腾:style('轻骑奔袭','从开阔地派骑兵突袭','山路与林地拖慢进军',27,.22,.9,
    {terrain:'plain'}),
  公孙瓒:style('白马争边','派快骑抢占边地小城','遇山林和水网趋于保守',25,.24,.92,
    {terrain:'plain',frontier:true}),
  司马懿:style('蓄锐反击','保全主力，择机收复失地','未见破绽时容易错失战机',13,.37,1.17,
    {counter:true,envoy:4}),
  曹丕:style('控扼中原','以富城供养前线重镇','外围空地容易被抢占',19,.3,1.04,
    {hub:29,policy:'commerce',muster:1.15})
};
export const rulerStyle=ruler=>Object.hasOwn(statesmen,ruler)?statesmen[ruler]:steady;

export function jointFronts(view,ruler,now=monthIndex(view.state)) {
  return (view.state.diplomacy?.treaties||[]).filter(t=>t.kind==='alliance' && t.target &&
    now<t.campaignUntil && now<t.until && (t.a===ruler || t.b===ruler))
    .map(t=>({name:t.a===ruler?t.b:t.a,target:t.target}));
}

// A signed campaign discloses an objective, never the other side's orders.
// Only an explicit, still valid invitation shares the named column's strength.
function invitation(view,city,target) {
  for(const order of view.orders) {
    if(order.invited!==city.owner || order.type!=='battle' || order.resolved || !order.prepaid ||
      order.targetId!==target.id || !canCombine(view,city.owner,order.owner,target.owner)) continue;
    const source=view.city(order.cityId);
    if(source?.owner!==order.owner || !view.adjacent(source).includes(target)) continue;
    const strength=sum(view.expeditionAttackers(source,order));
    if(strength>0) return strength;
  }
  return 0;
}

export function rememberMarch(game,source,target,ruler,won) {
  if(game.state.ruleset!=='baye2' || !ruler) return;
  const now=monthIndex(game.state);
  if(!won && target.owner && target.owner!==game.player && target.owner!==ruler &&
     game.battle?.growthRules===1 && ['veteran','expert'].includes(difficultyOf(game.state).id))
    target.repelled={ruler:target.owner,enemy:ruler,target:source.id,month:now};
  if(ruler===game.player)return;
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
  const front=campaignFront(view,city);
  const style=rulerStyle(city.owner);
  const partners=jointFronts(view,city.owner,now);
  const result=[];
  for(const target of view.expeditionTargets(city)) {
    const joint=partners.filter(p=>p.target===target.owner);
    // One flank per invited faction. A second city may still take another road.
    if(joint.length && view.orders.some(o=>o.owner===city.owner && o.type==='battle' &&
      !o.resolved && o.targetId===target.id)) continue;
    const support=joint.length?invitation(view,city,target):0;
    const pressure=frontPressure(view,city,target,front,now);
    if(pressure.duplicate && !support)continue;
    const record=city.marchHistory?.find(r=>r.target===target.id && r.ruler===city.owner && r.enemy===target.owner);
    const age=record ? now-record.month : Infinity;
    if(record?.defeats>=2 && age<=3 && !support) continue;
    const neighbors=view.adjacent(target);
    const border=neighbors.filter(n=>n.owner && n.owner!==city.owner).length;
    const allies=neighbors.filter(n=>n.owner===city.owner).length;
    const hub=hubs.has(target.name);
    const lost=target.lostBy===city.owner && now-target.lostMonth<=4;
    const report=city.recon;
    const known=report?.ruler===city.owner && report.target===target.id && report.enemy===target.owner &&
      (!pressure.counter || report.month>pressure.repelledMonth) &&
      now-report.month<=2 ? report : null;
    const superior=known && known.troops>view.totalTroops(city)*0.8;
    const ground=marchTerrain(city,target)?.ground || '';
    const value=strategicCityValue(view,city,target,style);
    const favored=style.terrain===ground;
    // The other ruler's orders stay secret. Prefer a meeting point both
    // armies can reach, even when the ally is human and has issued no order.
    const flanks=joint.filter(p=>neighbors.some(c=>c.owner===p.name)).map(p=>p.name);
    const pincer=flanks.length>0;
    const campaign=joint.length>0;
    const attitude=target.owner && view.state.diplomacy ? relation(view,city.owner,target.owner).relation : 0;
    const theater=campaignPriority(view.state,target);
    const score=value+theater+pressure.priority+(superior ? front.advanced?-90:style.duel?8:-45 : 0)+(!target.owner?95:0)+allies*14-border*6+
      (hub?style.hub??14:style.frontier?12:0)+(lost?style.counter?55:24:0)-(age<=3?26:0)+
      (favored?25:style.terrain?-6:0)+(campaign?110:0)+(pincer?42:0)-attitude*.35+(support?500:0);
    const reason=support?'应邀合围':pincer?'盟军夹击':campaign?'响应讨伐':!target.owner?'进驻空城':
      pressure.counter?'乘胜反击':pressure.parallel?'分路牵制':lost?'收复失地':theater?'争夺战役要地':
      favored?({plain:'轻骑奔袭',river:'沿江争渡',hills:'争夺险道'})[ground]:
      allies>1?'邻城策应':hub?'争夺要地':'稳固边界';
    result.push({target,score,value,reason,ground,known,campaign,pincer,flanks,support,lost,
      front,pressure,recent:age<=1});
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
  const choices=rivalTargets(view,city);
  if(!choices.length) return {blocked:'暂缓进军'};
  // 旧侦报只约束原来的目标。首选路暂不宜交战时，重算其他来路的兵种、侦察与粮期。
  // 盟约行动不擅自改道，实际派出斥候后也不再另选目标。
  for(const choice of choices){
    const plan=planRoad(view,city,choice,troops,all,foodCost,maxOfficers);
    if(plan)return plan;
    if(choice.campaign)break;
  }
  return {blocked:'增兵再议'};
}

function planRoad(view,city,choice,troops,all,foodCost,maxOfficers) {
  const {target,ground,known,campaign,pincer,support,lost}=choice;
  const style=rulerStyle(city.owner);
  const stage=view.state.diplomacy?.stage||0;
  const home=style.terrain===ground;
  const thrust=style.counter && lost;
  const basePace=style.pace+stage*3+(campaign?32+(style.concert||0):0)+(pincer?18:0)+
    (home?8:style.terrain?-5:0)+(thrust?23:0);
  const baseRatio=Math.max(pincer ? .74 : .82,style.ratio-(campaign ? .1 : 0)-
    (pincer ? .15 : 0)-(thrust ? .14 : 0));
  const {pace,ratio,guard}=approach(view,city,choice,basePace,baseRatio,
    style.guard+Math.max(0,fronts(view,city)-1)*0.05);
  const reserve=Math.ceil(sum(all)*guard);
  const budget=sum(all)-reserve;
  const party=marchColumn(city,target,troops,{budget,limit:maxOfficers,arms:known?.arms,minimum:150});
  const scouts=target.owner ? view.availableGenerals(city.id,'scout')
    .sort((a,b)=>view.intelligence(b)-view.intelligence(a)) : [];
  let scout=scouts.find(p=>!party.includes(p));
  // A governor who just carried a letter may account for the entire reserve.
  // Leave an actual scout available instead of filling every remaining slot.
  if(!scout && target.owner && party.length>1) {
    scout=scouts.filter(p=>party.includes(p)).sort((a,b)=>a.troops-b.troops)[0];
    if(scout) {
      party.splice(party.indexOf(scout),1);
    }
  }
  const strength=sum(party);
  if(!party.length || (target.owner && strength<450)) return {blocked:'集结兵力',choice};
  const food=rations(view,city,target,strength,foodCost);
  if(!food) return {blocked:'留足收粮前军粮',choice};
  if(known && (!choice.front.quiet || known.month===monthIndex(view.state)-1) && strength+support<known.troops*ratio) return null;
  if(target.owner && (!scout || city.money<view.rules.scout.money)) return {blocked:'缺少侦察人手或经费'};
  return {...choice,party,strength,food,remaining:sum(all)-strength,budget,scout,ratio,pace};
}

// Take up to twenty turns of supplies without compromising the next harvest.
function rations(view,city,target,strength,foodCost) {
  const daily=foodCost(strength);
  const spare=Math.min(city.food,supplyView(view).foodOutlook(city,city.food,-strength).minimum-1);
  const food=Math.min(spare,daily*(target.owner?20:3)+1);
  return food>=daily*(target.owner?14:3)+1 ? food : 0;
}

// Paid reconnaissance can change the column on the same turn. Lock both the
// declared road and the scout's order. A weaker or undersupplied replacement
// must not displace an already viable plan.
export function reviseColumn(view,city,plan,intel,foodCost,limit) {
  const {target,budget,ratio,support}=plan;
  const arms=intel.defenders.filter(p=>p.troops>0).map(p=>p.armsType);
  const ready=view.availableGenerals(city.id,'battle').filter(p=>p.id!==plan.scout.id);
  const party=marchColumn(city,target,ready,{budget,limit,arms});
  const strength=sum(party);
  if(strength<450 || strength+support<intel.totalTroops*ratio)return plan;
  const food=rations(view,city,target,strength,foodCost);
  if(!food)return plan;
  return {...plan,party,strength,food,remaining:plan.remaining+plan.strength-strength};
}

// Use actual roads and only surplus assets. Planned transports are already paid,
// so count them at the receiving end without allowing forwarding in the same month.
export function rearSupport(view,source) {
  view=supplyView(view);
  if(source.famine || source.calamity || view.expeditionTargets(source).length ||
     !view.availableGenerals(source.id,'move').length) return;
  const soldiers=view.totalTroops(source);
  const ownNeed=Math.max(50,view.garrisonFoodConsumption(source)*2);
  const spareFood=Math.max(0,Math.min(Math.floor(source.food/2),
    view.foodOutlook(source,source.food-incomingSupplies(view,source).food).minimum-ownNeed));
  const escort=view.availableGenerals(source.id,'transport').sort((a,b)=>commandOf(b)-commandOf(a))[0];
  const guards=view.battleDefenders(source);
  const style=rulerStyle(source.owner);
  const {advanced,expert,quiet,size}=campaignFront(view,source);
  // Against the last walled city, five veterans can exceed the ordinary
  // rally cap. Use a recent paid report, never the besieged city's roster.
  const finalSiege=quiet && size>=8 && size+1===view.cities.length;
  const objectives=jointFronts(view,source.owner,monthIndex(view.state));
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
    const joint=objectives.length && view.expeditionTargets(city).some(c=>objectives.some(o=>o.target===c.owner));
    const counter=advanced && view.expeditionTargets(city).some(c=>counterWindow(city,c,monthIndex(view.state)));
    const priority=pressure*20-distance*4+strategicCityValue(view,source,city,style)/2+(hubs.has(city.name)?style.hub??10:0)+(joint?45:0)+(counter?70:0);
    const intel=city.recon;
    const known=intel?.ruler===view.player && monthIndex(view.state)-intel.month<=4 &&
      view.expeditionTargets(city).some(c=>c.id===intel.target && c.owner===intel.enemy);
    const rally=known ? Math.min(finalSiege?40000:12000,Math.ceil(intel.troops*1.5)) : 0;
    const demand=Math.max(0,Math.max(Math.ceil((1800+pressure*650)*(style.muster||1))+(joint?900:0),rally)-present);
    if(escort) {
      // Provision one sortie before the front actually runs out. Origin and
      // receiving depot still pay the normal transport cost and road risk.
      const reserve=advanced && pressure ? (expert?520:380)+(joint||counter?180:0) : 100;
      const food=Math.min(spareFood,gap?gap+view.garrisonFoodConsumption(city):Math.max(0,reserve-expected.minimum-incoming.uncertain));
      const money=pressure ? Math.max(0,Math.min(source.money-200,120-city.money-sentGold)) : 0;
      const room=staff.reduce((n,p)=>n+view.maxTroops(p)-p.troops,0)-city.troops-incoming.reserve;
      let troops=Math.max(0,Math.min(source.troops,soldiers-600,demand,room,1000));
      if(!pressure || view.foodOutlook(city,city.food,troops).needed) troops=0;
      if(food>=20 || gap && food>0 || money>=30 || troops>=100) {
        choices.push({type:'transport',actor:escort,options:{targetId:city.id,food,money,troops},
          reason:gap?'补足粮期':advanced && food>=20?'前置军粮':'支援边军',score:priority+(gap && food?180:0)+troops/20+money/5});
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
