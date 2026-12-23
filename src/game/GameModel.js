import {activeMastery} from './Unrivaled.js';
import { usesRatings, isControlTactic, isPhysical } from './CombatRatings.js';
import {induceBalance} from './Envoy.js';
import {reconcileDiplomacy} from './Treaties.js';
import {canvassChance, canvassReason, projectedContact, forgetContact, alienationLoss, alienationReason, noteLoss, knownDefender, rememberScout, usesContacts, contactReason} from './Envoy.js';
import { difficultyOf } from './Difficulty.js';
import { commanded, openCommand, deployCommand, updateFront, validateCommand, recordManeuver } from './SiegeCommand.js';
import { deploymentOrder, siegeOrder } from './SiegeOrders.js';
import { openTactics,trialTactics,resolveSites,siteScore,upkeep,recordImpact,delayedSource,highlight,review,validateTactics } from './FieldTactics.js';
import { beginSaga,settleSaga,inviteToCourt,rematchLine,validateSaga,witness } from './Saga.js';
import {campaignOpening,restoredOpening,validateReplay,battleDeath,chapterTick,closeWinter,timeExpired} from './ScenarioExpansion.js';
import { experienceToNext, experienceRemaining, recordPromotion, damageExperience, settleCampaignGrowth, monthlyCivicExperience, rivalTrainingExperience, validateGrowth } from './CampaignGrowth.js';
import { validateBuilds, supportFor, screenValue, studyPower, fieldPath, fieldStudy, talentSaving, traitsFor, TRAIT_LEVEL } from './OfficerTraits.js';
import {artOutcome} from './ArtTactics.js';
import { citySpecialty, specialtyEffect, garrisonBenefits } from './CitySpecialties.js';
import { borderWatch, fireSaving, musterLocalUnits, validateLocalUnits } from './CityService.js';
import { activeBranch, promoteRivals, chargeDirection, advisorBoost, mysticBoost } from './ArmyBranches.js';
import { isArcherWeapon, equipmentRestriction, sealError, switchArmy } from './ArmyTraining.js';
import { isFormation, makeField, advanceFields, beneficiaries, counterField, spendField, fieldCenter } from './Formations.js';
import { resolveRivalBattle } from './RivalBattle.js';
import { alliedColumns, battleContingents, defenseLimit, siegeFormation, assignDefenseGroups, returnAlliedColumn, validateAlliedBattle } from './AlliedArmies.js';
import { defenseLine, lineScore } from './DefenseLine.js';
import { siegeMarchField } from './SiegeMarch.js';
import { campaignSiege, commanderScreen, holdOutpost, incomingDamage } from './SiegeTactics.js';
import { validateCompanies, tactics } from './Companies.js';
import { canCombine, potentialAllies, isProtected, recordConflict, restoreDiplomacy, advanceDiplomacy, inheritDiplomacy } from './Diplomacy.js';
import { conductDiplomacy } from './DiplomacyAI.js';
import { rememberMarch } from './RivalStrategy.js';
import { runRivalCouncil, perspective, awardRivalEquipment } from './RivalCouncil.js';
import { convoyRoute, deliverConvoy, incomingSupplies } from './Convoy.js';
import { assignPolicy, governorFor, levyPerOfficer, levyOfficers, splitLevy, resetAdministration, validateGovernance } from './Governance.js';
import { audience, parleyChance, clearParley, decline } from './Captivity.js';
import { admitWounded, recoverTroops, monthIndex } from './Recovery.js';
import { newStreams, restoreStreams, draw } from './CampaignRandom.js';
import { validateFields, validateResolve, cleansingArt, ART_LEVEL, AWAKEN_LEVEL, artId, resolveAction, resolveValue, newRound, takeHit, passDestination, disabledBy, hasArt, fireproof, pinned, chargeLength } from './BattleArts.js';
import { strikePlan } from './StrikePlan.js';
import { compareRoster } from './OfficerRosterOrder.js';
import { reinforce } from './Reinforcement.js';
import { distributeForMarch } from './MarchDistribution.js';
import { openingResolve, tacticCost, battleMaxMp, commandOf, capacity, developmentAbility, civilTalent, administrationBonus } from './Cultivation.js';
import { openingResolveBonus, tacticRefund, troopDamage } from './Relics.js';
import { EXPEDITION_NEIGHBORS } from './MapData.js?v=20261202-monthly-orders';
import { scoutTranscript } from './ScoutIntel.js';
import {battleStoryRecorder,validMemories} from './BondStories.js';
import {friend as bondPartner,openBonds,refreshBonds,spellBond,studentFor} from './OfficerBonds.js';
import { recordTuition, careerEvent, creditCast, creditGuard, civicDeed, creditImpact, leaveService, validCareer, validateService } from './OfficerCareer.js';
import { beginCampaignChronicle, recordCampaignArrival, recordCampaignBattle, recordCampaignCityGain, recordCampaignHoldings, recordCampaignItem, recordCampaignOfficer, validCampaignChronicle } from './CampaignChronicle.js?v=20261212-chronicle';
import { BATTLE_RETREAT_DIALOGUE, OFFICER_RETREAT_DIALOGUE, chooseDialogue, OFFICER_DIALOGUE, OFFICER_SIGNATURE_DIALOGUE, SEARCH_PATRON_CLUES, SEARCH_VISIT_DIALOGUES } from './OfficerDialogue.js?v=20261212-retreat-lines';
import { planAfterPass, actionBlocked, effectiveCondition, countMissedAction, MAX_MISSED_ACTIONS, battleFoodConsumption, makeBattleMap, MAX_BATTLE_GENERALS, reachableTiles, distanceField, movementCostKey, marchMountSaving, canAttack, attackError, distance, alive, canAct, attackDamage, heartMirrorReady, skillRecipients, skillDamage, tacticHit, skillStatus, knockback, isolated, surroundAttackers, surroundDamage, skillSuccessChance, skillError, BATTLE_SKILLS as SKILLS, SKILL_CONDITION_TEXT, MAX_GENERAL_LEVEL, recoveryLimit, battleRoll, nextWeather, tileAt, terrainCombatModifiers, occupantAt, battleFacing, battlePathFacing } from './BattleCore.js?v=20261212-joint-defense';
import { attackScore, bestSkill } from './BattleActionScores.js';
import { beginLedger, consumeItem } from './TreasureLedger.js';
import { legendRoute, validateRoute } from './RelicStories.js';
import { localLegend, leads, checkLead, reviewLeads, searchReason, searchMerit, VISIT_ROLL, investigateArea, followLead } from './Discovery.js';
import { treasureRumour } from './TreasureClues.js';
import { BANQUET_COST, BANQUET_STAMINA, DOMESTIC_ROUTINE_ORDERS, planDomesticDelegation } from './DomesticDelegation.js?v=20261212-delegation-rest';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const copy = value => JSON.parse(JSON.stringify(value));
const hasTreasureLead = (item, owner) => item.treasureLeads && Object.hasOwn(item.treasureLeads, owner);
const COUNTER_DAMAGE_MULTIPLIER = .25;
const ENEMY_SKILL_ATTACK_THRESHOLD = 1.10;
const SEARCH_SPECIAL_DIALOGUE_CHANCE = .25;
const DELEGATED_SEARCH_REPORT_MONTHS = 36;
function returnsOnRestore(name, armsType) {
  return (name === '火药弹' || name === '走舸') && equipmentRestriction(name, armsType);
}

function returnRestrictedEquipment(general, city) {
  if (!city || !Array.isArray(general.equipment)) return;
  const returned = general.equipment.filter(item => returnsOnRestore(item.name, general.armsType));
  if (!returned.length) return;
  general.equipment = general.equipment.filter(item => !returned.includes(item));
  city.items.push(...returned.map(item => ({ ...item, found: true })));
}

function battlePreview(battle, seed) {
  const preview = Object.create(GameModel.prototype);
  const units = battle.units.map(unit => ({ ...unit, status: { ...unit.status } }));
  preview.state = { cities: [], battle: { ...battle, ...trialTactics(battle),
    ...(battle.command?{command:{...battle.command,posts:{...battle.command.posts}}}:{}),
    units, supplies: { ...battle.supplies }, rngState: seed, log: [] } };
  preview.finishBattle = winner => {
    preview.winner = winner;
    preview.state.battle = null;
  };
  return preview;
}

const combatExperience = (level, targetLevel, troops) =>
  Math.max(0, Math.floor(Math.sqrt(troops) / 4) + targetLevel - level) + 2;
const strikeExperience = (level, targetLevel, troops, routed) =>
  combatExperience(level, targetLevel, troops) + (routed ? level < targetLevel ? 24 : level === targetLevel ? 16 : 8 : 0);
// Calculate before applying the strike. Preview and execution must agree if
// promotion changes the amount of damage taken on the counterattack.
function attackExperience(battle,unit,target,strike){
  const {hit,damage,secondary}=strike;
  if(!battle.growthRules)return strikeExperience(unit.level||1,target.level||1,hit.losses,!hit.escaped && damage>target.troops);
  const hits=[{level:target.level,losses:hit.losses,routed:hit.losses===target.troops}];
  if(secondary.length){
    // A guard can both intercept the strike and be hit by its splash.
    const totals=new Map();
    for(const extra of secondary)totals.set(extra.unit,(totals.get(extra.unit)||0)+extra.losses);
    for(const [defender,losses] of totals)hits.push({level:defender.level,losses,routed:losses===defender.troops});
  }
  return damageExperience(unit.level,hits);
}
export { MAX_GENERAL_LEVEL };
export const GENERAL_LEVEL_EXPERIENCE = 100;
export const MONTHLY_GENERAL_EXPERIENCE = 3;
const classicRules = Object.freeze({
  farm: { label: '开垦', money: 50, stamina: 8 },
  trade: { label: '招商', money: 50, stamina: 8 },
  search: { label: '寻访', money: 0, stamina: 8 },
  investigate: { label: '追查', money: 0, stamina: 8 },
  govern: { label: '治理', money: 50, stamina: 8 },
  patrol: { label: '出巡', money: 50, stamina: 8 },
  exchange: { label: '交易', money: 0, stamina: 12 },
  transport: { label: '输送', money: 0, stamina: 8 },
  surrender: { label: '招降', money: 0, stamina: 15 },
  move: { label: '移动武将', money: 0, stamina: 0 },
  recruit: { label: '征兵', money: 0, stamina: 12 },
  scout: { label: '侦察', money: 20, stamina: 10 },
  raid: { label: '掠夺', money: 0, stamina: 12 },
  alienate: { label: '离间', money: 50, stamina: 20 },
  canvass: { label: '招揽', money: 50, stamina: 20 },
  counterespionage: { label: '策反', money: 50, stamina: 20 },
  induce: { label: '劝降', money: 0, stamina: 10 },
  battle: { label: '出征', money: 0, stamina: 0 }
});

const costs = { farm:5, trade:5, govern:5, patrol:5, surrender:10, alienate:10, canvass:10, counterespionage:10, battle:20 };
export const ORDER_RULES = Object.freeze(Object.fromEntries(Object.entries(classicRules).map(([key,rule])=>
  [key, Object.freeze({...rule,stamina:costs[key] ?? rule.stamina})])));
const DIPLOMACY_TYPES = new Set(['alienate', 'canvass', 'counterespionage', 'induce']);
// Older saves stored AI search discoveries and failed diplomatic attempts as news.
function keepWorldEvent(event) {
  if (typeof event.text !== 'string') return true;
  if (event.type === 'general') return !/^(?:寻得.+，已招入麾下|.+在.+寻得.+)。$/.test(event.text);
  if (event.type !== 'diplomacy') return true;
  const prefix = `${event.ruler} · `;
  const text = event.text.startsWith(prefix) ? event.text.slice(prefix.length) : event.text;
  return !/^(?:(?:离间|招揽|策反).*未能成功（|劝降.*失败[（：]|策反未成：|目标为势力君主，|目标不是敌方城池太守。|外交目标已变动，)/.test(text);
}
const MONTH_END_ORDERS = new Set(['search', 'investigate', 'transport', 'move', 'raid', 'battle', ...DIPLOMACY_TYPES]);
const metric = (label, value, unit = '') => ({ label, value, unit });
const change = (label, before, value) => ({ label, before, value });
const cargoMetrics = cargo => [metric('粮草', cargo.food), metric('金钱', cargo.money), metric('后备兵', cargo.troops)];
const DIPLOMACY_CHARACTER_ODDS = Object.freeze({
  alienate: [50, 30, 40, 30, 5],
  canvass: [15, 40, 30, 20, 5],
  counterespionage: [30, 10, 20, 60, 5],
  induce: [10, 1, 20, 5, 15]
});
const AI_ARMAMENT_MIN_ROLL = [80, 70, 70, 40, 20];
const AI_DOMESTIC_ODDS = [50, 40, 30, 20, 10];
export const CALAMITY_NAMES = { drought: '旱灾', flood: '水灾', rebellion: '暴动' };
const CHARACTER_NAMES = ['卤莽', '怕死', '贪财', '大志', '忠义'];
const legacyGeneralNames = new Map([
  ['南方小鬼', '郭大侠'],
  ['通宵虫', 'Bobby哥']
]);

export { battleFoodConsumption };

function faceStartingFormations(battle) {
  const players = battle.units.filter(unit => unit.side === 'player' && alive(unit));
  const enemies = battle.units.filter(unit => unit.side === 'enemy' && alive(unit));
  if (!players.length || !enemies.length) return;
  const centerX = units => units.reduce((sum, unit) => sum + unit.x, 0) / units.length;
  const playerCenter = { x: centerX(players) }, enemyCenter = { x: centerX(enemies) };
  if (playerCenter.x === enemyCenter.x) return;
  const playerFacing = battleFacing(playerCenter, enemyCenter), enemyFacing = battleFacing(enemyCenter, playerCenter);
  for (const unit of players) unit.facing = playerFacing;
  for (const unit of enemies) unit.facing = enemyFacing;
}

export class GameModel {
  constructor(catalog, scenarioId, player, seed, difficulty='standard', settings=null) {
    const openingSeed=scenarioId===4?catalog.scenarios[4]?.draftSeed??seed??5901:seed??5901;
    const scenario = campaignOpening(catalog,scenarioId,player,openingSeed,settings);
    if(scenario?.replay)player=scenario.replay.king?.name||player;
    if (!scenario || !scenario.rulers.includes(player)) throw new Error('无效的剧本或君主');
    this.openingCities = scenario.cities;
    this.state = {
      ruleset: 'baye2', version: 8, difficulty:difficultyOf({difficulty}).id, random: newStreams(seed), scenarioId, player, scenarioStartYear: scenario.year, year: scenario.year, month: 1,
      ...(scenario.replay?{replay:copy(scenario.replay)}:{}),
      cities: copy(scenario.cities), goods: copy(catalog.goods), itemSystemInitialized: true,
      arrivals: copy(scenario.arrivals || []), cityIntel: {}, pendingSieges: [], orders: [], reports: [], worldHistory: [], battle: null, messages: [], winner: null
    };
    for (const city of this.cities) {
      this.migrateCityTroops(city, city.initialGeneralTroops);
      delete city.initialGeneralTroops;
    }
    restoreDiplomacy(this);
    beginLedger(this.state);
    this.updateGovernors();
    beginCampaignChronicle(this.state);
    beginSaga(this.state);
    this.log(`${player}举兵，霸业始于${scenario.year}年。`);
  }

  static restore(snapshot, catalog = null) {
    if (!snapshot || ![2, 3, 4, 5, 6, 7, 8].includes(snapshot.version) || !Array.isArray(snapshot.cities)) {
      throw new Error('存档版本不兼容');
    }
    const game = Object.create(GameModel.prototype);
    game.state = copy(snapshot);
    if(game.state.ruleset==='baye2')game.state.difficulty=difficultyOf(game.state).id;
    restoreStreams(game.state);
    if (Object.values(game.state.chronicle?.officers || {}).some(o => !validCareer(o?.career,o?.name))) throw Error('武将生涯记录损坏');
    if (!validCampaignChronicle(game.state.chronicle)) delete game.state.chronicle;
    // The former 建宁 keeps its city ID and contents in existing saves.
    for (const city of game.state.cities) if (city.name === '建宁') city.name = '豫章';
    const renameCityInText = value => typeof value === 'string' ? value.replaceAll('建宁', '豫章') : value;
    const renameReport = report => {
      if (typeof report.result === 'string') report.result = renameCityInText(report.result);
      if (typeof report.resultDetail?.summary === 'string') report.resultDetail.summary = renameCityInText(report.resultDetail.summary);
    };
    if (Array.isArray(game.state.messages)) game.state.messages = game.state.messages.map(renameCityInText);
    delete game.state.monthlyOrderReports;
    if (game.state.pendingMonth) delete game.state.pendingMonth.immediateReports;
    for (const reports of [game.state.orders, game.state.reports, game.state.pendingMonth?.reports]) {
      if (Array.isArray(reports)) reports.forEach(renameReport);
    }
    for (const world of game.state.worldHistory || []) {
      if (Array.isArray(world.events)) world.events = world.events.filter(keepWorldEvent);
      for (const event of world.events || []) if (typeof event.text === 'string') event.text = renameCityInText(event.text);
      if (Array.isArray(world.reports)) world.reports.forEach(renameReport);
    }
    if (Array.isArray(game.state.pendingMonth?.events)) {
      game.state.pendingMonth.events = game.state.pendingMonth.events.filter(keepWorldEvent);
      for (const event of game.state.pendingMonth.events) if (typeof event.text === 'string') event.text = renameCityInText(event.text);
    }
    if (game.state.battle?.map?.cityName === '建宁') game.state.battle.map.cityName = '豫章';
    if (typeof game.state.battle?.map?.name === 'string') game.state.battle.map.name = game.state.battle.map.name.replace('建宁·', '豫章·');

    if (game.state.version === 2) {
      game.state.orders = [];
      // Old saves only know whether a city acted, so keep it locked for this one month.
    }
    game.state.orders ||= [];
    game.state.pendingSieges ||= [];
    game.state.reports ||= [];
    game.state.goods ||= [];
    game.state.itemSystemInitialized ??= false;
    game.state.worldHistory = Array.isArray(game.state.worldHistory) ? game.state.worldHistory.slice(0, 12) : [];
    if(game.state.replay!==undefined||game.state.scenarioId>=4)validateReplay(game.state);
    const scenario = restoredOpening(catalog,game.state);
    game.openingCities = scenario?.cities;
    if (scenario) game.state.scenarioStartYear = scenario.year;
    const referenceGenerals = new Map(scenario?.cities.flatMap(city =>
      city.generals.map(general => [general.id, general])) || []);
    game.state.arrivals ??= copy((scenario?.arrivals || []).filter(arrival => arrival.year > game.state.year));
    for (const order of game.state.orders) {
      const reference = referenceGenerals.get(order.traveler?.id);
      if (reference) {
        order.traveler.specialty ||= reference.specialty;
        order.traveler.patron ??= reference.patron;
      }
      if (legacyGeneralNames.has(order.personName)) order.personName = legacyGeneralNames.get(order.personName);
      if (legacyGeneralNames.has(order.traveler?.name)) order.traveler.name = legacyGeneralNames.get(order.traveler.name);
    }
    restoreDiplomacy(game);
    validateCompanies(game.state);
    game.cities.forEach(city => {
      if (game.state.ruleset === 'baye2') validateGovernance(game.state, city);
      else if (typeof city.domesticDelegation?.enabled === 'boolean') {
        const { enabled, nextDevelopment } = city.domesticDelegation;
        city.domesticDelegation = { enabled, nextDevelopment: DOMESTIC_ROUTINE_ORDERS.includes(nextDevelopment) ? nextDevelopment : 'farm' };
      }
      city.items ||= [];
      // Previous saves only recorded the player's progress, even in a lost city.
      for (const item of city.items) {
        if (item.treasureLead != null) {
          item.treasureLeads = { ...item.treasureLeads, [game.player]: item.treasureLead };
          delete item.treasureLead;
        }
      }
      city.generals.forEach(general => {
        if (legacyGeneralNames.has(general.name)) general.name = legacyGeneralNames.get(general.name);
        const reference = referenceGenerals.get(general.id);
        general.specialty ||= reference?.specialty || '';
        general.patron ??= reference?.patron || '';
        general.stamina ??= 100;
        general.level ??= 1;
        general.experience ??= 0;
        if (game.state.version >= 4) general.troops ??= 0;
        general.status ??= general.owner ? 'active' : 'free';
        general.formerOwner ??= null;
        general.equipment ||= [];
        general.character ??= 0;
        general.age ??= reference?.age;
      });
      if (game.state.version < 4) game.migrateCityTroops(city);
    });
    if (!game.state.itemSystemInitialized && catalog) {
      const initial = catalog.scenarios[game.state.scenarioId];
      game.state.goods = copy(catalog.goods);
      const initialEquipment = new Map(initial.cities.flatMap(city => city.generals.map(general => [general.id, general.equipment])));
      for (const city of game.cities) {
        city.items = copy(initial.cities[city.id].items);
        for (const general of city.generals) {
          general.equipment = copy(initialEquipment.get(general.id) || []);
          general.force -= game.itemBonus(general, 'force');
          general.intelligence -= game.itemBonus(general, 'intelligence');
        }
      }
      game.state.itemSystemInitialized = true;
    }
    const fireBomb = game.good('火药弹');
    const fireBombDefinition = catalog?.goods?.find(good => good.name === '火药弹');
    if (fireBomb && fireBombDefinition) fireBomb.description = fireBombDefinition.description;
    if (game.state.battle && !game.state.battle.map) game.state.battle = null;
    if (game.state.battle && (game.state.battle.version !== 2 ||
      !Array.isArray(game.state.battle.units) || !Array.isArray(game.state.battle.map.tiles) ||
      !game.state.battle.map.objective || !game.state.battle.supplies)) throw new Error('战斗存档数据损坏');
    if (game.state.battle) {
      const deployment = game.state.battle.deployment;
      if (deployment && (game.state.battle.mode !== 'defend' || !Array.isArray(deployment.selectedIds))) throw new Error('守城编成存档损坏');
      const { attackSourceIds, attackCommanderIds } = game.state.battle;
      if (!game.state.battle.contingents && (attackSourceIds !== undefined || attackCommanderIds !== undefined)) {
        const battle = game.state.battle;
        if (battle.mode !== 'attack' || !Array.isArray(attackSourceIds) || attackSourceIds.length < 2 || !Array.isArray(attackCommanderIds) ||
          attackSourceIds[0] !== battle.fromId || new Set(attackSourceIds).size !== attackSourceIds.length ||
          attackSourceIds.length !== attackCommanderIds.length ||
          attackSourceIds.some((cityId, index) => !game.city(cityId) || cityId === battle.toId ||
            !battle.units.some(unit => unit.side === 'player' && unit.originCityId === cityId && unit.id === attackCommanderIds[index])) ||
          battle.units.some(unit => unit.side === 'player' && (!attackSourceIds.includes(unit.originCityId) ||
            !game.city(unit.originCityId).generals.some(general => general.id === unit.personId)))) {
          throw new Error('多路出征编成存档损坏');
        }
      }
      if(game.state.ruleset==='baye2') game.state.battle.cityDefense=true;
      game.state.battle.rangeRule = 'balance16';
      game.state.battle.money ||= { player: 0, enemy: 0 };
      game.state.battle.initialSupplies ||= copy(game.state.battle.supplies);
      const officers = new Map(game.cities.flatMap(city => city.generals.map(general => [general.id, general])));
      for (const unit of game.state.battle.units) {
        // Preserve a unit that already left the battle in a save from before HP was removed.
        if (unit.hp === 0 && unit.maxHp > 0) unit.status = { ...unit.status, rout: 1 };
        delete unit.hp;
        delete unit.maxHp;
        delete unit.stamina;
        const general = officers.get(unit.personId);
        unit.equipmentNames ??= general?.equipment.map(item => item.name);
        if (unit.armsType !== '弓兵' && unit.equipmentNames?.includes('火药弹')) {
          const count = unit.equipmentNames.filter(name => name === '火药弹').length;
          unit.force -= count * (fireBomb?.force ?? 0);
        }
        unit.equipmentNames = unit.equipmentNames?.filter(name => !returnsOnRestore(name, unit.armsType));
        if (unit.personId != null) {
          const maxMp = battleMaxMp(unit);
          // Keep the amount spent in battle when restoring a save with a stamina-based cap.
          const spent = (unit.maxMp ?? maxMp) - (unit.mp ?? maxMp);
          unit.mp = clamp(maxMp - spent, 0, maxMp);
          unit.maxMp = maxMp;
        }
        if (hasArt(unit)) {
          validateResolve(unit);
          unit.resolve ??= openingResolve(unit, false);
          unit.hitsTaken ??= 0;
        }
        unit.experience ??= general?.experience ?? 0;
        if (general?.specialty) unit.specialty ||= general.specialty;
        if (legacyGeneralNames.has(unit.name)) unit.name = legacyGeneralNames.get(unit.name);
        if (unit.armsType === '水兵') unit.armsType = '水军';
      }
      const battle = game.state.battle;
      if (battle.turn === 1 && battle.units.every(unit => !unit.facing && !unit.moved && !unit.acted)) {
        faceStartingFormations(battle);
      }
    }
    for (const city of game.cities) {
      for (const general of city.generals) returnRestrictedEquipment(general, city);
    }
    for (const order of game.orders) {
      // Already-paid orders from before the envoy revision keep their original rolls.
      if(game.state.ruleset==='baye2' && !order.resolved && DIPLOMACY_TYPES.has(order.type))order.envoyRules??=0;
      if (order.traveler && !order.resolved) returnRestrictedEquipment(order.traveler, game.city(order.cityId));
    }
    if(!validMemories(game.state.lastBattleReport?.newStories))throw Error('同袍故事记录损坏');
    for(const b of [game.state.battle,game.state.rivalBattle])if(b?.buildRules)validateFields(b);
    validateBuilds(game.state,game.state.battle);
    validateBuilds(game.state,game.state.rivalBattle);
    validateLocalUnits(game,game.state.battle);
    validateLocalUnits(game,game.state.rivalBattle);
    validateService(game.state.battle);
    validateService(game.state.rivalBattle);
    validateAlliedBattle(game,game.state.battle,canCombine);
    validateAlliedBattle(game,game.state.rivalBattle,canCombine);
    const history = game.state.chronicle?.officers;
    if (history && Object.values(history).some(o => !o.career)) {
      const resume = g => {
        if (Object.hasOwn(history, g.id) && !history[g.id].career) recordCampaignOfficer(game.state, g);
      };
      for (const city of game.cities) city.generals.forEach(resume);
      for (const order of game.orders) if (!order.resolved && order.traveler) resume(order.traveler);
    }
    validateGrowth(game.state);
    validateSaga(game.state);
    validateTactics(game.state);
    validateCommand(game.state);
    if (game.state.ruleset==='baye2') {
      for (const city of game.ownedCities()) {
        delete city.domesticDelegation?.governor;
        city.governor=governorFor(game,city)?.name || '';
      }
    }
    game.state.version = 8;
    return game;
  }

