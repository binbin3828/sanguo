import { combatRatings } from './CombatRatings.js';
import { careerEvent } from './OfficerCareer.js';
import { preferredStudy } from './OfficerPaths.js';
import {POTENTIAL_LEVEL,openingResolve,tacticSaving,loneDefense,inquiryBonus,civicBonus,disciplines, commandOf, researchFields, researchUsed, researchLimit, RESEARCH_STEP, civilTalent, masteryOf, battleMaxMp, DRIVE_BONUS, BASTION_GUARD} from './Cultivation.js';

export const talents={
  drive:['破锋','行军后与起点相距至少 2 格，普攻伤害增加 '+DRIVE_BONUS+'%。'],
  bastion:['背水','兵力不超过带兵上限一半时，所受普攻伤害减少 '+BASTION_GUARD+'%。'],
  insight:['深谋','出战时计谋点上限增加 8 点。'],
  harvest:['兴业','开垦、招商的建设收益提高 20%，仍受城池上限限制。'],
  eloquence:['雄辩','交涉能力提高 8 点，影响外交和招降。']
};
export const potentials={
  initiative:['先声','开战时战意从 28 提至 52，更早施展战法。'],
  bulwark:['孤垒','上下左右没有存活友军时，所受直接普攻伤害减少 20%。不影响计谋、反击或附伤。'],
  frugal:['巧算','普通计谋少耗 3 点，最低 3 点，原耗不超过 3 点的计谋不变。战法仍耗 100 战意。'],
  benevolent:['惠民','开垦或招商实际提升时，本城民忠同时增加 2 点，最多 100。'],
  detect:['明察','主办追查人物或宝物时，每月额外推进 10 点，城略加成另计。仍须满足引荐条件。']
};
const breakthroughs={drive:'initiative',bastion:'bulwark',insight:'frugal',harvest:'benevolent',eloquence:'detect'};
const affinity={vanguard:'drive',command:'bastion',strategy:'insight',civil:'harvest',envoy:'eloquence'};
export const nodes={
  foundation:{level:5,name:'立志',choices:researchFields},
  mastery:{level:15,name:'精修',choices:talents},
  potential:{level:POTENTIAL_LEVEL,name:'突破',choices:potentials}
};
const now=s=>s.year*12+s.month;
const own=(o,key)=>typeof key==='string' && Object.hasOwn(o,key);
export const missingStudies=g=>Object.keys(nodes).filter(k=>g.level>=nodes[k].level && !g.studies?.[k]);
export const studyLabel=(key,id)=>key==='foundation'?disciplines[id][1]+' +3':nodes[key].choices[id][0];

// Field preferences and civil roles are not additional attributes.
const roleHints=new Map();
for(const [role,names] of Object.entries({
  civil:'荀彧 张昭 陈群 蒋琬 费祎 糜竺 钟繇 董允 董和 向朗 毛玠 王修 崔琰 顾雍 顾谭 陆凯 高柔 蒋济 韩浩 王朗 严畯 张弘 诸葛均 郭攸之 甄姬',
  envoy:'孙乾 简雍 伊籍 邓芝 诸葛谨 鲁肃 张松 阚泽 辛毗 马良 陈震 孔融 王允 张温 蒯越',
  command:'曹仁 于禁 徐晃 满宠 周仓 典韦 许褚 魏延 张任 田豫 陈武 陆抗 羊祜 孙坚 审配 关平'
}))for(const name of names.split(' '))roleHints.set(name,role);

