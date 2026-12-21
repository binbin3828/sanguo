// Device preferences are intentionally separate from a campaign and its RNG.
const key='sanguo-baye2-presentation';
export const defaults=Object.freeze({quality:'full',pace:'normal',music:45,sound:100,intro:true});

// Scale only new frames so switching speed never rewinds a march or a hit.
export function playbackClock(rate, start = performance.now()) {
  let last = start, elapsed = 0;
  return now => {
    const next = Math.max(last, now);
    elapsed += (next - last) * (rate ? rate() : 1);
    last = next;
    return elapsed;
  };
}

export function retreatReadingTime(line,fast){
  const duration=Math.min(4000,Math.max(2050,770+Array.from(line).length*101));
  return fast?Math.max(1400,Math.round(duration*.62)):duration;
}

// Keep short moves legible. Long manual paths settle in at most 720 ms.
export function marchStepDuration(steps,{forced=false,replay=false,brisk=false,pace='normal'}={}){
  const extra=Math.max(0,steps-2);
  const ms=forced?110:brisk?Math.max(58,82-6*extra):
    replay?Math.max(103,147-6*extra):Math.min(165,720/steps);
  return pace==='skip'?0:pace==='fast'?ms/2:ms;
}
export function normalizePresentation(value){
  const level=k=>Number.isInteger(value?.[k])&&value[k]>=0&&value[k]<=100?value[k]:defaults[k];
  return {quality:value?.quality==='light'?'light':'full',
    pace:['normal','fast','skip'].includes(value?.pace)?value.pace:'normal',
    music:level('music'),sound:level('sound'),intro:value?.intro!==false};
}
let saved;
try{saved=JSON.parse(globalThis.localStorage?.getItem(key));}catch{/* Session defaults. */}
export const presentation=normalizePresentation(saved);
function apply(){
  if(globalThis.document?.documentElement){
    const data=document.documentElement.dataset;
    data.quality=presentation.quality;
    data.pace=presentation.pace;
  }
}
apply();
export function setPresentation(changes){
  Object.assign(presentation,normalizePresentation({...presentation,...changes}));
  apply();
  try{
    localStorage.setItem(key,JSON.stringify(presentation));
    return true;
  }catch{return false;}
}
