import {isRiverTile, isWaterway} from './TerrainKinds.js';

// Masks are taxicab distances, shared by previews, the planners and the live cast.
// The centre is selectable only on aid orders. An escort cannot guard itself.
function ring(min,max) {
  return Array.from({length:max*2+1},(_,y)=>Array.from({length:max*2+1},(_,x)=>{
    const d=Math.abs(x-max)+Math.abs(y-max);
    return d>=min && d<=max?'1':'0';
  }).join(''));
}
const adjacent=ring(1,1),near=ring(1,2),reach=ring(1,3),bow=ring(2,3),far=ring(2,4);
const aid=ring(0,2),rescue=ring(0,3),ranks=['111','111','111'];
const defend='护卫相邻一名友军，分担一半普攻伤害，自身至少留 1 兵。在射程内可反击一次。须保持相邻，持续至下次己方行动。';
const relief='仅救治本场伤兵，同时解除异常，保留奇门。';
const restore=(ally,amount)=>({ally,amount});

// Each entry describes one officer, never an unlockable second skill. Rules that
// change points or stance are applied by artOutcome, not by damage calculation.
export function heroArts(art) {
  function hero(hero,name,cue,mask,power,description,options={}) {
    const {cleanse,guards,focus,area,condition='',awaken='drain',...rest}=options;
    const target=cleanse || guards?'ally':'enemy';
    const info=art(name,cue,target,!!(focus || area),power,mask,description+(cleanse?relief:''));
    return {...info,hero,condition,heroControl:!!condition,focus,cleanse,guards,awaken,throughWall:false,...rest};
  }
  return {
    // Shu and the Hanzhong front
    valleyAmbush:hero('魏延','子午奇兵','ambush',near,155,
      '突击两格内一敌。自山地、森林出击时，或移动起终点相距至少两格后，无视有利地形防御，另加重击。',{awaken:'riposte'}),
    swordScholar:hero('徐庶','仗剑解围','reinforce',rescue,520,
      '救援三格内一队，包括自身。目标四邻有敌军时提高至 760 兵，另为目标恢复 10 点计谋点。',{cleanse:true,awaken:'rally',restore:restore('target',10)}),
    hanzhongPlot:hero('法正','定军奇谋','seal',reach,480,
      '禁咒三格内一敌。若目标四邻有我方另一队接应，伤害由 480 提至 740。',{condition:'silence'}),
    steadyCamp:hero('王平','拒险安营','reinforcements',aid,390,
      '救治自身及两格内友军各 390 兵。山地、林中或营寨的队伍改为 640 兵，王平原地施展时固守。',{cleanse:true,area:true,awaken:'rally'}),

    // Wei
    unbroken:hero('夏侯惇','拔矢奋战','deathmatch',adjacent,180,
      '重击相邻一敌。自身兵力降至入场一半或以下时威力大增，并在出手后固守。'),
    rapidMarch:hero('夏侯渊','疾行劲射','arrows',far,160,
      '疾射两至四格外一敌。移动起终点相距至少两格时威力提高，无视有利地形防御。'),
    axebreak:hero('徐晃','长驱解围','breakFormation',near,165,
      '斧破两格内一敌。若目标正在固守、护卫，或据守城核、营寨、城门，本击贯甲并增伤。',{awaken:'riposte'}),
    shiftingLine:hero('张郃','巧变迂回','assault',near,115,
      '袭击两格内一敌。移动后追加攻击射程内距目标最近的另一敌，出手后恢复 10 点计谋点。',{focus:'follow',restore:restore('self',10)}),
    poisonedPlan:hero('贾诩','乱武毒计','rumor',reach,360,
      '使三格内一敌混乱，造成 360 兵损。幸存者再失去至多 14 点计谋点，持鬼谷子时增至 20 点。',{condition:'confusion',drain:14}),
    royalSupport:hero('荀彧','王佐济军','harmony',rescue,450,
      '救治三格内目标及其四邻，各 450 兵。驻守城核、营寨或城门的部队改为 680 兵。',{focus:'camp',cleanse:true,awaken:'rally'}),
    chainedSnare:hero('荀攸','十二奇策','trap',reach,275,
      '对三格内的敌军连设伏索，沿四邻传递，最多三队各伤 275 兵并定身。',{focus:'chain',condition:'bind',awaken:'rally'}),
    siegePlot:hero('钟会','剑阁离心','deception',reach,465,
      '震慑三格内一敌，伤 465 兵并限制移动、削弱物攻。若目标位于山地、营寨或城门，伤害升至 710。',{condition:'dread'}),
    loneRider:hero('文鸯','单骑驰突','trample',near,110,
      '冲击两格内目标与其四邻敌军。若自己四邻无其他友军且移动至少两格，冲击更强。',{focus:'camp',awaken:'riposte'}),
    fanGuard:hero('曹仁','樊城铁壁','ward',adjacent,0,
      defend+'目标恢复 12 点计谋点。曹仁驻守城核、城门、营寨时一并固守。',{guards:true,awaken:'rally',restore:restore('target',12)}),
    coffinOath:hero('庞德','抬榇决战','onslaught',near,190,
      '决战两格内一敌。敌军兵力比自己多时破甲增伤，对骑兵另加 150 伤害。',{awaken:'riposte'}),

    // The lower Yangtze
    littleConqueror:hero('孙策','霸王先登','tyranny',adjacent,135,
      '震慑相邻一敌，限制移动并削弱物攻。自身本次移动至少两格后重击更强。',{condition:'dread'}),
    riverTiger:hero('孙坚','江东虎威','struggle',adjacent,175,
      '重击相邻一敌。周身四邻每多一队敌军，攻势更强，最多计三队。四邻至少有两敌时固守。'),
    whiteCoats:hero('吕蒙','白衣渡江','torrent',reach,485,
      '奇袭三格内一敌，造成 485 兵损并禁咒。自身立于水域、浅滩或桥上时增至 735，另削目标至多 10 点计谋点。',{condition:'silence',drain:10}),
    twinBows:hero('太史慈','弦无虚发','volley',bow,108,
      '连射两至三格外至多三敌，优先波及靠近目标者。未移动时每击更强，立于山地时无视有利地形防御。',{focus:'blades'}),
    riverRelief:hero('鲁肃','分粮济众','harmony',aid,380,
      '自身及两格内友军各救治 380 兵，水面和浅滩上的队伍改为 610 兵。范围内友将另恢复 6 点计谋点。',{cleanse:true,area:true,awaken:'rally',restore:restore('near',6)}),
    linkedForts:hero('陆抗','连垒相援','reinforcements',rescue,510,
      '沿四邻接续救援三格内至多三队，各救治 510 兵。驻守桥梁、浅滩或城门的队伍改为 760 兵。',{cleanse:true,focus:'chain',awaken:'riposte'}),
    crossRiver:hero('羊祜','岘山怀柔','remedy',rescue,660,
      '救治三格内一队 660 兵。若目标四邻除施术者外无其他友军，改为 1,020 兵。',{cleanse:true,awaken:'rally'}),
    fireRafts:hero('黄盖','苦肉火船','fireShip',reach,485,
      '焚烧三格内一敌及其四邻陆军，各伤 485 兵。黄盖自河流或浅滩出击时增至 655。风天火势更盛，雨雹天停用。',{focus:'camp',weather:[100,100,115,0,0],targetTerrain:[100,100,100,100,100,100,100,0]}),
    loyalEscort:hero('周泰','奋身护主','ward',adjacent,0,
      defend+'若护卫主将或兵力不足入场一半的友军，周泰同时固守。',{guards:true,awaken:'rally'}),

    // Independent rulers, retainers and wandering teachers
    mistArts:hero('左慈','遁甲迷踪','stone',near,235,
      '石化两格内一敌，造成 235 兵损。风雨或冰雹天改为 430 兵损。',{condition:'stone',awaken:'rally'}),
    clearMirror:hero('水镜先生','水镜授业','prayer',rescue,420,
      '救治三格内一队 420 兵，恢复 24 点计谋点。若对方是玄兵，额外救治 250 兵。',{cleanse:true,awaken:'rally',restore:restore('target',24)}),
    whiteHorse:hero('公孙瓒','白马飞矢','barrage',bow,150,
      '射击两至三格外一敌并定身。自身以骑兵出战且本次移动过时，射击威力提高。',{condition:'bind'}),
    breakerCamp:hero('高顺','陷阵先登','breakEnemy',near,125,
      '突击两格内目标及其四邻敌军。对城核、营寨与城门上的敌军强化破防，无视有利地形防御。',{focus:'camp',awaken:'riposte'}),
    rebelNet:hero('陈宫','掎角之计','bind',reach,430,
      '定身三格内一敌，伤 430 兵。自身和另一友军从目标两侧夹住它时提高至 850。',{condition:'bind'}),
    southernKing:hero('孟获','南中兽阵','sweep',ranks,125,
      '横扫周围八格敌军。立于山林时伤害提高，命中后自身固守。',{area:true,awaken:'rally'}),
    fourProvinces:hero('袁绍','四州会师','reinforcements',ranks,440,
      '自身与周围八格友军各救治 440 兵。附近至少有三队友军时，改为各 660 兵。',{cleanse:true,area:true,awaken:'rally'}),
    liangTyrant:hero('董卓','西凉掠阵','ram',near,150,
      '劫掠两格内一敌，并削减敌军至多 22 粮。目标处于村庄或营寨时，重击威力提高。',{supplies:22})
  };
}

