import {game,city,scenario,towns,init,reset,chooseCity,owned,holders,stored,getPerson,itemData,category,counts,startTab,eligibility,options,canTake,fits,attribute,brief,short,effect,effectFull,attrSummary,battleStats,draft,apply,armyTitle,armyName,alternateArmies,switchError,roleOf,traitsFor,officers,treasures,relicRank} from './model.js'

import {branchOptions,branches,BRANCH_LEVEL} from '../../../../src/game/ArmyBranches.js'

const $=s=>document.querySelector(s)
const main=$('#screen'), modal=$('dialog')
const fmt=x=>typeof x==='number'?x.toLocaleString('en-US'):x
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const rank=['SSS','SS','S','A','B']
const tabs={store:'库存',army:'己方装备',prison:'俘虏携带'}
const filters=['全部','装备','果实','兵符']
const svg={
  city:'<path d="M2 19h20M4 19V11h16v8M2 11l4-3h12l4 3M5 7h14L12 3 5 7M8 7v1m8-1v1M10 19v-4a2 2 0 0 1 4 0v4"/>',
  book:'<path d="M2 5c4-1 7-1 10 1 3-2 6-2 10-1v14c-4-1-7-1-10 1-3-2-6-2-10-1zM12 6v14M6 9v5m12-5v5"/>',
  stage:'<path d="M3 5h18M3 12h18M3 19h18"/><path fill="#fbefd9" d="M7 3h3v4H7zm7 7h3v4h-3zm-9 7h3v4H5z"/>',
  back:'<path d="m9 5-7 7 7 7M2 12h13q6 0 6 6"/>',
  up:'<path d="m5 9 7 7 7-7"/>',
  close:'<path d="m5 5 14 14m0-14L5 19"/>',
  tick:'<path d="m3 12 6 6L21 5"/>',
  sword:'<path d="M5 19 19 5M9 19l-4-4m4-1L17 3h4v4L10 16M3 21l3-3"/>',
  box:'<path d="M3 10V6l3-2h12l3 2v14H3zM3 10h18m-11 0v4h4v-4M6 4v16M18 4v16"/>',
  flag:'<path d="M5 22V3m0 1h15l-4 5 4 5H5"/>',
  arrow:'<path d="M2 12h19m-7-7 7 7-7 7"/>'
}
function ico(key){return `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${svg[key]}</svg>`}
function art(n,person=false){
  const def=person?officers.get(n)?.face:treasures.get(n)
  if(!def)return ico(person?'flag':'box')
  const [sheet,k,id]=def,inset=person?.04:0,crop=1-inset*2
  const at=j=>(100*(j+inset)/(k-crop)).toFixed(3)+'%'
  return `<i class="pic ${sheet}" aria-hidden="true" style="background-size:${k*100/crop}% auto;background-position:${at(id%k)} ${at(Math.floor(id/k))}"></i>`
}
function face(g){return `<span class="face">${art(g.name,true)}<b class="t${g.tier}">${rank[g.tier]}</b></span>`}
function grade(i){let t=relicRank[i.name];return `<span class="quality q${t}">${t}</span>`}
function btn(action,label,cl='',extra=''){
  return `<button type="button" data-do="${esc(action)}" class="${cl}" ${extra}>${label}</button>`
}
const a11y=label=>'aria-label="'+esc(label.replace(/<[^>]+>/g,''))+'"'
const plaque=title=>'<span class="plate">'+title+'</span>'
const nameTag=g=>`<span class="name">${g.name}</span> <b class="lv">Lv.${g.level}</b> <span class="arms">${armyTitle(g)}</span>`
const avatarBtn=g=>btn('person:'+g.id,face(g),'avatar',a11y('查看'+g.name+'详情'))
const line=(a,b,c='')=>`<div class="row ${c}"><span>${a}</span><strong>${b}</strong></div>`
const txt=(t,c='')=>`<p class="${c}">${t}</p>`
const sub=t=>`<h3>${t}</h3>`
const note=t=>txt(t,'notice')
const warn=t=>txt(t,'warn')
function delta(a,b){
  if(a===b)return `<b class="unchanged">${fmt(a)} 不变</b>`
  return `<span class="delta">${fmt(a)} <b class="${b<a?'loss':'gain'}">→ ${fmt(b)} ${b<a?'↓':'↑'}</b></span>`
}
function stats(g){
  const info=attrSummary(g)
  return `<div class="stats">${['统率','武力','智力','忠诚'].map(k=>`<div>${k}<strong>${info[k]}</strong></div>`).join('')}</div>`
}
function empty(title,text,action=''){return `<div class="empty">${ico('box')}<strong>${title}</strong>${txt(text)}${action}</div>`}
const details=(label,body,open=false)=>`<details ${open?'open':''}><summary>${label}${ico('up')}</summary>${body}</details>`
let route,trail=[],popup,lock=false,toastId,audio,voice=true
function toast(msg){
  const el=$('#toast');el.textContent=msg
  clearTimeout(toastId)
  toastId=setTimeout(()=>el.textContent='',2900)
}
function sound(){
  if(!voice || !window.AudioContext)return
  try{
    audio ||= new AudioContext()
    const now=audio.currentTime
    for(const [i,hz] of [523,784].entries()){
      const osc=audio.createOscillator(),gain=audio.createGain(),start=now+.067*i
      osc.frequency.value=hz
      gain.gain.setValueAtTime(.0001,start)
      gain.gain.exponentialRampToValueAtTime(.024,start+.012)
      gain.gain.exponentialRampToValueAtTime(.0001,start+.26)
      osc.connect(gain).connect(audio.destination);osc.start(start);osc.stop(start+.27)
    }
  }catch{}
}
const vault=(tab=startTab(),filter='全部')=>({page:'vault',tab,filter})
const titles={vault:'府库',home:'人事',people:'选武将',person:'武将详情',gear:'推荐配装',book:'宝物簿',agenda:'各城可办',month:'月报',search:'访贤问宝',switch:'切换兵种'}
function remember(){
  if(!route)return
  route.y=$('.scroll')?.scrollTop||0
  route.unfolded=[...main.querySelectorAll('details')].map(x=>x.open)
}
function go(next,save=true){
  if(popup)closeSheet()
  if(save){remember();trail.push(route)}
  route=next
  render()
}
function root(next){
  closeSheet()
  trail=[]
  route=next;render()
}
function back(){
  if(popup)return closeSheet()
  if(route.page==='receipt')return finish()
  if(trail.length){
    route=trail.pop()
    if(route.cityId!=null)chooseCity(route.cityId)
    render()
  }else if(route.page!=='home')root({page:'home'})
  else root(vault())
}
function homeKey(){
  if(trail.length)return exitBtn()
  return btn('home',ico('back')+'返回人事','plate')
}
function exitBtn(text){
  const prev=trail.at(-1)
  return btn('back',ico('back')+(text||('返回'+(titles[prev?.page]||'人事'))),'plate')
}
function head(title,cls=''){
  return `<header class="leaf ${cls}"><h1 tabindex="-1">${title}</h1></header>`
}
function crest(title){
  return `<header class="crest"><h1 tabindex="-1">${title}</h1><div>${game.player} <i></i> ${game.state.year} 年 ${game.state.month} 月</div></header>`
}
function frame(top,body,foot,cls='',caption=''){
  return `<div class="page ${cls}">${top}<div class="scroll">${body}</div><footer>${caption?'<div class="summary">'+caption+'</div>':''}<div class="actions">${foot}</div></footer></div>`
}
function showSheet(title,html,buttons='',kind=''){
  if(!popup)popup={returnTo:document.activeElement}
  modal.className=kind
  modal.innerHTML=`<div class="sheet"><div class="sheetTop"><h2>${title}</h2>${btn('close',ico('close'),'close',a11y('关闭'))}</div><div class="sheetBody">${html}</div>${buttons?'<div class="sheetFoot">'+buttons+'</div>':''}</div>`
  modal.setAttribute('aria-label',title)
  if(!modal.open)modal.showModal()
  modal.querySelector('.close')?.focus({preventScroll:true})
}
function closeSheet(){
  if(!popup)return
  const trigger=popup.returnTo
  popup=null
  modal.close();modal.innerHTML=''
  if(trigger?.isConnected)trigger.focus({preventScroll:true})
}
function render(restore=true){
  const view=views[route.page]()
  main.innerHTML=view
  if(restore&&route.unfolded)main.querySelectorAll('details').forEach((d,i)=>{if(i<route.unfolded.length)d.open=route.unfolded[i]})
  const el=$('.scroll')
  el.scrollTop=restore?route.y||0:0
  let remembered=restore&&route.last&&Array.from(main.querySelectorAll('[data-do]')).find(e=>e.dataset.do===route.last&&!e.disabled)
  if(!remembered&&restore&&route.rowIndex>=0){
    const rows=el.querySelectorAll('.itemRow .choose,.piece .take:enabled')
    remembered=rows[Math.min(route.rowIndex,rows.length-1)]
  }
  const target=remembered||main.querySelector('h1')||el
  target.focus({preventScroll:true})
  if(remembered && el.contains(target)){
    const tr=target.getBoundingClientRect(), rect=el.getBoundingClientRect()
    if(tr.top<rect.top||tr.bottom>rect.bottom)target.scrollIntoView({block:'nearest'})
  }
}
function card(i,act,label,secondary='',summary=brief(i),read='detail'){
  const kind=category(i),suffix=kind==='兵符'?'一次性 · 不占装备格':kind==='果实'?'用后消耗':''
  return `<div class="itemRow">
   ${btn(read+':'+i.id,art(i.name)+'<span>详情</span>','inspect',a11y('查看'+i.name+'详情'))}
   ${btn(act+':'+i.id,`<span class="itemInfo"><span><strong>${i.name}</strong>${grade(i)}</span><span class="brief">${summary}</span>${suffix?'<small>'+suffix+'</small>':''}</span><span class="next">${plaque(label)}${secondary?'<small>'+secondary+'</small>':''}</span>`,'choose',a11y(i.name+' · '+label+(secondary?' · '+secondary:'')))}
  </div>`
}
function filterBar(keys,current,action){
  return `<div class="filters">${keys.map(k=>btn(action+':'+k,k,'',`aria-pressed="${k===current}"`)).join('')}</div>`
}
function vaultView(){
  const t=counts()
  const tab=route.tab
  const tabsHtml=`<div class="tabs">${Object.entries(tabs).map(([k,label])=>btn('tab:'+k,`<strong>${label}</strong><span>${t[k]} 件</span>`,'',`aria-pressed="${tab===k}"`)).join('')}</div>`
  const top=crest(city.name+'府库')+tabsHtml+(tab==='store'?filterBar(filters,route.filter,'filter'):'')
  let body=''
  if(tab==='store'){
    const rows=owned(city).filter(i=>route.filter==='全部'||category(i)===route.filter)
      .map(i=>({i,n:options(i).filter(x=>!x.reason).length}))
      .sort((a,b)=>Number(!a.n)-Number(!b.n))
    body=rows.map(({i,n})=>card(i,'pick',n?'选武将':'看条件',n?'<b>'+n+'</b> 人可用':'无人可用')).join('')
    if(!body)body=t.store?empty('暂无'+route.filter,'当前分类中没有物品。',btn('filter:全部','查看全部','plate')):
      empty('府库暂空','内政寻访有机会找到宝物。',t.prison?btn('tab:prison','查看俘虏携带','plate'):t.army?btn('tab:army','查看己方装备','plate'):btn('town','查看其他城池','plate'))
  }else{
    const gs=holders(city,tab)
    body=gs.map(holder).join('')||empty(tab==='prison'?'暂无俘虏携宝':'无人装备道具','本城没有可收回的装备。',btn('tab:store','查看库存','plate'))
  }
  return frame(top,body,homeKey()+btn('town',ico('city')+'换城','plate')+btn('scenes',ico('stage')+'切换场景','plate'),'vault')
}
function intro(g,tail='',active=true){
  return `<div class="personLine">${active?avatarBtn(g):face(g)}<div><div>${nameTag(g)}</div><small>${g.status==='captive'?'<b class="loss">俘虏</b>':roleOf(g)}　忠诚 ${g.loyalty}</small></div>${tail}</div>`
}
function holder(g){
  const lock=canTake(g),prison=g.status==='captive'
  return `<section class="holder">${intro(g,prison?'':btn('gear:'+g.id,'查看配装','plate compact'))}
    <div class="gearList">${g.equipment.map(i=>`<div class="piece">${btn('worn:'+g.id+':'+i.id,art(i.name)+`<span><strong>${i.name}</strong>${grade(i)}<small>${brief(i)}</small></span>`,'pieceInfo',a11y('查看'+i.name+'详情'))}
    ${btn('take:'+g.id+':'+i.id,'没收','plate compact take',a11y('没收'+g.name+'的'+i.name)+(lock?' disabled':''))}</div>`).join('')}</div>
   ${lock?txt(lock,'loss small'):''}</section>`
}
function itemSheet(i,ctx={}){
  const d=itemData(i),isSeal=d.armyType,usable=category(i)!=='装备'
  const knows=ctx.g||ctx.read||ctx.inspect
  let actions=''
  if(!knows){
    const has=options(i).some(o=>!o.reason)
    actions=btn((ctx.select||'pick')+':'+i.id,ctx.action||(has?'选武将':'看条件'),'plate wide')
  }else if(ctx.g&&!ctx.read){
    const g=ctx.g
    actions=g.status==='captive'?(canTake(g)?warn(canTake(g)):btn('take:'+g.id+':'+i.id,'核对没收','plate wide')):btn('gear:'+g.id,'查看配装','plate wide')
  }
  showSheet('宝物详情',`<div class="exhibit">${art(i.name)}<div><strong>${i.name}</strong>${grade(i)}<p>${isSeal?'一次性 · 不占装备格':usable?'用后消耗 · 不占装备格':'随身装备'}</p></div></div>`+
    note(effectFull(i))+(isSeal?txt('每次使用后兵符消失。转兵时仅退回不兼容的装备，保留各条进阶路线。'):'')+
    line('去向',ctx.location||city.name+' · '+(ctx.g?ctx.g.name+'随身':'府库'))+
    line('来历',i.origin||'暂无记录')+(i.recovered?line('收缴记录',i.recovered):''),actions)
}

