import {masteryOf,potentialOf} from './Cultivation.js';
import {validateStudies} from './OfficerStudy.js';
import {activeBranch, usesStraightCharge, validateBranches} from './ArmyBranches.js';
import {hasRelic} from './Relics.js';
import { validateDrill } from './ArmyTraining.js';
import { validateFields, validateResolve } from './BattleArts.js';
import { validateRivalBattle } from './RivalBattle.js';
import { defenseLimit } from './AlliedArmies.js';
import { validateLedger } from './TreasureLedger.js';
import { validateRoute } from './RelicStories.js';
import { validateDiscovery, directions } from './Discovery.js';
import { validateRecovery, monthIndex } from './Recovery.js';
import { GameModel } from './GameModel.js?v=20261212-chronicle';
import { treasureRumour } from './TreasureClues.js';
import { MAX_MISSED_ACTIONS, MAX_BATTLE_GENERALS } from './BattleCore.js?v=20261204-troop-only';
import { CITY_POSITIONS } from './MapData.js';

const cityNames=Object.keys(CITY_POSITIONS);
export const SLOT_KEY = slot => `sanguo-baye2-save-slot-${slot}`;
export const SAVE_SLOT_COUNT = 3;
const FORMAT = 'sanguo-baye2-save';

function checkSlot(slot) {
  if (!Number.isInteger(slot) || slot < 1 || slot > SAVE_SLOT_COUNT) throw new Error('存档位置无效');
}

const nonnegative = n => Number.isSafeInteger(n) && n >= 0;

function validateBattle(state, ids, people) {
  const b = state.battle;
  if (!b) return;
  const {width,height,tiles,objective} = b.map;
  const inside = p => nonnegative(p?.x) && nonnegative(p?.y) && p.x<width && p.y<height;
  if (!ids.has(b.fromId) || !ids.has(b.toId) || b.fromId===b.toId ||
      !['attack','defend'].includes(b.mode) || !inside(objective) || !Number.isInteger(width) ||
      !Number.isInteger(height) || tiles.length!==height || tiles.some(row=>!Array.isArray(row)||row.length!==width) ||
      !nonnegative(b.turn) || b.turn<1 || b.turn>b.turnLimit || !nonnegative(b.rngState) || b.rngState>0xffffffff ||
      !nonnegative(b.supplies.player) || !nonnegative(b.supplies.enemy) || !b.units.length) throw Error('战场进度损坏');
  validateFields(b);
  const roster=new Map(state.cities.flatMap(c=>c.generals.map(g=>[g.id,g])));
  const units = new Set(), cells = new Set(), deployed = new Set();
  for (const unit of b.units) {
    if (!inside(unit) || typeof unit.id!=='string' || units.has(unit.id) ||
        !['player','enemy'].includes(unit.side) || !nonnegative(unit.troops) || !nonnegative(unit.initialTroops) ||
        !nonnegative(unit.mp) || !nonnegative(unit.maxMp) || unit.mp>unit.maxMp ||
        unit.personId!=null && (!people.has(unit.personId) || deployed.has(unit.personId))) throw Error('战场武将损坏');
    if (unit.missedActions !== undefined && (b.buildRules !== 1 ||
        !Number.isInteger(unit.missedActions) || unit.missedActions < 1 || unit.missedActions > MAX_MISSED_ACTIONS))
      throw Error('战场行动记录损坏');
    validateResolve(unit);
    const person=roster.get(unit.personId);
    if(b.bondRules && unit.personId!=null && person?.name!==unit.name)throw Error('战场羁绊人物不符');
    if(unit.studies!==undefined || unit.mastery!==masteryOf(person) || unit.potential!==potentialOf(person) ||
       unit.potential!==undefined && unit.level!==person.level)throw Error('战场修习记录损坏');
    if(unit.branches!==undefined || unit.branch!==(person && activeBranch(person)) ||
       unit.branch && unit.branch!==activeBranch(unit))
      throw Error('战场兵种进阶损坏');
    if (unit.chargeDir !== undefined && (!usesStraightCharge(unit) ||
      (unit.branch !== 'lancer' && !hasRelic(person,'爪黄飞电')) || !unit.moved ||
      !Number.isInteger(unit.moveDistance) || unit.moveDistance < 2 || unit.moveDistance > 7 ||
      ![-2,-1,1,2].includes(unit.chargeDir))) throw Error('战场冲锋记录损坏');
    if (unit.shadowUsed !== undefined && (unit.shadowUsed !== true || !hasRelic(unit,'绝影') || !hasRelic(person,'绝影'))) {
      throw Error('战场绝影记录损坏');
    }
    units.add(unit.id);
    deployed.add(unit.personId);
    if (unit.troops && !unit.status?.rout) {
      const cell=unit.y*width+unit.x;
      if (cells.has(cell)) throw Error('战场站位重叠');
      cells.add(cell);
    }
  }
  if (b.deployment) {
    const selected=b.deployment.selectedIds;
    const defenders=state.cities.find(c=>c.id===b.toId).generals;
    if (selected.length>defenseLimit(b) || new Set(selected).size!==selected.length ||
        selected.some(id=>!defenders.some(p=>p.id===id && p.owner===state.player && p.status==='active' && p.troops>0))) {
      throw Error('守城编成损坏');
    }
  }
}

