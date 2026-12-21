// A proposal refers to one physical item in this city. It never reserves the
// item or mutates a general. Confirmation still goes through manageItem.
import { activeBranch, normalizeArmy } from './ArmyBranches.js';
import { artId, arts, cleansingArt, hasArt } from './BattleArts.js';
import { MAX_GENERAL_LEVEL, SKILLS, skillLearningPath, isControlTactic, movementBudget } from './BattleCore.js';
import { equipmentRanges, equipmentRestriction } from './ArmyTraining.js';
import { masteryOf, tacticCost } from './Cultivation.js';
import { fieldPath, roleOf, traitsFor } from './OfficerTraits.js';

function blocked(game,city,g) {
  const s=game.state;
  if(s.ruleset!=='baye2' || s.battle || s.rivalBattle || s.pendingMonth || s.winner || s.succession)
    return '当前无法调整装备';
  if(!s.player || !city || city!==game.city(city.id) || city.owner!==s.player ||
    !city.generals.includes(g) || g?.status!=='active' || g.owner!==city.owner)return '仅限本城在职武将';
  if(city.acted)return '本城已行动，下月可换装';
  if(game.onExpedition(g.id))return '出征中，归建后可换装';
  if(game.orderFor(g.id))return '本月已接令，下月可换装';
  return '';
}

// Use unlocked skills, never the full list a level-1 officer might someday
// learn. A signature art and an ordinary tactic spend different resources.
function profile(g) {
  const role=roleOf(g), branch=activeBranch(g), army=normalizeArmy(g.armsType);
  const traits=traitsFor(g);
  const skills=[...skillLearningPath({...g,isRuler:g.name===g.owner})]
    .filter(([id,level])=>level<=g.level && SKILLS[id]).map(([id])=>id);
  const art=hasArt(g) && artId(g);
  const healer=art && cleansingArt(art) || skills.some(id=>SKILLS[id].target==='ally' && SKILLS[id].power>0);
  const controls=skills.filter(isControlTactic);
  const caster=traits.some(t=>['军师','医者','策应'].includes(t.role)) || army==='玄兵' || masteryOf(g)==='insight';
  const guard=traits.some(t=>['护卫','坚守'].includes(t.role)) || ['shield','guard','tower'].includes(branch) || masteryOf(g)==='bastion';
  const rush=['ironRide','dragonPass','swallow','mountainRaid','ridingBow','rapidMarch',
    'littleConqueror','whiteHorse','loneRider','valleyAmbush'].includes(art) ||
    ['lancer','scout','marine'].includes(branch) || masteryOf(g)==='drive' || traits.some(t=>t.id==='break');
  return {army,role,branch,art,healer,caster,guard,rush,skills,traits,controls};
}

function largestSaving(before,after,ids) {
  let best;
  for(const id of ids) {
    const skill=SKILLS[id],from=tacticCost(before,skill),to=tacticCost(after,skill);
    if(from-to>(best?.saving||0))best={saving:from-to,text:skill.name+'消耗 '+from+' → '+to+' 点'};
  }
  return best;
}

// Rank a whole set by what the book adds to its companion. For a proposed
// swap compare against the officer's actual old set, including the lost item.
function bookAffinity(g,p,name,previous) {
  const control=name==='鬼谷子',ids=control?p.controls:p.skills;
  if(control && p.art==='poisonedPlan')return [24,arts[p.art].name+'最多削减 20 点计谋点'];
  if(!ids.length)return [0,control?'提高智力，尚未习得适用的控制计谋':'提高智力，尚未习得普通计谋'];
  const before=previous||{...g,equipment:g.equipment.filter(i=>i.name!==name)};
  const gain=largestSaving(before,g,ids);
  if(!gain)return [0,(control?'控制计谋':'普通计谋')+'耗点不变'];
  return [control?12+gain.saving:p.caster?14:5,gain.text];
}