function avatarSheet(g){
  const member=roleOf(g)
  const skills=traitsFor(g).map(t=>txt('<b>'+t.name+'</b>　'+t.text)).join('')
  const kit=g.equipment.map(i=>`<div class="kit">${art(i.name)}<span><strong>${i.name}</strong><small>${brief(i)}</small></span></div>`).join('')
  showSheet(g.name+' · '+member,intro(g,'',false)+stats(g)+(skills||'')+
    line('兵力 / 上限',fmt(g.troops)+' / '+fmt(game.maxTroops(g)))+
    (kit||txt('未装备道具','muted')),btn('close','返回','plate wide'))
}
function choiceInfo(g,i,replacing){
  const d=itemData(i),base=attrSummary(g)
  if(replacing)return g.equipment.map(i=>i.name).join('、')+' · 需替换'
  const after=attrSummary(draft(g,i,null).p)
  const parts=[]
  if(d.armyType){
    const type=armyName(d.armyType)
    parts.push(armyTitle(g)+' → '+type)
    if(type==='玄兵')parts.push('智力 '+base.智力+' / 90')
    if(type==='极兵')parts.push('武力 '+base.武力+' / 90')
  }else{
    for(const k of ['统率','武力','智力','带兵上限']){
      if(base[k]!==after[k])parts.push(k+ ' '+fmt(base[k])+' → '+fmt(after[k]))
    }
    if(!parts.length)parts.push(d.speed?'移动力 +'+d.speed:'可直接装备')
  }
  if(base.忠诚!==after.忠诚)parts.push('忠诚 '+base.忠诚+' → '+after.忠诚)
  return '<span class="changes">'+parts.map(part=>'<span>'+part.replace(/([\d,]+ → [\d,]+)/,'<span class="delta">$1</span>')+'</span>').join('')+'</span>'
}
function candidate(o,i){
  const {g,reason,replace}=o,d=itemData(i)
  const action=d.armyType?'预览转兵':d.type==='使用'?'看收益':replace.length?'看替换':'试装'
  const openSwitch=reason?.startsWith('已解锁')
  const info=reason||choiceInfo(g,i,replace.length)
  return `<div class="candidate ${reason?'blocked':''}">${avatarBtn(g)}
    ${btn((openSwitch?'drillpage:':'review:')+g.id,`<span class="who"><span>${nameTag(g)}</span><small>${info}</small></span>${!reason?plaque(action):openSwitch?plaque('去切换'):''}`,
      'candidateBtn',a11y(g.name+' · '+(reason||action))+(reason&&!openSwitch?' disabled':''))}</div>`
}
function selectedItem(i,extra=''){
  const type=category(i)
  return `<div class="selectedItem">${btn('inspect:'+i.id,art(i.name)+'<small>详情</small>','inspect',a11y('查看'+i.name+'详情'))}
   <div><div><strong>${i.name}</strong>${grade(i)}</div><small>${type==='装备'?brief(i).replace('<br>',' · '):type==='果实'?attribute(i)+' · 用后消耗':'一次性 · 不占装备格<br>'+brief(i)}</small></div>${extra}</div>`
}
function peopleView(){
  const i=stored(route.itemId),rows=options(i)
  const yes=rows.filter(o=>!o.reason),no=rows.filter(o=>o.reason)
  const top=head('选择受赏武将')+selectedItem(i,'<strong class="usable">'+yes.length+' 人可用</strong>')
  let body=yes.map(o=>candidate(o,i)).join('')
  if(!yes.length)body+=warn('本城暂无可用武将。'+(rows.length?'可查看下方原因。':'可先返回换城。'))
  if(no.length)body+=details(yes.length?'其余 '+no.length+' 人及原因':'查看 '+no.length+' 人及原因',no.map(o=>candidate(o,i)).join(''),!yes.length)
  return frame(top,body,exitBtn(),'people')
}
function personView(){
  const g=getPerson(route.personId)
  const skills=traitsFor(g).map(t=>txt('<b>'+t.name+'</b>　'+t.text)).join('')
  const types=alternateArmies(game.state,g)
  const kit=g.equipment.map(i=>btn('selfitem:'+i.id,art(i.name)+'<span>'+i.name+'<small>'+brief(i)+'</small></span>','pieceInfo')).join('')
  const buttons=types.map(t=>{
    const reason=switchError(game,g,t)
    return btn('switch:'+t,(reason?'暂不能切换':'切换为'+t)+(reason?'<small>'+reason+'</small>':''),'plate wide',reason?'disabled':'')
  }).join('')
  return frame(head('武将详情'),intro(g,'',false)+stats(g)+skills+
    sub('随身装备　'+g.equipment.length+'/2')+(kit||txt('未装备','muted'))+
    line('兵力 / 上限',fmt(g.troops)+' / '+fmt(game.maxTroops(g)))+
    (types.length?sub('已解锁兵种')+note('不消耗兵符，切回时恢复原进阶路线。')+buttons:''),
    exitBtn()+btn('gear:'+g.id,'推荐配装','plate'),'review person')
}
function gearView(){
  const g=getPerson(route.personId),list=fits(g)
  const rows=list.map((v,j)=>card(v.item,'fit',v.replace?'看替换':'试装',
    j===0&&v.score>0?'推荐':'',v.reason||brief(v.item),'fitdetail')).join('')
  return frame(head('推荐配装')+intro(g),
    note('随身装备　'+(g.equipment.map(k=>k.name).join('、')||'空')+'　'+g.equipment.length+'/2')+
    (rows||empty('暂无可试装装备',game.orderFor(g.id)?'本月已领命，下月可调整装备。':'本城目前没有合适的库存。')),
    exitBtn(),'gear')
}
const maskCount=mask=>mask.flat().filter(Boolean).length
function grid(mask,when){
  const cells=mask.flatMap((r,y)=>r.map((hit,x)=>x===3&&y===3?'<b>将</b>':hit?'<i></i>':'<span></span>'))
  return `<div><div class="mask" aria-label="${when}可攻击 ${maskCount(mask)} 格" role="img">${cells.join('')}</div>${when} · ${maskCount(mask)} 格</div>`
}
function ranges(a,b,force){
  const diff=(x,y)=>JSON.stringify(x)!==JSON.stringify(y)
  const pair=(x,y,title)=>sub(title)+'<div class="grids">'+grid(x,'当前')+ico('arrow')+grid(y,'预计')+'</div>'
  const same=!diff(a.stationary,a.moved)&&!diff(b.stationary,b.moved)
  let html=''
  if(force||diff(a.stationary,b.stationary))html+=pair(a.stationary,b.stationary,same?'平原普攻范围':'平原原地普攻范围')
  if(!same&&(force||diff(a.moved,b.moved)))html+=pair(a.moved,b.moved,'平原移动后普攻范围')
  return html?html+txt('「将」为自身，带点的格子可攻击。','legend'):''
}
function statComparison(g,p,drill){
  const a=battleStats(g),b=battleStats(p)
  const changed=Object.keys(a.data).filter(k=>a.data[k]!==b.data[k]&&a.data[k]!=null&&b.data[k]!=null)
  const score=k=>line(k,delta(a.data[k],b.data[k]))
  const prime=changed.filter(k=>!['物攻','谋攻','物防','谋防'].includes(k))
  const other=changed.filter(k=>!prime.includes(k))
  const secondary=other.map(score).join('')
  const direct=prime.map(score).join('')+(secondary&&changed.length>4?details('攻防变化',secondary):secondary)
  return (direct?sub('实战变化')+direct:'')+ranges(a.range,b.range,!!drill)
}
function swapLine(g,i,old,all){
  const ok=all.some(k=>old.id===k.id),selected=route.oldId===old.id
  const {p,lostSeal}=draft(g,i,old.id)
  const after=attrSummary(p)
  const change=Object.entries(attrSummary(g)).filter(([k,v])=>v!==after[k])
  const deltaLine=change.map(([k,v])=>'<span class="changeLine">'+k+' '+delta(v,after[k])+'</span>').join('')
  const downside=short[old.name]||effect(old)
  const main=selected?'✓ 将退库':route.oldId?'保留':'选这件'
  return btn('swap:'+old.id,`<span class="swapTitle">${art(old.name)}<span>${old.name}<b>${!ok?'须保留':main}</b></span></span>
    ${ok?`<span>${deltaLine||'基础属性不变'}</span>${downside?'<span class="loss">失去 · '+downside+'</span>':''}
    ${lostSeal&&!selected?'<span class="loss">换下后无法使用'+lostSeal.name+'</span>':''}`:'<span>只能更换原坐骑</span>'}`,'swapChoice',a11y('换下'+old.name)+' aria-pressed="'+selected+'" '+(!ok?'disabled':''))
}
function sourceItem(){
  const g=getPerson(route.personId)
  if(route.kind==='switch')return {name:route.target}
  if(route.kind==='take')return g.equipment.find(i=>i.id===route.itemId)
  return stored(route.itemId)
}
function drillBlock(plan){
  const list=items=>items.map(s=>s.name).join('、')
  const paths=branchOptions(plan.type).map(id=>{
    const path=branches[id]
    return txt('<b>'+path.name+' · '+path.title+'</b>　'+path.text)
  }).join('')
  return (plan.returned.length?warn('自动退回'+city.name+'府库　'+plan.returned.join('、')+'（新兵种不能装备）'):note('现有装备全部保留'))+
    (plan.canReturn?txt('可在武将详情免费切回已解锁的兵种，进阶路线保留。','muted'):warn('当前兵种来自旧版训练，切换后不能转回。'))+
    line('兵种',plan.before.title+' → '+plan.after.title)+
    (plan.lost.length?line('不再可用',list(plan.lost),'loss'):'')+(plan.gained.length?line('新习得',list(plan.gained),'gain'):'')+
    (plan.future.length?details('后续计谋',txt(plan.future.map(s=>s.level+' 级 '+s.name).join('　'))):'')+
    (paths?details(plan.type+'进阶路线 · '+BRANCH_LEVEL+' 级可选',paths):'')
}
function swapControls(g,swaps){
  return '<div class="swapControls">'+g.equipment.map(item=>{
    const valid=swaps.some(o=>o.id===item.id)
    const selected=route.oldId===item.id
    const label=!valid?'须保留':selected?'✓ 将退库':route.oldId?'保留':'选这件'
    return btn('quickSwap:'+item.id,'<b>'+item.name+'</b><small>'+label+'</small>','quick',
      a11y('对比换下'+item.name)+' aria-pressed="'+selected+'" '+(valid?'':'disabled'))
  }).join('')+'</div>'
}
function reviewView(){
  const i=sourceItem(),g=getPerson(route.personId)
  const isSwitch=route.kind==='switch',take=route.kind==='take'
  const type=isSwitch?'兵符':category(i)
  const swaps=route.kind==='give'?eligibility(g,i).replace:[]
  const old=swaps.find(o=>o.id===route.oldId)
  const seal=type==='兵符',fruit=type==='果实'
  const ready=!swaps.length||old
  const title=take?'确认没收':isSwitch?'切换兵种':seal?'使用兵符':fruit?'使用果实':swaps.length?'确认换装':'确认赏赐'
  const action=seal?(isSwitch?'切换为':'确认转为')+armyName(isSwitch?i.name:itemData(i).armyType):fruit?'确认使用':title
  const {p,drill,lostSeal}=ready?draft(g,i,route.oldId,route.kind):{}
  let introText='',risk='',body=''
  if(take){
    introText=i.name+'归入'+city.name+'府库'
    risk='忠诚 '+(g.loyalty===p.loyalty?'不变':g.loyalty+' → '+p.loyalty)
    body+=warn('没收后失去　'+effectFull(i))
  }else if(seal){
    introText=isSwitch?'免费切换':'消耗'+i.name+' 1 枚'
    risk=drill.returned.length?'退库　'+drill.returned.join('、'):isSwitch?'不耗兵符':'永久解锁'+drill.type
    if(!isSwitch){
      const key=drill.type==='玄兵'?'智力':drill.type==='极兵'?'武力':''
      body+=note((key?key+' '+attrSummary(g)[key]+'，已达到 90。':'')+'使用后永久解锁'+drill.type+'，本月不能再用新兵符。')
    }
    body+=drillBlock(drill)
  }else if(fruit){
    introText='消耗'+i.name+' 1 枚'
    risk='永久'+attribute(i)
    body+=note(effect(i))
  }else if(swaps.length){
    introText=old?old.name+'退回'+city.name+'，装上'+i.name:'请选择换下的装备'
    body+=sub('选择换下的装备')+'<div class="swaps">'+g.equipment.map(k=>swapLine(g,i,k,swaps)).join('')+'</div>'
    risk=old?(lostSeal?'暂不能使用库中的'+lostSeal.name:'忠诚不变'):''
    if(!old)body+=txt('先比较两件装备。选好后可查看攻防与射程变化。','muted')
  }else{
    introText='装上'+i.name
    risk='装备 '+g.equipment.length+'/2 → '+p.equipment.length+'/2'
    body+=note('放入空装备位，现有装备保留。')
  }
  if(ready){
    if(lostSeal&&take)body+=warn((itemData(lostSeal).armyType==='玄兵'?'智力':'武力')+'将低于 90，暂不能使用库中的'+lostSeal.name+'。')
    if(old&&effect(old)&&short[old.name]!==effect(old))body+=details('查看'+old.name+'原有效果',txt(effectFull(old)))
    if((old||take||seal)&&p.equipment.length)body+=sub('确认后的装备')+`<div class="kept">${p.equipment.map(k=>'<span>'+art(k.name)+k.name+'</span>').join('')}</div>`
    body+=statComparison(g,p,drill)
  }
  const top=head(title)+intro(g,swaps.length?swapControls(g,swaps):'')
  const object=isSwitch?'':`<div class="target ${take?'retire':''}">${art(i.name)}<div><strong>${i.name}</strong>${grade(i)}<small>${take?'当前装备':type==='装备'?effectFull(i):'一次性 · 不占装备格'}</small></div></div>`
  const tone=lostSeal||(take&&g.loyalty!==p.loyalty)?'cost':fruit||(!take&&!old&&!drill?.returned.length)?'bonus':''
  const caption=`<span>${g.name} · ${introText}</span>${risk?'<small class="'+tone+'">'+risk+'</small>':''}`
  return frame(top,object+body,exitBtn('返回修改')+btn('confirm',action,'plate primary',ready?'':'disabled'),'review check '+(take?'confiscate':''),caption)
}