  random(stream = 'world') {
    return this.state.random ? draw(this.state.random, stream) : Math.random();
  }

  roll(max, stream = 'world') {
    return Math.floor(this.random(stream) * max);
  }

  get cities() { return this.state.cities; }
  get player() { return this.state.player; }
  get rules() { return this.state.ruleset==='baye2' ? ORDER_RULES : classicRules; }
  get battle() { return this.state.battle; }
  get orders() { return this.state.orders; }
  get reports() { return this.state.reports; }
  get worldHistory() { return this.state.worldHistory; }
  good(name) { return this.state.goods.find(good => good.name === name); }
  itemBonus(general, key) { return (general.equipment || []).reduce((sum, item) => sum + (this.good(item.name)?.[key] || 0), 0); }
  force(general) { return general.force + this.itemBonus(general, 'force'); }
  intelligence(general) { return general.intelligence + this.itemBonus(general, 'intelligence'); }
  maxTroops(general) { return general.leadership != null ? capacity(general.level,commandOf(general)) : general.level * 130 + this.force(general) * 10 + this.intelligence(general) * 10; }
  developmentGain(general, multiplier = 2 + this.roll(4)) {
    const iq = this.state.ruleset==='baye2'?developmentAbility(this,general):this.intelligence(general);
    return Math.floor(iq / 10) * multiplier + Math.floor(iq / 2);
  }
  itemUseError(general, good) {
    if (!good) return '道具配置缺失';
    const restriction = equipmentRestriction(good.name, general.armsType);
    if (good.type !== '使用' && restriction) return restriction;
    if (good.type !== '使用' && general.equipment.length >= 2) return '这名武将已装备两件道具';
    if(this.state.ruleset==='baye2' && good.type==='装备'){
      if(general.equipment.some(i=>i.name===good.name))return '不能重复装备同名道具';
      if(good.speed && this.itemBonus(general,'speed'))return '已有坐骑，请更换或卸下原坐骑';
    }
    if (good.armyType && this.state.ruleset==='baye2') return sealError(this,general,good);
    if (good.name === '铁骑兵符' && this.force(general) < 90) return '需要武力至少 90';
    if (good.name === '太玄兵符' && this.intelligence(general) < 90) return '需要智力至少 90';
    if (good.armyType) {
      const equipped = general.equipment.find(item =>
        (isArcherWeapon(item.name) || item.name === '走舸') && equipmentRestriction(item.name, good.armyType));
      if (equipped) return `请先卸下${equipped.name}`;
    }
    return restriction;
  }

  itemTargets(city, action) {
    return city.generals.filter(person => (person.owner === this.player && person.status === 'active') ||
      (action === 'confiscate' && person.status === 'captive'));
  }

  equipmentReplacements(city, general, good) {
    const { ruleset, winner, pendingMonth, rivalBattle, succession } = this.state;
    if (ruleset !== 'baye2' || this.battle || winner || pendingMonth || rivalBattle || succession ||
        !city || city.owner !== this.player || city.acted || good?.type !== '装备' ||
        !city.generals.includes(general) || general?.owner !== city.owner || general.status !== 'active' ||
        this.orderFor(general.id) || general.equipment.some(i=>i.name===good.name)) return [];
    const switchMount=general.equipment.length===1 && good.speed && this.itemBonus(general,'speed');
    if(general.equipment.length!==2 && !switchMount)return [];
    return general.equipment.filter(old => !this.itemUseError({
      ...general, equipment: general.equipment.filter(item => item !== old)
    }, good));
  }

  grantOptions(cityId,personId) {
    const city=this.city(cityId);
    if(city?.owner!==this.player || this.state.pendingMonth || this.battle || this.state.winner ||
      this.state.succession || this.state.rivalBattle)return [];
    const person=this.itemTargets(city,'give').find(p=>p.id===personId);
    return person?city.items.filter(item=>item.found && !this.itemUseError(person,this.good(item.name))):[];
  }

  awardableItem(cityId, itemId) {
    const city = this.city(cityId);
    if (!city || city.owner !== this.player || this.battle || this.state.winner || this.state.pendingMonth ||
      this.state.rivalBattle || this.state.succession) return null;
    const item = city.items.find(candidate => candidate.id === itemId && candidate.found);
    const good = item && this.good(item.name);
    return good && this.itemTargets(city, 'give').some(person =>
      !this.itemUseError(person, good) || this.equipmentReplacements(city, person, good).length) ? item : null;
  }

  loyaltyAfterItemGrant(city, general) {
    return general.name === city.owner ? general.loyalty : clamp(general.loyalty + 8, 0, 100);
  }

  grantCityItem(city, general, itemId, replaceId) {
    const index = city.items.findIndex(item => item.id === itemId && item.found);
    if (index < 0) throw new Error('本城没有这件可赏赐的道具');
    const item = city.items[index], good = this.good(item.name);
    const replacing = replaceId != null;
    const replaced = replacing && this.equipmentReplacements(city, general, good).find(item => item.id === replaceId);
    const error = replacing ? (replaced ? '' : '所选装备已无法更换，请重新选择') : this.itemUseError(general, good);
    if (error) throw new Error(error);
    if (good.type === '使用') {
      if(this.state.ruleset==='baye2') consumeItem(this.state,city,general,item);
      if (good.armyType) {
        if(this.state.ruleset==='baye2')switchArmy(this,city,general,good.armyType);
        else general.armsType = good.armyType;
      }
      general.force += good.force || 0;
      general.intelligence += good.intelligence || 0;
    } else {
      const equipment = { id: item.id, name: item.name, ...(item.origin && {origin:item.origin}), ...(item.recovered && {recovered:item.recovered}) };
      if (replaced) general.equipment.splice(general.equipment.indexOf(replaced), 1, equipment);
      else general.equipment.push(equipment);
    }
    city.items.splice(index, 1);
    if (replaced) city.items.push({ ...replaced, found: true });
    else general.loyalty = this.loyaltyAfterItemGrant(city, general);
    if (city.owner === this.player) recordCampaignItem(this.state, item.name);
    recordCampaignOfficer(this.state, general);
    careerEvent(this.state, general, (replaced ? '换上' : good.type === '使用' ? '领用' : '获赐') + item.name, 'award', city.name);
    return { item, good, replaced };
  }

  manageItem(cityId, personId, itemId, action, replaceId) {
    const city = this.city(cityId);
    if (!city || city.owner !== this.player || this.battle || this.state.winner) throw new Error('当前无法管理该城道具');
    const general = this.itemTargets(city, action).find(person => person.id === personId);
    if (action === 'give') {
      if (!general) throw new Error('请选择本城武将');
      const loyaltyBefore = general.loyalty;
      const { item, good, replaced } = this.grantCityItem(city, general, itemId, replaceId);
      if (replaced) {
        const summary = `${general.name}换上${item.name}，${replaced.name}退回${city.name}府库。`;
        this.log(summary);
        return this.report({ type: '道具', cityId: city.id, personId: general.id, personName: general.name }, summary,
          { status: 'success', label: '已换装', summary, itemName: item.name });
      }
      this.log(`${city.name}将${item.name}赏赐给${general.name}。`);
      const returned = good.armyType && general.drill?.returned?.length ? '，'+general.drill.returned.join('、')+'已退回府库' : '';
      const result = good.type === '使用'
        ? `使用${item.name}${good.armyType ? `，兵种变为${general.armsType}${returned}` : `，武力 ${this.force(general)}、智力 ${this.intelligence(general)}`}`
        : `装备${item.name}`;
      return this.report({ type: '道具', cityId: city.id, personId: general.id, personName: general.name }, `${general.name}${result}；忠诚 ${general.loyalty}。`,
        { status: 'success', label: '已赏赐', summary: `${result}。`,
          dialogue: general.name === this.player ? '' : this.officerDialogue('grant', general, item.name),
          metrics: [change('忠诚', loyaltyBefore, general.loyalty)] });
    }
    if (action === 'confiscate') {
      if (!general || city.acted || this.orderFor(personId)) throw new Error('请选择本城俘虏或本月尚未接令的己方武将');
      const index = general.equipment.findIndex(item => item.id === itemId);
      if (index < 0) throw new Error('这名武将未装备该道具');
      const [item] = general.equipment.splice(index, 1);
      const loyaltyBefore = general.loyalty;
      if(this.state.ruleset==='baye2' && general.status==='captive')
        item.recovered=city.name+' · 从'+general.name+'处收缴';
      city.items.push({ ...item, found: true });
      recordCampaignItem(this.state, item.name);
      recordCampaignOfficer(this.state, general);
      careerEvent(this.state, general, item.name + '收归府库', 'service', city.name);
      if (general.name !== this.player) general.loyalty = clamp(general.loyalty - 20, 0, 100);
      this.log(`${city.name}没收${general.name}的${item.name}。`);
      const dialogue = general.name === this.player ? ''
        : this.officerDialogue(general.status === 'captive' ? 'confiscateCaptive' : 'confiscate', general, item.name);
      return this.report({ type: '道具', cityId: city.id, personId: general.id, personName: general.name }, `没收${general.name}的${item.name}，已入${city.name}库；忠诚 ${general.loyalty}。`,
        { status: 'success', label: '已没收', summary: `${item.name}已入${city.name}道具库。`, dialogue,
          metrics: [change('忠诚', loyaltyBefore, general.loyalty)] });
    }
    throw new Error('未知道具操作');
  }
  captureGeneral(general, location) {
    clearParley(general);
    if(this.state.ruleset==='baye2') general.capturedAt=monthIndex(this.state);
    recordCampaignOfficer(this.state, general);
    if(general.owner===this.player)witness(this.state,general,'captured',location);
    leaveService(this.state, general, '被俘', location);
    general.formerOwner = general.owner;
    general.owner = null;
    general.status = 'captive';
    general.troops = 0;
  }
  releaseGeneral(general, reason = '离队') {
    clearParley(general);
    recordCampaignOfficer(this.state, general);
    leaveService(this.state, general, reason);
    general.owner = null;
    general.formerOwner = null;
    general.status = 'free';
    general.troops = 0;
  }
  changeCustody(city) {
    if(this.state.ruleset!=='baye2') return;
    for(const p of city.generals) if(p.status==='captive') {
      delete p.parley;
      if(!city.owner) this.releaseGeneral(p);
    }
    if(city.owner) this.liberateCaptives(city,city.owner);
  }
  liberateCaptives(city, owner) {
    const liberated = city.generals.filter(general => general.status === 'captive' && general.formerOwner === owner);
    for (const general of liberated) {
      clearParley(general);
      if(this.state.ruleset==='baye2') general.loyalty=Math.min(100,general.loyalty+5);
      general.owner = owner;
      general.formerOwner = null;
      general.status = 'active';
      if(owner===this.player)witness(this.state,general,'rescued',city.name);
      recordCampaignOfficer(this.state, general);
    }
    return liberated;
  }
  totalTroops(city, includeExpeditions = false) {
    return city.troops + this.generals(city.id).reduce((total, general) =>
      total + (includeExpeditions || !this.onExpedition(general.id) ? general.troops || 0 : 0), 0);
  }
  cityIntel(city) {
    const intel = this.state.cityIntel?.[city.id];
    return intel && city.owner !== this.player && intel.owner === city.owner ? intel : null;
  }
  currentCityIntel(city) {
    const intel = this.cityIntel(city);
    return intel?.year === this.state.year && intel.month === this.state.month ? intel : null;
  }
  recordCityIntel(city) {
    const { owner, governor, troops, money, food, farming, farmingLimit, commerce, commerceLimit,
      population, populationLimit, loyalty, disaster } = city;
    const defenders = city.generals.filter(person => person.status === 'active' && person.owner === owner)
      .map(person => {
        const { id, name, armsType, level, troops, loyalty, character } = person;
        // Keep scouted attributes fixed even if the officer changes equipment later.
        return { id, name, armsType, level, troops, loyalty, character,
          ...(Number.isInteger(person.tier) ? {tier:person.tier} : {}),
          ...(person.leadership!=null ? {leadership:commandOf(person)} : {}),
          ...(activeBranch(person)?{branch:activeBranch(person)}:{}),
          force: this.force(person), intelligence: this.intelligence(person) };
      });
    const intel = { owner, governor, troops, totalTroops: this.totalTroops(city, this.state.ruleset==='baye2'), money, food,
      farming, farmingLimit, commerce, commerceLimit, population, populationLimit, loyalty, disaster,
      year: this.state.year, month: this.state.month, defenders };
    rememberScout(this,city.id,intel);
    (this.state.cityIntel ??= {})[city.id] = intel;
    return intel;
  }
  worldSnapshot() {
    const result = new Map();
    for (const city of this.cities) {
      if (!city.owner) continue;
      const faction = result.get(city.owner) || { owner: city.owner, cities: 0, troops: 0, money: 0, food: 0 };
      faction.cities++;
      faction.troops += this.totalTroops(city, true);
      faction.money += city.money;
      faction.food += city.food;
      result.set(city.owner, faction);
    }
    return result;
  }
  migrateCityTroops(city, initialGeneralTroops) {
    const generals = city.owner ? city.generals.filter(general => general.owner === city.owner) : [];
    const share = initialGeneralTroops ?? (generals.length ? Math.floor(city.troops / generals.length) : 0);
    for (const general of city.generals) {
      general.level ??= 1;
      general.experience ??= 0;
      general.troops ??= 0;
    }
    for (const general of generals) {
      const assigned = Math.min(share, this.maxTroops(general));
      general.troops = assigned;
      city.troops -= assigned;
    }
  }
  city(id) { return this.cities.find(city => city.id === Number(id)); }
  localBenefit(city,key) {
    return this.state.ruleset==='baye2' && city?.owner ? specialtyEffect(city,key) : 0;
  }
  grainPrice(city,direction) {
    return direction==='buy' ? 5-this.localBenefit(city,'buy') : 2+this.localBenefit(city,'sell');
  }
  exchangeLimit(city,direction) {
    const price=this.grainPrice(city,direction);
    return direction==='buy' ? Math.floor(city.money/price) :
      Math.max(0,Math.min(city.food,Math.floor((30000-city.money)/price)));
  }
  adjacent(city) {
    return (EXPEDITION_NEIGHBORS[city.name] || []).map(name => this.cities.find(neighbor => neighbor.name === name)).filter(Boolean);
  }
  expeditionTargets(city) {
    return this.adjacent(city).filter(target => target.owner !== city.owner && !isProtected(this,city.owner,target.owner));
  }
  ownedCities() { return this.cities.filter(city => city.owner === this.player); }
  transportTargets(cityId) {
    const source = this.city(cityId);
    if (!source || source.owner !== this.player) return [];
    const reached = new Set([source.id]);
    const queue = [{ city: source, distance: 0 }];
    const targets = [];
    for (let index = 0; index < queue.length; index++) {
      const { city, distance } = queue[index];
      for (const neighbor of this.adjacent(city)) {
        if (neighbor.owner !== this.player || reached.has(neighbor.id)) continue;
        reached.add(neighbor.id);
        const next = { city: neighbor, distance: distance + 1 };
        targets.push(next);
        queue.push(next);
      }
    }
    return targets.sort((a, b) => a.distance - b.distance || a.city.id - b.city.id);
  }
  persuasion(officer) {
    return this.intelligence(officer)+(this.state.ruleset==='baye2'?civilTalent(officer)?.speech||0:0);
  }
  diplomacyThreshold(officer,target,type) {
    const diff=this.persuasion(officer)-this.intelligence(target);
    const city=type==='canvass' && this.city(officer.cityId);
    const bonus=city && city.owner===officer.owner ? this.localBenefit(city,'canvass') : 0;
    return clamp(diff+(type==='canvass'?25+bonus:50),0,99);
  }
  surrenderChance(officer, captive) {
    if(this.state.ruleset==='baye2') return parleyChance(this,officer,captive);
    const first = clamp(50 + this.persuasion(officer) - this.intelligence(captive), 0, 100);
    if (captive.loyalty > 60) return 0;
    const modifier = [2, 5, 4, 3, 1][captive.character] || 2;
    return Math.round(first * (1 - Math.floor(captive.loyalty / modifier) / 100));
  }
  attemptSurrender(officer, captive) {
    if(this.state.ruleset==='baye2') {
      const chance=this.surrenderChance(officer,captive);
      if(!chance || this.roll(100)>=chance) return false;
      clearParley(captive);
      captive.owner=officer.owner;
      captive.status='active';
      captive.formerOwner=null;
      captive.loyalty=50+this.roll(30);
      recordCampaignOfficer(this.state,captive);
      return true;
    }
    const first = clamp(50 + this.persuasion(officer) - this.intelligence(captive), 0, 100);
    if (this.random() * 100 >= first) return false;
    const loyalty = captive.loyalty;
    captive.loyalty = Math.max(0, loyalty - Math.floor(loyalty / 10));
    if (loyalty > 60) return false;
    const modifier = [2, 5, 4, 3, 1][captive.character] || 2;
    if (this.random() * 100 < Math.floor(loyalty / modifier)) return false;
    captive.owner = officer.owner;
    captive.status = 'active';
    captive.formerOwner = null;
    captive.loyalty = 40 + Math.floor(this.random() * 40);
    recordCampaignOfficer(this.state, captive);
    return true;
  }
  reportSurrenderAttempt(order, city, officer, captive, remaining = 0) {
    const loyaltyBefore = captive.loyalty;
    const dialogue = this.officerDialogue('surrender', officer, captive.name);
    if (this.attemptSurrender(officer, captive)) {
      civicDeed(this.state, officer, '劝降' + captive.name);
      this.log(`${officer.name}劝降${captive.name}成功，已加入${city.name}。`);
      const released = remaining ? `其余 ${remaining} 名武将无需劝降，仍可接令。` : '';
      return this.report(order, `${captive.name}接受招降，成为我方武将，忠诚 ${captive.loyalty}。${released}`,
        { status: 'success', label: '武将加入', joinedName: captive.name, unattempted: remaining, summary: `${captive.name}已加入我方。${released}`,
          dialogue, reply: { name: captive.name, armsType: captive.armsType, owner: captive.owner, line: this.officerDialogue('join', captive) },
          metrics: [metric('忠诚', captive.loyalty)] });
    }
    this.log(`${officer.name}劝降${captive.name}未成。`);
    if(this.state.ruleset==='baye2') {
      const why=remaining?'下一位使者将继续劝说。':decline(this,captive);
      const summary=captive.name+'拒绝招降，'+why;
      return this.report(order,summary,{status:'failure',label:'拒绝归降',summary,dialogue,
        reply:{name:captive.name,armsType:captive.armsType,owner:null,line:this.officerDialogue('decline',captive)+' '+why}});
    }
    const loyalty = captive.loyalty === loyaltyBefore ? `忠诚仍为 ${captive.loyalty}` : `忠诚降至 ${captive.loyalty}`;
    return this.report(order, `${captive.name}拒绝招降，${loyalty}。`,
      { status: 'failure', label: '拒绝归降', summary: `${captive.name}拒绝招降。`,
        dialogue, reply: { name: captive.name, armsType: captive.armsType, owner: captive.owner, line: this.officerDialogue('decline', captive) },
        metrics: [change('忠诚', loyaltyBefore, captive.loyalty)] });
  }
  diplomacyChance(officer, target, type, legacy=false) {
    if(!legacy && this.state.ruleset==='baye2'){
      if(type==='alienate')return target.loyalty>0?100:0;
      if(type==='canvass')return canvassChance(this,officer,target);
    }
    const iqThreshold = this.diplomacyThreshold(officer,target,type);
    const iqChance = Math.min(100, iqThreshold + 1);
    const loyaltyChance = type === 'induce' ? 100 : 100 - clamp(target.loyalty || 0, 0, 100);
    const characterChance = Math.min(100, (DIPLOMACY_CHARACTER_ODDS[type]?.[target.character] ?? 0) + 1);
    const percent=iqChance * loyaltyChance * characterChance / 10000;
    return !legacy && this.state.ruleset==='baye2' && percent>0 && percent<1?percent:Math.round(percent);
  }
  rollDiplomacy(officer, target, type, legacy=false) {
    if(!legacy && this.state.ruleset==='baye2' && type==='alienate')return target.loyalty>0;
    if(!legacy && this.state.ruleset==='baye2' && type==='canvass'){
      const chance=canvassChance(this,officer,target);
      return chance>0 && this.random()*100<chance;
    }
    const threshold = this.diplomacyThreshold(officer,target,type);
    if (Math.floor(this.random() * 100) > threshold) return false;
    if (type !== 'induce' && Math.floor(this.random() * 100) < (target.loyalty || 0)) return false;
    return Math.floor(this.random() * 100) <= (DIPLOMACY_CHARACTER_ODDS[type]?.[target.character] ?? 0);
  }
  resolveDiplomacy(order, officer, target, targetCity, targetOwner) {
    const type = order.type;
    if (type === 'induce') {
      if (target.name === this.player) return { status: 'failure', text: '玩家君主不能被劝降。' };
      const ourCities = this.cities.filter(city => city.owner === officer.owner);
      const enemyCities = this.cities.filter(city => city.owner === targetOwner);
      const plan=this.state.ruleset==='baye2' && order.envoyRules!==0 ? induceBalance(this,targetOwner,order) : null;
      if(plan?.reason)return {status:'cancelled',text:plan.reason};
      const enoughPower = !!plan || ourCities.length >= enemyCities.length * 2;
      const succeeded = enoughPower && this.rollDiplomacy(officer, target, type);
      const metrics = [metric('我方城池', ourCities.length), metric('对方城池', enemyCities.length)];
      if(plan && !succeeded)return {status:'failure',metrics,text:`劝降${targetOwner}失败，${targetOwner}拒绝归顺。`,
        summary:`${targetOwner}拒绝归顺，综合实力对比 ${plan.comparison}。`};
      if(plan){
        // Cancel prepaid rival columns while their source still belongs to
        // the old ruler. Return supplies once, then transfer the garrisons.
        for(const pending of this.orders){
          if(pending.resolved || pending.owner!==targetOwner || pending.type!=='battle')continue;
          this.cancelExpedition(this.city(pending.cityId),this.city(pending.targetId),pending,'君主归顺');
          pending.resolved=true;
        }
      }
      if (!succeeded) return { status: 'failure', metrics, text: enoughPower
        ? `劝降${targetOwner}失败（我方 ${ourCities.length} 城，对方 ${enemyCities.length} 城；${target.name}性格：${CHARACTER_NAMES[target.character] || '未知'}）。`
        : `劝降失败：需我方城池数至少为${targetOwner}的两倍（我方 ${ourCities.length} 城，对方 ${enemyCities.length} 城）。`,
        summary: enoughPower ? `${targetOwner}拒绝归顺（性格：${CHARACTER_NAMES[target.character] || '未知'}）。` : `我方城池数须至少达到${targetOwner}的两倍。` };
      for (const city of enemyCities) {
        city.owner = officer.owner;
        resetAdministration(this,city);
        this.changeCustody(city);
        for (const general of city.generals) {
          if (general.owner === targetOwner && general.status === 'active'){
            general.owner = officer.owner;
            if(plan && officer.owner===this.player)forgetContact(this,general.id);
          }
        }
      }
      for (const city of this.cities) for (const general of city.generals) {
        if (general.owner === targetOwner && general.status === 'free') {
          general.owner = null;
          general.formerOwner = null;
        }
      }
      if(plan)reconcileDiplomacy(this);
      if (officer.owner === this.player) {
        recordCampaignHoldings(this.state);
        civicDeed(this.state, officer, '说服' + targetOwner + '率' + enemyCities.length + '城归顺');
        recordCampaignCityGain(this.state, 'diplomacy', enemyCities.map(city => city.name), officer);
      }
      this.checkWinner();
      return { status: 'success', text: `${targetOwner}接受劝降，${enemyCities.length} 座城池及其在城武将归顺${officer.owner}。`,
        summary: `${targetOwner}及其在城武将已归顺${officer.owner}。`, metrics: [metric('归顺城池', enemyCities.length)] };
    }
    if (!targetCity || target.status !== 'active' || target.owner !== targetOwner) {
      return { status: 'cancelled', text: '外交目标已变动，行动未能生效。' };
    }
    const modern=this.state.ruleset==='baye2' && order.envoyRules!==0;
    if (type === 'alienate' && this.rollDiplomacy(officer, target, type,!modern)) {
      const before = target.loyalty || 0;
      const loss=modern?alienationLoss(this,officer,target):4;
      target.loyalty = Math.max(0, before - loss);
      if(modern)noteLoss(this,order,loss);
      return { status: 'success', text: `离间成功：${target.name}对${targetOwner}的忠诚 ${before} → ${target.loyalty}。`,
        summary: `${target.name}对${targetOwner}的忠诚下降。`, metrics: [change('忠诚', before, target.loyalty)] };
    }
    if (type === 'canvass' && this.rollDiplomacy(officer, target, type,!modern)) {
      if (target.name === targetOwner) return { status: 'failure', text: '目标为势力君主，需使用劝降。' };
      if(modern && officer.owner===this.player)forgetContact(this,target.id);
      const sourceCity = targetCity;
      sourceCity.generals.splice(sourceCity.generals.indexOf(target), 1);
      if (sourceCity.governor === target.name) sourceCity.governor = sourceCity.generals.find(person => person.owner === targetOwner && person.status === 'active')?.name || targetOwner;
      if(target.owner===this.player)witness(this.state,target,'betrayed',targetCity.name,officer.owner);
      leaveService(this.state, target, '改投' + officer.owner, targetCity.name);
      target.owner = officer.owner;
      target.formerOwner = null;
      target.status = 'active';
      target.loyalty = 40 + Math.floor(this.random() * 40);
      target.cityId = order.cityId;
      this.city(order.cityId).generals.push(target);
      recordCampaignOfficer(this.state, target);
      civicDeed(this.state, officer, '招揽' + target.name);
      return { status: 'success', label: '武将加入', joinedName: target.name, text: `招揽成功：${target.name}离开${targetOwner}，加入${officer.owner}，忠诚 ${target.loyalty}。`,
        summary: `${target.name}离开${targetOwner}，已加入${officer.owner}。`, metrics: [metric('忠诚', target.loyalty)] };
    }
    if (type === 'counterespionage' && this.rollDiplomacy(officer, target, type)) {
      if (target.name === targetOwner || targetCity.governor !== target.name) return { status: 'failure', text: '目标不是敌方城池太守。' };
      targetCity.owner = target.name;
      resetAdministration(this,targetCity);
      this.changeCustody(targetCity);
      targetCity.governor = target.name;
      for (const general of targetCity.generals) {
        if (general.owner === targetOwner && general.status === 'active') {
          if(general.owner===this.player)witness(this.state,general,'betrayed',targetCity.name);
          leaveService(this.state, general, '随城自立', targetCity.name);
          general.owner = target.name;
        }
      }
      return { status: 'success', label: '太守自立', text: `策反成功：${target.name}反叛${targetOwner}，在${targetCity.name}自立。该城守将转而效忠新主。` };
    }
    return { status: 'failure', text: `${ORDER_RULES[type].label}${target.name}未能成功（交涉、忠诚及性格影响成功率；目标性格：${CHARACTER_NAMES[target.character] || '未知'}）。` };
  }
  treatTargetReason(city, general) {
    if (!city || city.owner !== this.player || this.battle || this.state.winner) return '当前无法宴请';
    if (!general || general.owner !== this.player || general.status !== 'active' || !city.generals.includes(general)) return '请选择本城武将';
    if (general.stamina >= 100 && (general.name === this.player || general.loyalty >= 100)) {
      return general.name === this.player ? '体力已满' : '体力、忠诚已满';
    }
    return '';
  }

