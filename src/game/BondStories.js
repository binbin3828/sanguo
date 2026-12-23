// One episode per pair and bond. Saves contain the episode key and the first
// encounter, never a copy of the dialogue or a reference to the current roster.
const episodes = [
  ['sandals','peach','旧履','刘备','关羽',
    '云长，靴底开了口，且把这双换上。','兄长还随身带着针线？','从前靠这门手艺养家。如今替自家兄弟缝一双鞋，倒生疏了。'],
  ['spring','peach','桃花酒','张飞','刘备',
    '大哥，方才风里有股桃花香，你可闻见了？','怕是你惦着树下埋的那坛酒了。','嘿，酒倒罢了。那日咱们三个坐着，直说到天明。'],
  ['lamp','peach','留一盏灯','关羽','张飞',
    '翼德，昨夜帐外那盏灯，是你留的？','二哥看书不肯睡，俺怕你熬坏了眼睛。','今夜早些收卷。你也莫再守到三更了。'],
  ['shadow','tigers','认得马蹄','关羽','张飞',
    '背后来得好快。','二哥连头也不回，就知道是俺？','这马蹄声，从涿郡听到今日，错不了。'],
  ['flag','tigers','望旗','赵云','关羽',
    '人马撞在一处，唯独那一面旗始终看得清。','子龙只管向前。旗在，我便在。','好！这一路，云就放心交给君侯了。'],
  ['snow','tigers','西凉雪','马超','关羽',
    '君侯这一身青袍，隔着烟尘都看得分明。','孟起这匹马，倒像挟着西凉的雪来了。','待天下太平，请君侯去看一回真雪！'],
  ['bow','tigers','弦外有声','黄忠','关羽',
    '君侯可听见老夫的弓弦了？','听见了。方才身边的儿郎们，个个都挺直了腰。','那就好。老夫这把弓，今日还唱得响！'],
  ['laugh','tigers','笑声','张飞','赵云',
    '子龙，老远便听见有人叫好，可是你？','是跟着将军的那群新兵。方才还攥得满手是汗。','哈哈！那俺可得再给他们长长胆子！'],
  ['race','tigers','并辔','马超','张飞',
    '翼德，方才你我谁先到的？','这阵尘土遮了眼，算你快半步！','我瞧得清楚。咱们的马头，齐得像比过尺。'],
  ['beard','tigers','白须','张飞','黄忠',
    '老将军，胡子都叫风吹乱了，还笑什么？','笑你嗓门虽响，脚下可没甩开老夫。','好！回营俺替你斟酒，满满一大碗！'],
  ['bridge','tigers','故乡月','赵云','马超',
    '孟起，方才听你喊军令，还是一口乡音。','离家越远，越舍不得改。子龙呢？','偶尔梦里，还听见常山乡亲唤我的小名。'],
  ['years','tigers','少年意气','黄忠','赵云',
    '子龙，老夫年轻时，也爱这样一马当先。','将军今日不也在我身旁？','说得好！倒是老夫自己，先把年岁记在心上了。'],
  ['wind','tigers','一阵风','马超','黄忠',
    '老将军，我一催马，便听你在身边笑。','想起当年在荆州见过的一阵急风。','今日便借这阵风，送将军再行一程！'],
  ['chess','phoenix','局外一子','庞统','诸葛亮',
    '孔明，你那盘棋，我偷偷挪了一子。','难怪我推了半夜，总多出一条生路。','哈哈，算你知我。此局赢了，酒钱归你。'],
  ['strings','jade','曲有误','周瑜','孙策',
    '伯符，方才鼓点快了一拍。','公瑾，千军万马里，你还顾得上听这个？','你的鼓声，我自少年时便听惯了。'],
  ['bread','guards','半张饼','许褚','典韦',
    '你又替俺挡了一回。回营分你半张饼。','上回也说半张，到手只剩个边。','这回你先掰，俺闭眼！'],
  ['tracks','hebei','两行蹄印','颜良','文丑',
    '方才隔着人海，只看见你那顶盔缨。','我也瞧见你了。还记得初次一同跑马么？','一左一右，到头来又在一处。'],
  ['song','qiao','江南谣','大乔','小乔',
    '听见了么？是母亲当年哼的那支曲子。','听见了。鼓声这样响，竟也盖不住。','莫怕。只要有一个人记得调子，另一个便能跟上。'],
  ['cord','guan','系甲','关平','关羽',
    '父亲，肩上那根甲绦又松了。','你小时候，连这结都解不开。','如今孩儿能替父亲系上，也能替父亲守住身旁了。'],
  ['map','mentor','图上一线','姜维','诸葛亮',
    '先生，这幅图上的墨线，怎么到了山口便断了？','我画到这里，正想听听伯约要往何处去。','那便请先生把笔借我。余下这段，维来画。'],
  ['dust','xiahou','半个马身','夏侯渊','夏侯惇',
    '元让，今日怎肯让了我半个马身？','你打小便跑得快。我在后头，才好看着你。','那便说定了，回营的路上换我等你。'],
  ['home','south','山歌','祝融夫人','孟获',
    '大王，怎么把咱们山里的歌唱跑了调？','方才人声太杂，怕你听不见，只好扯开嗓门。','听见啦。下回你唱头一句，我来接。'],
  ['watch','hefei','换更','张辽','乐进',
    '文谦，你这班岗早该换了。','你在城头还没下来，我怎好先去歇息？','那就一同守到天明。热粥我已叫人备下了。'],
  ['letter','hefei','未寄的信','李典','张辽',
    '文远，方才那封信，且还给我吧。','不是说好托我送回你家中？','如今你我都在，守完这一程，我自己送。'],
  ['rain','hefei','城头听雨','乐进','李典',
    '曼成，城楼漏雨，你倒选了个好地方。','这里望得见你的旗。我一抬头，心里就有底了。','那我便叫人把旗再升高些。']
];

