import { cityScene } from './cityScenes.js';
import { battleRegion } from '../../game/BattleRegions.js';

// Local practice selector. Opening a battle always creates a new model.
export function battleGallery(app,names) {
  const groups=[
    ['北地','西凉 北平 襄平 安定 晋阳 平原 南皮 北海 天水 河内'],
    ['中原','长安 邺 濮阳 徐州 洛阳 许昌 小沛 下邳 宛城 寿春'],
    ['巴蜀','汉中 梓潼 成都 棉竹 云南 巴郡'],
    ['荆楚','襄阳 江夏 武陵 长沙 零陵 桂阳'],
    ['江东','建业 吴 庐江 会稽 柴桑 豫章']
  ];
  const card=name=>{
    const scene=cityScene({scene:'city-scroll-v1',cityName:name});
    const {width,height}=battleRegion(name);
    return `<a href="?battleMap=${encodeURIComponent(name)}">
      <img loading="lazy" src="src/assets/jade/battle/previews/${scene?.id??26}.webp" alt="">
      <span><strong>${name}</strong><small>${width} × ${height}</small></span>
      <em>${scene?.title??'汉水雄城'}</em></a>`;
  };
  app.innerHTML=`<main class="battle-gallery">
    <header><a href="./">返回首页</a><h1>天下战图</h1><p>${names.length} 座城池 · 选择战场演练</p></header>
    <nav>${groups.map(([region],i)=>`<a href="#district-${i}">${region}</a>`).join('')}</nav>
    ${groups.map(([region,list],i)=>`<section id="district-${i}"><h2>${region}</h2>
    <div>${list.split(' ').map(card).join('')}</div></section>`).join('')}
  </main>`;
}