function normalizeState(snapshot) {
  if (snapshot?.ruleset !== 'baye2') throw new Error('仅支持三国霸业 2.0 存档');
  if (snapshot.practice || snapshot.artPractice) throw Error('演练不能导入正式战局');
  if (snapshot.battle && !snapshot.battle.map) throw Error('战场地形丢失');
  let state;
  try { state = GameModel.restore(snapshot).state; }
  catch { throw new Error('存档内容损坏或版本不兼容'); }
  if (typeof state.player !== 'string' || !state.player ||
      !Number.isInteger(state.scenarioId) || state.scenarioId < 0 || state.scenarioId > 8 ||
      !Number.isInteger(state.year) || !Number.isInteger(state.month) || state.month < 1 || state.month > 12 ||
      state.cities.length !== 38 || !Array.isArray(state.orders) || !Array.isArray(state.reports)) {
    throw new Error('存档内容不完整');
  }
  const ids = new Set(), names = new Set(), personIds = new Set(), itemIds = new Set();
  if (!Array.isArray(state.goods) || typeof state.itemSystemInitialized !== 'boolean' || state.goods.some(good => typeof good.name !== 'string' || !good.name || !['装备', '使用'].includes(good.type))) throw new Error('道具数据损坏');
  const goodNames = new Set(state.goods.map(good => good.name));
  const validItem = item => {
    if (!item || typeof item.id !== 'string' || !item.id || itemIds.has(item.id) || !goodNames.has(item.name)) throw new Error('道具归属数据损坏');
    itemIds.add(item.id);
  };
  for (const city of state.cities) {
    if (!Number.isInteger(city.id) || city.id < 0 || city.id >= 38 || ids.has(city.id) || names.has(city.name) || cityNames[city.id]!==city.name ||
        !Array.isArray(city.generals) || !Number.isFinite(city.troops) || city.troops < 0 ||
        !Number.isFinite(city.money) || !Number.isFinite(city.food) || !Array.isArray(city.items)) throw new Error('城池数据损坏');
    if(city.cityRules!==undefined || city.specialtyEffects!==undefined || city.fieldOrigin!==undefined)
      throw Error('城略必须由所在城市决定');
    if (city.domesticDelegation !== undefined && typeof city.domesticDelegation?.enabled !== 'boolean') throw new Error('政令托管设置损坏');
    validateRecovery(city,state);
    const validMonth=n=>Number.isInteger(n) && n>0 && n<=monthIndex(state);
    if(city.lastGrantMonth!==undefined && !validMonth(city.lastGrantMonth))throw Error('城池赏赐月份损坏');
    if(city.regroupMonth!==undefined && (!Number.isInteger(city.regroupMonth) || !validMonth(city.regroupMonth-1)))throw Error('败军归建月份损坏');
    const validCampaign=r=>r && Number.isInteger(r.target) && r.target>=0 && r.target<38 && r.target!==city.id &&
      typeof r.ruler==='string' && !!r.ruler && validMonth(r.month);
    const validReport=r=>validCampaign(r) && typeof r.enemy==='string';
    const recon=city.recon;
    if((city.lastMarch!==undefined && (!validCampaign(city.lastMarch) || !nonnegative(city.lastMarch.strength))) ||
      (city.repelled!==undefined && !validReport(city.repelled)) ||
      (city.lostBy!==undefined && (typeof city.lostBy!=='string' || !validMonth(city.lostMonth))) ||
      (city.marchHistory!==undefined && (!Array.isArray(city.marchHistory) || city.marchHistory.length>8 ||
        city.marchHistory.some(r=>!validReport(r) || ![1,2].includes(r.defeats)))) ||
      (recon!==undefined && (!validReport(recon) || !nonnegative(recon.troops) || !Array.isArray(recon.arms) ||
        recon.arms.some(a=>typeof a!=='string')))) throw Error('敌军战况记录损坏');
    ids.add(city.id);
    names.add(city.name);
    city.items.forEach(item => { validItem(item); if (typeof item.found !== 'boolean') throw new Error('城池道具状态损坏'); });
    if(state.ruleset==='baye2') validateDiscovery(city);
    const informedRulers = new Set();
    for (const item of city.items) {
      if (item.treasureLeads == null) continue;
      if (typeof item.treasureLeads !== 'object' || Array.isArray(item.treasureLeads) || item.found || item.patron
          || !treasureRumour(state.goods.find(good => good.name === item.name))) throw new Error('宝物线索数据损坏');
      for (const [owner, stage] of Object.entries(item.treasureLeads)) {
        if (!owner || informedRulers.has(owner) || !['heard', 'narrowed'].includes(stage)) throw new Error('宝物线索归属或进度损坏');
        informedRulers.add(owner);
      }
    }
    for (const general of city.generals) {
      if(general.fieldOrigin!==undefined)throw Error('驻将不能携带战时城略');
      if(general.fieldPath!==undefined || general.buildRules!==undefined || general.traits!==undefined || general.supportTurn!==undefined)throw Error('武将流派记录损坏');
      if (typeof general.id !== 'string' || personIds.has(general.id) || typeof general.name !== 'string' ||
          !Number.isFinite(general.troops) || general.troops < 0 ||
          !['active', 'free', 'captive'].includes(general.status) ||
          (general.status === 'active' && !general.owner) ||
          (general.status !== 'active' && (general.owner || general.troops !== 0)) ||
          !Number.isFinite(general.force) || !Number.isFinite(general.intelligence) || !Array.isArray(general.equipment) || general.equipment.length > 2) throw new Error('武将数据损坏');
      if(state.ruleset==='baye2') {
        validateDrill(state,general);
        validateBranches(state,general);
        validateStudies(state,general);
        const {capturedAt,parley}=general;
        const now=state.year*12+state.month;
        if(capturedAt!==undefined && (general.status!=='captive' || !Number.isInteger(capturedAt) || capturedAt<0 || capturedAt>now))
          throw Error('被俘时间损坏');
        if(parley!==undefined && (general.status!=='captive' || !parley || typeof parley.owner!=='string' ||
          ![8,16,24].includes(parley.will) || !Number.isInteger(parley.retry) || parley.retry<0 || parley.retry>now+2 ||
          (parley.failedAt!==undefined && (!Number.isInteger(parley.failedAt) || parley.failedAt<0 ||
            parley.failedAt>now || parley.retry!==parley.failedAt+1))))
          throw Error('招降记录损坏');
      }
      personIds.add(general.id);
      general.equipment.forEach(validItem);
    }
  }
  const expeditionIds = new Set();
  const visits=new Set();
  for (const order of state.orders) {
    if (order.resolved) continue;
    if(order.legendRoute!==undefined) {
      if(order.type!=='investigate') throw Error('神器政令不符');
      const city=state.cities.find(c=>c.id===order.cityId);
      const lead=city?.inquiries?.find(l=>l.id===order.targetId);
      // The city can change hands during settlement. A vanished lead is refunded by resolveOrders.
      if(lead) validateRoute(lead,order.legendRoute);
      if(!['swift','pledge'].includes(order.legendRoute)) throw Error('神器路线不符');
    }
    if(state.ruleset==='baye2' && order.type==='search') {
      if(visits.has(order.cityId) || !Object.hasOwn(directions,order.direction??'balanced')) throw Error('寻访方向或次数损坏');
      visits.add(order.cityId);
    }
    if (order.type==='transport') {
      const route=order.convoy;
      if (!ids.has(order.cityId) || !ids.has(order.targetId) || order.cityId===order.targetId ||
        ['food','money','troops'].some(key=>!Number.isSafeInteger(order.cargo?.[key]) || order.cargo[key]<0 || order.cargo[key]>10000000) ||
        (route!==undefined && (!Array.isArray(route?.road) || route.road[0]!==order.cityId || route.road.at(-1)!==order.targetId ||
         route.road.some(id=>!ids.has(id)) || new Set(route.road).size!==route.road.length ||
         [route.risk,route.loss].some(n=>!Number.isInteger(n)||n<0||n>40)))) throw Error('输送物资或路线损坏');
    }
    if (order.type === 'battle') {
      const source = state.cities.find(city => city.id === order.cityId);
      const { food, money } = order.cargo || {};
      if (!source || !ids.has(order.targetId) || order.targetId === order.cityId || typeof order.owner !== 'string' || !order.owner ||
          !Array.isArray(order.personIds) || !order.personIds.length || order.personIds.length > MAX_BATTLE_GENERALS ||
          !Number.isSafeInteger(food) || food < 1 || !Number.isSafeInteger(money) || money < 0) throw new Error('出征命令数据损坏');
      for (const id of order.personIds) {
        if (typeof id !== 'string' || !id || expeditionIds.has(id)) throw new Error('出征编成数据损坏');
        expeditionIds.add(id);
      }
    }
    if (order.type !== 'move') continue;
    const general = order.traveler;
    if (!general || general.fieldOrigin!==undefined || general.fieldPath!==undefined || general.buildRules!==undefined || general.traits!==undefined || general.supportTurn!==undefined || (order.ai && general.owner!==order.owner) || typeof general.id !== 'string' || general.id !== order.personId || personIds.has(general.id) ||
        general.status !== 'active' || !general.owner || !Number.isFinite(general.troops) || general.troops < 0 ||
        !Array.isArray(general.equipment) || general.equipment.length > 2 ||
        !state.cities.some(city => city.id === order.cityId) || !state.cities.some(city => city.id === order.targetId)) throw new Error('移动武将数据损坏');
    validateDrill(state,general);
    validateBranches(state,general);
    validateStudies(state,general);
    personIds.add(general.id);
    general.equipment.forEach(validItem);
  }
  validateLedger(state);
  const pending = state.pendingMonth;
  if (pending && (pending.year!==state.year || pending.month!==state.month || !Array.isArray(pending.events) ||
      !Array.isArray(pending.reports) || !Array.isArray(pending.before) ||
      pending.lastBattleReportIndex!=null && (!nonnegative(pending.lastBattleReportIndex) ||
        !pending.reports[pending.lastBattleReportIndex] || !ids.has(state.lastBattleReport?.cityId)))) throw Error('月末结算记录损坏');
  if (!Array.isArray(state.pendingSieges) || state.pendingSieges.some(siege =>
    !ids.has(siege.sourceId) || !ids.has(siege.targetId) || !Array.isArray(siege.generalIds))) throw Error('待处理战斗损坏');
  validateBattle(state,ids,personIds);
  if(state.rivalBattle) validateBattle({...state,battle:state.rivalBattle},ids,personIds);
  validateRivalBattle(state);
  return state;
}

