// A whole row is tappable. Only the track captures a horizontal drag.
export function officeSwitch({key,label,checked,action='realm-option',value,hint='',disabled=false,heading=false,compact=false}) {
  return `<button type="button" role="switch" aria-checked="${checked}" class="office-row${compact?' office-compact':''}${heading?' office-heading':''}"
    data-action="${action}" data-key="${key}" data-id="${value ?? (checked?'no':'yes')}" ${disabled?'disabled':''}>
    <span class="office-label">${label}${hint?`<small>${hint}</small>`:''}</span>
    <span class="office-track" aria-hidden="true"><span>${checked?'开':'关'}</span><i></i></span>
  </button>`;
}

export function bindOfficeSwitches(root) {
  let drag, suppressClick=false;
  root.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    suppressClick=false;
    const track=e.target.closest('.office-track');
    if(!track || track.closest('button').disabled)return;
    const button=track.closest('button');
    const on=button.getAttribute('aria-checked')==='true';
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,button,track,on};
    button.setPointerCapture(e.pointerId);
  });
  root.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x;
    if(!drag.moved && Math.abs(dx)<6)return;
    drag.moved=true;
    const travel=drag.track.clientWidth-drag.track.querySelector('i').offsetWidth-2*drag.track.querySelector('i').offsetLeft;
    const position=Math.max(0,Math.min(travel,(drag.on?travel:0)+dx));
    drag.track.style.setProperty('--slide',position+'px');
  });
  root.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    const {button,track,x,y,moved,on}=drag;
    drag=null;
    const dx=e.clientX-x,dy=e.clientY-y;
    if(!moved && Math.abs(dx)<6 && Math.abs(dy)<8)return;
    suppressClick=true;
    if(Math.abs(dx)>Math.abs(dy) && (on?dx<=-10:dx>=10))button.click();
    track.style.removeProperty('--slide');
  });
  root.addEventListener('lostpointercapture',e=>{
    if(drag?.id!==e.pointerId)return;
    drag.track.style.removeProperty('--slide');
    drag=null;
  });
  root.addEventListener('click',e=>{
    if(!suppressClick || !e.detail)return;
    suppressClick=false;
    e.preventDefault();
    e.stopImmediatePropagation();
  },true);
}

// The command sheet is re-rendered on every change. Continue from the last
// thumb position instead of animating every switch when the sheet opens.
export function finishOfficeSwitch(root,previous) {
  const button=root.querySelector(`.office-row[data-key="${previous.dataset.key}"]`);
  if(!button)return;
  button.focus({preventScroll:true});
  if(previous.getAttribute('aria-checked')===button.getAttribute('aria-checked') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.quality==='light')return;
  const thumb=button.querySelector('.office-track i');
  const start=previous.querySelector('.office-track').style.getPropertyValue('--slide');
  const on=button.getAttribute('aria-checked')==='true';
  const offset=on?'0px':getComputedStyle(thumb).getPropertyValue('--travel');
  thumb.animate([{transform:`translateX(${start||offset})`},{transform:getComputedStyle(thumb).transform}],
    {duration:170,easing:'cubic-bezier(.2,.7,.2,1)'});
  if(on && button.dataset.key==='enabled')root.querySelector('.policy-grid')?.animate(
    [{opacity:.4,transform:'translateY(-5px)'},{opacity:1,transform:'none'}],{duration:170});
}
