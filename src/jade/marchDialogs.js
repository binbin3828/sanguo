import {amountSlider, applyPreset, readAmount} from './provisions.js';

const fmt=n=>n.toLocaleString('zh-CN');
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

function openMarchDialog(root,title,subtitle,content,actions) {
  const sheet=document.createElement('dialog');
  sheet.className='march-dialog';
  sheet.setAttribute('aria-labelledby','march-dialog-title');
  sheet.innerHTML=`<header class="task-head"><div class="task-banner">
      <h2 id="march-dialog-title">${title}</h2><small>${safe(subtitle)}</small>
    </div></header>
    <div class="march-dialog-body">${content}</div>
    <footer class="strategy-sheet-actions task-actions">${actions}</footer>`;
  root.querySelector('.jade-campaign').append(sheet);
  sheet.addEventListener('click',event=>{
    if(event.target===sheet || event.target.closest('[data-dismiss]'))sheet.close();
  });
  sheet.addEventListener('close',()=>sheet.remove(),{once:true});
  sheet.showModal();
  return sheet;
}

// Editing supplies never touches the order until the player accepts the draft.
// Native cancel (Escape or Android back) discards the local copy.
export function editMarchSupplies(root,game,order,planFor,accept) {
  const city=game.city(order.cityId),target=game.city(order.targetId);
  const draft={...order};
  const plan=planFor(game,draft);
  const recommended=draft.foodManual?planFor(game,{...draft,foodManual:false}).food:plan.food;
  const subtitle=city.name+'出征'+target.name+' · '+(order.selectedIds.length?fmt(plan.troops)+' 兵':'按推荐阵容估算');
  const hint=(key,label)=>`<span data-usage="${key}"></span><span>${safe(city.name)}余${label} <b data-left="${key}"></b></span>`;
  const sheet=openMarchDialog(root,'出征辎重',subtitle,
    amountSlider('cargo','food','军粮',plan.food,{min:Math.min(1,city.food),max:city.food,recommended,hint:hint('food','粮')})+
    amountSlider('cargo','money','金钱',plan.money,{max:city.money,recommended:0,reset:'不带',hint:hint('money','钱')})+
    '<p class="provision-warning" aria-live="polite"></p>',
    '<button class="ink-key" data-dismiss>取消</button><button class="button primary" data-apply>确定配给</button>');
  const confirm=sheet.querySelector('[data-apply]');
  function update(current){
    const rounds=current.review?.rounds ?? (current.need?Math.floor(current.food/current.need):0);
    sheet.querySelector('[data-usage=food]').textContent=target.owner ?
      (current.review?.joined?'合军约可用 ':'约可用 ')+rounds+' 回合' : '进驻后用于守城';
    sheet.querySelector('[data-usage=money]').textContent=current.money?'战败也会留在目标城':'可作新城经费';
    sheet.querySelector('[data-left=food]').textContent=fmt(city.food-current.food);
    sheet.querySelector('[data-left=money]').textContent=fmt(city.money-current.money);
    sheet.querySelector('.provision-warning').textContent=current.reason || current.warning || '';
    confirm.disabled=!!current.reason;
  }
  sheet.addEventListener('input',event=>{
    const input=event.target;
    if(!input.matches('[data-battle-cargo]'))return;
    const key=input.dataset.battleCargo;
    draft[key]=readAmount(input);
    if(key==='food')draft.foodManual=draft.food!==recommended;
    update(planFor(game,draft));
  });
  sheet.addEventListener('click',event=>{
    const preset=event.target.closest('[data-preset]');
    if(preset){
      event.stopPropagation();
      applyPreset(preset);
    }
    if(event.target===confirm){
      const current=planFor(game,draft);
      if(current.reason)return;
      sheet.close();
      accept({food:current.food,foodManual:!!draft.foodManual,money:current.money});
    }
  });
  update(plan);
}

export function reviewMarch(root,game,order,plan) {
  const city=game.city(order.cityId),target=game.city(order.targetId);
  const names=order.selectedIds.map(id=>city.generals.find(person=>person.id===id)?.name);
  const details=[['主帅',names[0]],['出征将士',names.length+' 将 · '+fmt(plan.troops)+' 兵'],
    ['军粮',fmt(plan.food)],['金钱',fmt(plan.money)],['作战方式',order.delegate?'委派快算':'亲自指挥']];
  if(order.invited)details.push(['邀军合围',order.invited]);
  const sheet=openMarchDialog(root,'核对军令',city.name+' 出征 '+target.name+' · 月底开战',
    `<dl>${details.map(([label,value])=>`<div><dt>${label}</dt><dd>${safe(value)}</dd></div>`).join('')}</dl>
    <p>${safe(plan.preview)}</p><p class="provision-warning">${safe(plan.warning||'')}</p>`,
    '<button class="ink-key" data-dismiss>返回选将</button><button class="button primary" data-action="submit-order" disabled>下达军令</button>');
  // The second tap of a double-tap on 核对军令 must not dispatch the order.
  const submit=sheet.querySelector('[data-action=submit-order]');
  setTimeout(()=>{if(sheet.open)submit.disabled=false;},400);
}