function commit(){
  if(lock||route.page!=='review')return
  lock=true
  try{
    const i=sourceItem(),g=getPerson(route.personId),{kind,oldId}=route
    if(!i||!g)throw Error('道具或武将已变动，请返回重选')
    const {drill,removed}=draft(g,i,oldId,kind)
    const before=attrSummary(g)
    apply(g,i,oldId,kind)
    const after=attrSummary(g)
    const changes=Object.keys(before).filter(k=>before[k]!==after[k]).map(k=>line(k,delta(before[k],after[k]))).join('')
    let title,summary
    if(kind==='take'){
      title='已没收';summary=i.name+'已入'+city.name+'府库。'
    }else if(drill){
      title='已转为'+armyTitle(g)
      summary=(kind==='give'?i.name+'已消耗，永久解锁'+drill.type+'。':'已免费切换兵种。')+
        (removed.length?removed.map(k=>k.name).join('、')+'已退回'+city.name+'府库。':'装备未变动。')
    }else if(category(i)==='果实'){
      title='已使用'+i.name;summary='消耗 1 枚，永久'+attribute(i)+'。'
    }else{
      title=oldId?'已换装':'已赏赐'
      summary='已装备'+i.name+'。'+(oldId?removed[0].name+'已退回'+city.name+'府库。':'')
    }
    while(trail.length&&trail.at(-1).page==='people')trail.pop()
    const prev=trail.at(-1)
    if(prev?.page==='vault'&&prev.filter!=='全部'&&!owned(city).some(k=>category(k)===prev.filter))prev.filter='全部'
    go({page:'receipt',item:i,personId:g.id,kind,title,summary,changes,again:kind==='take'&&prev?.page==='vault'},false)
    sound()
  }catch(e){toast(e.message)}
  finally{lock=false}
}
function receiptView(){
  const {title,summary,kind,changes,item,personId,again}=route
  const g=getPerson(personId)
  const extra=again?btn('again',options(item).some(o=>!o.reason)?'继续分配':'看条件','plate primary'):''
  return frame(head(title),`<div class="celebrate">${face(g)}${kind==='switch'?'':art(item.name)}</div>
    <div class="result">${nameTag(g)}${g.status==='captive'?' · 俘虏':''}${txt(summary)}${changes||note('忠诚不变')}</div>`,
    btn('finish','完成',extra?'plate':'plate primary')+extra,'review receipt')
}
function finish(){
  if(!trail.length)return root(vault())
  route=trail.pop()
  if(route.cityId!=null)chooseCity(route.cityId)
  render()
}
function tile(id,label,body,more=''){
  return btn(id,`<span><strong>${label}</strong><small>${body}</small></span>${more?plaque(more):ico('arrow')}`,'tile')
}
function townsSheet(){
  showSheet('切换城池',towns.map(c=>{
    const t=counts(c)
    return tile('city:'+c.id,c.name+(c===city?' · 当前':''),'库存 '+t.store+' 件　己方装备 '+t.army+' 件　俘虏携带 '+t.prison+' 件')
  }).join(''))
}
function gallery(){
  showSheet('切换场景',
    txt('以下入口沿用本次分配结果。','muted')+
    '<div class="sceneGrid">'+[['home','人事'],['agenda','各城可办'],['month','月报赏赐'],['search','访贤问宝'],['officer','赵云配装'],['book','宝物簿']].map(([a,t])=>btn('demo:'+a,t,'plate')).join('')+'</div>'+
    sub('重新开始')+txt('选择下方示例会重置本次演示。原型与游戏存档相互独立。','muted')+
    [['start','江夏府库','15 件库存 · 14 名武将 · 俘虏携宝'],['seal','满装转兵','赵云带火药弹和三略，可用太玄兵符'],['busy','赵云已接令','试着分配火药弹，查看无法换装的原因'],['all','全道具试用','46 种道具 · 自由搭配'],['empty','空库','无库存、无随身装备']].map(([s,t,b])=>tile('start:'+s,t,b,s===scenario?'重置':'进入')).join('')+
    '<div class="sceneGrid">'+btn('typeSize',document.documentElement.classList.contains('large')?'恢复标准字':'大字预览','plate wide')+
    btn('sound',voice?'关闭提示音':'开启提示音','plate wide')+'</div>','','scenes')
}
function homeView(){
  const t=counts()
  const roster=city.generals.filter(g=>g.status==='active'&&g.owner===game.player)
  return frame(crest(city.name+' · 人事'),sub('道具管理')+
    tile('goto:store','本城府库','库存 '+t.store+' 件　可赏赐 '+t.ready+' 件','道具管理')+
    tile('goto:army','己方装备',t.army+' 件随身装备','查配装')+
    tile('goto:prison','俘虏携带',t.prison?'携带 '+t.prison+' 件':'暂无宝物','查持有人')+
    sub('武将名册')+roster.map(g=>intro(g,btn('officer:'+g.id,'看详情','plate compact'))).join(''),
    btn('town',ico('city')+'换城','plate')+btn('agenda','各城可办','plate')+btn('scenes','切换场景','plate'),'home')
}
function agendaView(){
  return frame(head('各城可办'),towns.map(c=>{
    const t=counts(c)
    return sub(c.name)+(t.ready?tile('remote:'+c.id+':store','可赏赐 '+t.ready+' 件','库存 '+t.store+' 件','去分配'):'')+
      (t.prison?tile('remote:'+c.id+':prison','俘虏携宝 '+t.prison+' 件','查看持有人与装备','去查看'):'')+
      (!t.ready&&!t.prison?txt('暂无可办理的宝物事项','muted'):'')
  }).join(''),exitBtn(),'context')
}
function bookRows(){
  const arr=[]
  for(const c of towns){
    for(const item of owned(c))arr.push({i:item,place:c.name+' · 府库',group:'库存'})
    for(const tab of ['army','prison'])for(const g of holders(c,tab)){
      for(const i of g.equipment)arr.push({i,place:c.name+' · '+g.name+(tab==='prison'?'（俘虏）':'随身'),group:tabs[tab]})
    }
  }
  for(const i of game.state.usedItems||[])if(i.owner===game.player)arr.push({i,place:i.date+' · '+i.place+' · '+i.recipient+'已使用',group:'已用'})
  return arr
}
function bookView(){
  const all=bookRows()
  const list=all.filter(x=>x.group===route.filter)
  return frame(head('宝物簿')+filterBar(['库存','己方装备','俘虏携带','已用'],route.filter,'filter'),
    txt('各城合计 '+list.length+' 件','muted')+(list.map(x=>card(x.i,'record','查详情','',x.place,'record')).join('')||empty('尚无记录','此处只列出已知宝物。')),exitBtn(),'context')
}
function monthView(){
  const g=city.generals.find(g=>g.name==='糜芳')||game.itemTargets(city,'give')[0]
  const available=game.grantOptions(city.id,g.id)
  return frame(head('月报赏赐')+intro(g),note('给'+g.name+'赏赐道具，可直接使用的物品如下。')+
    (available.map(i=>card(i,'monthpick',category(i)==='装备'?'试装':'看收益','',brief(i),'monthinfo')).join('')||empty('暂无合适道具','本城没有可直接赏赐给'+g.name+'的物品。')),
    exitBtn(),'gear')
}
function searchView(){
  const rows=owned(city)
  return frame(head('访贤问宝'),sub(city.name+' · 已知宝物')+
    (rows.map(i=>card(i,'pick',options(i).some(o=>!o.reason)?'选武将':'看条件')).join('')||
      empty('府库暂空','尚无本城宝物记录。')),exitBtn(),'context')
}
const views={vault:vaultView,people:peopleView,person:personView,gear:gearView,review:reviewView,receipt:receiptView,
  home:homeView,agenda:agendaView,month:monthView,search:searchView,book:bookView}