// Map focus is optional presentation data. Only a settled, friendly city
// may be restored. Old saves and invalid focus hints use the original fallback.
function mapFocus(state,id) {
  return Number.isInteger(id) && !state.battle && !state.pendingMonth && !state.winner &&
    state.cities.some(c=>c.id===id && c.owner===state.player) ? {resumeCityId:id} : {};
}

function unpack(raw,parsed=JSON.parse(raw)) {
  const snapshot = parsed?.format === FORMAT && parsed.formatVersion === 2 ? parsed.state : null;
  if (!snapshot) throw new Error('存档文件格式不兼容');
  if (!nonnegative(parsed.savedAt)) throw Error('存档时间无效');
  const state = normalizeState(snapshot);
  return { state, savedAt: parsed.savedAt, ...mapFocus(state,parsed.resumeCityId) };
}

export function readSlot(slot) {
  checkSlot(slot);
  const stored = localStorage.getItem(SLOT_KEY(slot));
  if (stored) return unpack(stored);
  return null;
}

export function listSlots() {
  return Array.from({ length: SAVE_SLOT_COUNT }, (_, index) => {
    const slot = index + 1;
    try { return { slot, save: readSlot(slot) }; }
    catch (error) { return { slot, error: error.message }; }
  });
}

export function writeSlot(slot, snapshot, {resumeCityId}={}) {
  checkSlot(slot);
  if (snapshot?.practice) throw new Error('演练不写入正式存档');
  const state = normalizeState(snapshot);
  const save = { format: FORMAT, formatVersion: 2, savedAt: Date.now(), ...mapFocus(state,resumeCityId), state };
  localStorage.setItem(SLOT_KEY(slot), JSON.stringify(save));
  return save;
}