// Base aptitude, role and a deliberately trained path determine the recommendation.
// Gear, transient modifiers, existing bonuses and RNG never change it.
export function recommend(g,planned={}){
  const aptitude={vanguard:g.force,command:g.leadership,strategy:g.intelligence};
  const best=Object.keys(aptitude).reduce((a,b)=>aptitude[b]>aptitude[a]?b:a);
  const hint=roleHints.get(g.name);
  const chosen=g.trainedMonth && own(disciplines,g.path)?g.path:null;
  const foundation=g.researchPath || (own(researchFields,chosen)?chosen:own(researchFields,hint)?hint:best);
  const talent=civilTalent(g);
  const preferred=talent?.administration?'harvest':talent?.speech?'eloquence':affinity[foundation];
  const mastery=affinity[planned.foundation]||affinity[g.studies?.foundation?.id]||affinity[chosen]||preferred;
  return {foundation,mastery,...(g.level>=POTENTIAL_LEVEL?{potential:breakthroughs[planned.mastery||masteryOf(g)||mastery]}:{})};
}

function restriction(game,g){
  const s=game.state;
  if(s.ruleset!=='baye2'||s.winner||s.succession||s.battle||s.rivalBattle||s.pendingMonth && g.owner===s.player)
    return '当前无法培养';
  if(!g.owner || g.status!=='active')return '仅在职武将可培养';
  const order=game.orderFor(g.id);
  return order?'已接令，下月可培养':'';
}
export function studyLock(game,g,key){
  if(!own(nodes,key))return '修习项目无效';
  if(g.level<nodes[key].level)return nodes[key].level+' 级解锁';
  if(g.studies?.[key]?.month===now(game.state))return '本月已选';
  return restriction(game,g);
}

function changeSet(game,g,choices){
  const studies={...g.studies};
  const changes=[];
  for(const [key,id] of Object.entries(choices)){
    if(!own(nodes,key)||!own(nodes[key].choices,id))throw Error('修习项目无效');
    if(studies[key]?.id===id)continue;
    const reason=studyLock(game,g,key);
    if(reason)throw Error(reason);
    studies[key]={id,month:now(game.state)};
    changes.push(studyLabel(key,id));
  }
  return {studies,changes};
}

export function studyStats(game,g){
  const force=game.force(g),intelligence=game.intelligence(g),mastery=masteryOf(g);
  return {统率:commandOf(g),武力:force,智力:intelligence, ...combatRatings({leadership:commandOf(g),force,intelligence}),
    带兵上限:game.maxTroops(g),计谋点:battleMaxMp({force,intelligence,level:g.level,mastery}),
    破锋普攻增伤:(mastery==='drive'?DRIVE_BONUS:0)+'%',背水普攻减伤:(mastery==='bastion'?BASTION_GUARD:0)+'%',
    交涉:game.persuasion(g),单次开发最高:game.developmentGain(g,5),
    开战战意:openingResolve(g),孤立减伤:loneDefense(g)+'%',计谋最多节省:tacticSaving(g),
    开发增民忠:civicBonus(g),追查加成:inquiryBonus(g)};
}

export function studyPreview(game,g,choices){
  const {studies,changes}=changeSet(game,g,choices);
  const before=studyStats(game,g),after=studyStats(game,{...g,studies});
  const returned=changes.length?Math.max(0,g.troops-after.带兵上限):0;
  return {before,after,returned,studies,changes};
}

function apply(city,g,plan){
  g.studies=plan.studies;
  if(plan.returned){
    g.troops-=plan.returned;
    city.troops+=plan.returned;
  }
}

function studyAndRecord(game,city,g,plan){
  const changes=Object.keys(nodes).filter(key=>plan.studies[key]?.id!==g.studies?.[key]?.id)
    .map(key=>nodes[key].name+' · '+nodes[key].choices[plan.studies[key].id][0]);
  apply(city,g,plan);
  careerEvent(game.state,g,changes.join('、'));
}

export function studyOfficer(game,cityId,id,choices){
  const city=game.city(cityId), g=city?.generals.find(p=>p.id===id);
  if(!game.player || !g || g.owner!==game.player || city.owner!==game.player)throw Error('请选择本城武将');
  const plan=studyPreview(game,g,choices);
  if(!plan.changes.length)throw Error('请选择新的修习项目');
  studyAndRecord(game,city,g,plan);
  const text=g.name+'修习'+plan.changes.join('、')+(plan.returned?'，'+plan.returned+' 兵归城':'');
  game.log(text+'。');
  return text;
}

