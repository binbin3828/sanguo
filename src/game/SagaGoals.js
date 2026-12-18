export const tales=[
  ['pass','关山两骑','赵云','马超','汉中旧道画在绢上，到了山口却分成两笔。赵云说上路能望远，马超说下路好走马。两人各执一端，忽然都笑了。',
    '山上举旗，谷中应声。两路兵也能走成一路。','咱们换条路各走一遍，再来补这张图。'],
  ['seal','半枚虎符','曹丕','曹仁','曹仁送来半枚旧符。断口早已磨圆，曹丕试着合了几次，才听见轻轻一响。',
    '两军相近时，便以这一声为信。','请将军把旧日守城的得失，一条条讲给我听。'],
  ['tide','潮痕','陆逊','朱桓','朱桓拿竹竿量过水深，把新刻痕指给陆逊看。同是这条河，昨夜还能走船的地方，今早已经露出沙脊。',
    '你看水，我看岸。涨落之间，两边都要有人接应。','日出日落各记一笔，咱们合成一册潮簿。'],
  ['fire','隔山的火','孟获','祝融夫人','山雨才歇，隔山的火光忽明忽暗。孟获以为柴湿了，祝融夫人却认出那是报平安的老规矩。',
    '我也点一堆火。隔着山，总要有个回音。','你教我认火号，我教你辨山路。'],
  ['crossing','渡口的灯','刘备','关羽','渡头最后一条船还没回来。刘备提灯走到水边，关羽接过灯，问明日还要不要分开走。',
    '把两军的灯号合在一处。隔着夜雾，也认得兄长。','把沿途的渡口画下来。下一回，谁带队都能找到归路。'],
  ['grain','一袋种粟','曹操','夏侯惇','帐前放着一袋种粟。夏侯惇摊开两卷简牍，一卷记着运粮的路，一卷写着沿途的田。',
    '押粮队与先军约定旗号，彼此照看。','田里几时下种，营中几时开仓，咱们一道算明白。'],
  ['strings','弦上知音','孙策','周瑜','孙策在案上敲出一段鼓点。周瑜听了一遍，笑道，伯符，你这里多敲了一声。',
    '多出的这一声，便是请你接应。','待我重奏一遍，明日你我换个位置试试。'],
  ['book','灯下开卷','孙权','吕蒙','吕蒙带着一卷书来见孙权。简上写的是十年前的旧仗，他却在旁边画了今日的江岸。',
    '书里那套水陆相应的法子，明日便试。','不妨各批一遍，到月底再对读。'],
  ['fan','扇背留白','诸葛亮','姜维','姜维把行军图交回去。诸葛亮翻到背面，问他，若是前队突然停下，后队如何得知？',
    '请先生看我在阵前如何应变。','容我另画一路，明晚请先生指正。'],
  ['gate','长夜巡城','张辽','李典','张辽巡至角楼，见李典仍未下值。两人以往各走一边，今日却同时停在这段缺口前。',
    '往日的话先放下。听到鼓声，我便来援。','城防簿不必各写一份了，咱们对着看。'],
  ['shield','两面旧盾','典韦','许褚','许褚把两面旧盾并在一处。典韦看着盾沿的凹痕，伸手挪了半尺，缝隙恰好合拢。',
    '明日就照这个间隔走。','把换位的步子记下来，回营一同操练。'],
  ['banner','并旗','颜良','文丑','营前两面旗叫风吹缠了。文丑正要解，颜良却说，远远看去，倒像一面大旗。',
    '两军同进同退，就用这面旗。','我来排阵，你挑破绽，下月换你。']
].map(([key,title,a,b,scene,field,study])=>({key,title,names:[a,b],scene,field,study}));

export const paths={field:'临阵相援',study:'同城研习'};

