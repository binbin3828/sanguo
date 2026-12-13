// The route belongs to one live lead. No reward is created independently of its item.
export const legends = {
  方天画戟: {
    title:'辕门旧影', rumor:'老卒守着残破的辕门。他说，营中埋着一杆旧戟，旁边还有未归乡的袍泽。',
    swift:'循辙掘戟', pledge:'立碑祭故', reward:'loyalty',
    ending:'石碑上刻下了故人的名字。老卒把方天画戟交给我，说他也能回家了。'
  },
  青龙刀: {
    title:'寒月龙吟', rumor:'江水退了，船工在旧渡口听见如龙低吟的刀鸣。岸边的石阶却已坍了半截。',
    swift:'乘舟探水', pledge:'重修渡口', reward:'commerce',
    ending:'渡口又能通船了。船工喊我去看新砌的石阶，青龙刀正卧在阶下。'
  },
  倚天剑: {
    title:'青锋照壁', rumor:'一方古拓印着宝剑的纹路。城中剑师愿带路，只是那座旧宅的院墙年久失修。',
    swift:'循拓访剑', pledge:'修缮旧宅', reward:'disaster',
    ending:'老宅风雨无虞了。工匠从照壁后捧出倚天剑，那纹路和古拓分毫不差。'
  },
  孙子兵法: {
    title:'竹简遗篇', rumor:'学舍散落的残简里竟有孙武的批注。先生怕兵书一走，孩子们再无书可读。',
    swift:'寻回原卷', pledge:'留抄授学', reward:'loyalty',
    ending:'听着孩子们齐声诵读新抄的竹简，先生这才把孙子兵法原卷托付给我。'
  },
  鬼谷子: {
    title:'云谷问道', rumor:'山路尽头有位隐者，藏着一卷纵横之书。入谷的樵夫正发愁山雨冲断了栈道。',
    swift:'攀崖访隐', pledge:'修复栈道', reward:'disaster',
    ending:'栈道修好那天，隐者亲自下山。他只留下一卷鬼谷子，说路通了，道也通了。'
  },
  赤兔: {
    title:'赤霞逐日', rumor:'落日时分，牧童常见一匹赤马越过河滩。近来草场缺水，群马都散入了山林。',
    swift:'逐霞寻马', pledge:'疏渠引水', reward:'farming',
    ending:'清水引进草场，马群自己回来了。领头的那匹赤兔，果真像团流火。'
  },
  绝影: {
    title:'夜渡无痕', rumor:'夜半有骏马沿驿道疾驰，快得连影子都追不上。驿卒说桥断后便少有人来了。',
    swift:'沿途追踪', pledge:'修通驿桥', reward:'commerce',
    ending:'新桥通了。驿卒骑着绝影赶来报信，蹄声刚起，人已到了眼前。'
  },
  诸葛连弩: {
    title:'巧匠遗作', rumor:'散落的木牍把我们引向水磨坊。老匠人守着一件遗作，惦念的却是停了许久的水车。',
    swift:'登门访匠', pledge:'重开水磨', reward:'farming',
    ending:'水车重新转动，老匠人这才笑了。他交给我的木匣里，藏着诸葛连弩。'
  },
  白羽扇: {
    title:'羽落茅庐', rumor:'守庐人说，每逢清风过竹，案头的白羽扇便微微摆动。屋外还有几户无家可归的乡亲。',
    swift:'入庐拜访', pledge:'安置流民', reward:'loyalty',
    ending:'乡亲们都有了住处。守庐人送来白羽扇，说心里装着百姓的人，才配执这把扇。'
  }
};

const benefits={
  loyalty:['民忠',6,()=>100], disaster:['防灾',6,()=>100],
  farming:['农业',60,c=>c.farmingLimit], commerce:['商业',60,c=>c.commerceLimit]
};

export function legendOf(lead) {
  return lead?.kind==='treasure' && Object.hasOwn(legends,lead.name) ? legends[lead.name] : null;
}

export function rewardFor(city,story) {
  const key=story.reward;
  const [label,value,cap]=benefits[key];
  return {key,label,value:Math.max(0,Math.min(value,cap(city)-city[key]))};
}

export function legendRoute(city,lead,request) {
  const story=legendOf(lead);
  if (!story) return;
  if (lead.route) return lead.route;
  if (request) return request;
  const reward=rewardFor(city,story);
  return reward.value && (city[reward.key]<50 || reward.key==='farming' && city.famine) ? 'pledge' : 'swift';
}

export function validateRoute(lead,route) {
  if (route===undefined) return;
  if (!legendOf(lead) || !['pledge','swift'].includes(route) || lead.route && lead.route!==route)
    throw Error('神器追查路线无效或已选定');
}

export function concludeLegend(city,lead,item,result) {
  const story=legendOf(lead);
  if(!story) return;
  const route=lead.route;
  let bonus='';
  if(route==='pledge') {
    const {key,label,value}=rewardFor(city,story);
    city[key]+=value;
    if(value) result.detail.metrics=[{label,value:'+'+value}];
    bonus='，'+label+(value?' +'+value:'已满');
  }
  item.origin+=' · '+story.title+' · '+story[route];
  result.detail.dialogue=route==='pledge'?story.ending:story.title+'一事终于有了着落。'+item.name+'已送入'+city.name+'府库。';
  result.detail.label='寻得神器';
  result.detail.nextStep=story.title+' · '+story[route]+bonus;
  result.detail.summary=result.text=story.title+' · '+story[route]+'，'+item.name+'已入'+city.name+'库'+bonus+'。';
}
