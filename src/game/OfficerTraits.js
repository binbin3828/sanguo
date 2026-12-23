// The names are the original catalogue keys. Traits never come from a save,
// and do not change when an officer changes ruler, arms or training.
const register=new Map(), library=[];
function talent(id,name,role,text,plus,names,values={}) {
  const entry=Object.freeze({id,name,role,text,plus,...values});
  library.push(entry);
  for(const who of names.split(' ')) {
    const list=register.get(who)||[];
    if(list.includes(entry))throw Error('重复特性 '+who);
    register.set(who,[...list,entry]);
  }
}
function martial(id,name,role,condition,names,base=8,peak=12) {
  const defense=role==='坚守';
  const effect=defense?'所受普攻伤害降低':'普攻伤害提高';
  talent(id,name,role,condition+'，'+effect+' '+base+'%。',effect+' '+peak+'%。',names,{base,peak,kind:defense?'guard':'attack'});
}
martial('break','陷阵','突击','本次移动至少两格','吕布 赵云 马超 文鸯 孙策 关索 关兴 庞德 曹彰 曹纯 公孙瓒 华雄 马腾 田楷 徐荣 张绣 张燕 公孙越 韩遂 马玩 吕旷 严纲 吕翔');
martial('finish','追亡','突击','敌军兵力不及入场一半','关羽 魏延 颜良 文丑 纪灵 孙礼 王双 文钦 潘璋 樊稠 张卫 牛金 陈应 韩综 俞涉');
martial('brawl','鏖战','突击','近身普攻且自身四邻至少有两队敌军','吕布 张飞 张苞 孟获 金环三结 沙摩柯 胡车儿 武安国 潘凤 孟优 雷铜 刑道荣 带来洞主 穆顺 忙牙长',12,18);
martial('flank','游击','突击','目标四邻没有其友军','张辽 马超 张郃 甘宁 鲍三娘 凌统 丁奉 吕虔 曹休 吴兰 张济 李傕 郭汜 韩嵩 杨秋 侯成 方悦 李堪 王忠 韩玄');
martial('snipe','神射','突击','相距至少三格','黄忠 夏侯渊 马岱 严颜 孙尚香 夏侯霸 韩当 高沛 吴班 王威 张休 夏侯德 曹性 高干 侯选 王门',12,18);
martial('aim','持弦','突击','未移动且相距至少两格','黄忠 太史慈 张任 于禁 张翼 吴懿 淳于琼 廖化 祖茂 太史享 朱褒 雷薄 朱异 耿武 胡轸 伍习 孙观 曹豹 关纯 蔡和');
martial('siege','拔寨','突击','攻击门、营寨或城核上的敌军','姜维 徐晃 孙坚 李严 乐进 高顺 蒋钦 张横 张嶷 董袭 吕岱 刘封 王累 眭固 李通 刘贤 成宜',12,18);
martial('ambush','伏击','突击','自身位于山地或森林','邓艾 祝融夫人 王平 兀突骨 泠苞 马忠 朵思大王 杨怀 董荼那 段煨 阿会喃 金旋 杨龄',10,15);
martial('landing','登岸','突击','自身或目标在水面、渡口或桥上','周瑜 甘宁 蔡瑁 张允 朱桓 夏侯尚 凌操 刘表 马延 车胄 蔡中 杨任',10,15);
martial('pin','乘隙','突击','敌军被定身、咒封、混乱、石化或震慑','郭嘉 贾诩 程昱 司马昭 李儒 袁尚 张鲁 许攸 诸葛诞 蒋干 李肃 张南 陈表 宋果 令狐愚');
martial('blood','死战','坚守','兵力不超过入场一半','关羽 魏延 典韦 许褚 夏侯惇 徐晃 孙坚 高览 曹洪 程银 韩浩 夏侯恩 公孙晃 牛辅 韩馥');
martial('post','扼守','坚守','驻桥、浅滩、城门或营寨','张飞 张任 曹仁 郭淮 田豫 满宠 徐盛 朱然 文聘 审配 周仓 臧霸 巩志 朱治 赵范');
martial('ridge','山防','坚守','驻守山地或森林','邓艾 刘焉 邓贤 杨奉 张杨 王匡');
martial('hull','水寨','坚守','驻守水面、渡口或桥梁','吕蒙 陆抗 程普 吕范 黄祖 潘浚 魏续 胡班 陈式 刘度');
martial('shield','拒矢','坚守','攻击者距自身至少两格','张辽 姜维 孙权 曹真 郝昭 典满 毋丘俭 孟达 全琮 陈兰 梁兴 贾华 孙浩');
martial('duel','短兵','坚守','与攻击者相邻且自身没有移动','Bobby哥 太史慈 董卓 鲍隆');
function aura(id,name,role,condition,names,base,peak) {
  const effect=role==='护卫'?'所受普攻伤害降低':'普攻伤害提高';
  talent(id,name,role,'四邻'+condition+'的友军'+effect+' '+base+'%，同类取高。',effect+' '+peak+'%。',names,{base,peak,kind:role==='护卫'?'cover':'inspire'});
}
aura('escort','护主','护卫','担任主将或君主','赵云 典韦 许褚 夏侯惇 关平 曹昂 周泰',12,18);
aura('rescue','援护','护卫','兵力不超过入场一半','徐庶 吕蒙 华佗 李典 陈武 周仓 蒋济 黄权 糜芳 博士仁',12,18);
aura('formation','结阵','护卫','与自身兵种不同','曹操 司马懿 鲁肃 陆抗 羊祜 诸葛瞻 司马师 袁绍 陈圭 向朗 袁谭 张邈',7,11);
aura('banner','督战','策应','本次已移动','曹操 Bobby哥 刘备 孙权 曹丕 陈群 刘晔 曹叡 刘琮 公孙康 公孙度 刘岱 袁熙 袁遗 张超 乔瑁 刘璋',7,11);
aura('guide','指挥','策应','本次未移动','诸葛亮 郭大侠 法正 黄月英 荀彧 鲁肃 马良 陈登 张昭 周循 孔融 蒯良 杨修 崔琰 顾谭 陆凯 曹植 高柔 杨仪 顾雍 张弘 董和 陶谦 刘繇 刘禅',7,11);
function tutor(id,name,role,skill,label,names) {
  const peak=skill==='ward'?3:4;
  talent(id,name,role,'出战可用「'+label+'」，少耗 2 点计谋点。','该计少耗 '+peak+' 点，最低 2 点。',names,{skill,label,kind:'tutor',base:2,peak});
}
tutor('doctor','岐黄','医者','remedy','青囊','左慈 华佗 于吉 管辂 李恢 董允');
tutor('relief','接应','医者','reinforce','援兵','刘备 荀彧 羊祜 蒋琬 费祎 钟繇 诸葛均 糜竺 王修 毛玠 王甫 赵累 郭攸之 陈震 刘琦');
tutor('music','雅音','医者','harmony','调律','貂蝉 甄姬 蔡文姬 大乔 小乔 陈琳 王粲');
tutor('ward','解厄','策应','ward','奇门','诸葛亮 徐庶 黄月英 左慈 水镜先生 诸葛谨 伊籍 辛毗 孙乾 王朗 邓芝 简雍 公孙恭 严畯 张温');
tutor('silence','封策','军师','seal','咒封','司马懿 法正 荀攸 钟会 马谡 诸葛恪 张松 董昭 郭图 蒯越 公孙渊 辛评');
tutor('trap','设伏','军师','trap','陷阱','郭嘉 庞统 田丰 陈宫 逢纪 荀谌 虞翻 阎圃 阎象 王允 阚泽');
tutor('bind','牵制','军师','bind','定身','陆逊 庞统 沮授 庞仪 夏侯玄 何晏 华歆 杨松');
tutor('rumor','离间','军师','rumor','流言','郭大侠 贾诩 钟会 貂蝉 袁术');
tutor('flame','火计','军师','fire','火攻','周瑜 陆逊 黄盖');
// The expansion reuses live traits, so AI, previews and skill costs read the
// same definitions as the original cast. Nothing is copied into a save.
for(const [name,ids] of Object.entries({
  张角:['doctor','banner'],张宝:['bind','trap'],张梁:['blood','escort'],波才:['ambush'],
  程远志:['brawl'],裴元绍:['flank'],管亥:['duel'],刘辟:['post'],何进:['banner'],
  卢植:['guide','ward'],皇甫嵩:['break','flame'],朱儁:['siege'],朱灵:['finish'],龚都:['rescue']
}))register.set(name,ids.map(id=>library.find(t=>t.id===id)));
export const officerTraits=Object.freeze(library);
// Created officers have no catalogue name. Their starting aptitude determines
// one trait, both on the campaign map and on the deployed unit.
export function createdOfficer(g){
  const id=g?.personId??g?.id;
  return id==='created-king' || id==='created-vassal';
}
const createdTraits=new Map(Object.entries({command:'post',strategy:'trap',vanguard:'break',civil:'relief'})
  .map(([path,id])=>[path,Object.freeze([library.find(t=>t.id===id)])]));
