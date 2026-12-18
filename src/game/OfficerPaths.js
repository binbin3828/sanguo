import { traitsFor,roleOf,fieldStudy,fieldPath,liveTraitText } from './OfficerTraits.js';
import { bondsFor } from './OfficerBonds.js';
import { artId,arts } from './BattleArts.js';
import { disciplines } from './Cultivation.js';
import { activeBranch } from './ArmyBranches.js';

const counsel={
  赵云:'骑兵可走直线突击，弓兵可保留射程。要接应主将，穿阵前先看落点能否与他相邻。',
  关羽:'等敌军减员再贴身追击。改练重骑时留出两格直道，先看青龙偃月能否把敌军推出要地。',
  张飞:'抢桥或城门拦截，等敌军聚拢再用长坂怒吼。选择统军可同时照应身后友军。',
  诸葛亮:'用奇门替前排解控，八阵图截住后队。与远射友军相邻，助其原地出手。',
  周瑜:'水岸接敌，岸上聚兵处施火计。雨天先查火计可用性，别把整队堵在同一座桥上。',
  华佗:'留在主将三格内，先解石化或混乱，再救伤兵。青囊书能提高救治量，无法突破本场恢复上限。',
  周仓:'与伤兵相邻，借桥头和城门减伤。固守与护卫各有射程，先让敌军靠近再反击。'
};
const tips={
  突击:'让护卫先接敌，按特性选择出手位置。击溃进攻主将通常比追击残兵更有价值。',
  坚守:'守住能触发特性的格子，给后排留出出手空间。主动普攻减伤不能抵挡计谋。',
  护卫:'与要保护的队伍上下左右相邻。被石化或混乱时无法掩护，同类护持只取最高一项。',
  策应:'观察友军的停驻和移动，调整相邻位置。远程队伍出手前先排好阵形。',
  军师:'优先限制即将行动的敌军，避开已有奇门保护的目标，留足计谋点应对下一轮。',
  医者:'从前线后方救治伤兵，优先接应主将或解除行动限制。恢复量受本场伤兵上限约束。'
};
export function preferredStudy(g){
  const branch=activeBranch(g),gear=name=>g.equipment?.some(i=>i.name===name);
  if(gear('青囊书'))return 'civil';
  if(branch==='guard'||branch==='shield'||gear('护心镜'))return 'command';
  if(branch==='lancer'||gear('赤兔')||gear('爪黄飞电'))return 'vanguard';
  if(branch==='mystic'||gear('白羽扇'))return 'strategy';
  if(branch==='advisor'||gear('三略'))return 'envoy';
  return ({突击:'vanguard',坚守:'command',护卫:'command',医者:'civil',军师:'strategy',策应:'envoy'})[roleOf(g)];
}
export function battleRole(g){
  const traits=traitsFor(g);
  if(fieldPath(g)==='civil'||traits.some(t=>t.role==='医者') || g.level>=12 && arts[artId(g)]?.cleanse)return '医者';
  if(fieldPath(g)==='command'||traits.some(t=>t.kind==='cover')||activeBranch(g)==='guard')return '护卫';
  if(fieldPath(g)==='envoy'||traits.some(t=>t.kind==='inspire'))return '策应';
  if(traits.some(t=>t.role==='军师') || g.armsType==='玄兵')return '军师';
  return roleOf(g);
}
function pairing(g,a) {
  const bond=bondsFor(g.name).find(b=>b.names.includes(a.name) && b.id!=='mentor');
  if(bond)return {value:13,reason:bond.title+' · '+bond.rule};
  const one=battleRole(g),two=battleRole(a);
  const guard=one==='护卫'?g:two==='护卫'?a:null;
  const lead=guard===g?a:g;
  if(guard && one!==two) {
    const suited=traitsFor(guard).find(t=>t.kind==='cover' && (t.id!=='formation'||g.armsType!==a.armsType));
    if(suited){
      const condition=suited.id==='escort' && lead.name!==lead.owner?'让'+lead.name+'领军。':'';
      return {value:10,reason:condition+guard.name+' · '+suited.name+'，'+liveTraitText(suited,guard)};
    }
    if(fieldPath(guard)==='command'||activeBranch(guard)==='guard')
      return {value:9,reason:guard.name+'与'+lead.name+'相邻，可减轻其普攻损失。'};
  }
  if(one!==two && (one==='医者'||two==='医者')){
    const medic=one==='医者'?g:a;
    return {value:9,reason:medic.name+'留在侧后方救治伤兵，避免两人同时被控。'};
  }
  if(one!==two && (one==='策应'||two==='策应')){
    const advisor=one==='策应'?g:a;
    const t=traitsFor(advisor).find(t=>t.kind==='inspire');
    return {value:8,reason:t?advisor.name+' · '+t.name+'，'+liveTraitText(t,advisor):advisor.name+'紧邻友军，帮助其普攻。'};
  }
  const ranged=p=>p.armsType==='弓兵'||p.armsType==='玄兵';
  if(ranged(g)!==ranged(a))return {value:6,reason:(ranged(g)?a:g).name+'先接敌，'+(ranged(g)?g:a).name+'在后排支援。'};
  if(g.armsType!==a.armsType)return {value:3,reason:'兵种互补，按来路地形分配先锋与后援。'};
}
export function officerPlan(game,city,g){
  const preferred=preferredStudy(g),role=roleOf(g);
  const paths=Object.entries(fieldStudy).map(([id,[title,text]])=>({
    id,name:disciplines[id][0],title,text:(g.level>=5?'':'5 级起，')+text,
    active:(g.path||preferred)===id,preferred:preferred===id
  }));
  const partners=game.generals(city.id).filter(p=>p.id!==g.id && !game.onExpedition(p.id))
    .map(person=>({person,...pairing(g,person)})).filter(row=>row.value)
    .sort((a,b)=>b.value-a.value||b.person.troops-a.person.troops).slice(0,3);
  const extra=g.armsType==='玄兵'?'玄兵 3 级可与异兵种相邻设陷阱，6 级可独立施放。':
    ['水军','水兵'].includes(g.armsType)?'水军 3 级上岸后可在异兵种身旁用飞矢。':'';
  return {traits:traitsFor(g),role,paths,partners,advice:extra+(counsel[g.name]||tips[role])};
}

// A limited preference on near-equal candidates; troop and supply constraints
// still belong to marchColumn. Never spend a turn or change the random stream.
export function companionWeight(p,party){
  if(!party.length || !p.path)return 1;
  const role=battleRole(p);
  const missing=!party.some(g=>battleRole(g)===role);
  const partner=bondsFor(p.name).some(b=>!['mentor','hefei'].includes(b.id)&&party.some(g=>b.names.includes(g.name)));
  return 1+(partner?.065:0)+(missing?({医者:.105,护卫:.085,军师:.055,策应:.05}[role]||0):0);
}

export function columnAdvice(party) {
  if(party.length<2)return '';
  const find=role=>party.find(p=>battleRole(p)===role);
  const parts=[];
  const guard=find('护卫'),medic=find('医者'),staff=find('策应')||find('军师');
  if(guard)parts.push(guard.name+'护阵');
  if(medic)parts.push(medic.name+'救援');
  if(staff)parts.push(staff.name+'策应');
  if(party.filter(p=>p.armsType==='玄兵').length>=3)
    parts.push('陷阱受墙阻挡，宜配弓兵越墙、步骑护主');
  else if(!medic&&!guard)parts.push('缺少救援与护卫，避免分兵');
  return parts.join(' · ');
}
