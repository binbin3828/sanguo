// Branches are offered only for known, serving officers. Their costs and
// effects always belong to the actual city where the party is assembled.
export const localChapters=[
  ['yellow','太平乡里',['张角','张宝','张梁'],'张梁收起兵符，张宝扶来病者。张角把草药分作三包，一包留给方才放下兵器的官军。'],
  ['harvest','青梅煮酒',['曹操','刘备'],'风起雷动。刘备拾起掉落的筷子，曹操没有追问，只把酒盏又往他那边推了推。'],
  ['camp','屯田议',['曹操','荀彧'],'荀彧摊开一本荒田册。曹操截下一段麦秆当筹，问道，若留一半人种地，明年能养多少军？'],
  ['river','江东双璧',['孙策','周瑜'],'孙策将半边宅院让给了周瑜。夜里两人隔墙说起军务，索性拆去一段墙，搭起沙盘。'],
  ['bows','草船借箭',['诸葛亮','周瑜'],'一排草船拖着水痕靠岸。周瑜拔下一支箭，摸了摸湿透的尾羽，叫人赶紧架火烘干。'],
  ['hefei','合肥点兵',['张辽','乐进','李典'],'李典把旧怨留在城门内。乐进接过守城军令，张辽出门前回首，只见城头三面旗都竖了起来。'],
  ['north','北伐遗计',['诸葛亮','姜维'],'灯花落在图上，姜维伸手去拂。诸葛亮却提笔在那黑点画了一座粮站。'],
  ['hebei','河北双雄',['颜良','文丑'],'帐外两匹马踏乱了雪。颜良与文丑各挑了条路，约定谁先回来，谁便替另一个温酒。'],
  ['guard','辕门夜值',['典韦','许褚'],'两人都坚持自己先守。最后典韦把披风往许褚肩上一扔，说天亮前换班，莫叫火灭了。'],
  ['dawn','江东初政',['孙权','鲁肃'],'鲁肃把灯芯剪短，铺开一张沿江舆图。孙权越看越近，到天明时，两人的衣袖上全是墨。']
];
export function localStories(game){
  const s=game.state,posts=new Map();
  for(const c of game.ownedCities())for(const g of c.generals)
    if(g.owner===game.player&&g.status==='active'&&!game.onExpedition(g.id))posts.set(g.name,c);
  return localChapters.flatMap(([key,title,names,story])=>{
    const seat=posts.get(names[0]);
    if(!names.every(name=>posts.has(name))&&!s.saga?.marks[key])return [];
    const together=seat&&names.every(n=>posts.get(n)===seat);
    const why=!together?'须同驻一城。':seat.food<60?'驻城须有 60 粮。':'';
    return [{key,title,names,name:names[0],story,seat,done:!!s.saga?.marks[key],why,
      rule:names.join('、')+'同驻一城，支出 60 粮，城中民忠 +3，诸将忠诚各 +3。',action:'共议'}];
  });
}