export const traitsFor=g=>register.get(g?.name) ||
  (createdOfficer(g) && createdTraits.get(g.fieldPath??g.path)) || [];
const callings={Bobby哥:'突击',郭大侠:'军师',周瑜:'军师',华佗:'医者',贾诩:'军师',陆逊:'军师',典韦:'护卫',赵云:'突击',曹操:'策应',刘备:'医者',诸葛亮:'军师',司马懿:'军师',郭嘉:'军师',徐庶:'策应',周仓:'护卫',曹仁:'坚守',张飞:'坚守',荀彧:'策应',鲁肃:'策应',黄月英:'军师',姜维:'突击',张辽:'突击'};
export const roleOf=g=>Object.hasOwn(callings,g?.name)?callings[g.name]:traitsFor(g)[0]?.role||'突击';
for(const list of register.values())Object.freeze(list);

const gap=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const alive=u=>u.troops>0 && !u.status?.rout;
const ready=u=>alive(u) && !u.status?.stone && !u.status?.confusion;
const equipped=(g,name)=>g.equipmentNames?.includes(name) ?? g.equipment?.some(i=>i.name===name);
const water=tile=>tile==='river'||tile==='ford'||tile==='bridge';
const hill=tile=>tile==='forest'||tile==='mountain';
const terrain=(b,u)=>b.map?.tiles?.[u.y]?.[u.x];
export const TRAIT_LEVEL=15;
const strength=(u,t)=>u.level>=TRAIT_LEVEL?t.peak:t.base;
const learning=g=>g?.buildRules===1 || (!g?.side && !!g?.path && g?.leadership!=null);
export const fieldPath=g=>learning(g) && g.level>=5 ? (g.side?g.fieldPath:g.path):undefined;
export const fieldStudy=Object.freeze({
  vanguard:['破阵突击','位移至少两格后普攻增伤 6%，重骑兵或装备赤兔、爪黄飞电时改为 10%。'],
  command:['并肩护卫','四邻友军受普攻减伤 7%，重盾兵、虎卫军或装备护心镜时改为 10%。护持同类取高。'],
  strategy:['定策制敌','原地施放伤兵类普通计谋增伤 8%，天师、军师或装备白羽扇时改为 12%。不含围攻、单挑和烧粮。'],
  civil:['随军救护','可用援兵。普通救治计谋恢复量提高 10%，有青囊书时改为 15%，另计书本原效果。'],
  envoy:['激励三军','四邻友军普攻增伤 6%，军师或装备三略时改为 9%。激励同类取高。']
});