const d=(u,v)=>Math.abs(u.x-v.x)+Math.abs(u.y-v.y);
const present=u=>u.troops>0 && !u.status?.rout;
const ground=(b,u)=>b.map.tiles[u.y][u.x];
const fort=(b,u)=>['city','camp','gate'].includes(ground(b,u));
const rough=(b,u)=>['mountain','forest'].includes(ground(b,u));
const charge=u=>u.moved && u.moveDistance>=2;
const surrounded=(b,u)=>b.units.filter(v=>v.side!==u.side && present(v) && d(u,v)===1).length;
const backers=(b,u,t)=>b.units.filter(v=>v.id!==u.id && v.id!==t.id && v.side===u.side && present(v) && d(t,v)===1);
const formed=(b,u)=>b.units.filter(v=>v.side===u.side && present(v) && v.id!==u.id &&
  Math.abs(v.x-u.x)<=1 && Math.abs(v.y-u.y)<=1).length>=3;
const leader=(b,t)=>t.id.endsWith('-0') || b.attackCommanderIds?.includes(t.id);

// These conditions apply at the instant of casting. No extra random draws and
// no per-hero counters are carried in a save or consumed by a simulated move.
export function heroHold(b,u,t,id) {
  switch(id) {
    case 'unbroken':return u.troops*2<=u.initialTroops;
    case 'riverTiger':return surrounded(b,u)>=2;
    case 'loyalEscort':return leader(b,t) || t.troops*2<t.initialTroops;
    case 'fanGuard':return fort(b,u);
    case 'steadyCamp':return !u.moved;
    case 'southernKing':return rough(b,u);
    default:return false;
  }
}

