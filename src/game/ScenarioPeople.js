import {officers} from './OfficerDefinitions.js';

// Extra cast is scoped to expansion scenarios. The original four rosters,
// art index and historical templates remain stable.
export const extraCast={
  // 品质、统、武、智、政、魅、兵种、184 开局年龄
  张角:[1,90,41,96,82,98,'玄兵',41], 张宝:[2,80,63,88,65,79,'玄兵',37],
  张梁:[2,82,81,72,56,78,'步兵',33], 波才:[2,84,78,76,51,72,'骑兵',32],
  程远志:[3,69,77,51,34,58,'步兵',35], 裴元绍:[3,60,76,47,42,53,'骑兵',23],
  管亥:[2,74,86,52,47,68,'步兵',28], 刘辟:[4,58,76,38,29,47,'步兵',24],
  何进:[2,75,68,55,71,78,'步兵',48], 卢植:[1,92,65,91,89,88,'弓兵',46],
  皇甫嵩:[1,95,77,88,81,87,'骑兵',45], 朱儁:[2,87,73,83,79,79,'步兵',39],
  朱灵:[2,78,79,71,61,63,'骑兵',25], 龚都:[3,61,65,70,69,66,'步兵',22]
};

export const disciplines59={
  marshal:['都督',84,81,75,64,76],
  sage:['策士',72,52,92,87,77],
  rider:['骁将',80,93,58,65,84],
  steward:['循吏',66,56,79,91,88]
};
export const arms59=['步兵','骑兵','弓兵','水军','玄兵','极兵'];
export const customName=name=>typeof name==='string'&&/^[\u3400-\u9fff]{2,4}$/u.test(name)&&
  !Object.hasOwn(officers,name)&&!Object.hasOwn(extraCast,name)&&!['空城','在野','俘虏','无主','中立','友军','敌军','我军','叛军','守军','百姓','南方小鬼','通宵虫'].includes(name);
export function additionalOfficer(name,id,custom) {
  const [tier,leadership,force,intelligence,politics,charisma,armsType,age]=custom?
    [2,...disciplines59[custom.build].slice(1),custom.arms,23]:extraCast[name];
  return {name,id,cityId:0,owner:null,status:'free',formerOwner:null,tier,leadership,force,intelligence,
    politics,charisma,armsType,age,level:1,troops:0,stamina:100,loyalty:0,character:3,
    specialty:'',patron:'',equipment:[],path:force>=intelligence?'vanguard':'strategy',focus:false};
}

export function expansionTier(name,id) {
  if(Object.hasOwn(extraCast,name))return extraCast[name][0];
  if((id==='created-king'||id==='created-vassal')&&customName(name))return 2;
  return null;
}
export function recognized(s,name,id) {
  return Object.hasOwn(officers,name) || Object.hasOwn(extraCast,name) ||
    (!!s.replay && ['king','vassal'].some(k=>s.replay[k]?.name===name&&(!id||id==='created-'+k)));
}