export function addTraitSkills(g,ids) {
  if(!learning(g))return;
  for(const t of traitsFor(g))if(t.skill)ids.set(t.skill,1);
  if((g.side?g.fieldPath:g.path)==='civil')ids.set('reinforce',Math.min(5,ids.get('reinforce')||5));
  // Cross-training never postpones a personal skill.
  if(g.armsType==='玄兵')ids.set('trap',Math.min(3,ids.get('trap')||3));
  if(g.armsType==='水军'||g.armsType==='水兵')ids.set('volley',Math.min(3,ids.get('volley')||3));
}
export function talentSaving(g,skill) {
  if(!learning(g)||!skill.cost)return 0;
  const talent=traitsFor(g).find(t=>t.skill && t.label===skill.name);
  return talent?strength(g,talent):0;
}

function martialReady(id,b,s,t,d) {
  switch(id) {
    case 'break':return s.moved && s.moveDistance>=2;
    case 'finish':return t.troops*2<t.initialTroops;
    case 'brawl':return d===1 && b.units.filter(u=>alive(u)&&u.side!==s.side&&gap(s,u)===1).length>=2;
    case 'flank':return !b.units.some(u=>alive(u)&&u.side===t.side&&u.id!==t.id&&gap(t,u)===1);
    case 'snipe':return d>=3;
    case 'aim':return !s.moved && d>=2;
    case 'siege':return ['gate','camp','city'].includes(terrain(b,t));
    case 'ambush':return hill(terrain(b,s));
    case 'landing':return water(terrain(b,s))||water(terrain(b,t));
    case 'pin':return ['bind','silence','confusion','stone','dread'].some(k=>t.status?.[k]);
    case 'blood':return t.troops*2<=t.initialTroops;
    case 'post':return ['gate','bridge','camp','ford'].includes(terrain(b,t));
    case 'ridge':return hill(terrain(b,t));
    case 'hull':return water(terrain(b,t));
    case 'shield':return d>=2;
    case 'duel':return d===1 && !t.moved;
  }
  return false;
}