function synergy(g,p,name) {
  const path=fieldPath(g),has=id=>p.traits.some(t=>t.id===id);
  if(path==='vanguard' && p.branch!=='lancer' && ['赤兔','爪黄飞电'].includes(name))
    return [10,'位移两格起，破阵突击增伤可达 10%'];
  if(path==='command' && !['shield','guard'].includes(p.branch) && name==='护心镜')
    return [12,'并肩护卫减伤由 7% 提至 10%'];
  if(path==='strategy' && !['advisor','mystic'].includes(p.branch) && name==='白羽扇' &&
    p.skills.some(id=>SKILLS[id].target==='enemy' && SKILLS[id].power && !['duel','surround'].includes(id)))
    return [21,'定策制敌增伤由 8% 提至 12%'];
  if(path==='civil' && name==='青囊书')return [14,'随军救护加成由 10% 提至 15%，另计医书效果'];
  if(path==='envoy' && p.branch!=='advisor' && name==='三略')return [15,'激励三军增伤由 6% 提至 9%'];
  if(name==='走舸' && (has('landing') || has('hull')))return [20,'增加水面起步移动，便于抢占渡口'];
  if(name==='诸葛连弩' && has('snipe') && p.branch!=='marksman')return [22,'原地直射三格，可触发神射'];
  if(name==='火药弹' && (has('aim') || has('snipe')))return [15,'扩大平原射界，便于远射'];
  if(name==='青龙刀' && has('finish'))return [15,'追亡重创残军，击退后可追击邻敌'];
  if(name==='古淀刀' && has('blood'))return [18,'半兵以下同时触发死战与古淀刀'];
  if(name==='墨子' && has('post'))return [17,'扼守与墨子可同时保护城门守军'];
  if(name==='的卢' && (has('ambush') || has('ridge')))return [16,'穿越山林少耗移动力，便于据险'];
  return null;
}

// These points rank alternatives only. No combat stat is stored or awarded.
// Score the complete set, then subtract the original set's utility, so a
// second item never gets credit for an effect already supplied by the first.
function affinity(g,p,name,previous) {
  const {army,role,branch,art,healer,caster,guard,rush,skills}=p;
  switch(name) {
    case '青囊书': return healer ? [p.traits.some(t=>t.role==='医者')?39:30,'救治量提高两成，月末多恢复体力'] :
      [role==='医者'?11:5,'月末额外恢复 4 体力'];
    case '孟德新书': return g.level<MAX_GENERAL_LEVEL ? [g.level<12?14:8,'驻城每月多得 4 经验'] : [0,'已达满级，保留智力加成'];
    case '孙子兵法':
    case '鬼谷子': return bookAffinity(g,p,name,previous);
    case '白羽扇': return [skills.length && caster?13:4,'成功施计后返还至多 2 点计谋点'];
    case '三略': return art ? [16,'开战多 12 战意，可更早施展'+arts[art].name] : [0,'提高智力，战意加成须习得战法'];
    case '墨子': return [guard?19:7,'守城时据守城门、城核可减伤'];
    case '护心镜': return [guard && role!=='突击'?35:guard?29:role==='突击'?19:12,'首次遭普攻时少损三分之一兵力'];
    case '绝影': return [guard || role==='医者'?15:9,'首次因兵损退场时保留 1 兵'];
    case '爪黄飞电': return army==='骑兵' ?
      [branch==='lancer'?18:12,'骑兵直行两格后向正前方普攻增伤'] : [0,'提高移动力，骑兵才可触发增伤'];
    case '赤兔': return [rush?16:9,'位移至少三格后普攻增伤'];
    case '的卢': return [rush?9:6,'穿越山林时节省移动力'];
    case '走舸': return [branch==='marine'?24:19,'水军从河面起步时移动力增加 2'];
    case '火药弹': return [branch==='marksman'?19:15,'弓兵改用环形射程，便于侧射'];
    case '诸葛连弩': return branch==='marksman' ? [0,'神射兵已有原地三格远射'] :
      [branch==='volley' || p.traits.some(t=>t.id==='snipe')?23:16,'弓兵原地增加直线第三格射程'];
    case '骠骑玄铁枪': return [rush?13:9,'改变近战普攻范围，利于接敌'];
    case '方天画戟': return [role==='突击'?19:13,'普攻可波及目标两侧敌军'];
    case '青龙刀': return [role==='突击'?16:10,'击退目标后可追击一队邻敌'];
    case '丈八矛': return [army==='弓兵'?0:12,'贴身普攻可贯穿后方一敌'];
    case '青虹剑': return [role==='突击'?17:10,'主动普攻无视两成物理防御'];
    case '三尖刀': return [army==='弓兵'?0:9,'与友军夹击可破防'];
    case '古淀刀': return [guard?13:8,'兵力降至入场一半时普攻增伤'];
    case '望月枪': return [branch==='pike'?16:8,'主动普攻骑兵时增伤'];
    default: return null;
  }
}

