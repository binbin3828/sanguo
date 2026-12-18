import {witness,witnessBattle,validSaga} from './Saga.js';
import { difficultyOf,validDifficulty } from './Difficulty.js';
import { teamBonds } from './OfficerBonds.js';
import { enlist, settleCareer, validCareer } from './OfficerCareer.js';
import { treasureRumour } from './TreasureClues.js';

const stamp = state => {
  const { year, month } = state.pendingMonth || state;
  return { year, month };
};
const equipped = general => (general.equipment || []).map(item => item.name);
const activeFor = (general, player) => general.owner === player && general.status === 'active';
const newId = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), part => part.toString(16).padStart(8, '0')).join('');
const byName = (a, b) => a.localeCompare(b, 'zh-CN');
const initialTotals = { attackWins: 0, attackLosses: 0, defenseWins: 0, defenseLosses: 0, jointWins: 0, searchRecruits: 0, searchFinds: 0, diplomacyCities: 0 };

function legacyId(state, endedAt, officers) {
  const signature = JSON.stringify([state.scenarioId, state.player, endedAt, officers.map(({ id, level, equipment }) => [id, level, equipment])]);
  let hash = 2166136261;
  for (const character of signature) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
  return `legacy-${(hash >>> 0).toString(16)}`;
}

export function beginCampaignChronicle(state) {
  const items = state.cities.flatMap(city => [...city.items.map(item => item.name), ...city.generals.flatMap(equipped)]);
  state.chronicle = {
    id: newId(), founder: state.player, startedAt: stamp(state),
    officers: {}, treasureNames: [...new Set(items)], acquired: [], totals: { ...initialTotals }, milestones: {},
    cast: state.cities.flatMap(city => city.generals.map(({ id, name }) => ({ id, name })))
  };
  recordCampaignHoldings(state);
  for (const o of Object.values(state.chronicle.officers)) if (o.career) o.career.original = true;
}

export function recordCampaignArrival(state, general) {
  const chronicle = state.chronicle;
  if (!chronicle) return;
  chronicle.cast.push({ id: general.id, name: general.name });
  for (const name of equipped(general)) if (!chronicle.treasureNames.includes(name)) chronicle.treasureNames.push(name);
}

export function recordCampaignItem(state, name, foundBySearch = false) {
  const chronicle = state.chronicle;
  if (!chronicle) return;
  if (!chronicle.treasureNames.includes(name)) chronicle.treasureNames.push(name);
  if (!chronicle.acquired.includes(name)) chronicle.acquired.push(name);
  if (foundBySearch) chronicle.totals.searchFinds++;
}

export function recordCampaignOfficer(state, general, recruitedBySearch = false) {
  const chronicle = state.chronicle;
  if (!chronicle || !activeFor(general, state.player)) return;
  const officer = Object.hasOwn(chronicle.officers, general.id) ? chronicle.officers[general.id] : null;
  const current = { name: general.name, armsType: general.armsType, level: general.level || 1, equipment: equipped(general) };
  if (officer) Object.assign(officer, current);
  else Object.defineProperty(chronicle.officers, general.id, {
    value: { ...current, id: general.id, joinedAt: stamp(state), initialLevel: current.level, battles: 0 },
    enumerable: true, writable: true, configurable: true
  });
  enlist(state, general, chronicle.officers[general.id], Boolean(officer && !officer.career));
  if(!officer)witness(state,general,'joined');
  if (recruitedBySearch) chronicle.totals.searchRecruits++;
  for (const name of current.equipment) recordCampaignItem(state, name);
}

export function recordCampaignHoldings(state) {
  if (!state.chronicle) return;
  for (const city of state.cities) {
    for (const general of city.generals) recordCampaignOfficer(state, general);
    if (city.owner !== state.player) continue;
    for (const item of city.items) if (item.found) recordCampaignItem(state, item.name);
  }
  for (const order of state.orders) if (!order.resolved && order.traveler) recordCampaignOfficer(state, order.traveler);
}