  treatGeneral(cityId, personId) {
    const city = this.city(cityId);
    const general = city?.generals.find(person => person.id === personId);
    const reason = this.treatTargetReason(city, general);
    if (reason) throw new Error(reason);
    if (city.money < BANQUET_COST) throw new Error(`宴请需要 ${BANQUET_COST} 金`);
    const before = general.stamina, loyaltyBefore = general.loyalty;
    city.money -= BANQUET_COST;
    general.stamina = Math.min(100, general.stamina + (this.state.ruleset==='baye2'?BANQUET_STAMINA:50));
    if (general.name !== this.player) general.loyalty = Math.min(100, general.loyalty + 1);
    this.log(`${city.name}宴请${general.name}，体力 ${before} → ${general.stamina}。`);
    return this.report({ type: '宴请', cityId: city.id, personId, personName: general.name }, `体力 ${before} → ${general.stamina}，忠诚 ${loyaltyBefore} → ${general.loyalty}；支出 ${BANQUET_COST} 金。`,
      { status: 'success',
        dialogue: general.name === this.player ? '' : this.officerDialogue(general.stamina > before ? 'banquetRested' : 'banquet', general),
        metrics: [change('体力', before, general.stamina), change('忠诚', loyaltyBefore, general.loyalty), metric('支出', BANQUET_COST, '金')] });
  }
  disposalTargets(cityId, action) {
    const city = this.city(cityId);
    if (!city || city.owner !== this.player || this.battle || this.state.winner) return [];
    if (action === 'execute') return city.generals.filter(person => person.status === 'captive');
    if (action !== 'banish') return [];
    return city.generals.filter(person => person.name !== this.player && (person.status === 'captive' ||
      person.owner === this.player && person.status === 'active' && !city.acted && !this.orderFor(person.id)));
  }

  banishmentReason(people) {
    const expelled = new Set(people.filter(person => person.owner === this.player && person.status === 'active').map(person => person.id));
    if (!expelled.size) return '';
    const hasRemaining = this.ownedCities().some(city => this.generals(city.id).some(person => !expelled.has(person.id))) ||
      this.orders.some(order => !order.resolved && order.traveler?.owner === this.player && order.traveler.status === 'active');
    return hasRemaining ? '' : '势力须至少保留一名在任武将';
  }

  disposeGenerals(cityId, personIds, action) {
    const city = this.city(cityId);
    if (!city || city.owner !== this.player || this.battle || this.state.winner) throw new Error('当前无法处置武将');
    if (!['execute', 'banish'].includes(action)) throw new Error('未知处置方式');
    if (!Array.isArray(personIds) || !personIds.length) throw new Error('请至少选择一名武将');
    const eligible = new Map(this.disposalTargets(cityId, action).map(person => [person.id, person]));
    const selected = [...new Set(personIds)].map(id => eligible.get(id));
    const executing = action === 'execute';
    if (selected.some(person => !person)) throw new Error(executing
      ? '只能处斩本城俘虏，请重新选择'
      : '只能流放本城俘虏或本月未接令的己方武将，君主除外');
    const reason = executing ? '' : this.banishmentReason(selected);
    if (reason) throw new Error(reason);
    const destinations = executing ? [] : this.cities.filter(target => target.id !== city.id);
    if (!executing && !destinations.length) throw new Error('没有可流放的目的城池');

    return selected.map(general => {
      city.generals.splice(city.generals.indexOf(general), 1);
      let result, detail;
      if (executing) {
        for(const item of general.equipment) {
          if(this.state.ruleset==='baye2') {
            item.recovered=city.name+' · '+general.name+'遗物';
            recordCampaignItem(this.state,item.name);
          }
          city.items.push({...item,found:true});
        }
        result = `${general.name}已被处斩${general.equipment.length ? `，${general.equipment.map(item => item.name).join('、')}留在${city.name}道具库` : ''}。`;
        detail = { status: 'success', label: '已处斩',
          dialogue: this.officerDialogue('execute', general),
          speaker: { armsType: general.armsType, owner: general.owner },
          summary: general.equipment.length ? `${general.equipment.map(item => item.name).join('、')}已入${city.name}道具库。` : '' };
      } else {
        const returnedTroops = general.troops;
        if (returnedTroops) city.troops += returnedTroops;
        const destination = destinations[Math.floor(this.random() * destinations.length)];
        this.releaseGeneral(general, '被流放');
        general.cityId = destination.id;
        destination.generals.push(general);
        result = `${general.name}已被流放，成为在野武将，去向不明${returnedTroops ? `；原带 ${returnedTroops} 兵已归还本城后备兵` : ''}。`;
        detail = { status: 'success', label: '已流放', summary: '成为在野武将，去向不明。',
          metrics: returnedTroops ? [metric('返还后备兵', returnedTroops)] : [] };
      }
      this.log(`${city.name}：${result}`);
      return this.report({ type: executing ? '处斩' : '流放', cityId: city.id, personId: general.id, personName: general.name }, result, detail);
    });
  }
  generals(cityId) {
    const city = this.city(cityId);
    return city?.owner ? city.generals.filter(general => general.owner === city.owner && general.status === 'active') : [];
  }
  orderFor(personId) { return this.orders.find(order => order.personId === personId || order.personIds?.includes(personId)); }
  onExpedition(personId) {
    const order = this.orderFor(personId);
    return order?.type === 'battle' && !order.resolved;
  }
  availableGenerals(cityId, type = 'farm', roster = this.generals(cityId)) {
    const city = this.city(cityId);
    if (!city || !city.owner || city.acted) return [];
    const stamina = this.rules[type]?.stamina ?? 8;
    return roster.filter(general => !this.orderFor(general.id) && general.stamina >= stamina && (type !== 'battle' || general.troops > 0));
  }
  rankedGenerals(cityId, type, options = {}) {
    const city = this.city(cityId);
    if (!city || !ORDER_RULES[type]) return [];
    const availableIds = new Set(this.availableGenerals(cityId, type).map(general => general.id));
    const captive = type === 'surrender' ? city.generals.find(general => general.id === options.targetId && general.status === 'captive') : null;
    const ranked = this.generals(cityId).map(general => {
      const available = availableIds.has(general.id);
      let score, reason;
      if (type === 'farm' || type === 'trade') {
        const ability=this.state.ruleset==='baye2'?developmentAbility(this,general):this.intelligence(general);
        const gains=[2,3,4,5].map(roll=>this.developmentGain(general,roll));
        score=gains.reduce((sum,n)=>sum+n,0)/4;
        const field=type==='farm'?'farming':'commerce';
        const room=Math.max(0,city[field+'Limit']-city[field]);
        const low=Math.min(room,gains[0]), high=Math.min(room,gains[3]);
        reason='开发能力 '+ability+' · 预计提升 '+low+(high>low?'～'+high:'');
      } else if (type==='search' && this.state.ruleset==='baye2') {
        ({score,reason}=searchMerit(this,city,general,options.direction));
      } else if (type === 'search' || type === 'investigate') {
        score = this.intelligence(general);
        reason = type === 'investigate' ? `智力 ${score}` : `智力 ${score} · 寻访人才、道具与资源更有利`;
      } else if (type === 'surrender') {
        const chance = captive ? this.surrenderChance(general, captive) : 0;
        const ability=this.state.ruleset==='baye2'?'交涉 '+this.persuasion(general):'智力 '+this.intelligence(general);
        score = chance * 100 + this.persuasion(general);
        reason = captive ? `预计招降成功率 ${chance}% · ${ability}` : ability;
      } else if (DIPLOMACY_TYPES.has(type)) {
        const targetCity = this.city(options.targetCityId);
        const target = type !== 'induce' && targetCity
          ? knownDefender(this,targetCity,options.targetId,type) : null;
        if(target && this.state.ruleset==='baye2' && type==='alienate'){
          score=alienationLoss(this,general,target);
          reason=`预计忠诚 −${score}`;
        }else{
          const estimate=type==='canvass'?projectedContact(this,target,targetCity?.id):target;
          score = estimate ? this.diplomacyChance(general, estimate, type) : this.intelligence(general);
          reason = target ? `预计成功率 ${score}% · 智力 ${this.intelligence(general)}` : `智力 ${this.intelligence(general)}`;
        }
      } else if (type === 'raid') {
        score = this.force(general) + this.intelligence(general);
        reason = `武力 + 智力 ${score} · 月末获得 ${score * 2} 金、${score * 5} 粮`;
      } else if (type === 'battle') {
        const attack = Math.max(80, Math.floor(this.force(general) * 2.8 + general.troops * 0.28));
        score = general.troops + attack * 2;
        reason = `带兵 ${general.troops} · 武力 ${this.force(general)} · 智力 ${this.intelligence(general)} · 平地伤害约 ${attack}`;
      } else {
        score = -Math.max(this.intelligence(general), this.force(general));
        reason = '指令收益固定 · 优先使用非专精武将';
      }
      const order = this.orderFor(general.id);
      const unavailableReason = order ? '本月已接令'
        : city.acted ? '本月已行动'
          : general.stamina < this.rules[type].stamina ? '体力不足'
            : type === 'battle' && !general.troops ? '尚未带兵' : '当前不可接令';
      return { general, available, score, reason: available ? reason : unavailableReason };
    });
    return ranked.sort((a, b) => Number(b.available) - Number(a.available) || b.score - a.score || b.general.stamina - a.general.stamina || a.general.id.localeCompare(b.general.id));
  }
  availableCount(cityId) { return this.availableGenerals(cityId).length; }
  log(message) { this.state.messages.unshift(message); this.state.messages.length = Math.min(7, this.state.messages.length); }
  officerDialogueTurns() {
    const turns = this.state.officerDialogueTurns;
    if (!turns || typeof turns !== 'object' || Array.isArray(turns)) this.state.officerDialogueTurns = {};
    return this.state.officerDialogueTurns;
  }

  officerDialogue(scene, general, subject) {
    const signature = OFFICER_SIGNATURE_DIALOGUE[general.name]?.[scene];
    if (signature) {
      const turns = this.officerDialogueTurns();
      const key = general.name + ':' + scene;
      const genericTurn = turns[key] === true;
      turns[key] = !genericTurn;
      if (!genericTurn) return typeof signature === 'function' ? signature(subject) : signature;
    }
    const lines = OFFICER_DIALOGUE[scene].map(line => typeof line === 'function' ? line(subject) : line);
    const recent = this.reports.flatMap(({ resultDetail }) => [resultDetail?.dialogue, resultDetail?.reply?.line]);
    return chooseDialogue(lines, general.character, recent);
  }
  report(order, result, resultDetail) {
    const report = {
      type: order.type, cityId: order.cityId, personId: order.personId,
      personName: order.personName, result, year: this.state.year, month: this.state.month
    };
    order.result = result;
    if (order.type === 'transport' || order.type === 'move') report.destinationId = order.targetId;
    if (DIPLOMACY_TYPES.has(order.type)) report.destinationId = order.targetCityId;
    if (order.type==='induce' && order.targetOwner)report.targetOwner=order.targetOwner;
    if (resultDetail) order.resultDetail = report.resultDetail = resultDetail;
    this.reports.unshift(report);
    this.reports.length = Math.min(80, this.reports.length);
    return report;
  }

  distribute(cityId, personId, amount) {
    const city = this.city(cityId);
    if (!city || city.owner !== this.player || this.battle || this.state.winner) throw new Error('当前无法在该城分配兵力');
    const general = city.generals.find(person => person.id === personId && person.owner === this.player && person.status === 'active');
    if (!general || this.onExpedition(personId)) throw new Error('请选择尚未出征的本城武将');
    const max = Math.min(this.maxTroops(general), city.troops + general.troops);
    if (!Number.isSafeInteger(amount) || amount < 0 || amount > max) throw new Error(`可设置的带兵数为 0 至 ${max}`);
    const before = general.troops;
    city.troops += before - amount;
    general.troops = amount;
    this.log(`${general.name}在${city.name}调整带兵 ${before} → ${amount}，后备兵 ${city.troops}。`);
    return { before, after: amount, reserve: city.troops };
  }

  distributionPlan(cityId, march) {
    const city = this.city(cityId);
    if (city?.owner !== this.player) return { rows: [], assigned: 0, count: 0, transferred: 0, reserve: 0 };
    const rows = this.generals(cityId).map(person => ({
      person,
      vacancy: Math.max(0, this.maxTroops(person) - person.troops),
      onExpedition: this.onExpedition(person.id),
      amount: 0
    })).sort((a, b) => compareRoster(this, a.person, b.person));
    // Keep a border garrison so the highest-ranked officer can still march.
    if (this.state.ruleset === 'baye2' && (march || (city.troops > 0 && this.expeditionTargets(city).some(t => t.owner)))) {
      return distributeForMarch(this, city, rows, march ?? {});
    }
    let reserve = city.troops;
    let count = 0;
    // Only the manual distribution command can release an officer's troops.
    for (const row of rows) {
      if (!reserve) break;
      if (row.onExpedition || !row.vacancy) continue;
      row.amount = Math.min(reserve, row.vacancy);
      reserve -= row.amount;
      count++;
    }
    return { rows, assigned: city.troops - reserve, count, transferred: 0, reserve };
  }

  distributeAll(cityId, march) {
    const city = this.city(cityId);
    if (!city || city.owner !== this.player || this.battle || this.state.winner) throw new Error('当前无法在该城分配兵力');
    const { rows, assigned, count, transferred, reserve } = this.distributionPlan(cityId,march);
    if (assigned) {
      for (const { person, amount } of rows) person.troops += amount;
      city.troops = reserve;
      this.log(`${city.name}为 ${count} 名武将补充 ${assigned} 兵，后备兵剩余 ${reserve}。`);
    }
    return { assigned, count, transferred, reserve };
  }

  action(cityId, type, personId, options) {
    return this.issueOrders(cityId, type, [personId], options)[0];
  }

  issueOrders(cityId, type, personIds, options = {}) {
    const city = this.city(cityId);
    if (!city || city.owner !== this.player) throw new Error('只能治理己方城池');
    if (this.battle || this.state.winner) throw new Error('当前无法执行城市指令');
    const rule = this.rules[type];
    if (!rule || type === 'battle') throw new Error('未知城市指令');
    if (!Array.isArray(personIds) || !personIds.length || new Set(personIds).size !== personIds.length) throw new Error('请选择不同的执行武将');
    const available = this.availableGenerals(cityId, type);
    const selected = personIds.map(id => available.find(general => general.id === id));
    if (selected.some(general => !general)) throw new Error('所选武将本月无法执行该指令');
    const captive = type === 'surrender' ? city.generals.find(general => general.id === options.targetId && general.status === 'captive') : null;
    if (type === 'surrender' && !captive) throw new Error('请选择本城俘虏');
    const modern=this.state.ruleset==='baye2';
    if (modern && captive) {
      const {reason}=audience(this,captive);
      if(reason) throw Error(reason);
      if(selected.length>2) throw Error('一次最多派两人劝降');
    }
    if (modern && type==='search') {
      if(selected.length!==1) throw new Error('普通寻访只需一名武将');
      const reason=searchReason(this,city,options.direction);
      if(reason) throw new Error(reason);
    }
    let route;
    if (modern && type==='investigate') {
      if(selected.length>2) throw new Error('最多一人主办、一人协办');
      const lead=leads(city).find(l=>l.id===options.targetId);
      const reason=checkLead(this,city,lead,selected[0]);
      if(reason) throw new Error(reason);
      validateRoute(lead,options.legendRoute);
      route=legendRoute(city,lead,options.legendRoute);
      if(this.treasureInvestigator(city)) throw new Error('本月已派人追查');
      if(options.continueInquiry && city.tracking && city.tracking.id!==lead.id)
        throw new Error('本城已有逐月委派，请先撤回或选仅本月');
    }
    if ((['exchange','transport','scout'].includes(type) || (!modern && type==='investigate')) && selected.length !== 1) throw new Error(`${rule.label}只能选择一名执行武将`);
    if (!modern && type === 'investigate') {
      if (!options.targetId || this.treasureLead(city)?.id !== options.targetId) throw new Error('这条宝物线索已失效');
      if (this.treasureInvestigator(city)) throw new Error('本月已派武将追查这条线索');
    }
    if (captive && this.orders.some(order => order.type === 'surrender' && order.targetId === captive.id && !order.resolved)) {
      throw new Error('这名俘虏已有待结算的招降政令');
    }
    const exchangeAmount = type === 'exchange' ? Number(options.amount) : 0;
    const exchangeDirection = options.direction;
    let exchangeGold;
    if (type === 'exchange') {
      if (!['buy', 'sell'].includes(exchangeDirection) || !Number.isSafeInteger(exchangeAmount) || exchangeAmount < 1) throw new Error('请选择买粮或卖粮，并输入有效粮食数量');
      const price=this.grainPrice(city,exchangeDirection);
      if (exchangeAmount > this.exchangeLimit(city,exchangeDirection))
        throw new Error(exchangeDirection==='buy' ? `金钱不足，每买 1 粮需要 ${price} 金` : '粮食不足，或卖出后金钱将超过 30000 上限');
      exchangeGold=exchangeAmount*price;
    }
    const cargo = type === 'transport' ? { food: Number(options.food), money: Number(options.money), troops: Number(options.troops) } : null;
    const transportTarget = type === 'transport' ? this.transportTargets(city.id).find(item => item.city.id === Number(options.targetId)) : null;
    const moveTarget = type === 'move' ? this.transportTargets(city.id).find(item => item.city.id === Number(options.targetId)) : null;
    if (type === 'move' && !moveTarget) throw new Error('请选择道路可达的己方城池');
    const scoutTarget = type === 'scout' ? this.city(options.targetId) : null;
    if (type === 'scout' && (!scoutTarget || scoutTarget.id === city.id || scoutTarget.owner === this.player)) throw new Error('请选择一座非己方目标城池');
    const diplomacyTargetCity = type === 'induce'
      ? this.cities.find(target => target.owner === options.targetOwner && target.generals.some(person =>
        person.name === target.owner && person.owner === target.owner && person.status === 'active'))
      : DIPLOMACY_TYPES.has(type) ? this.city(options.targetCityId) : null;
    const diplomacyTargetOwner = type === 'induce' ? options.targetOwner : diplomacyTargetCity?.owner;
    const diplomacyTarget = DIPLOMACY_TYPES.has(type)
      ? type === 'induce'
        ? diplomacyTargetCity?.generals.find(person => person.name === diplomacyTargetOwner && person.owner === diplomacyTargetOwner && person.status === 'active')
        : diplomacyTargetCity?.generals.find(person => person.id === options.targetId)
      : null;
    if (DIPLOMACY_TYPES.has(type)) {
      if (isProtected(this,this.player,diplomacyTargetOwner)) throw Error('尚有条约，请先到「外交 → 盟约管理」查看毁约条件');
      if(modern && type==='induce'){
        if(selected.length!==1)throw Error('劝降只需一名使者');
        const {reason}=induceBalance(this,diplomacyTargetOwner);
        if(reason)throw Error(reason);
      }
      if(usesContacts(this,type)){
        const known=knownDefender(this,diplomacyTargetCity,options.targetId,type);
        if(!known)throw Error('请先侦察目标城池，确认武将去向');
        const reason=contactReason(this,diplomacyTargetCity,diplomacyTargetOwner,options.targetId);
        if(reason)throw Error(reason);
        if(type==='alienate'){
          if(selected.length!==1)throw Error('离间只需一名使者');
          const blocked=alienationReason(this,known,diplomacyTargetOwner);
          if(blocked)throw Error(blocked);
        }else{
          if(selected.length!==1)throw Error('招揽只需一名使者');
          const forecast=projectedContact(this,known,diplomacyTargetCity.id);
          const blocked=canvassReason(this,forecast,diplomacyTargetOwner);
          if(blocked)throw Error(blocked);
        }
      }else if (type !== 'induce' && !knownDefender(this,diplomacyTargetCity,options.targetId,type)) {
        throw new Error('请先侦察目标城池，取得本月情报');
      }
      if (!diplomacyTarget || diplomacyTarget.status !== 'active' || !diplomacyTargetOwner ||
        diplomacyTargetOwner === this.player || diplomacyTarget.owner !== diplomacyTargetOwner) throw new Error('外交目标已不符合行动条件');
      if (type === 'counterespionage' && (diplomacyTarget.name === diplomacyTargetOwner || diplomacyTargetCity.governor !== diplomacyTarget.name)) throw new Error('策反目标必须是敌方城池的太守');
    }
    if (type === 'transport' && (!transportTarget || Object.values(cargo).some(amount => !Number.isSafeInteger(amount) || amount < 0) ||
      !Object.values(cargo).some(Boolean) || cargo.food > city.food || cargo.money > city.money || cargo.troops > city.troops)) {
      throw new Error('请选择道路可达的己方城池，并输入不超过本城库存的粮、金或后备兵');
    }
    let shares=[], totalCost=rule.money*selected.length;
    if (type==='recruit') {
      const cap=levyPerOfficer(city,modern);
      if(options.recruitAmounts!==undefined) {
        const amounts=options.recruitAmounts;
        if(!amounts || typeof amounts!=='object' || Array.isArray(amounts) ||
          Object.keys(amounts).length!==selected.length || selected.some(p=>!Object.hasOwn(amounts,p.id)) ||
          options.recruitTotal!=null || options.recruitAmount!=null) throw Error('请核对每名武将的征兵数量');
        shares=selected.map(p=>amounts[p.id]);
      } else if(options.recruitTotal!=null) {
        // Legacy total-only callers select enough officers for the batch.
        const needed=levyOfficers(city,options.recruitTotal,modern);
        if(needed)selected.splice(needed);
        shares=splitLevy(options.recruitTotal,selected.length);
      } else {
        // AI and delegated orders specify a fixed amount per officer.
        shares=selected.map(()=>Number(options.recruitAmount));
      }
      if(!shares.length || shares.some(n=>!Number.isSafeInteger(n) || n<10 || n%10 || n>cap))
        throw Error(`每名武将征兵须为 10 的倍数，且不超过民忠上限 ${cap} 兵`);
      totalCost=shares.reduce((sum,n)=>sum+n/10,0);
    }
    if (city.money < totalCost) throw new Error(`${selected.length} 名武将执行${rule.label}需要 ${totalCost} 金`);
    if (type === 'farm' && city.farming >= city.farmingLimit) throw new Error('农业已达上限');
    if (type === 'trade' && city.commerce >= city.commerceLimit) throw new Error('商业已达上限');
    if (type === 'govern' && city.disaster >= 100 && !city.calamity && !city.famine) throw new Error('防灾已达上限');
    if (type === 'patrol' && city.loyalty >= 100 && city.population >= city.populationLimit) throw new Error('民忠和人口均已达上限');
    if(modern && type==='investigate' && options.continueInquiry)
      city.tracking={id:options.targetId,actor:selected[0].id,paused:false};
    const issued = [];
    for (const [index,general] of selected.entries()) {
      const recruitAmount = shares[index];
      const atLimit = type === 'farm' && city.farming >= city.farmingLimit ||
        type === 'trade' && city.commerce >= city.commerceLimit ||
        type === 'govern' && city.disaster >= 100 && !city.calamity && !city.famine ||
        type === 'patrol' && city.loyalty >= 100 && city.population >= city.populationLimit;
      if (atLimit) {
        const skipped = { type, cityId: city.id, personId: general.id, personName: general.name, resolved: true };
        this.report(skipped, '前一位武将已使城池达到上限，本次未执行，也未扣除金钱和体力。',
          { status: 'skipped', summary: '城池已达上限，金钱与体力未扣除。' });
        issued.push(skipped);
        continue;
      }
      const orderCost = type === 'recruit' ? recruitAmount / 10 : rule.money;
      city.money -= orderCost;
      general.stamina -= rule.stamina;
      const order = { type, cityId: city.id, personId: general.id, personName: general.name, resolved: !MONTH_END_ORDERS.has(type) };
      if (captive) order.targetId = captive.id;
      if (type === 'investigate') {
        if(route) order.legendRoute=route;
        order.targetId = options.targetId;
        if (selected.length===2) {
          if(general===selected[0]) order.assisted=true;
          else order.assistant=true;
        }
      }
      if(modern && type==='search') order.direction=options.direction??'balanced';
      if (DIPLOMACY_TYPES.has(type)) {
        if(modern){order.envoyRules=1;order.owner=this.player;}
        order.targetId = diplomacyTarget.id;
        order.targetCityId = diplomacyTargetCity.id;
        order.targetOwner = diplomacyTargetOwner;
        order.targetName = diplomacyTarget.name;
        order.result = `已下令对${diplomacyTarget.name}执行${rule.label}，月末结算。`;
      }
      if (type === 'transport') {
        order.targetId = transportTarget.city.id;
        order.cargo = cargo;
        if (this.state.ruleset==='baye2') order.convoy = convoyRoute(this,city.id,order.targetId,general);
      }
      if (type === 'move') { order.targetId = moveTarget.city.id; order.traveler = general; city.generals.splice(city.generals.indexOf(general), 1); }
      if (type === 'scout') order.targetId = scoutTarget.id;
      this.orders.push(order);
      issued.push(order);
      switch (type) {
        case 'alienate':
        case 'canvass':
        case 'counterespionage':
        case 'induce': {
          this.log(`${general.name}${order.result}`);
          break;
        }
        case 'scout': {
          const intel = this.recordCityIntel(scoutTarget);
          // A second visit may replace cityIntel. The original order still
          // describes what this officer saw at the time of the first visit.
          order.scoutIntel = intel;
          const detail = scoutTranscript(scoutTarget.name, intel);
          this.report(order, detail, { status: 'success', summary: `已查明${scoutTarget.name}（${intel.owner || '无主'}）的城防。`,
            metrics: [metric('守军', intel.totalTroops, '兵'), metric('后备兵', intel.troops), metric('粮草', intel.food), metric('金钱', intel.money)],
            fullText: true });
          this.log(`${general.name}侦察${scoutTarget.name}，获得城池军情。`);
          break;
        }
        case 'raid':
          order.result = `月末在${city.name}掠夺；民忠、农业、商业将减半。`;
          this.log(`${general.name}受命在${city.name}掠夺，月末呈报。`);
          break;
        case 'move':
          if (this.state.ruleset==='baye2') city.governor=governorFor(this,city)?.name || '';
          order.result = `携带 ${general.troops} 兵前往${moveTarget.city.name}，月末抵达。`;
          this.log(`${general.name}从${city.name}启程前往${moveTarget.city.name}。`);
          break;
        case 'exchange': {
          order.quantity=exchangeAmount;
          order.direction=exchangeDirection;
          if (exchangeDirection === 'buy') {
            city.money -= exchangeGold;
            city.food += exchangeAmount;
            this.report(order, `买入 ${exchangeAmount} 粮，支出 ${exchangeGold} 金；现有 ${city.food} 粮、${city.money} 金。`,
              { status: 'success', metrics: [metric('买入粮草', exchangeAmount), metric('支出', exchangeGold, '金'), metric('现有粮草', city.food), metric('现有金钱', city.money)] });
          } else {
            city.food -= exchangeAmount;
            city.money += exchangeGold;
            this.report(order, `卖出 ${exchangeAmount} 粮，获得 ${exchangeGold} 金；现有 ${city.food} 粮、${city.money} 金。`,
              { status: 'success', metrics: [metric('卖出粮草', exchangeAmount), metric('所得', exchangeGold, '金'), metric('现有粮草', city.food), metric('现有金钱', city.money)] });
          }
          this.log(`${general.name}在${city.name}${exchangeDirection === 'buy' ? '买入' : '卖出'} ${exchangeAmount} 粮。`);
          break;
        }
        case 'transport':
          city.food -= cargo.food;
          city.money -= cargo.money;
          city.troops -= cargo.troops;
          order.result = `送往${transportTarget.city.name}：${cargo.food} 粮、${cargo.money} 金、${cargo.troops} 后备兵，月末呈报。`;
          this.log(`${general.name}从${city.name}输送物资往${transportTarget.city.name}，途中待报。`);
          break;
        case 'farm':
        case 'trade': {
          const [field,label]=type==='farm'?['farming','农业']:['commerce','商业'];
          const before=city[field];
          city[field]=clamp(before+this.developmentGain(general),0,city[field+'Limit']);
          const gain=city[field]-before;
          if(gain>0)civicDeed(this.state,general,city[field]===city[field+'Limit']?label+'发展至上限':'','administration');
          this.report(order, label+' '+before+' → '+city[field]+'，实际增加 '+gain+'；支出 '+rule.money+' 金。',
            { status:'success', dialogue:'本城'+label+'已增 '+gain+'。',
              metrics:[change(label,before,city[field]),metric('支出',rule.money,'金')] });
          this.log(general.name+'在'+city.name+rule.label+'，'+label+'升至 '+city[field]+'。');
          break;
        }
        case 'recruit':
          city.troops += recruitAmount;
          order.amount = recruitAmount;
          order.cost = orderCost;
          this.report(order, `征得 ${recruitAmount} 兵，已入城池后备兵，现有后备兵 ${city.troops}，支出 ${orderCost} 金。`,
            { status: 'success', metrics: [metric('新征兵力', recruitAmount, '兵'), metric('现有后备兵', city.troops), metric('支出', orderCost, '金')] });
          this.log(`${general.name}在${city.name}征得 ${recruitAmount} 兵。`);
          break;
        case 'govern': {
          const before = city.disaster;
          const event = CALAMITY_NAMES[city.calamity] || (city.famine ? '饥荒' : '');
          delete city.calamity;
          delete city.famine;
          city.disaster = clamp(city.disaster + 1 + (modern?administrationBonus(general):0) + Math.floor(this.random() * 4) + this.localBenefit(city,'disaster'), 0, 100);
          if(event || city.disaster>before)civicDeed(this.state,general,event?'解除'+event:'','administration');
          this.report(order, `防灾 ${before} → ${city.disaster}，实际增加 ${city.disaster - before}；支出 ${rule.money} 金。${event ? `已解除${event}。` : ''}`,
            { status: 'success', dialogue: event ? `${event}已解，城中防灾已增 ${city.disaster - before}。` : `城中防灾已增 ${city.disaster - before}。`,
              metrics: [change('防灾', before, city.disaster), metric('支出', rule.money, '金')] });
          this.log(`${general.name}在${city.name}治理，防灾升至 ${city.disaster}。`);
          break;
        }
        case 'patrol': {
          const loyaltyBefore = city.loyalty, populationBefore = city.population;
          city.loyalty = clamp(city.loyalty + 1 + (modern?administrationBonus(general):0) + Math.floor(this.random() * 4), 0, 100);
          city.population = Math.min(city.populationLimit, city.population + 100);
          if(city.population>populationBefore || city.loyalty>loyaltyBefore)civicDeed(this.state,general,'','administration');
          this.report(order, `民忠 ${loyaltyBefore} → ${city.loyalty}（+${city.loyalty - loyaltyBefore}），人口 ${populationBefore} → ${city.population}（+${city.population - populationBefore}）；支出 ${rule.money} 金。`,
            { status: 'success', dialogue: `巡城已毕，民忠增加 ${city.loyalty - loyaltyBefore}。`,
              metrics: [change('民忠', loyaltyBefore, city.loyalty), change('人口', populationBefore, city.population), metric('支出', rule.money, '金')] });
          this.log(`${general.name}在${city.name}出巡，民忠升至 ${city.loyalty}。`);
          break;
        }
        case 'search':
        case 'investigate':
          this.log(`${general.name}受命在${city.name}${rule.label}，结果将在月末呈报。`);
          break;
        case 'surrender':
          this.reportSurrenderAttempt(order, city, general, captive, selected.length - issued.length);
          if (captive.status === 'active') return issued;
          break;
      }
    }
    return issued;
  }

