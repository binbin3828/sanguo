import { careerEvent } from './OfficerCareer.js';
import { hasRelic } from './Relics.js';
import { traitsFor } from './OfficerTraits.js';
// A promotion is a specialization of the existing army, not a new movement table.
// Keep one choice per learned army. Only the current choice travels to combat.
export const BRANCH_LEVEL=10;
export const branches={
  shield:  {army:'步兵',name:'重盾兵',title:'据险',text:'驻守桥、渡口、城门或城池时，所受普攻伤害减少 25%。'},
  pike:    {army:'步兵',name:'长枪兵',title:'拒马',text:'原地可攻直线第 2 格，中间不能有部队或城墙。受骑兵普攻伤害减少 25%。'},
  lancer:  {army:'骑兵',name:'重骑兵',title:'冲阵',text:'直线行军至少 2 格，向正前方普攻伤害增加 25%。转弯不生效。'},
  scout:   {army:'骑兵',name:'轻骑兵',title:'绕袭',text:'移动力 +1，上限 8。普攻四邻没有友军的敌队，伤害增加 10%。'},
  marksman:{army:'弓兵',name:'神射兵',title:'远狙',text:'原地可射直线第 3 格。普攻距离 3 格及以上，伤害增加 15%。'},
  volley:  {army:'弓兵',name:'连弩兵',title:'连发',text:'普攻距离 2 格的目标，追加两成伤害。合并结算，不重复触发宝物。'},
  tower:   {army:'水军',name:'楼船军',title:'锁江',text:'水面或渡口上，所受普攻伤害减少 15%，原地可攻直线第 2 格。'},
  marine:  {army:'水军',name:'锦帆军',title:'抢滩',text:'从水面或渡口起步，移动力 +1。普攻陆上目标，伤害增加 15%。'},
  guard:   {army:'极兵',name:'虎卫军',title:'拱卫',text:'四邻友军所受普攻伤害减少 15%。混乱、石化时失效，多名虎卫不叠加。'},
  siege:   {army:'极兵',name:'破阵军',title:'攻坚',text:'普攻城门或城池上的目标，伤害增加 30%。其余地形增加 5%。'},
  mystic:  {army:'玄兵',name:'天师',title:'驭象',text:'火攻、烈火、业火、水淹、洪流、海啸和雷暴伤害增加 15%。仍受天气限制。'},
  advisor: {army:'玄兵',name:'军师',title:'运筹',text:'援兵、援军、奇门、流言、咒封、定身和石阵成功率增加 8 个百分点，最高 100%。'}
};
export const normalizeArmy=t=>t==='水兵'?'水军':t;
export const branchOptions=type=>Object.keys(branches).filter(id=>branches[id].army===normalizeArmy(type));
export function activeBranch(g){
  const type=normalizeArmy(g.armsType);
  const id=g.branches?.[type]??g.branch;
  return g.level>=BRANCH_LEVEL && id && branches[id]?.army===type ? id : undefined;
}
export const armyTitle=g=>branches[activeBranch(g)]?.name || normalizeArmy(g.armsType);
const month=s=>s.year*12+s.month;

export function branchError(game,g,id){
  const s=game.state;
  if(!branchOptions(g.armsType).includes(id))return '进阶路线不符';
  if(!(g.level>=BRANCH_LEVEL))return '达到 10 级后可进阶';
  if(activeBranch(g)===id)return '当前路线';
  if(s.ruleset!=='baye2'||g.status!=='active'||!g.owner||s.winner||s.succession||s.battle||s.rivalBattle||
    (s.pendingMonth && g.owner===s.player))return '当前无法进阶';
  if(g.branchMonth===month(s))return '本月已进阶，下月可调整';
  const order=game.orderFor(g.id);
  if(order && !order.resolved)return '已接令，下月可调整';
  return '';
}

function applyBranch(game,g,id){
  const error=branchError(game,g,id);
  if(error)throw Error(error);
  g.branches={...g.branches,[normalizeArmy(g.armsType)]:id};
  g.branchMonth=month(game.state);
}
export function promoteArmy(game,cityId,personId,id){
  const city=game.city(cityId);
  const g=city?.generals.find(p=>p.id===personId);
  if(!g || !game.player || city.owner!==game.player || g.owner!==game.player)throw Error('请选择本城武将');
  applyBranch(game,g,id);
  careerEvent(game.state,g,'进阶为'+armyTitle(g));
  const message=g.name+'进阶为'+armyTitle(g);
  game.log(message+'。');
  return message;
}