export function recordCampaignBattle(state, battle, winner, city, sources, reason = '') {
  if (state.practice || battle.rival) return;
  const chronicle = state.chronicle;
  if (!chronicle) return;
  const won = winner === 'player', defending = battle.mode === 'defend';
  chronicle.totals[defending ? (won ? 'defenseWins' : 'defenseLosses') : (won ? 'attackWins' : 'attackLosses')]++;
  // A former officer may now march under an allied banner. Commanding that
  // column for one siege does not count as resuming service for the player.
  const deployed = battle.units.filter(unit => unit.side === 'player' && unit.personId &&
    (defending || !battle.contingents || unit.originCityId===battle.fromId));
  // A city with no garrison or no starting provisions falls without a fight.
  if (battle.initialSupplies?.enemy !== 0 && battle.initialSupplies?.player !== 0 &&
      battle.units.some(unit => unit.side === 'enemy' && unit.initialTroops !== 0)) {
    witnessBattle(state,battle,deployed,city.name,won);
    const team = teamBonds(deployed, defending);
    for (const unit of deployed) {
      if (!Object.hasOwn(chronicle.officers, unit.personId)) continue;
      chronicle.officers[unit.personId].battles++;
      const titles = settleCareer(state, battle, unit, won, city.name, reason, team);
      if (titles?.length) (battle.newHonors ??= []).push({ name: unit.name, titles });
    }
  }
  const leader = deployed[0];
  const event = { ...stamp(state), city: city.name, officerId: leader?.personId, officer: leader?.name, sources };
  chronicle.milestones.lastBattle = event;
  if (!won) return;
  if (defending) chronicle.milestones.firstDefense ??= event;
  else {
    chronicle.milestones.firstCapture ??= event;
    chronicle.milestones.lastGain = { ...event, kind: 'capture' };
    if (sources.length > 1) {
      chronicle.milestones.firstJoint ??= event;
      chronicle.totals.jointWins++;
    }
  }
}

export function recordCampaignCityGain(state, kind, names, officer) {
  const chronicle = state.chronicle;
  if (!chronicle) return;
  const event = { ...stamp(state), kind, city: names[0], cities: names, officerId: officer.id, officer: officer.name };
  if (kind === 'diplomacy') {
    chronicle.totals.diplomacyCities += names.length;
    chronicle.milestones.firstDiplomacy ??= event;
  }
  chronicle.milestones.lastGain = event;
}

export function campaignCollectionTotals(scenario, officerNames, treasureNames) {
  const cities = scenario?.cities ?? [];
  const officers = cities.flatMap(city => city.generals).concat((scenario?.arrivals ?? []).map(({ general }) => general));
  return {
    officerTotal: new Set([...officers.map(general => general.name), ...officerNames]).size,
    treasureTotal: new Set([...cities.flatMap(city => city.items.map(item => item.name)), ...officers.flatMap(equipped), ...treasureNames]).size
  };
}