  hideDelegatedSearchReport(order, detail) {
    const { scenarioStartYear, year, month } = this.state;
    const elapsedMonths = (year - (scenarioStartYear ?? year)) * 12 + month - 1;
    return order.delegatedSearch && elapsedMonths >= DELEGATED_SEARCH_REPORT_MONTHS &&
      (detail.status === 'empty' || detail.label === '寻得物资');
  }

  resolveOrders(events = []) {
    const reports = [];
    // PolicyExec processes regular orders first; AddFightOrder uses the tail of the queue.
    const queue = [...this.orders.filter(order => order.type !== 'battle' && order.type !== 'investigate'),
      ...this.orders.filter(order => order.type === 'investigate'), ...this.orders.filter(order => order.type === 'battle')];
    for (const order of queue) {
      if (this.battle || this.state.rivalBattle || this.state.succession) break;
      // Older saves can still contain surrender orders paid for when they were issued.
      if (order.resolved || (!MONTH_END_ORDERS.has(order.type) && order.type !== 'surrender')) continue;
      const city = this.city(order.cityId);
      if (order.type === 'battle') {
        const target = this.city(order.targetId);
        const simultaneous = !order.ai && order.owner === this.player && target?.owner && target.owner !== order.owner &&
          !isProtected(this,order.owner,target.owner)
          ? queue.filter(candidate => candidate.type === 'battle' && !candidate.resolved && !candidate.ai &&
            candidate.owner === order.owner && candidate.targetId === order.targetId)
          : [];
        if (simultaneous.length > 1) {
          reports.push(...this.resolveJointExpedition(simultaneous, target));
          continue;
        }
        const allies=alliedColumns(this,queue,order,target,canCombine);
        if (allies) {
          this.resolveAlliedExpedition(allies,target,events);
          continue;
        }
        order.resolved = true;
        const report = this.resolveExpedition(order, events);
        if (report) reports.push(report);
        continue;
      }
      if (order.type === 'move' && order.ai && !order.traveler) {
        const target = this.city(order.targetId);
        const general = city?.generals.find(person => person.id === order.personId);
        if (city?.owner === order.owner && target?.owner === order.owner && general?.owner === order.owner && general.status === 'active') {
          this.stationExpedition(city, target, [general]);
        }
        order.resolved = true;
        continue;
      }
      if (order.type === 'move') {
        const traveler = order.traveler, target = this.city(order.targetId);
        const destination = target?.owner === traveler.owner ? target : city?.owner === traveler.owner ? city : this.cities.find(item => item.owner === traveler.owner);
        if (destination) {
          traveler.cityId = destination.id;
          destination.generals.push(traveler);
          const summary = destination === target ? `已抵达${destination.name}。` : `目标城易主，改往${destination.name}。`;
          if (!order.ai) reports.push(this.report(order, `${summary}随行 ${traveler.troops} 兵。`,
            { status: destination === target ? 'success' : 'warning', summary, metrics: [metric('随行兵力', traveler.troops, '兵')] }));
        } else {
          this.releaseGeneral(traveler);
          traveler.cityId = city.id;
          city.generals.push(traveler);
          const summary = '所属势力已失去全部城池，武将成为在野。';
          if (!order.ai) reports.push(this.report(order, summary, { status: 'cancelled', summary }));
        }
        if (!order.ai) this.log(`${traveler.name}移动：${order.result}`);
        delete order.traveler;
        order.resolved = true;
        continue;
      }
      if (order.type==='transport' && this.state.ruleset==='baye2') {
        const {summary,delivered,lost,status}=deliverConvoy(order.ai?perspective(this,order.owner):this,order);
        if(order.ai) continue;
        const loss = Object.values(lost).some(Boolean) ? `损失 ${lost.food} 粮、${lost.money} 金、${lost.troops} 兵。` : '';
        const supply=order.frontSupply ? {frontSupply:true,arrived:delivered.food} : {};
        reports.push(this.report(order,summary+loss,{status,summary:summary+loss,metrics:cargoMetrics(delivered),...supply}));
        this.log(`${order.personName}押送辎重，${order.result}`);
        continue;
      }
      const general = city?.generals.find(item => item.id === order.personId);
      if (!city || general?.status !== 'active' || city.owner !== general.owner || general.owner !== (order.ai ? order.owner : this.player)) {
        if (!order.ai) {
          const summary = `${ORDER_RULES[order.type].label}因城池易主而中断。`;
          reports.push(this.report(order, summary, { status: 'cancelled', summary }));
        }
        order.resolved = true;
        continue;
      }
      if (DIPLOMACY_TYPES.has(order.type)) {
        const targetCity = this.city(order.targetCityId);
        const target = targetCity?.generals.find(person => person.id === order.targetId);
        const protectedTarget=isProtected(this,city.owner,order.targetOwner);
        const modern=this.state.ruleset==='baye2' && order.envoyRules!==0;
        const plan=modern && order.type==='induce' && induceBalance(this,order.targetOwner,order);
        const blocked=plan?.reason || modern && target && (order.type==='alienate'
          ? alienationReason(this,target,order.targetOwner,order)
          : order.type==='canvass' && canvassReason(this,target,order.targetOwner,order));
        const valid = !protectedTarget && !blocked && (!plan || target?.name===order.targetOwner && order.targetOwner!==this.player) &&
          target?.status === 'active' && target.owner === order.targetOwner &&
          targetCity.owner === order.targetOwner &&
          (!(modern && order.type==='alienate' || order.type === 'canvass' || order.type === 'counterespionage') || !this.onExpedition(target.id));
        if(valid)recordConflict(this,city.owner,order.targetOwner,true);
        const result = valid ? this.resolveDiplomacy(order, general, target, targetCity, order.targetOwner)
          : { text: protectedTarget?'双方已订约，本次游说中止。':plan?.reason && plan.comparison?
              `劝降中止，当前实力对比 ${plan.comparison}，${plan.reason}。`:blocked || '外交目标已变动，行动未能生效。', status: 'cancelled' };
        if (!order.ai) {
          const { text, summary = text, ...detail } = result;
          reports.push(this.report(order, text, { ...detail, summary }));
        }
        else if (result.status === 'success' && (city.owner === this.player || order.targetOwner === this.player || targetCity.owner !== order.targetOwner)) {
          events.push({ type: 'diplomacy', ruler: city.owner, cityId: targetCity.id,
            ...(order.type==='alienate'?{alienatedId:target.id}:{}),text: `${city.owner} · ${result.text}` });
        }
        order.resolved = true;
        continue;
      }
      if (order.type === 'raid') {
        const before = { loyalty: city.loyalty, farming: city.farming, commerce: city.commerce };
        city.loyalty = Math.floor(city.loyalty / 2);
        city.farming = Math.floor(city.farming / 2);
        city.commerce = Math.floor(city.commerce / 2);
        const combined = this.force(general) + this.intelligence(general);
        const money = combined * 2, food = combined * 5;
        city.money += money;
        city.food += food;
        reports.push(this.report(order, `获得 ${money} 金、${food} 粮；民忠 ${before.loyalty} → ${city.loyalty}，农业 ${before.farming} → ${city.farming}，商业 ${before.commerce} → ${city.commerce}。`, {
          status: 'warning', label: '城池受损',
          metrics: [metric('入库金钱', money), metric('入库粮草', food)],
          impacts: [change('民忠', before.loyalty, city.loyalty), change('农业', before.farming, city.farming), change('商业', before.commerce, city.commerce)]
        }));
        this.log(`${general.name}在${city.name}掠夺：${order.result}`);
        order.resolved = true;
        continue;
      }
      if (order.type === 'transport') {
        const target = this.city(order.targetId);
        const cargo = order.cargo;
        if (!target || target.owner !== this.player) {
          reports.push(this.report(order, `通往目标城的道路已失守，${cargo.food} 粮、${cargo.money} 金、${cargo.troops} 后备兵未能送达。`,
            { status: 'failure', label: '未送达', summary: '通往目标城的道路已失守。', metrics: cargoMetrics(cargo) }));
        } else if (Math.floor(this.random() * 100) > 20) {
          target.food += cargo.food;
          target.money += cargo.money;
          target.troops += cargo.troops;
          reports.push(this.report(order, `抵达${target.name}，送达 ${cargo.food} 粮、${cargo.money} 金、${cargo.troops} 后备兵。`,
            { status: 'success', label: '已送达', summary: `物资已送达${target.name}。`, metrics: cargoMetrics(cargo) }));
        } else {
          reports.push(this.report(order, `前往${target.name}途中遭劫，损失 ${cargo.food} 粮、${cargo.money} 金、${cargo.troops} 后备兵。`,
            { status: 'failure', label: '途中遇劫', summary: `前往${target.name}途中遭劫，以下物资损失。`, metrics: cargoMetrics(cargo) }));
        }
        this.log(`${general.name}输送至${target?.name || '目标城'}：${order.result}`);
        order.resolved = true;
        continue;
      }
      if (order.type === 'surrender') {
        const captive = city.generals.find(item => item.id === order.targetId && item.status === 'captive');
        if (captive) {
          reports.push(this.reportSurrenderAttempt(order, city, general, captive));
          order.resolved = true;
        } else {
          const target = city.generals.find(item => item.id === order.targetId);
          const before = general.stamina;
          general.stamina = Math.min(100, before + this.rules.surrender.stamina);
          this.state.orders = this.orders.filter(candidate => candidate !== order);
          const reason = target?.owner === this.player && target.status === 'active' ? `${target.name}已接受招降` : '目标俘虏已不在本城';
          reports.push(this.report(order, `${reason}，政令已取消。体力 ${before} → ${general.stamina}。`,
            { status: 'cancelled', summary: `${reason}，已返还接令体力。`, metrics: [change('体力', before, general.stamina)] }));
        }
        continue;
      }
      const modern=this.state.ruleset==='baye2';
      if (order.assistant) { order.resolved=true; continue; }
      let result = order.type === 'investigate'
        ? modern ? followLead(this,city,general,order) : this.investigateTreasure(city, general, order.targetId)
        : this.searchCity(city, general, order.direction);
      if(!result) {
        const participants=[general];
        if(order.assisted) {
          const helper=this.orders.find(o=>o.assistant && o.cityId===city.id && o.targetId===order.targetId);
          participants.push(city.generals.find(p=>p.id===helper?.personId));
        }
        for(const p of participants) if(p) p.stamina=Math.min(100,p.stamina+this.rules[order.type].stamina);
        result={text:'消息已过时，行动中止，已返还体力。',detail:{status:'cancelled',label:'行动中止'}};
      }
      if (result.detail.status === 'success') {
        if (result.detail.joinedName) civicDeed(this.state, general, '访得' + result.detail.joinedName, 'recruit');
        else if (result.detail.itemName) civicDeed(this.state, general, '寻得' + result.detail.itemName, 'find');
      }
      if (!modern && result.detail.status === 'empty') {
        // Wait until every search and battle has settled before choosing a real remaining item.
        order.emptySearch = true;
        if (!order.ai) reports.push(order);
      } else if (!order.ai && !this.hideDelegatedSearchReport(order, result.detail)) {
        this.log(`${general.name}在${city.name}${ORDER_RULES[order.type].label}：${result.text}`);
        reports.push(this.report(order, result.text, result.detail));
      }
      order.resolved = true;
    }
    return reports;
  }

  treasureLead(city, owner = this.player) {
    if (owner && city?.owner === owner) return city.items.find(item => !item.found && hasTreasureLead(item, owner));
  }

  treasureInvestigator(city, owner = this.player) {
    return this.orders.find(order => order.type === 'investigate' && order.cityId === city.id && (order.ai ? order.owner : this.player) === owner);
  }

  settleEmptySearches(reports) {
    const checkedCities = new Set();
    const enemySearches = this.orders.filter(order => order.ai && order.emptySearch);
    for (const [index, order] of [...reports, ...enemySearches].entries()) {
      if (!order.emptySearch) continue;
      delete order.emptySearch;
      const city = this.city(order.cityId);
      const owner = order.ai ? order.owner : this.player;
      let text = '寻访未有所获。', detail = { status: 'empty', label: '无所得' };
      if (city.owner === owner && !checkedCities.has(city.id) && !this.treasureLead(city, owner)) {
        checkedCities.add(city.id);
        const hidden = city.items.filter(item => !item.found && !item.patron && treasureRumour(this.good(item.name)));
        if (hidden.length && this.roll(100) < 30) {
          const item = hidden[this.roll(hidden.length)];
          item.treasureLeads = { ...item.treasureLeads, [owner]: 'heard' };
          text = treasureRumour(this.good(item.name)).text;
          detail = { status: 'lead', label: '访得线索', summary: text, nextStep: `可在${city.name}的「内政 · 寻访」派将追查。` };
        }
      }
      if (order.ai) continue;
      if (this.hideDelegatedSearchReport(order, detail)) {
        reports[index] = null;
        continue;
      }
      this.log(`${order.personName}在${city.name}寻访：${text}`);
      reports[index] = this.report(order, text, detail);
    }
    return reports.filter(Boolean);
  }

  investigateTreasure(city, general, targetId) {
    const item = this.treasureLead(city, general.owner);
    if (!item || item.id !== targetId) {
      general.stamina = Math.min(100, general.stamina + ORDER_RULES.investigate.stamina);
      const text = '线索已失效，追查中止，已返还接令体力。';
      return { text, detail: { status: 'cancelled', label: '追查中止', summary: text } };
    }
    const chance = clamp(25 + this.intelligence(general) / 2, 25, 85);
    if (item.treasureLeads[general.owner] === 'narrowed' || this.roll(100) < chance) return this.discoverItem(city, item, true);
    item.treasureLeads[general.owner] = 'narrowed';
    const text = treasureRumour(this.good(item.name)).progress;
    return { text, detail: { status: 'lead', label: '已查明下落', summary: text } };
  }

  discoverItem(city, item, describe = false) {
    item.found = true;
    if(this.state.ruleset==='baye2') item.origin=city.name+(describe?'追查':'寻访')+' · '+this.state.year+'年'+this.state.month+'月';
    delete item.treasureLeads;
    if (city.owner === this.player) recordCampaignItem(this.state, item.name, true);
    let text = `寻得${item.name}，已入${city.name}道具库。`;
    if (describe) text += this.good(item.name)?.description || '';
    return { text, detail: { status: 'success', label: '寻得道具', itemId: item.id, itemName: item.name, summary: text } };
  }

  searchRecruitLevel(baseLevel) {
    const stationed = this.ownedCities().flatMap(city => this.generals(city.id));
    const traveling = this.orders
      .filter(order => !order.resolved && order.traveler?.owner === this.player && order.traveler.status === 'active')
      .map(order => order.traveler);
    const levels = [...stationed, ...traveling].map(general => general.level || 1).sort((a, b) => a - b);
    if (!levels.length) return baseLevel;
    const middle = Math.floor(levels.length / 2);
    const median = (levels[middle] + levels[Math.floor((levels.length - 1) / 2)]) / 2;
    return Math.max(baseLevel, Math.min(15, Math.floor(median) - 4));
  }

  searchCity(city, general, direction) {
    if(this.state.ruleset==='baye2') return investigateArea(this,city,general,direction);
    const outcome = this.roll(4), intelligence = this.intelligence(general);
    const nothing = { text: '寻访未有所获。', detail: { status: 'empty', label: '无所得' } };
    if (outcome >= 2) {
      const amount = 10 + this.roll(Math.max(1, intelligence * 2));
      const key = outcome === 2 ? 'money' : 'food';
      const before = city[key];
      city[key] = Math.min(65535, before + amount);
      return { text: `寻得 ${amount} ${outcome === 2 ? '金' : '粮'}。`, detail: {
        status: 'success', label: '寻得物资', metrics: [metric(outcome === 2 ? '寻得金钱' : '寻得粮草', amount)],
        summary: city[key] - before < amount ? `受库存上限影响，实际入库 ${city[key] - before}。` : ''
      } };
    }
    if (outcome !== 1) return nothing;
    const chance = this.roll(150);
    if (chance >= intelligence) return nothing;
    if (chance % 2) {
      const hidden = city.items.filter(item => !item.found);
      if (!hidden.length) return nothing;
      const item = hidden[this.roll(hidden.length)];
      if (item.patron && item.patron !== general.name) return nothing;
      return this.discoverItem(city, item);
    }
    const candidates = city.generals.filter(person => person.status === 'free' && !person.owner);
    if (!candidates.length) return nothing;
    const found = candidates[this.roll(candidates.length)];
    return this.meetOfficer(city,general,found);
  }

  meetOfficer(city,general,found,guaranteed=false) {
    const intelligence=this.intelligence(general);
    const appeal = this.state.ruleset === 'baye2' ? this.persuasion(general) : intelligence;
    // Completed investigations and the final visit to Zhuge Liang guarantee recruitment.
    if (!guaranteed && (found.patron ? found.patron !== general.name : this.roll(VISIT_ROLL) >= appeal)) {
      const text = `打听到${found.name}在本城，暂未招入麾下。`;
      const detail = { status: 'lead', summary: text };
      let line;
      if (found.patron && this.random() < SEARCH_SPECIAL_DIALOGUE_CHANCE) {
        const clue = SEARCH_PATRON_CLUES[found.patron] || `名字末一字是「${found.patron.at(-1)}」的那位武将`;
        const speak = OFFICER_SIGNATURE_DIALOGUE[found.name]?.searchLead;
        const stillWaiting = this.state.arrivals?.some(({ general, year }) => general.name === found.patron && year > this.state.year);
        line = (speak?.(clue) || `要谈出仕，就请${clue}亲自来这里找我。`) +
          (stillWaiting ? '他还没在这世道露面，你眼下寻不着他。' : '');
      } else {
        const dialogue = SEARCH_VISIT_DIALOGUES[found.name] || SEARCH_VISIT_DIALOGUES.general;
        const previous = this.reports?.find(({ type, resultDetail }) => type === 'search' &&
          resultDetail?.status === 'lead' && resultDetail.dialogue && resultDetail.reply?.name === found.name);
        const lastIndex = dialogue.findIndex(([, reply]) => reply === previous?.resultDetail.reply.line);
        const [greeting, reply] = dialogue[(lastIndex + 1) % dialogue.length];
        detail.dialogue = greeting(found.name);
        line = reply;
      }
      detail.reply = { name: found.name, armsType: found.armsType, owner: found.owner, line };
      return { text, detail };
    }
    if (general.owner === this.player) found.level = this.searchRecruitLevel(found.level || 1);
    found.owner = general.owner;
    found.status = 'active';
    found.formerOwner = null;
    found.loyalty = 70 + this.roll(30);
    found.troops = found.searchTroops ?? found.troops;
    delete found.searchTroops;
    recordCampaignOfficer(this.state, found, true);
    const text = `寻得${found.name}，已招入麾下。`;
    const line = OFFICER_SIGNATURE_DIALOGUE[found.name]?.searchJoin;
    return { text, detail: { status: 'success', label: '武将加入', joinedName: found.name, summary: text,
      ...(line && this.random() < SEARCH_SPECIAL_DIALOGUE_CHANCE
        ? { reply: { name: found.name, armsType: found.armsType, owner: found.owner, line } } : {}),
      metrics: [metric('入队等级', found.level || 1, '级'), metric('忠诚', found.loyalty), metric('带兵', found.troops, '兵')] } };
  }

  addAnnualArrivals(year, events) {
    const arrivals = this.state.arrivals || [];
    for (const city of this.cities) for (const general of city.generals) {
      if (general.age != null) general.age++;
    }
    const existing = new Set(this.cities.flatMap(city => city.generals.map(general => general.id)));
    for (const arrival of arrivals) {
      if (arrival.year !== year || existing.has(arrival.general.id)) continue;
      const city = this.city(arrival.cityId) || this.cities[this.roll(this.cities.length)];
      const general = { ...arrival.general, cityId: city.id };
      city.generals.unshift(general);
      if (!this.state.endedAt || this.state.endedAt.year >= year) recordCampaignArrival(this.state, general);
      if (city.owner === this.player) events.push({ type: 'arrival', ruler: city.owner, cityId: city.id,
        text: `${general.name}来到${city.name}，可派武将寻访。` });
    }
    this.state.arrivals = arrivals.filter(arrival => arrival.year > year);
  }

  seasonalHarvest(city, enteringMonth = this.state.month % 12 + 1, stock = city.food) {
    if ((enteringMonth!==6 && enteringMonth!==10) || stock>=30000) return 0;
    const base=Math.floor(city.farming/4);
    return Math.min(base+Math.floor(base*this.localBenefit(city,'food')/100),65535-stock);
  }

  quarterlyTax(city, enteringMonth = this.state.month % 12 + 1) {
    if (enteringMonth%3 || city.money>=30000) return 0;
    const base=Math.floor(city.commerce/2);
    const income=base+Math.floor(base*this.localBenefit(city,'money')/100);
    return city.owner ? Math.min(income,30000-city.money) : income;
  }

  // Outgoing cargo is already paid. Only inland food is counted before arrival.
  nextFoodLedger(city) {
    const incoming=incomingSupplies(this,city);
    const stock=city.food+incoming.food;
    const harvest=this.seasonalHarvest(city,this.state.month%12+1,stock);
    const upkeep=this.garrisonFoodConsumption(city,this.totalTroops(city)+incoming.troops);
    return {incoming,harvest,upkeep,forecast:stock+harvest-upkeep};
  }

  foodOutlook(city, stock = city.food, extraTroops = 0) {
    const incoming=incomingSupplies(this,city);
    stock+=incoming.food;
    let troops = this.totalTroops(city)+extraTroops+incoming.troops, minimum = Infinity, safeMonths = 0;
    let firstShortage = null, harvestMonth = null;
    for (let i = 0; i < 12; i++) {
      const entering = (this.state.month + i) % 12 + 1;
      stock += this.seasonalHarvest(city, entering, stock) - this.garrisonFoodConsumption(city, troops);
      if (!harvestMonth) {
        minimum = Math.min(minimum, stock);
        if (entering === 6 || entering === 10) harvestMonth = entering;
      }
      if (!firstShortage && stock <= 0) firstShortage = entering;
      if (!firstShortage) safeMonths++;
      if (harvestMonth && firstShortage) break;
      troops += city.recovery?.[monthIndex(this.state) + i] || 0;
    }
    return { minimum, harvestMonth, safeMonths, firstShortage, needed: Math.max(0, 1 - minimum) };
  }