export const stories = episodes.map(([key,bond,title,first,second,...lines])=>({
  key,bond,title,names:[first,second],lines
}));
const byKey = new Map(stories.map(e=>[e.key,e]));
export const storyFor = key=>byKey.get(key);

export function validMemories(memories,name){
  if(memories===undefined)return true;
  if(!Array.isArray(memories) || memories.length>stories.length || new Set(memories.map(m=>m?.key)).size!==memories.length)return false;
  return memories.every(m=>{
    const story=storyFor(m?.key);
    return story && (!name || story.names.includes(name)) && typeof m.city==='string' && m.city.length<=24 &&
      Number.isSafeInteger(m.when) && m.when>=0 && Number.isSafeInteger(m.turn) &&
      (story.bond==='mentor'?m.turn===0:m.turn>0 && m.turn<=30);
  });
}

function remember(state,bond,a,b,city,turn){
  const story=stories.find(e=>e.bond===bond && e.names.includes(a.name) && e.names.includes(b.name));
  if(!story || a.name===b.name)return;
  const records=[a,b].map(u=>state.chronicle.officers[u.personId??u.id]);
  if(records.some((o,i)=>o?.name!==[a,b][i].name || !state.cities.some(c=>c.generals.some(g=>g.id===o.id && g.owner===state.player && g.status==='active')) ||
    o.memories?.some(m=>m.key===story.key)))return;
  const {year,month}=state.pendingMonth||state;
  const memory={key:story.key,city,turn,when:year*12+month-1};
  for(const o of records)(o.memories??=[]).unshift({...memory});
  return memory;
}

// No listeners on forecasts, simulated enemy turns, practice or rival-only wars.
export function battleStoryRecorder(state){
  const b=state.battle;
  if(!state.chronicle || state.practice || !b || b.rival)return;
  return (id,u,p)=>{
    if(u?.side!=='player'||p?.side!=='player'||u.personId==null||p.personId==null)return;
    const city=state.cities.find(c=>c.id===b.toId);
    if(!city)return;
    const event=remember(state,id,u,p,city.name,b.turn);
    if(event)(b.newStories??=[]).push(event);
  };
}

export function tuitionStory(state,teacher,student,city){
  if(!state.chronicle || state.practice || !state.pendingMonth)return;
  const event=remember(state,'mentor',teacher,student,city.name,0);
  if(event)state.pendingMonth.events.push({type:'tuition',memory:event,text:city.name+' · 诸葛亮授业，姜维额外获得 6 点经验。'});
}

export function storyShots(memory){
  const episode=storyFor(memory.key);
  return episode.lines.map((line,i)=>({
    speaker:episode.names[i%2],line,place:memory.city,kind:episode.title,story:true,
    type:memory.turn?'battle':'search',
    result:i!==episode.lines.length-1?'':memory.turn?'初次配合 · 第 '+memory.turn+' 回合':'诸葛亮授业 · 姜维额外获得 6 点经验'
  }));
}