export function isLeader(b,u) {
  const attacking=u.side===(b.mode==='defend'?'enemy':'player');
  return u.isRuler || (attacking && b.attackCommanderIds ? b.attackCommanderIds.includes(u.id) : u.id===u.side+'-0');
}
function serves(id,b,u,ally) {
  switch(id) {
    case 'escort':return isLeader(b,ally);
    case 'rescue':return ally.troops*2<=ally.initialTroops;
    case 'formation':return u.armsType!==ally.armsType;
    case 'banner':return !!ally.moved;
    case 'guide':return !ally.moved;
  }
}

// Return only the strongest living neighbour; a projected move replaces the
// old coordinates of the same unit. A second aura cannot collect credit.
export function supportFor(b,ally,kind) {
  if(!b.buildRules || !alive(ally))return;
  let best;
  for(const u of b.units) {
    if(u.side!==ally.side || u.id===ally.id || gap(u,ally)!==1 || !ready(u) || !u.buildRules)continue;
    for(const t of traitsFor(u)) {
      if(t.kind!==kind || !serves(t.id,b,u,ally))continue;
      const value=strength(u,t);
      if(!best || value>best.value)best={unit:u,value,name:t.name};
    }
    const path=fieldPath(u);
    if(kind==='cover' && path==='command'){
      const value=u.branch==='shield'||u.branch==='guard'||equipped(u,'护心镜')?10:7;
      if(!best || value>best.value)best={unit:u,value,name:'并肩护卫'};
    }
    if(kind==='inspire' && path==='envoy'){
      const value=u.branch==='advisor'||equipped(u,'三略')?9:6;
      if(!best || value>best.value)best={unit:u,value,name:'激励三军'};
    }
  }
  return best;
}