  garrisonFoodConsumption(city, troops = this.totalTroops(city)) {
    if (!city.owner) return 0;
    const base=Math.floor(troops/100);
    return base-Math.floor(base*this.localBenefit(city,'upkeep')/100);
  }

  monthlyFoodBalance(city) {
    return this.seasonalHarvest(city) - this.garrisonFoodConsumption(city);
  }

  domesticDelegationEnabled(cityId) {
    return this.city(cityId)?.domesticDelegation?.enabled === true;
  }

  setDomesticDelegation(cityId, enabled) {
    const city = this.city(cityId);
    if (!city || city.owner !== this.player || this.battle || this.state.pendingMonth || this.state.winner) {
      throw new Error('当前无法设置政令托管');
    }
    if (typeof enabled !== 'boolean') throw new Error('请选择开启或关闭托管');
    if (this.state.ruleset === 'baye2') return assignPolicy(this,cityId,{enabled});
    city.domesticDelegation = { enabled, nextDevelopment: city.domesticDelegation?.nextDevelopment ?? 'farm' };
  }

  // The grain editor previews one unsaved route in normal settlement order.
  // Other depots' shipments must reduce the receiving city's remaining need.
  domesticDelegationPlans(preview) {
    const committed=new Map(), plans=[];
    for (const city of this.ownedCities()) {
      const settings=preview?.scope===city.id ? preview : undefined;
      const d=settings || city.domesticDelegation;
      if(d?.paused || !(d?.enabled || d?.recruit || d?.routeId!=null || (city.tracking && !city.tracking.paused)))continue;
      plans.push(planDomesticDelegation(this,city,this.rules,settings,committed));
    }
    for (const p of plans) if(committed.has(p.cityId)) {
      p.shortage=Math.max(0,p.shortage-committed.get(p.cityId).safe);
      p.foodWarning=p.shortage>0;
    }
    return plans;
  }

  applyDomesticDelegation() {
    const reports = [];
    for (const plan of this.domesticDelegationPlans()) {
      for (const { type, personId, targetId, amount, food, direction } of plan.orders) {
        if (type === 'banquet') reports.push(this.treatGeneral(plan.cityId, personId));
        else {
          const order = this.action(plan.cityId, type, personId, {targetId,recruitAmount:amount,food,money:0,troops:0,direction});
          if (type === 'search') order.delegatedSearch = true;
          if (order.resolved) reports.push(this.reports[0]);
        }
      }
      const city=this.city(plan.cityId);
      if(plan.recruits) {
        const assigned=reinforce(this,city,undefined,plan.recruits);
        if(assigned) {
          const last=reports.findLast(r=>r.type==='recruit' && r.cityId===city.id);
          last.result+='本批已补驻军 '+assigned+' 兵，现余后备 '+city.troops+'。';
          const metrics=last.resultDetail.metrics;
          metrics.find(m=>m.label==='现有后备兵').value=city.troops;
          metrics.push(metric('本批已补驻军',assigned,'兵'));
          this.log(city.name+'当月补给驻军 '+assigned+' 名新兵。');
        }
      }
      const settings = city.domesticDelegation;
      if(!settings) continue;
      if (this.state.ruleset === 'baye2') settings.cursor = plan.cursor;
      else settings.nextDevelopment = plan.nextDevelopment;
    }
    return reports;
  }

  endMonth() {
    if (this.battle || this.state.succession || this.state.pendingMonth || this.state.pendingSieges?.length || this.state.winner) throw new Error('当前无法结束月份');
    const year = this.state.year, month = this.state.month;
    const before = this.worldSnapshot();
    const events = [];
    for (const city of this.ownedCities()) {
      const amount=reinforce(this,city);
      if (amount) this.log(`${city.name}自动补给驻军 ${amount} 兵。`);
    }
    const reports = this.applyDomesticDelegation();
    this.runAI(events);
    this.state.pendingMonth = { year, month, events, before: [...before], reports };
    return this.finishPendingMonth();
  }

  finishPendingMonth() {
    const pending = this.state.pendingMonth;
    if (!pending || this.battle || this.state.rivalBattle || this.state.succession || this.startNextSiege()) return null;
    const { year, month, events } = pending;
    pending.reports.push(...this.resolveOrders(events));
    if (this.battle || this.state.rivalBattle || this.state.succession) return null;
    const reports = this.settleEmptySearches(pending.reports);
    const before = new Map(pending.before);
    this.settleMonthlyAIGrowth();
    const enteringMonth = month % 12 + 1;
    if (enteringMonth === 1) this.addAnnualArrivals(year + 1, events);
    for (const city of this.cities) {
      if(this.state.ruleset==='baye2') {
        if(city.inquiries?.length) reviewLeads(this,city);
        localLegend(this,city);
      }
      city.money += this.quarterlyTax(city,enteringMonth);
      if (city.owner) city.money = Math.min(30000, city.money);
      city.food += this.monthlyFoodBalance(city);
      if (city.owner) {
        city.population = Math.min(city.populationLimit, city.population + 50 + this.localBenefit(city,'population'));
        if (enteringMonth % 3 === 0) {
          const loss = 1 + this.roll(4);
          if (city.disaster > loss) city.disaster -= loss;
        }
      }
      if (city.owner && city.food <= 0) {
        if (!city.famine) events.push({ type: 'famine', ruler: city.owner, governor: city.governor, cityId: city.id, text: `${city.name}粮草耗尽，武将带兵减半，出现饥荒。` });
        for (const general of this.generals(city.id)) general.troops = Math.floor(general.troops / 2);
        city.food = 0;
        city.famine = true;
      }
      if (city.famine) {
        city.troops = Math.floor(city.troops / 2);
        city.population -= Math.floor(city.population / 4);
        city.farming -= Math.floor(city.farming / 20);
        city.commerce -= Math.floor(city.commerce / 20);
        city.loyalty -= Math.floor(city.loyalty / 20);
        if (city.food > 0) delete city.famine;
      }
      if (city.owner && !city.famine && this.roll(100) > city.disaster) {
        const outcome = this.roll(5);
        const calamity = outcome === 0 ? 'drought' : outcome === 1 ? 'flood' :
          outcome === 2 && this.roll(100) > city.loyalty ? 'rebellion' : '';
        if (calamity) {
          city.calamity = calamity;
          if (city.owner === this.player) events.push({ type: 'calamity', ruler: city.owner, governor: city.governor, calamity, cityId: city.id,
            text: `${city.name}发生${CALAMITY_NAMES[calamity]}。` });
        }
      }
      const recovered = recoverTroops(city,this.state);
      if (recovered && city.owner === this.player) this.log(`${city.name}有 ${recovered} 名伤兵康复，已归后备。`);
      city.acted = false;
      delete city.drafted;
      if(city.regroupMonth<=monthIndex(this.state))delete city.regroupMonth;
      if (city.domesticDelegation?.paused) city.domesticDelegation.paused = false;
      const student=this.state.ruleset==='baye2' && studentFor(city);
      for (const general of city.generals) {
        const order=this.orderFor(general.id);
        const local=this.state.ruleset==='baye2'?garrisonBenefits(city,general,order):{stamina:0,experience:0};
        const rested = this.state.ruleset==='baye2' && !order && !general.foughtThisMonth;
        const staminaRecovery = local.stamina + (this.state.ruleset==='baye2' ? (rested ? 20 : 8) : 4) +
          (general.equipment.some(item => item.name === '青囊书') ? 4 : 0);
        delete general.foughtThisMonth;
        general.stamina = Math.min(100, general.stamina + staminaRecovery);
        if (!general.owner || general.status !== 'active' || general.level >= MAX_GENERAL_LEVEL) continue;
        if(general===student)recordTuition(this.state,city,general);
        const monthlyExperience = monthlyCivicExperience(this.state,general) + rivalTrainingExperience(this,general) +
          local.experience + (general===student?6:0) +
          (this.state.ruleset==='baye2' ? MONTHLY_GENERAL_EXPERIENCE : general.owner === this.player ? 8 : 0) +
          (general.equipment.some(item => item.name === '孟德新书') ? 4 : 0);
        if (!monthlyExperience) continue;
        general.experience = (general.experience ?? 0) + monthlyExperience;
        const threshold=this.state.ruleset==='baye2'?experienceToNext(general.level):GENERAL_LEVEL_EXPERIENCE;
        if (general.experience < threshold) continue;
        general.level++;
        general.experience = general.level===MAX_GENERAL_LEVEL && this.state.ruleset==='baye2'
          ? 0 : general.experience-threshold;
        recordPromotion(this.state,general);
      }
    }
    recordCampaignHoldings(this.state);
    settleSaga(this,events);
    this.state.orders = [];
    chapterTick(this,events);
    closeWinter(this,events,leaveService);
    this.state.month++;
    if (this.state.month > 12) { this.state.month = 1; this.state.year++; }
    advanceDiplomacy(this,events);
    this.updateGovernors();
    if(this.state.ruleset==='baye2')borderWatch(this,events);
    this.log(`进入 ${this.state.year} 年 ${this.state.month} 月，各城完成收支结算。`);
    this.checkWinner();
    const after = this.worldSnapshot();
    const factions = [...new Set([...before.keys(), ...after.keys()])].map(owner => ({
      owner, before: before.get(owner) || { cities: 0, troops: 0, money: 0, food: 0 },
      after: after.get(owner) || { cities: 0, troops: 0, money: 0, food: 0 }
    })).sort((a, b) => b.after.cities - a.after.cities || a.owner.localeCompare(b.owner));
    const world = { year, month, ruler: this.player, events, factions, reports };
    delete this.state.pendingMonth;
    inviteToCourt(this);
    this.worldHistory.unshift(world);
    this.state.worldHistory.length = Math.min(this.worldHistory.length, 12);
    return world;
  }

  startNextSiege() {
    if (this.state.rivalBattle) return null;
    const queue = this.state.pendingSieges || [];
    while (!this.battle && !this.state.succession && !this.state.winner && queue.length) {
      const next = queue.shift();
      const source = this.city(next.sourceId), target = this.city(next.targetId);
      if (!source || target?.owner !== this.player || source.owner !== next.owner || source.owner === this.player || isProtected(this,source.owner,target.owner)) continue;
      const officers = this.generals(source.id).filter(general => general.troops > 0);
      const ready = next.generalIds.map(id => officers.find(general => general.id === id)).filter(Boolean);
      if (!ready.length) continue;
      this.startDefenseBattle(source, target, ready);
    }
    if (this.state.winner) queue.length = 0;
    return this.battle;
  }

  aiGrantScore(general, good) {
    if (this.itemUseError(general, good)) return null;
    if (general.equipment.some(item => item.name === good.name)) return null;
    if (good.speed) return this.itemBonus(general, 'speed') ? null : general.troops;

    const force = this.force(general), intelligence = this.intelligence(general);
    if (good.armyType) {
      // Keep specialist branches and honour the equipped lance's cavalry requirement.
      if (!['步兵', '弓兵', '骑兵'].includes(general.armsType) || general.armsType === good.armyType) return null;
      if (general.equipment.some(item => equipmentRestriction(item.name, good.armyType))) return null;
      if (good.armyType === '玄兵') return intelligence;
      if (good.armyType === '极兵') return force;
      return force + intelligence;
    }
    if (good.force || good.intelligence) return force * (good.force || 0) + intelligence * (good.intelligence || 0);
    return force;
  }

  awardAICityItem(city) {
    if(this.state.ruleset==='baye2')return awardRivalEquipment(this,city);
    const officers = this.generals(city.id);
    for (const item of city.items) {
      if (!item.found) continue;
      const good = this.good(item.name);
      if (!good) continue;
      const [best] = officers.map(general => ({ general, score: this.aiGrantScore(general, good) }))
        .filter(candidate => candidate.score !== null)
        .sort((a, b) => b.score - a.score || b.general.troops - a.general.troops);
      if (!best) continue;
      this.grantCityItem(city, best.general, item.id);
      return;
    }
  }

  settleMonthlyAIGrowth() {
    const cities = this.cities.filter(city => city.owner && city.owner !== this.player);
    for (const city of cities) this.awardAICityItem(city);
    if (this.state.ruleset==='baye2') return;
    const officers = cities.flatMap(city => this.generals(city.id));
    // Ordinary 1.6 fills to the old level's capacity before rolling for promotions.
    for (const general of officers) {
      const capacity = this.maxTroops(general);
      const half = Math.floor(capacity / 2);
      const roll = this.random();
      if (roll < .5 && general.troops >= half) general.troops = capacity;
      else if (roll < .75 && general.troops <= half) general.troops = half;
    }
    for (const general of officers) {
      if (general.level >= MAX_GENERAL_LEVEL) continue;
      const chance = this.force(general) >= 109 ? .25 : .14;
      if (this.random() < chance) general.level++;
    }
    for (const city of cities) {
      const roll = this.random();
      if (roll < .8 && city.food < 1000) city.food += 200;
      else if (roll < .9 && city.food < 500) city.food += 300;
      if (city.food < 1500) city.food += Math.floor(city.farming / 50);
      if (city.food > 60000) city.food = Math.floor(city.food / 1.15);
      city.troops = 0;
    }
  }

  battleDefenders(city) {
    return this.generals(city.id).filter(general => general.troops > 0 && !this.onExpedition(general.id))
      .sort((a, b) => b.troops - a.troops);
  }

  planAIExpedition(source, ruler, militaryAction = false) {
    if (!source.food) return null;
    const candidates = this.availableGenerals(source.id, 'battle').sort((a, b) => b.troops - a.troops);
    if (candidates.length < 4 || candidates[0].troops < 1000) return null;
    const neighbors = this.expeditionTargets(source).filter(city => city.owner);
    if (!neighbors.length) return null;
    const minRoll = AI_ARMAMENT_MIN_ROLL[ruler?.character] ?? AI_ARMAMENT_MIN_ROLL[0];
    if (!militaryAction && (this.roll(100) < minRoll || this.roll(9) !== 7)) return null;
    if (this.random() >= .5) return null;
    // GetWeekCity compares fielded officers, excluding reserves and officers on expeditions.
    const strength = city => this.generals(city.id)
      .filter(general => !this.onExpedition(general.id))
      .reduce((total, general) => total + general.troops, 0);
    const target = neighbors.reduce((weakest, city) => strength(city) < strength(weakest) ? city : weakest);
    return { source, target, attackers: candidates.slice(0, Math.min(MAX_BATTLE_GENERALS, candidates.length - 1)) };
  }

  orderExpedition(source, target, attackers, food, money = 0) {
    const ai = source.owner !== this.player;
    if(isProtected(this,source.owner,target.owner))throw Error('尚有条约，请先到「外交 → 盟约管理」查看毁约条件');
    if (this.state.ruleset==='baye2') {
      const cost=this.rules.battle.stamina;
      if (food>source.food || money>source.money || attackers.some(p=>p.stamina<cost || this.orderFor(p.id)))
        throw Error('出征所需体力或物资不足');
      for (const p of attackers) p.stamina-=cost;
    }
    if (!ai || this.state.ruleset==='baye2') {
      source.food -= food;
      source.money -= money;
    }
    const order = {
      type: 'battle', ai, prepaid:this.state.ruleset==='baye2', cityId: source.id, targetId: target.id, owner: source.owner,
      personIds: attackers.map(general => general.id), personName: attackers.map(general => general.name).join('、'),
      cargo: { food, money }, resolved: false, result: `携带 ${food} 粮、${money} 金，月末进军${target.name}。`
    };
    this.orders.push(order);
    if (!ai && this.state.ruleset==='baye2') source.governor=governorFor(this,source)?.name || '';
    return order;
  }

  stationExpedition(source, target, generals) {
    for (const general of generals) {
      const index = source.generals.indexOf(general);
      if (index < 0) continue;
      source.generals.splice(index, 1);
      general.cityId = target.id;
      target.generals.push(general);
    }
  }

  resolveAIExpedition({ source, target, attackers, food, money=0 }, events) {
    if(this.state.ruleset==='baye2') return resolveRivalBattle(this,{source,target,attackers,food,money},events);
    const defenders = this.battleDefenders(target).slice(0, MAX_BATTLE_GENERALS);
    const strength = generals => generals.reduce((total, general) => total + general.troops, 0);
    const attack = strength(attackers), defense = strength(defenders);
    const roll = Math.floor(this.random() * 101);
    const won = !defense || (attack > defense
      ? roll >= (Math.floor(attack / 2) > defense ? 30 : food > target.food ? 40 : 60)
      : roll <= (attack < Math.floor(defense / 2) ? 2 : food > target.food ? 30 : 10));
    target.food = Math.min(65535, food + target.food);
    this.applyBattleDamage(target);
    const previousOwner = target.owner, attackerOwner = attackers[0].owner;
    const capturedRuler = won ? this.occupyCity(target, [{ source, attackers }], defenders) : null;
    const aftermath = this.resolveBattleLosers(won ? target : source, target, won ? defenders : attackers);
    for (const ruler of new Set([capturedRuler, ...aftermath.rulers].filter(Boolean))) this.handleLostRuler(ruler, events);
    const message = won
      ? `${attackerOwner}从${source.name}出兵，夺取${target.name}（原属${previousOwner}）。`
      : `${previousOwner}守住${target.name}，击退了从${source.name}来攻的${attackerOwner}军。`;
    events.push({ type: won ? 'capture' : 'military', battleOutcome: won ? 'captured' : 'defended',
      ruler: won ? attackerOwner : previousOwner, cityId: target.id, text: message });
    this.log(message);
  }

  runAIDomestic(city) {
    const officers = this.availableGenerals(city.id);
    const remaining = [];
    for (const general of officers) {
      switch (this.roll(5)) {
        case 0: city.farming = Math.min(city.farmingLimit, city.farming + 200); break;
        case 1: city.commerce = Math.min(city.commerceLimit, city.commerce + 200); break;
        case 2:
          this.orders.push({ type: 'search', ai: true, owner: city.owner, cityId: city.id, personId: general.id, resolved: false });
          break;
        case 3:
          city.loyalty = Math.min(100, city.loyalty + 4);
          city.population = Math.min(city.populationLimit, city.population + 100);
          break;
        default: remaining.push(general);
      }
    }
    remaining.forEach((general, index) => {
      const action = this.roll(7);
      if (action === 0) city.disaster = Math.min(100, city.disaster + 4);
      if (action !== 5 || index < 3) return;
      const friendly = this.cities.filter(item => item.owner === city.owner);
      if (friendly.length < 2) return;
      let destination = friendly[0];
      for (const candidate of friendly) {
        if (!this.expeditionTargets(candidate).some(target => target.owner)) continue;
        destination = candidate;
        if (this.roll(2)) break;
      }
      if (city !== destination) this.orders.push({ type: 'move', ai: true, owner: city.owner,
        cityId: city.id, targetId: destination.id, personId: general.id, resolved: false });
    });
  }

  runAIDiplomacy(city, events) {
    for (const general of this.availableGenerals(city.id)) {
      const action = this.roll(8);
      const captives = city.generals.filter(person => person.status === 'captive');
      if (captives.length) {
        const captive = captives[this.roll(captives.length)];
        captive.owner = city.owner;
        captive.status = 'active';
        captive.formerOwner = null;
        events.push({ type: 'general', ruler: city.owner, cityId: city.id, text: `${city.owner}在${city.name}招降${captive.name}。` });
        continue;
      }
      const type = ['alienate', 'canvass', 'counterespionage', 'induce'][action - 3];
      if (!type) continue;
      const targets = this.cities.filter(target => target.owner && target.owner !== city.owner).flatMap(target =>
        this.generals(target.id).filter(person => type === 'induce' ? person.name === target.owner :
          person.name !== target.owner && (type !== 'counterespionage' || target.governor === person.name))
          .map(person => ({ target, person })));
      if (!targets.length) continue;
      const { target, person } = targets[this.roll(targets.length)];
      this.orders.push({ type, ai: true, owner: city.owner, cityId: city.id, personId: general.id,
        targetCityId: target.id, targetId: person.id, targetOwner: target.owner, resolved: false });
    }
  }

  queueAITreasureInvestigation(city) {
    const item = this.treasureLead(city, city.owner);
    if (!item || this.treasureInvestigator(city, city.owner)) return;
    const investigator = this.rankedGenerals(city.id, 'investigate').find(candidate => candidate.available)?.general;
    if (!investigator) return;
    investigator.stamina -= ORDER_RULES.investigate.stamina;
    this.orders.push({ type: 'investigate', ai: true, owner: city.owner, cityId: city.id,
      personId: investigator.id, personName: investigator.name, targetId: item.id, resolved: false });
  }

  runAIMilitary(city, ruler) {
    const officers = this.availableGenerals(city.id);
    if (!officers.length) return;
    const general = officers[this.roll(officers.length)];
    if (this.state.month % 3 === 0) general.level = Math.min(MAX_GENERAL_LEVEL, general.level + 1);
    for (let index = 0; index < officers.length; index++) {
      const action = this.roll(9);
      if (action >= 1 && action <= 5) general.troops = this.maxTroops(general);
      if (index !== 0 || action !== 7) continue;
      const expedition = this.planAIExpedition(city, ruler, true);
      if (!expedition) continue;
      this.orderExpedition(city, expedition.target, expedition.attackers, city.food);
      break;
    }
  }

  runAI(events) {
    if (this.state.ruleset==='baye2'){
      conductDiplomacy(this,events);
      for(const city of this.cities){
        promoteRivals(this,city);
      }
      return runRivalCouncil(this,events,battleFoodConsumption,MAX_BATTLE_GENERALS);
    }
    const rulers = new Map(this.cities.flatMap(city => city.generals
      .filter(general => general.status === 'active' && general.name === general.owner)
      .map(general => [general.name, general])));
    for (const city of this.cities) {
      delete city.calamity;
      delete city.famine;
      if (!city.owner || city.owner === this.player) continue;
      city.disaster = Math.min(100, city.disaster + 1);
      if (city.food < 100) city.food = 500;
      if (city.money > 10000) city.money = Math.floor(city.money / 2);
      const ruler = rulers.get(city.owner);
      const character = ruler?.character ?? 0;
      const tactic = this.roll(100);
      // Reserve the expedition party first; a known lead takes priority over routine orders.
      if (tactic >= AI_ARMAMENT_MIN_ROLL[character]) this.runAIMilitary(city, ruler);
      this.queueAITreasureInvestigation(city);
      if (tactic < AI_DOMESTIC_ODDS[character]) this.runAIDomestic(city);
      else if (tactic < AI_ARMAMENT_MIN_ROLL[character]) this.runAIDiplomacy(city, events);
    }
  }

  checkExpedition(fromId, toId, personIds, cargo = {}) {
    const source = this.city(fromId), target = this.city(toId);
    if (!source || !target || source.owner !== this.player || target.owner === this.player) throw new Error('出征目标无效');
    if (this.battle || this.state.pendingMonth || this.state.winner) throw new Error('当前无法出征');
    if(isProtected(this,source.owner,target.owner))throw Error('尚有条约，请先到「外交 → 盟约管理」查看毁约条件');
    if (!this.expeditionTargets(source).includes(target)) throw new Error('只能沿出征道路进攻相邻城池');
    if (!Array.isArray(personIds)) throw new Error('请选择出征武将');
    const uniqueIds = [...new Set(personIds)];
    if (!uniqueIds.length || uniqueIds.length > MAX_BATTLE_GENERALS || uniqueIds.length !== personIds.length) throw new Error(`请选择 1 至 ${MAX_BATTLE_GENERALS} 名出征武将`);
    const available = this.availableGenerals(source.id, 'battle');
    const selected = uniqueIds.map(id => available.find(general => general.id === id));
    if (selected.some(general => !general)) throw new Error('所选武将本月无法出征');
    const playerNeed = battleFoodConsumption(selected.reduce((sum, general) => sum + general.troops, 0));
    const playerSupply = cargo.food ?? Math.min(source.food, Math.max(1, playerNeed * 30 + 1));
    const playerMoney = cargo.money ?? 0;
    if (!Number.isSafeInteger(playerSupply) || playerSupply < 1 || playerSupply > source.food) throw new Error(`携带粮食须为 1 至 ${source.food} 的整数，请先补粮或调整数量`);
    if (!Number.isSafeInteger(playerMoney) || playerMoney < 0 || playerMoney > source.money) throw new Error(`携带金钱须为 0 至 ${source.money} 的整数`);
    return { source, target, selected, playerSupply, playerMoney };
  }

  queueJointExpedition(toId, first, second) {
    if (!this.city(toId)?.owner || first.cityId===second.cityId)
      throw new Error('合围须从两座不同的己方城池攻打同一敌城');
    if (first.invited || second.invited) throw new Error('两路己方部队已满编，不能同时邀请盟军');
    // Validate both independent cities before charging either order.
    const columns=[first,second];
    const plans=columns.map(c=>this.checkExpedition(c.cityId,toId,c.ids,c));
    if (plans[0].selected.some(p=>second.ids.includes(p.id))) throw new Error('两路武将不能重复');
    return columns.map(c=>this.queueExpedition(c.cityId,toId,c.ids,c));
  }

  queueExpedition(fromId, toId, personIds, cargo = {}) {
    const { source, target, selected, playerSupply, playerMoney } = this.checkExpedition(fromId,toId,personIds,cargo);
    const sameFront=this.orders.filter(o=>o.type==='battle' && !o.resolved && o.owner===this.player && o.targetId===toId);
    if(cargo.invited && (sameFront.length || !potentialAllies(this,target).includes(cargo.invited)))
      throw Error('盟约或进军道路已变，不能邀请该军');
    if(sameFront.some(o=>o.invited))throw Error('此城已有邀军令，两路合围名额已留给盟友');
    const order = this.orderExpedition(source, target, selected, playerSupply, playerMoney);
    if(cargo.invited) {
      order.invited=cargo.invited;
      order.result+=' 已邀'+cargo.invited+'会师，若未应邀仍按原令独自进军。';
    }
    if(Object.hasOwn(tactics,cargo.tactic)) order.tactic=cargo.tactic;
    if(cargo.delegate===true) order.delegate=true;
    this.log(`${order.personName}${order.result}`);
    return order;
  }

  expeditionAttackers(source, order) {
    return order.personIds.map(id => source.generals.find(general =>
      general.id === id && general.owner === order.owner && general.status === 'active' && general.troops > 0)).filter(Boolean);
  }

  cancelExpedition(source, target, order, reason='无可出战武将') {
    const friendly = source.owner === order.owner ? source : this.cities.find(city => city.owner === order.owner);
    if (friendly && (!order.ai || order.prepaid)) {
      friendly.food = Math.min(65535, friendly.food + order.cargo.food);
      friendly.money += order.cargo.money;
    }
    if (order.owner !== this.player) return;
    const summary = `前往${target.name}的出征因${reason}而中止。`;
    return this.report(order, summary, { status: 'cancelled', summary,
      metrics: friendly ? [metric('返还粮草', order.cargo.food), metric('返还金钱', order.cargo.money)] : [] });
  }