export function heroPower(b,u,t,id,amount,attackDamage) {
  // Martial arts use the actual battlefield damage model, including branch
  // match-ups, weather-independent cover, troop count and active formations.
  const hit=(scale,ignoreCover=false,defense=1)=>attackDamage(b,u,t,scale,ignoreCover,defense)+amount;
  switch(id) {
    case 'valleyAmbush':return rough(b,u) || charge(u)?hit(2.02,true):hit(1.4);
    case 'swordScholar':return surrounded(b,t)?760:amount;
    case 'hanzhongPlot':return backers(b,u,t).length?740:amount;
    case 'steadyCamp':return rough(b,t) || ground(b,t)==='camp'?640:amount;
    case 'unbroken':return hit(heroHold(b,u,t,id)?2.95:1.8);
    case 'rapidMarch':return charge(u)?hit(1.91,true):hit(1.35);
    case 'axebreak':return t.holding || t.guarding || fort(b,t)?hit(1.78,false,.8):hit(1.4);
    case 'shiftingLine':return hit(1.26);
    case 'royalSupport':return fort(b,t)?680:amount;
    case 'siegePlot':return ['mountain','camp','gate'].includes(ground(b,t))?710:amount;
    case 'loneRider':return hit(charge(u) && !backers(b,u,u).length?1.36:.91);
    case 'coffinOath':return (t.troops>u.troops?hit(1.85,false,.84):hit(1.47))+(t.armsType==='骑兵'?150:0);
    case 'littleConqueror':return hit(charge(u)?1.94:1.35);
    case 'riverTiger':return hit(1.28+Math.min(3,surrounded(b,u))*.36);
    case 'whiteCoats':return isWaterway(ground(b,u))?735:amount;
    case 'twinBows':return hit(u.moved ? .84 : 1.1,ground(b,u)==='mountain');
    case 'riverRelief':return isRiverTile(ground(b,t))?610:amount;
    case 'linkedForts':return ['bridge','ford','gate'].includes(ground(b,t))?760:amount;
    case 'crossRiver':return backers(b,u,t).length?amount:1020;
    case 'fireRafts':return isRiverTile(ground(b,u))?655:amount;
    case 'mistArts':return ['风','雨','冰雹'].includes(b.weather)?430:amount;
    case 'clearMirror':return t.armsType==='玄兵'?amount+250:amount;
    case 'whiteHorse':return hit(u.armsType==='骑兵' && u.moved?1.68:1.16);
    case 'breakerCamp':return fort(b,t)?hit(1.26,true,.86):hit(.87);
    case 'rebelNet':return backers(b,u,t).some(v=>u.x+v.x===2*t.x && u.y+v.y===2*t.y)?850:amount;
    case 'southernKing':return hit(rough(b,u)?1.34:1.05);
    case 'fourProvinces':return formed(b,u)?660:amount;
    case 'liangTyrant':return amount===22?amount:hit(['village','camp'].includes(ground(b,t))?2.1:1.54);
    default:return amount;
  }
}