export function campaignSummary(state, scenario) {
  const chronicle = state.chronicle;
  const endedAt = state.endedAt ?? stamp(state);
  const startYear = state.scenarioStartYear ?? scenario?.year;
  const startedAt = chronicle?.startedAt ?? (Number.isInteger(startYear) ? { year: startYear, month: 1 } : null);
  const current = new Map(state.cities.flatMap(city => city.generals)
    .concat(state.orders.filter(order => !order.resolved && order.traveler).map(order => order.traveler))
    .filter(general => activeFor(general, state.player)).map(general => [general.id, general]));
  const roster = new Map(Object.values(chronicle?.officers ?? {}).map(officer => [officer.id, { ...officer, active: false }]));
  for (const [id, general] of current) roster.set(id, { ...roster.get(id), id, name: general.name, armsType: general.armsType,
    level: general.level || 1, equipment: equipped(general), active: true });

  const undiscovered = state.cities.flatMap(city => city.items.filter(item => item.found === false).map(item => ({ item, city: city.name })));
  const knownLeads = undiscovered.flatMap(({ item, city }) => {
    const pursuit=state.cities.find(c=>c.name===city)?.inquiries?.find(l=>l.owner===state.player && l.id===item.id);
    if(pursuit) return [{name:item.name,city,clue:'追查进度 '+pursuit.progress+' / 100'}];
    const stage = item.treasureLeads?.[state.player];
    if (!stage) return [];
    const clue = treasureRumour(state.goods.find(good => good.name === item.name));
    return [{ name: item.name, city, clue: stage === 'narrowed' ? clue?.progress : clue?.text }];
  });
  const future = (state.arrivals ?? scenario?.arrivals ?? []).filter(arrival => arrival.year > endedAt.year);
  const futureIds = new Set(future.map(({ general }) => general.id));
  const notArrived = [...new Set(future.map(({ general }) => general.name))].sort(byName);
  const acquired = new Set(chronicle?.acquired ?? []);
  for (const general of current.values()) for (const name of equipped(general)) acquired.add(name);
  for (const city of state.cities) if (city.owner === state.player) {
    for (const item of city.items) if (item.found) acquired.add(item.name);
  }
  let missedOfficers = null, missedTreasures = null;
  if (chronicle) {
    missedOfficers = [...new Set(chronicle.cast.filter(({ id }) => !roster.has(id) && !futureIds.has(id)).map(({ name }) => name))].sort(byName);
    const known = new Set(knownLeads.map(({ name }) => name));
    missedTreasures = chronicle.treasureNames.filter(name => !acquired.has(name) && !known.has(name)).sort(byName);
  }
  const unexploredTreasures = chronicle ? null : undiscovered.filter(({ item }) => !item.treasureLeads?.[state.player])
    .map(({ item, city }) => ({ name: item.name, city })).sort((a, b) => byName(a.name, b.name) || byName(a.city, b.city));
  const unaffiliatedOfficers = chronicle ? null : state.cities.flatMap(city => city.generals.filter(general => !futureIds.has(general.id) &&
    (general.status === 'free' || general.status === 'captive')).map(({ name, status }) => ({ name, status, city: city.name })))
    .sort((a, b) => byName(a.name, b.name));
  const collectionTotals = campaignCollectionTotals(scenario,
    [...state.cities.flatMap(city => city.generals), ...roster.values(), ...(chronicle?.cast ?? []), ...future.map(({ general }) => general)].map(({ name }) => name),
    [...acquired, ...(chronicle?.treasureNames ?? []), ...state.cities.flatMap(city => [...city.items.map(item => item.name), ...city.generals.flatMap(equipped)])]);
  return {
    ...(state.saga?{saga:JSON.parse(JSON.stringify(state.saga))}:{}),
    ...(state.replay?{challenge:{seed:state.replay.seed,years:state.replay.years,single:state.replay.single,
      shufflePeople:state.replay.shufflePeople,shuffleItems:state.replay.shuffleItems,lifetime:state.replay.lifetime,
      casualty:state.replay.casualty,king:state.replay.king?.name||'',vassal:state.replay.vassal?.name||''}}:{}),
    id: chronicle?.id || legacyId(state, endedAt, [...current.values()].sort((a, b) => byName(a.id, b.id))),
    player: state.player, scenarioId: state.scenarioId, difficulty:difficultyOf(state).id, startedAt, endedAt, founder: chronicle?.founder,
    cityCount: state.cities.filter(city => city.owner === state.player).length, cityTotal: state.cities.length,
    officerCount: current.size, officers: [...roster.values()].sort((a, b) => Number(b.active) - Number(a.active) || b.level - a.level || byName(a.name, b.name)),
    totals: chronicle?.totals ?? null, milestones: chronicle?.milestones ?? {}, knownLeads, missedOfficers, missedTreasures, notArrived,
    unexploredTreasures, unaffiliatedOfficers, acquiredTreasures: [...acquired].sort(byName), ...collectionTotals
  };
}

export const ARCHIVE_KEY = 'sanguo-baye2-campaign-chronicles-v1';
export const VICTORY_KEY = 'sanguo-baye2-campaign-victory-v1';
let victoryReached = false;