  resolveJointExpedition(orders, target) {
    const columns = new Map();
    const reports = [];
    let food = 0, money = 0;
    for (const order of orders) {
      const source = this.city(order.cityId);
      const attackers = this.expeditionAttackers(source, order);
      order.resolved = true;
      if (!attackers.length) {
        reports.push(this.cancelExpedition(source, target, order));
        continue;
      }
      if (!columns.has(source.id)) columns.set(source.id, { source, attackers: [], tactic:order.tactic });
      columns.get(source.id).attackers.push(...attackers);
      food += order.cargo.food;
      money += order.cargo.money;
    }
    if (columns.size) {
      recordConflict(this,orders[0].owner,target.owner);
      this.openJointAttackBattle(target, [...columns.values()], food, money);
      if(this.battle && orders.every(o=>o.delegate===true)) this.battle.delegate=true;
    }
    return reports;
  }

  resolveAlliedExpedition(columns,target,events) {
    let food=0, money=0;
    for (const {order} of columns) {
      order.resolved=true;
      food+=order.cargo.food;
      money+=order.cargo.money;
      recordConflict(this,order.owner,target.owner);
    }
    const {order,source,attackers}=columns[0];
    if (order.owner===this.player) {
      this.openJointAttackBattle(target,columns,food,money);
      if (this.battle && order.delegate===true) this.battle.delegate=true;
    } else if (target.owner===this.player) {
      this.startDefenseBattle(source,target,attackers,food,columns,money);
    } else {
      resolveRivalBattle(this,{target,columns,food,money},events);
    }
  }

  resolveExpedition(order, events) {
    const source = this.city(order.cityId), target = this.city(order.targetId);
    if(order.invited && !order.ai && !isProtected(this,order.owner,target.owner)) {
      const text=order.invited+'未能与我军会师，'+target.name+'一役按原令进军。';
      events.push({type:'diplomacy',ruler:order.invited,cityId:target.id,text});
      this.log(text);
    }
    const attackers = this.expeditionAttackers(source, order);
    const { money } = order.cargo;
    const playerAttacks = order.owner === this.player;
    if(isProtected(this,order.owner,target.owner))return this.cancelExpedition(source,target,order,'双方已订约');
    if (!attackers.length) return this.cancelExpedition(source, target, order);
    const food = !order.ai || order.prepaid ? order.cargo.food : source.owner === order.owner ? Math.min(order.cargo.food, source.food) : 0;
    if (order.ai && !order.prepaid) source.food -= food;
    const previousOwner = target.owner;
    recordConflict(this,order.owner,previousOwner);
    if (!previousOwner || previousOwner === order.owner) {
      if (previousOwner) this.stationExpedition(source, target, attackers);
      else this.occupyCity(target, [{ source, attackers }], []);
      target.food = Math.min(65535, target.food + food);
      target.money += money;
      events.push({ type: previousOwner ? 'expedition' : 'capture', ruler: order.owner, cityId: target.id,
        text: `${order.owner}${previousOwner ? '增援' : '进驻'}${target.name}。` });
      if (playerAttacks) {
        const specialty=this.state.ruleset==='baye2' && citySpecialty(target);
        const summary = previousOwner ? `已增援${target.name}。` : `已进驻无主城池${target.name}。`+(specialty?specialty.title+'已启用。':'');
        return this.report(order, summary, { status: 'success', label: previousOwner ? '已增援' : '已进驻', summary,
          metrics: [metric('进驻兵力', attackers.reduce((total, general) => total + general.troops, 0), '兵')] });
      }
    } else if (playerAttacks) {
      this.openAttackBattle(source, target, attackers, food, money, order.tactic);
      if(this.battle && order.delegate===true) this.battle.delegate=true;
    } else if (target.owner === this.player) {
      this.startDefenseBattle(source, target, attackers, food);
    } else {
      this.resolveAIExpedition({ source, target, attackers, food, money }, events);
    }
  }

  openAttackBattle(source, target, selected, playerSupply, playerMoney, tactic) {
    this.openJointAttackBattle(target, [{ source, attackers: selected, tactic }], playerSupply, playerMoney);
  }

  openJointAttackBattle(target, columns, playerSupply, playerMoney, rival=false) {
    const fromId = columns[0].source.id, toId = target.id;
    const jointAttack = columns.length > 1;
    const defenders = this.battleDefenders(target).slice(0, jointAttack ? MAX_BATTLE_GENERALS * 2 : MAX_BATTLE_GENERALS);
    const map = siegeFormation(toId,columns,defenders.length);
    const playerUnits = [];
    const attackCommanderIds = [];
    for (const [index, { source, attackers }] of columns.entries()) {
      const units = this.battleUnits(attackers, 'player', map.deployments[index].spawns, attackers[0].owner, playerUnits.length);
      if (jointAttack) for (const unit of units) unit.originCityId = source.id;
      if (units.length) attackCommanderIds.push(units[0].id);
      playerUnits.push(...units);
    }
    const enemyUnits = this.battleUnits(defenders, 'enemy', map.defenderSpawns, target.owner);
    assignDefenseGroups(enemyUnits,map);
    const playerNeed = battleFoodConsumption(playerUnits.reduce((sum, unit) => sum + unit.troops, 0));
    const enemySupply = target.food;
    target.food = 0;
    this.state.battle = {
      version: 2, mode: 'attack', ...(this.state.ruleset==='baye2'?{cityRules:1,buildRules:1,growthRules:1}:{}), cityDefense:this.state.ruleset==='baye2', tactic:columns[0].tactic || 'steady', rangeRule: 'balance16', fromId, toId, targetOwner: target.owner,
      ...(rival?{rival:{ruler:columns[0].attackers[0].owner,selectedId:null,steps:0}}:{}),
      ...(jointAttack ? { attackSourceIds: columns.map(({ source }) => source.id), attackCommanderIds } : {}),
      ...battleContingents(columns),
      map, turn: 1, turnLimit: 30,
      rngState: (this.roll(0x100000000,'war') ^ fromId * 101 ^ toId * 65537) >>> 0,
      supplies: { player: playerSupply, enemy: enemySupply },
      initialSupplies: { player: playerSupply, enemy: enemySupply }, money: { player: playerMoney, enemy: 0 },
      units: [...playerUnits, ...enemyUnits],
      message: `进攻${target.name}·${map.name}。夺取城池核心，或击溃守军。`
    };
    openTactics(this.battle);
    musterLocalUnits(this,this.battle);
    this.battle.weather = nextWeather(this.battle);
    this.battle.forecast = nextWeather(this.battle);
    this.battleLog(`出征携带 ${playerSupply} 粮、${playerMoney} 金；当前兵力每回合耗粮 ${playerNeed}。`);
    if (this.battle.contingents) {
      const [lead,ally]=this.battle.contingents;
      this.battleLog(`${lead.ruler}携粮 ${lead.food}，${ally.ruler}携粮 ${ally.food} 合围。攻下${target.name}归${lead.ruler}，盟军携余粮归建。`);
    }
    if (defenders.length && enemySupply) {
      openCommand(this);
      faceStartingFormations(this.battle);
      this.logBattleOpening();
      openBonds(this.battle,text=>this.battleLog(text),battleStoryRecorder(this.state));
    }
    if (!defenders.length) this.finishBattle('player', '城内无可出战守军');
    else if (!enemySupply) this.finishBattle('player', '敌军粮草耗尽');
    else this.finishBattleIfNeeded();
  }

  battleUnits(generals, side, spawns, ruler, firstIndex = 0, builds = this.state.ruleset==='baye2') {
    return generals.map((general, index) => {
      const force = this.force(general), intelligence = this.intelligence(general);
      const level = general.level || 1;
      const mp = battleMaxMp({ force, intelligence, level });
      return { id: `${side}-${firstIndex + index}`, personId: general.id, name: general.name, side, force, intelligence, level,
        ...(builds ? {buildRules:1,fieldPath:general.path,initialLevel:level} : {}),
        experience: general.experience ?? 0,
        ...(hasArt(general) ? {resolve:openingResolve(general), hitsTaken:0} : {}),
        leadership: general.leadership == null ? undefined : commandOf(general), specialty: general.specialty, equipmentNames: general.equipment?.map(item => item.name), isRuler: general.name === ruler,
        armsType: general.armsType === '水兵' ? '水军' : general.armsType || '步兵', speed: this.itemBonus(general, 'speed'),
        troops: general.troops, initialTroops: general.troops, mp, maxMp: mp,
        ...(activeBranch(general)?{branch:activeBranch(general)}:{}),
        ...spawns[index], moved: false, acted: false, status: {} };
    });
  }

  startDefenseBattle(source, target, attackers, reservedFood, columns=null, money=0) {
    const map = columns ? siegeFormation(target.id,columns,0) : makeBattleMap(source.id, target.id);
    const playerSupply = target.food, enemySupply = reservedFood ?? source.food;
    const attackerOwner = attackers[0].owner;
    const units=[], attackCommanderIds=[];
    for (const [i,column] of (columns || [{source,attackers}]).entries()) {
      const team=this.battleUnits(column.attackers,'enemy',map.deployments[i].spawns,column.attackers[0].owner,units.length);
      if (columns) {
        for (const unit of team) unit.originCityId=column.source.id;
        attackCommanderIds.push(team[0].id);
      }
      units.push(...team);
    }
    if (reservedFood == null) source.food = 0;
    target.food = 0;
    this.state.battle = { version: 2, mode: 'defend', ...(this.state.ruleset==='baye2'?{cityRules:1,buildRules:1,growthRules:1}:{}), cityDefense:this.state.ruleset==='baye2', rangeRule: 'balance16', fromId: source.id, toId: target.id, attackerOwner, targetOwner: target.owner,
      map, turn: 1, turnLimit: 30,
      rngState: (this.roll(0x100000000,'war') ^ source.id * 101 ^ target.id * 65537) >>> 0,
      supplies: { player: playerSupply, enemy: enemySupply },
      initialSupplies: { player: playerSupply, enemy: enemySupply }, money: { player: 0, enemy: money },
      units,
      ...(columns ? {attackSourceIds:columns.map(c=>c.source.id), attackCommanderIds, ...battleContingents(columns)} : {}),
      deployment: { selectedIds: [] },
      message: `${attackerOwner}来犯${target.name}！守住城池核心三十回合，或击溃敌军。` };
    openTactics(this.battle);
    musterLocalUnits(this,this.battle);
    this.battle.weather = nextWeather(this.battle);
    this.battle.forecast = nextWeather(this.battle);
    openCommand(this);
    if (!this.battleDefenders(target).length) this.finishBattle('enemy', '城内无可出战守军');
    else if (!playerSupply) this.finishBattle('enemy', '我军粮草耗尽');
    else if (!enemySupply) this.finishBattle('player', '敌军粮草耗尽');
  }

  deployDefenders(personIds) {
    const battle = this.battle;
    if (!battle?.deployment || battle.mode !== 'defend') throw new Error('当前无需选择守城武将');
    const candidates = this.battleDefenders(this.city(battle.toId));
    const selected = Array.isArray(personIds) ? personIds.map(id => candidates.find(person => person.id === id)) : [];
    if (!selected.length || selected.length > defenseLimit(battle) || new Set(personIds).size !== personIds.length || selected.some(person => !person)) {
      throw new Error(`请选择 1 至 ${defenseLimit(battle)} 名有兵的守城武将`);
    }
    if (battle.contingents) {
      const columns=battle.attackSourceIds.map(id=>({source:this.city(id),attackers:battle.units.filter(u=>u.originCityId===id)}));
      battle.map=siegeFormation(battle.toId,columns,selected.length);
      battle.units.forEach((u,i)=>Object.assign(u,battle.map.attackerSpawns[i]));
      this.battleLog(battle.contingents.map(c=>c.ruler+'军').join('、')+'分路合围。须击溃两路主将，或守住内城。');
    }
    const defenders=this.battleUnits(selected,'player',battle.map.defenderSpawns,this.player,0,battle.buildRules===1);
    assignDefenseGroups(defenders,battle.map);
    musterLocalUnits(this,battle,defenders);
    battle.units.unshift(...defenders);
    deployCommand(this,battle.deployment.recommend);
    faceStartingFormations(battle);
    battle.tactic = battle.deployment.tactic || 'steady';
    if(battle.deployment.delegate===true) battle.delegate=true;
    delete battle.deployment;
    this.logBattleOpening();
    openBonds(battle,text=>this.battleLog(text),battleStoryRecorder(this.state));
    this.finishBattleIfNeeded();
  }

  battleAction(unitId, x, y) {
    const battle = this.battle;
    const unit = battle?.units.find(item => item.id === unitId && item.side === 'player' && alive(item));
    if (!canAct(unit)) throw new Error('请选择本回合可行动的我军');
    const target = occupantAt(battle, x, y);
    if (target?.side === 'enemy') return this.battleAttack(unit, target);
    const move = !target && reachableTiles(battle, unit).find(tile => tile.x === x && tile.y === y);
    if (!move) throw new Error('该格无法到达');
    unit.previous = { x: unit.x, y: unit.y, facing: unit.facing };
    unit.chargeDir = chargeDirection(unit,move.path);
    unit.facing = battlePathFacing(move.path, unit.facing);
    unit.moveDistance = Math.abs(unit.x - x) + Math.abs(unit.y - y);
    unit.x = x; unit.y = y; unit.moved = true;
    const mountSaving = marchMountSaving(battle, unit, move.path);
    if(unit.afterPass){
      delete unit.afterPass;
      unit.acted=true;
      unit.previous=null;
      this.battleLog(unit.name+'穿阵后再次移动，行动结束。');
    }else this.battleLog(`${unit.name}移至${tileAt(battle, x, y) === 'city' ? '城池核心' : '新位置'}，还可攻击、施计或待机。${mountSaving ? `的卢节省 ${mountSaving} 点移动力。` : ''}`);
    if (battle.mode === 'attack' && x === battle.map.objective.x && y === battle.map.objective.y) {
      this.finishBattle('player', '攻占城池核心');
      return;
    }
    this.finishBattleIfNeeded();
  }

  battleUndoMove(unitId) {
    const unit = this.battle?.units.find(item => item.id === unitId && item.side === 'player' && alive(item));
    if (!canAct(unit) || !unit.moved || !unit.previous) throw new Error('当前无法撤回移动');
    if (occupantAt(this.battle, unit.previous.x, unit.previous.y)) throw new Error('原位置已被其他部队占据');
    unit.x = unit.previous.x; unit.y = unit.previous.y;
    unit.facing = unit.previous.facing;
    delete unit.chargeDir;
    unit.moved = false; unit.previous = null; unit.moveDistance = 0;
    this.battleLog(`${unit.name}撤回移动，可重新选择路线。`);
  }

  logBattleOpening() {
    const line=rematchLine(this.state,this.battle);
    if(line)this.battleLog(line);
    for (const unit of this.battle.units) {
      const bonus = hasArt(unit) ? openingResolveBonus(unit) : 0;
      if (bonus) this.battleLog(`${unit.name}携三略出战，战意 +${bonus}。`);
    }
  }

  battleLog(message, retreatLine) {
    if (!this.battle) return;
    this.battle.message = message;
    this.battle.log ||= [];
    this.battle.log.unshift({ round: this.battle.turn, text: message, ...(retreatLine ? { retreatLine } : {}) });
    this.battle.log.length = Math.min(30, this.battle.log.length);
  }

  battleGeneral(attacker) {
    if (!attacker?.personId) return null;
    return this.battleUnitCity(this.battle, attacker)?.generals.find(person => person.id === attacker.personId);
  }

  battleUnitCity(battle, unit) {
    const attackerSide = battle.mode === 'attack' ? 'player' : 'enemy';
    return this.city(unit.side === attackerSide ? unit.originCityId ?? battle.fromId : battle.toId);
  }

  promotionStats(general, level) {
    if (general.leadership == null) return { level };
    const promoted = { ...general, level };
    return { level, force: this.force(promoted), intelligence: this.intelligence(promoted), leadership: commandOf(promoted) };
  }

  battleExperience(attacker, total, effect = null) {
    const general = this.battleGeneral(attacker);
    if (!general || !total) return;
    if(this.state.ruleset==='baye2'){
      const remaining=experienceRemaining(general);
      total=Math.min(total,remaining);
      if(total<=0)return;
    }
    general.experience = (general.experience || 0) + total;
    let leveled = false;
    const threshold=this.state.ruleset==='baye2'?experienceToNext(general.level):GENERAL_LEVEL_EXPERIENCE;
    if (general.experience >= threshold) {
      general.experience -= threshold;
      if (general.level < MAX_GENERAL_LEVEL) {
        general.level++;
        Object.assign(attacker, this.promotionStats(general, general.level));
        attacker.maxMp = battleMaxMp(attacker);
        const art=artId(attacker);
        if (!this.battle.rival) recordPromotion(this.state,general,this.city(this.battle.toId)?.name);
        if (attacker.buildRules && general.level===5 && fieldPath(attacker))
          this.battleLog(general.name+'领悟「'+fieldStudy[fieldPath(attacker)][0]+'」。');
        if (attacker.buildRules && general.level===TRAIT_LEVEL && traitsFor(attacker).length)this.battleLog(general.name+'特性精通 · '+traitsFor(attacker).map(t=>t.name).join('、')+'。');
        if (art && general.level===ART_LEVEL) {
          attacker.resolve=openingResolve(attacker, false);
          attacker.hitsTaken=0;
          this.battleLog(general.name+'习得'+SKILLS[art].name+'。');
        }
        if (attacker.side==='player' && general.level===MAX_GENERAL_LEVEL && general.leadership!=null) this.battleLog(general.name+'获称「百战」，下次开战战意 +12。');
        if (art && general.level===AWAKEN_LEVEL) this.battleLog(general.name+'的'+SKILLS[art].name+'已觉醒。');
        leveled = true;
        if (effect) effect.promotion = { unitId: attacker.id, level: general.level, maxMp: attacker.maxMp };
      }
    }
    attacker.experience = general.experience;
    if (effect) effect.experience = { unitId: attacker.id, gained: total, value: attacker.experience };
    const progress=general.level>=MAX_GENERAL_LEVEL?'已满级':general.experience+'/'+(this.state.ruleset==='baye2'?experienceToNext(general.level):GENERAL_LEVEL_EXPERIENCE);
    this.battleLog(`${general.name}获得战场经验 ${total}${leveled ? `，升至 ${general.level} 级` : ''}（${progress}）。`);
  }

  beginBattleEffects() { this.battleEffects = []; }

  takeBattleEffects() {
    const effects = this.battleEffects || [];
    this.battleEffects = null;
    return effects;
  }

  battleImpact(target, before) {
    const impact = { targetId: target.id, to: { x: target.x, y: target.y }, side: target.side,
      after: target.troops, status: { ...target.status },
      loss: before - target.troops, exit: alive(target) ? null : 'rout' };
    if (before > 0 && impact.exit && target.personId) {
      const officer = this.battleGeneral(target) || target;
      const recent = (this.battle.log || []).flatMap(entry => entry.retreatLine ? [entry.retreatLine] : []);
      const signature = OFFICER_RETREAT_DIALOGUE[officer.name];
      if (signature) {
        const turns = this.officerDialogueTurns();
        const key = `${officer.name}:retreat`;
        const alternatives = signature.filter(line => line !== turns[key]);
        impact.retreatLine = turns[key] = chooseDialogue(alternatives, 0, recent);
      } else {
        const lines = BATTLE_RETREAT_DIALOGUE[officer.character] || BATTLE_RETREAT_DIALOGUE[0];
        impact.retreatLine = chooseDialogue(lines, 0, recent);
      }
      this.battleLog(`${target.name}：「${impact.retreatLine}」`, impact.retreatLine);
    }
    return impact;
  }

  recordBattleHit(attacker, target, before, kind = 'attack') {
    recordImpact(this.battle,attacker,target,before,kind==='counter'?'反击':'普攻');
    creditImpact(this.state, attacker, target, before);
    attacker.facing = battleFacing(attacker, target);
    target.facing = battleFacing(target, attacker);
    if (!this.battleEffects) return null;
    const effect = { type: 'hit', kind, armsType: attacker.armsType,
      from: { x: attacker.x, y: attacker.y }, ...this.battleImpact(target, before) };
    this.battleEffects.push(effect);
    return effect;
  }

  recordShadowEscape(unit) {
    unit.shadowUsed = true;
    this.battleLog(`${unit.name}凭绝影脱险，保留 1 兵。`);
  }

  applyTroopDamage(unit, hit) {
    unit.troops -= hit.losses;
    if (hit.escaped) this.recordShadowEscape(unit);
  }

  battleStrikePreview(attacker, target, skillId = null) {
    const battle = this.battle;
    if (!battle || !target) return null;
    if (skillId) {
      if (skillError(battle, attacker, skillId, target) || SKILLS[skillId].target === 'none') return null;
    } else if (attackError(battle, attacker, target)) return null;

    const cost=skillId?tacticCost(attacker,SKILLS[skillId]):0;
    const countered=skillId && counterField(battle,attacker,SKILLS[skillId]);
    if(countered)return {
      cost,refund:0,countered:true, note:'鹰视狼顾将抵消此计，消耗 '+cost+' 点及本次行动。',
      losses:0,healing:0,supplyLoss:0,additionalTargets:0,combinedLoss:0,combinedHealing:0,
      secondary:[],defeated:false,chance:0,counterLoss:0,success:0
    };
    const strike = skillId ? null : strikePlan(battle,attacker,target);
    const damage = skillId ? skillDamage(battle, attacker, target, skillId) : strike.damage;
    const skill = SKILLS[skillId];
    const healing = skill?.target === 'ally' && damage ? Math.max(0,Math.min(recoveryLimit(target) - target.troops, damage)) : 0;
    const impact = strike?.hit || (skill?.target === 'enemy' ? tacticHit(target,skill,damage) : null);
    const losses = impact?.losses ?? 0;
    const supplyLoss = skill?.supplies ? Math.min(battle.supplies[target.side],
      skillDamage(battle, attacker, target, skillId, skill.supplies)) : 0;
    const others = skill?.area ? skillRecipients(battle,attacker,skillId,target).slice(1) : [];
    const additionalTargets = others.length;
    const otherHits = skill?.area && skill.target === 'enemy'
      ? others.map(unit => ({unit,...tacticHit(unit,skill,skillDamage(battle,attacker,unit,skillId))})) : [];
    const combinedLoss = skill?.area && skill.target === 'enemy'
      ? losses + otherHits.reduce((sum,hit) => sum + hit.losses, 0) : 0;
    const push = skillId==='crescent' ? knockback(battle,attacker,target,losses) : null;
    const field=isFormation(skillId)?makeField(skillId,attacker,target):null;
    const combinedHealing = skill?.area && skill.target==='ally' ? healing + others.reduce((sum,u)=>
      sum+Math.max(0,Math.min(recoveryLimit(u)-u.troops,skillDamage(battle,attacker,u,skillId))),0) : 0;
    let note=strike?.traits.join(' · ') || (advisorBoost(attacker,skillId)?'军师运筹':mysticBoost(attacker,skillId)?'天师驭象':'');
    if(field){
      const count=beneficiaries(battle,field).length;
      if(field.rounds===3)note=(skillId==='eightGates'?'困敌 ':skillId==='hawkWatch'?'阵内敌军 ':'护持 ')+count+' 队 · 两格 · 三轮';
      else if(field.charges===3)note='破绽 · 两轮内强化三次普攻';
      else if(skillId==='hawkWatch')note='阵内敌军 '+count+' 队 · 两格 · 两轮 · 反制一次';
      else if(skillId==='tenVictories')note='破绽 · 两轮内强化两次普攻';
      else note=(skillId==='eightGates'?'困敌 ':'护持 ')+count+' 队 · 两格 · 两轮';
    }
    const synergy=skill && spellBond(battle,attacker,skillId,skill);
    if(synergy)note=[note,synergy.title].filter(Boolean).join(' · ');
    const boost=skill && studyPower(attacker,skill,skillId);
    if(boost)note=[note,fieldStudy[fieldPath(attacker)][0]+' +'+boost+'%'].filter(Boolean).join(' · ');
    if(skill && talentSaving(attacker,skill))
      note=[note,traitsFor(attacker).find(t=>t.label===skill.name).name+'省计'].filter(Boolean).join(' · ');
    if(strike?.mark)note=(note?note+' · ':'')+'破绽增伤已计入 · 可用 '+strike.mark.charges+' 次';
    if(skillId==='crescent' && losses<target.troops) note=push?'击退一格':'退路受阻，仅重击';
    if(skillId==='ironRide') note=chargeLength(attacker)?'冲锋 '+chargeLength(attacker)+' 格':'未获冲锋加成';
    if(skillId==='loneHunt') note=isolated(battle,target)?'孤军重创':'有友军接应';
    if(skillId==='eagleEye') note='无视地形防御加成';
    // Retaliation uses the defender's remaining troops and any promotion earned by the attacker.
    const defender = { ...target, troops: target.troops - losses };
    const chance = strike?.chance || 0;
    let counterHit;
    if (chance) {
      const general = this.battleGeneral(attacker);
      const total = attackExperience(battle,attacker,target,strike);
      const promoted = general && general.level < MAX_GENERAL_LEVEL && (general.experience || 0) + total >=
        (this.state.ruleset==='baye2'?experienceToNext(general.level):GENERAL_LEVEL_EXPERIENCE);
      const recipient = promoted ? { ...attacker, ...this.promotionStats(general, general.level + 1) } : attacker;
      counterHit = troopDamage(recipient, attackDamage(battle, strike.responder, recipient, COUNTER_DAMAGE_MULTIPLIER));
    }
    const landing = skillId === 'dragonPass' ? passDestination(attacker,target) : null;
    const secondary = strike?.secondary || [];
    const awakening = skill?.resolveCost ? artOutcome(battle,attacker,skillId,target,impact ? losses : damage) : null;
    const chanceNotes = [];
    const success = skillId ? skillSuccessChance(attacker, target, skillId, chanceNotes) : null;
    if (skill?.condition && !effectiveCondition(target,skill))
      chanceNotes.push('已连续两次无法行动，本次不再附加'+(skill.condition==='stone'?'石阵':'混乱'));
    if (impact?.escaped) chanceNotes.push('绝影脱险，保留 1 兵');
    for (const hit of otherHits) if (hit.escaped) chanceNotes.push(hit.unit.name + '绝影脱险，保留 1 兵');
    if (counterHit?.escaped) chanceNotes.push('若遭反击，绝影脱险保留 1 兵');
    if (chanceNotes.length) note = [note, ...chanceNotes].filter(Boolean).join(' · ');
    const nearby=others.map((u,i)=>({name:u.name,change:skill.target==='ally'
      ?Math.max(0,Math.min(recoveryLimit(u)-u.troops,skillDamage(battle,attacker,u,skillId)))
      :-(otherHits[i]?.losses||0)}));
    let comparison;
    if (skill?.resolveCost && isPhysical(skillId)) {
      const blocked = attackError(battle,attacker,target);
      const normal = blocked ? null : strikePlan(battle,attacker,target);
      comparison = {
        blocked, normalLoss:normal?.hit.losses,
        normalTotal:normal && normal.hit.losses + normal.secondary.reduce((sum,h)=>sum+h.losses,0),
        artTotal:skill.area ? combinedLoss : losses
      };
    }
    return { nearby, comparison, counterUnit:chance?strike.responder.name:null, cost, refund:tacticRefund(attacker,cost), awakening, losses, healing, supplyLoss, additionalTargets, combinedLoss, combinedHealing, field, secondary, landing, push, note, defeated: skill?.condition === 'rout' || !alive(defender), chance, counterLoss:counterHit?.losses ?? 0,
      success };
  }

