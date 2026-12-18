// Public geography only. The save owns people, goods and orders, never a copy
// of the bonuses. A new ruler can use a city without collecting a capture prize.
export const specialtyGroups=Object.freeze({
  training:'练兵', defense:'守备', supply:'转运', produce:'农桑', commerce:'商贸', talent:'人文'
});

const effectsText={
  food:n=>'收粮时产量提高 '+n+'%',
  money:n=>'每季商税提高 '+n+'%',
  population:n=>'每月自然增长额外增加 '+n+' 人，受人口上限约束',
  disaster:n=>'治理额外增加 '+n+' 点防灾',
  levy:n=>'月征兵额提高 '+n+'%，单将限额不变',
  upkeep:n=>'驻军每月耗粮降低 '+n+'%，出征另计',
  recovery:n=>'在此归建的部队，伤兵收治率提高 '+n+' 个百分点',
  risk:n=>'由此发运，遇劫率降低 '+n+' 个百分点',
  loss:n=>'由此发运，遇劫损失率降低 '+n+' 个百分点',
  talent:n=>'本城追查人才，每月进度增加 '+n+' 点',
  treasure:n=>'本城追查宝物，每月进度增加 '+n+' 点',
  talentLead:n=>'有在野人才可访时，人才线索抽取权重增加 '+n,
  treasureLead:n=>'有宝物可访时，宝物线索抽取权重增加 '+n,
  canvass:n=>'本城派将招揽，成功率修正系数增加 '+n+' 点，仍受忠诚与性格影响',
  buy:n=>'每买入 1 粮少付 '+n+' 金',
  sell:n=>'每卖出 1 粮多得 '+n+' 金',
  experience:(n,arms)=>arms.join('、')+'驻此，每月额外获得 '+n+' 经验',
  stamina:(n,arms)=>(arms.join('、')||'在职武将')+'驻此，每月额外恢复 '+n+' 体力',
  scout:n=>'本月奉命侦察的驻将，月末额外恢复 '+n+' 体力',
  watch:()=> '有带兵驻将时，每月自动侦察一座相邻敌城',
  prestige:n=>'帝都声望使本方提议停战、同盟、合讨时的交涉评分提高 '+n+' 点',
  fire:n=>'从本城出战或守城，火攻、火箭、烈火、火艟、业火少耗 '+n+' 计谋点',
  pass:n=>'守军在城门、营寨受到的普攻伤害降低 '+n+'%',
  ridge:n=>'守军在山地、森林受到的普攻伤害降低 '+n+'%'
};
function site(name,title,group,icon,story,tip,effects,arms=[]) {
  const benefits=Object.entries(effects).map(([key,n])=>effectsText[key](n,arms));
  return Object.freeze({name,title,group,icon,story,tip,benefits:Object.freeze(benefits),
    arms:Object.freeze(arms),effects:Object.freeze(effects)});
}
const sites=[
  site('西凉','西凉牧场','training','骏','草场沿山铺开，马倌带着新骑逐水草练习长驱。','把准备转骑的武将留在西凉，练成后再沿安定东进。',{experience:4},['骑兵']),
  site('北平','白马义从','training','骑','边骑轮番巡哨，换马不误军情。','轻骑奔袭后在此休整，可兼顾练兵与接令。',{experience:2,stamina:5},['骑兵']),
  site('襄平','辽东烽燧','defense','烽','辽水岸边烽台相望，守卒每月递送边情。','至少留一名带兵武将。条约保护的邻城不在探查之列。',{watch:1}),
  site('安定','陇西驼队','supply','驼','熟路的商旅在险道布下接应人手。','让贵重辎重从这里启程，重点防范半途遭劫。',{risk:5}),
  site('晋阳','并州山营','defense','岭','依太行山设营，步卒常年操练林间设伏。','用步兵扼守林坡，远离平地骑战。',{ridge:9,experience:2},['步兵']),
  site('平原','河湾沃野','produce','垦','河湾新田连片，流民携家在此落户。','人口未满时收益最高，适合灾后重建和持续动员。',{population:50}),
  site('南皮','河北粮仓','produce','仓','仓廪分列水道两侧，秋粮就近入库。','先开垦再收粮，用余粮支援河北战线。',{food:12}),
  site('北海','海市拾珍','commerce','珍','舶来珍宝在市集流转，商客也带来了线索。','寻访可偏向宝物，藏品搜尽后仍有商税。',{treasureLead:10,money:5}),
  site('天水','陇山斥候','defense','哨','斥候熟悉山道，探罢敌营便能沿小径归阵。','派驻将反复侦察，受袭时据守山林。',{scout:10,ridge:6}),
  site('河内','太行义渡','supply','渡','渡船分批过河，纵有劫掠也能保住大部辎重。','大宗物资经此发出，遇劫时少损货物。',{loss:12}),
  site('长安','西京武库','training','甲','京畿武库昼夜修甲，替轮休的将士整饬行装。','把多次接令的主将调入长安，尽快恢复体力。',{stamina:7}),
  site('邺','铜雀招贤','talent','贤','台上设宴礼贤，使者遍访河北名士。','先侦察、离间，再从邺派智将招揽。',{canvass:12}),
  site('濮阳','前线集结','supply','援','两渡分屯兵粮，沿堤营舍供往来军士换班。','轮换疲军并向邻城发粮，两条战线可共用一座后营。',{stamina:4,risk:3}),
  site('徐州','泗水商路','commerce','市','粮舟沿泗水而下，行商在码头竞相收粮。','丰年出售余粮换金，保留足够的越冬军粮。',{money:10,sell:1}),
  site('汉中','蜀道门户','defense','隘','军粮分藏山寨，守军熟知秦岭栈道的每处险隘。','久驻重兵守山林，迫使对手绕行或用计。',{upkeep:12,ridge:8}),
  site('洛阳','帝都礼贤','talent','鼎','汉廷旧都尚有余望，士人和各路使者在此相会。','趁掌握帝都时主动议盟，失城后声望加分随即转移。',{talentLead:12,prestige:4}),
  site('许昌','屯田枢纽','produce','屯','屯田沿军道延伸，粮车收割后直赴前营。','发展农业，收粮后向缺粮友城输送。',{food:8,risk:4}),
  site('小沛','乡勇动员','defense','募','里长按户登记乡勇，危急时迅速集结。','先备军费和民忠，再分派多将募兵。',{levy:15}),
  site('下邳','泗淮水利','produce','渠','郡中修堤疏渠，水吏熟知汛期险处。','防灾不足时派将治理，减少汛期损失。',{disaster:3}),
  site('梓潼','剑阁锁钥','defense','关','关寨互为犄角，守卒轮班封锁关门。','在城门与营寨截住强攻的敌军，提防计谋。',{pass:10}),
  site('宛城','双营轮戍','training','营','内外两营交替换防，士卒得以休养。','为步弓主力安排连续政令，轮换前排与掩护。',{stamina:6,experience:1},['步兵','弓兵']),
  site('寿春','淮上军仓','defense','储','桥畔军仓直通营垒，减少驻军沿途损耗。','集结重兵时最划算，出城仍须带足军粮。',{upkeep:15}),
  site('建业','江东水师','training','舰','水寨里船队按潮汐演练，回港就能补整。','在此训练水军，轮番出击长江沿岸。',{experience:3,stamina:4},['水军']),
  site('吴','江南商埠','commerce','贸','沿江粮行汇聚，商船争相靠泊。','在吴采购粮草接济前线，留意输送风险。',{buy:1,money:8}),
  site('成都','天府之国','produce','穗','平畴得水灌溉，村落沿着渠堰日渐兴旺。','以成都为后方粮源，兼顾灾后人口恢复。',{food:10,population:30}),
  site('棉竹','竹关驿站','supply','驿','驿卒将辎重分藏沿途，传骑日夜接替。','把这里当作换防中转站，整军后再向关外送粮。',{loss:8,stamina:3}),
  site('襄阳','汉水要津','supply','津','船运接上陆路，粮秣从水门直接送进军仓。','驻军节粮，前线吃紧时也能外运。',{upkeep:8,risk:3}),
  site('江夏','双江练舟','training','舟','两江交汇，水卒日日逆流操舟。','集中培养低等级水军，再分往各处渡口。',{experience:4},['水军']),
  site('庐江','长堤漕运','supply','漕','堤岸巡卒护航，粮船结伴而行。','同时降低遇劫机会与损失，适合连续转运。',{loss:6,risk:3}),
  site('会稽','山海寻珍','talent','鉴','海商熟悉旧物来历，常为访宝者指路。','已有宝物线索时加紧追查，仍需满足引荐条件。',{treasure:10,money:6}),
  site('云南','南中部族','talent','蛮','山中部族熟悉隐道，异士与精锐在此切磋。','追访南中人才，让极兵和玄兵驻城修习。',{talent:6,experience:3},['极兵','玄兵']),
  site('巴郡','峡谷步阵','training','阵','峡道狭长，步卒背负器械沿山路操练。','驻训步兵，准备在山口与桥头正面接敌。',{experience:4},['步兵']),
  site('武陵','桃源访隐','talent','隐','溪谷深处辟有田舍，隐士与流民在此安居。','派擅长追查的武将找寻隐士，人齐后可养民。',{talent:10,population:20}),
  site('长沙','神射之乡','training','弓','射圃临湘水而设，弓手在江风中磨炼箭术。','让弓将驻城成长，出战时配前排掩护。',{experience:4},['弓兵']),
  site('柴桑','浔阳火营','training','焰','水营夜习火攻，舟师熟悉江上风向。','火计部队从此起兵才有减耗。天气与地形限制仍有效。',{fire:3,experience:2},['水军']),
  site('零陵','潇湘药圃','defense','药','军医就地采药，接应从各处战场归来的伤兵。','让伤兵在此归建，按原有疗程分月补入后备。',{recovery:8}),
  site('桂阳','五岭商队','commerce','货','山货与粮种在驿市交换，农商两得其利。','农业与商业并进，平稳供应南方各郡。',{food:6,money:6}),
  site('豫章','鄱湖水网','supply','帆','舟人认得湖泽岔港，常避开贼船巡弋的水面。','由此启运高价值物资，优先避开劫掠。',{risk:6})
];
const byName=new Map(sites.map(s=>[s.name,s]));
export const citySpecialty=city=>byName.get(typeof city==='string'?city:city?.name);
export const specialtyEffect=(city,key)=>citySpecialty(city)?.effects[key]??0;

export function garrisonBenefits(city,general,order) {
  const site=citySpecialty(city);
  if(!site || !city.owner || general.status!=='active' || general.owner!==city.owner ||
    site.arms.length && !site.arms.includes(general.armsType==='水兵'?'水军':general.armsType))return {stamina:0,experience:0};
  const {stamina=0,experience=0,scout=0}=site.effects;
  return {stamina:stamina+(order?.type==='scout' && order.cityId===city.id?scout:0),experience};
}
