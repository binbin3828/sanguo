// Device preferences are intentionally separate from a campaign and its RNG.
const key='sanguo-baye2-presentation';
export const defaults=Object.freeze({quality:'full',pace:'normal',music:45,sound:100,intro:true});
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