  supportExperience(support,guard) {
    if(!support || support.unit.supportTurn===this.battle.turn || !alive(support.unit))return;
    const ally=support.unit;
    ally.supportTurn=this.battle.turn;
    if(guard)creditGuard(this.state,ally);
    this.battleExperience(ally,3);
  }

  battleAttack(unit, target, multiplier = 1) {
    const error = attackError(this.battle, unit, target);
    if (error) throw new Error(error);
    if (unit.previous) recordManeuver(this,unit,unit.previous);
    const strike = strikePlan(this.battle,unit,target,multiplier,battleStoryRecorder(this.state));
    const {hit,secondary} = strike;
    const attackXP=attackExperience(this.battle,unit,target,strike);
    const assist=hit.losses && supportFor(this.battle,unit,'inspire');
    const cover=hit.losses && hit.losses<target.troops && supportFor(this.battle,target,'cover');
    const protectedByMirror = heartMirrorReady(target);
    if (protectedByMirror) target.heartMirrorUsed = true;
    const before = target.troops;
    this.applyTroopDamage(target, hit);
    const effect = this.recordBattleHit(unit, target, before);
    if(strike.mark){
      spendField(this.battle,strike.mark);
      const next=this.battle.formations?.find(f=>f.sourceId===strike.mark.sourceId);
      if(effect)effect.spentField=strike.mark.sourceId;
      this.battleLog('十胜十败，'+target.name+'露出破绽，'+(next?'还可追击一次。':'标记消失。'));
    }
    this.battleExperience(unit,attackXP,effect);
    unit.acted = true;
    const facing = unit.facing;
    for (const hit of secondary) {
      const previous = hit.unit.troops;
      this.applyTroopDamage(hit.unit, hit);
      if (hit.reason === '护卫分担' && hit.losses > 0) creditGuard(this.state, hit.unit);
      this.recordBattleHit(unit, hit.unit, previous, 'attack');
      this.battleLog(`${hit.reason}，${hit.unit.name}损失 ${hit.losses} 兵。`);
    }
    unit.facing = facing;
    takeHit(target);
    resolveAction(unit, before > target.troops, !alive(target) || secondary.some(hit => !alive(hit.unit)));
    const counter = this.battleCounterattack(strike, unit);
    this.supportExperience(assist,false);
    this.supportExperience(cover,true);
    this.battleLog(`${strike.traits.length?strike.traits.join('、')+' · ':''}${unit.name}攻击${target.name}，伤兵 ${before - target.troops}${protectedByMirror ? '（护心镜减伤）' : ''}${counter ? `；${unit.name}损失 ${counter} 兵` : ''}。`);
    this.finishBattleIfNeeded();
  }

  battleCounterattack({candidate: defender, chance, riposte}, attacker) {
    if (!chance || (chance < 1 && battleRoll(this.battle) >= chance)) return 0;
    if (riposte) defender.guardSpent = true;
    const damage = attackDamage(this.battle, defender, attacker, COUNTER_DAMAGE_MULTIPLIER);
    const before = attacker.troops;
    this.applyTroopDamage(attacker, troopDamage(attacker, damage));
    this.recordBattleHit(defender, attacker, before, 'counter');
    defender.countered = true;
    return before - attacker.troops;
  }

  battleSkill(unitId, skillId, targetId = null) {
    return this.battleSkillForSide(unitId, skillId, targetId, 'player');
  }

  battleSkillForSide(unitId, skillId, targetId, side, rollSkill = battleRoll) {
    const battle = this.battle;
    const unit = battle?.units.find(item => item.id === unitId && item.side === side);
    const target = battle?.units.find(item => item.id === targetId);
    const error = skillError(battle, unit, skillId, target);
    if (error) throw new Error(error);
    const skill = SKILLS[skillId];
    if (skill.target !== 'none' && !target) throw new Error('请选择计谋目标');
    if (unit.previous) recordManeuver(this,unit,unit.previous);
    if (target) unit.facing = battleFacing(unit, target);
    const affected = skillRecipients(battle,unit,skillId,target);
    const effect = this.battleEffects ? { type: 'cast', skillId: skill.cue || skillId, skillName: skill.name,
      ...(skill.resolveCost ? {artId:skillId,hero:unit.name} : {}),
      from: { x: unit.x, y: unit.y }, to: target ? { x: target.x, y: target.y } : { x: unit.x, y: unit.y },
      impacts: [] } : null;
    // A first kill must not remove brawl, isolation or a formation for later hits.
    // Use the same pre-cast board as the preview and both automated planners.
    const physicalHits = skill.resolveCost && isPhysical(skillId)
      ? new Map(affected.map(u => [u, skillDamage(battle,unit,u,skillId)])) : null;
    const artPower = skill.resolveCost ? physicalHits?.get(target) ?? skillDamage(battle,unit,target,skillId) : 0;
    const artDamage = skill.resolveCost && skill.target === 'enemy' ? tacticHit(target,skill,artPower).losses : artPower;
    const push = skillId==='crescent' ? knockback(battle,unit,target,artDamage) : null;
    const surrounding = skillId === 'surround' ? surroundAttackers(battle, unit, target) : [];
    if (effect && surrounding.length) effect.origins = surrounding.map(({ x, y }) => ({ x, y }));
    const follow=skillId==='dragonPass' && activeMastery(unit,skillId)?.step;
    const awakening = skill.resolveCost ? artOutcome(battle,unit,skillId,target,artDamage) : null;
    if (skill.resolveCost) unit.resolve = resolveValue(unit) - skill.resolveCost;
    const cost=tacticCost(unit,skill);
    unit.mp -= cost;
    unit.acted = true;
    const tutored=talentSaving(unit,skill);
    if(tutored)this.battleLog(unit.name+'以'+traitsFor(unit).find(t=>t.label===skill.name).name+'施展'+skill.name+'，实耗 '+cost+' 点计谋点。');
    const drill=fireSaving(unit,skill);
    if(drill)this.battleLog(unit.name+'以浔阳火营之法施计，节省 '+drill+' 点计谋点。');
    const saving = tacticCost(unit, skill, false) - cost;
    if (saving) {
      const books=['孙子兵法',isControlTactic(skillId)&&'鬼谷子'].filter(name=>name&&unit.equipmentNames?.includes(name));
      this.battleLog(unit.name+'的'+books.join('、')+'节省 '+saving+' 点计谋点。');
    }
    // A legal hostile cast can intentionally draw out the watch. The cost is
    // paid once, before any success roll, refund, splash or status change.
    const trap=counterField(battle,unit,skill);
    if(trap){
      spendField(battle,trap);
      this.battleLog('司马懿以鹰视狼顾反制'+unit.name+'的'+skill.name+'，消耗 '+cost+' 计谋点，阵法已破。');
      if(effect){
        effect.failed=true;
        effect.spentField=trap.sourceId;
        effect.skillPoints={unitId:unit.id,value:unit.mp};
        this.battleEffects.push(effect);
      }
      return;
    }
    const chanceNotes = [];
    const failed = !usesRatings(unit) && !skill.resolveCost && rollSkill(battle) >= skillSuccessChance(unit, target, skillId, chanceNotes);
    for (const note of chanceNotes) this.battleLog(`${unit.name}施展${skill.name}，${note}。`);
    // A completed cast uses this unit's only action for the turn.
    const refund = failed ? 0 : tacticRefund(unit, cost);
    unit.mp += refund;
    if (effect) effect.skillPoints = { unitId: unit.id, value: unit.mp };
    if (failed) {
      this.battleLog(`${unit.name}施展${skill.name}失败，消耗 ${cost} 计谋点。`);
      if (effect) {
        effect.failed = true;
        this.battleEffects.push(effect);
      }
      return;
    }
    if(skill.resolveCost||isFormation(skillId))highlight(battle,unit.name+'施展'+skill.name);
    creditCast(this.state, unit, !!skill.resolveCost);
    const synergy=spellBond(battle,unit,skillId,skill);
    if(synergy)this.battleLog(synergy.title+' · '+unit.name+'的'+skill.name+'威力提高。');
    if (refund) this.battleLog(`${unit.name}的白羽扇返还 ${refund} 点计谋点。`);
    if(isFormation(skillId)){
      const field=makeField(skillId,unit,target);
      battle.formations=[...(battle.formations||[]).filter(f=>fieldCenter(battle,f)),field];
      const affectedUnits=beneficiaries(battle,field);
      if(effect){
        effect.field=field;
        for(const u of affectedUnits)effect.impacts.push(this.battleImpact(u,u.troops));
      }
      this.battleLog(skillId==='tenVictories'?'郭嘉识破'+target.name+'的破绽，两轮内可集火'+(field.charges===3?'三':'两')+'次。':
        unit.name+'布下'+skill.name+'，阵内'+affectedUnits.length+'队，持续'+(field.rounds===3?'三':'两')+'轮。');
      this.battleExperience(unit,8,effect);
    } else if (skillId === 'change') {
      battle.weather = nextWeather(battle);
      if (effect) effect.weather = battle.weather;
      this.battleLog(`${unit.name}施展天变，当前天气为${battle.weather}。`);
      this.battleExperience(unit, 8, effect);
    } else if (skillId === 'recon') {
      const opponent = side === 'player' ? 'enemy' : 'player';
      const intel = { amount: battle.supplies[opponent], round: battle.turn };
      if (side === 'player') battle.enemySupplyIntel = intel;
      if (effect) effect.recon = { side: opponent, ...intel };
      this.battleLog(`${unit.name}使用谍报，查明${side === 'player' ? '敌军' : '我军'}剩余 ${intel.amount} 粮。`);
      this.battleExperience(unit, 8, effect);
    } else {
      let effective = false;
      let defeated = false;
      if (skill.supplies) {
        const removed = Math.min(battle.supplies[target.side], skillDamage(battle, unit, target, skillId, skill.supplies));
        battle.supplies[target.side] -= removed;
        effective = removed > 0;
        if (effect) effect.supplies = { side: target.side, loss: removed, after: battle.supplies[target.side] };
        this.battleLog(`${unit.name}施展${skill.name}，对方损失 ${removed} 粮。`);
      }
      let experience = 0,care=0;
      const damageHits=[];
      const level = unit.level || 1;
      const boost=studyPower(unit,skill,skillId);
      if(boost)this.battleLog(unit.name+' · '+fieldStudy[fieldPath(unit)][0]+'，'+skill.name+'效果提高 '+boost+'%。');
      for (const recipient of affected) {
        const before = recipient.troops;
        const power = physicalHits?.get(recipient) ?? skillDamage(battle, unit, recipient, skillId);
        const impact = skill.target === 'enemy' ? tacticHit(recipient,skill,power) : null;
        // Ordinary skills replace the recipient's condition. Surround is a chain of attacks.
        const cleansed = skill.target === 'ally' && (!skill.resolveCost || cleansingArt(skillId)) && disabledBy(recipient);
        const condition = effectiveCondition(recipient,skill);
        const previousStatus = recipient.status;
        const afflicted = condition && !recipient.status?.[condition];
        recipient.status = skillStatus(recipient,skillId,unit);
        if (!recipient.status?.stone) delete recipient.stoneSource;
        else if (condition === 'stone' && unit.side === 'player' && this.state.chronicle && !battle.rival && !this.state.practice)
          recipient.stoneSource = unit.id;
        if (skillId === 'surround') {
          const remaining = before - impact.losses;
          for (const ally of surrounding) {
            const damage = surroundDamage(battle, ally, recipient);
            const prior = recipient.troops;
            const losses = Math.min(damage, prior - remaining);
            if(!battle.growthRules)experience += strikeExperience(ally.level || 1, recipient.level || 1, losses, !impact.escaped && damage > prior);
            recipient.troops -= losses;
            recordImpact(battle,ally,recipient,prior,skill.name);
            creditImpact(this.state, ally, recipient, prior);
          }
          if (impact.escaped) this.recordShadowEscape(recipient);
        } else if (skill.target === 'ally') recipient.troops += Math.max(0, Math.min(recoveryLimit(recipient) - before, power));
        else if (impact) this.applyTroopDamage(recipient, impact);
        if (skill.guards) {
          unit.guarding = recipient.id;
          this.battleLog(`${unit.name}护卫${recipient.name}。`);
        } else if (skillId === 'bridgeStand') {
          unit.holding = true;
          this.battleLog(`${unit.name}横刀守隘。`);
        } else if (skillId === 'redCliffs' && alive(recipient)) {
          recipient.ember = unit.side;
          delayedSource(battle,recipient,'ember',unit);
          if (unit.side === 'player' && this.state.chronicle && !battle.rival && !this.state.practice) recipient.emberSource = unit.id;
          this.battleLog(`${recipient.name}身陷业火，须远离友军或涉水灭火。`);
        }
        if (skillId !== 'surround') {
          recordImpact(battle,unit,recipient,before,skill.name,afflicted&&condition);
          creditImpact(this.state, unit, recipient, before, cleansed);
        }
        if(condition==='stone')delayedSource(battle,recipient,'stone',unit);
        const change = recipient.troops - before;
        if(battle.buildRules && change>=0 && unit!==recipient && recipient.side===unit.side)
          care+=Math.ceil(change/100)+(cleansed?4:0);
        if (change < 0 && synergy) battleStoryRecorder(this.state)?.(synergy.id,unit,bondPartner(battle,unit,synergy,3));
        if (change < 0) takeHit(recipient);
        if (change || cleansed || afflicted) effective = true;
        if (recipient.side !== unit.side && !alive(recipient)) defeated = true;
        if(battle.growthRules){
          if(change<0 && recipient.side!==unit.side)
            damageHits.push({level:recipient.level,losses:-change,routed:!alive(recipient)});
        }else if(skillId!=='surround')experience+=combatExperience(level,recipient.level||1,Math.abs(change));
        const details = [cleansed ? '解除异常' : '', change > 0 ? `补充 ${change} 兵` : change < 0 ? `损失 ${-change} 兵` : '', skillId==='longRoar' ? alive(recipient) && '陷入震慑' : (alive(recipient) || condition==='rout') && SKILL_CONDITION_TEXT[condition]].filter(Boolean);
        if (details.length) this.battleLog(`${unit.name}施展${skill.name}，${recipient.name}${details.join('，')}。`);
        if (effect) {
          const hit = this.battleImpact(recipient, before);
          // The replay needs the full status for icons but only this cast's
          // effects for its transient captions.
          if (condition && hit.status[condition]) hit.condition = condition;
          if (cleansed) hit.cleared = Object.keys(previousStatus).filter(key =>
            previousStatus[key] && key !== 'ward' && !hit.status[key]);
          effect.impacts.push(hit);
        }
      }
      if (battle.command && skill.resolveCost && skill.target==='enemy' && affected.length>=2) {
        highlight(battle,unit.name+'施展'+skill.name+'，同时命中 '+affected.length+' 队。');
      }
      if (skillId === 'dragonPass') {
        const destination = passDestination(unit,target);
        Object.assign(unit,destination,{moved:true,previous:null});
        this.battleLog(`${unit.name}穿阵而过，抵达敌后。`);
      }
      if (!skill.resolveCost) resolveAction(unit,effective,defeated,skill.target === 'ally');
      const reward=battle.growthRules
        ? damageHits.length ? damageExperience(level,damageHits) : effective ? 4 : 0
        : skillId==='surround' ? Math.floor(experience/2) : combatExperience(level,affected.at(-1).level||1,experience);
      this.battleExperience(unit,reward+Math.min(10,care),effect);
    }
    if (awakening) {
      if (awakening.holding) unit.holding=true;
      if (awakening.exposed) unit.exposed=true;
      if (awakening.food) {
        unit.supplied=true;
        battle.supplies[side]+=awakening.food;
        if(effect)effect.supplies={side,gain:awakening.food,after:battle.supplies[side]};
      }
      for (const {unitId,value} of awakening.points) {
        const recipient=battle.units.find(u=>u.id===unitId);
        const hit=effect?.impacts.find(h=>h.targetId===unitId);
        if(hit)hit.mpChange=value-recipient.mp;
        recipient.mp=value;
      }
      for(const {unitId,value} of awakening.resolve||[]){
        battle.units.find(u=>u.id===unitId).resolve=value;
      }
      if (effect) effect.awakening=awakening;
      this.battleLog(unit.name+' · '+awakening.note+'。');
    }
    if (effect) this.battleEffects.push(effect);
    if(follow && alive(unit) && distance(unit,battle.map.objective)>0){
      Object.assign(unit,{afterPass:true,acted:false,moved:false,moveDistance:0});
      delete unit.chargeDir;
      const auto=side==='enemy';
      if(auto || !reachableTiles(battle,unit).length){
        const plan=auto ? planAfterPass(battle,unit) : null;
        if(plan?.type==='move'){
          Object.assign(unit,{x:plan.x,y:plan.y,facing:battlePathFacing(plan.path,unit.facing)});
          this.battleEffects?.push({type:'move',forced:true,unitId:unit.id,path:plan.path});
        }
        delete unit.afterPass;
        unit.acted=unit.moved=true;
      }
    }
    if (push) {
      this.battleEffects?.push({type:'move',forced:true,unitId:target.id,path:[{x:target.x,y:target.y},push]});
      Object.assign(target,push,{previous:null});
      this.battleLog(target.name+'被击退一格。');
    }
    this.finishBattleIfNeeded();
  }

  battleWait(unitId) {
    const unit = this.battle?.units.find(item => item.id === unitId && item.side === 'player' && alive(item));
    if (!canAct(unit)) throw new Error('请选择尚未下令的我军');
    if (unit.previous) recordManeuver(this,unit,unit.previous);
    unit.acted = true;
    if(unit.afterPass)delete unit.afterPass;
    else if (this.battle.rangeRule !== 'modern') unit.mp = Math.min(unit.maxMp, unit.mp + 1);
    this.battleLog(`${unit.name}待机整队。`);
  }

  enemyAttackTarget(battle, enemy, players) {
    const attackable = players.filter(player => canAttack(battle, enemy, player));
    if ((battle.cityDefense && battle.mode==='attack') || campaignSiege(battle)) {
      return attackable.reduce((best,unit)=>{
        const score=attackScore(battle,enemy,unit);
        return !best || score>best.score ? {unit,score} : best;
      },null);
    }
    const commander = battle.mode === 'attack' && attackable.find(player => (battle.attackCommanderIds ?? ['player-0']).includes(player.id));
    if (commander) return { unit: commander, score: Infinity };
    return attackable.reduce((best, unit) => {
      const {damage,hit,secondary,chance,responder} = strikePlan(battle,enemy,unit);
      const counter = chance ? attackDamage(battle,responder,enemy,COUNTER_DAMAGE_MULTIPLIER) : 0;
      const reply = troopDamage(enemy, counter);
      const score = (hit.escaped ? hit.losses : damage) + secondary.reduce((sum,hit)=>sum+hit.losses,0) -
        chance * (reply.escaped ? reply.losses : counter);
      return !best || score > best.score ? { unit, score } : best;
    }, null);
  }

  moveEnemy(battle, enemy, players, movementFields = new Map()) {
    if(commanded(battle)){
      const order=siegeOrder(battle,enemy,players);
      if(order.type!=='move')return order;
      const from={x:enemy.x,y:enemy.y};
      this.applyEnemyMove(battle,enemy,order);
      recordManeuver(this,enemy,from);
      return order.follow;
    }
    if (pinned(enemy) || tileAt(battle, enemy.x, enemy.y) === 'city') return;
    const objective = battle.map.objective;
    const guardsCore = enemy.defenseGroup === 0;
    const commanders = players.filter(player => (battle.attackCommanderIds ?? ['player-0']).includes(player.id));
    const ownFront = enemy.againstSourceId === undefined ? [] : players.filter(unit => unit.originCityId === enemy.againstSourceId);
    const priority = commanders.find(unit => ownFront.includes(unit)) || ownFront[0] ||
      commanders.sort((a, b) => distance(enemy, a) - distance(enemy, b))[0] || players[0];
    // The second detachment in a joint siege continues to screen its own road.
    const line=enemy.defenseGroup===1?null:defenseLine(battle,'enemy');
    if (holdOutpost(battle,enemy,line,players)) return;
    const returning=line && distance(enemy,objective)>line.radius;
    if(line?.guard && !returning && line.nearest>line.radius+8) return;
    const aim = battle.mode === 'defend' || returning || (guardsCore && !line?.urgent) ? objective : priority;
    // Share the terrain field only when step costs and destination match.
    const fieldKey = `${movementCostKey(enemy)}:${aim.x},${aim.y}`;
    if (!movementFields.has(fieldKey)) movementFields.set(fieldKey, distanceField(battle, enemy, aim));
    const baseField = movementFields.get(fieldKey);
    const field = aim === objective && battle.mode === 'defend'
      ? siegeMarchField(battle, enemy, baseField) : baseField;
    const reachable = reachableTiles(battle, enemy);
    const choices = guardsCore && !line ? reachable.filter(point => distance(point, objective) <= 4) : reachable;
    const march = (battle.mode === 'defend' || line && !line.guard) &&
      choices.find(point => point.x === objective.x && point.y === objective.y);
    const readyArt = resolveValue(enemy)===100;
    const siege = campaignSiege(battle);
    const assault = siege && battle.mode === 'defend';
    const screen = !march && commanderScreen(battle,enemy,players,choices);
    const best = march || [enemy, ...choices].map(point => {
      if (screen && !screen(point)) return null;
      const d=distance(point,objective);
      if(line && !returning && d>line.radius+1) return null;
      const moved=point===enemy?enemy:{...enemy,x:point.x,y:point.y,moved:true,moveDistance:distance(enemy,point),chargeDir:chargeDirection(enemy,point.path)};
      // Vacating the old square can open a line of fire, including a spear thrust.
      const board = moved === enemy || !(siege || readyArt) ? battle
        : {...battle, units:battle.units.map(u=>u===enemy?moved:u)};
      let target=this.enemyAttackTarget(siege ? board : battle,moved,players);
      const risk = siege ? incomingDamage(board,moved,players) : 0;
      if (point!==enemy && risk>=enemy.troops*.8 && !screen) return null;
      const aiding=battle.buildRules && (fieldPath(enemy)==='civil' || traitsFor(enemy).some(t=>t.role==='医者'||t.id==='ward'));
      if(readyArt || assault || aiding){
        const art=bestSkill(board,moved,{signatureOnly:!assault && !aiding});
        const recipient=art && board.units.find(p=>p.id===art.targetId);
        if(recipient && (!target || art.score>target.score*ENEMY_SKILL_ATTACK_THRESHOLD)){
          target={unit:recipient,score:art.score};
        }
      }
      if(line && point!==enemy && !returning) {
        if(d>line.radius && !(target && target.unit.side!==enemy.side && line.allies.some(a=>canAttack(battle,target.unit,a)))) return null;
        if(!target && line.nearest>line.radius+1) return null;
      }
      const escort=screenValue(board,moved)+siteScore(battle,enemy,point);
      return {point, damage:target && siege ? Math.max(1,target.score-risk*.35) : target?.score || 0,
        position:(line && target?lineScore(battle,line,enemy,point):0)+escort,
        pathLength: (field.get(`${point.x},${point.y}`) ?? Infinity) + risk*.03 - escort*.11};
    }).filter(Boolean).sort((a, b) => {
      if (line && a.damage>0 && b.damage>0 && b.damage+b.position!==a.damage+a.position)
        return b.damage+b.position-a.damage-a.position;
      if (b.damage !== a.damage) return b.damage - a.damage;
      if (a.damage) {
        const priority=siteScore(battle,enemy,b.point)-siteScore(battle,enemy,a.point);
        if(priority)return priority;
        const covered = point => Number(terrainCombatModifiers(enemy, tileAt(battle, point.x, point.y),battle).defensePercent > 0);
        return covered(b.point) - covered(a.point) || distance(enemy, b.point) - distance(enemy, a.point);
      }
      return a.pathLength - b.pathLength;
    })[0].point;
    if (best === enemy) return;
    this.applyEnemyMove(battle,enemy,best);
  }

  applyEnemyMove(battle,enemy,best) {
    if (this.battleEffects) this.battleEffects.push({ type: 'move', unitId: enemy.id, path: best.path });
    enemy.chargeDir = chargeDirection(enemy,best.path);
    enemy.moveDistance = distance(enemy, best);
    enemy.facing = battlePathFacing(best.path, enemy.facing);
    enemy.x = best.x; enemy.y = best.y; enemy.moved = true;
    const mountSaving = marchMountSaving(battle, enemy, best.path);
    if (mountSaving) this.battleLog(`${enemy.name}骑乘的卢，节省 ${mountSaving} 点移动力。`);
  }

  tryEnemySkill(battle, enemy, attackTarget, order) {
    if(order){
      if(order.type!=='skill')return false;
      this.battleSkillForSide(enemy.id,order.skillId,order.targetId,'enemy');
      return true;
    }
    const skill = bestSkill(battle, enemy);
    if (!skill || (attackTarget && skill.score <= attackScore(battle, enemy, attackTarget) * ENEMY_SKILL_ATTACK_THRESHOLD)) return false;
    this.battleSkillForSide(enemy.id, skill.skillId, skill.targetId, 'enemy');
    return true;
  }

  static commanderSurvivesEnemyTurn(battle, seed, { skipSkills = false } = {}) {
    const preview = battlePreview(battle, seed);
    const { units } = preview.battle;
    for (const unit of units) if (unit.side === 'player') unit.acted = true;
    if (skipSkills) preview.tryEnemySkill = () => false;
    preview.endBattleTurn();
    return units.some(unit => (battle.attackCommanderIds ?? ['player-0']).includes(unit.id) && alive(unit));
  }

  static previewCommanderTroops(battle, plan, movementFields = new Map(), commanderId = 'player-0') {
    const action = plan?.type === 'move' ? plan.follow : plan;
    const caster = action?.type === 'skill' && battle.units.find(u => u.id === action.unitId);
    const mayFail = caster && !usesRatings(caster) && !SKILLS[action.skillId].resolveCost;
    const skillRolls = mayFail ? [0, 1 - Number.EPSILON] : [0];
    let remaining = Infinity;
    // Stress-test both normal attacks and the skills the enemy would choose if they all hit.
    for (const skipSkills of battle.rangeRule === 'modern' ? [true] : [false, true]) {
      for (const skillRoll of skillRolls) {
        const preview = battlePreview(battle, 0);
        const { units } = preview.battle;
        const commander = units.find(unit => unit.id === commanderId);
        preview.battleSkillForSide = (unitId, skillId, targetId, side) =>
          GameModel.prototype.battleSkillForSide.call(preview, unitId, skillId, targetId, side, () => side === 'enemy' ? 0 : skillRoll);
        if (skipSkills) preview.tryEnemySkill = () => false;
        if (plan?.type === 'move') preview.battleAction(plan.unitId, plan.x, plan.y);
        if (preview.battle && action?.type === 'attack') {
          preview.battleAttack(units.find(unit => unit.id === action.unitId), units.find(unit => unit.id === action.targetId));
        }
        if (preview.battle && action?.type === 'skill') preview.battleSkill(action.unitId, action.skillId, action.targetId);
        if (preview.battle) {
          for (const unit of units) if (unit.side === 'player') unit.acted = true;
          preview.endBattleTurn(movementFields);
        }
        const troops = !alive(commander) ? 0 : preview.winner === 'player' ? Infinity : commander.troops;
        remaining = Math.min(remaining, troops);
        if (!remaining) return 0;
      }
    }
    return remaining;
  }