export function traitFactor(b,s,t,notes,offenseOnly=false) {
  if(!b.buildRules || s.side===t.side)return 1;
  const d=gap(s,t);
  let factor=1;
  const apply=(value,name)=>{factor*=1+value/100;notes?.push(name+(value>0?' +':' −')+Math.abs(value)+'%');};
  for(const entry of traitsFor(s))if(entry.kind==='attack' && martialReady(entry.id,b,s,t,d))apply(strength(s,entry),entry.name);
  if(!offenseOnly)for(const entry of traitsFor(t))if(entry.kind==='guard' && martialReady(entry.id,b,s,t,d))apply(-strength(t,entry),entry.name);
  if(fieldPath(s)==='vanguard' && s.moved && s.moveDistance>=2)
    apply(s.branch==='lancer'||equipped(s,'赤兔')||equipped(s,'爪黄飞电')?10:6,'破阵突击');
  const shout=supportFor(b,s,'inspire'),guard=!offenseOnly && supportFor(b,t,'cover');
  if(shout)apply(shout.value,shout.unit.name+'·'+shout.name);
  if(guard)apply(-guard.value,guard.unit.name+'·'+guard.name);
  return factor;
}

export function studyPower(source,skill,id) {
  if(!skill?.power || skill.resolveCost || id==='surround' || id==='duel')return 0;
  const path=fieldPath(source);
  if(path==='strategy' && !source.moved && skill.target==='enemy')
    return source.branch==='mystic'||source.branch==='advisor'||equipped(source,'白羽扇')?12:8;
  if(path==='civil' && skill.target==='ally')return equipped(source,'青囊书')?15:10;
  return 0;
}

// No numeric bonuses or trait identities are accepted from a saved unit.
export function validateBuilds(state,b) {
  if(!b)return;
  if(b.buildRules!==undefined && (state.ruleset!=='baye2'||b.buildRules!==1))throw Error('战场流派版本不兼容');
  const people=new Map(state.cities.flatMap(c=>c.generals.map(g=>[g.id,g])));
  for(const u of b.units) {
    const g=people.get(u.personId);
    if(b.buildRules && g && (u.armsType!==(g.armsType==='水兵'?'水军':g.armsType||'步兵') ||
       !Array.isArray(u.equipmentNames) || u.equipmentNames.length!==g.equipment.length ||
       g.equipment.some((item,i)=>item.name!==u.equipmentNames[i])))throw Error('战场配装记录损坏');
    if(u.traits!==undefined || u.path!==undefined || u.buildRules!==b.buildRules ||
        u.fieldPath!==(b.buildRules?g?.path:undefined) ||
        b.buildRules && u.personId!=null && (!g || g.name!==u.name || g.level!==u.level) ||
        u.supportTurn!==undefined && (!b.buildRules || !Number.isSafeInteger(u.supportTurn) || u.supportTurn<1 || u.supportTurn>b.turn))
      throw Error('战场流派记录损坏');
  }
}

// A short positional preference, smaller than a full step towards the gate.
// The caller still enforces the formation, the objective and incoming risk.
export function screenValue(b,unit) {
  if(!b.buildRules || !unit.buildRules)return 0;
  const path=fieldPath(unit),traits=traitsFor(unit);
  if(path!=='command' && path!=='envoy' && !traits.some(t=>t.kind==='cover'||t.kind==='inspire'))return 0;
  let value=0;
  for(const ally of b.units) {
    if(ally.side!==unit.side || ally.id===unit.id || !alive(ally) || gap(unit,ally)!==1)continue;
    if(supportFor(b,ally,'cover')?.unit.id===unit.id)value+=isLeader(b,ally)||ally.troops*2<=ally.initialTroops?5:2;
    if(!ally.acted && ready(ally) && supportFor(b,ally,'inspire')?.unit.id===unit.id)value+=3;
  }
  return Math.min(8,value);
}

export function liveTraitText(t,g){
  return g.level<TRAIT_LEVEL?t.text:t.text.replace(' '+t.base+(t.skill?' 点':'%'),' '+t.peak+(t.skill?' 点':'%'));
}