export function parseImport(text) { return unpack(text); }

export function exportSlot(slot) {
  const save = readSlot(slot);
  if (!save) throw new Error('此位置尚无存档');
  return JSON.stringify({ format: FORMAT, formatVersion: 2, ...save, savedAt: save.savedAt || Date.now() }, null, 2);
}

// The two automatic generations are independent of manual slots. Integrity
// checks detect accidental corruption, not intentional edits to exported files.
export const checkpointKey = i => 'sanguo-baye2-auto-' + i;
let current;
const generations=[null,null];
export function digest(savedAt,payload) {
  let h=2166136261;
  const text=savedAt+'|'+payload;
  for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
  return (h>>>0).toString(16).padStart(8,'0');
}

export function checkpointHistory({preview=false}={}) {
  const valid=[],next=[null,null];
  let damaged=0;
  for(const index of [0,1]){
    try{
      const raw=next[index]=localStorage.getItem(checkpointKey(index));
      if(raw==null)continue;
      const parsed=JSON.parse(raw);
      const payload=JSON.stringify(parsed.state);
      if(parsed.integrity!==undefined&&parsed.integrity!==digest(parsed.savedAt,payload))throw Error('自动档校验失败');
      const save=unpack(raw,parsed);
      valid.push({save,index,payload});
    }catch{damaged++;}
  }
  valid.sort((a,b)=>b.save.savedAt-a.save.savedAt);
  if(!preview){
    generations.splice(0,2,...next);
    const latest=valid[0];
    current=latest?{index:latest.index,payload:latest.payload,savedAt:latest.save.savedAt,resumeCityId:latest.save.resumeCityId}:null;
  }
  return {saves:valid.map(item=>item.save),damaged};
}