  beginCombatSide(side) {
    const battle = this.battle;
    advanceFields(battle,side);
    for (const unit of battle.units) {
      if (unit.side === side) {
        // After two misses, protect the next actual opportunity to act. The
        // enemy can still be targeted before its new phase starts.
        if (!actionBlocked(unit)) delete unit.missedActions;
        delete unit.guarding;
        delete unit.holding;
        delete unit.exposed;
        delete unit.guardSpent;
      }
      // Roar lasts for exactly one opposing phase, regardless of who went first.
      if(unit.side!==side && unit.status?.dread) delete unit.status.dread;
      if (unit.ember !== side) continue;
      const caster = unit.emberSource && battle.units.find(u => u.id === unit.emberSource);
      const fireOwner=delayedSource(battle,unit,'ember');
      delete unit.emberSource;
      delete unit.ember;
      if (!alive(unit)) continue;
      if (['雨','冰雹'].includes(battle.weather) || fireproof(tileAt(battle,unit.x,unit.y))) {
        this.battleLog(`${unit.name}身上的业火已熄灭。`);
        continue;
      }
      const impacts = [];
      for (const other of battle.units) {
        if (other.side !== unit.side || !alive(other) || distance(other,unit) !== 1 ||
            fireproof(tileAt(battle,other.x,other.y))) continue;
        const before = other.troops;
        this.applyTroopDamage(other, troopDamage(other,450));
        recordImpact(battle,fireOwner,other,before,'业火');
        creditImpact(this.state, caster, other, before);
        this.battleLog(`业火蔓延，${other.name}损失 ${before-other.troops} 兵。`);
        if (this.battleEffects) impacts.push(this.battleImpact(other,before));
      }
      if (impacts.length) {
        const point = {x:unit.x,y:unit.y};
        this.battleEffects.push({type:'cast',skillId:'wildfire',skillName:'业火蔓延',from:point,to:point,impacts});
      }
    }
    this.finishBattleIfNeeded();
  }

  endBattleTurn(movementFields = new Map()) {
    const battle = this.battle;
    if (!battle) return;
    if (battle.deployment) throw new Error('请先选择守城武将');
    for (const unit of battle.units) if (unit.side === 'player') countMissedAction(battle,unit);
    resolveSites(this,'player');
    this.beginCombatSide('enemy');
    if (!this.battle) return;
    if (battle.mode==='attack') updateFront(this);
    const objective = battle.map.objective;
    let enemies = battle.units.filter(unit => unit.side === 'enemy' && alive(unit));
    if(commanded(battle)){
      enemies=deploymentOrder(battle,enemies,battle.units.filter(u=>u.side==='player'&&alive(u)));
    }else if (battle.mode === 'defend' && campaignSiege(battle)) {
      enemies.sort((a,b) => Number(a.id==='enemy-0') - Number(b.id==='enemy-0'));
    }
    for (const enemy of enemies) {
      countMissedAction(battle,enemy);
      if (!canAct(enemy)) continue;
      const players = battle.units.filter(unit => unit.side === 'player' && alive(unit));
      if (!players.length) break;
      const order=this.moveEnemy(battle, enemy, players, movementFields);
      if (battle.mode === 'defend' && enemy.x === objective.x && enemy.y === objective.y) {
        this.finishBattle('enemy', '敌军攻占城池核心');
        return;
      }
      const target = order?.type==='attack'?players.find(p=>p.id===order.targetId):
        this.enemyAttackTarget(battle, enemy, players)?.unit;
      if (battle.rangeRule !== 'modern' && this.tryEnemySkill(battle, enemy, target, order)) {
        if (!this.battle) return;
        if (battle.mode === 'defend' && enemy.x === objective.x && enemy.y === objective.y) {
          this.finishBattle('enemy','敌军攻占城池核心');
          return;
        }
        continue;
      }
      if (target) {
        this.battleAttack(enemy, target);
        if (!this.battle) return;
      } else {
        if (battle.rangeRule !== 'modern') enemy.mp = Math.min(enemy.maxMp, enemy.mp + 1);
        enemy.acted = true;
      }
    }
    resolveSites(this,'enemy');
    const core = occupantAt(battle, objective.x, objective.y);
    if (battle.mode === 'attack' && core?.side === 'player') { this.finishBattle('player', '攻占城池核心'); return; }
    for (const side of ['player', 'enemy']) {
      const need = upkeep(battle,side,battle.units.filter(unit => unit.side === side && alive(unit)).reduce((sum, unit) => sum + unit.troops, 0));
      const used = Math.min(battle.supplies[side], need);
      battle.supplies[side] = Math.max(0, battle.supplies[side] - need);
      if (side === 'player') this.battleLog(`我军消耗 ${used} 粮，剩余 ${battle.supplies[side]} 粮。`);
    }
    if (battle.turn >= (battle.turnLimit || 12)) { this.finishBattle(battle.mode === 'defend' ? 'player' : 'enemy', `守军坚守${battle.turnLimit || 12}回合`); return; }
    if (!battle.supplies.player) { this.finishBattle('enemy', '我军粮草耗尽'); return; }
    if (!battle.supplies.enemy) { this.finishBattle('player', '敌军粮草耗尽'); return; }
    battle.turn++;
    refreshBonds(battle,text=>this.battleLog(text),battleStoryRecorder(this.state));
    const stateChanges = new Map();
    battle.units.forEach(unit => {
      delete unit.chargeDir;
      delete unit.afterPass;
      unit.acted = false; unit.moved = false; unit.countered = false; unit.moveDistance = 0; unit.previous = null;
      if (!alive(unit)) return;
      newRound(unit);
      const statuses = unit.status || {};
      const active = Object.keys(statuses).filter(key=>key!=='dread');
      if (!active.length) return;
      const recovered = Math.floor(battleRoll(battle) * 60) < Math.floor(unit.intelligence / 2);
      const release = recovered || unit.missedActions >= MAX_MISSED_ACTIONS;
      const before = unit.troops;
      if (statuses.stone) {
        const loss = Math.floor(before / 8);
        unit.troops -= loss;
        this.battleLog(`${unit.name}受石阵影响损失 ${loss} 兵${release ? '，随后脱离石阵' : ''}。`);
        recordImpact(battle,delayedSource(battle,unit,'stone'),unit,before,'石阵');
        if (unit.stoneSource) creditImpact(this.state, battle.units.find(u => u.id === unit.stoneSource), unit, before);
        if (release) { delete statuses.stone; delete unit.stoneSource; }
      }
      if (statuses.bind && recovered) delete statuses.bind;
      if (statuses.confusion && release) {
        delete statuses.confusion;
        if (battle.buildRules === 1) this.battleLog(unit.name+'的混乱解除。');
      }
      if (statuses.ward && !recovered) delete statuses.ward;
      if (statuses.silence && recovered) delete statuses.silence;
      const cleared = active.filter(status => !statuses[status]);
      if (this.battleEffects && (unit.troops !== before || cleared.length)) {
        const point = { x: unit.x, y: unit.y };
        const pulse = unit.troops !== before ? 'stone' : 'release';
        if (!stateChanges.has(pulse)) stateChanges.set(pulse, { type: 'status', pulse, from: point, to: point, impacts: [] });
        stateChanges.get(pulse).impacts.push({ ...this.battleImpact(unit, before), cleared });
      }
    });
    if (stateChanges.size) this.battleEffects.push(...stateChanges.values());
    for (const unit of battle.units) {
      if (!alive(unit) || unit.personId === null || tileAt(battle, unit.x, unit.y) !== 'city') continue;
      const before = unit.troops;
      const initialTroops = unit.initialTroops ?? before;
      const recovered = Math.min(initialTroops - before, Math.floor(initialTroops / 20));
      if (!(recovered > 0)) continue;
      unit.troops += recovered;
      this.battleLog(`${unit.name}在城池休整，恢复 ${recovered} 兵。`);
      this.battleEffects?.push({ type: 'city-recovery', from: { x: unit.x, y: unit.y }, ...this.battleImpact(unit, before) });
    }
    battle.weather = battle.forecast;
    battle.forecast = nextWeather(battle);
    this.beginCombatSide('player');
    if (!this.battle) return;
    if (battle.mode==='defend') updateFront(this);
    this.battleLog(`第 ${battle.turn} 回合，天气${battle.weather}。我军可以行动。`);
  }

  finishBattleIfNeeded() {
    const battle = this.battle;
    if (!battle) return true;
    if (battle.deployment) return false;
    const players = battle.units.filter(unit => unit.side === 'player' && alive(unit));
    const enemies = battle.units.filter(unit => unit.side === 'enemy' && alive(unit));
    if (!players.length) return this.finishBattle('enemy', '我军全军失能');
    if (!enemies.length) return this.finishBattle('player',battle.mode==='defend'?'敌军全军失能':'守军全军失能');
    const attacking = battle.mode === 'attack' ? 'player' : 'enemy';
    const commanders = battle.attackCommanderIds ?? [`${attacking}-0`];
    if (!battle.units.some(unit => commanders.includes(unit.id) && alive(unit))) {
      return attacking === 'player' ? this.finishBattle('enemy', commanders.length > 1 ? '我军各路主将均已失能' : '我军出征主将失能') :
        this.finishBattle('player', commanders.length > 1 ? '敌军各路主将均已失能' : '敌军出征主将失能');
    }
    return false;
  }

  applyBattleDamage(city) {
    city.farming -= Math.floor(city.farming / 20);
    city.commerce -= Math.floor(city.commerce / 20);
    city.money -= Math.floor(city.money / 20);
    city.loyalty -= Math.floor(city.loyalty / 10);
  }

  updateGovernors() {
    for (const city of this.cities) {
      const officers = city.owner ? this.generals(city.id) : [];
      if (this.state.ruleset==='baye2' && city.owner===this.player) {
        city.governor=governorFor(this,city)?.name || '';
        continue;
      }
      const leading = officers.find(general => general.name === city.owner) ||
        officers.reduce((best, general) => !best || this.intelligence(general) > this.intelligence(best) ? general : best, null);
      city.governor = leading?.name || '';
    }
  }

  occupyCity(target, columns, defenders) {
    const previousOwner = target.owner;
    if(this.state.ruleset==='baye2') {
      delete target.recon;
      delete target.repelled;
      delete target.lastMarch;
      delete target.marchHistory;
      if(previousOwner) {
        target.lostBy=previousOwner;
        target.lostMonth=monthIndex(this.state);
      }
    }
    const leader = columns[0].attackers[0];
    target.owner = leader.owner;
    resetAdministration(this,target);
    target.governor = leader.name;
    const deployed = new Set(defenders);
    let capturedRuler = null;
    for (const general of target.generals.filter(person => previousOwner && person.owner === previousOwner && person.status === 'active')) {
      if (deployed.has(general) || this.onExpedition(general.id)) continue;
      if (general.name === previousOwner) {
        this.captureGeneral(general);
        capturedRuler = previousOwner;
      } else this.releaseGeneral(general);
    }
    for (const { source, attackers } of columns) this.stationExpedition(source, target, attackers);
    if(this.state.ruleset==='baye2') this.changeCustody(target);
    else this.liberateCaptives(target, target.owner);
    if (target.owner === this.player) {
      recordCampaignHoldings(this.state);
      if (!previousOwner) recordCampaignCityGain(this.state, 'station', [target.name], leader);
    }
    return capturedRuler;
  }

  // Forecast before occupation changes the defending city's owner. The same
  // percentages drive the confirmation and settlement, without rolling twice.
  retreatOutlook(side = 'player') {
    const battle = this.battle;
    const opening = battle.turn === 1 && battle.units.every(u =>
      !u.moved && !u.acted && alive(u) && u.troops === u.initialTroops);
    const risks = new Map();
    let routed = 0;
    for (const unit of battle.units) {
      if (unit.side !== side || !unit.personId) continue;
      if (!alive(unit)) { routed++; continue; }
      const general = this.battleGeneral(unit);
      if (!general) continue;
      const hasRefuge = this.cities.some(c => c.id !== battle.toId && c.owner === general.owner);
      // Ordinary escape succeeds on rolls 0 through intelligence, inclusive.
      const base = Math.max(0, 99 - this.intelligence(general));
      const lost = unit.initialTroops ? clamp(1 - unit.troops / unit.initialTroops, 0, 1) : 1;
      const risk = opening ? Math.min(1, base) : Math.round(base * (.2 + .4 * lost));
      risks.set(general.id, hasRefuge ? risk : 100);
    }
    return { opening, risks, routed };
  }

  resolveBattleLosers(origin, target, generals, withdrawal) {
    const escaped = [], captured = [], fallen = [], rulers = [];
    for (const general of generals) {
      const owner = general.owner;
      const destinations = this.cities.filter(city => city.owner === owner);
      const chance = this.roll(100, 'war');
      const risk = withdrawal?.risks.get(general.id);
      const escapes = risk === undefined ? chance <= this.intelligence(general) : chance < 100 - risk;
      if (escapes && destinations.length) {
        const destination = destinations[this.roll(destinations.length, 'war')];
        if (destination !== origin) this.stationExpedition(origin, destination, [general]);
        if(this.state.ruleset==='baye2' && owner!==this.player)
          destination.regroupMonth=monthIndex(this.state)+1;
        escaped.push({ name: general.name, cityId: destination.id });
        continue;
      }
      if (general.name === owner) rulers.push(owner);
      // A failed 1% withdrawal always rolls 99. Never reuse that high roll
      // for casualties: intact opening columns can only be captured, and a
      // later failed withdrawal gets an independent 4% roll in fierce mode.
      const organized = risk !== undefined && destinations.length > 0;
      const killed = organized
        ? !withdrawal.opening && this.state.replay?.casualty === 'fierce' && battleDeath(this.state,false,this.roll(100,'war'))
        : battleDeath(this.state,!destinations.length,chance);
      if (killed) {
        for(const item of general.equipment) {
          if(this.state.ruleset==='baye2') item.recovered=target.name+' · 战后收存'+general.name+'遗物';
          target.items.push({...item,found:true});
        }
        leaveService(this.state, general, '阵亡', target.name);
        origin.generals.splice(origin.generals.indexOf(general), 1);
        general.troops = 0;
        fallen.push(general.name);
      } else {
        this.captureGeneral(general, target.name);
        if (origin !== target) this.stationExpedition(origin, target, [general]);
        captured.push(general.name);
      }
    }
    return { escaped, captured, fallen, rulers };
  }

  successionCandidates(ruler = this.state.succession) {
    if (!ruler) return [];
    return this.cities.filter(city => city.owner === ruler).flatMap(city => this.generals(city.id));
  }

  handleLostRuler(ruler, events = []) {
    const candidates = this.successionCandidates(ruler);
    if (!candidates.length) {
      for (const city of this.cities.filter(city => city.owner === ruler)) { city.owner = null; resetAdministration(this,city); this.changeCustody(city); city.governor = ''; }
      return;
    }
    if (ruler === this.player) {
      this.state.succession = ruler;
      return;
    }
    const successor = candidates.reduce((best, general) => this.intelligence(general) > this.intelligence(best) ? general : best);
    this.installSuccessor(ruler, successor);
    events.push({ type: 'diplomacy', ruler: successor.name, cityId: successor.cityId, text: `${successor.name}接任${ruler}，继掌其余城池。` });
  }

  installSuccessor(ruler, successor) {
    inheritDiplomacy(this,ruler,successor.name);
    for(const item of this.state.usedItems||[]) if(item.owner===ruler) item.owner=successor.name;
    if (ruler === this.player) this.state.player = successor.name;
    for (const city of this.cities) {
      if(city.lastMarch?.ruler===ruler) city.lastMarch.ruler=successor.name;
      if(city.lostBy===ruler) city.lostBy=successor.name;
      for(const record of [...(city.marchHistory||[]),city.recon,city.repelled].filter(Boolean)) {
        if(record.ruler===ruler) record.ruler=successor.name;
        if(record.enemy===ruler) record.enemy=successor.name;
      }
      if (city.owner === ruler) {
        city.owner = successor.name;
        for(const lead of city.inquiries||[]) if(lead.owner===ruler) lead.owner=successor.name;
      }
      const inherited = city.items.find(item => hasTreasureLead(item, ruler));
      if (inherited && successor.name !== ruler) {
        for (const item of city.items) {
          if (hasTreasureLead(item, successor.name)) delete item.treasureLeads[successor.name];
        }
        inherited.treasureLeads = { ...inherited.treasureLeads, [successor.name]: inherited.treasureLeads[ruler] };
        delete inherited.treasureLeads[ruler];
      }
      for (const general of city.generals) {
        if (general.owner === ruler) general.owner = successor.name;
        if (general.parley?.owner===ruler) general.parley.owner=successor.name;
        if (general.formerOwner === ruler) general.formerOwner = successor.name;
      }
    }
    for (const order of this.orders) {
      if (order.traveler?.owner === ruler) order.traveler.owner = successor.name;
      if (order.owner === ruler) order.owner = successor.name;
    }
    successor.loyalty = 100;
    careerEvent(this.state, successor, '继任' + ruler + '，统领全军', 'service');
    this.log(`${successor.name}接任${ruler}，继掌其余城池。`);
  }

  chooseSuccessor(personId) {
    const ruler = this.state.succession;
    const successor = this.successionCandidates(ruler).find(general => general.id === personId);
    if (!successor) throw new Error('请选择新君主');
    this.installSuccessor(ruler, successor);
    delete this.state.succession;
    this.updateGovernors();
    this.checkWinner();
  }

  finishBattle(winner, reason, { retreated = false } = {}) {
    const battle = this.battle;
    if (!battle) return true;
    const playerAttacks = battle.mode === 'attack';
    const source = this.city(battle.fromId), target = this.city(battle.toId);
    const attackerSide = playerAttacks ? 'player' : 'enemy';
    const attackersWin = winner === attackerSide;
    const growth=settleCampaignGrowth(this,winner,reason,retreated);
    if(!battle.rival) {
      recordCampaignHoldings(this.state);
      recordCampaignBattle(this.state, battle, winner, target,
        (battle.attackSourceIds ?? [source.id]).map(id => this.city(id).name), reason);
    }
    const armies = { player: [], enemy: [] };
    const losses = { player: 0, enemy: 0 };
    for (const unit of battle.units) {
      const city = this.battleUnitCity(battle, unit);
      const general = city.generals.find(person => person.id === unit.personId);
      if (general) {
        general.troops = unit.troops;
        armies[unit.side].push({ unit, general, city });
      } else if (!unit.personId && city === target) target.troops = unit.troops;
      losses[unit.side] += Math.max(0,unit.initialTroops - unit.troops);
    }
    const defendingSide = playerAttacks ? 'enemy' : 'player';
    const defenderGenerals = armies[defendingSide].map(entry => entry.general);
    const columns = new Map();
    for (const { general, city } of armies[attackerSide]) {
      if (!columns.has(city.id)) columns.set(city.id, { source: city, attackers: [] });
      columns.get(city.id).attackers.push(general);
    }
    if(!playerAttacks || battle.rival || battle.contingents ||
      battle.growthRules && ['veteran','expert'].includes(this.state.difficulty)) for(const column of columns.values())
      rememberMarch(this,column.source,target,column.attackers[0]?.owner,attackersWin);
    const returned = attackersWin ? returnAlliedColumn(this,battle,columns,attackerSide) : null;
    const foodSettled = battle.supplies.player + battle.supplies.enemy - (returned?.food || 0);
    const moneySettled = (battle.money?.player || 0) + (battle.money?.enemy || 0) - (returned?.money || 0);
    if (target.owner) this.applyBattleDamage(target);
    const foodBeforeSettlement = target.food;
    target.food = Math.min(65535, target.food + foodSettled);
    const foodDeposited = Math.max(0, target.food - foodBeforeSettlement);
    target.money += moneySettled;
    const loser = winner === 'player' ? 'enemy' : 'player';
    const withdrawal = retreated && this.state.ruleset === 'baye2' ? this.retreatOutlook(loser) : null;
    const capturedRuler = attackersWin ? this.occupyCity(target, [...columns.values()], defenderGenerals) : null;
    const losingColumns = attackersWin ? [{ source: target, attackers: defenderGenerals }] : [...columns.values()];
    const aftermath = losingColumns.map(({ source: origin, attackers }) => this.resolveBattleLosers(origin, target, attackers, withdrawal));
    const escaped = aftermath.flatMap(result => result.escaped);
    const captured = aftermath.flatMap(result => result.captured);
    const fallen = aftermath.flatMap(result => result.fallen);
    const rulers = aftermath.flatMap(result => result.rulers);
    if (capturedRuler) captured.push(capturedRuler);
    losses[loser] += armies[loser].reduce((sum, { unit, general }) => sum + unit.troops - general.troops, 0);
    const events = this.state.pendingMonth?.events ?? this.rivalEvents;
    if (battle.rival) {
      const ruler=battle.contingents?.map(c=>c.ruler).join('、') || battle.rival.ruler;
      const text=battle.contingents && attackersWin ? `${ruler}两路合围，第 ${battle.turn} 回合攻克${target.name}，归${target.owner}。` :
        attackersWin ? `${ruler}从${source.name}出兵，历时 ${battle.turn} 回合攻下${target.name}。` :
        `${battle.targetOwner}守住${target.name}，第 ${battle.turn} 回合击退${ruler}军。`;
      events?.push({type:attackersWin?'capture':'military',battleOutcome:attackersWin?'captured':'defended',
        ruler:target.owner,cityId:target.id,round:battle.turn,text});
      this.log(text);
    } else if (attackersWin && events) events.push({ type: 'capture', playerBattle: true, ruler: target.owner, cityId: target.id,
      text: `${target.owner}攻占${target.name}。` });
    for (const ruler of new Set([capturedRuler, ...rulers].filter(Boolean))) this.handleLostRuler(ruler, events);
    this.updateGovernors();
    if(!battle.rival) this.log(`${target.name}${attackersWin ? '被攻占' : '守城成功'}（${reason}）。`);
    if(this.state.ruleset==='baye2') for(const {general} of [...armies.player,...armies.enemy]) general.foughtThisMonth=true;
    const wounded = this.state.ruleset === 'baye2' ? admitWounded(this,armies,winner,retreated) : [];
    if(battle.rival) {
      this.state.battle=null;
      return true;
    }
    this.state.lastBattleReport = {
      ...review(battle,reason),
      ...(growth.length?{growth}:{}),
      ...(battle.contingents ? {contingents:battle.contingents.map(c=>({...c,
        losses:armies[attackerSide].filter(a=>a.city.id===c.cityId)
          .reduce((n,a)=>n+Math.max(0,a.unit.initialTroops-a.general.troops),0)
      })),returned} : {}),
      ...(battle.newStories?.length ? {newStories:battle.newStories} : {}),
      ...(battle.newHonors?.length ? {newHonors:battle.newHonors} : {}),
      wounded, cityId: target.id, mode: battle.mode, attackSourceIds: battle.attackSourceIds,
      winner, reason, retreated, losingSide: loser, escaped, captured, fallen,
      round: battle.turn, playerLoss: losses.player, enemyLoss: losses.enemy,
      foodUsed: Math.max(0, (battle.initialSupplies?.player ?? battle.supplies.player) - battle.supplies.player),
      foodSettled, foodDeposited, moneySettled, playerFoodRemaining: battle.supplies.player, enemyFoodRemaining: battle.supplies.enemy, supplyCityId: target.id
    };
    const pending = this.state.pendingMonth;
    if (pending) {
      const won = winner === 'player';
      const label = retreated ? '已撤军' : playerAttacks ? won ? '攻城获胜' : '攻城失利' : won ? '守城成功' : '城池失守';
      const leader = armies.player.find(({ unit }) => unit.id === 'player-0')?.general || armies.player[0]?.general;
      const joint = battle.attackSourceIds?.length > 1 ? battle.attackSourceIds.map(id => this.city(id).name).join('、') + '合攻' : '';
      const summary = `${joint}${target.name} · ${reason}（${battle.turn} 回合）`;
      const order = { type: playerAttacks ? 'battle' : '守城', cityId: playerAttacks ? source.id : target.id,
        personId: leader?.id, personName: playerAttacks ? leader?.name : '守城部队' };
      const report = this.report(order, `${label}。${summary}。`, { status: won ? 'success' : 'failure', label, summary, metrics: [
        metric('我军损失', losses.player, '兵'), metric('敌军损失', losses.enemy, '兵'),
        metric(loser === 'enemy' ? '俘获敌将' : '我方被俘', captured.length, '名')
      ] });
      pending.lastBattleReportIndex = pending.reports.push(report) - 1;
    }
    this.state.battle = null;
    this.checkWinner();
    return true;
  }

  retreat() {
    if (!this.battle) throw new Error('当前没有可撤退的战斗');
    return this.finishBattle('enemy', '主动撤军', { retreated: true });
  }

  acknowledgeBattleReport() {
    const pending = this.state.pendingMonth;
    const index = pending?.lastBattleReportIndex;
    if (!Number.isInteger(index) || index < 0 || index >= pending.reports.length) return;
    pending.reports.splice(index, 1);
    delete pending.lastBattleReportIndex;
  }

  checkWinner() {
    const cityCount = this.ownedCities().length;
    let winner;
    if (!cityCount) {
      if (!this.orders.some(order => !order.resolved && order.type === 'battle' && order.owner === this.player)) winner = 'defeat';
    } else if (cityCount === this.cities.length) {
      // A prepaid column can still retake a city after losing its last garrison.
      const counterattack=this.state.ruleset==='baye2' && this.orders.some(order=>
        order.type==='battle' && !order.resolved && order.owner!==this.player);
      if(!counterattack) winner='victory';
    }
    if(!winner && cityCount && timeExpired(this.state)){
      winner='defeat';
      this.state.replay.timedOut=true;
      delete this.state.succession;
    }
    if(!winner && this.state.pendingMonth && this.state.ruleset==='baye2' && this.state.winner==='victory') {
      this.state.winner=null;
      delete this.state.endedAt;
    }
    if (!winner || winner === this.state.winner && this.state.endedAt) return;
    const { year, month } = this.state.pendingMonth || this.state;
    if(winner==='victory' && !this.state.pendingMonth && this.state.saga)settleSaga(this,[]);
    this.state.winner = winner;
    this.state.endedAt = { year, month };
  }
}