function setGroup(field,value){
  Object.assign(route,{[field]:value,y:0,unfolded:null,last:null,rowIndex:-1})
  if(field==='tab')route.filter='全部'
  render()
  const key=field+':'+value
  main.querySelector('[data-do="'+key+'"]')?.focus({preventScroll:true})
}
function visit(id){
  const input={page:id,cityId:city.id}
  if(id==='book')input.filter='库存'
  if(id==='officer'){
    route.cityId=city.id;remember();trail.push(route)
    chooseCity(towns[0].id)
    return go({page:'person',personId:city.generals.find(g=>g.name==='赵云').id},false)
  }
  go(input)
}
function handle(action){
  const [key,val,...rest]=action.split(':'),extra=rest.join(':'),id=action.slice(key.length+1)
  const review=(personId,itemId,kind='give')=>go({page:'review',kind,personId,itemId})
  const active=route.personId
  switch(key){
    case 'close':return closeSheet()
    case 'back':return back()
    case 'home':return root({page:'home'})
    case 'town':return townsSheet()
    case 'scenes':return gallery()
    case 'city':{
      const tab=route.tab
      chooseCity(val)
      return root(route.page==='home'?{page:'home'}:vault(tab||startTab()))
    }
    case 'demo':closeSheet();if(val==='home')return root({page:'home'});return visit(val)
    case 'start':reset(val);return root(vault())
    case 'typeSize':document.documentElement.classList.toggle('large');closeSheet();return
    case 'sound':voice=!voice;return gallery()
    case 'goto':return go(vault(val==='store'?startTab():val))
    case 'remote':
      route.cityId=city.id;remember();trail.push(route)
      chooseCity(val);return go(vault(extra),false)
    case 'agenda':return visit('agenda')
    case 'tab':return setGroup('tab',val)
    case 'filter':return setGroup('filter',val)
    case 'detail':return itemSheet(stored(id))
    case 'inspect':return itemSheet(stored(id),{inspect:true})
    case 'fitdetail':return itemSheet(stored(id),{select:'fit',action:'试装'})
    case 'monthinfo':return itemSheet(stored(id),{select:'monthpick',action:'核对赏赐'})
    case 'worn':return itemSheet(getPerson(val).equipment.find(k=>k.id===extra),{g:getPerson(val)})
    case 'selfitem':return itemSheet(getPerson(active).equipment.find(k=>k.id===id),{g:getPerson(active),read:true})
    case 'record':{
      const x=bookRows().find(x=>x.i.id===id)
      return itemSheet(x.i,{location:x.place,read:true})
    }
    case 'pick':return go({page:'people',itemId:id})
    case 'person':return avatarSheet(getPerson(val))
    case 'officer':case 'drillpage':return go({page:'person',personId:val})
    case 'gear':return go({page:'gear',personId:val})
    case 'switch':return go({page:'review',kind:'switch',personId:active,target:val})
    case 'fit':return review(active,id)
    case 'monthpick':return review((city.generals.find(g=>g.name==='糜芳')||game.itemTargets(city,'give')[0]).id,id)
    case 'take':return review(val,extra,'take')
    case 'review':return review(val,route.itemId)
    case 'quickSwap':case 'swap':
      remember();route.oldId=id;route.last=action;return render()
    case 'confirm':return commit()
    case 'finish':return finish()
    case 'again':{
      const itemId=route.item.id
      trail.pop()
      const source=vault('store');source.last='pick:'+itemId
      trail.push(source);return go({page:'people',itemId},false)
    }
  }
}
function click(e){
  const b=e.target.closest('button[data-do]')
  if(!b || b.disabled || lock || (popup&&!modal.contains(b)))return
  // Touch tap counts can carry over to a different button on the receipt.
  if(route.page==='receipt'&&e.pointerType==='mouse'&&e.detail>1)return
  if(main.contains(b)&&route){
    route.last=b.dataset.do
    const row=b.closest('.itemRow,.piece')
    route.rowIndex=row?[...main.querySelectorAll('.itemRow,.piece')].indexOf(row):-1
  }
  try{handle(b.dataset.do)}catch(err){console.error(err);toast('请返回重新选择。'+err.message)}
}
document.addEventListener('click',click)
modal.addEventListener('cancel',e=>{e.preventDefault();closeSheet()})
modal.addEventListener('click',e=>{if(e.target===modal)closeSheet()})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!popup&&route){e.preventDefault();back()}
  if(e.repeat&&e.key==='Enter')e.preventDefault()
})
function trapBack(){
  if(location.hash!=='#vault')history.pushState(null,'','#vault')
}
window.addEventListener('popstate',()=>{
  if(!route||(!popup&&!trail.length&&route.page==='home'))return
  back();trapBack()
})
window.bayeBack=()=>{back();return true}
init().then(()=>{root(vault());trapBack()}).catch(e=>{
  console.error(e);main.textContent='原型未能加载。'+e.message
})