function utility(game,g,p) {
  const equipment=g.equipment;
  const physical=p.role==='突击' || g.path==='vanguard' || p.rush;
  const mental=g.path==='strategy' || p.caster;
  const force=game.itemBonus(g,'force'),iq=game.itemBonus(g,'intelligence');
  const move=movementBudget(g,game.itemBonus(g,'speed'))-movementBudget(g,0);
  let value=force*(physical?2:1)+iq*(mental?2:1)+move*(p.rush?9:5);
  for(const item of equipment)value+=(affinity(g,p,item.name)?.[0] || 0)+(synergy(g,p,item.name)?.[0] || 0);
  const carries=name=>equipment.some(i=>i.name===name);
  if(carries('方天画戟') && carries('青龙刀'))value-=8; // same secondary hit
  if(carries('青囊书') && carries('三略') && p.healer && p.art && cleansingArt(p.art))value+=6;
  if(carries('墨子') && carries('护心镜') && p.guard)value+=5;
  if(carries('孙子兵法') && carries('白羽扇') && p.caster)value+=4;
  return value;
}

function values(game,city,g) {
  const [unit]=game.battleUnits([g],'player',[{x:4,y:4}],city.owner);
  const {plainMove,riverMove,stationary,moved}=equipmentRanges(unit);
  const count=mask=>mask.flat().filter(Boolean).length;
  const has=name=>unit.equipmentNames.includes(name);
  return {武力:unit.force,智力:unit.intelligence,计谋点:unit.maxMp,开战战意:unit.resolve,
    平原移动:plainMove,水面起步:riverMove,平原原地可攻:count(stationary),平原移动后可攻:count(moved),
    驻城额外月经验:has('孟德新书') && g.level<MAX_GENERAL_LEVEL?4:0,驻城额外月体力:has('青囊书')?4:0};
}

function changes(a,b) {
  return Object.keys(a).filter(k=>a[k]!==b[k]).map(k=>
    k+' '+a[k]+' → '+b[k]+(k.endsWith('可攻')?' 格':''));
}

function rationale(g,p,good,previous) {
  return synergy(g,p,good.name)?.[1] || affinity(g,p,good.name,previous)?.[1] || (good.force?'提高武力，强化普攻与武技':
    good.intelligence?'提高智力，利于施计与寻访':'增加移动力，便于转进支援');
}

// Reference only. Read definitions, not a hidden store, arrival or enemy.
// Suggest a compatible pair even when neither piece is currently obtainable.
export function loadoutWishlist(game,g) {
  if(game.state.ruleset!=='baye2' || !g || g.status!=='active' || g.owner!==game.player)return [];
  const p=profile(g);
  const pool=game.state.goods.filter(good=>good.type==='装备' &&
    !equipmentRestriction(good.name,g.armsType) && !g.equipment.some(i=>i.name===good.name));
  const result=[];
  while(result.length<2) {
    let best=null,score=utility(game,{...g,equipment:result},p);
    for(const good of pool) {
      if(result.includes(good) || good.speed && result.some(i=>i.speed))continue;
      const value=utility(game,{...g,equipment:[...result,good]},p);
      if(value>score){score=value;best=good;}
    }
    if(!best)break;
    result.push(best);
  }
  return result.map(good=>({name:good.name,reason:rationale({...g,equipment:result},p,good)}));
}