// Resolve by timestamp, never by row index. An autosave while a restore
// prompt is open must not silently substitute a different campaign.
export function readCheckpoint(savedAt) {
  const {saves}=checkpointHistory();
  if(savedAt==null)return saves[0]||null;
  const save=saves.find(item=>item.savedAt===savedAt);
  if(!save)throw Error('这份自动档已轮换，请重新选择。');
  return save;
}

export function checkpoint(state,{automatic=false,resumeCityId}={}) {
  if (state?.ruleset !== 'baye2' || state.practice) return false;
  // A second window can rotate the other slot while this one is open.
  if(!current||generations.some((raw,i)=>localStorage.getItem(checkpointKey(i))!==raw)){
    const previous=current,seen=generations.slice();
    checkpointHistory();
    if(automatic&&previous&&current&&current.savedAt>previous.savedAt){
      // Background timers, pagehide and visibilitychange may all fire for
      // one suspension. Retain the old revision until an explicit load.
      current=previous;
      generations.splice(0,2,...seen);
      const conflict=new Error('其他窗口已有新进度。本局请先另存，再读取自动档。');
      conflict.name='CheckpointConflict';
      throw conflict;
    }
  }
  const payload=JSON.stringify(state);
  const focus=mapFocus(state,resumeCityId);
  const same=current?.payload===payload;
  if(same && (focus.resumeCityId==null || current.resumeCityId===focus.resumeCityId))return false;
  // Validate before rotating. Two invalid snapshots must never displace both backups.
  if(!same)normalizeState(state);
  // A map tap alone must not displace the previous campaign checkpoint.
  const index=same?current.index:current?.index===0?1:0;
  const savedAt=same?current.savedAt:Math.max(Date.now(),(current?.savedAt||0)+1);
  const header=JSON.stringify({format:FORMAT,formatVersion:2,savedAt,integrity:digest(savedAt,payload),...focus});
  const raw=header.slice(0,-1)+',"state":'+payload+'}';
  localStorage.setItem(checkpointKey(index),raw);
  if(localStorage.getItem(checkpointKey(index))!==raw)throw Error('自动存档写入不完整');
  generations[index]=raw;
  current={index,payload,savedAt,resumeCityId:focus.resumeCityId};
  return true;
}
