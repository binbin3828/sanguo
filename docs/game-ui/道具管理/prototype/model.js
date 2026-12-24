// The prototype owns a new campaign in memory. No menu, save store or native bridge.
import {GameModel} from '../../../../src/game/GameModel.js'
import {loadCatalog} from '../../../../src/game/GameData.js'
import {equipmentBattlePreview,drillPreview,equipmentRestriction,alternateArmies,switchError,switchUnlockedArmy,armyName} from '../../../../src/game/ArmyTraining.js'
import {combatRatings} from '../../../../src/game/CombatRatings.js'
import {armyTitle} from '../../../../src/game/ArmyBranches.js'
import {relicRank,relicText} from '../../../../src/game/Relics.js'
import {roleOf,traitsFor} from '../../../../src/game/OfficerTraits.js'
import {compareOfficerCombat} from '../../../../src/game/OfficerRosterOrder.js'
import {officers,treasures} from '../../../../src/jade/folio.js'
import {loadoutOptions} from '../../../../src/game/LoadoutCouncil.js'

export {armyTitle,armyName,alternateArmies,switchError,roleOf,traitsFor,officers,treasures,relicRank}
export let game,city,towns,scenario
let catalog
export const short={
  "方天画戟": "普攻波及目标左右，各受主伤 35%",
  "青龙刀": "普攻击退后，追击相邻一敌，造成主伤的 50%",
  "丈八矛": "近身普攻可贯穿后一格，造成主伤的 35%",
  "三尖刀": "近身夹击时，普攻与物理绝技无视 15% 物防",
  "青虹剑": "普攻与物理绝技无视 20% 物防",
  "望月枪": "普攻与物理绝技对骑兵增伤 20%",
  "古淀刀": "兵力不超过入场一半时，普攻与物理绝技增伤 20%",
  "孙子兵法": "普通计谋最多少耗 2 点计谋点",
  "墨子": "守城驻城池或城门，受到的主动普攻伤害减少 15%",
  "鬼谷子": "定身、咒封、流言、石阵少耗计谋点",
  "三略": "习得绝技后，开战额外获得 12 点战意",
  "赤兔": "本次位移至少 3 格，普攻与物理绝技增伤 15%",
  "的卢": "每进一格山地或森林少耗 1 点，最低 1 点",
  "绝影": "每场首次因兵损即将退场时保留 1 兵",
  "爪黄飞电": "骑兵直行至少 2 格，正前方普攻与物理绝技增伤 12%",
  "火药弹": "限弓兵，普攻改为环形射程",
  "骠骑玄铁枪": "限骑兵、极兵，改变普攻范围",
  "孟德新书": "在职时，每月额外获得 4 点经验",
  "护心镜": "每场首次受到普攻时，兵损减少三分之一",
  "诸葛连弩": "限弓兵。未移动时，普攻可额外打到正上下左右第 3 格",
  "白羽扇": "每回合首次成功施计，最多返还 2 点计谋点",
  "青囊书": "月末额外恢复 4 点体力，治疗计谋恢复量提高 20%",
  "走舸": "仅水军。从河流格起步，本回合移动力 +2",
  "铁骑兵符": "转为极兵，武力需达到 90",
  "太玄兵符": "转为玄兵，智力需达到 90",
  "水战兵符": "转为水军，无武力或智力门槛"
}
const standard='火药弹 智力果 太玄兵符 七星刀 统率力果 孙子兵法 水战兵符 铁骑兵符 武力果 走舸 孙膑兵法 商君书 墨子 六韬 尉缭子'.split(' ')
export async function init(){
  catalog=await loadCatalog()
  reset()
}
export const owned=c=>c.items.filter(i=>i.found)
export const holders=(c,tab)=>c.generals.filter(g=>g.equipment.length && (tab==='prison'?g.status==='captive':g.status==='active'&&g.owner===game.player))
export const getPerson=id=>city.generals.find(g=>g.id===id)
export const stored=id=>owned(city).find(i=>i.id===id)
export const itemData=i=>game.good(i.name)
export const category=i=>itemData(i).armyType?'兵符':itemData(i).type==='使用'?'果实':'装备'
export function reset(mode='start'){
  scenario=mode
  game=new GameModel(catalog,2,'刘备',20261213)
  city=game.cities.find(c=>c.name==='江夏')
  const make=(n,location,how='寻访')=>({id:'demo-'+(++seq),name:n,found:true,origin:location+' · '+how+' · 208年1月'})
  let seq=0
  const who=n=>city.generals.find(g=>g.name===n)
  const add=(g,n)=>g.equipment.push(make(n,'江夏','赏赐'))
  add(who('赵云'),'三略')
  who('赵云').loyalty=100
  add(who('周仓'),'惊帆')
  add(who('周仓'),'青囊书')
  who('周仓').loyalty=100
  function recruit(n,c){
    const from=game.cities.find(x=>x.generals.some(g=>g.name===n))
    const [g]=from.generals.splice(from.generals.findIndex(x=>x.name===n),1)
    Object.assign(g,{cityId:c.id,owner:game.player,status:'active',troops:100})
    c.generals.push(g)
    return g
  }
  const xu=recruit('徐晃',city)
  game.captureGeneral(xu,city.name)
  xu.equipment=[make('开山斧','江夏','徐晃随身')]
  const list=mode==='all'?[...new Set([...standard,...game.state.goods.map(x=>x.name)])]:standard
  city.items=list.map(n=>make(n,city.name))
  const demoCity=(name,people,goods)=>{
    const c=game.cities.find(c=>c.name===name)
    // Secondary towns are scenario illustrations, not the historical starting claims.
    const units=people.map(n=>recruit(n,c))
    Object.assign(c,{owner:game.player,governor:people[0],generals:units,items:goods.map(n=>make(n,name))})
    return c
  }
  towns=[city,demoCity('襄阳',['曹仁','许褚'],['诸葛连弩','太玄兵符','武力果']),demoCity('长沙',['黄忠','魏延'],[])]
  if(mode==='busy') game.action(city.id,'farm',who('赵云').id)
  if(mode==='seal') game.manageItem(city.id,who('赵云').id,city.items.find(i=>i.name==='火药弹').id,'give',who('赵云').equipment[0].id)
  if(mode==='empty'){city.items=[];city.generals.forEach(g=>g.equipment=[])}
}
export function chooseCity(id){city=towns.find(c=>String(c.id)===String(id))||city}
export function counts(c=city){
  const count=t=>holders(c,t).reduce((sum,g)=>sum+g.equipment.length,0)
  const inventory=owned(c)
  return {store:inventory.length,army:count('army'),prison:count('prison'),ready:inventory.filter(i=>c.generals.some(g=>g.status==='active' && g.owner===game.player && !eligibility(g,i,c).reason)).length}
}
export function startTab(c=city){
  const t=counts(c)
  return t.store?'store':t.prison?'prison':t.army?'army':'store'
}
export const canTake=g=>city.acted?'本城本月已行动':game.orderFor(g.id)?'已领命，暂不能没收':''
export function eligibility(g,i,c=city){
  const d=itemData(i),replace=game.equipmentReplacements(c,g,d)
  let reason=replace.length?'':game.itemUseError(g,d)
  const busy=game.orderFor(g.id)
  if(d.type==='装备' && !equipmentRestriction(i.name,g.armsType)){
    if(g.equipment.some(x=>x.name===i.name))reason='已装备同名道具'
    else if(reason && busy)reason=(busy.type==='farm'?'已领开垦令':'本月已领命')+'，暂不能换装'
    else if(reason && c.acted)reason='本城本月已行动，暂不能换装'
  }
  if(reason==='需要智力至少 90') reason='智力 '+game.intelligence(g)+'，需 90'
  if(reason==='需要武力至少 90') reason='武力 '+game.force(g)+'，需 90'
  return {g,reason,replace}
}
export function options(i){
  return game.itemTargets(city,'give').map(g=>eligibility(g,i)).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||compareOfficerCombat(game,a.g,b.g))
}
export function fits(g){
  const seen=new Set()
  return loadoutOptions(game,city,g).filter(o=>{
    if(seen.has(o.item.id))return false
    seen.add(o.item.id)
    return true
  })
}
export function attribute(i){
  const d=itemData(i)
  return [[d.force,'武力'],[d.intelligence,'智力'],[d.leadership,'统率'],[d.speed,'移动力']].filter(([v])=>v).map(([v,l])=>l+' +'+v).join('、')
}
export function brief(i) {
  const name=i.name,d=itemData(i)
  if(d.armyType) return (name==='太玄兵符'?'智力需 90 · ':name==='铁骑兵符'?'武力需 90 · ':'')+'转'+armyName(d.armyType)
  if(name==='火药弹')return '弓兵 · 武力 +3<br>普攻改为环形'
  return [attribute(i),short[name]].filter(Boolean).join(' · ')
}
export function effect(i){
  const d=itemData(i)
  if(d.armyType)return short[i.name]+'。永久解锁此兵种，每将每月限用一枚新兵符。'
  if(d.type==='使用')return '永久增加'+attribute(i).replace(' +',' ')+' 点。'+(d.leadership?'带兵上限同时提高 24，当前兵力不变。':'')
  const text=(['孟德新书','护心镜','诸葛连弩','白羽扇','青囊书','走舸','火药弹','骠骑玄铁枪'].includes(i.name)?d.description:'')
  return [text,relicText[i.name]].filter(Boolean).join(' ')
}
export function effectFull(i){
  const a=attribute(i),e=effect(i)
  return category(i)==='装备'&&a&&(!e||!e.replaceAll(' ','').includes(a.replaceAll(' ','')))?[a,e].filter(Boolean).join(' · '):e||a
}
export function attrSummary(g){
  return {统率:g.leadership,武力:game.force(g),智力:game.intelligence(g),带兵上限:game.maxTroops(g),忠诚:g.loyalty}
}
export function battleStats(g){
  const range=equipmentBattlePreview(game,city,g)
  const [unit]=game.battleUnits([g],'player',[{x:4,y:4}],city.owner)
  const base=attrSummary(g)
  const data={...base,计谋点:unit.maxMp,平原移动:range.plainMove,水面起步:range.riverMove,
    ...combatRatings({leadership:g.leadership,force:base.武力,intelligence:base.智力})}
  return {range,data}
}
export function draft(g,i,oldId,kind='give'){
  const p={...g,equipment:[...g.equipment]}
  const d=itemData(i)
  let drill,removed=[]
  if(kind==='take'){
    p.equipment=p.equipment.filter(k=>k.id!==i.id)
    if(g.name!==game.player)p.loyalty=Math.max(0,g.loyalty-20)
    removed=[i]
  }else if(kind==='switch'||d.armyType){
    const type=kind==='switch'?i.name:armyName(d.armyType)
    drill=drillPreview(game,city,g,type)
    p.armsType=type
    removed=p.equipment.filter(k=>drill.returned.includes(k.name))
    p.equipment=p.equipment.filter(k=>!removed.includes(k))
  }else if(d.type==='使用'){
    p.force+=d.force||0
    p.intelligence+=d.intelligence||0
    p.leadership+=d.leadership||0
  }else if(oldId){
    removed=p.equipment.filter(k=>k.id===oldId)
    p.equipment=p.equipment.map(k=>k.id===oldId?i:k)
  }else p.equipment.push(i)
  if(kind==='give'&&!oldId)p.loyalty=game.loyaltyAfterItemGrant(city,g)
  const lostSeal=kind!=='switch'&&!d.armyType&&owned(city).find(k=>itemData(k).armyType&&!eligibility(g,k).reason&&/需 90/.test(eligibility(p,k).reason))
  return {p,drill,removed,lostSeal}
}
export function apply(g,i,oldId,kind){
  if(kind==='switch')return switchUnlockedArmy(game,city.id,g.id,i.name)
  if(kind==='give'){
    const {replace,reason}=eligibility(g,i)
    if(reason)throw Error(reason)
    if((oldId || replace.length) && !replace.some(x=>x.id===oldId))throw Error('请重新选择换下的装备')
  }
  game.manageItem(city.id,g.id,i.id,kind==='take'?'confiscate':'give',oldId||undefined)
}