// Rulers fill complementary roles. They never overwrite a returning officer's choice.
export function promoteRivals(game,city){
  if(!city.owner||city.owner===game.player)return;
  const roster=game.generals(city.id);
  const counts=new Map();
  const count=id=>counts.get(id)||0;
  for(const g of roster){
    const id=activeBranch(g);
    if(id)counts.set(id,count(id)+1);
  }
  for(const g of roster){
    if(g.level<BRANCH_LEVEL||activeBranch(g))continue;
    const [a,b]=branchOptions(g.armsType);
    if(!a)continue;
    const traits=traitsFor(g),has=id=>traits.some(t=>t.id===id);
    const guard=traits.some(t=>t.role==='护卫') || has('post') || hasRelic(g,'墨子');
    const offense=game.force(g)>=90 || g.path==='vanguard';
    const support=traits.some(t=>t.role==='医者') || hasRelic(g,'鬼谷子') || hasRelic(g,'青囊书');
    const preferred=({
      步兵:guard?a:offense || hasRelic(g,'望月枪')?b:a,
      骑兵:offense || hasRelic(g,'爪黄飞电')?a:b,
      极兵:guard?a:offense?b:a,
      弓兵:hasRelic(g,'火药弹') || has('snipe') || has('aim')?a:b,
      水军:hasRelic(g,'走舸') || has('landing') && !has('hull')?b:a,
      玄兵:support || g.path==='command'?b:a
    })[normalizeArmy(g.armsType)];
    // A crossbow already grants the marksman's stationary range.
    const id=g.armsType==='弓兵' && hasRelic(g,'诸葛连弩')?b:
      count(a)===count(b)?preferred:count(a)<count(b)?a:b;
    if(!branchError(game,g,id)){applyBranch(game,g,id);counts.set(id,count(id)+1);}
  }
}

export function validateBranches(s,g){
  if(g.branch!==undefined)throw Error('武将进阶记录损坏');
  if(g.branches===undefined && g.branchMonth===undefined)return;
  if(!g.branches||typeof g.branches!=='object'||Array.isArray(g.branches)||!Object.keys(g.branches).length ||
    !(g.level>=BRANCH_LEVEL)||!Number.isInteger(g.branchMonth)||g.branchMonth<1||g.branchMonth>month(s)||
    Object.entries(g.branches).some(([type,id])=>!Object.hasOwn(branches,id)||typeof id!=='string'||branches[id].army!==type))
    throw Error('武将进阶记录损坏');
}

export const usesStraightCharge = unit => unit.branch === 'lancer' ||
  (unit.armsType === '骑兵' && hasRelic(unit, '爪黄飞电'));

// Derive direction from every step. Equal endpoints alone would reward a detour.
export function chargeDirection(unit,path){
  if(!usesStraightCharge(unit)||!path||path.length<3)return undefined;
  const dx=path[1].x-path[0].x,dy=path[1].y-path[0].y;
  if(Math.abs(dx)+Math.abs(dy)!==1 || path.some((p,i)=>p.x!==path[0].x+i*dx||p.y!==path[0].y+i*dy))return undefined;
  return dx || dy*2;
}

export function attacksAlongCharge(unit, target) {
  if (!unit.moved || !(unit.moveDistance >= 2) || !unit.chargeDir) return false;
  const dx = target.x - unit.x, dy = target.y - unit.y;
  return (dx === 0 || dy === 0) && unit.chargeDir === (Math.sign(dx) || 2 * Math.sign(dy));
}
const elemental=new Set(['fire','blaze','wildfire','flood','torrent','tsunami','thunder']);
const aided=new Set(['reinforce','reinforcements','ward','rumor','seal','bind','stone']);
export const mysticBoost=(g,id)=>g.branch==='mystic'&&elemental.has(id);
export const advisorBoost=(g,id)=>g.branch==='advisor'&&aided.has(id);
