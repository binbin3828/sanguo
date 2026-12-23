import {courtOffer,titleOf} from '../game/Saga.js';

const date=n=>Math.floor((n-1)/12)+'年'+((n-1)%12+1)+'月';
const portrait=(name,art)=>`<span class="sg-face">${art({name})}</span>`;

export function rulerPortrait(game,safe,art){
  const name=game.player,face=art({name});
  const ruler=game.ownedCities().flatMap(c=>game.generals(c.id)).find(g=>g.name===name);
  const moving=!ruler&&game.orders.find(o=>!o.resolved&&o.traveler?.owner===name&&o.traveler.name===name)?.traveler;
  if(!ruler&&!moving)return `<span class="play-ruler-avatar">${face}</span>`;
  const officer=ruler||moving;
  return `<button class="play-ruler-avatar" data-action="view-ruler" data-id="${safe(officer.id)}" data-city="${officer.cityId}"
    aria-label="查看${safe(name)}的武将详情" aria-haspopup="dialog">${face}</button>`;
}

export function courtDialog(game,safe,art){
  const offer=courtOffer(game);
  if(!offer)return '';
  const {city,count,title,action,mark,cost,penalty,loyalty}=offer;
  const imperial=mark==='emperor';
  return `<dialog data-mark="${mark}" data-city="${city.id}" class="sg-court" aria-labelledby="sg-title" aria-describedby="sg-decree">
    <header>${portrait(game.player,art)}<div><small>${safe(game.player)} · 领有 ${count} 城</small><h2 id="sg-title">${title}</h2></div></header>
    <section>
      <p id="sg-decree">${imperial?'群臣奉上玉玺，请大王登坛即位，昭告天下。':'诸将联名上表，请主公受印为王，以安民心。'}</p>
      <dl><div><dt>${safe(city.name)}府库</dt><dd>${city.money.toLocaleString('zh-CN')} → ${(city.money-cost).toLocaleString('zh-CN')} 金</dd></div>
        <div><dt>典礼开支</dt><dd>−${cost} 金</dd></div>
        <div><dt>各城民忠</dt><dd>+${loyalty}</dd></div>
        <div class="sg-risk"><dt>未缔约诸侯关系</dt><dd>−${penalty}</dd></div></dl>
      <p class="sg-risk">诸侯可能合兵来讨。</p>
      <small>暂缓不扣金，三个月后若仍符合条件再议。</small>
    </section>
    <footer><button type="button" data-action="defer-court" autofocus>暂缓</button>
      <button type="button" class="button primary" data-action="accept-court">${action}</button></footer>
  </dialog>`;
}

export function journal(book,safe,art){
  if(!book?.events.length)return '';
  return `<details class="sg-history"><summary>人物纪事 · ${book.events.length} 事</summary>
    <ol class="sg-journal">${book.events.map(e=>`<li>
      ${e.names[0]?portrait(e.names[0],art):''}
      <div><small>${date(e.date)}${e.place?' · '+safe(e.place):''}</small>
      <h3>${safe(e.title)}</h3><p>${safe(e.text)}</p></div></li>`).join('')}</ol></details>`;
}

export function sagaEnding(summary,safe,art){
  const b=summary.saga;
  if(!b)return '';
  const stats=summary.totals||{},service=summary.officers.filter(o=>o.career);
  const honors=[['冲锋','damage','伤敌'],['济军','healed','救治'],['治政','deeds','办事'],['守土','defenseWins','守城得胜']];
  const lines=honors.flatMap(([title,key,verb])=>{
    const o=service.reduce((best,c)=>c.career[key]>(best?.career[key]||0)?c:best,null);
    if(!o)return [];
    return [`<button data-action="officer-career" data-id="${safe(o.id)}">${portrait(o.name,art)}
      <span><small>${title} · ${safe(o.name)}</small><strong>${verb} ${o.career[key]}</strong></span></button>`];
  }).join('');
  const title=stats.diplomacyCities>=(stats.attackWins||0)&&stats.diplomacyCities?'四方归附':
    stats.jointWins>=3?'诸军会师':summary.founder!==summary.player?'薪火相传':b.rank===2?'帝业中兴':b.rank===1?'王业既成':'山河归一';
  const last=b.events.find(e=>e.mark&&e.kind==='chapter');
  return `<section class="sg-epilogue"><h2>${title}</h2><p>${safe(summary.player)} · ${titleOf(summary)}
    ${last?'回望'+date(last.date)+'，'+safe(last.title)+'。':''}</p>
    ${lines?`<div>${lines}</div>`:''}
    ${journal(b,safe,art)}</section>`;
}