function fill(g){
  const recommendations=recommend(g);
  return Object.fromEntries(missingStudies(g).map(key=>[key,recommendations[key]]));
}

// Only untouched slots of idle non-focus officers can be filled together.
// Rebuild the list at confirmation and validate every row before writing any.
export function studyRoster(game,{focusOnly=false}={}){
  const rows=[];
  for(const city of game.ownedCities())for(const g of game.generals(city.id)){
    // 天下待办只列重点将，避免每次选城都为全军生成修习建议和校验串。
    if(focusOnly && !g.focus)continue;
    if(g.level<nodes.foundation.level)continue;
    const choices=fill(g);
    if(!Object.keys(choices).length)continue;
    const locked=restriction(game,g);
    const token=JSON.stringify([now(game.state),city.id,g.id,choices]);
    rows.push({city,g,choices,locked,token});
  }
  return rows.sort((a,b)=>Number(!!a.locked)-Number(!!b.locked)||Number(b.g.focus)-Number(a.g.focus)||b.g.level-a.g.level);
}
export const bulkEligible=row=>!row.locked&&!row.g.focus;
export function studyBatch(game,tokens){
  const selected=new Set(tokens);
  const rows=studyRoster(game).filter(row=>bulkEligible(row)&&selected.has(row.token));
  if(!rows.length || rows.length!==tokens.length)throw Error('名册已变，请重新选择');
  const plans=rows.map(({g,choices})=>studyPreview(game,g,choices));
  rows.forEach(({city,g},i)=>studyAndRecord(game,city,g,plans[i]));
  const text=rows.length+' 将完成修习';
  game.log(text+'。');
  return text;
}

export function studyRivals(game,city){
  if(!city.owner||city.owner===game.player||city.acted)return;
  for(const g of game.generals(city.id)){
    if(!(g.level>=nodes.foundation.level)||restriction(game,g))continue;
    // Keep an inherited choice or appointment. A change of equipment later
    // must never reset an officer's training or already selected studies.
    const choosePath=!g.trainedMonth;
    if(choosePath){
      const post=roleHints.get(g.name);
      const inherited=g.studies?.foundation?.id;
      const suggested=inherited || (['civil','envoy'].includes(post)?post:preferredStudy(g));
      if(suggested && own(disciplines,suggested)) {
        g.path=suggested;
        g.trainedMonth=now(game.state);
      }
    }
    if(missingStudies(g).length)apply(city,g,changeSet(game,g,fill(g)));
    if(choosePath){
      const returned=Math.max(0,g.troops-game.maxTroops(g));
      if(returned){g.troops-=returned;city.troops+=returned;}
    }
  }
}

export function validateStudies(state,g){
  const validDate=n=>Number.isInteger(n)&&n>0&&n<=now(state);
  if(g.potential!==undefined||g.mastery!==undefined||g.path!==undefined&&!own(disciplines,g.path)||
     g.trainedMonth!==undefined&&!validDate(g.trainedMonth))throw Error('修习方向损坏');
  if(g.researchPath!==undefined&&!own(researchFields,g.researchPath) ||
    g.research!==undefined && (!g.research || typeof g.research!=='object' || Array.isArray(g.research) ||
      Object.entries(g.research).some(([id,n])=>!own(researchFields,id)||!Number.isSafeInteger(n)||n<0||n>=(researchLimit(g)+1)*RESEARCH_STEP) ||
      researchUsed(g)>researchLimit(g)))throw Error('研修进度损坏');
  if(g.studies===undefined)return;
  if(!g.studies||typeof g.studies!=='object'||Array.isArray(g.studies)||!Object.keys(g.studies).length ||
      Object.entries(g.studies).some(([key,slot])=>!own(nodes,key)||!Number.isInteger(g.level)||
        g.level<nodes[key].level || g.level>POTENTIAL_LEVEL || !own(nodes[key].choices,slot?.id)||!validDate(slot.month)))
    throw Error('武将修习记录损坏');
}