function choices(game,city,g,item,p,detail) {
  if(!item?.found || !city.items.includes(item) || g.equipment.some(i=>i.name===item.name))return [];
  const good=game.good(item.name);
  if(good?.type!=='装备')return [];
  const slots=game.itemUseError(g,good)?game.equipmentReplacements(city,g,good):[null];
  if(!slots.length)return [];
  // This profile lives for a single request, never across a grant or training.
  const before=p.originalScore??=utility(game,g,p);
  if(detail)p.originalValues??=values(game,city,g);
  return slots.map(replace=>{
    const worn={id:item.id,name:item.name,...(item.origin && {origin:item.origin}),...(item.recovered && {recovered:item.recovered})};
    const equipment=replace?g.equipment.map(i=>i===replace?worn:i):[...g.equipment,worn];
    const after={...g,equipment,loyalty:replace?g.loyalty:game.loyaltyAfterItemGrant(city,g)};
    const score=utility(game,after,p)-before;
    const reason=detail?rationale(after,p,good,g):'';
    return {item,replace,after,score,reason,changes:detail?changes(p.originalValues,values(game,city,after)):[]};
  });
}

const byValue=(a,b)=>b.score-a.score;
export function compareLoadouts(game,city,g,item) {
  if(blocked(game,city,g))return [];
  return choices(game,city,g,item,profile(g),true).sort(byValue);
}

export function loadoutOptions(game,city,g) {
  if(blocked(game,city,g))return [];
  const p=profile(g);
  return city.items.flatMap(item=>choices(game,city,g,item,p,true)).sort(byValue);
}

export function recommendLoadout(game,city,g,options=loadoutOptions(game,city,g)) {
  const best=options[0];
  return best?.score>0?best:null;
}

export function loadoutReason(game,city,g,options) {
  const reason=blocked(game,city,g);
  if(reason)return reason;
  const items=city.items.filter(i=>i.found && game.good(i.name)?.type==='装备');
  if(!items.length)return '本城府库暂无可用装备';
  if(items.every(i=>equipmentRestriction(i.name,g.armsType)))return '本城装备与当前兵种不合';
  return recommendLoadout(game,city,g,options)?'':'当前配装更合适';
}

// Keep an incumbent unless the upgrade is material. For a fixed officer,
// successive swaps strictly increase the value of their entire loadout.
export function rivalGrantPlan(view,city) {
  let best=null;
  const available=city.items.filter(item=>item.found);
  if(!available.length)return null;
  for(const g of view.generals(city.id)) {
    if(blocked(view,city,g))continue;
    const p=profile(g);
    for(const item of available) {
      const good=view.good(item.name);
      if(!good)continue;
      let plan,aptitude=good.force?g.force:good.intelligence?g.intelligence:g.leadership;
      if(good.type==='使用') {
        const fit=view.aiGrantScore(g,good);
        if(fit==null)continue;
        // Don't trade away a learned specialization. A seal should go to
        // the best candidate for that army, not necessarily the commander.
        if(good.armyType && p.branch)continue;
        if(good.armyType)aptitude=normalizeArmy(good.armyType)==='水军'?fit/2:fit;
        plan={item,replace:null,score:good.armyType?11:6+Math.min(5,Math.floor(fit/65))};
      } else {
        [plan]=choices(view,city,g,item,p,false).sort(byValue);
        if(!plan || plan.score<(plan.replace?4:1))continue;
      }
      const value=plan.score*100+Math.min(75,Math.floor((aptitude||0)/2))+Math.min(22,Math.floor(g.troops/150));
      if(!best || value>best.value)best={g,item,replace:plan.replace,value};
    }
  }
  return best;
}