export function unlockCampaignChronicle() {
  if (victoryReached) return;
  victoryReached = true;
  try { localStorage.setItem(VICTORY_KEY, '1'); }
  catch { /* Keep the entrance available for this visit if storage fails. */ }
}

export function campaignChronicleUnlocked() {
  if (victoryReached) return true;
  try { return localStorage.getItem(VICTORY_KEY) === '1' || campaignArchive().length > 0; }
  catch { return false; }
}

const validDate = date => Number.isInteger(date?.year) && Number.isInteger(date.month) && date.month >= 1 && date.month <= 12;
const strings = list => Array.isArray(list) && list.every(value => typeof value === 'string');
const validCount = count => Number.isSafeInteger(count) && count >= 0;
const objectRecord = value => value && typeof value === 'object' && !Array.isArray(value);
const validTotals = totals => objectRecord(totals) && Object.keys(initialTotals).every(key => validCount(totals[key]));
const validMilestones = milestones => objectRecord(milestones) && Object.values(milestones).every(event => validDate(event) && typeof event.city === 'string' &&
  (event.kind === 'diplomacy' || event.kind === 'station' ? strings(event.cities) : strings(event.sources)));
const validOfficer = officer => typeof officer?.id === 'string' && typeof officer.name === 'string' && validCount(officer.level) && strings(officer.equipment) && validCareer(officer.career,officer.name);
const validSnapshotList = list => list == null || Array.isArray(list) && list.every(entry => typeof entry?.name === 'string' && typeof entry.city === 'string');

export function validCampaignChronicle(data) {
  return typeof data?.id === 'string' && validDate(data.startedAt) && typeof data.founder === 'string' &&
    objectRecord(data.officers) && Object.entries(data.officers).every(([id, officer]) => officer?.id === id && validOfficer(officer) && validDate(officer.joinedAt) &&
      validCount(officer.initialLevel) && validCount(officer.battles)) &&
    strings(data.treasureNames) && strings(data.acquired) && validTotals(data.totals) && validMilestones(data.milestones) &&
    Array.isArray(data.cast) && data.cast.every(person => typeof person?.id === 'string' && typeof person.name === 'string');
}

function validChallenge(c){
  return c&&Number.isInteger(c.seed)&&c.seed>=0&&c.seed<=0xffffffff&&[0,5,10,15,20].includes(c.years)&&
    ['single','shufflePeople','shuffleItems','lifetime'].every(k=>typeof c[k]==='boolean')&&
    ['normal','safe','fierce'].includes(c.casualty)&&['king','vassal'].every(k=>typeof c[k]==='string'&&c[k].length<=4);
}
export function archiveRecords(saved) {
  return Array.isArray(saved) ? saved.filter(record => (record?.challenge===undefined||validChallenge(record.challenge)) && validSaga(record?.saga) && (record?.difficulty===undefined || validDifficulty(record.difficulty)) && typeof record?.id === 'string' && validDate(record.endedAt) &&
      (record.startedAt === null || validDate(record.startedAt)) && validMilestones(record.milestones) &&
      (record.totals === null || validTotals(record.totals)) && Array.isArray(record.officers) && record.officers.every(validOfficer) &&
      Array.isArray(record.knownLeads) && strings(record.notArrived) && (record.missedOfficers === null || strings(record.missedOfficers)) &&
      (record.missedTreasures === null || strings(record.missedTreasures)) && validSnapshotList(record.unexploredTreasures) &&
      validSnapshotList(record.unaffiliatedOfficers) && (record.acquiredTreasures === undefined || strings(record.acquiredTreasures))) : [];
}

export function campaignArchive() {
  try { return archiveRecords(JSON.parse(localStorage.getItem(ARCHIVE_KEY))); }
  catch { return []; }
}

export function saveCampaignSummary(summary) {
  const previous = campaignArchive().filter(record => record.id !== summary.id);
  localStorage.setItem(ARCHIVE_KEY, JSON.stringify([{ ...summary, savedAt: Date.now() }, ...previous]));
}