export function vowOptions(s,followers){
  const result=[];
  for(const tale of tales){
    const vow=s.saga?.vows?.find(v=>v.key===tale.key);
    const pair=tale.names.map((name,i)=>followers.find(g=>g.name===name&&(!vow||vow.ids[i]===g.id)));
    if(!vow&&!pair.every(Boolean))continue;
    result.push({tale,vow,pair,together:!!(pair[0]&&pair[1]&&pair[0].cityId===pair[1].cityId)});
  }
  return result;
}

export function studyPartners(game,city){
  const s=game.state,ids=new Set();
  if(city.owner!==s.player||s.practice||s.artPractice)return ids;
  for(const v of s.saga?.vows||[]){
    if(v.path==='study'&&v.ids.every(id=>city.generals.some(g=>g.id===id&&g.status==='active'&&
      g.owner===s.player&&!game.onExpedition(id))))v.ids.forEach(id=>ids.add(id));
  }
  return ids;
}

export function aidPartners(s,battle,log){
  if(!battle.bondRules||s.practice||s.artPractice||battle.practice)return;
  for(const v of s.saga?.vows||[]){
    if(v.path!=='field')continue;
    const pair=v.ids.map(id=>battle.units.find(u=>u.personId===id&&u.side==='player'&&u.troops>0&&
      !u.status?.rout&&!u.status?.stone&&!u.status?.confusion));
    const [a,b]=pair;
    if(!a||!b||Math.abs(a.x-b.x)+Math.abs(a.y-b.y)>2)continue;
    for(const u of pair)if(u.mp<u.maxMp){
      const gain=Math.min(2,u.maxMp-u.mp);
      u.mp+=gain;
      log('临阵相援 · '+u.name+'恢复 '+gain+' 点计谋点。');
    }
  }
}

// Cumulative career counters survive transfers and succession. Wins use one
// officer's record so a single victory with ten participants still counts once.
const opening=[
  ['安民立足','deeds',4],['整军待战','damage',600],['水陆筹谋','tactics',3],
  ['练兵备战','damage',800],['群英初试','deeds',5],['平乱安民','deeds',6],
  ['官渡争锋','damage',1000],['山道用兵','tactics',4],['北伐筹谋','tactics',5]
];
export function stageView(s){
  const claims=s.saga?.claims||[],index=claims.length;
  if(index>=3)return null;
  const first=opening[s.scenarioId]||opening[0];
  const [title,key,target]=[first,first[1]==='damage'?['安抚郡县','deeds',12]:['沙场破敌','damage',1600],
    ['百战成名','wins',3]][index];
  const value=Object.values(s.chronicle?.officers||{}).reduce((total,o)=>{
    const n=o.career?.[key]||0;
    return key==='wins'?Math.max(total,n):total+n;
  },0);
  const label={deeds:'全军办成政务或差事',damage:'全军造成兵力损失',tactics:'全军成功施计',wins:'任一武将获胜场次'}[key];
  return {title,index,label,value,target,money:60+40*index,food:180+120*index};
}

export function validGoals(book,date,officers){
  const {vows=[],claims=[]}=book;
  if(book.notifiedStage!==undefined&&![0,1,2].includes(book.notifiedStage))return false;
  if(!Array.isArray(vows)||vows.length>tales.length||!Array.isArray(claims)||claims.length>3)return false;
  const seen=new Set();
  for(const v of vows){
    const tale=tales.find(t=>t.key===v?.key);
    if(!tale||seen.has(v.key)||!Object.hasOwn(paths,v.path)||!date(v.date)||!Array.isArray(v.ids)||
      v.ids.length!==2||v.ids[0]===v.ids[1]||!v.ids.every((id,i)=>typeof id==='string'&&id.length>0&&
      (!officers||officers[id]?.name===tale.names[i])))return false;
    seen.add(v.key);
  }
  return claims.every((c,i)=>c&&c.index===i&&date(c.date)&&(!i||claims[i-1].date<c.date)&&
    ['money','food'].includes(c.choice)&&typeof c.city==='string'&&c.city.length>0&&c.city.length<=64);
}
