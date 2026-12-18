import {archiveRecords,ARCHIVE_KEY,VICTORY_KEY} from './CampaignChronicle.js';
import {SLOT_KEY,checkpointKey,digest,parseImport} from './SaveStore.js?v=20261212-chronicle';

export const galleryKey='sanguo-baye2-gallery-v1';
const manual=[1,2,3].map(SLOT_KEY),auto=[0,1].map(checkpointKey);
const all=[...manual,...auto,galleryKey,ARCHIVE_KEY,VICTORY_KEY];
const format='sanguo-baye2-backup';
export const backupLimit=16*1024*1024;
const snapshot=()=>all.map(key=>localStorage.getItem(key));
const unique=items=>[...new Set(items)];
function check(ok){if(!ok)throw Error('完整备份损坏或版本不兼容。');}
function gallery(raw){
  const g=raw===null?{people:[],items:[]}:JSON.parse(raw);
  for(const list of [g?.people,g?.items])check(Array.isArray(list)&&list.length<=2000&&
    list.every(s=>typeof s==='string'&&s.length>0&&s.length<=64));
  return g;
}
function archive(raw){
  if(raw===null)return [];
  const list=JSON.parse(raw),records=archiveRecords(list);
  check(Array.isArray(list)&&records.length===list.length&&unique(records.map(r=>r.id)).length===list.length);
  for(const r of records)check(Number.isInteger(r.scenarioId)&&r.scenarioId>=0&&r.scenarioId<=8&&
    typeof r.player==='string'&&r.knownLeads.every(l=>typeof l?.name==='string'&&typeof l.city==='string'));
  return records;
}
function checkEntry(raw){
  const value=JSON.parse(raw);
  if(value?.integrity!==undefined)check(digest(value.savedAt,JSON.stringify(value.state))===value.integrity);
  const {state}=parseImport(raw);
  check(!state.practice&&!state.artPractice);
  return state;
}

// Keep raw slot strings so old envelopes and checkpoint hashes round-trip.
export function exportBackup(){
  const data=snapshot();
  let skipped=0;
  for(let i=0;i<5;i++)if(data[i]!==null){
    try{checkEntry(data[i]);}catch{data[i]=null;skipped++;}
  }
  gallery(data[5]);archive(data[6]);
  if(data.every(raw=>raw===null))throw Error('暂无可备份的战局或收藏。');
  const savedAt=Date.now();
  const text=JSON.stringify({format,version:1,savedAt,data,checksum:digest(savedAt,JSON.stringify(data))});
  if(new TextEncoder().encode(text).length>backupLimit)throw Error('备份过大，请分别导出战局。');
  return {text,skipped};
}

export function previewBackup(text){
  const {format:kind,version,savedAt,data,checksum}=JSON.parse(text)??{};
  check(kind===format&&version===1&&Number.isSafeInteger(savedAt)&&savedAt>0&&
    Array.isArray(data)&&data.length===all.length&&data.every(v=>v===null||typeof v==='string')&&
    checksum===digest(savedAt,JSON.stringify(data))&&[null,'1'].includes(data[7]));
  const current=snapshot(),writes=new Map(),entries=[];
  function add(i,raw,conflict=false){
    if(raw!==current[i])writes.set(i,{raw,conflict});
  }
  // An automatic pair belongs to one timeline. Never splice two histories
  // from different devices or replace a more recent local slot silently.
  const hasAuto=current.slice(3,5).some(v=>v!==null);
  for(let i=0;i<5;i++){
    if(data[i]===null)continue;
    const state=checkEntry(data[i]);
    const conflict=i<3?current[i]!==null&&current[i]!==data[i]:hasAuto;
    let previous='';
    if(i<3&&conflict){
      try{
        const old=checkEntry(current[i]);
        previous=old.player+' · '+old.year+' 年 '+old.month+' 月';
      }catch{previous='无法读取';}
    }
    entries.push({i,previous,player:state.player,year:state.year,month:state.month,conflict,same:current[i]===data[i]});
    add(i,data[i],conflict);
  }
  const source=gallery(data[5]),local=gallery(current[5]);
  const people=unique([...local.people,...source.people]),items=unique([...local.items,...source.items]);
  const addedPeople=people.length-local.people.length,addedItems=items.length-local.items.length;
  if(addedPeople||addedItems){
    const merged=JSON.stringify({people,items});
    gallery(merged);add(5,merged);
  }
  const owned=archive(current[6]),ids=new Set(owned.map(r=>r.id));
  const added=archive(data[6]).filter(r=>!ids.has(r.id));
  if(added.length)add(6,JSON.stringify([...added,...owned]));
  if(data[7]==='1')add(7,'1');
  return {entries,savedAt,addedPeople,addedItems,addedRecords:added.length,
    restore(selected=[]){
      const changes=[...writes].filter(([i,w])=>!w.conflict||(i<3&&selected.includes(i)));
      if(!changes.length)throw Error('没有需要写入的新进度。');
      if(snapshot().some((v,i)=>v!==current[i]))throw Error('本机存档已变化，请重新选择备份。');
      // Shrinking writes go first so a full store can still accept a smaller
      // replacement. Undo in reverse order on quota or read-back failure.
      const size=([i,w])=>w.raw.length-(current[i]?.length||0);
      const applied=[];
      try{
        for(const [i,w] of changes.sort((a,b)=>size(a)-size(b))){
          localStorage.setItem(all[i],w.raw);
          applied.push(i);
          check(localStorage.getItem(all[i])===w.raw);
        }
      }catch(error){
        for(const i of applied.reverse()){
          if(current[i]===null)localStorage.removeItem(all[i]);
          else localStorage.setItem(all[i],current[i]);
        }
        throw error;
      }
    }};
}
