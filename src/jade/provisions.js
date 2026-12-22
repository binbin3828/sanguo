import {ledgerMark} from './commandBar.js';

const fmt = n=>n.toLocaleString('zh-CN');
const safe = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

// Keep ordinary amounts within easy reach while retaining the entire save range.
const high = [6000,7000,8000,9000,10000,12500,15000,20000,25000,30000,40000,50000,
  65000,80000,100000,150000,200000,300000,400000,500000,650000,800000,900000,999999];
const steps = size=>Array.from({length:101},(_,i)=>i*size);
const stores = {
  targetFood:[...steps(50),...high],
  reserveFood:[...steps(10),1100,1200,1300,1400,1500,1600,1700,1800,1900,2000,
    2250,2500,2750,3000,3500,4000,4500,5000,...high]
};

export function grainScale(key,original) {
  const amounts=stores[key];
  // Include a legacy typed value as a fixed stop throughout the current drag.
  return amounts.includes(original)?amounts:[...amounts,original].sort((a,b)=>a-b);
}

function reading(key,value) {
  if(!value && stores[key])return key==='targetFood'?'只补口粮':'仅留口粮';
  return fmt(value);
}
const fill = (pos,min,max)=>max>min ? (pos-min)*100/(max-min)+'%' : '0%';

export function amountSlider(kind,key,title,value,{max,min=0,recommended,reset='推荐',hint=''}={}) {
  const scale=kind==='grain'?grainScale(key,value):null;
  const pos=scale?scale.indexOf(value):value;
  const last=scale?scale.length-1:max;
  const disabled=last<=min;
  const id=(kind==='cargo'?'expedition':kind)+'-'+key;
  const data={grain:'grain-limit',cargo:'battle-cargo',transport:'economy-input'}[kind];
  const preset={grain:'grain-preset',cargo:'battle-cargo-preset',transport:'economy-max'}[kind];
  const text=reading(key,value);
  const label=safe(title);
  const button=(restore,name)=>`<button type="button" class="ink-key" data-action="${preset}" data-id="${restore?'reset-':''}${key}"
    data-preset="${restore?'reset':'max'}" aria-label="${label}${restore?reset==='推荐'?'恢复推荐值':reset:'设为最大值'}"
    ${restore?(value===recommended?'hidden':''):'aria-pressed="'+(pos===last)+'"'} ${disabled?'disabled':''}>${name}</button>`;
  return `<div class="provision" data-recommended="${recommended??''}">
    <div class="provision-line">
      <label for="${id}">${ledgerMark(title==='军粮'?'粮草':title)}${label}</label>
      <b data-${kind==='transport'?'economy':kind}-value="${key}">${text}</b>
      ${recommended==null?'':button(true,reset)}${button(false,'最大')}
    </div>
    <input class="provision-slider" type="range" id="${id}" data-${data}="${key}" data-original="${value}"
      min="${min}" max="${last}" step="1" value="${pos}" style="--fill:${fill(pos,min,last)}"
      aria-valuetext="${text}" ${disabled?'disabled':''}>
    ${hint?`<div class="provision-hint">${hint}</div>`:''}
  </div>`;
}

// Updating only the readout keeps the native range in control of a touch or keyboard drag.
export function readAmount(input) {
  const {grainLimit,battleCargo,economyInput,original}=input.dataset;
  const key=grainLimit || battleCargo || economyInput;
  const box=input.closest('.provision');
  const pos=input.valueAsNumber;
  const value=grainLimit?grainScale(key,Number(original))[pos]:pos;
  const text=reading(key,value);
  input.style.setProperty('--fill',fill(pos,Number(input.min),Number(input.max)));
  input.setAttribute('aria-valuetext',text);
  box.querySelector('.provision-line b').textContent=text;
  const reset=box.querySelector('[data-preset="reset"]');
  if(reset)reset.hidden=value===Number(box.dataset.recommended);
  box.querySelector('[data-preset="max"]').setAttribute('aria-pressed',pos===Number(input.max));
  return value;
}

export function applyPreset(button) {
  const box=button.closest('.provision'), input=box.querySelector('input');
  if(button.dataset.preset==='reset'){
    const amount=Number(box.dataset.recommended);
    input.value=input.dataset.grainLimit?grainScale(input.dataset.grainLimit,Number(input.dataset.original)).indexOf(amount):amount;
    input.focus({preventScroll:true});
  }else input.value=input.max;
  input.dispatchEvent(new Event('input',{bubbles:true}));
}
