import { combatRatings, isPhysical, usesRatings } from './game/CombatRatings.js';
import {diplomaticForces,canvassReason,projectedContact,alienationReason,knownContacts, usesContacts} from './game/Envoy.js';
import { officerGrade, scoutTier, attributeGuide } from './jade/officerGrade.js';
import {backupLimit,exportBackup} from './game/CampaignBackup.js';
import {backupTools,confirmBackup,downloadSave} from './jade/backup.js';
import {expandedCatalog,scenarioNames as NAMES,chapters} from './game/ScenarioExpansion.js';
import {draftScenario,resetDraft,showDraft,showGallery,collectGallery,challengeRecord,openingCities} from './jade/replay.js';
import { difficultyOf, validDifficulty } from './game/Difficulty.js';
import { survey as siegeSurvey } from './game/SiegeIntel.js';
import { PUYANG } from './game/Puyang.js';
import { difficultyDock, openingChallenge, openingAssessment, showDifficulty, battleGrowth } from './jade/campaignDifficulty.js';
import { officerPathsEntry, showOfficerPaths } from './jade/officerPaths.js';
import { compareLoadouts } from './game/LoadoutCouncil.js';
import { fieldStudy,fieldPath,traitsFor,talentSaving,liveTraitText } from './game/OfficerTraits.js';
import { citySpecialty, garrisonBenefits } from './game/CitySpecialties.js';
import { localGuard, fireSaving } from './game/CityService.js';
import { cityAtlasEntry, showCityAtlas } from './jade/cityAtlas.js';
import { diplomacySheet, diplomacyAction } from './jade/diplomacy.js';
import { isProtected, potentialAllies, relation } from './game/Diplomacy.js';
import { frontPractice } from './game/FrontPractice.js';
import { defenseLimit } from './game/AlliedArmies.js';
import { isSiege } from './game/SiegeScene.js';
import {schoolText} from './game/ArtTactics.js';
import {armyTitle,branches,activeBranch,branchOptions,promoteArmy} from './game/ArmyBranches.js';
import { promotionSheet, switchArmySheet, sealPreview, drillEntry, equipmentBattleChanges } from './jade/armyTraining.js';
import { alternateArmies, switchUnlockedArmy, drillPreview, armyName, officerMovement } from './game/ArmyTraining.js';
import { counterField, spendField, fieldsAt, fieldCells, fieldStatuses, formations, isFormation, makeField } from './game/Formations.js';
import { showRivalBattle, suspendRivalBattle } from './jade/RivalInterlude.js';
import { companies, tactics, companyRoll, saveCompany } from './game/Companies.js';
import { convoyRoute, convoyLoss, incomingSupplies } from './game/Convoy.js';
import { assignPolicy, automationOn, closeAutomation, hasAutomation, toggleAutomation, levyQuota, levyOfficers, maxRecruitAmount, recruitLimits, splitLevy, policies } from './game/Governance.js';
import {conquestLabel,conquestPreview,routeAdvice} from './jade/marchIntel.js';
import {marchReview,marchScout,recommendMarch,marchTargets,marchVerdict,supportingMarch,marchFoodWarning} from './game/MarchCouncil.js';
import {dispatchFrontSupply,frontSupplyPlan,defenseRounds} from './game/FrontSupply.js';
import { editMarchSupplies, reviewMarch } from './jade/marchDialogs.js';
import { amountSlider, applyPreset, readAmount } from './jade/provisions.js';
import { officeSwitch, bindOfficeSwitches, finishOfficeSwitch } from './jade/officeSwitch.js';
import { autoReplenishRow, frontSupplySheet, governanceDraft, governanceEditor, governanceList, reliefDraft, reliefRules, reliefSheet, grainPreview } from './jade/GovernancePanel.js';
import { recoverySummary } from './game/Recovery.js';
import { activeGuard } from './game/StrikePlan.js';
import { ART_LEVEL, artId, AWAKEN_LEVEL, awakenings, cleansingArt, hasArt, resolveValue } from './game/BattleArts.js';
import './jade/webview.js';
import { hasRelic, relicRank, relicText, tacticRefund } from './game/Relics.js';
import { campaignNavigation } from './jade/campaignNavigation.js';
import { affiliation, availableReinforcements, campaignAgenda, canPromote, captiveDelay, citySequence, exchangeDefault, foodRisk, marchesTo, marchDestinations, marchOrigins, monthApproval, monthlyInstructions, monthOpportunities, orderCounts, personnelReview, setTransportTarget, supplyOrigins } from './jade/campaignAgenda.js';
import { agendaAction, agendaRows, agendaTitle, bindCitySwipe, campaignPanel, cityFilterPanel, marchAction, opportunityRows } from './jade/campaignPanels.js';
import { chapters as commandChapters, orderConfirmation, orderName } from './jade/campaignLabels.js';
import { campaignHint } from './jade/orderStories.js';
import { autoReplenishEnabled, reinforcementPlan } from './game/Reinforcement.js';
import {talents, potentials, studyBatch, studyOfficer, studyRoster, bulkEligible} from './game/OfficerStudy.js';
import {memoryButtons,bondButton,fieldBonds,showDeploymentBonds} from './jade/officerLegacy.js';
import {showSaga,sagaEnding,sagaButton} from './jade/saga.js';
import {careerEntry,showCareer} from './jade/officerCareer.js';
import {academySheet, officerStudySheet, studyEntry, studyDraft, editStudyDraft} from './jade/officerStudy.js';
import { openingResolve, tacticCost, tacticSaving, advisorSaving, controlSaving, grades, researchFields, researchPath, researchPoints, researchProgress, researchUsed, researchRate, researchLimit, RESEARCH_STEP, setResearch, civilTalent, focusRoster, FOCUS_LIMIT, FOCUS_XP, commandOf, train } from './game/Cultivation.js';
import { loadCatalog } from './game/GameData.js?v=20261202-rules16';
import { works,siteAt,upkeep as fieldUpkeep } from './game/FieldTactics.js';
import { matchupPercent } from './game/BattleCore.js';
import { combatReview,openSurvey,siteLabel,siteDetails } from './jade/battle/tactics.js';
import { itemPicture, portraitStyle, setCreatedPortraits } from './jade/art.js';
import { mountBattlefield, releaseBattlefield } from './jade/battle/field.js';
import { campaignArchive, campaignChronicleUnlocked, campaignCollectionTotals, campaignSummary, saveCampaignSummary, unlockCampaignChronicle } from './game/CampaignChronicle.js?v=20261212-chronicle-unlock';
import { GameModel, MAX_GENERAL_LEVEL, GENERAL_LEVEL_EXPERIENCE, MONTHLY_GENERAL_EXPERIENCE, ORDER_RULES, CALAMITY_NAMES, battleFoodConsumption } from './game/GameModel.js?v=20261212-chronicle';
import { cityUnderSiege, mountWorld, worldLegend, worldMap, worldScaleButton } from './jade/world.js';
import { presentation, marchStepDuration } from './game/Presentation.js';
import { showQuality, recoveryRows } from './jade/quality.js';
import { checkpointHistory, checkpoint, readCheckpoint, listSlots, readSlot, writeSlot, parseImport, exportSlot } from './game/SaveStore.js?v=20261212-chronicle';
import { effectiveCondition, preventsAction, TERRAIN, MAX_BATTLE_GENERALS, reachableTiles, canAttack, attackError, availableSkills, skillLearningPath, skillError, BATTLE_SKILLS as SKILLS, SKILL_CONDITION_TEXT, alive, canAct, actionBlocked, occupantAt, battleOccupants, rangeCells, skillRangeContains, skillAllowsTargetTerrain, riverStance, tileAt, battleTroopCapacity, battleTerrainEffects, battleFacing, battlePathFacing } from './game/BattleCore.js?v=20261212-joint-defense';
import { ARMY_ORDER, EQUIPMENT_ATTACK_MASKS, SKILL_MASKS } from './game/Balance16BattleData.js?v=20261202-rules16';
import { terrainVisual, visualRoadCells } from './game/TerrainVisuals.js?v=20261212-joint-expedition';
import { TERRAIN_ART, ARMY_ART } from './game/BattleArt.js?v=20261202-elite-halberd';
import { drawPaintedTerrain, paintCityWalls } from './game/PaintedBattleTerrain.js?v=20261212-joint-expedition';
import { battleTerrainStyle } from './game/BattleTerrainStyles.js';
import { drawBattleWeatherEdges, drawBattleWeatherIcons } from './game/BattleWeather.js';
import { showcaseRoutes } from './game/ShowcaseMaps.js';
import { campaignFronts } from './game/BattleFronts.js';
import { battleGallery } from './jade/battle/gallery.js';
import { EXPEDITION_NEIGHBORS } from './game/MapData.js';
import { insetTile } from './jade/battle/overview.js';
import { playBattleCue } from './game/BattleEffects.js?v=jade2';
import { activeBattleStatuses, battleStatusMarkup, battleStatusNames } from './game/BattleStatusArt.js';
import { nextPlayer, executeAutoOrder, settleIdleOrders } from './game/BattleSimulation.js';
import { quickBattlePanel, startQuickBattle } from './jade/QuickBattle.js';
import { planAutoBattleAction } from './game/AutoBattle.js?v=20261212-chronicle';
import { attackScore, bestSkill } from './game/BattleActionScores.js';
import { generalIntroduction } from './game/GeneralProfiles.js';
import { taskReturn, taskBar, taskBanner, changeCity } from './jade/page.js';
import { chapterBar, ledgerMark, positionSeal } from './jade/commandBar.js';
import { isEdictBook, edictBook, edictDevelopment, cityTreasureCounts, edictIllustration } from './jade/edicts.js';
import { replayMemory, monthAudienceDialog, mountMonthAudience } from './game/MonthAudience.js?v=jade';
import { BANQUET_COST } from './game/DomesticDelegation.js?v=20261212-delegation-rest';
import { chooseDialogue, ORDER_ACKNOWLEDGEMENTS } from './game/OfficerDialogue.js?v=20261211-treasure-clues';
import { directions, leads, searchReason, setTracking, checkLead, registerTreasureRumour } from './game/Discovery.js';
import { displaced,offers,rescueDraft,envoys,recoverOfficer } from './game/Captivity.js';
import { parleyText,rescueList,rescueTerms } from './jade/CaptivityPanel.js';
import { treasureBook, discoveryArchive, discoveryPanel, pursuitPreview, informantReply } from './jade/DiscoveryPanel.js';
import { rosterScore, bestOfficerChance, COMBAT_ORDER_HINT, compareOfficerCombat, compareOfficerNames, compareOfficerTroops, generalCombatScore, induceBalance, rankOfficerOrder } from './game/OfficerRosterOrder.js';
import { maxExecutingCount, nextOfficer, orderMetric, orderRow, rosterControls, needsInvestigator } from './jade/orderRoster.js';
import { battleSkillInfo, skillUnavailableReason } from './game/BattleSkillInfo.js?v=20261221-skill-reasons';
import { syncMusic, musicEnabled, toggleMusic, suspendMusic, resumeMusic } from './game/Music.js';
import { stopSelectionSound, stopBattleSounds, playButtonSound, playUiSound, prepareBattleSounds, marchAudio, soundEffectsEnabled, setSoundEffectsEnabled } from './game/InterfaceAudio.js?v=20261213-shanhe';
import { isRiverTile } from './game/TerrainKinds.js';


const app = document.getElementById('app');
bindOfficeSwitches(app);
bindCitySwipe(app);
const ui = { screen: 'menu', commandMenu: null, generalId: null, economyDraft: null, pendingItem: null, mapOrderDraft: null, diplomacyAction: null, confirmMonth: false, confirmScenarios: false, pendingOrder: null, pendingDistribution: null, report: null, worldReport: null, pendingSiegeWorldReport: null, worldReportFromHistory: false, saveMenu: false, saveConfirm: null, importPreview: null, importSlot: null, catalog: null, scenario: 0, difficulty: 'standard', ruler: null, game: null, cityId: null, unitId: null, battleMode: 'move', battleSkillId: null, battlePreview: null, battleReplay: null, battleAnimating: false, battleMoreOpen: false, retreatConfirm: false, battleLogOpen: false, battleOverviewOpen: false, battleViewport: null, battleFocus: null, toast: '' };
Object.assign(ui, { mapPanel: null, personnelReview: null, disposalSelection: [], generalSkillId: null, battleInspectId: null, battleInspectTile: null, battleTerrainOpen: false, battleSkillInfoId: null });
let battleLoading = false;
const commandScroll = new Map();
const pages=campaignNavigation(app,ui);
pages.reset();
let renderedScreen = null;
let releaseMonthAudience = null;
let battlePointer = null;
let battleDragAt = 0;
let battleReplayEnemyId = null;
let autoEnemyTurnPending = false;
let quickOpen=false;
let stopQuick=null;
let autoBattleEnabled = false;
let autoBattleTimer = null;
let autoBattleRate = 1;
let autoSkipAnimations = false;
let autoDeadline = 0;
let autoControls = null;
let autoQuickPending = false;
let battleMotion = null;
const currentAutoRate = () => autoBattleRate;
const battlePace = () => autoBattleEnabled ? (autoSkipAnimations ? 'skip' : 'normal') : presentation.pace;
const autoBattleHint = () => autoSkipAnimations ? `自动 ${autoBattleRate}× · 已跳过动画` : '自动作战中，可随时接管';
const safe = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = value => Number(value || 0).toLocaleString('zh-CN');
const exchangeLimit = (city, direction) => ui.game.exchangeLimit(city,direction);
function battleCargoPlan(game, pending) {
  const city = game.city(pending.cityId);
  const troops = city.generals.filter(person => pending.selectedIds.includes(person.id)).reduce((sum, person) => sum + person.troops, 0);
  const need = battleFoodConsumption(troops);
  const target=game.city(pending.targetId);
  const manual=pending.foodManual ? pending.food : undefined;
  // 未选将时先按推荐阵容预填，选将、换编队或分兵后按实际出征兵力重算。
  const estimate=!pending.selectedIds.length;
  const advice=estimate && game.state.ruleset==='baye2' ? recommendMarch(game,city,target) : null;
  const review=game.state.ruleset!=='baye2' ? null : advice?.ids && !pending.foodManual ? advice.review :
    marchReview(game,city,target,advice?.ids ?? pending.selectedIds,manual);
  const first=estimate && !advice?.ids ? game.availableGenerals(city.id,'battle')[0] : null;
  const initial=first ? Math.min(city.food,battleFoodConsumption(first.troops)*30+1) : advice?.food;
  const food=manual ?? initial ?? review?.suggested ?? Math.min(city.food,need*30+1);
  const money = pending.money ?? 0;
  const reason = !Number.isSafeInteger(food) || food < 1 ? '粮食数量无效' : food > city.food ? '粮食不足' : !Number.isSafeInteger(money) || money < 0 ? '金币数量无效' : money > city.money ? '金币不足' : '';
  const endurance = need ? `约 ${Math.floor(food / need)} 回合 · ` : '';
  const preview = reason || `${endurance}城中余 ${fmt(city.food - food)} 粮`;
  if(!review)return {troops,need,food,money,reason,preview};
  const {remaining,home,rounds,joined,risks}=review;
  const time=target.owner ? (joined?'合军粮约 ':'粮约 ')+rounds+' 回合':'';
  const supply=[estimate?'按推荐阵容':'',time].filter(Boolean).join(' · ');
  const reserves='留守 '+remaining+' 将 '+fmt(home)+' 兵 · 余粮 '+fmt(city.food-food);
  const summary=estimate && !advice?.ids ? (pending.foodManual?'已手调粮食，请选将':'选将后按 30 回合耗粮自动调整') :
    [supply,reserves].filter(Boolean).join(estimate?'\n':' · ');
  const warning=risks.join(' · ');
  return {troops,need,food,money,reason,review,advice,preview:reason || summary,warning};
}

function jointPlan(game,draft,cargo){
  if(draft.invited || !draft.selectedIds.length || cargo.reason || !cargo.review)return null;
  const city=game.city(draft.cityId),target=game.city(draft.targetId);
  const first={cityId:city.id,ids:[...draft.selectedIds],food:cargo.food,money:cargo.money,
    tactic:draft.tactic||'steady',delegate:!!draft.delegate};
  const ally=supportingMarch(game,city,target,{...first,review:cargo.review});
  if(!ally)return null;
  const second={cityId:ally.source.id,ids:ally.ids,food:ally.food,tactic:'steady',delegate:first.delegate};
  return {first,second,rounds:ally.rounds,troops:ally.troops};
}

function jointLabel(game,joint){
  return game.city(joint.second.cityId).name+'可援 '+joint.second.ids.length+' 将 · 合兵 '+fmt(joint.troops);
}

function jointPreview(game,draft,plan){
  const target=game.city(draft.targetId);
  const {first,second,rounds,troops}=plan;
  const warnings=[];
  const column=order=>{
    const city=game.city(order.cityId);
    const {combined,home,risks}=marchReview(game,city,target,order.ids,order.food);
    for(const risk of risks){
      if(['无人守城','留守薄弱','本城恐断粮','守城粮少'].includes(risk))warnings.push(safe(city.name)+' '+risk);
    }
    const party=order.ids.map(id=>city.generals.find(g=>g.id===id));
    const names=party.map(g=>g.name);
    return `<section><h3>${safe(city.name)} <small>${tactics[order.tactic]} · ${names.length} 将</small></h3>
      ${routeAdvice(city,target,party,safe,false,[first,second].map(c=>({sourceId:c.cityId,count:c.ids.length})))}
      <p>${safe(names.join('、'))}</p><p>出兵 ${fmt(combined)} · 留守 ${fmt(home)}</p>
      <p>携粮 ${fmt(order.food)} · 余粮 ${fmt(city.food-order.food)}${order.money?' · 携金 '+fmt(order.money):''}</p></section>`;
  };
  const intel=game.currentCityIntel(target);
  const columns=[first,second].map(column).join('');
  if(!intel)warnings.push('缺本月侦报');
  else if(troops<intel.totalTroops)warnings.push('合兵仍居劣势');
  const warning=marchFoodWarning(rounds);
  if(warning)warnings.push(warning);
  const body=`<div class="joint-columns"><strong>合兵 ${fmt(troops)} · 粮约 ${rounds} 回合</strong>
    ${intel?'<p>本月侦报 · '+safe(target.name)+' '+fmt(intel.totalTroops)+' 兵</p>':''}
    ${columns}
    ${warnings.length?'<b>'+warnings.join(' · ')+'</b>':''}
    <p>确认后两城同时下令，每将消耗 ${game.rules.battle.stamina} 体力。月底同场作战，${first.delegate?'委派快算':'亲自指挥'}。敌方最多可派 ${2*MAX_BATTLE_GENERALS} 将守城。</p></div>`;
  return commandSheet(target,'合围'+target.name,body,{group:'joint-march',subtitle:'两路出征 · 首位任主帅',
    backAction:'march-back',backLabel:'返回选将',primary:btn('确认合围','march-confirm','campaign-touch primary')});
}

function briefingScout(game,city,target,draft,plan){
  const selected=draft.selectedIds;
  const protectedIds=selected.length?selected:plan.ids;
  return (protectedIds && marchScout(game,city,target,protectedIds)) || marchScout(game,city,target,selected);
}

function marchLabel(game,pending,cargo,joint){
  const ids=cargo.advice?.ids ?? pending.selectedIds;
  if(!ids.length)return '';
  const support=joint ? {ids:joint.second.ids,troops:joint.troops,rounds:joint.rounds} :
    pending.selectedIds.length || pending.invited ? null : undefined;
  return marchVerdict(game,game.city(pending.cityId),game.city(pending.targetId),
    {ids,food:cargo.food,review:cargo.review},support).label;
}

function marchBriefing(game,city,pending,cargo){
  const review=cargo.review;
  const joint=jointPlan(game,pending,cargo);
  const target=game.city(pending.targetId);
  const advice=cargo.advice ?? recommendMarch(game,city,target);
  const partners=review.joined?[]:potentialAllies(game,target);
  const {intel,age}=review;
  const scout=briefingScout(game,city,target,pending,advice);
  const report=!target.owner?'无主城 · 建议轻装进驻':!intel?'敌情未明':
    (age===0?'本月侦报':intel.year+' 年 '+intel.month+' 月旧报')+' · '+fmt(intel.totalTroops)+' 兵';
  const {money,stamina}=game.rules.scout;
  const prompt=scout && scout.id===pending.scoutId;
  const detail=advice.reason || (city.generals.find(g=>g.id===advice.ids[0]).name+'领军 · '+
    advice.ids.length+' 将 · '+(advice.review.joined?'合兵 ':'')+fmt(advice.review.combined)+' 兵');
  const party=(pending.selectedIds.length?pending.selectedIds:advice.ids||[]).map(id=>city.generals.find(g=>g.id===id));
  return `${conquestPreview(target,pending.invited)}<div class="march-briefing">
    <div><span>${safe(report)} <strong data-march-verdict>${safe(marchLabel(game,pending,cargo,joint))}</strong></span>${scout?'<button data-action="march-scout">'+(prompt?'确认侦察':'侦察')+'</button>':''}</div>
    ${prompt?'<p>派'+safe(scout.name)+'侦察，消耗 '+money+' 金、'+stamina+' 体力和本月一令。<button data-action="march-cancel-scout">取消</button></p>':''}
    <div><span>${safe(detail)}</span><button title="按推荐阵容选将，保留手动携粮" class="march-adopt" data-action="march-adopt" ${advice.ids?'':'disabled'}>采用阵容</button></div>
    ${routeAdvice(city,target,party,safe,!pending.selectedIds.length)}
    ${partners.map(name=>`<div><span>共讨${safe(target.owner)} · ${safe(name)}</span><button data-action="march-invite" data-ruler="${safe(name)}" aria-pressed="${pending.invited===name}" class="${pending.invited===name?'march-adopt':''}">${pending.invited===name?'撤回邀请':'邀军合围'}</button></div>`).join('')}
    ${pending.invited?'<p>确认出征后告知盟军目标与兵力。能否会师取决于对方粮草和守备，未能会师仍将独自进军。</p>':''}
    ${joint?'<div><span data-joint-label>'+safe(jointLabel(game,joint))+'</span><button data-action="march-preview">合围预览</button></div>':''}
    ${city.troops || !advice.ids || advice.review.risks.includes('孤军出战')?'<div><span>'+(city.troops?'后备兵 '+fmt(city.troops)+' · 未分配':'可调整驻将带兵')+'</span><button data-action="march-distribute">分配兵力</button></div>':''}
  </div>`;
}
const reasonText = reason => reason ? `<small class="command-disabled-reason">${safe(reason)}</small>` : '';
const reasons = (...items) => items.find(Boolean) || '';
const btn = (label, action, style = '', disabled = false) => `<button class="button ${style}" data-action="${action}" ${disabled ? 'disabled' : ''}>${label}${typeof disabled === 'string' ? reasonText(disabled) : ''}</button>`;
function setDisabledReason(button, reason) {
  button.disabled = !!reason;
  button.querySelector('.command-disabled-reason')?.remove();
  if (reason) button.insertAdjacentHTML('beforeend', reasonText(reason));
}
function orderSubmitReason(game, pending, cargo) {
  if (!pending.selectedIds.length) return '未选武将';
  const city = game.city(pending.cityId);
  if(pending.type==='induce' && game.state.ruleset==='baye2')return induceBalance(game,pending.targetOwner).reason;
  if(pending.type==='search') return searchReason(game,city,pending.direction);
  if(pending.type==='investigate' && pending.continueInquiry && city.tracking && city.tracking.id!==pending.targetId)
    return '已有逐月委派，请先撤回或选仅本月';
  if(pending.type==='investigate') return checkLead(game,city,leads(city).find(l=>l.id===pending.targetId),
    city.generals.find(p=>p.id===pending.selectedIds[0]));
  if (pending.type === 'battle') {
    return (cargo ?? battleCargoPlan(game, pending)).reason;
  }
  if (pending.type === 'recruit') {
    if (city.money < pending.selectedIds.length) return '金币不足';
    if (city.loyalty * 20 < 10) return '民忠不足';
    const quota = levyQuota(city);
    if (quota.remaining < 10*pending.selectedIds.length || pending.recruitTotal > quota.remaining)
      return '本月兵额不足 · 尚可募 '+fmt(quota.remaining)+' 兵';
    if (!Number.isSafeInteger(pending.recruitTotal) || pending.recruitTotal < 10*pending.selectedIds.length || pending.recruitTotal % 10) return '征兵数量无效';
    const missing = levyOfficers(city,pending.recruitTotal) - pending.selectedIds.length;
    if (missing > 0) return `还需选择 ${missing} 名武将`;
  }
  const cost = pending.type === 'recruit' ? pending.recruitTotal / 10 : ORDER_RULES[pending.type].money * pending.selectedIds.length;
  return city.money < cost ? '金币不足' : '';
}
function executorReason(game, city, type) {
  if (city.owner !== game.player) return '非己方城池';
  if (city.acted) return '本月已行动';
  if (game.availableGenerals(city.id, type).length) return '';
  const generals = game.generals(city.id);
  if (!generals.length) return '无可用武将';
  const free = generals.filter(person => !game.orderFor(person.id));
  if (!free.length) return '本月已接令';
  const stamina = ORDER_RULES[type].stamina;
  const rested = free.filter(person => person.stamina >= stamina);
  if (!rested.length) return '体力不足';
  return type === 'battle' ? '尚未带兵' : '无可用武将';
}
function personOrderReason(game, city, person) {
  const order = game.orderFor(person.id);
  return order ? '本月已接令' : city.acted ? '本月已行动' : '';
}
function grainHorizon(game, city, stock) {
  const {safeMonths,firstShortage} = game.foodOutlook(city, stock);
  return firstShortage ? `按现有驻军可维持 ${safeMonths} 个月，预计 ${firstShortage} 月断粮` : '按现有驻军可维持至少 12 个月';
}

function exchangePreview(game,city,draft) {
  const buying=draft.direction==='buy';
  const gold=draft.amount*game.grainPrice(city,draft.direction);
  const food=city.food+(buying ? draft.amount : -draft.amount);
  const money=city.money+(buying ? -gold : gold);
  return `${buying?'支出':'获得'} ${fmt(gold)} 金 · 交易后 ${fmt(food)} 粮、${fmt(money)} 金 · ${grainHorizon(game,city,food)}`;
}
function economyReason(city, draft) {
  if (draft.type === 'exchange') {
    const max = exchangeLimit(city, draft.direction);
    if (!max) return draft.direction === 'buy' ? '金币不足' : city.food < 1 ? '粮食不足' : '金币已满';
    return !Number.isSafeInteger(draft.amount) || draft.amount < 1 ? '数量无效' : draft.amount > max ? '交易超限' : '';
  }
  if (draft.targetId == null) return '未选目的城';
  const fields = [['food', '粮食'], ['money', '金币'], ['troops', '后备兵']];
  const invalid = fields.find(([key]) => !Number.isSafeInteger(draft[key]) || draft[key] < 0);
  if (invalid) return `${invalid[1]}数量无效`;
  const overflow = fields.find(([key]) => draft[key] > city[key]);
  if (overflow) return `${overflow[1]}不足`;
  return fields.some(([key]) => draft[key] > 0) ? '' : '未选物资';
}
const ARMY_LOGOS = { 骑兵: 'cavalry', 步兵: 'infantry', 弓兵: 'archer', 水军: 'navy', 水兵: 'navy', 极兵: 'elite', 玄兵: 'mystic' };
function armyLabel(armsType,display) {
  armsType=armyName(armsType);
  const logo = ARMY_LOGOS[armsType];
  const mark = logo ? `<img class="army-mark" src="./src/assets/images/army/${logo}-mark.svg" width="18" height="18" alt="">`
    : '<span class="army-mark" aria-hidden="true"></span>';
  return `<span class="army-label" title="${safe(armsType)}">${mark}<span class="officer-roster-arm-name">${safe(display||armsType)}</span></span>`;
}
const terrainImageCache = new Map();

function campaignPrimaryButton(label, action, { className = '', subtitle = '', slot, disabled = false } = {}) {
  return `<button type="button" class="campaign-touch primary campaign-primary-key${className ? ` ${safe(className)}` : ''}" data-action="${safe(action)}"${slot === undefined ? '' : ` data-slot="${safe(slot)}"`}${disabled ? ' disabled' : ''}>
    <span class="campaign-key-copy">${safe(label)}${subtitle ? `<small>${safe(subtitle)}</small>` : ''}</span>
  </button>`;
}

function musicButton(classes = '') {
  const enabled = musicEnabled();
  return `<button class="${classes}" type="button" data-action="toggle-music" aria-label="背景音乐" aria-pressed="${enabled}">背景音乐 <span>${enabled ? '开启' : '关闭'}</span></button>`;
}

function menu() {
  const history=checkpointHistory();
  const slots = [...listSlots(),{slot:0,save:history.saves[0]}];
  if (slots.some(item => item.save?.state.winner === 'victory')) unlockCampaignChronicle();
  const latest = slots.filter(item => item.save).sort((a, b) => (b.save.savedAt || 0) - (a.save.savedAt || 0))[0];
  const state = latest?.save.state;
  const extra = latest || history.damaged || slots.some(item => item.error);
  return `<main class="jade-welcome"${ui.saveMenu ? ' inert' : ''}>
    <div class="jade-cover" aria-hidden="true"></div>
    <button type="button" class="cover-drill" data-action="front-gallery" title="独立演练，不影响正式存档">战场演练</button>
    <button type="button" class="cover-guide" data-action="quality" data-guide="${presentation.intro}" aria-haspopup="dialog">入门·设置</button>
    ${musicButton('cover-music')}
    <header class="jade-wordmark">
      <h1><img src="./src/assets/images/campaign-title-wordmark.webp" width="1280" height="359" alt="三国霸业"></h1>
      <p>策略复兴版</p>
    </header>
    <nav class="jade-entry" aria-label="游戏首页">
      ${latest ? `<button class="jade-key is-main" data-action="load-slot" data-slot="${latest.slot}">继续战局<small>${safe(state.player)} · ${safe(difficultyOf(state).name)} · ${state.year}年${state.month}月</small></button>` :
        '<button class="jade-key is-main" data-action="new">开始游戏<small>三国霸业 · 2.0</small></button>'}
      ${extra ? `<div class="jade-entry-options">${latest ? '<button class="jade-key" data-action="new">新开战局</button>' : ''}<button class="jade-key" data-action="open-saves">存档与读档</button></div>` : '<button class="jade-record" data-action="open-saves">导入存档</button>'}
      ${campaignChronicleUnlocked() ? '<button class="jade-record" data-action="open-chronicle-archive">霸业纪事</button>' : ''}
    </nav>
  </main>${saveManager()}`;
}

// Display order is independent of the stable scenario ids used by saves and RNG.
const scrollArt = ['0%', '33.3333%', '66.6667%', '100%', 'heroes', '184', '200', '219', '234'];
const scenarioPreference = 'sanguo-baye2-last-scenario';
let lastScenario = 0;
let scrollBookmark = null;
try {
  const saved = Number(localStorage.getItem(scenarioPreference));
  if (Number.isInteger(saved) && saved >= 0 && saved < scrollArt.length) lastScenario = saved;
} catch { /* The preference is optional in private browsing. */ }

function scrollPainting(id) {
  const art = scrollArt[id];
  return art.endsWith('%') ? `--row:${art}` : `--painting:url(../assets/jade/tales/${art}.webp);--size:cover`;
}

function scenarios() {
  const volumes = ui.catalog.scenarios;
  const order = volumes.map((_,id)=>id).sort((a,b)=>
    Number(a===4)-Number(b===4) || volumes[a].year-volumes[b].year);
  const completed = new Set(campaignArchive().filter(r=>r.cityTotal>0 && r.cityCount===r.cityTotal).map(r=>r.scenarioId));
  const selected = ui.scenario;
  const era = selected===4 ? '架空' : volumes[selected].year+' 年';
  return `<main class="jade-opening jade-tales">
    <header class="jade-sky">
      <button class="rv-nav" data-action="menu" aria-label="返回首页"><i aria-hidden="true"></i>返回</button>
      <h1>选择剧本</h1>
      <button class="rv-nav" data-action="gallery59" aria-haspopup="dialog">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 6Q8 3 2 4v14q6-1 10 2 4-3 10-2V4q-6-1-10 2v14M5 8l4 1m6 0 4-1M5 12l4 1m6 0 4-1"/></svg>图鉴</button>
    </header>
    <div class="jade-scroll" role="group" aria-label="剧本长卷，共${order.length}卷">${order.map(id => {
      const s = volumes[id];
      const total = s.cities.reduce((n, city) => n + city.generals.filter(g => g.owner).length, 0);
      return `<button class="jade-tale" data-action="scenario" data-id="${id}" style="${scrollPainting(id)}" aria-pressed="${selected===id}">
        <span>${id===4?'<em>架空</em>':`公元 <b>${s.year}</b> 年`}${completed.has(id)?'<em>已统一</em>':''}</span>
        <strong>${safe(NAMES[id])}</strong>
        <small>${s.rulers.length} 方势力 · ${total} 将</small><i aria-hidden="true"></i></button>`;
    }).join('')}</div>
    <footer class="tale-actions">
      <div class="tale-summary" aria-live="polite"><small>已选</small><strong>${safe(NAMES[selected])}</strong><span>${era}</span></div>
      ${difficultyDock(ui.difficulty)}
      <button class="jade-key is-main" data-action="rulers">选择势力</button>
    </footer>
  </main>`;
}

function rulers() {
  const s = draftScenario(ui);
  const factions = s.rulers.map((name,index) => {
    const origin=ui.catalog.scenarios[ui.scenario].rulers[index];
    const cities = openingCities(s,name);
    const generals = cities.flatMap(c => c.generals.filter(g => g.owner === name));
    const court = generals.filter(g => g.name !== name).sort((a,b) => b.force + b.intelligence - a.force - a.intelligence);
    const sum = prop => cities.reduce((n,c) => n + c[prop], 0);
    return { name, origin, cities, generals, court, food: sum('food'), troops: sum('troops'), money: sum('money') };
  });
  const lord = factions.find(f => f.origin === ui.ruler);
  const section = lord ? `<section class="jade-chosen">
    <div class="jade-lord-art" aria-hidden="true" style="${portraitStyle(lord.name)}"></div>
    <h2>${safe(lord.name)}</h2>
    <p><b>城池</b> ${safe(lord.cities.slice(0,2).map(c=>c.name).join('、'))}${lord.cities.length>2?'等':''}</p>
    <p><b>麾下</b> ${safe(lord.court.slice(0,3).map(g=>g.name).join('、') || '暂无部将')}${lord.court.length>3?'等':''}</p>
    <button data-action="opening-detail">查看势力详情</button>
    </section>
    <dl class="jade-faction-stats">${[['城池',lord.cities.length],['武将',lord.generals.length],['总兵力',lord.troops],['粮草',lord.food],['金钱',lord.money]]
      .map(([label,value])=>`<div><dt>${label}</dt><dd>${fmt(value)}</dd></div>`).join('')}</dl>
    <dialog class="jade-faction-detail">
      <header><h2>${safe(lord.name)}势力</h2><button data-action="close-opening-detail" aria-label="关闭">×</button></header>
      <div>${openingAssessment(s,lord.name,safe)}${lord.cities.map(c=>`<section><h3>${safe(c.name)}<small>总兵力 ${fmt(c.troops)} · 粮草 ${fmt(c.food)} · 金钱 ${fmt(c.money)}</small></h3>
        <div>${c.generals.filter(g=>g.owner===lord.name).map(g=>`<span>${generalPortrait(g)}${safe(g.name)}</span>`).join('')}</div></section>`).join('')}</div>
      <button class="jade-key is-main" data-action="close-opening-detail">返回选择</button>
    </dialog>` : '<section class="jade-undecided" style="'+scrollPainting(ui.scenario)+'"><h2>择一方诸侯</h2><p>'+(chapters[ui.scenario]?'开局规则可查看本篇要地与战役目标。':'点选主公，查看城池与麾下武将')+'</p></section>';
  return `<main class="jade-opening jade-lords">
    <header class="task-head">${taskBar('选择势力','scenarios','返回剧本','<button class="task-link" data-action="draft59" aria-haspopup="dialog">'+(ui.setup?'已自定':'规则')+'</button>','rulers-title')}
      <div class="task-context">${safe(NAMES[ui.scenario])} · ${s.year} 年</div></header>
    ${section}
    <div class="jade-lord-count"><h2>天下诸侯</h2>共 ${factions.length} 方势力</div>
    <div class="jade-scroll" role="group" aria-label="可选势力">${factions.map(({name, origin, cities, generals}) =>
      `<button data-action="ruler" data-ruler="${safe(origin)}" aria-pressed="${ui.ruler===origin}">
        <i style="${portraitStyle(name)}"></i><strong>${safe(name)}</strong><small>${cities.length}城 · ${generals.length}将</small></button>`).join('')}
      <button data-action="random-ruler"><i class="random-lord" aria-hidden="true"></i><strong>随机择主</strong><small>听凭天意</small></button>
    </div>
    ${openingChallenge(ui.difficulty,s,lord?.name,safe)}
    <footer class="rv-start"><button data-action="start" class="jade-key is-main" ${lord?'':'disabled'}>进入游戏</button></footer></main>`;
}

const MAP_ORDERS = {
  battle: { title:'选择目标城', action:'出征', targetLabel:'可出征', next:'下一步选将，确认后出征' },
  relief: { title:'选择受援城', action:'运粮', targetLabel:'可支援', next:'查看粮道和途中风险', own:true, art:'supply' },
  transport: { title:'选择目的城', action:'运输', targetLabel:'可运输', next:'下一步调整物资，再选押运人', own:true },
  move: { title:'选择调入城', action:'调动', targetLabel:'可调往', next:'下一步选择调动武将', own:true },
  scout: { title:'选择侦察城', action:'侦察', targetLabel:'可侦察', next:'下一步选择侦察武将' }
};

function mapOrder(game) {
  if (!ui.mapOrderDraft) return null;
  const { type, sourceId } = ui.mapOrderDraft;
  const source = game.city(sourceId);
  if (!source || source.owner !== game.player) return null;
  if (type === 'relief' || type === 'move' || type === 'transport') return { type, source, targets: game.transportTargets(sourceId).map(item => item.city) };
  if (type === 'scout') return { type, source, targets: game.cities.filter(city => city.owner !== game.player) };

  const targets = marchDestinations(game, source);
  if (!targets.length) return { type, source, targets, blocked: game.expeditionTargets(source).length ?
    '已有邀军令，合围名额已留给盟友' : '没有相邻的敌方或无主城池' };
  const unavailable = executorReason(game, source, 'battle');
  if (unavailable) {
    const assignable = !source.acted && source.troops > 0 && game.generals(sourceId).some(general =>
      !game.orderFor(general.id) && general.stamina >= ORDER_RULES.battle.stamina && !general.troops);
    return { type, source, targets: [], blocked: unavailable,
      recovery: assignable ? { label: '分配兵力', action: 'battle-prepare-distribution' } : { label: '结束本月', action: 'month' } };
  }
  return source.food < 1 ? { type, source, targets: [], blocked: '粮食不足' } : { type, source, targets };
}

function meter(label, value, max) {
  return `<div class="meter"><div><span>${label}</span><strong>${fmt(value)} <small>/ ${fmt(max)}</small></strong></div><i><b style="width:${Math.min(100, Math.max(0, value / (max || 1) * 100))}%"></b></i></div>`;
}

function preferredCommandCity(game, currentCityId) {
  let preferred = null;
  let highestScore = -Infinity;
  for (const city of game.ownedCities()) {
    const score = game.generals(city.id).reduce((total, general) =>
      total + generalCombatScore(game, general), 0);
    if (!preferred || score > highestScore || (score === highestScore && city.id === currentCityId)) {
      preferred = city;
      highestScore = score;
    }
  }
  return preferred;
}
function sortGenerals(game, generals) {
  return [...generals].sort((a, b) => compareOfficerCombat(game, a, b));
}
function itemIconType(good) {
  return good?.speed > 0 ? '座驾' : good?.force > 0 ? '武器' : '道具';
}

function officerItemType(game, item) {
  return itemIconType(game.good(item.name));
}

function officerItemIcon(type) {
  if (type === '座驾') return '<img src="./src/assets/images/army/cavalry-mark.svg" alt="" width="13" height="13">';
  const weapon = type === '武器';
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${weapon
      ? '<path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6m-3 3 4 4m-2 1 3-3"/>'
      : '<path d="M7 3h10a3 3 0 0 1 3 3v2h-4m0 0V6a3 3 0 0 0-6 0v12a3 3 0 1 1-6 0v-2h6m0 5h8a2 2 0 0 0 2-2v-3h-4V8m-3 2h4m-4 3h4"/>'}</svg>`;
}

function officerItemBadge(item, type) {
  const classes = type === '武器' ? ' is-weapon' : '';
  return `<span class="officer-roster-item${classes}" title="${type} · ${safe(item.name)}"><span class="officer-roster-item-icon" aria-hidden="true">${itemPicture(item.name) || officerItemIcon(type)}</span><span class="officer-roster-a11y">${type} ${safe(item.name)}</span><span class="officer-roster-item-name" aria-hidden="true">${safe(item.name)}</span></span>`;
}

const officerStat = (label, short, value) => `<span class="officer-roster-stat" title="${label}"><span aria-hidden="true">${short}</span><span class="officer-roster-a11y">${label} </span><b>${Number.isFinite(value) ? fmt(value) : '—'}</b></span>`;
const officerRoster = (rows, label, { classes = '', hint = COMBAT_ORDER_HINT, heading = label, count = '' } = {}) =>
  rows ? `<div class="officer-roster${classes ? ` ${classes}` : ''}" role="group" aria-label="${safe(label)}">
    <div class="officer-roster-heading"><strong>${safe(heading)}${count ? ` <small>${safe(count)}</small>` : ''}</strong><span>${safe(hint)}</span></div>${rows}</div>` : '';
const captiveOrigin = person => person.status === 'captive' ? `俘虏 · 原属 ${person.formerOwner || '未知'}` : '';

function officerRow(game, person, {
  action, id = person.id, selected, reason = '', detail = '', scouted = false, item, data = {}, troopVacancy, odds, canReplace = false
} = {}) {
  const savedLevel = Number(person.level);
  const level = Number.isFinite(savedLevel) && savedLevel > 0 ? savedLevel : 1;
  const equipment = item ? [item] : scouted ? [] : (person.equipment || []);
  const side = scouted || person.status === 'captive' || (person.owner && person.owner !== game.player) ? 'enemy' : 'player';
  const hint = [detail, captiveOrigin(person), reason, ...equipment.map(gear => gear.name)].filter(Boolean).join(' · ');
  const max = game.maxTroops(person.level === level ? person : { ...person, level });
  const troopCount = Number.isFinite(person.troops) ? fmt(person.troops) : '—';
  const troopMax = Number.isFinite(max) ? fmt(max) : '—';
  const tag = action ? 'button' : 'div';
  const targetAttributes = Object.entries(data).map(([key, value]) => ` data-${key}="${safe(value)}"`).join('');
  const pressed = selected === undefined ? '' : ` aria-pressed="${selected}"`;
  const attributes = action
    ? ` type="button" data-action="${action}" data-id="${safe(id)}"${targetAttributes}${pressed}${reason ? ' disabled' : ''}` : '';
  const troopState = troopVacancy === undefined ? '' : troopVacancy ? 'short' : 'full';
  const indicator = canReplace ? '<span class="officer-roster-replace">可换装</span>' : troopState
    ? `<span class="officer-roster-fill-badge">${troopVacancy ? `缺 ${fmt(troopVacancy)}` : '满编'}</span>${reason ? `<span class="officer-roster-a11y">${safe(reason)}</span>` : ''}`
    : reason
    ? `<span class="officer-roster-reason-text" aria-hidden="true">${safe(reason)}</span><span class="officer-roster-reason-mark" aria-hidden="true">!</span><span class="officer-roster-a11y">${safe(reason)}</span>`
    : selected !== undefined ? '<span class="campaign-pick" aria-hidden="true"></span>'
      : '';
  const threeStats=action==='view-general' && person.leadership!=null;
  const leadership = troopState ? commandOf(person) : scouted ? person.leadership : null;
  const promotionReady=action==='view-general' && canPromote(game,person);
  const gear = equipment.map(owned => ({ owned, type: officerItemType(game, owned) }));
  gear.sort((a, b) => Number(b.type === '武器') - Number(a.type === '武器'));
  const badges = gear.map(({ owned, type }) => officerItemBadge(owned, type));
  return `<${tag} class="officer-roster-row${threeStats?' three-stats':''}${promotionReady?' can-promote':''}${scouted ? ' is-scouted' : ''}${canReplace ? ' can-replace' : ''}"${troopState ? ` data-troop-state="${troopState}"` : ''}${attributes} title="${safe([person.name,promotionReady?'可进阶':'', hint].filter(Boolean).join(' · '))}">
    ${generalPortrait(person, side)}
    ${officerGrade(person,scouted && game.state.ruleset==='baye2')}
    ${person.focus && side==='player'?'<span class="roster-focus" aria-label="重点培养" title="重点培养">★</span>':''}
    ${promotionReady?'<span class="officer-roster-a11y">兵种可进阶</span>':''}
    <span class="officer-roster-identity">
      <span class="officer-roster-person">
        <strong class="officer-roster-name">${safe(person.name)}</strong><span class="general-level-tag">LV.${level}</span>${troopState?`<span class="army-label">战力 ${rosterScore(game,person)}</span>`:armyLabel(person.armsType,armyTitle(person))}
      </span>
      <span class="officer-roster-gear"><span class="officer-roster-slots">${badges.join('')}</span></span>
    </span>
    ${threeStats?`<span class="roster-primary">${officerStat('统率','统',commandOf(person))}${officerStat('武力','武',game.force(person))}${officerStat('智力','智',game.intelligence(person))}
      ${badges[1]?`<span class="officer-roster-second-item">${badges[1]}</span>`:''}</span>`:''}
    <span class="officer-roster-stats">
      ${leadership!=null?officerStat('统率','统',leadership):''}${threeStats?'':officerStat('武力', '武', game.force(person))+officerStat('智力', '智', game.intelligence(person))}${(scouted && leadership!=null)?'':officerStat('体力', '体', scouted ? undefined : person.stamina)}${troopState?'':officerStat('忠诚', '忠', person.loyalty)}
      ${odds!=null?`<span class="officer-roster-troops"><span>劝降 </span><b>${safe(odds)}</b></span>`:`<span class="officer-roster-troops" title="当前兵力 / 最大带兵"><span aria-hidden="true">兵</span><span class="officer-roster-a11y">兵力 </span><b>${troopCount}</b><span class="officer-roster-slash">/</span><span class="officer-roster-limit">${troopMax}</span></span>`}
      ${!threeStats && badges[1] ? `<span class="officer-roster-second-item">${badges[1]}</span>` : ''}
    </span>
    ${indicator ? `<span class="officer-roster-action">${indicator}</span>` : ''}
  </${tag}>`;
}

function fitOfficerEquipment() {
  const equipment = Array.from(app.querySelectorAll('.officer-roster-slots:not(:empty)'), slots => ({
    slots, row: slots.closest('.officer-roster-row')
  }));
  const overflows = ({ slots }) => slots.lastElementChild.getBoundingClientRect().right > slots.getBoundingClientRect().right + 0.1;

  for (const { row } of equipment) row.classList.remove('is-compact-gear', 'has-second-item-on-stats');
  // Measure the full badges first so shorter names keep their icons and stay together.
  const compact = equipment.filter(overflows);
  for (const { row } of compact) row.classList.add('is-compact-gear');
  const needsSecondLine = compact.filter(entry => entry.slots.childElementCount > 1 && overflows(entry));
  for (const { row } of needsSecondLine) row.classList.add('has-second-item-on-stats');
}

function orderPeople(game, ranked, pending, hint, group = '可接令', action = 'choose-general', unavailableGroup = '不可接令') {
  const picking = action === 'choose-general' && !!pending?.type;
  let controls = '';
  if (picking) {
    const type = pending.type;
    const modern = game.state.ruleset === 'baye2';
    const limit = type==='recruit' ? levyOfficers(game.city(pending.cityId),pending.recruitTotal) : singleActor(game,type) ? 1 : type === 'battle' ? MAX_BATTLE_GENERALS
      : type === 'investigate' ? modern ? 2 : 1 : type === 'surrender' && modern ? 2 : Infinity;
    controls = rosterControls(pending, nextOfficer(game, pending, ranked, limit, maxRecruitAmount, orderSubmitReason), safe);
    if (pending.readyOnly) ranked = ranked.filter(row => row.available);
    if (hint === '综合分低者优先') hint = '综合分低者优先（武＋智＋等级×5）';
  }
  const availableCount = ranked.filter(item => item.available).length;
  const rows = ranked.map((row, index) => {
    const { general, available, reason, detail } = row;
    const heading = index === availableCount ? `<div class="order-rank-heading unavailable">${unavailableGroup} ${ranked.length - availableCount} 人</div>` : '';
    const html = officerRow(game, general, {
      action, selected: pending?.selectedIds.includes(general.id),
      reason: available ? '' : reason || '当前不可选', detail: available ? detail || reason : detail
    });
    if (!picking) return heading + html;
    const position = ['surrender','investigate','battle'].includes(pending.type) ? pending.selectedIds.indexOf(general.id)+1 : 0;
    return heading + orderRow(html, orderMetric(game, pending, row, hint), general, position, safe);
  }).join('');
  const showInstructions = pending?.type && pending.type !== 'battle';
  const count = `${group} ${availableCount} 人`;
  const list = controls + (rows || `<p class="command-empty">${picking && pending.readyOnly ? '暂无可接令武将，关闭「仅待命」查看原因。' : '本城没有武将。'}</p>`);
  return officerRoster(showInstructions ? orderInstructions(pending.type) + list : list, '选择武将', {
    heading: showInstructions ? '选择武将' : count, count: showInstructions ? count : '', hint, classes: picking ? 'order-person-list order-roster' : 'order-person-list'
  });
}

const battleTactic = text => text ? `<p class="jade-battle-tactic">${safe(text)}</p>` : '';

function companyPicker(game,city,draft,defense=false,compact=false) {
  const slot=draft.slot || 'main';
  const team=game.state.companies?.[slot];
  const roll=companyRoll(game,city,slot,defense);
  const tactic=draft.tactic || 'steady';
  const choose=(items,action,selected)=>Object.entries(items).map(([id,name])=>
    `<button data-action="${action}" data-id="${id}" aria-pressed="${id===selected}">${name}</button>`).join('');
  const absent=roll?.absent.map(p=>safe(p.name)+' · '+safe(p.reason)).join('，');
  const reserves=roll?.reserves.filter(p=>!draft.selectedIds.includes(p.id)) || [];
  const advice=defense
    ? {steady:'围绕城池迎敌，优先击破敌方主将',charge:'向外截击，主力仍守核心',guard:'贴近核心互保，避免追远'}
    : {steady:'兼顾推进与自保',charge:'加快推进，愿意承担风险',guard:'优先避险，保护主帅'};
  const caption=team ? `${companies[slot]} · 可用 ${roll.selectedIds.length}/${team.members.length}` : '保存常用阵容';
  return `<section class="company${compact?' march-company':''}"><button class="company-toggle" data-action="company-toggle" aria-expanded="${!!draft.teamOpen}">
    <b>${draft.delegate?'委派':'编队'} · ${tactics[tactic]}</b><span>${compact?'':caption} ${draft.teamOpen?'▴':'▾'}</span></button>
    ${draft.teamOpen?`<div class="realm-options supply">${choose(companies,'company-slot',slot)}</div>
    <p>${team?safe(team.members.map((p,i)=>p.name+(i===0?'（主帅）':'')).join('、'))+' · '+tactics[team.tactic]:defense?'按选择顺序入阵，可保存为常用编队。':'选择武将后可保存，首位任主帅，按入选顺序补兵。'}</p>
    ${absent?`<p class="company-missing">${absent}</p>`:''}
    <div class="realm-options pair"><button data-action="company-use" ${roll?.selectedIds.length?'':'disabled'}>选用本城成员</button>
      <button data-action="company-save" ${draft.selectedIds.length && draft.selectedIds.length<=MAX_BATTLE_GENERALS?'':'disabled'}>${draft.selectedIds.length>MAX_BATTLE_GENERALS?'编队限十将':draft.overwrite?'确认覆盖':team?'替换编队':'保存编队'}</button></div>
    ${draft.loadedSlot===slot && reserves.length?`<p>候补</p><div class="realm-options">${reserves.map(p=>`<button data-action="${defense?'choose-defender':'choose-general'}" data-id="${safe(p.id)}">${safe(p.name)}</button>`).join('')}</div>`:''}
    <div class="realm-options">${choose(tactics,'company-tactic',tactic)}</div>
    <p>自动作战 · ${advice[tactic]}。${defense?'粮紧时会主动求战。':'合围时以首路战术为准。'}</p>
    <div class="realm-options pair">${choose({manual:'亲自指挥',delegate:'委派快算'},'company-control',draft.delegate?'delegate':'manual')}</div>
    ${draft.delegate?'<p>本战自动快算，可以接管。'+(defense?'':'合围时须各路均委派。')+'</p>':''}`:''}</section>`;
}

function expeditionPicker(game, pending, city, ranked, hint) {
  if(pending.joint)return jointPreview(game,pending,pending.joint);
  const cargo = battleCargoPlan(game, pending);
  const destination = game.city(pending.targetId)?.name || '';
  const selectedCount = pending.selectedIds.length;
  let landing='';
  if(destination==='北海'){
    const sailors=city.generals.filter(p=>pending.selectedIds.includes(p.id) && riverStance(p,'river')==='aboard').length;
    const advice=!selectedCount?'全军从海上出发，浅滩也算水面。':
      sailors===selectedCount?'全员可水战，上岸后失去水面攻防加成。':
      sailors?'水军可掩护抢滩，陆军宜上岸再战。':'陆军涉水攻防降低，浅滩也算水面。';
    landing='<p class="landing-advice"><strong>水军 '+sailors+' 将</strong><span>'+advice+'</span></p>';
  }
  const joint = game.orders.some(order => order.type === 'battle' && !order.resolved && !order.ai &&
    order.owner === game.player && order.targetId === pending.targetId && order.cityId !== city.id);
  const intel=pending.intelOpen;
  const target=game.city(pending.targetId),report=game.cityIntel(target);
  const status=!target.owner?'无主城':!report?'敌情未明':
    (game.currentCityIntel(target)?'本月':'旧报')+fmt(report.totalTroops)+' 兵';
  const tool=intel?'':'<button class="task-link ink-key" data-action="march-intel">军情</button>';
  const commander=city.generals.find(g=>g.id===pending.selectedIds[0]);
  return `<div class="order-overlay strategy-order-overlay"><section class="order-dialog strategy-order-sheet expedition-sheet march-sheet" role="dialog" aria-modal="true" aria-labelledby="order-title">
    <header class="order-dialog-head task-head">
      ${taskBar(intel?'出征军情':'出征选将',null,null,tool,'order-title')}
      ${taskBanner(city.name+' → '+destination,status+' · 月底开战')}
    </header>
    <div class="strategy-order-scroll" data-march-view="${intel?'intel':'roster'}">
      ${intel?`${cargo.review?marchBriefing(game,city,pending,cargo):''}
        ${battleTactic(campaignFronts[destination]?.roads[city.name]?.tactic)}
        ${!cargo.review?'<p class="command-log">请根据敌情调整出征兵力和军粮。</p>':''}`:`
        <div class="march-arrange">
          ${companyPicker(game,city,pending,false,true)}
          <div class="march-quick">
            ${cargo.review?`<button class="ink-key" data-action="march-adopt" ${!selectedCount&&!cargo.advice?.ids?'disabled':''}>推荐阵容</button>`:''}
            <button class="ink-key" data-action="march-clear" ${selectedCount||pending.cleared?'':'disabled'}>${!selectedCount&&pending.cleared?'撤销清空':'清空已选'}</button>
          </div>
        </div>
        ${landing}
        ${joint ? '<p class="command-log">其他城池也已出兵，月底一同入场。</p>' : ''}
        ${pending.invited?`<p class="command-log">邀${safe(pending.invited)}合围，能否会师以月底为准。</p>`:''}
        ${orderPeople(game,ranked,pending,hint,'可出征')}`}
    </div>
    <footer class="strategy-order-dock expedition-dock">
      <div class="expedition-summary"><strong>已选 ${selectedCount} / ${MAX_BATTLE_GENERALS} 将</strong>${bondButton(game,pending,city)}<span>${selectedCount ? `带兵 ${fmt(cargo.troops)}` : '点选武将，再点取消'}</span></div>
      <div class="march-settings">
        ${commander?`<button data-action="march-leader" aria-expanded="${!!pending.leaderOpen}">主帅 ${safe(commander.name)} ▾</button>`:'<span>首位任主帅</span>'}
        <span>军粮 <b data-carried="food">${fmt(cargo.food)}</b>　金钱 <b data-carried="money">${fmt(cargo.money)}</b></span>
        <button class="ink-key" data-action="march-supplies" aria-haspopup="dialog">调辎重</button>
      </div>
      <div class="march-commander" ${pending.leaderOpen?'':'hidden'}>${selectedCount ? `<div class="commander-choice"><strong>选择主帅</strong><small>${joint ? '各路主帅均失能才判出征失败' : '主帅失能则出征失败'}</small><div>${pending.selectedIds.map(id => { const person = city.generals.find(g => g.id === id); return `<button data-action="choose-commander" data-id="${safe(id)}" aria-pressed="${id === pending.selectedIds[0]}">${safe(person?.name || '')}${id === pending.selectedIds[0] ? ' · 主帅' : ''}</button>`; }).join('')}</div></div>` : ''}</div>
      <div class="battle-cargo">
      <p class="battle-cargo-preview${cargo.reason ? ' is-invalid' : ''}" data-battle-cargo-preview aria-live="polite">${safe(cargo.preview)}</p>
      <p class="march-risk" aria-live="polite" ${cargo.warning?'':'hidden'}>${safe(cargo.warning||'')}</p></div>
      <div class="strategy-sheet-actions task-actions">
        ${taskReturn(intel?'march-roster':'cancel-order',intel?'返回选将':pages.label)}
        ${intel?'':`<button class="button campaign-touch primary" data-action="march-review" aria-haspopup="dialog" ${orderSubmitReason(game,pending,cargo)?'disabled':''}>核对军令</button>`}
      </div>
    </footer>
  </section></div>`;
}

const singleActor=(game,type)=>SINGLE_GENERAL_ORDERS.has(type) || usesContacts(game,type) || game.state.ruleset==='baye2' && type==='induce';
const SINGLE_GENERAL_ORDERS = new Set(['exchange', 'transport', 'scout', 'search']);
const STRATEGY_ORDER_NOTES = {
  search: '寻访结果在月末呈报。',
  surrender: '确认后按勾选顺序立即劝降。有人成功即停，未尝试的武将仍可接令。',
  exchange: '交易立即生效，物资直接入库。',
  transport: '武将押送物资，月末呈报是否抵达。',
  move: '所选武将各自带兵，月末抵达同一座目的城。',
  scout: '立即获取目标城的守军、金粮和驻将情报，情报以侦察当时为准。',
  raid: '月末逐条结算。每执行一次，民忠、农业和商业都会再减半。',
  alienate: '可选多名武将，月末依次离间；每次成功使目标忠诚下降 4 点。',
  canvass: '可选多名武将，月末依次招揽；目标加入我方后，后续行动不再生效。',
  counterespionage: '可选多名武将，月末依次策反；目标自立后，后续行动不再生效。',
  induce: '可选多名武将，月末依次劝降。我方城池至少为对方两倍时，对方才可能全境归顺。'
};

function recruitInstruction(pending) {
  const needed = levyOfficers(ui.game.city(pending.cityId),pending.recruitTotal);
  return needed ? `选 ${needed} 将` : '暂不可征';
}

function setRecruitTotal(amount) {
  const pending = ui.pendingOrder;
  pending.recruitTotal = amount;
  pending.selectedIds.splice(levyOfficers(ui.game.city(pending.cityId),amount));
}

function orderInstructions(type) {
  const modern=ui.game.state.ruleset==='baye2';
  const note=modern && type==='induce'?'每月对同一势力只派一名使者，月末按当时实力复核。':
    modern && type==='canvass'?'每人每月可招揽一次，可先派另一将离间。':
    modern && type==='alienate'?'每将每月一次，招揽率按同等使者估算。':STRATEGY_ORDER_NOTES[type];
  const conflict=modern && ['alienate','canvass','counterespionage','induce'].includes(type)?
    '<p>成败均扣关系 8、信任 5，同一势力每月扣一次。</p>':'';
  const { money, stamina } = ui.game.rules[type];
  const cost = money ? `每将 ${money} 金 · ` : '';
  const effort = type === 'surrender' ? `尝试时消耗 ${stamina} 体力` : stamina ? `${stamina} 体力` : '不消耗体力';
  return `<div class="strategy-order-instructions"><strong>${type==='recruit' ? recruitInstruction(ui.pendingOrder) : singleActor(ui.game,type) ? '选 1 将' : type==='investigate'||type==='surrender'&&ui.game.state.ruleset==='baye2'?'选 1～2 将':'可多选'}</strong><span>${cost}${effort} · 每将每月 1 令</span>
    ${note ? `<p>${note}</p>` : ''}${conflict}</div>`;
}

function strategyOrderSummary(game, pending) {
  const city = game.city(pending.cityId);
  const count = pending.selectedIds.length;
  const executing = maxExecutingCount(game, pending);
  const rule = ORDER_RULES[pending.type];
  const names = pending.selectedIds.map(id => city.generals.find(person => person.id === id)?.name).filter(Boolean);
  let cost = rule.money ? `支出 ${fmt(executing * rule.money)} 金` : '无需花费金币';
  let recruit;
  if(pending.type==='surrender' && count && game.state.ruleset==='baye2') {
    const target=city.generals.find(p=>p.id===pending.targetId);
    const miss=pending.selectedIds.reduce((v,id)=>v*(1-game.surrenderChance(city.generals.find(p=>p.id===id),target)/100),1);
    cost='预计成功率 '+Number(((1-miss)*100).toFixed(2))+'%';
    names.forEach((name,i) => { names[i] = `${i+1}. ${name}`; });
  }
  if(pending.type==='investigate') {
    cost=pursuitPreview(game,city,pending);
    if(names.length) names[0]=(needsInvestigator(game,pending)?'协办 ':'主办 ')+names[0];
    if(names.length>1) names[1]='协办 '+names[1];
  }
  if (pending.type === 'recruit') {
    const amount = pending.recruitTotal;
    const validAmount = Number.isSafeInteger(amount) && amount >= 10 && amount % 10 === 0;
    const people = validAmount ? amount : 0;
    const needed = levyOfficers(city,amount);
    const shares = splitLevy(amount,needed);
    if (count===needed && count>1) names.forEach((name,i)=>{names[i]=name+' +'+fmt(shares[i]);});
    cost = people ? `共征 ${fmt(people)} 兵 · 花费 ${fmt(people / 10)} 金` : '每 10 兵花费 1 金';
    const { carried, capacity } = game.generals(city.id).filter(g=>!game.onExpedition(g.id)).reduce((total, general) => {
      total.carried += general.troops;
      total.capacity += game.maxTroops(general);
      return total;
    }, { carried: 0, capacity: 0 });
    const current = carried + city.troops;
    const {due} = recoverySummary(city,game.state);
    const incoming=incomingSupplies(game,city).reserve;
    recruit = { carried, reserve: city.troops, capacity, current, due, incoming, projected: current + people + due + incoming };
  } else if (pending.type === 'exchange') {
    const buying = pending.direction === 'buy';
    cost = `${buying ? '买入' : '卖出'} ${fmt(pending.amount)} 粮 · ${buying ? '支出' : '获得'} ${fmt(pending.amount * game.grainPrice(city,pending.direction))} 金`;
  } else if (pending.type === 'transport') {
    cost = '押送 '+[[pending.food,'粮'],[pending.money,'金'],[pending.troops,'兵']]
      .filter(([n])=>n>0).map(([n,label])=>fmt(n)+' '+label).join(' · ');
  }
  const effort = executing * game.rules[pending.type].stamina;
  if (effort) cost += ` · ${pending.type === 'surrender' ? '至多' : ''}${effort} 体力`;
  const capped = count > 1 && ['farm','trade','govern','patrol'].includes(pending.type);
  if (capped) cost = '最多' + cost;
  // All selected officers need funding up front. Only actual work is charged.
  const reserve = count * rule.money;
  const balance = rule.money ? city.money - executing * rule.money : null;
  return { count, executing, names, cost, balance, reserve, capped, recruit, reason: orderSubmitReason(game, pending) };
}

const strategyOrderPeople = summary => summary.count
  ? [summary.names.join('、'), summary.balance == null && summary.reason].filter(Boolean).join(' · ')
  : '请选择武将';

function recruitCapacityContent({ carried, reserve, capacity, current, due, incoming, projected }) {
  const difference = capacity - projected;
  const label = difference > 0 ? `还缺 ${fmt(difference)} 兵`
    : difference < 0 ? `可补齐 · 多出 ${fmt(-difference)} 兵` : '正好补齐';
  const currentGap = Math.max(0, capacity - current);
  return `<div><span>${due || incoming ? '月末预计' : '预计总兵力'} <b>${fmt(projected)} / ${fmt(capacity)}</b></span>
    <b data-recruit-status="${difference > 0 ? 'short' : difference < 0 ? 'surplus' : 'full'}">${label}</b></div>
    <p>征前缺 ${fmt(currentGap)} 兵 · 已带 ${fmt(carried)} · 后备 ${fmt(reserve)}${due ? ` · 月末归队 ${fmt(due)}` : ''}${incoming ? ` · 在途 ${fmt(incoming)}` : ''}</p>`;
}

function convoyBrief(game,draft) {
  const officer=game.city(draft.cityId).generals.find(p=>p.id===draft.selectedIds?.[0]);
  const route=convoyRoute(game,draft.cityId,draft.targetId,officer);
  if (!route) return '道路不通';
  if (!route.risk) return '腹地安全 · 月末送达';
  const loss=convoyLoss(draft,route.loss);
  const losses = [[loss.food,'粮'],[loss.money,'金'],[loss.troops,'兵']].filter(([n])=>n>0)
    .map(([n,unit])=>fmt(n)+' '+unit).join('、');
  return losses ? `遇劫风险 ${route.risk}% · 最多损失 ${losses}` : '物资少量，押送无损';
}

function syncStrategyOrderSummary() {
  const pending = ui.pendingOrder;
  const dock = app.querySelector('.strategy-order-dock');
  if (!dock || !pending) return;
  const summary = strategyOrderSummary(ui.game, pending);
  dock.querySelector('.strategy-order-amount').textContent = summary.cost;
  dock.querySelector('.strategy-order-people').textContent = strategyOrderPeople(summary);
  dock.querySelector('.strategy-order-people').classList.toggle('is-blocked', !!summary.count && !!summary.reason);
  dock.querySelector('[data-action="submit-order"]').disabled = !!summary.reason;
  if (pending.type==='transport') dock.querySelector('.convoy-brief').textContent=convoyBrief(ui.game,pending);
  if (summary.recruit) {
    const instruction=app.querySelector('.strategy-order-instructions strong');
    if(instruction) instruction.textContent=recruitInstruction(pending);
    dock.querySelector('.strategy-order-summary strong').textContent='已选 '+summary.count+' 将';
    dock.querySelector('.recruit-capacity').innerHTML = recruitCapacityContent(summary.recruit);
    app.querySelectorAll('[data-action="recruit-amount"]').forEach(button => {
      const selected = Number(button.dataset.amount) === pending.recruitTotal;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }
}

function recruitPicker(city, count, amount) {
  const { quota, perOfficer, officers, funds, max } = recruitLimits(city, count);
  const presets = [...new Set([100, 500, 1000, perOfficer, max].filter(n => n >= 10 && n <= max))].sort((a,b) => a-b);
  const reasons = [];
  if (max === funds) reasons.push(funds ? '本城金钱' : '金币不足，征兵至少需要 1 金');
  if (max === quota.remaining) reasons.push(quota.remaining ? `月兵额（${quota.reason}）` : '本月兵额已尽');
  if (max === officers) {
    if (!count) reasons.push('无可接令武将');
    if (!perOfficer) reasons.push('民忠不足');
    if (max) reasons.push('民忠与可用武将数');
  }
  const cause = max === quota.remaining && reasons.length === 1
    ? `本月兵额受${quota.reason}限制` : `受${reasons.join('、')}限制`;
  const hint = max ? `${cause}，最多征 ${fmt(max)} 兵` : reasons.join('；');
  const detail = max > perOfficer ? `单将最多 ${fmt(perOfficer)} 兵`
    : max && count > 1 ? '1 将即可征满，点其他武将换人' : '';
  return `<div class="recruit-amount strategy-recruit">
    <label>
      <span class="recruit-totals"><span>征兵总数 <strong data-recruit-value>${fmt(amount)} 人</strong></span><span>本城金钱 <strong>${fmt(city.money)} 金</strong></span></span>
      <input data-recruit-input type="range" min="${max >= 10 ? 10 : 0}" max="${max}" step="10" value="${amount}" aria-label="本次征兵总数" aria-describedby="recruit-limits" ${max < 10 ? 'disabled' : ''}>
    </label>
    <small id="recruit-limits">本月可募 ${fmt(quota.remaining)} 兵 · 每 10 兵 1 金<br>
      <b class="recruit-limit">${hint}</b>${detail ? `<br>${detail}` : ''}</small>
    ${presets.length ? `<div>${presets.map(value => `<button data-action="recruit-amount" data-amount="${value}" aria-pressed="${amount === value}" class="${amount === value ? 'selected' : ''}">${value === max ? `最多 ${fmt(value)}` : fmt(value)}</button>`).join('')}</div>` : ''}
  </div>`;
}

function orderPicker(game) {
  const pending = ui.pendingOrder;
  if (!pending) return '';
  const { type, cityId, targetId, targetName } = pending;
  const city = game.city(cityId);
  const { ranked, hint } = rankOfficerOrder(game, pending);
  if (type === 'battle') return expeditionPicker(game, pending, city, ranked, `${hint} · 每将 ${game.rules.battle.stamina} 体力`);

  const destination = ['transport', 'move', 'scout'].includes(type) ? game.city(targetId)?.name
    : type === 'surrender' ? city.generals.find(person => person.id === targetId)?.name : targetName || '';
  const summary = strategyOrderSummary(game, pending);
  const shortage=type==='induce' && induceBalance(game,pending.targetOwner).reason;
  return `<div class="order-overlay strategy-order-overlay"><section class="order-dialog strategy-order-sheet" data-order-type="${safe(type)}" role="dialog" aria-modal="true" aria-labelledby="order-title">
    <header class="order-dialog-head task-head">
      ${taskBar(reportTypeLabel(type),null,null,'','order-title')}
      ${destination ? taskBanner(city.name+' → '+destination,'选择执行武将') : `<div class="task-subtitle">${safe(city.name)} · 待命 ${game.availableCount(city.id)} 将</div>`}
    </header>
    <div class="strategy-order-scroll">
      ${type==='surrender' && game.state.ruleset==='baye2'?parleyText(game,city.generals.find(p=>p.id===targetId)):''}
      ${edictDevelopment(game, city, pending, summary.reason)}
      ${['search','investigate'].includes(type)?discoveryPanel(game,city,pending):''}
      ${type === 'recruit' ? recruitPicker(city, ranked.filter(item=>item.available).length, pending.recruitTotal) : ''}
      ${orderPeople(game, ranked, pending, hint === '按实际智力' ? '按智力从高到低' : hint)}
    </div>
    <footer class="strategy-order-dock">
      <div class="strategy-order-summary" aria-live="polite"><div><strong>已选 ${summary.count} 将</strong><span class="strategy-order-amount">${safe(summary.cost)}</span></div>
        ${summary.balance == null ? '' : summary.reserve > city.money
          ? `<span class="edict-balance is-blocked">金币不足，须备 ${fmt(summary.reserve)} 金，还差 ${fmt(summary.reserve-city.money)} 金</span>`
          : `<span class="edict-balance">${summary.executing<summary.count?'到上限即停 · ':''}${summary.capped ? '至少余' : '剩余'} ${fmt(summary.balance)} 金</span>`}
        <p class="strategy-order-people${summary.count && summary.reason && summary.balance == null ? ' is-blocked' : ''}">${safe(strategyOrderPeople(summary))}</p>
        ${shortage?`<p class="is-blocked">${safe(shortage)}${game.state.ruleset==='baye2'?'':'。月末仍未达标将失败。'}</p>`:''}
        ${type==='transport'?`<div class="convoy-brief">${convoyBrief(game,pending)}</div>`:''}
        ${summary.recruit ? `<section class="recruit-capacity" aria-label="本城补兵预估">${recruitCapacityContent(summary.recruit)}</section>` : ''}
      </div>
      <div class="strategy-sheet-actions task-actions">
        ${taskReturn('cancel-order',pages.label)}
        <button class="button campaign-touch primary" data-action="submit-order" ${summary.reason ? 'disabled' : ''}>${orderConfirmation(pending)}</button></div>
    </footer>
  </section></div>`;
}

function raidReview(game){
  const {cityId,selectedIds}=ui.pendingOrder;
  const city=game.city(cityId);
  const list=selectedIds.map(id=>game.generals(cityId).find(g=>g.id===id)?.name);
  const body=`<section class="cp-danger">
    <strong>${safe(city.name)} · ${selectedIds.length} 次掠夺</strong>
    <p>${safe(list.join('、'))}</p>
    <p>月末逐次获得金粮，每次都会使民忠、农业、商业各减半。重复掠夺会连续减半。下令后不可撤回。</p>
    <p>当前民忠 ${city.loyalty} · 农业 ${fmt(city.farming)} · 商业 ${fmt(city.commerce)}</p>
  </section>`;
  return commandSheet(city,'掠夺本城',body,{group:'raid-review',backAction:'cancel-raid',backLabel:'返回修改',
    primary:btn('确认掠夺本城','confirm-raid','primary')});
}

function scoutReportDialog(game, report, target, intel) {
  const origin = game.city(report.cityId);
  const scout = origin?.generals.find(person => person.id === report.personId) || { name: report.personName, armsType: '步兵' };
  const opening = scout.name === game.player ? '我已探明，' : '主公，';
  const place = !intel.owner ? `${target.name}眼下无主`
    : !intel.governor ? `${target.name}归${intel.owner}所辖，太守之位暂缺`
    : intel.governor === intel.owner ? `${intel.owner}亲自坐镇${target.name}`
    : `${intel.owner}派${intel.governor}镇守${target.name}`;
  const count = value => `<b>${fmt(value)}</b>`;
  const troops = !intel.totalTroops ? '城中未见守军'
    : intel.troops === intel.totalTroops ? `城中 ${count(intel.totalTroops)} 兵全是后备兵`
    : `城中共有 ${count(intel.totalTroops)} 兵${intel.troops ? `，其中后备兵 ${count(intel.troops)} 人` : '，并无后备兵'}`;
  const stocks = intel.food ? `粮草尚有 ${count(intel.food)}` : '粮仓已空';
  const details = [['金钱', intel.money], ['农业', intel.farming], ['商业', intel.commerce],
    ['人口', intel.population], ['民忠', intel.loyalty], ['防灾', intel.disaster]];
  const roster = intel.defenders.map(person => officerRow(game, person, { scouted: true })).join('');
  return `<dialog class="dispatch-report scout-report" aria-label="${safe(target.name)}侦察回报" aria-describedby="scout-dialogue">
    <div class="dispatch-report-body" tabindex="0" autofocus role="region" aria-label="侦察详情">
      <figure class="scout-scene">
        ${generalPortrait(scout)}
        <figcaption>${safe(scout.name)}<small>${origin ? safe(origin.name) + ' · ' : ''}${intel.year} 年 ${intel.month} 月</small></figcaption>
      </figure>
      <blockquote id="scout-dialogue">「${safe(opening + place)}。${troops}。${stocks}。」</blockquote>
      <details class="scout-intel">
        <summary><span>侦察详情</span><small>${roster ? `驻将 ${intel.defenders.length} 人` : '侦察时无驻将'}</small></summary>
        <dl class="scout-ledger" aria-label="城内物资与城政">
          ${details.map(([label, value]) => `<div><dt>${label}</dt><dd>${fmt(value)}</dd></div>`).join('')}
        </dl>
        ${officerRoster(roster, '驻城武将', { hint: '按侦察时名单' })}
      </details>
    </div>
    <footer class="dispatch-report-footer"><button class="button primary" type="button" data-action="close-report">返回地图</button></footer>
  </dialog>`;
}

const dispatchAmount = (value, unit) => `<strong>${fmt(value)}</strong><small>${unit}</small>`;

function battleReportDialog(game, { title, cityId, battle, retreated, won }) {
  const cityName = game.city(cityId)?.name || '战场';
  const outcome = retreated ? 'retreat' : won ? 'victory' : 'defeat';
  const headline = retreated ? `撤离${cityName}` : battle?.mode === 'defend'
    ? won ? `守住${cityName}` : `${cityName}失守`
    : won ? `攻占${cityName}` : title;
  const context = won && !retreated ? title : cityName;
  const summary = [
    battle?.attackSourceIds?.length > 1 ? `${battle.attackSourceIds.map(id => game.city(id)?.name).join('、')}合攻` : '',
    Number.isFinite(battle?.round) ? `${fmt(battle.round)} 回合` : '',
    battle?.reason || (!battle ? game.state.messages[0] : '')
  ].filter(Boolean).join(' · ');
  const supplyCity = game.city(battle?.supplyCityId ?? cityId);
  const supplyName = supplyCity?.name || cityName;
  const hostileSupplies = !!supplyCity?.owner && supplyCity.owner !== game.player;
  const stores = [['粮', battle?.foodSettled], ['金', battle?.moneySettled]].filter(([, amount]) => Number.isFinite(amount));
  const foodDetails = [['我军耗粮', battle?.foodUsed], ['我军余粮', battle?.playerFoodRemaining],
    ['敌军余粮', battle?.enemyFoodRemaining]].filter(([, amount]) => Number.isFinite(amount));
  const losses = [['我军', battle?.playerLoss, 'player'], ['敌军', battle?.enemyLoss, 'enemy']];
  const maxLoss = Math.max(1, ...losses.map(([, count]) => Number.isFinite(count) ? count : 0));
  const escaped = battle?.escaped ?? [], captured = battle?.captured ?? [], fallen = battle?.fallen ?? [];
  const fateTitle = (battle?.losingSide ?? (won ? 'enemy' : 'player')) === 'player' ? '我方武将去向' : '敌将去向';
  const hasFates = battle?.losingSide || Array.isArray(battle?.escaped) || Array.isArray(battle?.captured) || Array.isArray(battle?.fallen);

  return `<dialog class="dispatch-report battle-dispatch" data-outcome="${outcome}" aria-labelledby="battle-dispatch-title">
    <header class="dispatch-report-hero">
      <small>${game.state.year} 年 ${game.state.month} 月 · ${safe(context)}</small>
      <h2 id="battle-dispatch-title" tabindex="-1" autofocus>${safe(headline)}</h2>
      ${summary ? `<p>${safe(summary)}</p>` : ''}
    </header>
    <div class="dispatch-report-body battle-dispatch-body">
      ${alliedOutcome(game,battle)}
      ${combatReview(battle,safe)}${battleGrowth(battle,safe)}
      ${battle?.newStories?.length ? `<h3>同袍故事</h3>${memoryButtons(battle.newStories)}` : ""}
      ${losses.some(([, count]) => Number.isFinite(count)) ? `<section class="battle-dispatch-section" aria-labelledby="battle-dispatch-losses">
        <h3 id="battle-dispatch-losses">兵力损失</h3>
        <dl class="battle-dispatch-losses">${losses.map(([label, count, side]) => `<div data-side="${side}"><dt>${label}</dt>
          <dd>${Number.isFinite(count) ? `${dispatchAmount(count, '兵')}<span class="battle-dispatch-loss-bar" aria-hidden="true"><i style="--loss:${Math.max(0, count) * 100 / maxLoss}%"></i></span>` : '—'}</dd>
        </div>`).join('')}</dl>
      </section>` : ''}
      ${battle?.wounded?.length ? `<section class="battle-dispatch-section">
        <h3>伤兵安置</h3>
        ${battle.wounded.map(w=>`<p>${safe(game.city(w.cityId)?.name)}收治 ${fmt(w.count)} 人${w.extra?'（本地救治多收 '+fmt(w.extra)+' 人）':''}，下月起分 ${w.duration} 个月归队。</p>`).join('')}
      </section>` : ''}
      ${stores.length ? `<section class="battle-dispatch-section battle-dispatch-stores" ${hostileSupplies ? 'data-hostile' : ''} aria-labelledby="battle-dispatch-stores">
        <div class="battle-dispatch-section-head"><h3 id="battle-dispatch-stores">${hostileSupplies ? '归入敌城' : `${safe(supplyName)}入库`}</h3>${hostileSupplies ? `<span>${safe(supplyName)}</span>` : ''}</div>
        <div class="battle-dispatch-stock">${stores.map(([unit, value]) => `<span>${dispatchAmount(value, unit)}</span>`).join('')}</div>
      </section>` : ''}
      ${hasFates ? `<section class="battle-dispatch-section" aria-labelledby="battle-dispatch-fates">
        <h3 id="battle-dispatch-fates">${fateTitle}</h3>
        <dl class="battle-dispatch-fates"><div class="battle-dispatch-captured"><dt>被俘</dt><dd>${dispatchAmount(captured.length, '名')}</dd></div>
          <div><dt>逃脱</dt><dd>${dispatchAmount(escaped.length, '名')}</dd></div><div><dt>战死</dt><dd>${dispatchAmount(fallen.length, '名')}</dd></div>
        </dl>
      </section>` : ''}
      ${foodDetails.length ? `<details class="battle-dispatch-details"><summary>粮草明细</summary>
        <dl>${foodDetails.map(([label, value]) => `<div><dt>${label}</dt><dd>${fmt(value)} 粮</dd></div>`).join('')}</dl>
      </details>` : ''}
      ${retreated && escaped.length ? `<details class="battle-dispatch-details"><summary>撤军去向</summary>
        <dl>${escaped.map(({ name, cityId }) => `<div><dt>${safe(name)}</dt><dd>${safe(game.city(cityId)?.name || '去向不明')}</dd></div>`).join('')}</dl>
      </details>` : ''}
    </div>
    ${game.state.practice ? orderDispatchFooter('menu','演练结束 · 返回首页') : orderDispatchFooter('close-report', '返回地图')}
  </dialog>`;
}

function reportDialog(game) {
  if (!ui.report) return '';
  if (ui.report.kind === 'battle') {
    const { battle, cityId, retreated } = ui.report;
    if (!retreated && battle?.cityId === cityId && (battle?.mode === 'attack' || battle?.mode === 'defend')) {
      return siegeReportDialog(game, ui.report);
    }
    return battleReportDialog(game, ui.report);
  }
  const [report] = ui.report.items;
  if (report?.type === 'scout' && report.targetId != null) {
    const target = game.city(report.targetId);
    const intel = target && game.cityIntel(target);
    if (intel) return scoutReportDialog(game, report, target, intel);
  }
  return monthAudienceDialog();
}

function alliedOutcome(game,battle) {
  if (!Array.isArray(battle?.contingents) || battle.contingents.length!==2) return '';
  const [lead,ally]=battle.contingents;
  const sent=battle.contingents.map(c=>safe(c?.ruler)+'从'+safe(game.city(c?.cityId)?.name)+'携粮 '+fmt(c?.food)+
    (Number.isFinite(c?.losses)?'、折兵 '+fmt(c.losses):'')).join('。');
  const home=battle.returned;
  const verdict=home ? safe(lead?.ruler)+'得城，'+safe(ally?.ruler)+'军携 '+fmt(home.food)+' 粮、'+fmt(home.money)+
    ' 金归'+safe(game.city(home.cityId)?.name)+'。' : '合围未克，余资归守军。';
  return `<p>${sent}。${verdict}</p>`;
}

function siegeReportDialog(game, { battle, title, won }) {
  const city = game.city(battle.cityId);
  const transfer=game.state.ruleset==='baye2' && !game.state.practice &&
    ((battle.mode==='attack' && won) || (battle.mode==='defend' && !won)) && citySpecialty(city);
  const outcome = city && (battle.mode === 'defend' ? (won ? `守住${city.name}` : '') : `${city.name}${won ? '易主' : '未攻下'}`);
  const summary = [battle.reason, outcome].filter(Boolean).join('，');
  return `<dialog class="dispatch-report siege-dispatch${won ? '' : ' siege-dispatch-loss'}" aria-labelledby="siege-report-title">
    <header class="siege-report-heading">
      <p class="siege-report-location">${safe(city?.name || '战场城池')} · 第 ${fmt(battle.round)} 回合</p>
      <h2 id="siege-report-title" tabindex="-1" autofocus>${safe(title)}</h2>
      <p class="siege-report-reason">${safe(summary)}</p>
    </header>
    <div class="dispatch-report-body siege-report-body">
      ${alliedOutcome(game,battle)}
      ${transfer?`<section class="battle-dispatch-section"><h3>${won?'取得':'失去'}城略 · ${transfer.title}</h3>
        <p>${transfer.benefits.join('。')}。</p></section>`:''}
      ${battle.newStories?.length ? `<h3>同袍故事</h3>${memoryButtons(battle.newStories)}` : ""}
      ${battle.wounded?.filter(w=>w.extra).map(w=>`<p>${safe(game.city(w.cityId)?.name)}救治伤兵 ${fmt(w.count)} 人，药圃多收 ${fmt(w.extra)} 人。</p>`).join('')||''}
      ${battle.newHonors?.length?`<h3>新获荣誉</h3>${battle.newHonors.map(h=>`<p>${safe(h.name)}　${safe(h.titles.join("、"))}</p>`).join("")}`:""}
      <h3>兵力损失</h3>
      <dl class="siege-report-losses">
        <div><dt>我军</dt><dd><strong>${fmt(battle.playerLoss)}</strong><small>兵</small></dd></div>
        <div><dt>敌军</dt><dd><strong>${fmt(battle.enemyLoss)}</strong><small>兵</small></dd></div>
      </dl>
      <div class="siege-report-details">${combatReview(battle,safe)}${battleGrowth(battle,safe)}${siegeOfficerDetails(battle, won)}${siegeSupplyDetails(game, battle)}</div>
    </div>
    ${game.state.practice ? orderDispatchFooter('menu','演练结束 · 返回首页') : orderDispatchFooter('close-report', '继续')}
  </dialog>`;
}

function siegeOfficerDetails(battle, won) {
  const outcomes = [
    ['逃脱', (battle.escaped || []).map(person => person.name)],
    ['被俘', battle.captured || []],
    ['战死', battle.fallen || []]
  ];
  const counts = outcomes.filter(([, names]) => names.length).map(([label, names]) => `${label} ${fmt(names.length)}`).join(' · ');
  return `<details class="siege-report-officers">
    <summary><span>${won ? '敌军武将' : '我军武将'}</span>${counts ? `<small>${counts}</small>` : ''}<i aria-hidden="true"></i></summary>
    <dl>${outcomes.map(([label, names]) => `<div><dt>${label}</dt><dd>${names.length ? safe(names.join('、')) : '无'}</dd></div>`).join('')}</dl>
  </details>`;
}

function siegeSupplyDetails(game, battle) {
  if (battle.foodSettled == null) return '';
  const destination = game.city(battle.supplyCityId)?.name || '战场城池';
  const settled = `${fmt(battle.foodDeposited ?? battle.foodSettled)} 粮 · ${fmt(battle.moneySettled)} 金`;
  return `<details class="siege-report-supplies">
    <summary><span>粮草与金钱</span><small>入城 ${settled}</small><i aria-hidden="true"></i></summary>
    <dl>
      ${battle.foodUsed == null ? '' : `<div><dt>我军耗粮</dt><dd>${fmt(battle.foodUsed)} 粮</dd></div>`}
      ${battle.playerFoodRemaining == null || battle.enemyFoodRemaining == null ? '' : `<div><dt>我军 / 敌军余粮</dt><dd>${fmt(battle.playerFoodRemaining)} / ${fmt(battle.enemyFoodRemaining)} 粮</dd></div>`}
      <div><dt>战场归入${safe(destination)}</dt><dd>${settled}</dd></div>
    </dl>
  </details>`;
}

const reportTypeLabel = type => orderName(type, ORDER_RULES[type]?.label);

function orderDispatchFooter(action, label) {
  return `<footer class="dispatch-report-footer order-dispatch-footer"><button class="button primary" type="button" data-action="${action}">${label}</button></footer>`;
}

function reportIndex(game, report, index) {
  const place = game.city(report.cityId)?.name;
  const action = report.type === '道具' && report.resultDetail?.label
    ? report.resultDetail.label.replace(/^已/, '') : reportTypeLabel(report.type);
  const title = [report.personName, action].filter(Boolean).join(' · ');
  const date = `${report.year} 年 ${report.month} 月`;
  return `<li><button data-action="read-order" data-id="${index}">
    <span>${safe(title)}</span><small>${safe([date,place].filter(Boolean).join('　'))}</small>
  </button></li>`;
}

function worldReportDialog(game) {
  return ui.worldReport && !ui.report && !ui.pendingItem?.fromWorldReport && !game.state.succession ? monthAudienceDialog() : '';
}

function closeWorldReport() {
  if (!ui.worldReportFromHistory) {
    if (!ui.game.city(ui.cityId))
      ui.cityId = preferredCommandCity(ui.game, ui.cityId)?.id ?? ui.cityId;
    ui.commandMenu = null;
    ui.mapPanel = null;
  } else pages.back();
  ui.worldReport = null;
  ui.worldReportFromHistory = false;
}


function successionDialog(game) {
  if (!game.state.succession || ui.report) return '';
  const candidates = game.successionCandidates();
  const rows = candidates.map((person, index) => {
    const city = game.city(person.cityId);
    const heading = city && person.cityId !== candidates[index - 1]?.cityId
      ? `<div class="order-rank-heading" role="heading" aria-level="3">${safe(city.name)}</div>` : '';
    return heading + officerRow(game, person, { action: 'choose-successor', detail: city?.name });
  }).join('');
  return `<div class="report-overlay"><div class="report-dialog" role="dialog" aria-modal="true" aria-labelledby="succession-title">
    <h2 id="succession-title">拥立新君</h2>
    <p>${safe(game.state.succession)}已失去君位，请从在职武将中选择继任者。</p>
    ${officerRoster(rows, '继任武将', { classes: 'succession-officer-list', hint: '按城池分组 · 沿用本城名单' })}
  </div></div>`;
}

function enterQueuedBattle() {
  Object.assign(ui, { worldReport: null, screen: 'battle', unitId: null, battleInspectId: null, battleInspectTile: null, battleMode: 'move', battlePreview: null,
    battleViewport: null, battleFocus: null, battleFocusSourceId: null, battleSkillId: null, battleMoreOpen: false, battleLogOpen: false,
    battleOverviewOpen: false, battleTerrainOpen: false, battleSkillInfoId: null, retreatConfirm: false });
  battleLoading = !ui.game.battle.deployment;
  if (battleLoading) unavailableBattleFigureSheets.clear();
  return battleLoading;
}

function continueAfterReports() {
  if (ui.game.state.succession) return;
  const world = ui.game.finishPendingMonth() || ui.pendingSiegeWorldReport;
  if (ui.game.battle) return enterQueuedBattle();
  if (world) {
    ui.worldReport = world;
    ui.pendingSiegeWorldReport = null;
  }
}

function showBattleReport(targetId, retreated = false) {
  stopAutoBattle();
  const target = ui.game.city(targetId);
  const battle = ui.game.state.lastBattleReport;
  retreated ||= !!battle?.retreated;
  const ownsCity = target?.owner === ui.game.player;
  if (!retreated && ownsCity) ui.cityId = targetId;
  const won = battle ? battle.winner === 'player' : ownsCity;
  const title = retreated ? '撤军回报' : battle?.mode === 'defend'
    ? won ? '守城捷报' : `${target?.name || '城池'}失守`
    : won ? '攻城捷报' : '攻城失利';
  ui.report = { kind: 'battle', title, cityId: targetId, battle, retreated, won };
}

function distributionCapacity(game, pending) {
  const city = game.city(pending.cityId);
  const general = city.generals.find(person => person.id === pending.personId);
  return { city, general, max: Math.min(game.maxTroops(general), city.troops + general.troops) };
}

const distributionReview = (city, general, amount) => `带兵 ${fmt(general.troops)} → ${fmt(amount)} · 后备兵剩余 ${fmt(city.troops + general.troops - amount)}`;

function updateDistributionInput(input, commit = false) {
  const pending = ui.pendingDistribution;
  const { city, general, max } = distributionCapacity(ui.game, pending);
  const requested = Number(input.value);
  pending.amount = Math.min(max, Math.max(0, Number.isFinite(requested) ? Math.floor(requested) : general.troops));
  if (commit) input.value = String(pending.amount);
  app.querySelector('.strategy-distribution-summary').textContent = distributionReview(city, general, pending.amount);
  app.querySelector('[data-distribution-value]').textContent = `${fmt(pending.amount)} 人`;
}

function distributionDialog(game) {
  const pending = ui.pendingDistribution;
  if (!pending) return '';
  const { city, general, max } = distributionCapacity(game, pending);
  return `<div class="command-overlay strategy-distribution-overlay"><section class="command-dialog distribution-dialog strategy-command-sheet" role="dialog" aria-modal="true" aria-labelledby="distribution-title">
    <header class="command-head">
      <div><h2 id="distribution-title">分配兵力</h2><small>${safe(city.name)} · ${safe(general.name)}</small></div>
      <button data-action="cancel-distribution" aria-label="关闭分兵面板">×</button>
    </header>
    <div class="command-body strategy-distribution-body">
      <p>城中现有后备兵 ${fmt(city.troops)}，最多可给${safe(general.name)}分配 ${fmt(max)} 兵。不消耗本月行动。</p>
      <label>目标带兵 <strong data-distribution-value>${fmt(pending.amount)} 人</strong><input data-distribution-input type="range" min="0" max="${max}" step="1" value="${pending.amount}" aria-label="目标带兵人数"></label>
      <div class="distribution-presets"><button data-action="distribution-amount" data-amount="0">全部归还</button><button data-action="distribution-amount" data-amount="${max}">最多 ${fmt(max)}</button></div>
    </div>
    <footer class="strategy-command-dock"><p class="strategy-distribution-summary" aria-live="polite">${distributionReview(city, general, pending.amount)}</p>
      <div class="strategy-sheet-actions has-single-action">${btn('确认分配', 'save-distribution', 'primary')}</div>
    </footer>
  </section></div>`;
}

function retreatDialog(game) {
  const battle = game.battle;
  if (!ui.retreatConfirm || !battle) return '';
  const city = game.city(battle.toId);
  const supplies = [
    battle.supplies.player > 0 && `${fmt(battle.supplies.player)} 粮`,
    battle.money?.player > 0 && `${fmt(battle.money.player)} 金`
  ].filter(Boolean).join('、');
  return `<div class="report-overlay"><div class="report-dialog retreat-dialog" role="dialog" aria-modal="true" aria-labelledby="retreat-title">
    <h2 id="retreat-title">确认全军撤退？</h2>
    <ul>
      <li>${battle.mode === 'defend' ? `撤退会放弃${safe(city.name)}，城池归敌军。` : `撤退将终止进攻${safe(city.name)}，按战败结算。`}</li>
      <li>武将按智力判定能否逃脱，可能被俘。逃脱者带着余兵撤往己方城池。</li>
      ${supplies ? `<li>剩余 ${supplies}留给敌军。</li>` : ''}
    </ul>
    <div class="order-dialog-actions">${btn('继续战斗', 'cancel-retreat', 'primary')}${btn('确认撤退', 'confirm-retreat', 'quiet')}</div>
  </div></div>`;
}

function saveManager({ battleOnly = false } = {}) {
  if (!ui.saveMenu) return '';
  const fromTitle = ui.screen === 'menu';
  const slots = listSlots();
  const confirmation = ui.saveConfirm;
  const preview = ui.importPreview;
  const title = battleOnly ? '保存战局' : '存档与读档';
  const slotCards = slots.map(({ slot, save, error }) => {
    const occupied = save || error;
    const status = error ? '无法读取' : save?.legacy ? '旧版存档' : save?.savedAt ? new Date(save.savedAt).toLocaleString('zh-CN') : '空位';
    const battle = save?.state.battle;
    const battleDetails = battleOnly && battle?.map?.name ? ` · ${safe(battle.map.name)} · 第 ${safe(battle.turn)} 天` : '';
    const details = save ? `${safe(save.state.player)} · <b class="df-save">${difficultyOf(save.state).name}</b> · ${safe(NAMES[save.state.scenarioId] || '历史剧本')} · ${save.state.year} 年 ${save.state.month} 月${battleDetails}`
      : error ? safe(error) : '还没有战局';
    const actions = [];
    if (ui.game && ['game', 'battle'].includes(ui.screen)) actions.push(btn(occupied ? '覆盖保存' : '保存到此', 'save-slot', 'save-action'));
    if (!battleOnly) {
      if (save) actions.push(btn(fromTitle ? '继续' : '读取', 'load-slot', 'save-action'), btn('导出', 'export-slot', 'save-action'));
      actions.push(btn(fromTitle ? '导入' : '导入到此', 'import-slot', 'save-action'));
    }
    return `<section class="save-slot"><div class="save-slot-top"><strong>存档 ${slot}</strong><small>${status}</small></div>
      <div class="save-slot-info">${details}</div>
      <div class="save-slot-actions" data-slot="${slot}">${actions.join('')}</div>
    </section>`;
  });
  return `<div class="save-overlay${fromTitle ? ' campaign-save-overlay' : ''}"><div class="save-dialog${battleOnly ? ' battle-save-dialog' : ''}" role="dialog" aria-modal="true" aria-labelledby="save-title">
    <div class="save-heading"><div>${!battleOnly && !fromTitle ? '<span class="eyebrow">战局档案</span>' : ''}<h2 id="save-title">${title}</h2></div><button data-action="close-saves" aria-label="关闭存档面板">×</button></div>
    ${battleOnly ? '' : `<p>${fromTitle ? '存档保存在当前浏览器。' : '存档保存在当前浏览器。导出 JSON 文件后，可在其他浏览器导入。'}</p>`}
    ${ui.toast ? `<div class="save-message" role="status">${safe(ui.toast)}</div>` : ''}
    <div class="save-slot-list">${slotCards.join('')}${battleOnly?'':recoveryRows(checkpointHistory({preview:true}),safe)}${fromTitle?backupTools:''}</div>
    ${confirmation ? `<div class="save-decision"><strong>${confirmation.mode === 'save' ? `覆盖存档 ${confirmation.slot}？` : confirmation.mode==='recover'?'恢复这份自动档？':`读取存档 ${confirmation.slot}？`}</strong><p>${confirmation.mode === 'save' ? '此位置原有战局会被替换。' : '当前尚未保存的进度会丢失。'}</p><div>${btn('取消', 'cancel-save-confirm', 'quiet')}${btn(confirmation.mode==='save'?'确认覆盖':confirmation.mode==='recover'?'确认恢复':'确认读档', 'confirm-save-action', 'primary')}</div></div>` : ''}
    ${preview ? `<div class="save-decision"><strong>导入到存档 ${preview.slot}</strong><p>${safe(preview.state.player)} · ${difficultyOf(preview.state).name} · ${preview.state.year} 年 ${preview.state.month} 月。${slots[preview.slot - 1].save || slots[preview.slot - 1].error ? '此位置原有战局会被替换。' : ''}</p><div>${btn('取消', 'cancel-import', 'quiet')}${btn('确认导入', 'confirm-import', 'primary')}</div></div>` : ''}
    ${battleOnly ? '' : '<input class="save-file-input" type="file" accept=".json,application/json" aria-label="选择存档文件">'}
  </div></div>`;
}

function commandSheet(city, title, body, { group, backAction, backLabel, primary = '', subtitle, tabs='', extra='', listKey, tool='', banner='', summary='' }) {
  listKey ||= group === 'diplomacy-targets' ? group + '-' + ui.diplomacyAction
    : group === 'general' ? `general-${ui.generalId}`
    : group === 'general-skill' ? `general-skill-${ui.generalId}-${ui.generalSkillId}` : group;
  return `<div class="command-overlay strategy-command-overlay"><section class="command-dialog strategy-command-sheet${tabs?' cp-tabbed':''}" data-command-group="${safe(group)}" role="dialog" aria-modal="true" aria-labelledby="command-title">
    <header class="command-head task-head">
      ${taskBar(title,null,null,extra ? changeCity : tool)}
      ${banner || (extra ? taskBanner(city.name,subtitle,extra) : `<div class="task-subtitle">${safe(subtitle ?? (city.name+' · '+(city.owner || '无主')))}</div>`)}
    </header>${tabs}
    <div class="command-body" data-command-menu="${city.id}-${safe(listKey)}">${body}</div>
    <footer class="strategy-command-dock">${summary}<div class="strategy-sheet-actions task-actions">
      ${taskReturn(backAction,backLabel)}${primary}
    </div></footer>
  </section></div>`;
}

const PERSONNEL_ACTION_NAMES = { treat: '宴请', give: '赏赐', confiscate: '没收' };
const DISPOSAL_ACTIONS = {
  execute: { label: '处斩', detail: '仅限本城俘虏', empty: '无可处斩俘虏', consequence: '武将永久离开，装备归入本城道具库。此操作无法撤销。' },
  banish: { label: '流放', detail: '本城俘虏、未接令的己方武将（君主除外）', empty: '无可流放武将', consequence: '武将成为在野人物，随机前往其他城池。原带兵力归还本城后备兵。' }
};

function disposalPicker(game, city, kind, selectedIds) {
  const { label, empty } = DISPOSAL_ACTIONS[kind];
  const targets = sortGenerals(game, game.disposalTargets(city.id, kind));
  const count = targets.filter(person => selectedIds.includes(person.id)).length;
  const row = person => officerRow(game, person, { action: 'choose-disposal', selected: selectedIds.includes(person.id) });
  const groups = kind === 'banish' ? [
    { label: '俘虏', people: targets.filter(person => person.status === 'captive') },
    { label: '我方武将', people: targets.filter(person => person.status !== 'captive') }
  ] : [{ label: '', people: targets }];
  const rows = groups.filter(({ people }) => people.length).map(({ label, people }) =>
    `${label ? `<div class="order-rank-heading" role="heading" aria-level="3">${label} ${people.length} 人</div>` : ''}${people.map(row).join('')}`
  ).join('');
  const hint = kind === 'banish' ? '俘虏在前 · 组内按综合分' : COMBAT_ORDER_HINT;
  const body = officerRoster(rows, `选择要${label}的武将`, { classes: 'order-person-list', hint }) || `<p class="command-empty">${empty}</p>`;
  return commandSheet(city, label + ' · 选武将', body, {
    group: kind, backAction: 'command-back', backLabel: pages.label,
    primary: btn(count ? `核对${label}（${count} 人）` : '请选择武将', 'review-dispose', 'primary', !count)
  });
}

function disposalReviewDialog(game, city, { kind, personIds }) {
  const { label, consequence } = DISPOSAL_ACTIONS[kind];
  const selected = new Set(personIds);
  const targets = game.disposalTargets(city.id, kind).filter(person => selected.has(person.id));
  const reason = targets.length === 0 || targets.length !== selected.size ? '有武将已不可操作，请返回重选。'
    : kind === 'banish' ? game.banishmentReason(targets) : '';
  const canConfirm = !reason;
  const body = canConfirm ? `<div class="strategy-personnel-review">
    <strong>${label} ${targets.length} 名武将</strong>
    <ul class="disposal-review-names">${targets.map(person => `<li>${safe(person.name)}</li>`).join('')}</ul>
    <p>${consequence}</p>
    ${targets.filter(p=>p.equipment.length).map(p=>`<p>${safe(p.name)}${kind==='banish'?'随身带走':'留下'}　${safe(p.equipment.map(i=>i.name).join('、'))}</p>`).join('')}</div>` : `<p class="command-empty">${safe(reason)}</p>`;
  return commandSheet(city, `确认${label}`, body, {
    group: kind + '-review', backAction: 'cancel-personnel-review', backLabel: '返回修改',
    primary: btn(`确认${label}（${selected.size} 人）`, 'confirm-personnel-review', 'primary', !canConfirm)
  });
}

function treatBenefit(game, person) {
  const stamina = Math.min(100, person.stamina + 40);
  const loyalty = person.name === game.player ? person.loyalty : Math.min(100, person.loyalty + 1);
  return `体力 ${person.stamina} → ${stamina} · 忠诚 ${person.loyalty} → ${loyalty}`;
}

function treatPicker(game, city, selectedIds) {
  const ranked = game.generals(city.id)
    .map(general => {
      const reason = game.treatTargetReason(city, general);
      return { general, available: !reason, reason, detail: treatBenefit(game, general) };
    })
    .sort((a, b) => Number(b.available) - Number(a.available) ||
      Math.min(40, 100 - b.general.stamina) - Math.min(40, 100 - a.general.stamina) ||
      a.general.loyalty - b.general.loyalty || compareOfficerNames(a.general, b.general));
  const count = selectedIds.length;
  const body = ranked.length ? `<div class="strategy-order-instructions"><strong>每人 ${BANQUET_COST} 金</strong><span>本城 ${fmt(city.money)} 金</span></div>
    ${orderPeople(game, ranked, { selectedIds }, '可宴请优先 · 按可恢复体力', '可宴请', 'choose-treat', '不可宴请')}` : '<p class="command-empty">无可宴请武将</p>';
  return commandSheet(city, '宴请武将', body, {
    group: 'treat-people', backAction: 'command-back', backLabel: pages.label,
    primary: btn(count ? `核对宴请（${count} 人 · ${fmt(count * BANQUET_COST)} 金）` : '请选择武将', 'review-treat-batch', 'primary', !count)
  });
}

function giveItemReviewDialog(game, city, person, { itemId, replaceId }) {
  const item = city.items.find(candidate => candidate.id === itemId && candidate.found);
  const good = item && game.good(item.name);
  const replacements = game.equipmentReplacements(city, person, good);
  const replacement = replacements.find(old => old.id === replaceId);
  const changing = replacements.length > 0;
  const label = changing ? '确认换装' : '确认赏赐';
  const reason = !item ? '本城没有这件可赏赐的道具' : !game.itemTargets(city, 'give').includes(person)
    ? '请选择本城武将' : changing ? '' : game.itemUseError(person, good);
  let body;
  if (reason) {
    body = `<p class="command-empty">${safe(reason)}。请返回重选。</p>`;
  } else {
    const consumed = good.type === '使用';
    const effects = consumed
      ? [good.force && `武力 +${good.force}`, good.intelligence && `智力 +${good.intelligence}`,
          good.armyType && good.armyType !== person.armsType && `兵种 ${armyName(person.armsType)} → ${armyName(good.armyType)}`].filter(Boolean)
      : equipmentEffects(game, item.name);
    const loyalty = changing ? person.loyalty : game.loyaltyAfterItemGrant(city, person);
    const replaced = replacement && { ...person, equipment: person.equipment.map(old => old === replacement ? item : old) };
    const equipped = replaced || (!consumed && !changing && { ...person, equipment: [...person.equipment,item] });
    const comparison=equipped && game.state.ruleset==='baye2' && compareLoadouts(game,city,person,item)
      .find(p=>p.replace?.id===replacement?.id);
    const removedEffects = replacement ? equipmentEffects(game, replacement.name, { showBonuses: false }) : [];
    const changes = replaced && [
      ['武力', game.force(person), game.force(replaced)],
      ['智力', game.intelligence(person), game.intelligence(replaced)]
    ].filter(([,before,after]) => before !== after).map(([name,before,after]) => `${name} ${before} → ${after}`);
    body = `<div class="strategy-personnel-review give-item-review">
      <div class="give-item-review-row">
        ${generalPortrait(person)}
        <div class="give-item-review-name"><strong>${safe(person.name)}</strong>${armyLabel(person.armsType,armyTitle(person))}</div>
      </div>
      <div class="give-item-review-row give-item-review-item">
        <span class="give-item-review-icon" aria-hidden="true">${itemPicture(item.name) || officerItemIcon(consumed ? '道具' : officerItemType(game, item))}</span>
        <div>
          <div class="give-item-review-name"><strong>${safe(item.name)}</strong><span>${relicRank[item.name] || '道具'} · ${consumed ? '使用后消耗' : '装备'}</span></div>
          ${effects.length ? `<p>${safe(effects.join(' · '))}</p>` : ''}
          ${item.origin?`<p>得自${safe(item.origin)}</p>`:''}
          ${loyalty !== person.loyalty ? `<p>忠诚 <b>${person.loyalty} → ${loyalty}</b></p>` : ''}
        </div>
      </div>
      ${changing ? `<div class="realm-options pair" role="group" aria-label="选择退回府库的装备">
        ${replacements.map(old => `<button data-action="choose-equipment-replacement" data-id="${safe(old.id)}" aria-pressed="${old === replacement}">换下${safe(old.name)}</button>`).join('')}
      </div><p>${replacement ? safe([replacement.name + '退回' + city.name + '府库', ...changes].join(' · ')) : '请选择一件装备退回本城府库。'}</p>` : ''}
      ${comparison?`<p class="item-fit"><strong>配装参谋</strong>　${safe(comparison.reason)}${comparison.score<0?'。与现有搭配相比收益偏低。':''}</p>`:''}
      ${removedEffects.length ? `<p>移除${safe(replacement.name)}的战斗效果 · ${safe(removedEffects.join(' · '))}</p>` : ''}
      ${equipped && game.state.ruleset==='baye2'?equipmentBattleChanges(game,city,person,equipped):''}
      ${good.armyType?sealPreview(drillPreview(game,city,person,good.armyType),safe):''}
    </div>`;
  }
  return commandSheet(city, label, body, {
    group: 'personnel-review', backAction: 'cancel-personnel-review', backLabel: '返回修改',
    primary: btn(label, 'confirm-personnel-review', 'primary', !!reason || ((changing || replaceId != null) && !replacement))
  });
}

function personnelReviewDialog(game, city, review) {
  if (DISPOSAL_ACTIONS[review.kind]) return disposalReviewDialog(game, city, review);
  if (review.kind === 'treat-batch') {
    const selected = ui.disposalSelection.map(id => city.generals.find(person => person.id === id)).filter(Boolean);
    const cost = selected.length * BANQUET_COST;
    const valid = selected.length === ui.disposalSelection.length && selected.length > 0 &&
      city.money >= cost && selected.every(person => !game.treatTargetReason(city, person));
    const body = valid ? `<div class="strategy-personnel-review"><strong>宴请 ${selected.length} 名武将 · 支出 ${fmt(cost)} 金</strong>${selected.map(person => `<p>${safe(person.name)} · ${safe(treatBenefit(game, person))}</p>`).join('')}</div>` : '<p class="command-empty">金钱不足或武将已不可宴请，请返回调整。</p>';
    return commandSheet(city, selected.length > 1 ? '确认批量宴请' : '确认宴请', body, { group: 'treat-review', backAction: 'cancel-personnel-review', backLabel: '返回修改', primary: btn('确认宴请', 'confirm-treat-batch', 'primary', !valid) });
  }
  const person = city.generals.find(general => general.id === review.personId);
  if (review.kind === 'give') return giveItemReviewDialog(game, city, person, review);
  const label = PERSONNEL_ACTION_NAMES[review.kind];
  const confiscating = review.kind === 'confiscate';
  const item = confiscating ? person?.equipment.find(candidate => candidate.id === review.itemId) : null;
  const canConfirm = review.kind === 'treat' ? city.money >= 100 && !game.treatTargetReason(city, person)
    : !!item && city.owner === game.player && game.itemTargets(city, review.kind).includes(person) && !personOrderReason(game, city, person);
  let details = '';
  if (canConfirm && review.kind === 'treat') {
    const loyalty = person.name === game.player ? person.loyalty : Math.min(100, person.loyalty + 1);
    details = `支出 100 金。体力 ${person.stamina} → ${Math.min(100, person.stamina + 40)}，忠诚 ${person.loyalty} → ${loyalty}。`;
  } else if (canConfirm && confiscating) {
    const loyalty = person.name === game.player ? person.loyalty : Math.max(0, person.loyalty - 20);
    details = `装备归入城库，忠诚 ${person.loyalty} → ${loyalty}。`;
  }
  const body = canConfirm ? `<div class="strategy-personnel-review">
    <strong>${item ? itemPicture(item.name) : ''}${safe(person.name)}${person.status === 'captive' ? '（俘虏）' : ''}${item ? ` · ${safe(item.name)}` : ''}</strong><p>${safe(details)}</p></div>`
    : '<p class="command-empty">对象已不可用，请返回重选。</p>';
  return commandSheet(city, `确认${label}`, body, {
    group: 'personnel-review', backAction: 'cancel-personnel-review', backLabel: '返回修改',
    primary: btn(`确认${label}`, 'confirm-personnel-review', 'primary', !canConfirm)
  });
}

function knownDiplomacyTargets(game, type) {
  if(usesContacts(game,type))return knownContacts(game,isProtected).map(t=>{
    const person=type==='canvass'?projectedContact(game,t.person,t.cityId):t.person;
    const check=type==='alienate'?alienationReason:canvassReason;
    return {...t,person,reason:t.reason || check(game,person,t.owner)};
  });
  const enemies = game.cities.filter(city => city.owner && city.owner !== game.player && !isProtected(game,game.player,city.owner));
  if (type === 'induce') return [...new Set(enemies.map(city => city.owner))].map(owner => ({ owner }));
  return enemies.flatMap(city => {
    const intel = game.currentCityIntel(city);
    if (!intel) return [];
    return intel.defenders.filter(person => {
      if (type === 'counterespionage') return person.name === intel.governor && person.name !== city.owner;
      return type !== 'canvass' || person.name !== city.owner;
    }).map(person => ({ person, city, owner: city.owner }));
  });
}

function cityDevelopment(city) {
  return `<div class="command-stats">${meter('农业', city.farming, city.farmingLimit)}${meter('商业', city.commerce, city.commerceLimit)}${meter('人口', city.population, city.populationLimit)}${meter('民忠', city.loyalty, 100)}${meter('防灾', city.disaster, 100)}</div>`;
}

function diplomacyOfficerRoster(game, cityId, type, targets) {
  const officers = game.availableGenerals(cityId, type);
  if(usesContacts(game,type)){
    const sort=ui.contactSort || 'chance';
    const buttons=[['grade','品级 ↓'],['loyalty','忠诚 ↑'],['chance','招揽率 ↓']].map(([key,text])=>
      `<button data-action="contact-sort" data-id="${key}" aria-pressed="${sort===key}">${text}</button>`).join('');
    const rows=targets.map(t=>{
      const chance=bestOfficerChance(officers,o=>game.diplomacyChance(o,t.person,'canvass'));
      const priority=sort==='grade'?scoutTier(t.person)??99:sort==='loyalty'?t.person.loyalty??101:-chance;
      return {...t,chance,priority};
    }).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason) || a.priority-b.priority || compareOfficerNames(a.person,b.person))
      .map(({person,city,owner,year,month,fresh,reason,chance})=>{
        const date=fresh?'本月侦察':`${year}年${month}月旧报`;
        const record=`${owner} · ${city.name} · ${date}`;
        const forecast=reason || `${person.projected?'前令后 ':''}忠诚 ${person.loyalty}　招揽率 ${chance}%`;
        const detail=record+' · '+forecast;
        const row=officerRow(game,person,{action:'diplomacy-target',scouted:true,detail,reason,
          data:{'target-city':city.id,'target-owner':owner,'target-name':person.name}});
        return orderRow(row,forecast,person,0,safe,record);
      }).join('');
    return officerRoster(`<div class="order-roster-tools">${buttons}</div>`+rows,'已知敌将',
      {classes:'order-roster envoy-contacts',hint:'按本城最佳使者估算'});
  }
  const cities = new Map();
  for (const target of targets) {
    if (!cities.has(target.city.id)) cities.set(target.city.id, []);
    const chance = bestOfficerChance(officers, officer => game.diplomacyChance(officer, target.person, type));
    cities.get(target.city.id).push({ ...target, chance });
  }
  const rows = [...cities.values()].map(targetsInCity => {
    const { city } = targetsInCity[0];
    const targetRows = targetsInCity.sort((a, b) => b.chance - a.chance || compareOfficerNames(a.person, b.person))
      .map(({ person, owner, chance }) => officerRow(game, person, {
        action: 'diplomacy-target', scouted: true, detail: `${city.name} · 最高预计成功率 ${chance>0 && chance<1?'低于 1':chance}%`,
        data: { 'target-city': city.id, 'target-owner': owner, 'target-name': person.name }
      })).join('');
    return `<div class="order-rank-heading" role="heading" aria-level="3">${safe(city.name)} · ${safe(city.owner)}</div>${targetRows}`;
  }).join('');
  return officerRoster(rows, '外交目标武将', { hint: '按城池分组 · 城内按最高预计成功率' });
}

function scoutingSource(game, target) {
  const canScout = city => city.owner === game.player && city.money >= ORDER_RULES.scout.money && game.availableGenerals(city.id, 'scout').length > 0;
  return game.adjacent(target).find(canScout) || game.ownedCities().find(canScout);
}

function ratingStrip(unit) {
  if(!usesRatings(unit))return '';
  const fields=Object.entries(combatRatings(unit)).map(([label,value])=>`<span>${label} <b>${value}</b></span>`);
  return `<div class="combat-ratings" aria-label="战斗属性">${fields.join('')}</div>`;
}

function trainingPanel(game, general) {
  const disabled = game.onExpedition(general.id);
  const path=researchPath(general),used=researchUsed(general),limit=researchLimit(general);
  const full=used>=limit, talent=civilTalent(general);
  const eta=id=>Math.ceil((RESEARCH_STEP-researchProgress(general,id))/researchRate(general));
  const roster = focusRoster(game);
  const replace = !disabled && !general.focus && roster.length >= FOCUS_LIMIT;
  const options = replace ? roster.map(g=>{
    const home = game.ownedCities().find(c=>c.generals.includes(g));
    const unavailable = !home ? '调动中' : game.onExpedition(g.id) ? '出征中' : '';
    return `<button data-action="replace-focus" data-id="${safe(g.id)}" ${unavailable?'disabled':''}><span>${safe(g.name)} · ${safe(home?.name || '在途')}</span><b>${unavailable || '换为'+safe(general.name)}</b></button>`;
  }).join('') : '';
  return `<section class="study">
    <header><strong>长期研修 · ${used}/${limit}</strong>
      ${replace ? `<button data-action="choose-focus" aria-expanded="false" aria-controls="focus-options">☆ 更换培养 ${roster.length}/${FOCUS_LIMIT}</button>`
        : `<button data-action="train" data-path="focus" aria-pressed="${!!general.focus}" ${disabled?'disabled':''}>${general.focus?'★ 已重点培养':'☆ 重点培养'} ${roster.length}/${FOCUS_LIMIT}</button>`}</header>
    ${replace?`<div class="focus-options" id="focus-options" hidden><strong>选择撤下的武将</strong>${options}</div>`:''}
    <div class="study-stats">${[commandOf(general),game.force(general),game.intelligence(general)].map((value,i)=>`<span>${['统率','武力','智力'][i]}<b>${value}</b></span>`).join('')}</div>
    ${talent?`<p>特长 · ${talent.name}　${talent.speech?'交涉 +'+talent.speech:'开垦、招商能力 +'+talent.administration}</p>`:''}
    ${ratingStrip({leadership:commandOf(general),force:game.force(general),intelligence:game.intelligence(general)})}
    ${attributeGuide()}
    <div class="study-paths">${Object.entries(researchFields).map(([id,[,stat]])=>`<button data-action="train" data-path="${id}" aria-pressed="${path===id}" ${disabled||full||id===path?'disabled':''}>
      ${stat} +${researchPoints(general,id)}<small>${full?'已结业':id===path?'研修中':'转修'}</small>
      <progress max="${RESEARCH_STEP}" value="${full?RESEARCH_STEP:researchProgress(general,id)}"></progress>
    </button>`).join('')}</div>
    <p>${full?'已达品级上限，研修成果永久保留。':`再研修 ${eta(path)} 个月，${researchFields[path][1]} +1。转修保留原进度。`}</p>
    <p>普通 6 个月得 1 点，重点培养 4 个月得 1 点，每月另获 ${FOCUS_XP} 经验。</p>
  </section>`;
}

function localCaster(game,city,general) {
  return game.localBenefit(city,'fire') ? {...general,fieldOrigin:city.name} : general;
}

function openOfficerPaths(city,id) {
  const game=ui.game;
  showOfficerPaths(app,game,city,id,{generalPortrait,itemPicture,equipmentEffects,onAction(action,g,choice) {
    try {
      if(game!==ui.game || ui.cityId!==city.id || city.owner!==game.player || !game.generals(city.id).includes(g))
        throw Error('武将已离开本城，请重新选择');
      ui.generalId=g.id;
      ui.commandMenu='general';
      if(action==='train'){
        train(game,city.id,g.id,choice.id);
        saveProgress();
        render();
        openOfficerPaths(city,g.id);
        return;
      }
      if(action==='award'){
        const current=compareLoadouts(game,city,g,choice.item).find(p=>p.replace===choice.replace);
        if(!current)throw Error('装备或指令已改变，请重选');
        ui.personnelReview={kind:'give',cityId:city.id,personId:g.id,itemId:current.item.id,replaceId:current.replace?.id};
      } else if(action==='study'){
        pages.push(app.querySelector('[data-action="open-paths"]'));
        ui.studyDraft=studyDraft(game,g,city.id,'general');
        commandScroll.delete(city.id+'-lesson');
        ui.commandMenu='lesson';
      } else if(action==='drill'){
        openArmySwitch(g);
      } else if(action==='branch'){
        ui.branchId=activeBranch(g)||branchOptions(g.armsType)[0];
        ui.commandMenu='promotion';
      } else if(action==='art'){
        ui.generalSkillId=choice;
        ui.commandMenu='general-skill';
      }
    } catch(error) { ui.toast=error.message; }
    render();
  }});
}

function openArmySwitch(g){
  const [target]=alternateArmies(ui.game.state,g);
  if(!target)throw Error('暂无可切换的兵种');
  ui.drillType=target;
  ui.commandMenu='drill';
}

function generalProfile(game, city, general, learning) {
  const caster=localCaster(game,city,general);
  const {stamina,experience}=garrisonBenefits(city,general,game.orderFor(general.id));
  const training=[experience && general.level<MAX_GENERAL_LEVEL && '经验 +'+experience,
    stamina && '体力恢复 +'+stamina].filter(Boolean).join(' · ');
  const {plainMove,riverMove,mountGain}=officerMovement(game,city,general);
  const assigned = game.orderFor(general.id);
  const equipment = [0, 1].map(index => {
    const item = general.equipment[index];
    if (!item) return `<li class="general-equipment is-empty"><span class="general-equipment-art" aria-hidden="true"></span><span>空装备栏</span></li>`;
    const type = officerItemType(game, item);
    const effects = equipmentEffects(game, item.name).join(' · ') || game.good(item.name)?.description || '暂无数值加成';
    return `<li class="general-equipment">
      <span class="general-equipment-art" data-equipment-image="${safe(item.name)}" aria-hidden="true">${itemPicture(item.name) || `<span>${officerItemIcon(type)}</span>`}</span>
      <div><strong>${safe(item.name)}</strong><small>${relicRank[item.name] || type} · ${type}</small><p>${safe(effects)}</p>${item.origin?'<small>得自'+safe(item.origin)+'</small>':''}</div>
    </li>`;
  }).join('');
  const level = general.level || 1;
  const art=artId(general);
  const skills = [...learning].sort((a, b) => Number(b[0]===art)-Number(a[0]===art) || a[1]-b[1]).map(([id, unlock]) => {
    const skill = SKILLS[id];
    const learned = level >= unlock;
    return `<li><button type="button" class="general-skill${learned ? '' : ' is-locked'}" data-action="general-skill-info" data-id="${id}" aria-label="查看${safe(skill.name)}：${learned ? '已习得' : `${unlock} 级解锁`}">
      <span><strong>${safe(skill.name)}</strong><small>${learned ? (skill.resolveCost ? (level>=AWAKEN_LEVEL?'已觉醒 · 战意 100':'绝技 · 战意 100') : `${tacticCost(caster,skill)} 计谋点`) : `${unlock} 级解锁`}</small></span>
      <span class="general-skill-info-icon" aria-hidden="true">ⓘ</span>
    </button></li>`;
  }).join('');
  return `<div class="general-profile">
    <div class="general-profile-head campaign-chapter"><span class="profile-portrait">${generalPortrait(general)}${officerGrade(general)}</span><div><h3>${safe(general.name)} ${Number.isInteger(general.tier) && grades[general.tier] ? `<span class="study-tier t${general.tier}">${grades[general.tier]}</span>` : ''}</h3><p>${safe(general.owner)} · ${safe(armyTitle(general))} · LV.${level}</p></div></div>
    ${officerPathsEntry(game,city,general)}
    <section class="general-introduction" aria-label="武将简介"><strong>简介</strong><p>${safe(generalIntroduction(game, general))}</p></section>
    ${careerEntry(game.state,general,safe)}
    ${trainingPanel(game,general)}
    ${studyEntry(general)}
    ${drillEntry(game.state,general)}
    <div class="general-attributes">
      <div><small>体力 / 忠诚</small><strong>${general.stamina} / ${general.loyalty}</strong><span>${assigned ? `${assigned.resolved?'已执行':'已接令'} · ${safe(reportTypeLabel(assigned.type))}` : city.acted ? '本月不可接令' : '本月未接令'}</span></div>
      <div><small>带兵 / 上限</small><strong>${fmt(general.troops)}</strong><span>最多 ${fmt(game.maxTroops(general))} 兵</span></div>
    </div>
    <div class="general-movement">平原移动力 ${plainMove}${mountGain ? `（含坐骑 +${mountGain}）` : ''}${riverMove!=null && riverMove!==plainMove ? ` · 水面起步 ${riverMove}` : ''}</div>
    <div class="general-experience">
      <div><strong>战场经验</strong><span>${level >= MAX_GENERAL_LEVEL ? '等级已满' : `${general.experience || 0} / 100`}</span></div>
      <progress max="100" value="${level >= MAX_GENERAL_LEVEL ? 100 : general.experience || 0}"></progress>
      ${training && game.state.ruleset==='baye2'?'<small><b>'+citySpecialty(city).title+'</b> · 月末仍在本城，'+training+'</small>':''}
      <small>战斗造成损兵可获得经验。己方在职武将每月另获 ${MONTHLY_GENERAL_EXPERIENCE} 经验，达到 100 升一级，最高 ${MAX_GENERAL_LEVEL} 级。</small>
    </div>
    <div class="general-profile-loadout">
      <section aria-labelledby="general-equipment-title">
        <h3 id="general-equipment-title" class="general-profile-section-title">装备 <small>${general.equipment.length} / 2</small></h3>
        <ul class="general-equipment-list">${equipment}</ul>
      </section>
      <section aria-labelledby="general-skills-title">
        <h3 id="general-skills-title" class="general-profile-section-title">${art?`战法与计谋 <small>${level>=AWAKEN_LEVEL?awakenings[art].name+'已觉醒':level>=ART_LEVEL?AWAKEN_LEVEL+' 级觉醒':ART_LEVEL+' 级习得战法'}</small>`:'计谋'}</h3>
        ${skills ? `<ul class="general-skill-list">${skills}</ul>` : '<p class="command-empty">暂无可习得的计谋</p>'}
      </section>
    </div>
  </div>`;
}

function distributionMarch(){
  const order=ui.mapOrderDraft;
  return ui.game.state.ruleset==='baye2' && order?.type==='battle' && order.sourceId===ui.cityId ? order.march || order : null;
}

function refreshAdoptedMarch(game,draft){
  if(!draft?.adopted)return;
  const plan=recommendMarch(game,game.city(draft.cityId),game.city(draft.targetId));
  draft.selectedIds=plan.ids || [];
  draft.scoutId=null;
}

function commandDialog(game,agenda) {
  const group = ui.commandMenu;
  if (!group) return '';
  const city = game.city(group === 'item-people' || group==='give' && ui.pendingItem?.fromWorldReport ? (ui.pendingItem?.cityId ?? ui.cityId) : ui.cityId);
  if (ui.personnelReview) return personnelReviewDialog(game, game.city(ui.personnelReview.cityId) ?? city, ui.personnelReview);
  const backLabel=pages.label;
  const panel=campaignPanel(game,city,ui,agenda,{commandSheet,officerRow,officerRoster,cityDevelopment,btn,
    executorReason,scoutingSource,generalPortrait,reportTypeLabel,reportIndex,disposal:DISPOSAL_ACTIONS,backLabel});
  if(panel)return panel;
  if(group==='company'){
    const draft=ui.companyDraft;
    const {ranked,hint}=rankOfficerOrder(game,draft);
    const names=draft.selectedIds.map(id=>city.generals.find(p=>p.id===id)?.name);
    const body=companyPicker(game,city,draft)+`<p class="cp-note">${names.length?'主帅在前 · '+safe(names.join('、')):'点选待命将，首位为主帅。保存编队不消耗体力和政令。'}</p>`+
      orderPeople(game,ranked,draft,hint,'可出征','choose-company');
    return commandSheet(city,'常用编队',body,{group,backLabel,backAction:'command-back',
      primary:btn('选城出征','company-start','primary',!names.length?'未选将':'')});
  }
  if(group==='academy')return academySheet(game,city,ui.studySelection,{commandSheet,generalPortrait,safe,studyCity:ui.studyCity,backLabel});
  if(group==='lesson')return officerStudySheet(game,ui.studyDraft,{commandSheet,generalPortrait,safe,backLabel});
  if(group==='embassy')return diplomacySheet(game,city,ui.embassy,{commandSheet,btn});
  if(group==='rescue') return commandSheet(city,'换俘赎将',rescueList(game,city),{
    group,subtitle:city.name+' · 城库 '+city.money+' 金',backAction:'command-back',backLabel
  });
  if(group==='rescue-terms') return commandSheet(city,'议定条件',rescueTerms(game,city,ui.rescue),{
    group,backAction:'command-back',backLabel:'重新商议',primary:btn('确认迎回','rescue-confirm','primary',!ui.rescue.envoyId)
  });
  if(group==='treasure-book') return commandSheet(city,'宝物簿',treasureBook(game,itemPicture,equipmentEffects),{
    group,subtitle:game.player+' · 各城藏珍',backAction:'command-back',backLabel:'返回访贤问宝'
  });
  if(group==='discoveries') return commandSheet(city,'访贤问宝',discoveryArchive(game,ui.inquiryQuery,name=>equipmentEffects(game,name)),{
    group,subtitle:game.player+' · 各地传闻',backAction:'command-back',backLabel
  });
  if (group==='front-supply') return frontSupplySheet(game,city,ui.supplyDraft,{commandSheet,btn,backLabel});
  if (group==='realm') return commandSheet(city,'城池管理',governanceList(game),{
    group,subtitle:game.player+' · 治下 '+game.ownedCities().length+' 城',backAction:'command-back',backLabel
  });
  if (group==='relief')return reliefSheet(game,ui.realm,{commandSheet,btn,backLabel});
  if (group==='realm-edit') {
    const editor=governanceEditor(game,ui.realm);
    return commandSheet(city,editor.name,editor.body,{
      group:group+'-'+ui.realm.scope,subtitle:editor.subtitle,banner:editor.banner,backAction:'command-back',backLabel:ui.realm.closing?'继续编辑':backLabel,
      tool:'<button class="task-link ink-key" data-action="task-help" aria-haspopup="dialog">说明</button>',
      primary:btn(editor.submit,'realm-save','primary',!editor.valid)
    });
  }
  if (DISPOSAL_ACTIONS[group]) return disposalPicker(game, city, group, ui.disposalSelection);
  if (group === 'treat-people') return treatPicker(game, city, ui.disposalSelection);
  if (isEdictBook(group)) return edictBook(game, city, group, {
    rules: ORDER_RULES, disposalActions: DISPOSAL_ACTIONS, executorReason, exchangeLimit, knownDiplomacyTargets, safe,
    filter:ui.cityFilter,backLabel
  });
  const friendly = city?.owner === game.player;
  const title = { 'diplomacy-targets': reportTypeLabel(ui.diplomacyAction), general: '武将详情', 'general-skill': '计谋说明',
    captives: '招降俘虏', distribution: '分配兵力', exchange: reportTypeLabel('exchange'), transport: reportTypeLabel('transport'),
    items: '道具管理', give: '赏赐道具', 'item-people': '选择受赏武将', confiscate: '没收道具' }[group];
  const entry = (label, detail, action, id = '', disabled = '', art = '') => `<button class="command-entry" data-action="${action}" data-id="${safe(id)}" ${disabled ? 'disabled' : ''}>${art}<span><strong>${label}</strong><small>${detail}</small>${reasonText(disabled)}</span></button>`;
  const ownReason = friendly ? '' : '非己方城池';
  const goodDetail = item => {
    const good = game.good(item.name);
    const source=item.origin?' · 得自'+safe(item.origin):'';
    if (relicText[item.name]) return safe([relicRank[item.name], ...equipmentEffects(game,item.name)].join(' · '))+source;
    return safe((relicRank[item.name] ? relicRank[item.name] + ' · ' : '') + (good?.description || [good?.force ? `武力 +${good.force}` : '', good?.intelligence ? `智力 +${good.intelligence}` : '', good?.speed ? `移动 +${good.speed}` : '', good?.armyType ? `转为${armyName(good.armyType)}` : ''].filter(Boolean).join(' · ') || '道具'))+source;
  };
  let body = '', footerAction = '';
  if (group === 'exchange') {
    const draft = ui.economyDraft;
    const max = exchangeLimit(city, draft.direction);
    const presetMap = new Map([[Math.max(1, Math.floor(max / 4)), '25%'], [Math.max(1, Math.floor(max / 2)), '50%'], [Math.max(1, Math.floor(max * 3 / 4)), '75%'], [max, '全部']]);
    const presets = [...presetMap].filter(([amount]) => amount > 0 && amount <= max);
    body = `<div class="economy-form exchange-form"><p>本城现有 ${fmt(city.food)} 粮、${fmt(city.money)} 金。交易立即生效，需一名武将，消耗 12 体力。</p><div class="economy-options"><button data-action="economy-direction" data-id="buy" class="${draft.direction === 'buy' ? 'selected' : ''}">买粮 · ${game.grainPrice(city,'buy')} 金 / 粮</button><button data-action="economy-direction" data-id="sell" class="${draft.direction === 'sell' ? 'selected' : ''}">卖粮 · ${game.grainPrice(city,'sell')} 金 / 粮</button></div><div class="exchange-quantity"><span>交易粮食</span><strong data-exchange-amount>${fmt(draft.amount)} <small>/ 最多 ${fmt(max)}</small></strong></div><input class="exchange-slider" data-economy-input="amount" type="range" min="${max ? 1 : 0}" max="${max}" step="1" value="${draft.amount}" aria-label="交易粮食数量" ${max ? '' : 'disabled'}><div class="exchange-presets">${presets.map(([amount, label]) => `<button data-action="economy-preset" data-id="${amount}" class="${draft.amount === amount ? 'selected' : ''}">${label}<small>${fmt(amount)} 粮</small></button>`).join('')}</div><div class="economy-preview">${exchangePreview(game,city,draft)}</div></div>`;
    footerAction = btn('选择经办武将', 'economy-choose-general', 'primary', economyReason(city, draft));
  }
  else if (group === 'transport') {
    const draft = ui.economyDraft;
    const targets = game.transportTargets(city.id);
    const route=draft.targetId==null?null:convoyRoute(game,city.id,draft.targetId);
    const risk=game.localBenefit(city,'risk'), loss=game.localBenefit(city,'loss');
    const relief=[risk && `遇劫率降低 ${risk} 个百分点`,loss && `遇劫损失率降低 ${loss} 个百分点`].filter(Boolean).join('，');
    body = `<div class="economy-form"><p>月底送达，押送消耗 8 体力。腹地安全，前线可派高统率武将降低风险。${relief?'本城发运，'+relief+'。':''}</p>${route?`<p class="convoy-brief">${route.road.map(id=>safe(game.city(id).name)).join(' → ')} · ${route.risk?'途经前线，选将可查看风险':'腹地安全'}</p>`:''}<div class="command-detail-title">目的城</div><button class="economy-map-button" data-action="economy-map-target">${draft.targetId == null ? '打开天下地图选择目的城' : `目的城：${safe(game.city(draft.targetId)?.name || '')} · 重新选择`}</button>${[['food','粮草'],['money','金钱'],['troops','后备兵']].map(([key,label])=>
      amountSlider('transport',key,label,draft[key],{max:city[key],hint:'本城现有 '+fmt(city[key])})).join('')}<div class="economy-preview">输送 ${fmt(draft.food)} 粮、${fmt(draft.money)} 金、${fmt(draft.troops)} 后备兵</div></div>`;
    footerAction = btn('选择押送武将', 'economy-choose-general', 'primary', !targets.some(item => item.city.id === draft.targetId) ? '未选目的城' : economyReason(city, draft));
  }
  else if (group === 'items') {
    const {stored,captured} = cityTreasureCounts(city);
    const equipped = sortGenerals(game, game.itemTargets(city, 'confiscate').filter(person => person.equipment.length));
    const confiscateReason = city.acted ? '本月已行动'
      : equipped.some(person => !personOrderReason(game, city, person)) ? '' : '无可没收装备';
    body = `${entry('赏赐道具', stored ? `<em class="item-reminder">库存 ${stored} 件</em> · 选择道具与受赏武将` : `从${safe(city.name)}库中选择道具，再选武将`, 'open-command', 'give', reasons(!stored ? '无可用道具' : '', !game.itemTargets(city, 'give').length ? '无可受赏武将' : ''))}
      ${entry('没收装备', captured ? `<em class="item-reminder">俘虏携带 ${captured} 件</em> · 也可收回己方装备` : '收取己方武将或俘虏的装备', 'open-command', 'confiscate', confiscateReason)}
      <div class="command-detail-title">城中道具</div>
      ${city.items.filter(item => item.found).map(item => `<p class="command-log edict-treasure">${itemPicture(item.name)}<span><strong>${safe(item.name)}</strong>${goodDetail(item)}</span></p>`).join('') || '<p class="command-empty">道具库为空，寻访可能发现城中隐藏道具。</p>'}
      ${officerRoster(equipped.map(person => officerRow(game, person)).join(''), '武将装备') || '<p class="command-empty">本城武将没有装备道具。</p>'}`;
  }
  else if(group==='give' && ui.pendingItem?.fromWorldReport){
    const person=city.generals.find(p=>p.id===ui.pendingItem.personId);
    body=person? `<p>赏赐${safe(person.name)} · 忠诚 ${person.loyalty} → ${game.loyaltyAfterItemGrant(city,person)}</p>`+
      game.grantOptions(city.id,person.id).map(item=>entry(safe(item.name),goodDetail(item),'review-loyalty-award',item.id,'',itemPicture(item.name))).join(''):'';
  }
  else if (group === 'give') body = city.items.filter(item => item.found).map(item => entry(safe(item.name), goodDetail(item), 'select-give-item', item.id, '', itemPicture(item.name))).join('') || '<p class="command-empty">无可用道具</p>';
  else if (group === 'item-people') {
    const item = city.items.find(candidate => candidate.id === ui.pendingItem?.itemId);
    const good = item && game.good(item.name);
    const rows = sortGenerals(game, game.itemTargets(city, 'give'))
      .map(person => {
        const canReplace = game.equipmentReplacements(city, person, good).length > 0;
        return { person, reason: canReplace ? '' : game.itemUseError(person, good), canReplace };
      })
      .sort((a, b) => Number(Boolean(a.reason)) - Number(Boolean(b.reason)))
      .map(({ person, reason, canReplace }) => officerRow(game, person, { action: 'review-give-item', reason, canReplace })).join('');
    body = `<p class="command-log edict-treasure">${item ? itemPicture(item.name) : ''}<span>${safe(item?.name || '道具')} · ${item ? goodDetail(item) : ''}<br>装备最多两件，消耗型道具赏赐后立即生效。</span></p>${officerRoster(rows, '受赏武将', { hint: '可受赏优先 · 按综合分' }) || '<p class="command-empty">无可受赏武将</p>'}`;
  }
  else if (group === 'confiscate') {
    const choices = sortGenerals(game, game.itemTargets(city, 'confiscate'))
      .map(person => ({ person, reason: personOrderReason(game, city, person) }))
      .sort((a, b) => Number(Boolean(a.reason)) - Number(Boolean(b.reason)) ||
        Number(b.person.status==='captive') - Number(a.person.status==='captive'));
    const rows = choices.flatMap(({ person, reason }) => {
      const loyalty = person.name === game.player ? person.loyalty : Math.max(0, person.loyalty - 20);
      return person.equipment.map(item => officerRow(game, person, {
        action: 'review-confiscate-item', id: item.id, data: { person: person.id }, item, reason,
        detail: person.loyalty === loyalty ? '' : `没收后忠诚 ${loyalty}`
      }));
    }).join('');
    body = officerRoster(rows, '选择要没收的装备', { hint: '可没收优先 · 俘虏在前' }) || '<p class="command-empty">无可没收装备</p>';
  }
  else if (group === 'diplomacy-targets') {
    const type = ui.diplomacyAction;
    const targets = knownDiplomacyTargets(game, type);
    const forces=type==='induce' && game.state.ruleset==='baye2'?diplomaticForces(game):null;
    const guide=forces?'<div class="strategy-order-instructions"><p>综合实力对比达到 <strong>60 ∶ 40</strong> 即可派使。若劝降成功，对方全境及在城武将归顺。</p><p>我方 ∶ 对方 · 兵力 50%　城池 30%　金、粮各 10%</p></div>':'';
    const rows=type === 'induce' ? targets.map(({ owner }) => {
      const {theirs,reason,comparison}=induceBalance(game,owner,null,forces);
      if(forces)return `<button class="command-entry" data-action="diplomacy-target" data-id="${safe(owner)}" data-target-owner="${safe(owner)}" data-target-name="${safe(owner)}" ${reason?'disabled':''}><span><strong>${safe(owner)} · ${theirs} 城</strong><small>${safe(comparison)} · ${safe(reason || '可派使')}</small></span></button>`;
      return `<button class="command-entry" data-action="diplomacy-target" data-id="${safe(owner)}" data-target-owner="${safe(owner)}" data-target-name="${safe(owner)}"><span><strong>${safe(owner)}</strong><small>辖城 ${theirs} 座 · ${safe(reason || '已达城数条件')}</small></span></button>`;
    }).join('')
      : targets.length && diplomacyOfficerRoster(game, city.id, type, targets);
    const empty=type==='induce'?'暂无可劝降的势力。':usesContacts(game,type)?'暂无已知敌将，可先侦察敌城。':'暂无本月目标情报，可先侦察敌城。';
    body=guide+(rows || '<p class="command-empty">'+empty+'</p>');
  }
  else if (group === 'general' || group === 'general-skill' || group === 'drill' || group==='promotion') {
    const general = city.generals.find(person => person.id === ui.generalId && person.owner === city.owner && person.status === 'active');
    if (!friendly || !general) body = '<p class="command-empty">这名武将已不在本城。</p>';
    else {
      if(group==='promotion')return promotionSheet(game,city,general,ui.branchId,commandSheet,ui.directPromotion ? backLabel : '返回武将');
      if(group==='drill')return switchArmySheet(game,city,general,ui.drillType,{commandSheet,armyLabel,safe});
      const learning = skillLearningPath({ ...general, isRuler: general.name === city.owner });
      if (group === 'general-skill' && learning.has(ui.generalSkillId)) {
        const id = ui.generalSkillId;
        const level = learning.get(id);
        const skill = { id, level, ...SKILLS[id] };
        const reason = (general.level || 1) < level ? `尚未习得 · ${level} 级解锁` : '';
        return commandSheet(city, skill.name, `<div class="general-skill-info">${skillInfoContent(skill, reason, localCaster(game,city,general))}</div>`, {
          group, backAction: 'general-skill-back', backLabel: '返回武将'
        });
      }
      body = generalProfile(game, city, general, learning);
      footerAction = btn('分配兵力', 'general-distribute', 'primary', game.onExpedition(general.id) ? '已出征' : false);
    }
  }
  else if (group === 'captives') {
    const officers = game.availableGenerals(city.id, 'surrender');
    const rows = city.generals.filter(person => person.status === 'captive')
      .map(person => ({
        person, chance: bestOfficerChance(officers, officer => game.surrenderChance(officer, person)),
        reason: captiveDelay(game,person)
      }))
      .sort((a, b) => Number(Boolean(a.reason)) - Number(Boolean(b.reason)) || b.chance - a.chance ||
        (a.chance === 0 ? a.person.loyalty - b.person.loyalty : 0) || compareOfficerNames(a.person, b.person))
      .map(({ person, chance, reason }) => officerRow(game, person, {
        action: 'menu-surrender-target', reason:reason && '暂缓', odds:game.state.ruleset==='baye2'?reason?'—':chance+'%':null, detail: `最高预计招降成功率 ${chance}%`
      })+(reason?'<small class="parley-retry">'+safe(person.name+' · '+reason)+'</small>':'')).join('');
    body = officerRoster(rows, '招降对象', { hint: '可选优先 · 按最高预计成功率' }) || '<p class="command-empty">无俘虏</p>';
  }
  else if (group === 'distribution') {
    const march=distributionMarch();
    const plan = game.distributionPlan(city.id,march);
    const rows = plan.rows.map(({ person, vacancy, onExpedition }) => officerRow(game, person, {
      action: 'menu-distribute-general', reason: onExpedition ? '已出征' : '',
      detail: vacancy ? `尚可补 ${fmt(vacancy)} 兵` : '已满编', troopVacancy: vacancy
    })).join('');
    const preview = (plan.count ? ` · 可为 ${fmt(plan.count)} 将补 ${fmt(plan.assigned)} 兵` : '')+
      (plan.foodLimited ? (plan.assigned?' · 粮草有限，保留后备兵':' · 粮草有限，暂缓调配') : '');
    const auto = reinforcementPlan(game,city);
    const recovery=recoverySummary(city,game.state);
    body = `<section class="realm auto-supply">${autoReplenishRow(city.replenish)}
      ${autoReplenishEnabled(city.replenish)?`<small>${city.domesticDelegation?.paused?'本月暂停，下月恢复':'本月预计补 '+fmt(auto.reduce((n,r)=>n+r.amount,0))+' 兵'}</small>`:''}</section>
      <p class="command-log">后备兵 ${fmt(city.troops)}${preview}${recovery.total ? ` · 休养 ${fmt(recovery.total)} 人，本月末归队 ${fmt(recovery.due)} 人` : ''}</p>${officerRoster(rows, '分配兵力', { hint: march?'仅用后备兵 · 兼顾留守':'综合战力优先' }) || '<p class="command-empty">无可分配武将</p>'}`;
    const disabled = reasons(ownReason, !city.troops ? '无后备兵' : !plan.assigned ? '当前无需调配' : '');
    footerAction = btn('自动补兵', 'distribute-all', 'primary', disabled);
  }
  const nested = ['distribution', 'captives', 'diplomacy-targets', 'exchange', 'transport', 'items', 'give', 'item-people', 'confiscate', 'general'].includes(group);
  return commandSheet(city, title, body, {
    group, backAction: group === 'general-skill' ? 'general-skill-back' : nested ? 'command-back' : 'close-command',
    backLabel: ui.pendingItem?.fromWorldReport ? '返回月报'
      : group==='distribution' && ui.mapOrderDraft?.march ? '返回出征' : group === 'general-skill' ? '返回武将' : backLabel,
    primary: footerAction
  });
}

const enemyCities = (game, city) => game.expeditionTargets(city).filter(other => other.owner);

function marchChoices(game,order){
  return order?.type==='battle' && game.state.ruleset==='baye2' && order.targets.length
    ? marchTargets(game,order.source).filter(({target})=>order.targets.includes(target)) : null;
}

function mapCityRows(game, cities, order, choices) {
  if(choices)return choices.map(({target,intel,current,label,action,support,hostileRoads})=>{
    const strength=!target.owner?'无主':!intel?'兵力未知':
      (current?'本月':intel.year+' 年 '+intel.month+' 月旧报')+' '+fmt(intel.totalTroops)+' 兵';
    const allies=marchesTo(game,target).length?[]:potentialAllies(game,target);
    const road=allies.length?'可邀'+allies[0]+'合围':support?support.source.name+'可合围':'接敌 '+hostileRoads+' 城';
    return `<button class="world-map-row march-choice" data-action="map-order-target" data-id="${target.id}">
      <span><strong>${safe(target.name)} <em>${safe(target.owner||'')}</em></strong>
      ${conquestLabel(target)}<small>${safe(strength)} · ${safe(road)}</small></span>
      <span class="march-verdict ${action}">${safe(label)}</span></button>`;
  }).join('');
  return cities.map(item => {
    if(order && ['transport','relief','move'].includes(order.type)) {
      const move=order.type==='move';
      const risk=!move && convoyRoute(game,order.source.id,item.id)?.risk;
      const detail=move ? `${game.generals(item.id).length} 将 · ${fmt(game.totalTroops(item))} 兵`
        : `存粮 ${fmt(item.food)} · ${fmt(game.totalTroops(item))} 兵`;
      const label=move?'调往此城':risk?'有遇劫风险':'路线安全';
      return `<button class="world-map-row" data-action="map-order-target" data-id="${item.id}">
        <span><strong>${safe(item.name)}</strong><small>${detail}</small></span>
        <span class="jw-route-label${risk?' exposed':''}">${label}</span></button>`;
    }
    const intel = game.cityIntel(item);
    const detail = item.owner === game.player ? `${fmt(game.totalTroops(item))} 兵`
      : intel ? `${fmt(intel.totalTroops)} 兵（${intel.year} 年 ${intel.month} 月情报）` : '兵力未知';
    const relation=affiliation(game,item);
    const content = `<span><strong>${safe(item.name)} · ${relation}</strong><small>${safe(item.owner || '无主')} · ${safe(detail)}${intel&&!game.currentCityIntel(item)?' · 旧报':''}</small></span>`;
    return `<button class="world-map-row" data-action="${order?'map-order-target':'inspect-city'}" data-id="${item.id}">${content}</button>`;
  }).join('') || '<p>目前没有符合条件的城池。</p>';
}

function mapPickerFooter({targets,blocked,recovery,type}) {
  const task=MAP_ORDERS[type];
  const hint=targets.length
    ? `<strong>点选亮起的${task.own?'己城':'城池'}</strong><small>${task.next}</small>`
    : `<strong>${safe(blocked || '暂无可选城池')}</strong><small>${recovery?'可先处理下方事项':'返回后可切换出发城'}</small>`;
  const back=type==='relief'?'取消':pages.label;
  return `<div class="world-target-hint">
    <button class="ink-key" data-action="cancel-map-order">${safe(back)}</button>
    <div aria-live="polite">${hint}</div>${recovery ? btn(recovery.label,recovery.action,'quiet') : ''}
    <div class="jw-menu">${worldScaleButton()}</div></div>`;
}

function mapToolbar(game, order) {
  if (!order) return '';
  const {title,action} = MAP_ORDERS[order.type];
  const relief=order.type==='relief';
  const choices=marchChoices(game,order);
  const list=order.targets.length ? `<button type="button" class="world-map-tools ink-key" data-action="open-map-panel" data-id="destinations" aria-haspopup="dialog">
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M1 4h3m3 0h12M1 10h3m3 0h12M1 16h3m3 0h12"/>
    </svg>${relief?'城池列表':'列表'}</button>` : '';
  return `<div class="jw-map-orders" data-order="${order.type}">
    <div class="task-head">${taskBar(title,null,null,list,'target-title',relief?'':playMenu(true))}
      <div class="task-context">${safe(order.source.name)}${action} · ${order.targets.length} 城可选</div></div>
    <section class="jw-order-choices" aria-label="选择目标城池">
      ${mapCityRows(game,order.targets,order,choices)}
    </section></div>`;
}

// Use the space between the portrait and menu in short landscape viewports.
// Move the same button on rotation so there is only one focusable alert.
function positionCampaignAlert() {
  const alert=app.querySelector('.cp-alert');
  if(!alert)return;
  const header=app.querySelector('.play-header');
  const compact=window.matchMedia('(orientation:landscape) and (max-height:420px)').matches;
  if(compact===(alert.parentElement===header))return;
  const focused=document.activeElement===alert;
  if(compact)header.querySelector('.brand').after(alert);
  else app.querySelector('.play-city-card').before(alert);
  if(focused)alert.focus({preventScroll:true});
}

function mapCityDock(game, city, urgent) {
  const alertTask=urgent[0];
  const friendly = city.owner === game.player;
  const disasters = friendly ? [cityUnderSiege(game, city) && '被围攻', CALAMITY_NAMES[city.calamity], city.famine && '饥荒'].filter(Boolean) : [];
  const intel = friendly ? null : game.cityIntel(city);
  const troops = friendly ? game.totalTroops(city) : intel?.totalTroops;
  const governor = friendly ? game.generals(city.id).find(person => person.name === city.governor) : null;
  const pact=city.owner && !friendly && relation(game,game.player,city.owner).treaty;
  const mail=game.state.diplomacy?.inbox.length || 0;
  const affiliation = friendly ? `太守 ${governor?.name || '暂无'}` : pact ? city.owner+' · '+(pact.kind==='alliance'?'同盟':'停战') : city.owner || '无主城';
  const forecast = friendly ? game.nextFoodLedger(city).forecast : 0;
  const foodWarning = friendly && (forecast <= 0 || city.food === 0);
  const targets=friendly?game.expeditionTargets(city):[];
  const enemyCount=targets.filter(t=>t.owner).length;
  const neutralCount=targets.length-enemyCount;
  const alert=friendly && game.state.ruleset==='baye2' && urgent.some(task=>task.kind==='food' && task.city===city);
  const scout=!friendly && scoutingSource(game,city);
  const readyCount = friendly ? game.availableCount(city.id) : 0;
  const hints = friendly ? `<div class="world-city-hints world-city-owned-hints" role="group" aria-label="城池提醒">
    <button type="button" data-action="open-map-panel" data-id="ready" aria-haspopup="dialog">待命 <b>${readyCount}</b> 将</button>
    <button type="button" class="${enemyCount ? 'has-enemies' : ''}" data-action="open-map-panel" data-id="enemies" aria-label="相邻城池，敌城 ${enemyCount}，无主 ${neutralCount}" aria-haspopup="dialog">${ledgerMark('换城')}邻城${enemyCount?'<b>敌'+enemyCount+'</b>':''}</button>
    <button type="button" class="${foodWarning || alert?'is-urgent':''}" data-action="open-map-panel" data-id="food" aria-haspopup="dialog">${ledgerMark('查粮账')}查粮账</button>
    <button type="button" data-action="realm-edit" data-id="${city.id}" aria-haspopup="dialog">托管</button>
    ${officeSwitch({key:'city-auto',label:'本城自动托管',checked:automationOn(city),action:'toggle-automation',value:city.id,compact:true})}
  </div>` : `<p class="world-city-foreign">${intel ? `${intel.year} 年 ${intel.month} 月情报${game.currentCityIntel(city) ? '' : '（已过月）'}` : '兵力与物资未知，侦察后可查看'}</p>
    <div class="world-city-hints world-city-neighbors"><button data-action="open-map-panel" data-id="neighbors" aria-haspopup="dialog">邻城 ${game.adjacent(city).length}</button>
    <button data-action="scout-selected-city" ${scout ? '' : 'disabled'}>${intel ? '重新侦察' : '侦察此城'}${scout?'':'<small>缺钱或斥候</small>'}</button>
    ${marchAction(game,city,executorReason)}</div>`;
  const stock = friendly ? city : intel;
  const amount = value => {
    if (value == null) return '<b class="jw-hidden" aria-label="未知">—</b>';
    const text = fmt(value);
    const digits = text.length - (text.match(/,/g)?.length || 0) * .5;
    return `<b class="${text.length > 8 ? 'jw-huge' : 'jw-number'}" style="--jw-digits:${digits}">${text}</b>`;
  };
  const resources = `<div class="world-city-stats" role="group" aria-label="城池资源">
    <div class="world-city-stat"><span>${ledgerMark('总兵力')}总兵力</span>${amount(troops)}</div>
    <div class="world-city-stat"><span>${ledgerMark('后备兵')}后备兵</span>${amount(stock?.troops)}</div>
    <div class="world-city-stat${foodWarning || alert?' is-urgent':''}"><span>${ledgerMark('粮草')}${alert?'粮草 !':'粮草'}</span>${amount(stock?.food)}</div>
    <div class="world-city-stat"><span>${ledgerMark('金钱')}金钱</span>${amount(stock?.money)}</div>
  </div>`;
  const notices = {};
  if (friendly) {
    const {count,promotions,students}=personnelReview(game,city);
    const treasure=cityTreasureCounts(city).total;
    const grain=foodRisk(game,city);
    const lost=displaced(game).length;
    notices.domestic = city.calamity || city.famine ? ['救灾',1,'处',true]
      : grain.shortage ? ['缺粮',1,'处',true] : ['线索',leads(city).length,'条'];
    notices.personnel = count ? ['招降',count,'人'] : treasure ? ['宝物',treasure,'件']
      : promotions.length ? ['进阶',promotions.length,'将'] : ['培养',students.length,'将'];
    notices.military = grain.defense ? ['缺粮',1,'处',true] : ['待配兵',availableReinforcements(game,city),'人'];
    notices.diplomacy = mail ? ['来使',mail,'封',true] : ['被俘',lost,'人',true];
  }
  const reminder = id => {
    const [label,count,unit,urgent] = notices[id] || [];
    if (!count) return '';
    const text=label==='来使'?count:unit==='处'||label==='待配兵'?label:label+count;
    return `<b class="${label==='来使'?'envoy-count':'city-reminder'}${urgent?'':' is-opportunity'}" aria-label="${label} ${count} ${unit}">${text}</b>`;
  };
  return `<section class="play-city-dock" aria-label="当前城池与政令">
    ${worldLegend(game)}
    ${alertTask?`<button class="cp-alert" data-action="urgent-task" data-id="${safe(alertTask.key)}"><span>${safe(agendaTitle(alertTask))}</span><strong>${agendaAction(alertTask)}</strong></button>`:''}
    <div class="play-city-card${friendly ? ' is-owned' : ''}">
      <div class="ca-city-line"><button class="play-city-main" data-action="open-command" data-id="city" aria-haspopup="dialog">
        <span class="world-city-identity">
          <strong>${safe(city.name)}</strong>${friendly?positionSeal(game,city):''}<small>${safe(affiliation)}</small>
          ${disasters.length ? `<span class="world-city-disasters">${disasters.map(label => `<span>${safe(label)}</span>`).join('')}</span>` : ''}
        </span>
        <span class="world-city-detail ink-key">${friendly?'详情':'情报'}</span>
      </button>${cityAtlasEntry(game,city)}</div>
      ${resources}
      ${hints}
      ${friendly ? chapterBar(null,reminder) : ''}
    </div>
  </section>`;
}

function mapPanel(game, city, order) {
  const panel = ui.mapPanel;
  if (!panel) return '';
  const titles = { destinations: '选择目标城池', food: '粮草收支', enemies: '相邻城池', neighbors: '相邻城池', filters:'切换城池' };
  let summary = '', body = '';
  if(panel==='filters'){
    summary=(commandChapters[pages.previous?.commandMenu] || '详情')+' · '+city.name;
    body=cityFilterPanel(game,ui.cityFilter,city.id);
  }else if (panel === 'food') {
    const {incoming,harvest,upkeep,forecast}=game.nextFoodLedger(city);
    const {harvestMonth,needed} = game.foodOutlook(city);
    const buyReason = reasons(!exchangeLimit(city,'buy') ? '金币不足' : '', executorReason(game, city, 'exchange'));
    const watch=game.state.ruleset==='baye2' ? foodRisk(game,city) : null;
    const purchase=watch?.gap ? Math.min(watch.gap,exchangeLimit(city,'buy')) : 0;
    summary = city.name+(watch?.isolated?' · 孤城无援路':'');
    const buy=`<button class="world-panel-primary" data-action="open-economy" data-id="exchange" data-origin="food" data-amount="${purchase}" ${buyReason?'disabled':''}>${buyReason?'买粮 · '+safe(buyReason):purchase?'买粮 '+fmt(purchase)+' · '+fmt(purchase*game.grainPrice(city,'buy'))+' 金':'买粮'}</button>`;
    const upkeepRelief=game.localBenefit(city,'upkeep'), harvestBonus=game.localBenefit(city,'food');
    const benefit=[upkeepRelief && `驻军月耗 −${upkeepRelief}%`,harvestBonus && `夏秋收粮 +${harvestBonus}%`].filter(Boolean).join('，');
    const upkeepNote=needed?'口粮缺 '+fmt(needed)+' 粮':'口粮充足';
    const siegeNote=watch?.defense && watch.gap?'，连同 '+defenseRounds+' 回合守粮共缺 '+fmt(watch.gap):'';
    const guard=watch?.cost && enemyCities(game,city).length?`<strong>守城${watch.rounds?'约 '+watch.rounds+' 回合':'不足 1 回合'}</strong> · 每回合 ${fmt(watch.cost)} 粮`:'';
    const supply=`<button class="cp-link" data-action="supply-origins" data-id="${city.id}" ${watch?.isolated?'disabled':''}>调运粮草${watch?.isolated?'<small>无相连己城</small>':''}</button>`;
    body = `<div class="guard-stock${watch?.urgent || needed?' short':''}">${guard}
        <p>至 ${harvestMonth} 月收粮，${upkeepNote}${siegeNote}${siegeNote?' 粮':''}。</p>
        ${purchase && purchase<watch.gap && !buyReason?'<p>现有 '+fmt(city.money)+' 金，最多可买 '+fmt(purchase)+' 粮。</p>':''}
      </div>
      <div class="cp-tools">${buy}${supply}</div>
      <dl class="world-food-ledger"><div><dt>当前库存</dt><dd>${fmt(city.food)} 粮</dd></div>
      <div><dt>在途粮草</dt><dd>${fmt(incoming.food)} 粮${incoming.uncertain?' · 另有 '+fmt(incoming.uncertain)+' 粮途经前线':''}</dd></div>
      <div><dt>下月收粮</dt><dd>+${fmt(harvest)} 粮</dd></div><div><dt>驻军粮耗</dt><dd>−${fmt(upkeep)} 粮</dd></div>
      <div><dt>${forecast < 0 ? '预计缺口' : '结算后预计库存'}</dt><dd>${fmt(Math.abs(forecast))} 粮</dd></div></dl>
      <p>${benefit?'已计入'+benefit+'。':''}${grainHorizon(game,city,city.food)}。断粮时驻军减半。</p>
      <p>${guard?'守城按带兵最多的前 '+MAX_BATTLE_GENERALS+' 将估算。':''}${guard && watch.reinforcement?'已计入月末自动补兵 '+fmt(watch.reinforcement)+' 人。':''}月耗计入归队伤兵和调入驻军，险路来粮不计入余粮。</p>`;
  } else {
    const lists = {
      enemies: () => game.adjacent(city),
      neighbors: () => game.adjacent(city),
      destinations: () => order?.targets || []
    };
    const cities = lists[panel]();
    const choosingTarget = panel === 'destinations' && order;
    summary = choosingTarget ? `从${order.source.name}出发 · ${cities.length} 个可选目标` : `${city.name} · ${cities.length} 城`;
    if(choosingTarget)titles.destinations=MAP_ORDERS[order.type].title;
    const choices=choosingTarget && marchChoices(game,order);
    if(choices){
      titles.destinations='选城参谋';
      summary=order.source.name+'出发 · 本月侦报';
    }
    body = mapCityRows(game, cities, choosingTarget,choices);
  }
  if(panel==='filters')return `<dialog class="world-map-dialog" data-panel="filters" aria-labelledby="world-panel-title">
    <header><h2 id="world-panel-title">${titles.filters}</h2><span>${safe(summary)}</span></header>
    <div class="world-panel-content">${body}</div>
    <button class="ink-key" data-action="close-map-panel">取消换城</button></dialog>`;
  return `<dialog class="world-map-dialog" data-panel="${panel}" aria-labelledby="world-panel-title"><header><div><h2 id="world-panel-title">${titles[panel]}</h2><p>${safe(summary)}</p></div><button data-action="close-map-panel" aria-label="关闭面板" autofocus>×</button></header><div class="world-panel-content">${body}</div></dialog>`;
}

function campaignEnding(game) {
  const { winner, scenarioId, endedAt } = game.state;
  if (game.state.practice) return `<main class="campaign-ending"><h1>演练结束</h1>${btn('返回首页','menu','primary')}</main>`;
  if (winner === 'victory') {
    unlockCampaignChronicle();
    return victoryChronicle(campaignSummary(game.state, ui.catalog.scenarios[scenarioId]));
  }
  const { year, month } = Number.isInteger(endedAt?.year) && Number.isInteger(endedAt?.month) && endedAt.month >= 1 && endedAt.month <= 12
    ? endedAt : game.state;
  const ruler = safe(game.player);
  const portrait = portraitStyle(game.player) ? generalPortrait({ name:game.player })
    : `<span aria-hidden="true">${safe(game.player.slice(0, 1))}</span>`;
  return `<main class="campaign-ending" data-outcome="defeat" aria-labelledby="campaign-ending-title">
    <header class="campaign-ending-scene">
      <img src="./src/assets/images/campaign-shanchuan.webp" alt="">
      <div class="campaign-ending-context">
        <span>${safe(NAMES[scenarioId])} · ${difficultyOf(game.state).name}</span>
        <time datetime="${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}">${year} 年 ${month} 月</time>
      </div>
      <div class="campaign-ending-outcome">
        <h1 id="campaign-ending-title" tabindex="-1">霸业未竟</h1>
        <p>${game.state.replay?.timedOut?'统一期限已至，天下仍未归一。':ruler+'麾下已无城池。'}</p>
      </div>
    </header>
    <section class="campaign-ending-record" aria-label="本局结算">
      <dl>
        <div class="campaign-ending-ruler"><dt>本局君主</dt><dd>${ruler}</dd><dd class="campaign-ending-portrait" aria-hidden="true">${portrait}</dd></div>
        <div class="campaign-ending-cities"><dt>终局城池</dt><dd><strong>${fmt(game.ownedCities().length)}</strong> <small>/ ${fmt(game.cities.length)} 座</small></dd></div>
      </dl>
    </section>
    <footer class="campaign-ending-footer"><button type="button" data-action="menu">返回首页</button></footer>
  </main>`;
}

const chronicleDate = ({ year, month }) => `${year} 年 ${month} 月`;

function chronicleRoster({ officers }) {
  const roster = officers.filter(officer => officer.active);
  const former = officers.filter(officer => !officer.active);
  const group = rows => `<ul class="chronicle-list chronicle-collection">${rows.map(officer => `<li><button type="button" data-action="officer-career" data-id="${safe(officer.id)}" aria-label="查看${safe(officer.name)}的个人生涯">${generalPortrait(officer)}
      <strong>${safe(officer.name)}</strong><small>LV.${fmt(officer.level)}</small></button></li>`).join('')}</ul>`;
  return `<section class="chronicle-section" aria-labelledby="chronicle-officers">
    <h2 id="chronicle-officers">终局武将</h2>
    <p>点按头像查看个人生涯</p>${group(roster)}
    ${former.length ? `<details><summary>曾效力，终局已离队　${former.length} 将</summary>${group(former)}</details>` : ''}
  </section>`;
}

function chronicleTreasures({ acquiredTreasures, totals }, names) {
  const title = acquiredTreasures === undefined ? '已记录装备' : totals ? '已获得宝物' : '终局持有宝物';
  return `<section class="chronicle-section" aria-labelledby="chronicle-treasures">
    <div class="chronicle-collection-heading"><h2 id="chronicle-treasures">${title}</h2><span>${fmt(names.length)} 个</span></div>
    ${names.length ? `<ul class="chronicle-list chronicle-collection">${names.map(name => {
      const good = ui.catalog.goods.find(item => item.name === name);
      return `<li><span class="chronicle-treasure-art" aria-hidden="true">${itemPicture(name) || officerItemIcon(itemIconType(good))}</span><strong>${safe(name)}</strong></li>`;
    }).join('')}</ul>` : '<p class="chronicle-empty">这里还没有宝物记录。</p>'}
  </section>`;
}

function chronicleTimeline({ firstCapture, firstDefense, firstJoint, firstDiplomacy, lastGain }) {
  const entries = [
    [firstCapture, '首克敌城', event => `${event.officer || '我军'}攻取${event.city}`],
    [firstDefense, '首次守城告捷', event => `${event.officer || '我军'}守住${event.city}`],
    [firstJoint, '首次合攻得胜', event => `${event.sources.join('、')}合攻${event.city}`],
    [firstDiplomacy, '首次以外交取城', event => `${event.officer}劝降，${event.cities.join('、')}归附`],
    [lastGain, '天下归一', event => event.kind === 'diplomacy' ? `${event.cities.join('、')}归附` : event.kind === 'station' ? `进驻${event.city}` : `攻取${event.city}`]
  ].filter(([event]) => event).sort(([a], [b]) => a.year - b.year || a.month - b.month);
  if (!entries.length) return '';
  return `<section class="chronicle-section" aria-labelledby="chronicle-events">
    <h2 id="chronicle-events">霸业大事记</h2>
    <ol class="chronicle-list chronicle-events">${entries.map(([event, title, detail]) => `<li>
      <time>${safe(chronicleDate(event))}</time><div><strong>${title}</strong><p>${safe(detail(event))}</p></div>
    </li>`).join('')}</ol>
  </section>`;
}

function chronicleStats(totals) {
  if (!totals) return '';
  const stat = (label, value, unit) => `<div><dt>${label}</dt><dd>${fmt(value)} <small>${unit}</small></dd></div>`;
  return `<section class="chronicle-section" aria-labelledby="chronicle-stats">
    <h2 id="chronicle-stats">战绩明细</h2>
    <details class="chronicle-disclosure"><summary>攻守、外交与寻访</summary>
      <dl class="chronicle-stats-grid">
        ${stat('历战胜场', totals.attackWins + totals.defenseWins, '场')}
        ${stat('攻城获胜', totals.attackWins, '场')}${stat('攻城失利', totals.attackLosses, '场')}
        ${stat('守城成功', totals.defenseWins, '场')}${stat('城池失守', totals.defenseLosses, '场')}
        ${stat('合围获胜', totals.jointWins, '场')}${stat('外交归附', totals.diplomacyCities, '城')}
        ${stat('寻访招将', totals.searchRecruits, '次')}${stat('寻访与追查得宝', totals.searchFinds, '件')}
      </dl>
    </details>
  </section>`;
}

const chronicleNames = list => `<ul class="chronicle-list chronicle-names">${list.map(name => `<li>${safe(name)}</li>`).join('')}</ul>`;

function chronicleUnfinished({ knownLeads, missedTreasures, missedOfficers, totals, unexploredTreasures, unaffiliatedOfficers, notArrived }) {
  const legacy = !totals;
  const wild = unaffiliatedOfficers?.filter(({ status }) => status === 'free');
  const captives = unaffiliatedOfficers?.filter(({ status }) => status === 'captive');
  const officerGroup = (group, title) => group?.length ? `<li><h3>${title} <small>${group.length} 将</small></h3>
    <details class="chronicle-reveal"><summary>查看武将姓名</summary>${chronicleNames(group.map(({ name }) => name))}</details></li>` : '';
  const lines = [
    knownLeads.length && `<li><h3>有线索，尚未寻得 <small>${knownLeads.length} 件</small></h3>
      <ul class="chronicle-list chronicle-leads">${knownLeads.map(({ name, city, clue }) => `<li><strong>${safe(name)} · ${safe(city)}</strong>${clue ? `<p>${safe(clue)}</p>` : ''}</li>`).join('')}</ul></li>`,
    missedTreasures?.length && `<li><h3>其他未入手宝物 <small>${missedTreasures.length} 件</small></h3>
      <details class="chronicle-reveal"><summary>揭晓宝物名</summary>${chronicleNames(missedTreasures)}</details></li>`,
    unexploredTreasures?.length && `<li><h3>其他尚未发现的宝物 <small>${unexploredTreasures.length} 件</small></h3>
      <details class="chronicle-reveal"><summary>揭晓宝物和所在城池</summary>
        <ul class="chronicle-list chronicle-leads chronicle-inventory">${unexploredTreasures.map(({ name, city }) => `<li>${safe(name)} · ${safe(city)}</li>`).join('')}</ul>
      </details></li>`,
    missedOfficers?.length && `<li><h3>已登场，未曾入麾下 <small>${missedOfficers.length} 将</small></h3>
      ${missedOfficers.length > 12 ? `<details class="chronicle-reveal"><summary>查看武将姓名</summary>${chronicleNames(missedOfficers)}</details>` : chronicleNames(missedOfficers)}</li>`,
    officerGroup(wild, '终局在野武将'), officerGroup(captives, '终局在押武将'),
    notArrived.length && `<li><h3>统一时尚未登场 <small>${fmt(notArrived.length)} 将</small></h3>${chronicleNames(notArrived)}</li>`
  ].filter(Boolean);
  if (!lines.length && !legacy) return '';
  const treasureCount = knownLeads.length + (missedTreasures?.length || 0) + (unexploredTreasures?.length || 0);
  const treasureLabel = legacy ? (unexploredTreasures ? '尚未发现' : '已知线索') : '宝物';
  const brief = [treasureCount && `${treasureLabel} ${treasureCount} 件`, missedOfficers?.length && `未招入 ${missedOfficers.length} 将`,
    unaffiliatedOfficers?.length && `在野／在押 ${unaffiliatedOfficers.length} 将`].filter(Boolean).join(' · ');
  const legacyNote = unexploredTreasures ? '旧档按终局盘点，曾入手的宝物和曾效力的武将缺少完整记录。' : '此纪事只保存了当时的线索。可从原战局重新保存完整的终局盘点。';
  return `<section class="chronicle-section" aria-labelledby="chronicle-unfinished">
    <h2 id="chronicle-unfinished">其他武将与宝物</h2>
    ${legacy ? `<p class="chronicle-empty">${legacyNote}</p>` : ''}
    ${lines.length ? `<details class="chronicle-disclosure"><summary>查看详情${brief ? ` <small>${brief}</small>` : ''}</summary>
      <ul class="chronicle-list chronicle-unfinished-list">${lines.join('')}</ul></details>` : ''}
  </section>`;
}

function victoryChronicle(summary, archived = false) {
  const { startedAt, endedAt, totals } = summary;
  if(archived)setCreatedPortraits({king:{name:summary.challenge?.king},vassal:{name:summary.challenge?.vassal}});
  const treasures = summary.acquiredTreasures ?? [...new Set(summary.officers.filter(officer => officer.active).flatMap(officer => officer.equipment))]
    .sort((a, b) => a.localeCompare(b, 'zh-CN'));
  const collectionTotals = summary.officerTotal == null || summary.treasureTotal == null
    ? campaignCollectionTotals(ui.catalog.scenarios[summary.scenarioId], summary.officers.map(officer => officer.name), treasures) : summary;
  const stat = (label, count, total, unit) => `<div><dt>${label}</dt><dd><strong>${fmt(count)}</strong><small> / ${fmt(total)} ${unit}</small></dd></div>`;
  const months = startedAt ? (endedAt.year - startedAt.year) * 12 + endedAt.month - startedAt.month : null;
  const duration = months > 0 ? [months >= 12 && `${Math.floor(months / 12)} 年`, months % 12 && `${months % 12} 个月`].filter(Boolean).join(' ') : '当月';
  const savedRecord = archived ? null : campaignArchive().find(record => record.id === summary.id);
  const saved = !!savedRecord && savedRecord.acquiredTreasures !== undefined && (totals || savedRecord.unexploredTreasures !== undefined);
  return `<main class="campaign-ending victory-chronicle" data-outcome="victory" aria-labelledby="campaign-ending-title">
    <header class="campaign-ending-scene">
      <img src="./src/assets/jade/victory.webp" alt="">
      <div class="campaign-ending-context"><span>${safe(NAMES[summary.scenarioId])} · ${safe(summary.player)} · ${difficultyOf(summary).name}</span><time>${safe(chronicleDate(endedAt))}</time></div>
      <div class="campaign-ending-outcome">
        <h1 id="campaign-ending-title" tabindex="-1">一统天下</h1>
        <p>${startedAt && months >= 0 ? `自 ${safe(chronicleDate(startedAt))}${summary.founder && summary.founder !== summary.player ? `${safe(summary.founder)}起兵` : '起兵'}，${months ? `历时 ${duration}` : '当月定鼎'}。` : `天下各城皆归${safe(summary.player)}。`}</p>
      </div>
    </header>
    <dl class="chronicle-headline-stats">
      ${stat('终局城池', summary.cityCount, summary.cityTotal, '座')}
      ${stat('终局武将', summary.officerCount, collectionTotals.officerTotal, '将')}
      ${stat('宝物总量', treasures.length, collectionTotals.treasureTotal, '个')}
    </dl>
    ${challengeRecord(summary,safe)}${sagaEnding(summary,safe,generalPortrait)}${chronicleRoster(summary)}${chronicleTreasures(summary, treasures)}${chronicleTimeline(summary.milestones)}${chronicleStats(totals)}${chronicleUnfinished(summary)}
    <footer class="campaign-ending-footer chronicle-footer">
      ${archived ? '<button type="button" data-action="open-chronicle-archive">返回霸业纪事</button>' :
        `<button type="button" class="chronicle-save" data-action="save-chronicle" ${saved ? 'disabled' : ''}>${saved ? '纪事已保存' : savedRecord ? '更新纪事' : '保存纪事'}</button><button type="button" data-action="menu">返回首页</button>`}
      <p role="status" class="chronicle-save-status"></p>
    </footer>
  </main>`;
}

function chronicleArchiveScreen() {
  if (ui.chronicleRecord) return victoryChronicle(ui.chronicleRecord, true);
  const records = campaignArchive();
  return `<main class="campaign-ending chronicle-archive" data-outcome="victory" aria-labelledby="campaign-ending-title">
    <header><h1 id="campaign-ending-title" tabindex="-1">霸业纪事</h1></header>
    ${records.length ? `<ul class="chronicle-list">${records.map(record => `<li>
      <button type="button" data-action="view-chronicle" data-id="${safe(record.id)}">
        <span><strong>${safe(record.player)}</strong><small>${safe(NAMES[record.scenarioId])} · ${difficultyOf(record).name} · 一统天下</small></span>
        <time>${safe(chronicleDate(record.endedAt))}</time>
      </button></li>`).join('')}</ul>` : '<p class="chronicle-empty">暂无纪事。一统天下后，可在结局页点击「保存纪事」。</p>'}
    <footer class="campaign-ending-footer"><button type="button" data-action="menu">返回首页</button></footer>
  </main>`;
}

function playMenu(onPicker=false) {
  const sound = soundEffectsEnabled();
  return `<details class="play-menu">
    <summary class="play-icon-button${onPicker?' ink-key':''}"><span class="play-menu-icon" aria-hidden="true"></span>选项</summary>
    <div class="play-menu-panel">
      <h3>游戏进度</h3>
      <button type="button" data-action="save" aria-haspopup="dialog">存档与读档</button>
      <button type="button" data-action="open-difficulty" aria-haspopup="dialog">战局难度 <span>${difficultyOf(ui.game.state).name}</span></button>
      <h3>游戏设置</h3>
      <button type="button" data-action="quality" aria-haspopup="dialog">音画设置</button>
      ${musicButton()}
      <button type="button" data-action="toggle-sound" aria-label="游戏音效" aria-pressed="${sound}">游戏音效 <span aria-hidden="true">${sound ? '开启' : '关闭'}</span></button>
      <h3>帮助指引</h3>
      <button type="button" data-action="quality" data-guide="true" aria-haspopup="dialog">新手指引</button>
      <button type="button" data-action="open-game-help" aria-haspopup="dialog">游戏帮助</button>
      <h3>其他</h3>
      ${ui.game.state.ruleset==='baye2'&&ui.game.state.chronicle?'<button type="button" data-action="open-saga" aria-haspopup="dialog">人物与霸业</button>':''}
      <button type="button" data-action="gallery59" aria-haspopup="dialog">战役与图鉴</button>
      <button type="button" data-action="return-scenarios" aria-haspopup="dialog">返回剧本</button>
    </div>
  </details>`;
}

function closePlayMenu(restoreFocus = false) {
  const menu = app.querySelector('.play-menu[open]');
  if (!menu) return false;
  menu.open = false;
  if (restoreFocus) menu.querySelector('summary').focus({ preventScroll: true });
  return true;
}

function gameHelpDialog() {
  return `<dialog class="report-dialog play-help-dialog" aria-labelledby="play-help-title">
    <h2 id="play-help-title">游戏帮助</h2>
    <dl class="play-help-topics">
      <div><dt>选城与下令</dt><dd>选中己城后，点「内政」发展城池，「人事」管理武将，「军事」调兵出征，「外交」与诸侯交涉。每名武将每月最多接一项政令。点城名查看城池详情，点「自动托管」可调整本城策略。</dd></div>
      <div><dt>天下与奏报</dt><dd>「天下」管理全境。「奏报 → 待办」可补粮、救灾、答复国书和培养武将。红色数字只计下月断粮、前线守粮不足、本月到期的国书及灾情。军报、政报分列战事和施政结果，纪事可重看月报与政令。</dd></div>
      <div><dt>战局难度</dt><dd>开局选择的难度随存档保留。在「选项 → 战局难度」可查看诸侯策略和当前局势下的用兵建议。</dd></div>
      <div><dt>战后历练</dt><dd>每将每月首次有效参战，按伤敌、承伤、控场、救治、护卫、协同或夺核等贡献，一次获得最多 48 点经验。对方入场不足 400 兵时按比例折算。撤军、空城和演练不计。20 级起最多获得 12 点。</dd></div>
      <div><dt>每月成长</dt><dd>在职武将每月获得 8 点基础经验。完成有效内政等任务，当月另获 16 点，20 级起另获 4 点。其他势力的武将未满 12 级时，每月自主训练额外获得 6 点经验，SS、SSS 或武力达到 109 的武将改为额外获得 16 点。</dd></div>
      <div><dt>诸侯交涉</dt><dd>在己城点「外交 → 诸侯交涉」，或从「天下 → 外交总览」查看各方关系。国书有答复期限，议和与结盟立即止战。盟友可沿双方道路互援，约定合讨后，同月攻同城可两路合围，先发者得城。毁约会失信于各家。</dd></div>
      <div><dt>战法</dt><dd>战意满 100 后，在战场「计谋」中施展。没有专属战法的武将，初始武力不低于智力时习得陷阵突击，否则习得同袍相济。兵种进阶后，施展战法还可触发流派效果。点战法旁的 ⓘ 查看触发条件与觉醒效果。</dd></div>
      <div><dt>长期研修</dt><dd>点武将详情中的统率、武力或智力选择方向。三项共用上限，转修保留各自进度，满级仍可研修。普通每 6 个月加 1 点，重点培养每 4 个月加 1 点。战术流派可独立切换。</dd></div>
      <div><dt>攻防与施计</dt><dd>普攻和冲锋等招式看物攻、物防，火攻等计谋看谋攻、谋防。符合条件即可生效，鹰视狼顾可反制。战场点兵种查看四项攻防，确认施计前可查看伤害和消耗。</dd></div>
      <div><dt>武将培养</dt><dd>点「人事 → 武将培养」查看本城武将。在「武将流派」可查看特性与同阵搭档、对比换装。5 级立志并开启流派效果、10 级兵种进阶、12 级习得战法、15 级精修、18 级特性精通、20 级战法自动觉醒，25 级潜能突破。可在「天下 → 武将管理 → 全军培养」一次补选立志、精修和突破。最多指定三名重点武将，由你亲选培养方向。</dd></div>
      <div><dt>兵符转职</dt><dd>在「人事 → 道具」赏赐兵符，水战兵符解锁水军，铁骑兵符解锁极兵（武力至少 90），太玄兵符解锁玄兵（智力至少 90）。每将每月可使用一枚新兵符。未接令时，在「武将详情 → 切换兵种」可免费切回原兵种或已解锁兵种。各兵种的进阶路线独立保留，不兼容的装备退回本城府库。</dd></div>
      <div><dt>访贤问宝</dt><dd>「内政 · 寻访」每城每月可派一人。在「天下 → 访贤问宝」可免费打听武将，或委派主办逐月追查。主办、协办各耗 1 令和 8 体力。手动下令优先。</dd></div>
      <div><dt>月末结算</dt><dd>点「结束本月」推进时间，寻访、招揽和出征等指令会在月末结算。</dd></div>
      <div><dt>行军与战斗</dt><dd>选中我军武将，点高亮格移动。移动后可攻击、施计或待机。点天气图标可查看天气对计谋的影响。</dd></div>
      <div><dt>存档与读档</dt><dd>从「选项 → 存档与读档」保存或读取战局。存档仅保存在本机，换机或卸载前请先导出备份。</dd></div>
    </dl>
    <form method="dialog"><button class="button primary" autofocus>返回地图</button></form>
  </dialog>`;
}

function monthSupportPreview(support) {
  if (!support.length) return '';
  const troops = support.flatMap(p=>p.troops);
  const banquets = support.flatMap(p=>p.banquets);
  const rows = support.map(({cityName,troops,banquets})=>`<div class="month-delegation-city">
    <strong>${safe(cityName)}</strong>
    ${troops.length ? `<p>补兵 · ${troops.map(r=>safe(r.name)+' ＋'+fmt(r.amount)).join('、')}</p>` : ''}
    ${banquets.length ? `<p>宴请 · ${banquets.map(o=>safe(o.personName)).join('、')}</p>` : ''}
  </div>`).join('');
  return `<details class="month-delegation month-support"><summary>不占政令
    ${troops.length ? `<small>自动补兵 ${troops.length} 将 · 调拨 ${fmt(troops.reduce((n,r)=>n+r.amount,0))} 后备兵</small>` : ''}
    ${banquets.length ? `<small>托管宴请 ${banquets.length} 将 · 支出 ${fmt(banquets.reduce((n,o)=>n+o.cost,0))} 金</small>` : ''}
  </summary>${rows}</details>`;
}

function monthDelegationPreview(plans) {
  if (!plans.length) return '';
  const count = orders => new Set(orders.flatMap(o=>o.personIds ?? [o.personId])).size;
  const cost = plans.reduce((sum,p)=>sum+p.cost+p.banquetCost,0);
  const idle = plans.reduce((sum,p)=>sum+p.idleNames.length,0);
  const inactive = plans.reduce((sum,p)=>sum+p.inactiveNames.length,0);
  const issued = count(plans.flatMap(p=>p.issued));
  const pending = count(plans.flatMap(p=>p.orders));
  const cities = plans.map(plan => {
    const groups = new Map();
    for (const order of [...plan.issued,...plan.orders]) {
      const {type, personName, amount, targetName, food, direction} = order;
      const status = plan.orders.includes(order) ? '待托管' : order.resolved ? '已执行' : '已下令';
      const label = type==='search' && direction && direction!=='balanced'
        ? directions[direction]?.[0] || reportTypeLabel(type) : reportTypeLabel(type);
      const key = status+' · '+label;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(personName+(food ? ' → '+targetName+' '+fmt(food)+' 粮' : type==='recruit' && amount ? ' ＋'+fmt(amount)+' 兵' : targetName ? ' · '+targetName : ''));
    }
    const summary = [plan.issued.length && '已接令 '+count(plan.issued), plan.orders.length && '待托管 '+count(plan.orders),
      plan.idleNames.length && '待命 '+plan.idleNames.length,
      plan.inactiveNames.length && '休整 '+plan.inactiveNames.length].filter(Boolean).join(' · ') || '暂无政令';
    const warnings = [
      plan.untreated && '灾情尚未安排治理',
      plan.foodWarning && `下次收粮前后还需补 ${fmt(plan.shortage)} 粮`,
      plan.reliefReason,
      plan.levyReason && '未募兵 · '+plan.levyReason
    ].filter(Boolean).join(' · ');
    if (plan.idleNames.length) groups.set('待命',plan.idleNames);
    if (plan.inactiveNames.length) groups.set(plan.inactiveReason,plan.inactiveNames);
    const detail = [...groups].map(([label, people]) => `<li><b>${safe(label)}</b> ${safe(people.join('、'))}</li>`).join('');
    return `<div class="month-delegation-city"><details>
      <summary><span><strong>${safe(plan.cityName)}${plan.civil ? ' · '+policies[plan.policy][0] : ''}</strong><small>${safe(summary)}</small></span>${plan.cost+plan.banquetCost ? `<b>托管 ${fmt(plan.cost+plan.banquetCost)} 金</b>` : ''}</summary>
      ${plan.banquetCost ? `<p>其中政令 ${fmt(plan.cost)} 金，宴请 ${fmt(plan.banquetCost)} 金</p>` : ''}
      ${plan.balance != null ? `<p>各项支出后预计留 ${fmt(plan.balance)} 金</p>` : ''}
      ${detail ? `<ul>${detail}</ul>` : '<p>本城暂无可安排的政令。</p>'}
      </details>
      ${warnings ? `<p class="month-delegation-warning">${safe(warnings)}</p>` : ''}
    </div>`;
  }).join('');
  return `<section class="month-delegation" aria-label="本月政令"><div class="month-delegation-heading"><strong>本月政令</strong>
      <span>托管合计 ${fmt(cost)} 金</span></div>
      <div class="month-order-counts"><span>已接令 ${issued} 将</span><span>待托管 ${pending} 将</span><span>待命 ${idle} 将</span>${inactive?`<span>休整 ${inactive} 将</span>`:''}</div>${cities}</section>`;
}

const reminderKey='sanguo-baye2-month-reminders';
let showMonthReminders=true;
try { showMonthReminders=localStorage.getItem(reminderKey)!=='off'; } catch { /* session preference */ }

function monthEndDialog(game,agenda) {
  const { year, month } = game.state;
  const nextMonth = month % 12 + 1;
  const nextYear = nextMonth === 1 ? year + 1 : year;
  const instructions = monthlyInstructions(game);
  const {plans,support,availableCount:available} = instructions;
  const fronts=frontSupplyPlan(game);
  const requests=fronts.filter(f=>f.columns.length);
  const counts=orderCounts(game);
  const urgent=agenda.filter(t=>t.urgent);
  const other=agenda.filter(t=>!t.urgent && t.kind!=='study');
  const opportunities=showMonthReminders ? monthOpportunities(game,ui.cityId) : [];
  const total=urgent.length+other.length+opportunities.length;
  const dispatched=game.orders.filter(o=>o.frontSupply && !o.resolved);
  ui.approvedOrders=monthApproval(game,instructions,agenda);
  const due = game.ownedCities().reduce((n,c)=>n+recoverySummary(c,game.state).due,0);
  const date = (y, m) => `<time datetime="${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}">${y} 年 ${m} 月</time>`;
  return `<dialog class="month-end-dialog" aria-labelledby="month-title">
    <header class="month-end-head">
      <h2 id="month-title">结束本月？</h2>
      <div class="month-end-dates">${date(year, month)}<span aria-hidden="true">→</span>${date(nextYear, nextMonth)}</div>
    </header>
    <div class="month-end-body" role="region" aria-label="本月安排与待办" tabindex="0">
      <section class="cp-month-summary">
        <div><strong>已下令 ${counts.total} 道</strong><span>已完成 ${counts.complete} · 月末执行 ${counts.due}</span></div>
        <div><strong>待命 ${available} 将</strong><span>出征 ${counts.marches} 路 · 运输 ${counts.convoys} 路</span></div>
      </section>
      <div class="month-review-head">
        <h3>月末待办${showMonthReminders?' · '+total:''}</h3>
        <button type="button" role="switch" aria-label="月末待办提醒" aria-checked="${showMonthReminders}" data-action="toggle-month-reminders">提醒${showMonthReminders?'开':'关'}<i></i></button>
      </div>
      ${showMonthReminders ? `
        ${urgent.length?`<section class="month-urgent"><h4>紧急事项 · ${urgent.length}</h4>${agendaRows(game,urgent,{executorReason},true)}</section>`:''}
        ${other.length?agendaRows(game,other,{executorReason},true):''}
        ${opportunities.length?`<section class="month-opportunities">${opportunityRows(opportunities)}</section>`:''}
        ${!total?'<p class="month-end-note">本月暂无待办。</p>':''}
      `:''}
      ${due ? `<p class="month-end-note">伤兵归队 · 预计战后有 ${fmt(due)} 人康复，下月可分配。</p>` : ''}
      ${dispatched.length?'<p class="month-end-note">前线补给 · 已派 '+dispatched.length+' 路，共 '+fmt(dispatched.reduce((n,o)=>n+o.cargo.food,0))+' 粮</p>':''}
      ${requests.length?'<button type="button" class="month-grain" data-action="front-supply"><span>'+requests.length+' 城可补粮</span><span>前线补给</span></button>':''}
      ${monthDelegationPreview(plans)}
      ${monthSupportPreview(support)}
      <p class="month-end-note">将结算本月政令与出征。若有战斗，战后进入下月。</p>
    </div>
    <footer class="month-end-actions campaign-entry-secondary">
      ${btn('继续下令', 'cancel-month', 'campaign-secondary')}
      ${campaignPrimaryButton('确认结束本月', 'confirm-month')}
    </footer>
  </dialog>`;
}

function gameScreen() {
  const g = ui.game, s = g.state;
  if (s.winner && !s.succession && !ui.report && !ui.worldReport) return campaignEnding(g);
  const city = g.city(ui.cityId) || g.ownedCities()[0] || g.cities[0];
  ui.cityId = city.id;
  const selected=g.city(pages.mapCity)||city;
  const order = mapOrder(g);
  const agenda=campaignAgenda(g);
  const urgent=agenda.filter(t=>t.urgent);
  const map = worldMap(g, order?.source || selected, order, ui.catalog.scenarios[s.scenarioId].rulers,
    order && MAP_ORDERS[order.type].targetLabel, safe);
  return `<div class="game-shell play-shell jade-campaign${order ? ' is-choosing' : ''}">
    ${order ? '' : `<header class="game-header play-header">
    <div class="brand">${sagaButton(g,generalPortrait({ name: g.player }))}
      <div><div class="cp-reign"><strong style="--jw-heading-chars:${g.player.length + 3}">${safe(g.player)}的霸业</strong>
</div>
        <small>${NAMES[s.scenarioId]} · ${s.year}年${s.month}月</small></div>
    </div><div class="jw-menu"><button class="cp-count" data-action="realm-overview" aria-label="城池管理，治下 ${g.ownedCities().length} 城"><b>${g.ownedCities().length}/${g.cities.length}</b>城池</button>
      ${playMenu()}${worldScaleButton()}</div>
    </header>`}
    <main class="play-stage">${mapToolbar(g, order)}<div class="play-map">${map}</div>
      ${order ? mapPickerFooter(order) : mapCityDock(g, selected,urgent)}
    </main>${order ? '' : `<footer class="play-footer" aria-label="战略操作">
      <button class="strategy-footer-key" data-action="open-command" data-id="world" aria-haspopup="dialog">${ledgerMark('天下')}天下</button>
      <button class="strategy-footer-key" data-action="open-command" data-id="intel" aria-haspopup="dialog">${ledgerMark('奏报')}奏报${urgent.length ? ` <b aria-label="${urgent.length} 件紧急事项">${urgent.length}</b>` : ''}</button>
      ${campaignPrimaryButton('结束本月', 'month', { className: 'play-end-month' })}
    </footer>`}
    ${ui.worldReportFromHistory && ui.worldReport ? '' : commandDialog(g,agenda)}${ui.raidReview?raidReview(g):orderPicker(g)}${distributionDialog(g)}${reportDialog(g)}${successionDialog(g)}${worldReportDialog(g)}${saveManager()}${ui.report?'':mapPanel(g, city, order)}
    ${gameHelpDialog()}
    ${ui.confirmScenarios ? `<div class="month-overlay"><div class="month-dialog" role="dialog" aria-modal="true" aria-labelledby="scenarios-confirm-title"><h2 id="scenarios-confirm-title">返回剧本选择？</h2><p>当前战局尚未保存的进度将丢失。需要保留时，请先返回并存档。</p><div>${btn('继续游戏', 'cancel-scenarios', 'quiet')}${btn('返回剧本', 'confirm-scenarios', 'primary')}</div></div></div>` : ''}
    ${ui.confirmMonth && !ui.report ? monthEndDialog(g,agenda) : ''}</div>`;
}

function battleCombatOptions(battle, unit) {
  if (!battle || !canAct(unit)) return {
    attackTargets: [], attackReady: false, targetedSkills: [], utilitySkillReady: false, anySkillReady: false
  };
  const units = battle.units.filter(alive);
  const attackTargets = units.filter(target => target.side !== unit.side && attackError(battle, unit, target) === null);
  const skills = availableSkills(battle, unit).filter(item => item.available);
  const targetedSkills = skills.filter(item => item.target !== 'none' &&
    units.some(target => skillError(battle, unit, item.id, target) === null)).map(item => item.id);
  const utilitySkillReady = skills.some(item => item.target === 'none');
  return {
    attackTargets, attackReady: attackTargets.length > 0, targetedSkills, utilitySkillReady,
    anySkillReady: targetedSkills.length > 0 || utilitySkillReady
  };
}

function battleMarchMode(unit, { attackReady, targetedSkills, utilitySkillReady }) {
  const openSkillList = utilitySkillReady && !targetedSkills.length && (unit.armsType === '玄兵' || !attackReady);
  return openSkillList ? 'skills' : 'move';
}

function battleTargetingSkill(battle, unit, options) {
  if (ui.battleMode === 'skill') return ui.battleSkillId;
  if (!unit?.moved || ui.battleMode !== 'move') return null;
  const { attackTargets, targetedSkills } = options ?? battleCombatOptions(battle, unit);
  if (!targetedSkills.length) return null;
  const skill = bestSkill(battle, unit);
  if (unit.armsType === '玄兵' || !attackTargets.length) return skill?.skillId ?? targetedSkills[0];
  const bestAttackScore = Math.max(...attackTargets.map(target => attackScore(battle, unit, target)));
  return skill && skill.score >= bestAttackScore * 1.15 ? skill.skillId : null;
}

function selectBattleUnit(unitId, focus = false) {
  const battle = ui.game?.battle;
  const previous = battle?.units.find(unit => unit.id === ui.unitId && unit.side === 'player' && alive(unit));
  if (canAct(previous) && previous.id !== unitId && previous.moved) {
    const { attackReady, anySkillReady } = battleCombatOptions(battle, previous);
    if (!attackReady && !anySkillReady) {
      ui.game.battleWait(previous.id);
      if (scheduleEnemyTurnIfReady()) return true;
    }
  }
  ui.unitId = unitId;
  ui.battleInspectId = null;
  ui.battleInspectTile = null;
  const selected = battle?.units.find(unit => unit.id === unitId);
  if(selected?.originCityId!=null)ui.battleFocusSourceId=selected.originCityId;
  ui.battleMode = selected?.moved ? battleMarchMode(selected, battleCombatOptions(battle, selected)) : 'move';
  ui.battleSkillId = null;
  ui.battlePreview = null;
  if (focus) ui.battleFocus = selected && focus==='follow'
    ? {x:selected.x,y:selected.y,follow:true} : selected || null;
  return false;
}

function advanceBattleSelection(completedId = null) {
  if (scheduleEnemyTurnIfReady()) return true;
  const battle = ui.game?.battle;
  if (!battle || ui.screen !== 'battle') return false;
  const next = nextPlayer(battle,completedId);
  if (!next) return false;
  selectBattleUnit(next.id, 'follow');
  return false;
}

function battleObjective(battle) {
  if (battle.contingents) return battle.mode==='defend'?'守住核心至最后一回合，或击溃两路主将':
    '与'+safe(battle.contingents[1].ruler)+'合围 · 夺取城池核心，或击溃守军';
  const route=battle.map.fronts?.length===1 ? battle.map.fronts[0].name+' · ' : '';
  if (battle.mode === 'defend') return route+'守住核心至最后一回合，或击败敌军主将';
  const joint = battle.attackSourceIds?.length > 1 ? `${battle.attackSourceIds.length} 路合攻 · ` : '';
  const defense = battle.map.defenderDeployments?.length > 1 ? '守军分两队 · ' : '';
  return `${route}${joint}${defense}夺取城池核心，或击溃守军`;
}

function battleHeader(battle, city, dialogOpen) {
  const limit = battle.turnLimit || 12;
  const remaining = Math.max(0, limit - battle.turn + 1);
  const troops = battle.units.filter(unit => unit.side === 'player' && alive(unit)).reduce((total, unit) => total + unit.troops, 0);
  const upkeep = fieldUpkeep(battle,'player',troops);
  const defending = battle.mode === 'defend';
  syncMusic('battle', ui.game, null, !battle.deployment && (remaining <= 5 || battle.supplies.player <= upkeep * 2));
  const busy = ui.battleAnimating || autoBattleEnabled;
  return `<header class="battle-header battle-briefing" ${dialogOpen ? 'inert' : ''}>
    <div class="battle-briefing-title">
      <button type="button" class="battle-dispatch" data-action="battle-log" aria-haspopup="dialog" ${busy?'disabled':''}>军报</button>
      <h1>${defending ? '守卫' : '攻取'}${safe(city.name)}</h1>
      ${isSiege(battle.map)?`<div class="puyang-stats">
        <span aria-label="剩余回合 ${remaining} / ${limit}"><svg viewBox="0 0 20 20"><path d="M3 2H17M3 18H17M5 2Q5 8 10 10Q15 12 15 18H5Q5 12 10 10Q15 8 15 2"/></svg>${remaining}/${limit}</span>
        <span class="${battle.supplies.player<=upkeep?'is-low':''}" aria-label="我军粮草 ${battle.supplies.player}"><svg viewBox="0 0 20 20"><path d="M7 6 5 2 10 3 15 2 13 6Q23 18 12 18H8Q-3 18 7 6ZM5 6H15M10 9V15M7 10L10 13 13 10"/></svg><b class="battle-player-supplies">${fmt(battle.supplies.player)}</b></span>
      </div>`:''}
      ${battleWeatherControl(battle.weather)}
      ${ui.battleMoreOpen ? '<div class="battle-more-backdrop" data-action="battle-more-close" aria-hidden="true"></div>' : ''}
      <div class="battle-more">
        <button class="button quiet" type="button" data-action="battle-more" aria-expanded="${ui.battleMoreOpen}" aria-controls="battle-more-menu" ${busy ? 'disabled' : ''}>军令</button>
        <div class="battle-more-menu" id="battle-more-menu" role="group" aria-label="战场操作" ${ui.battleMoreOpen ? '' : 'hidden'}>
          ${isSiege(battle.map)?`<small class="puyang-upkeep">每回合耗粮 ${fmt(upkeep)}</small>`:''}
          ${isSiege(battle.map) && window.AndroidBattleView?.setLandscape
            ? btn(wideBattle?'切换竖屏':'切换横屏','battle-orientation','quiet'):''}
          ${btn('快算本战', 'quick-open', 'quiet')}
          ${musicButton('button quiet')}
          ${btn('音画设置','quality','quiet')}
          ${ui.game.state.practice ? btn('更换战场','front-gallery','quiet')+btn('退出演练','menu','quiet') : btn('保存战局', 'save', 'quiet')}
          ${btn('全军撤退', 'retreat', 'quiet')}
        </div>
      </div>
    </div>
    <p class="battle-objective">${battleObjective(battle)}</p>
    ${isSiege(battle.map)?'':`<dl class="battle-briefing-stats">
      <div><dt>剩余回合</dt><dd>${remaining}<small> / ${limit}</small></dd></div>
      <div class="${battle.supplies.player <= upkeep ? 'is-low' : ''}"><dt>我军粮草</dt><dd class="battle-player-supplies">${fmt(battle.supplies.player)}</dd></div>
      <div><dt>每回合耗粮</dt><dd>${fmt(upkeep)}</dd></div>
    </dl>`}
  </header>`;
}

const battleFigureSlots = { 骑兵: 0, 步兵: 1, 弓兵: 2, 水军: 3, 极兵: 5, 玄兵: 6 };
const officerFigureSlots = {
  貂蝉: { arms: '步兵', slot: 0 },
  黄月英: { arms: '弓兵', slot: 1 },
  孙尚香: { arms: '弓兵', slot: 2 },
  祝融夫人: { arms: '水军', slot: 3, aboard: 7 },
  鲍三娘: { arms: '骑兵', slot: 4 },
  蔡文姬: { arms: '玄兵', slot: 5 },
  甄姬: { arms: '步兵', slot: 6 },
  大乔: { arms: '步兵', slot: 6 },
  小乔: { arms: '水军', slot: 3, aboard: 7 }
};
const unavailableBattleFigureSheets = new Set();

function battleFigure(arms, side = 'player', stance = '', name) {
  const army = arms === '水兵' ? '水军' : arms;
  const officer = officerFigureSlots[name];
  const officerSlot = officer && officer.arms === army ? (stance === 'aboard' ? officer.aboard : officer.slot) : undefined;
  const hasOfficerArt = officerSlot !== undefined;
  const slot = officerSlot ?? (stance === 'aboard' ? 4 : battleFigureSlots[army] ?? 1);
  const column = slot % 4 / 3 * 100;
  const row = Math.floor(slot / 4) * 100;
  const logo = ARMY_LOGOS[stance === 'aboard' ? '水军' : arms] || 'infantry';
  const elite = logo === 'elite';
  const sheet = hasOfficerArt ? `battle-female-officers-${side}-faction.png` :
    elite ? `battle-elite-${side}.png` : `battle-commanders-${side}.png`;
  const fallback = unavailableBattleFigureSheets.has(sheet);
  const artUrl = `--figure-art:url(./src/assets/images/${sheet})`;
  const position = `--figure-col:${column}%;--figure-row:${row}%`;
  const artwork = fallback ? `--figure-fallback:url(${ARMY_ART[logo]})` :
    hasOfficerArt ? `${artUrl};${position}` : elite ? artUrl : position;
  return `<i class="battle-figure${side === 'enemy' ? ' enemy-figure' : ''}${army === '骑兵' ? ' cavalry-figure' : ''}${elite ? ' elite-figure' : ''}${hasOfficerArt ? ' officer-figure' : ''}${fallback ? ' figure-fallback' : ''}" data-figure-sheet="${sheet}" data-figure-logo="${logo}" style="${artwork}" aria-hidden="true"></i>`;
}

function generalPortrait(general, side = 'player') {
  const art = portraitStyle(general.name);
  if (art) return `<span class="general-arm-frame jade-portrait" aria-hidden="true" style="${art}"></span>`;
  return `<span class="general-arm-frame" aria-hidden="true">${battleFigure(general.armsType, side, '', general.name)}</span>`;
}

function battleTroopFill(unit) {
  const ratio = unit.troops / Math.max(1, battleTroopCapacity(unit));
  return `${Math.min(1, Math.max(0, ratio)) * 100}%`;
}

function battleTileFigure(unit, stance) {
  const water = stance ? `<i class="battle-waterline" data-stance="${stance}"></i>` : '';
  const troops = `<span class="battle-troop-bar" style="--troop-fill:${battleTroopFill(unit)}"></span>`;
  return battleFigure(unit.armsType, unit.side, stance, unit.name) + water + troops;
}

function battleDetailUnit(battle) {
  return battle.units.find(unit => unit.id === (battleReplayEnemyId ?? ui.battleInspectId)) ??
    battle.units.find(unit => unit.id === ui.unitId) ??
    battle.units.find(unit => unit.side === 'player' && alive(unit));
}

function battleTerrainChange(delta, combat = false) {
  if (!delta) return { value: '不变', detail: '不变', direction: '' };
  const increase = delta > 0;
  const major = combat && Math.abs(delta) >= 50;
  return {
    value: (increase ? '↑' : '↓').repeat(major ? 2 : 1),
    detail: `${major ? '大幅' : ''}${increase ? '提高' : '降低'}`,
    direction: increase ? 'increase' : 'decrease'
  };
}

function battleTerrainNotice(battle, unit, stance) {
  const { tile, attack, defense, stepCost, plainStepCost, mountSaving, rangeChange } = battleTerrainEffects(battle, unit);
  const effects = [];
  const add = (delta, label, { combat = false, value, detail } = {}) => {
    if (!delta) return;
    const change = battleTerrainChange(delta, combat);
    effects.push({ label, value: value ?? change.value, detail: detail ?? `${label}${change.detail}`, direction: change.direction });
  };
  const combatValue = delta => isSiege(battle.map) ? `${delta>0?'+':''}${delta}%` : undefined;
  const guard=localGuard(unit,tile);
  if(guard)add(guard,'守备',{value:'减伤 '+guard+'%',detail:citySpecialty(unit.fieldOrigin).title+' · 普攻减伤 '+guard+'%'});
  add(attack, '攻击', { combat: true, value:combatValue(attack) });
  add(defense, '防御', { combat: true, value:combatValue(defense) });
  add(rangeChange, '射程', { detail: `普攻范围${rangeChange > 0 ? '扩大' : '缩小'}` });
  add(stepCost - plainStepCost || -mountSaving, '步耗', { value: stepCost,
    detail: mountSaving ? `的卢节省 ${mountSaving} 点，进入该地形每格消耗 ${stepCost} 点移动力`
      : `进入该地形每格消耗 ${stepCost} 点移动力，平原为 ${plainStepCost} 点` });
  if (!effects.length) return null;
  const name = tile === 'city' && isSiege(battle.map) ? '内城核心'
    : tile === 'ford' ? TERRAIN.ford.name
    : stance === 'wading' ? '涉水' : stance === 'aboard' ? '水战' : tile === 'bridge' ? '过桥' : TERRAIN[tile].name;
  return { name, effects, summary: [name, ...effects.map(effect => effect.detail)].join(' · ') };
}

const BATTLE_TERRAIN_SUMMARY = {
  plain: '开阔平地，各兵种使用基础数值。',
  grass: '开阔草地，各项效果与平原相同。',
  mountain: '步兵、弓兵、玄兵据守有利。',
  forest: '步兵、弓兵、玄兵借林木防守。',
  village: '所有兵种驻守时获得防御加成。',
  city: '便于固守，受损武将换日可恢复兵力。',
  camp: '扎营设防的据点，所有兵种防御提高。',
  river: '水军擅长水战，其余兵种涉水不利。',
  ford: '水军每格耗 1 步，其余耗 2 步。交战与施计按河流算。',
  bridge: '可从桥上渡河，水军步耗较低。',
  wall: '部队无法通行，会挡住部分攻势。',
  gate: '穿过城墙的入口，效果与平原相同。'
};

function battleTileDetail(battle, { x, y, hint }) {
  const site=siteAt(battle,x,y);
  const fields=fieldsAt(battle,{x,y});
  if(fields.length)hint=fields.map(f=>(f.side==='player'?'我':'敌')+'·'+formations[f.id].name+' '+f.rounds+'轮').join('  ');
  const kind = tileAt(battle, x, y);
  return `<section class="battle-unit-detail" aria-label="地形详情" aria-live="polite">
    <div class="battle-tile-detail-copy">
      <div><h2>${safe(TERRAIN[kind].name)}</h2><p>${site?siteLabel(site):safe(BATTLE_TERRAIN_SUMMARY[kind])}</p></div>
      ${btn('兵种效果', 'battle-terrain-open', 'quiet')}
    </div>
    <div class="battle-detail-notes"><span class="battle-unit-note">${safe(hint)}</span></div>
  </section>`;
}

function battleTerrainDialog(battle, { x, y }) {
  const kind = tileAt(battle, x, y);
  const effect = (delta, combat = false) => {
    const { value, detail, direction } = battleTerrainChange(delta, combat);
    const shown=isSiege(battle.map)&&combat&&delta?`${delta>0?'+':''}${delta}%`:value;
    return `<td class="battle-terrain-modifier" data-change="${direction}" aria-label="${detail}" title="${detail}">${shown}</td>`;
  };
  const rows = ARMY_ORDER.map(armsType => {
    const { attack, defense, rangeChange, stepCost, plainStepCost } = battleTerrainEffects(battle, { x, y, armsType });
    const cells = Number.isFinite(stepCost) ?
      effect(attack, true) + effect(defense, true) + effect(rangeChange) + effect(stepCost - plainStepCost) :
      '<td colspan="3">无法驻守</td><td>不可通行</td>';
    return `<tr><th scope="row">${armsType}</th>${cells}</tr>`;
  }).join('');
  return `<div class="report-overlay"><section class="report-dialog battle-terrain-dialog" role="dialog" aria-modal="true" aria-labelledby="battle-terrain-title">
    <h2 id="battle-terrain-title">${safe(TERRAIN[kind].name)} · 兵种效果</h2>
    <p>${safe(BATTLE_TERRAIN_SUMMARY[kind])}</p>
    ${fieldsAt(battle,{x,y}).map(f=>`<p><b>${f.side==='player'?'我军':'敌军'} · ${formations[f.id].name} · 剩 ${f.rounds} 轮</b><br>${formations[f.id].description}</p>`).join('')}
    ${siteDetails(siteAt(battle,x,y))}
    <p>以下仅比较地形与平原的差异。</p>
    <div class="battle-terrain-table" role="region" aria-label="各兵种地形效果" tabindex="0">
      <table><thead><tr><th scope="col">兵种</th><th scope="col">攻击</th><th scope="col">防御</th><th scope="col">普攻范围</th><th scope="col">步耗</th></tr></thead><tbody>${rows}</tbody></table>
    </div>
    ${btn('返回地形', 'battle-terrain-close', 'primary')}
  </section></div>`;
}

function equipmentEffects(game, name, { showBonuses = true } = {}) {
  const good = game.good(name);
  if (good?.description && ['孟德新书', '护心镜', '诸葛连弩', '白羽扇', '青囊书', '走舸', '火药弹'].includes(name)) return [good.description, relicText[name]].filter(Boolean);
  return [
    showBonuses && good?.force ? `武力 +${good.force}` : '',
    showBonuses && good?.intelligence ? `智力 +${good.intelligence}` : '',
    showBonuses && good?.speed ? `移动力 +${good.speed}` : '',
    relicText[name],
    Object.hasOwn(EQUIPMENT_ATTACK_MASKS, name) ? '改变普攻范围' : ''
  ].filter(Boolean);
}

function battleEquipment(game, unit, disabled) {
  const equipment = (unit.equipmentNames || []).filter(Boolean);
  if (!equipment.length) return '';
  const trigger = (label, index) => `<button type="button" data-action="battle-equipment" data-index="${index}" aria-controls="battle-equipment-panel" aria-expanded="false"${disabled ? ' disabled' : ''}><span>${safe(label)}</span></button>`;
  return `<div class="battle-equipment" role="group" aria-label="已装备道具">
    <div class="battle-equipment-items">${equipment.map(trigger).join('')}</div>
    <div class="battle-equipment-summary">${trigger(`装备 ${equipment.length}`, 'all')}</div>
    <section class="battle-detail-panel" id="battle-equipment-panel" aria-labelledby="battle-equipment-title" hidden>
      <header><h3 id="battle-equipment-title">已装备道具</h3><button type="button" data-action="battle-equipment-close" aria-label="关闭装备详情">×</button></header>
      <dl>${equipment.map((name, index) => {
        const effects = equipmentEffects(game, name);
        if (name === '绝影') effects.push(unit.shadowUsed ? '本场已脱险' : '本场尚可脱险一次');
        return `<div data-equipment-effect="${index}"><dt>${itemPicture(name)}${safe(name)}</dt><dd>${safe(effects.join(' · ') || game.good(name)?.description || '暂无数值加成')}</dd></div>`;
      }).join('')}</dl>
    </section>
  </div>`;
}

function fitBattleEquipment() {
  const row = app.querySelector('.battle-detail-notes .battle-equipment')?.closest('.battle-detail-notes');
  if (!row) return;
  const equipment = row.querySelector('.battle-equipment');
  const items = equipment.querySelector('.battle-equipment-items');
  const context = row.querySelector('.battle-detail-context');
  equipment.classList.toggle('is-compact', items.getBoundingClientRect().width + context.scrollWidth +
    parseFloat(getComputedStyle(row).columnGap) > row.clientWidth);
}

function toggleBattleDetailPanel(panelId, trigger, restoreFocus = false) {
  const panel = app.querySelector(`#${panelId}`);
  if (!panel) return false;
  const previous = app.querySelector(`[aria-controls="${panelId}"][aria-expanded="true"]`);
  previous?.setAttribute('aria-expanded', 'false');
  if (!trigger || previous === trigger) {
    panel.hidden = true;
    if (restoreFocus) previous?.focus({ preventScroll: true });
    return Boolean(previous);
  }
  trigger.setAttribute('aria-expanded', 'true');
  for (const row of panel.querySelectorAll('[data-equipment-effect]')) {
    row.hidden = trigger.dataset.index !== 'all' && trigger.dataset.index !== row.dataset.equipmentEffect;
  }
  const anchor = trigger.getBoundingClientRect();
  panel.hidden = false;
  const above=anchor.top-16,below=window.innerHeight-anchor.bottom-16;
  const openBelow=above<160 && below>above;
  panel.style.maxHeight = `${Math.max(80,openBelow?below:above)}px`;
  panel.scrollTop=0;
  const bounds = panel.getBoundingClientRect();
  panel.style.left = `${Math.max(8, Math.min(anchor.right - bounds.width, window.innerWidth - bounds.width - 8))}px`;
  panel.style.top = `${openBelow?anchor.bottom+6:Math.max(8,anchor.top-bounds.height-6)}px`;
  return true;
}

const alliedUnit=(battle,unit)=>unit?.side==='player' && battle.mode==='attack' &&
  battle.contingents && unit.originCityId===battle.contingents[1].cityId;

const controlLimitText = '混乱与石阵合计最多连续错过两次行动，伤害照常结算。';

function battleUnitDetail(game, battle, equipmentDisabled) {
  const unit = battleDetailUnit(battle);
  if (!unit) return `<section class="battle-unit-detail is-empty" aria-label="武将详情">
    <p>点选战场上的武将</p>
  </section>`;
  const capacity = Math.max(0, battleTroopCapacity(unit));
  const stance = riverStance(unit, tileAt(battle, unit.x, unit.y));
  const terrain = battleTerrainNotice(battle, unit, stance);
  const experience = unit.experience ?? 0;
  const atMaxLevel = unit.level >= MAX_GENERAL_LEVEL;
  const notes = [
    fireSaving(unit,SKILLS.fire) && '浔阳火营 · 火计省 '+fireSaving(unit,SKILLS.fire)+' 点',
    unit.ember && '业火将蔓延',
    unit.holding && '固守',
    unit.exposed && '裸战易伤',
    unit.guarding && battle.units.some(target => target.id === unit.guarding && alive(target) && activeGuard(battle,target) === unit) && '护卫中',
    activeGuard(battle,unit) && '受护卫',
    hasArt(unit) && (resolveValue(unit) === 100 ? '战意已满' : `战意 ${resolveValue(unit)}`),
    unit.acted ? '已行动' : unit.side === 'player' && canAct(unit) && '可行动'
  ].filter(Boolean);
  const states = [...fieldStatuses(battle,unit),...activeBattleStatuses(unit.status)];
  if (battle.buildRules === 1) {
    for (const state of states) if (preventsAction(state.key)) {
      state.detail = SKILL_CONDITION_TEXT[state.key] + '。' +
        (unit.missedActions === 1 ? '已错过一次行动，至多再错过一次。' : controlLimitText);
    }
  }
  return `<section class="battle-unit-detail battle-combatant-detail" data-side="${unit.side}" aria-label="武将详情" aria-live="polite">
    <span class="battle-detail-portrait" aria-hidden="true">${generalPortrait(unit, unit.side)}</span>
    <div class="battle-detail-head">
      <div class="battle-detail-name">
        <h2>${safe(unit.name)}</h2>
        ${unit.side === 'enemy' ? '<span class="battle-detail-faction">敌军</span>' : alliedUnit(battle,unit) ? '<span class="battle-detail-faction">盟军</span>' : ''}
        ${unit.buildRules||activeBranch(unit)||unit.mastery||unit.potential?`<button class="battle-detail-arms branch-trigger" data-action="branch-info" aria-controls="branch-panel" aria-expanded="false">${armyTitle(unit)}</button>
          <section class="battle-detail-panel" id="branch-panel" aria-labelledby="branch-title" hidden>
            <header><h3 id="branch-title">${armyTitle(unit)}${unit.branch?' · '+branches[unit.branch].title:''}</h3><button type="button" data-action="branch-close" aria-label="关闭进阶说明">×</button></header>
            ${ratingStrip(unit)}
            ${unit.buildRules?traitsFor(unit).map(t=>`<p><strong>${unit.level>=18?'精通 · ':''}${safe(t.name)}</strong>　${safe(liveTraitText(t,unit))}</p>`).join(''):''}
            ${fieldPath(unit)?`<p><strong>${fieldStudy[fieldPath(unit)][0]}</strong>　${fieldStudy[fieldPath(unit)][1]}</p>`:''}
            ${unit.branch?`<p>${branches[unit.branch].text}</p><p>战法联动 · ${schoolText(unit.branch)}</p>`:''}
            ${unit.potential?`<p><strong>突破 · ${potentials[unit.potential][0]}</strong>　${potentials[unit.potential][1]}</p>`:''}
            ${unit.mastery?`<p><strong>${talents[unit.mastery][0]}</strong>　${talents[unit.mastery][1]}</p>`:''}
          </section>`:`<span class="battle-detail-arms">${safe(armyName(unit.armsType) || '步兵')}</span>`}
        <span class="battle-level">LV.${safe(unit.level || 1)}</span>
        ${states.length ? `<div class="battle-status-control">
          <button type="button" class="battle-status-trigger" data-action="battle-status-info" aria-controls="battle-status-panel"
            aria-expanded="false" aria-label="持续状态：${safe(states.map(({ name }) => name).join('、'))}"${equipmentDisabled ? ' disabled' : ''}>
            <span class="battle-status-labels" aria-hidden="true">${states.map(({ key, name }) =>
              `<span class="battle-state-${key}">${name}</span>`).join('')}</span>
          </button>
          <section class="battle-detail-panel" id="battle-status-panel" aria-labelledby="battle-status-title" hidden>
            <header><h3 id="battle-status-title">持续状态</h3><button type="button" data-action="battle-status-close" aria-label="关闭状态详情">×</button></header>
            <dl>${states.map(({ key, name, detail }) => `<div><dt class="battle-state-${key}">${name}</dt><dd>${safe(detail || SKILL_CONDITION_TEXT[key])}</dd></div>`).join('')}</dl>
          </section>
        </div>` : ''}
      </div>
      <dl class="battle-detail-attributes">
        ${unit.leadership==null?'':`<div><dt aria-label="统率">统</dt><dd>${fmt(unit.leadership)}</dd></div>`}
        <div><dt aria-label="武力">武</dt><dd>${fmt(unit.force)}</dd></div>
        <div><dt aria-label="智力">智</dt><dd>${fmt(unit.intelligence)}</dd></div>
      </dl>
    </div>
    <div class="battle-detail-meters">
      <div class="battle-detail-stat"><label for="battle-detail-troops">兵力</label>
        <strong>${fmt(unit.troops)} / ${fmt(capacity)}</strong>
        <progress id="battle-detail-troops" class="battle-detail-troops" max="${capacity || 1}" value="${unit.troops}"></progress></div>
      <div class="battle-detail-stat"><label for="battle-detail-mp">计谋点</label>
        <strong>${fmt(unit.mp)} / ${fmt(unit.maxMp)}</strong>
        <progress id="battle-detail-mp" class="battle-detail-mp" max="${unit.maxMp || 1}" value="${unit.mp}"></progress></div>
      <div class="battle-detail-stat"><label for="battle-detail-experience">等级经验</label>
        <strong>${atMaxLevel ? '已满级' : `${experience} / ${GENERAL_LEVEL_EXPERIENCE}`}</strong>
        <progress id="battle-detail-experience" max="${GENERAL_LEVEL_EXPERIENCE}" value="${atMaxLevel ? GENERAL_LEVEL_EXPERIENCE : experience}"></progress></div>
    </div>
    ${terrain || notes.length || unit.equipmentNames?.some(Boolean) ? `<div class="battle-detail-notes">
      <div class="battle-detail-context"${terrain || notes.length ? ' tabindex="0" role="group" aria-label="行动状态和地形效果"' : ''}>
        ${terrain ? `<span class="battle-terrain-status">${safe(terrain.name)}</span>${terrain.effects.map(effect =>
        `<span title="${safe(effect.detail)}" aria-label="${safe(effect.detail)}">${safe(effect.label)} <b class="battle-terrain-modifier" data-change="${effect.direction}">${safe(effect.value)}</b></span>`).join('')}` : ''}
        ${notes.map(note => `<span class="battle-unit-note">${safe(note)}</span>`).join('')}
      </div>
      ${battleEquipment(game, unit, equipmentDisabled)}
    </div>` : ''}
  </section>`;
}

function battleSkillDiagram(skill) {
  if (skill.target === 'none') return '';
  const watch=skill.id==='hawkWatch';
  const banner=isFormation(skill.id) && skill.target==='ally';
  const rows = banner?['00100','01110','11111','01110','00100']:skill.mask || SKILL_MASKS[skill.id];
  const center = Math.floor(rows.length / 2);
  const cells = rows.flatMap((row, y) => [...row].map((cell, x) => {
    if (y === center && x === center) return '<span class="battle-skill-caster">将</span>';
    return cell === '1' ? '<span class="battle-skill-target"></span>' : '<span></span>';
  })).join('');
  const target = skill.target === 'ally' ? '我军' : '敌军';
  return `<figure class="battle-skill-diagram">
    <div class="battle-skill-grid" data-target="${watch?'enemy':skill.target}" style="--skill-grid-size:${rows.length}" aria-hidden="true">${cells}</div>
    <figcaption data-target="${watch?'enemy':skill.target}">
      <strong>${watch?'反制范围':banner?'护持范围':skill.id==='eightGates'?'布阵距离':'施法范围'}</strong>
      <span><i class="battle-skill-caster" aria-hidden="true"></i>施法武将</span>
      <span><i class="battle-skill-target" aria-hidden="true"></i>${watch?'敌方施计格':banner?'受益友军格':'可选'+target+'格'}</span>
      ${!banner && rows[center][center] === '1' ? '<small>也可选自己</small>' : ''}
      <small>${banner?'以自身为阵心，随将移动。':skill.id==='eightGates'?'以目标为阵心，向外两格。':'目标还须满足下方条件。'}</small>
    </figcaption>
  </figure>`;
}

function skillInfoContent(skill, reason, caster) {
  const awakening=awakenings[skill.id];
  const branch=awakening && activeBranch(caster);
  const { effects, conditions } = battleSkillInfo(skill.id, skill.level);
  const base = SKILLS[skill.id];
  if (caster.buildRules === 1 && preventsAction(base.condition))
    conditions.push(controlLimitText);
  const cost = tacticCost(caster, base);
  const refund = tacticRefund(caster, cost);
  const fire=fireSaving(caster,base);
  const saving=talentSaving(caster,base);
  const talent=saving && traitsFor(caster).find(t=>t.label===base.name);
  const reductions=cost<base.cost ? [
    advisorSaving(caster,base) && '军师省 1 点',
    controlSaving(caster,base) && '鬼谷子省 2 点',
    talent && talent.name+'省 '+saving+' 点',
    tacticSaving(caster) && '巧算省 '+tacticSaving(caster)+' 点',
    hasRelic(caster,'孙子兵法') && '孙子兵法省 2 点',
    fire && '浔阳火营省 '+fire+' 点'
  ].filter(Boolean).join('，')+'。'+(cost===3?'减耗后最低 3 点。':'') : '';
  const extra=[];
  if(!skill.resolveCost){
    if(!usesRatings(caster))extra.push('施计失败也会消耗计谋点和本回合行动。');
    if(skill.target==='enemy')extra.push('被鹰视狼顾反制时，仍消耗计谋点和本回合行动。');
  }
  if(caster.buildRules || !caster.side && caster.path) {
    if(skill.id==='trap'){
      if(caster.armsType==='玄兵' && skill.level===3)extra.push('未满 6 级须与未受混乱或石化的异兵种友军相邻。');
      extra.push('城墙阻断，已定身或有奇门的目标免疫。');
    }
    if(skill.id==='volley' && ['水军','水兵'].includes(caster.armsType))
      extra.push(skill.level===3?'上岸后与未受混乱或石化的异兵种友军相邻才能协射，城墙阻断。':'水军施放飞矢时受城墙阻挡。');
    if(talent)extra.push(talent.name+' · '+liveTraitText(talent,caster)+'叠加减耗后最低 3 点。');
  }
  return `${reason ? `<p class="battle-skill-unavailable">${safe(reason)}</p>` : ''}
      ${battleSkillDiagram(skill)}
      <dl class="skill-info-details">
        <div><dt>效果</dt><dd>${safe(effects)}${skill.target==='enemy' && (skill.power || skill.id==='fireArrows') && skill.id!=='duel' ? (isPhysical(skill.id)?' 按物攻与物防结算。':' 按谋攻与谋防结算。'):''}</dd></div>
        ${branch ? `<div><dt>流派</dt><dd><strong>${branches[branch].name}</strong><br>${schoolText(branch)}</dd></div>` : ''}
        ${awakening ? `<div><dt>觉醒</dt><dd><strong>${caster.level>=AWAKEN_LEVEL?'已觉醒':AWAKEN_LEVEL+' 级自动觉醒'} · ${awakening.name}</strong><br>${awakening.description}</dd></div>` : ''}
        <div><dt>消耗</dt><dd>${skill.resolveCost ? `消耗 100 战意与本次行动，必定成功。首回合 ${openingResolve(caster)}，此后每轮 +8。命中 +15，救治 +12，击溃再加 15。受击 +8，每轮两次为限。绝技不回充。` : `${cost} 计谋点及本回合行动。${cost<base.cost?`原需 ${base.cost} 点。`:''}${reductions}${refund?`施计成功后白羽扇返还 ${refund} 点。`:''}`}</dd></div>
        <div><dt>条件</dt><dd><ul>${[...extra,...conditions].map(condition => `<li>${safe(condition)}</li>`).join('')}</ul></dd></div>
      </dl>`;
}

function battleSkillDialog(battle, chosen, id) {
  const skill = availableSkills(battle, chosen).find(item => item.id === id);
  if (!skill) return '';
  const reason = skillUnavailableReason(battle, chosen, id);
  return `<div class="report-overlay" data-action="battle-skill-info-close">
    <section class="report-dialog battle-skill-dialog" role="dialog" aria-modal="true" aria-labelledby="battle-skill-info-title">
      <h2 id="battle-skill-info-title">${safe(skill.name)}</h2>
      <div class="battle-skill-copy">${skillInfoContent(skill, reason, chosen)}</div>
      ${btn('返回计谋', 'battle-skill-info-close', 'primary')}
    </section>
  </div>`;
}

function battleSkillOption(battle, chosen, item) {
  const reason = skillUnavailableReason(battle, chosen, item.id);
  const hint = reason || (counterField(battle, chosen, item) ? '会被反制' : '');
  const cost = item.resolveCost
    ? `${chosen.level >= AWAKEN_LEVEL ? awakenings[item.id].name + '·' : ''}战意 ${resolveValue(chosen)} / ${item.resolveCost}`
    : `${item.cost} 计谋点`;
  return `<div class="battle-skill-option${item.resolveCost ? ' is-art' : ''}">
    <button data-action="battle-skill-pick" data-id="${item.id}" ${reason ? 'disabled' : ''}>
      <strong>${safe(item.name)}</strong><small>${safe(cost)}${hint ? `<span class="battle-skill-list-reason">${safe(hint)}</span>` : ''}</small>
    </button>
    <button type="button" data-action="battle-skill-info" data-id="${item.id}" aria-label="查看${safe(item.name)}说明" aria-haspopup="dialog">ⓘ</button>
  </div>`;
}

function battleArtComparison(forecast, skill) {
  const {blocked,normalLoss,normalTotal,artTotal} = forecast.comparison;
  const reason = blocked === '目标不在攻击范围' ? '超出普攻范围' : blocked;
  return `<table class="art-damage" aria-label="普攻与绝技预计兵损">
    <thead><tr><th>预计兵损</th><th>主目标</th><th>合计</th></tr></thead>
    <tbody>
      <tr><th scope="row">普攻</th>${reason ? `<td colspan="2">${safe(reason)}</td>` :
        `<td>${fmt(normalLoss)}</td><td>${fmt(normalTotal)}</td>`}</tr>
      <tr><th scope="row">绝技 <small>战意 ${skill.resolveCost}</small></th>
        <td>${fmt(forecast.losses)}</td><td>${forecast.additionalTargets ? `<small>共 ${forecast.additionalTargets + 1} 队</small> ` : ''}${fmt(artTotal)}</td></tr>
    </tbody>
  </table>`;
}

function battleDock(game, battle, chosen, { attackReady, showAttackRange, targetingSkill }) {
  const busy = ui.battleAnimating || autoEnemyTurnPending;
  const active = canAct(chosen) && !busy && !autoBattleEnabled;
  const skills = !busy && !autoBattleEnabled ? availableSkills(battle, chosen) : [];
  const mode = ui.battleMode;
  const preview = ui.battlePreview;
  const target = preview && battle.units.find(unit => unit.id === preview.targetId);
  const forecast = active && preview?.attackerId === chosen.id && game.battleStrikePreview(chosen, target, preview.skillId);
  let context;
  if (forecast) {
    const skill = SKILLS[preview.skillId];
    const pair=isPhysical(preview.skillId)?['物攻','物防']:['谋攻','谋防'];
    const matchup=usesRatings(chosen) && (!skill || skill.target==='enemy' && (skill.power || preview.skillId==='fireArrows') && preview.skillId!=='duel')
      ? pair[0]+combatRatings(chosen)[pair[0]]+' 对 '+pair[1]+combatRatings(target)[pair[1]] : '';
    const impact = forecast.comparison || skill?.condition==='rout' ? '' : forecast.healing ? `恢复 ${fmt(forecast.healing)} 兵` :
      forecast.losses || !skill ? `${fmt(forecast.losses)} 兵` : '';
    const support = skill?.guards?'相邻时分担一半普攻伤害':({bridgeStand:'固守并反击',redCliffs:'下回合向相邻敌军蔓延'})[preview.skillId];
    const results = [impact, forecast.note, ...(forecast.awakening?.lines || []), support, forecast.landing && '穿至目标身后', cleansingArt(preview.skillId) && '救治并解除异常', ...forecast.secondary.map(h => safe(`${h.reason} · ${h.unit.name} −${fmt(h.losses)}${h.escaped?'（绝影脱险）':''}`)), forecast.supplyLoss && `损失 ${fmt(forecast.supplyLoss)} 粮`,
      skill?.condition==='dread' ? (!forecast.defeated || forecast.additionalTargets>0) && '震慑一轮 · 定身降攻' :
        skill && (skill.condition==='rout' || !forecast.defeated) && SKILL_CONDITION_TEXT[effectiveCondition(target,skill)],
      !forecast.comparison && forecast.additionalTargets && (forecast.combinedHealing ? `共 ${forecast.additionalTargets+1} 队恢复 ${fmt(forecast.combinedHealing)} 兵` : forecast.combinedLoss ? `共 ${forecast.additionalTargets+1} 队损失 ${fmt(forecast.combinedLoss)} 兵` : `另波及 ${forecast.additionalTargets} 个目标`),
      (!skill || skill.resolveCost) && forecast.defeated && '目标将失能']
      .filter(Boolean);
    const result = forecast.countered ? safe(forecast.note) : skill?.resolveCost ? results.map(text=>`<span${forecast.awakening?.exposed && text.startsWith?.('裸战')?' class="art-risk"':''}>${safe(text)}</span>`).join('') :
      results.map(text=>text===forecast.note?text.split(' · ').map(label=>`<span class="forecast-tag">${safe(label)}</span>`).join(' · '):text).join(' · ');
    context = `<section class="battle-forecast${skill?.resolveCost?' art-forecast':''}" aria-labelledby="battle-forecast-title">
      <h2 id="battle-forecast-title">${safe(preview.skillId ? SKILLS[preview.skillId].name : '攻击预览')}
        <span class="battle-forecast-matchup"><span>${safe(chosen.name)} <b class="battle-level">LV.${safe(chosen.level || 1)}</b></span>
          ${chosen.id!==target.id?`<span>→ ${safe(target.name)} <b class="battle-level">LV.${safe(target.level || 1)}</b></span>`:''}</span></h2>
      ${forecast.comparison ? battleArtComparison(forecast, skill) : ''}
      ${forecast.comparison && !result ? '' : `<dl><div><dt>${forecast.comparison?'附加效果':forecast.countered?'必被反制':preview.skillId==='tenVictories'?'集火效果':forecast.field ? '阵法范围' : skill?.resolveCost ? skill.target==='ally'?'施展效果':'目标损失' : skill ? '施计效果' : '目标预计损失'}</dt><dd>${result}</dd></div>
        ${skill && !skill.resolveCost && !forecast.countered ? `<div><dt>消耗</dt><dd>${forecast.cost} 点${forecast.refund?` · 返还 ${forecast.refund} 点`:''}</dd></div>` : ''}</dl>`}
      ${forecast.countered?'':`<div class="ft-outcome">
        ${matchup?`<span>${matchup}</span>`:''}
        ${!skill?`<strong>${safe(chosen.armsType)} → ${safe(target.armsType)} · 普攻倍率 ${matchupPercent(chosen,target)}%</strong>`:''}
        ${skill?.condition!=='rout' && (forecast.healing||forecast.losses||!skill)?`<span>目标兵力 ${fmt(target.troops)} → ${fmt(target.troops-forecast.losses+forecast.healing)}</span>`:''}
        ${!skill?`<span>${forecast.chance?safe(forecast.counterUnit)+'反击 '+Math.round(forecast.chance*100)+'% · 若触发损失 '+fmt(forecast.counterLoss)+' 兵（余 '+fmt(chosen.troops-forecast.counterLoss)+'）':'不会反击'}</span>`:''}
        ${forecast.nearby?.length?`<span>波及 · ${forecast.nearby.map(h=>safe(h.name)+(h.change?' '+(h.change>0?'+':'')+h.change:'')).join('、')}</span>`:''}
      </div>`}
      <div class="battle-forecast-actions">${btn('取消', 'battle-preview-cancel', 'quiet')}${btn(forecast.countered?'耗计破阵':skill?.resolveCost ? '施展绝技' : preview.skillId ? '确认施计' : '确认攻击', 'battle-preview-confirm', 'primary')}</div>
    </section>`;
  } else if (skills.length && mode === 'skills') {
    context = `<section class="battle-command-tray is-skills" aria-label="计谋"><div class="battle-context-head"><strong>选择计谋</strong>${btn('返回', 'battle-skill-close', 'quiet')}</div>
      <div class="battle-skill-list">${skills.map(item => battleSkillOption(battle, chosen, item)).join('')}</div></section>`;
  }
  const choose = (label, action, checked, disabled) => `<button data-action="${action}" aria-pressed="${checked}" ${disabled ? 'disabled' : ''}>${label}</button>`;
  return `<aside class="battle-side" aria-label="战场武将与军令">
    ${ui.battleInspectTile ? battleTileDetail(battle, ui.battleInspectTile) : battleUnitDetail(game, battle, busy || !!context || autoBattleEnabled)}
    ${context ? `<div class="battle-context-panel">${context}</div>` : ''}
    <div class="battle-action-bar"${context ? ' inert' : ''}${autoBattleEnabled ? ' data-auto-slot aria-hidden="true"' : ''}>
      <div class="battle-order-row" role="group" aria-label="武将行动">
        ${chosen?.moved ? `<button data-action="battle-undo" aria-label="撤回移动" ${active ? '' : 'disabled'}>撤回</button>` : choose('移动', 'battle-move', mode === 'move' && !!active, !active)}
        ${choose('攻击', 'battle-attack', showAttackRange, !active || !attackReady)}
        ${choose('计谋', 'battle-skill-open', Boolean(targetingSkill), !skills.length)}
        ${btn('待机', 'battle-wait', 'quiet', !active)}
      </div>
      <div class="battle-turn-controls" role="group" aria-label="全军行动">
        <button class="battle-auto-toggle" ${autoBattleEnabled ? 'disabled' : `data-action="battle-auto-toggle" ${busy ? 'disabled' : ''}`} aria-label="自动作战">自动</button>
        <button class="battle-end-turn" data-action="battle-turn" ${busy || autoBattleEnabled ? 'disabled' : ''}>${busy ? '进行中' : '结束回合'}</button>
      </div>
    </div>
  </aside>`;
}

function battleLoadingScreen(battle) {
  const from = safe((battle.attackSourceIds ?? [battle.fromId]).map(id => ui.game.city(id)?.name).join('、'));
  const to = safe(ui.game.city(battle.toId)?.name);
  return `<section class="battle-loading" aria-labelledby="battle-loading-title">
    <div class="battle-loading-brief">
      <p class="battle-loading-route">${from} <span aria-hidden="true">⟶</span> ${to}</p>
      <h1 id="battle-loading-title" tabindex="-1">${battle.mode==='defend'?'守卫':'攻取'}${to}</h1>
      <p class="battle-loading-objective">${battleObjective(battle)}</p>
      ${battle.command?.notice?.opening?`<p class="battle-opening-report">${safe(battle.command.notice.text)}</p>`:''}
      <div class="battle-loading-progress">
        <p role="status">正在绘制战场</p><span aria-hidden="true">0%</span>
      </div>
      <progress max="100" value="0" aria-label="战场加载进度"></progress>
    </div>
  </section>`;
}

async function revealBattle(terrain) {
  const overlay = app.querySelector('.battle-loading');
  const title = overlay.querySelector('h1');
  const progress = overlay.querySelector('progress');
  const label = overlay.querySelector('[role="status"]');
  const percent = overlay.querySelector('.battle-loading-progress span');
  title.focus({ preventScroll: true });

  let completed = 0;
  const advance = () => {
    progress.value = Math.round(++completed / 3 * 100);
    percent.textContent = `${progress.value}%`;
  };
  const sheets = new Set(Array.from(app.querySelectorAll('[data-figure-sheet]'), figure => figure.dataset.figureSheet));
  const figures = Array.from(sheets, async sheet => {
    const sprite = new Image();
    sprite.src = new URL(`./assets/images/${sheet}`, import.meta.url).href;
    try {
      await sprite.decode();
    } catch (error) {
      console.warn('武将图集载入失败', error);
      unavailableBattleFigureSheets.add(sheet);
      for (const figure of app.querySelectorAll(`[data-figure-sheet="${sheet}"]`)) {
        figure.style.setProperty('--figure-fallback', `url(${ARMY_ART[figure.dataset.figureLogo]})`);
        figure.classList.add('figure-fallback');
      }
    }
  });
  await Promise.all([
    terrain.then(() => {
      advance();
      if (completed < 2) label.textContent = '正在集结武将';
    }),
    Promise.all(figures).then(advance)
  ]);
  label.textContent = '正在准备战场界面';
  await new Promise(resolve => requestAnimationFrame(resolve));
  advance();
  label.textContent = '即将进入战场';
  await new Promise(resolve => requestAnimationFrame(resolve));

  const shell = app.querySelector('.battle-shell');
  const restoreFocus = document.activeElement === title;
  battleLoading = false;
  shell.inert = false;
  overlay.remove();
  if(acceptBattleDelegation())return;
  if (restoreFocus) shell.querySelector('.battle-grid .tile.selected')?.focus({ preventScroll: true });
}

function defenseCandidates(game,city) {
  return game.battleDefenders(city).sort((a,b)=>compareOfficerTroops(game,a,b));
}

function defenseDeployment(game, battle) {
  const city = game.city(battle.toId);
  const { selectedIds } = battle.deployment;
  const candidates=defenseCandidates(game,city);
  const guard=candidates.find(u=>u.id===selectedIds[0]);
  const troops=candidates.reduce((n,u)=>n+(selectedIds.includes(u.id)?u.troops:0),0);
  const need=fieldUpkeep(battle,'player',troops);
  const food=battle.supplies.player;
  const turns=need?Math.ceil(food/need):Infinity;
  const limit=defenseLimit(battle);
  const full=selectedIds.length===Math.min(limit,candidates.length);
  const bulk=full?'清空':candidates.length<=limit?'全选':selectedIds.length?'补至 '+limit+' 将':'选前 '+limit+' 将';
  const attackers=battle.contingents ? battle.contingents.map(c=>safe(c.ruler)).join('、')+'两路合围 · '+battle.units.length+' 将' :
    safe(battle.attackerOwner)+'军 '+battle.units.length+' 将 · 主将'+safe(battle.units[0].name);
  const ranked = candidates.map(general => ({
    general, available: true, reason: selectedIds[0] === general.id ? '镇守核心' : ''
  }));
  return `<div class="order-overlay strategy-order-overlay"><section class="order-dialog strategy-order-sheet expedition-sheet" role="dialog" aria-modal="true" aria-labelledby="defense-title">
    <header class="task-head defense-head">
      <div class="task-bar"><button data-action="save">存档</button><h2 style="--title-chars:5" id="defense-title">守卫${safe(city.name)}</h2>
        <button type="button" data-action="tactic-map" aria-haspopup="dialog">战术</button></div>
      <div class="task-subtitle">${attackers}</div>
    </header>
    <div class="strategy-order-scroll">
      <div class="defense-pick"><span>首位守核心 · 最多 ${limit} 将</span>
        <button type="button" data-action="defense-bulk">${bulk}</button></div>
      ${companyPicker(game,city,battle.deployment,true)}
      ${battle.command && battle.map.scene!==PUYANG?`<button type="button" class="defense-formation" data-action="defense-formation" aria-pressed="${battle.deployment.recommend}">
        <strong>${battle.deployment.recommend?'✓ ':''}推荐布阵</strong>
        <span>${battle.deployment.recommend?'按来路和兵种安排接应':'按选将顺序驻守原阵位'}</span></button>`:''}
      ${battleTactic(battle.map?.tactic)}
      ${orderPeople(game, ranked, battle.deployment, '按当前兵力', '可守城', 'choose-defender')}
    </div>
    <footer class="strategy-order-dock">
      <div class="defense-strength" aria-live="polite">
        <div><strong>${guard?'核心 · '+safe(guard.name):'待选守将'}</strong>${bondButton(game,battle.deployment,city,true)}<strong>已选 ${selectedIds.length} 将 · ${fmt(troops)} 兵</strong></div>
        <div><span>军粮 ${fmt(food)}${need?' · 每回合耗 '+need:''}</span>
          <span class="${turns<=8?'is-low':''}">${!guard?'':turns<battle.turnLimit?'预计第 '+turns+' 回合粮尽':'粮够 '+battle.turnLimit+' 回合'}</span></div>
      </div>
      <div class="strategy-sheet-actions has-single-action">
        <button class="button campaign-touch primary" data-action="deploy-defenders" ${selectedIds.length ? '' : 'disabled'}>确认守城</button></div>
    </footer>
  </section></div>${saveManager()}`;
}

function battleMoveGrid(tiles, { width, height }) {
  if (!tiles.length) return '';
  const edges = new Set();
  for (const { x, y } of tiles) {
    edges.add(`M${x} ${y}h1`);
    edges.add(`M${x} ${y + 1}h1`);
    edges.add(`M${x} ${y}v1`);
    edges.add(`M${x + 1} ${y}v1`);
  }
  return `<svg class="battle-move-grid" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
    <path d="${[...edges].join('')}" vector-effect="non-scaling-stroke"/>
  </svg>`;
}

function enemySupplyDisplay(intel) {
  if (!intel) return '敌粮未知';
  return `<b>敌粮 ${fmt(intel.amount)}</b> <small>第 ${fmt(intel.round)} 回合查明</small>`;
}

function puyangRoster(battle, side) {
  const units=battle.units.filter(u=>u.side===side&&alive(u));
  const locked=autoBattleEnabled||ui.battleAnimating||ui.battlePreview||ui.battleMode==='skills';
  const heading=side==='player'?'我军':'敌军';
  const inspect=battleDetailUnit(battle);
  return `<aside class="reed-army" data-side="${side}" aria-label="${heading}名册">
    <header><strong>${heading}</strong><span>${units.length} 将</span><b>${fmt(units.reduce((n,u)=>n+u.troops,0))} 兵</b></header>
    <div class="reed-roll">${units.map(u=>{
      const core=tileAt(battle,u.x,u.y)==='city';
      const state=core?'守核心':u.acted?'已行动':alliedUnit(battle,u)?'盟军':TERRAIN[tileAt(battle,u.x,u.y)].name;
      return `<button data-action="puyang-locate" data-x="${u.x}" data-y="${u.y}" aria-pressed="${u===inspect}" ${locked?'disabled':''}>
        ${generalPortrait(u,side)}
        <strong>${safe(u.name)}</strong><span class="${core?'is-core':''}">${state}</span>
        <span>${safe(armyName(u.armsType))}</span><b>${fmt(u.troops)}</b>
        <i style="--remaining:${battleTroopFill(u)}"></i>
      </button>`;
    }).join('')}</div>
  </aside>`;
}

function battleScreen() {
  const g = ui.game, b = ui.battleReplay || g.battle;
  if (!b) { ui.screen = 'game'; return gameScreen(); }
  if (b.deployment) return defenseDeployment(g, b);
  const to = g.city(b.toId);
  const dialogOpen = quickOpen || ui.battleOverviewOpen || ui.battleLogOpen || ui.saveMenu || ui.retreatConfirm || ui.battleTerrainOpen || ui.battleSkillInfoId;
  if (!ui.unitId && !ui.battleReplay && !ui.battleAnimating && !autoBattleEnabled) {
    const selected = b.units.find(unit => unit.side === 'player' && canAct(unit));
    ui.unitId = selected?.id || null;
    if (selected?.moved) ui.battleMode = battleMarchMode(selected, battleCombatOptions(b, selected));
  }
  const chosen = b.units.find(u => u.id === ui.unitId && u.side === 'player' && alive(u));
  const active = !ui.battleReplay && canAct(chosen);
  const canShowRanges = active && !ui.battleAnimating && !autoEnemyTurnPending && !autoBattleEnabled;
  const afterMove = canShowRanges && chosen.moved && ['move', 'attack'].includes(ui.battleMode);
  const options = battleCombatOptions(b, chosen);
  const { attackReady, targetedSkills } = options;
  const moveTiles = canShowRanges && ui.battleMode === 'move' ? reachableTiles(b, chosen) : [];
  const rangePoints = cells => new Set(cells.map(({ x, y }) => `${x},${y}`));
  const moves = new Map(moveTiles.map(tile=>[`${tile.x},${tile.y}`,tile]));
  const targetingSkill = canShowRanges ? battleTargetingSkill(b, chosen, options) : null;
  const skill = SKILLS[targetingSkill];
  const showAttackRange = canShowRanges && attackReady && !targetingSkill && (afterMove || ui.battleMode === 'attack');
  const attackCoverage = rangePoints(showAttackRange ? rangeCells(b, chosen) : []);
  const skillCoverage = rangePoints(targetedSkills.includes(targetingSkill) ? rangeCells(b, chosen, targetingSkill) : []);
  const previewTarget = b.units.find(unit => unit.id === ui.battlePreview?.targetId);
  const fieldPreview=previewTarget && chosen && isFormation(ui.battlePreview?.skillId) ?
    makeField(ui.battlePreview.skillId,chosen,previewTarget) : null;
  const friendlyArea=rangePoints((b.formations||[]).filter(f=>f.side==='player').flatMap(f=>fieldCells(b,f)));
  const hostileArea=rangePoints((b.formations||[]).filter(f=>f.side==='enemy').flatMap(f=>fieldCells(b,f)));
  const rangeOverlays = [], targetOverlays = [];
  const occupants = battleOccupants(b);
  const tiles = Array.from({ length: b.map.width * b.map.height }, (_, i) => {
    const x = i % b.map.width, y = Math.floor(i / b.map.width), unit = occupants[i];
    const terrain = b.map.tiles[y][x], info = TERRAIN[terrain];
    if(!terrain)return '<button class="tile outside-survey" disabled aria-hidden="true" tabindex="-1"></button>';
    const stance = unit ? riverStance(unit, terrain) : '';
    const point = `${x},${y}`;
    const inAttackRange = attackCoverage.has(point), inSkillRange = !fieldPreview && skillCoverage.has(point);
    const attackCheck = inAttackRange && unit?.side === 'enemy';
    const skillCheck = targetingSkill && unit && unit.side === (skill.target === 'ally' ? 'player' : 'enemy')
      && skillRangeContains(b, chosen, targetingSkill, unit);
    const attackFailure = attackCheck ? attackError(b, chosen, unit) : null;
    const skillFailure = skillCheck ? skillUnavailableReason(b, chosen, targetingSkill, unit) : null;
    const attackTarget = attackCheck && !attackFailure;
    const skillTarget = skillCheck && !skillFailure;
    const validTarget = attackTarget || skillTarget;
    const rangeTarget = validTarget && (inAttackRange || inSkillRange);
    const previewed = unit && previewTarget?.id === unit.id;
    const blocked = !validTarget && (attackFailure || skillFailure);
    if (inAttackRange || inSkillRange) {
      const overlay = ['battle-range-cell', inAttackRange ? 'battle-range-attack' : 'battle-range-skill',
        !rangeTarget && 'is-range-hint', rangeTarget && previewed && 'is-previewed']
        .filter(Boolean).join(' ');
      const layer = rangeTarget ? targetOverlays : rangeOverlays;
      const mark = rangeTarget ? '<span class="battle-range-mark"></span>' : '';
      layer.push(`<span class="${overlay}" style="grid-area:${y + 1}/${x + 1}">${mark}</span>`);
    }
    const friendly = unit?.side === 'player';
    const state = friendly && !actionBlocked(unit) ? (unit.acted ? '已行动' : '可行动') : '';
    const commander = unit && (b.attackCommanderIds ?? [`${b.mode === 'attack' ? 'player' : 'enemy'}-0`]).includes(unit.id);
    const origin = b.attackSourceIds?.length > 1 && unit?.originCityId != null ? g.city(unit.originCityId)?.name : '';
    const defenseGroup = unit?.defenseGroup === 0 ? '城防主队' : unit?.defenseGroup === 1 ? '侧翼守军' : '';
    const ally=alliedUnit(b,unit);
    const details = unit ? [ally ? b.contingents[1].ruler+'盟军' : friendly ? '我方' : '敌方', origin ? `${origin}一路` : defenseGroup, commander ? '出征主帅' : '', unit.name, `等级 ${unit.level || 1}`, armyTitle(unit), `${fmt(unit.troops)}兵`, state,
      battleTerrainNotice(b, unit, stance)?.summary, ...battleStatusNames(unit.status), ...fieldStatuses(b,unit).map(s=>s.name)].filter(Boolean) : [];
    const moveHere = moves.has(point);
    const moveData = isSiege(b.map) ? moves.get(point) : null;
    const actionHint = skillTarget ? '可点击施计' : attackTarget ? '可预览攻击'
      : blocked || (moveHere ? '可移动到此格' : '');
    const classes = [
      'tile', `terrain-${terrain}`, moveHere && 'reachable',
      friendlyArea.has(point) && 'field-friendly', hostileArea.has(point) && 'field-hostile',
      (inAttackRange || inSkillRange) && 'range-covered',
      inAttackRange && 'range-attack', inSkillRange && 'range-skill',
      validTarget && 'targetable', skillTarget && 'skill-target', rangeTarget && 'range-target', previewed && 'preview-target',
      blocked && 'range-blocked', unit?.side, friendly && (canAct(unit) ? 'unit-ready' : 'unit-acted'),
      unit?.id === ui.battleInspectId && !previewed && 'is-inspected',
      ui.battleInspectTile?.x === x && ui.battleInspectTile.y === y && 'is-terrain-inspected',
      unit && chosen?.id === unit.id && 'selected', x === b.map.objective.x && y === b.map.objective.y && 'objective'
    ].filter(Boolean).join(' ');
    const mark=commander || ally ? `<span class="battle-commander-mark${ally?' is-ally':''}" aria-hidden="true">${commander?'帅':'盟'}</span>` : '';
    const figure = unit ? `${mark}<span class="battle-unit-logo" data-facing="${unit.facing === 'left' ? 'left' : 'right'}" aria-hidden="true">${battleTileFigure(unit, stance)}<span class="battle-state-layer">${battleStatusMarkup(unit.status)}</span></span>
      ${stance === 'wading' && (chosen?.id === unit.id || previewTarget?.id === unit.id) ? '<i class="battle-wading-marker" aria-hidden="true"></i>' : ''}` : '';
    const groundName = terrain==='city'&&isSiege(b.map) ? '内城核心，攻方占领即胜' : info.name;
    const site=siteAt(b,x,y);
    const label = [groundName, site&&siteLabel(site), ...details, actionHint].filter(Boolean).join('，');
    return `<button class="${classes}"${moveData?` data-march-cost="${moveData.cost}"`:''}${unit ? ` style="--battle-row:${y}"` : ''} data-action="tile" data-x="${x}" data-y="${y}" title="${safe(label)}" aria-label="${safe(label)}">${site?`<span aria-hidden="true" class="ft-pin">${site.broken?'废':works[site.kind].mark}</span>`:''}${figure}</button>`;
  }).join('');
  const assaultTerrains = targetingSkill === 'assault' ? Object.entries(TERRAIN).filter(([kind]) => skillAllowsTargetTerrain('assault', kind))
    .map(([, terrain]) => terrain.name).join('、') : '';
  const modeHint = autoBattleEnabled ? autoBattleHint() : ui.battleAnimating ? '战斗进行中' :
    ui.battlePreview ? '确认行动或改选目标' :
    !canAct(chosen) ? '请选择一名可行动武将' :
    targetingSkill==='eightGates' ? '点选敌军 · 查看阵心及周围两格' :
    targetingSkill === 'assault' ? `突击 · 仅对${assaultTerrains}内的敌军有效` :
    targetingSkill ? `${skill.name} · ${skillCoverage.size ? '点选高亮目标预览施计' : '暂无可施放目标'}` :
    showAttackRange ? '点选高亮敌军，查看攻击预览' :
    afterMove ? '暂无可攻击或施计的目标' :
    ui.battleMode === 'skills' ? '从下方选取计谋' :
    chosen.moved ? '可继续攻击、施计，或待机' :
    isSiege(b.map)?'点选亮格移动，长按查看地形':'点选亮格移动，拖动查看战场';
  const commanding = isSiege(b.map) && chosen && !ui.battleAnimating && !autoBattleEnabled &&
    (ui.battleInspectTile || (ui.battleInspectId && ui.battleInspectId!==chosen.id));
  const news=b.command?.notice;
  const brief=news && (news.opening?b.turn===1:news.turn===b.turn-(b.mode==='attack'?1:0)) &&
    !autoBattleEnabled && !ui.battleAnimating && !ui.battlePreview && ui.battleMode==='move' &&
    !b.units.some(u=>u.side==='player'&&(u.acted||u.moved));
  const hint=commanding?`当前指挥 · ${chosen.name}`:brief?news.text:modeHint;
  const rangeKey = !ui.battlePreview && (attackCoverage.size || skillCoverage.size)
    ? `<span class="battle-range-key">${attackCoverage.size ? '<b class="battle-range-attack">普攻</b>' : ''}${skillCoverage.size ? '<b class="battle-range-skill">计谋</b>' : ''}</span>` : '';
  return `<div class="battle-shell${isSiege(b.map)?' puyang':''}" style="--map-ratio:${b.map.width / b.map.height}"${battleLoading ? ' inert' : ''}>
    ${battleHeader(b, to, dialogOpen)}
    <main class="battle-layout" ${dialogOpen || ui.battleMoreOpen ? 'inert' : ''}>
      <div class="battle-main">
        <div class="battle-map-toolbar">
          <span class="jade-turn" data-side="${ui.battleReplay && !ui.unitId || autoEnemyTurnPending ? 'enemy' : 'player'}">${ui.battleReplay && !ui.unitId || autoEnemyTurnPending ? '敌军' : '我军'}回合</span>
          <span class="battle-enemy-supplies" role="status">${enemySupplyDisplay(b.enemySupplyIntel)}</span>
          ${isSiege(b.map)?'<button data-action="tactic-map" aria-haspopup="dialog" aria-label="战术图与兵种克制" '+(ui.battleAnimating||autoBattleEnabled?'disabled':'')+'>战术</button>':''}
          <button data-action="battle-overview" aria-label="查看全图" ${ui.battleAnimating || autoBattleEnabled ? 'disabled' : ''}>全图</button>
          <button data-action="battle-focus-player" aria-label="${b.mode==='attack' && b.attackSourceIds?.length > 1 ? '切换我军路线' : '定位我军'}" ${ui.battleAnimating ? 'disabled' : ''}>${b.mode==='attack' && b.attackSourceIds?.length > 1 ? '换路' : '我军'}</button>
          <button data-action="battle-focus-city" aria-label="定位城池核心" ${ui.battleAnimating ? 'disabled' : ''}>核心</button>
        </div>
        ${isSiege(b.map)?`<div class="reed-stage">${puyangRoster(b,'player')}`:''}
        <div class="battle-map-frame ${showAttackRange || skillCoverage.size ? 'is-targeting' : ''}"><div class="battle-viewport" aria-label="战场地图，可上下左右拖动"><div class="battle-map-content">
          <canvas class="battle-terrain-canvas" width="${b.map.width * 32}" height="${b.map.height * 32}" aria-hidden="true"></canvas>
          <div class="battle-grid"${fieldPreview?` data-field-preview="${safe(JSON.stringify(fieldPreview))}"`:''} style="grid-template-columns:repeat(${b.map.width},var(--battle-cell));grid-template-rows:repeat(${b.map.height},var(--battle-cell));width:max-content;height:max-content">${tiles}
            ${battleMoveGrid(moveTiles, b.map)}
            ${rangeOverlays.length ? `<div class="battle-target-layer" aria-hidden="true">${rangeOverlays.join('')}</div>` : ''}
            ${targetOverlays.length ? `<div class="battle-target-layer is-above-units" aria-hidden="true">${targetOverlays.join('')}</div>` : ''}
          </div>
        </div></div><canvas class="battle-weather-effects" data-weather="${safe(b.weather)}" aria-hidden="true"></canvas>
          <button class="battle-minimap-button" data-action="battle-minimap-pick" aria-label="战场缩略图，点击定位地图"><canvas class="battle-minimap" width="${b.map.width * 10}" height="${b.map.height * 10}" aria-hidden="true"></canvas></button></div>
        ${isSiege(b.map)?`${puyangRoster(b,'enemy')}</div>`:''}
        <p class="battle-instruction" role="status"><span class="battle-instruction-text" title="${safe(hint)}">${safe(hint)}</span>${rangeKey}</p>
      </div>
      ${battleDock(g, b, chosen, { attackReady, showAttackRange, targetingSkill })}
    </main>
    ${battlePanels(g, b)}
    ${ui.battleSkillInfoId ? battleSkillDialog(b, chosen, ui.battleSkillInfoId) : ''}
  </div>${battleLoading ? battleLoadingScreen(b) : ''}`;
}

function battleWeatherBadge(weather) {
  return `<span class="battle-weather-badge" data-weather="${safe(weather)}"><canvas class="battle-weather-icon" width="28" height="28" aria-hidden="true"></canvas><b>${safe(weather)}</b></span>`;
}

const BATTLE_WEATHER_HINTS = {
  晴: '晴天，火计、箭计效果正常。水计和突袭效果受损。雷暴无法施展。',
  阴: '阴天，火计、水计和突袭效果受损。箭计效果正常。雷暴无法施展。',
  风: '刮风时，箭计、水计和突袭效果受损。火计效果正常。雷暴无法施展。',
  雨: '雨天，火计无法施展。水计效果正常。箭计、突袭和雷暴效果受损。',
  冰雹: '冰雹天，多数计谋无法施展，包括火计、箭计和水计。雷暴和突袭效果正常。'
};
const battleWeatherHint = weather => BATTLE_WEATHER_HINTS[weather] ?? '暂无当前天气说明。';

function battleWeatherControl(weather) {
  return `<details class="battle-weather-control">
    <summary title="查看天气影响">${battleWeatherBadge(weather)}</summary>
    <p class="battle-weather-hint">${safe(battleWeatherHint(weather))}</p>
  </details>`;
}

function closeBattleWeatherHint() {
  const control = app.querySelector('.battle-weather-control[open]');
  if (!control) return false;
  control.open = false;
  return true;
}

function updateBattleWeather(weather) {
  const control = app.querySelector('.battle-weather-control');
  const badge = control?.querySelector('.battle-weather-badge');
  if (!badge || badge.dataset.weather === weather) return;
  badge.dataset.weather = weather;
  badge.querySelector('b').textContent = weather;
  control.querySelector('.battle-weather-hint').textContent = battleWeatherHint(weather);
  app.querySelector('.battle-weather-effects').dataset.weather = weather;
  if (!app.querySelector('.jade-viewport')) drawBattleWeatherEdges(app);
  drawBattleWeatherIcons(app);
  void drawBattleTerrain().catch(error => console.warn('战场天气刷新失败', error));
}

function battlePanels(game, battle) {
  if(quickOpen) return quickBattlePanel(battle,safe(game.city(battle.toId).name),!!stopQuick);
  const interactions = [];
  if (ui.battleTerrainOpen && ui.battleInspectTile) {
    interactions.push(battleTerrainDialog(battle, ui.battleInspectTile));
  }
  if (ui.battleOverviewOpen) {
    const map = battle.map;
    const routes = [...(map.routes||showcaseRoutes[map.cityName]?.routes||[]),
      ...(battle.command?siegeSurvey(map).gates.map(g=>[g.name,g.x,g.y]):[]),
      ...(battle.tactics?.sites||[]).map(p=>[siteLabel(p),p.x,p.y])];
    const landmarks = routes?.length ? `<div class="battle-route-picks">${routes.map(([name, x, y]) =>
      `<button data-action="battle-route-focus" data-x="${Number(x)}" data-y="${Number(y)}">${safe(name)}</button>`).join('')}</div>` : '';
    interactions.push(`<div class="report-overlay"><div class="report-dialog battle-overview-dialog" role="dialog" aria-modal="true" aria-label="全图态势">
      <h2>${safe(map.fronts?.length===1 ? map.name : map.cityName || game.city(battle.toId)?.name)} · 全图态势</h2>
      ${battle.command?.notice?`<p class="siege-report">${battle.command.notice.opening?'开局':'第'+battle.command.notice.turn+'回合'} · ${safe(battle.command.notice.text)}</p>`:''}
      <div class="jade-map-survey">
        <div class="jade-map-key"><span>我军</span><span>敌军</span><span>核心</span><span>当前视野</span></div>
        <canvas class="battle-overview-map" width="${map.width * 20}" height="${map.height * 20}" data-action="battle-overview-pick" role="button" tabindex="0" aria-label="全图态势，点选区域移动镜头"></canvas>
        <p>${map.width} × ${map.height} 格　点图定位</p>
      </div>
      ${battleTactic(map.tactic)}${landmarks}
      <details class="jade-map-guide"><summary>兵种与地形图例</summary>${battleIconLegend(map)}</details>
      ${btn('返回战场', 'battle-overview-close', 'primary')}
    </div></div>`);
  }
  if (ui.battleLogOpen) {
    const describe = text => safe(campaignHint(text).replace(/^敌军消耗 \d+ 粮，剩余 \d+ 粮。$/u, '敌军完成粮草结算。')
      .replace(/^(.+?)攻击([^；]+)；[^；]+反击伤兵 (\d+)。$/u, '$1攻击$2；$1损失 $3 兵。'));
    const entries = (battle.log || []).map(entry => `<p><b>第 ${entry.round} 回合</b> ${describe(entry.text)}</p>`).join('');
    interactions.push(`<div class="report-overlay"><div class="report-dialog battle-log-dialog" role="dialog" aria-modal="true" aria-labelledby="battle-log-title">
      <header class="paper-dialog-title"><h2 id="battle-log-title">战场纪事</h2>
        <button type="button" data-action="battle-log-close" aria-label="关闭军报">×</button></header>
      <div class="battle-log-context">
        <p>${safe(battle.map.name)}${battle.command?' · '+difficultyOf(battle.command).name:''}</p>
        <dl><div><dt>当前天气</dt><dd>${battleWeatherBadge(battle.weather)}</dd></div>
          <div><dt>明日预报</dt><dd>${battle.forecast ? battleWeatherBadge(battle.forecast) : '暂无'}</dd></div></dl>
      </div>
      <div class="battle-log-entries" role="region" aria-label="回合记录" tabindex="0"><p>${battleObjective(battle)}</p>${fieldBonds(battle)}${entries || `<p>${describe(battle.message)}</p>`}</div>
    </div></div>`);
  }
  return interactions.join('') + retreatDialog(game) + saveManager({ battleOnly: true });
}

function battleOverviewColors(map) {
  const palette = battleTerrainStyle(map.cityName, map.template) || battleTerrainStyle('', 0);
  return { plain: palette.ground, grass: palette.grass, forest: palette.wood, mountain: palette.rock,
    river: palette.water, ford: '#7bc0a8', bridge: '#d8ad6a', wall: '#443e38', gate: '#dbb883',
    city: '#e3bb80', village: '#bda070', camp: '#9b7558' };
}

function battleIconLegend(map) {
  const colors = battleOverviewColors(map);
  const armies = Object.keys(battleFigureSlots).map(name => `<li>${battleFigure(name)}${name}</li>`).join('');
  const terrain = Object.entries(TERRAIN).map(([kind, { name }]) => `<li style="--terrain-map-color:${colors[kind]}"><canvas width="48" height="48" data-terrain-legend="${kind}" aria-hidden="true"></canvas>${safe(name)}<i aria-hidden="true"></i></li>`).join('');
  return `<div class="battle-icon-legend"><strong id="battle-legend-armies">兵种</strong><ul role="list" aria-labelledby="battle-legend-armies">${armies}</ul><strong id="battle-legend-terrain">地形</strong><ul class="battle-terrain-legend" role="list" aria-labelledby="battle-legend-terrain">${terrain}</ul></div>`;
}

function drawTerrainLegend(bitmap, map, [left, top, width, height] = [0, 0, bitmap.width, bitmap.height]) {
  const samples = app.querySelectorAll('[data-terrain-legend]');
  if (!samples.length) return;
  const roads = visualRoadCells(map);
  const cells = new Map();
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const kind = map.tiles[y][x];
      const sameNeighbors = [map.tiles[y - 1]?.[x], map.tiles[y + 1]?.[x], map.tiles[y][x - 1], map.tiles[y][x + 1]]
        .filter(tile => tile === kind).length;
      const onRoad = ['plain', 'grass', 'forest', 'mountain'].includes(kind) && roads.has(`${x},${y}`);
      const score = sameNeighbors - (onRoad ? 5 : 0);
      if (!cells.has(kind) || score > cells.get(kind).score) cells.set(kind, { x, y, score });
    }
  }
  const cellWidth = width / map.width, cellHeight = height / map.height;
  const structureCrops = bitmap.classList?.contains('is-painted')
    ? { city: [1.3, .25], camp: [1.36, .36] }
    : {};
  for (const sample of samples) {
    const kind = sample.dataset.terrainLegend;
    const cell = cells.get(kind);
    const context = sample.getContext('2d');
    if (!cell || !context) continue;
    const [scale, centerY] = structureCrops[kind] || [1, .5];
    const w = cellWidth * scale, h = cellHeight * scale;
    const sx = left + Math.max(0, Math.min(width - w, (cell.x + .5) * cellWidth - w / 2));
    const sy = top + Math.max(0, Math.min(height - h, (cell.y + centerY) * cellHeight - h / 2));
    context.drawImage(bitmap, sx, sy, w, h, 0, 0, sample.width, sample.height);
  }
}

function terrainImage(name) {
  if (!terrainImageCache.has(name)) terrainImageCache.set(name, new Promise(resolve => {
    const picture = new Image();
    picture.onload = () => resolve(picture);
    picture.onerror = () => resolve(null);
    picture.src = TERRAIN_ART[name] || TERRAIN_ART.plain;
  }));
  return terrainImageCache.get(name);
}

async function drawClassicBattleTerrain(canvas, map) {
  const cells = Array.from({ length: map.width * map.height }, (_, index) =>
    terrainVisual(map, index % map.width, Math.floor(index / map.width)));
  const names = [...new Set(cells)];
  const pictures = await Promise.all(names.map(terrainImage));
  if (!canvas.isConnected) return;
  const art = new Map(names.map((name, index) => [name, pictures[index]]));
  canvas.width = map.width * 32;
  canvas.height = map.height * 32;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.imageSmoothingEnabled = false;
  for (let index = 0; index < cells.length; index++) {
    const x = index % map.width, y = Math.floor(index / map.width);
    const picture = art.get(cells[index]);
    if (picture) context.drawImage(picture, x * 32, y * 32, 32, 32);
  }
  context.save();
  context.scale(32, 32);
  paintCityWalls(context, map);
  context.restore();
}

async function drawBattleTerrain() {
  const scene = app.querySelector('.battle-viewport')?.jadeLayer;
  if (scene) return scene.refreshWeather();
  const canvas = app.querySelector('.battle-terrain-canvas');
  const battle = ui.battleReplay || ui.game?.battle;
  if (!canvas || !battle?.map) return;
  const cityName = ui.game.city(battle.toId)?.name || battle.map.cityName;
  const painted = await drawPaintedTerrain(canvas, battle, cityName, ui.game.state.month)
    .catch(error => { console.warn('彩绘战图载入失败', error); return false; });
  if (!painted && canvas.isConnected) await drawClassicBattleTerrain(canvas, battle.map);
  if (canvas.isConnected) drawTerrainLegend(canvas, battle.map);
}

function drawBattleOverview() {
  const viewport = app.querySelector('.battle-viewport');
  if (viewport?.jadeLayer) return viewport.jadeLayer.minimap();
  const battle = ui.battleReplay || ui.game?.battle;
  if (!viewport || !battle) return;
  const colors = battleOverviewColors(battle.map);
  const palette = getComputedStyle(viewport);
  const sides = {
    player: palette.getPropertyValue('--battle-player-marker').trim(),
    enemy: palette.getPropertyValue('--battle-enemy-marker').trim()
  };
  for (const canvas of app.querySelectorAll('.battle-overview-map, .battle-minimap')) {
    const context = canvas.getContext('2d');
    if (!context) continue;
    const scale = canvas.width / battle.map.width;
    for (let y = 0; y < battle.map.height; y++) for (let x = 0; x < battle.map.width; x++) {
      context.fillStyle = colors[battle.map.tiles[y][x]] || '#39483b';
      context.fillRect(x * scale, y * scale, Math.ceil(scale), Math.ceil(scale));
    }
    context.fillStyle = '#dbc18d';
    for (const position of visualRoadCells(battle.map)) {
      const [x, y] = position.split(',').map(Number);
      if (!['plain', 'grass'].includes(battle.map.tiles[y]?.[x])) continue;
      context.fillRect(x * scale, y * scale, Math.max(1, scale * .65), Math.max(1, scale * .65));
    }
    for (const unit of battle.units.filter(alive)) {
      context.fillStyle = sides[unit.side];
      context.fillRect(unit.x * scale - 1, unit.y * scale - 1, Math.max(5, scale * 1.4), Math.max(5, scale * 1.4));
    }
    context.strokeStyle = '#fff1c7';
    context.lineWidth = 1;
    const cell = viewport.querySelector('.tile')?.getBoundingClientRect().width || 32;
    context.strokeRect(viewport.scrollLeft / cell * scale, viewport.scrollTop / cell * scale,
      Math.min(battle.map.width, viewport.clientWidth / cell) * scale, Math.min(battle.map.height, viewport.clientHeight / cell) * scale);
  }
}

let saveTimer;
let saveWarning = false;
function playableSnapshot() {
  const state=ui.game.state;
  const b=state.battle;
  if(!b || b.deployment)return state;
  const id=stopQuick?stopQuick.selectedId:ui.unitId;
  const actor=b.units.find(u=>u.id===id && u.side==='player' && canAct(u));
  // A partially moved officer must retain priority on resuming auto orders.
  return actor ? {...state,battle:{...b,resumeUnitId:actor.id}} : state;
}
function saveProgress() {
  clearTimeout(saveTimer);
  if (!ui.game || ui.game.state.practice || !['game','battle'].includes(ui.screen)) return;
  try {
    checkpoint(playableSnapshot(),{automatic:true,resumeCityId:ui.cityId});
    collectGallery(ui.game.state);
    saveWarning = false;
  } catch (error) {
    if (!saveWarning) {
      saveWarning = true;
      const warning = document.createElement('div');
      warning.className='toast';
      warning.textContent=error.name==='CheckpointConflict'?error.message:'自动保存失败，请手动保存并导出战局。';
      app.append(warning);
      setTimeout(()=>warning.remove(),5000);
    }
  }
}

window.addEventListener('pageshow',()=>{if(ui.game?.state.rivalBattle)render()});
// Android can pause the Activity before the WebView emits visibilitychange.
window.bayeResume=resumeMusic;
window.bayeSuspend=()=>{
  suspendMusic();
  stopSelectionSound();
  if(ui.battleReplay)interruptReplay();
  else stopBattleSounds();
  suspendRivalBattle();
  stopAutoBattle();
  if(quickOpen)leaveQuickBattle(false);
  saveProgress();
};
window.addEventListener('pagehide',window.bayeSuspend);
document.addEventListener('freeze',window.bayeSuspend);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) {
    window.bayeSuspend();
  } else if(ui.game?.state.rivalBattle) render();
  else if (ui.screen==='battle' && !ui.battleAnimating) {
    render();
    scheduleEnemyTurnIfReady();
  }
});

// Keep orientation local to the current battle, outside the save game.
let wideBattle=false;
function render() {
  setCreatedPortraits(ui.screen==='rulers'?ui.setup:ui.game?.state.replay);
  if(wideBattle && (ui.screen!=='battle'||!isSiege((ui.battleReplay||ui.game?.battle)?.map))){
    wideBattle=false;
    window.AndroidBattleView?.setLandscape(false);
  }
  if(ui.game) ui.game.deferRivalBattles=true;
  if(ui.game?.state.rivalBattle && ui.screen==='game'){
    releaseMonthAudience?.();
    releaseMonthAudience=null;
    showRivalBattle(app,ui.game,saveProgress,()=>{
      const reveal=continueAfterReports();
      saveProgress();
      if(reveal)return void revealBattle(render());
      render();
    });
    return;
  }
  if (ui.game && !ui.battleReplay && ['battle','game'].includes(ui.screen)) {
    clearTimeout(saveTimer);
    saveTimer=setTimeout(saveProgress,500);
  }
  const displayedAudience = releaseMonthAudience?.();
  const pausedAudience = ui.pausedAwardAudience;
  const previousAudience = pausedAudience && pausedAudience.world === ui.worldReport ? pausedAudience : displayedAudience;
  ui.pausedAwardAudience = ui.pendingItem?.fromWorldReport && previousAudience?.world === ui.worldReport
    ? { ...previousAudience, running: false } : null;
  releaseMonthAudience = null;
  if (!ui.catalog) return;
  const wasEnding = !!app.querySelector('.campaign-ending');
  const openingList = app.querySelector('.jade-opening .jade-scroll');
  const openingScroll = openingList?.scrollTop || 0;
  if (renderedScreen==='scenarios' && ui.screen==='rulers' && openingList) {
    scrollBookmark = {top:openingScroll, width:openingList.clientWidth, height:openingList.clientHeight};
  }
  const focusedOpeningCard = openingList ? Array.from(openingList.children).indexOf(document.activeElement) : -1;
  const previousMapPanel = app.querySelector('.world-map-dialog')?.dataset.panel;
  const focusedTile = document.activeElement?.closest('.battle-grid .tile');
  const previousViewport = app.querySelector('.battle-viewport');
  const weatherHintOpen = app.querySelector('.battle-weather-control[open]');
  const skillScroll = app.querySelector('.battle-skill-list')?.scrollTop ?? 0;
  const copyScroll = app.querySelector('.battle-skill-copy')?.scrollTop ?? 0;
  if (previousViewport && !ui.battleFocus) ui.battleViewport = { left: previousViewport.scrollLeft, top: previousViewport.scrollTop };
  document.body.classList.toggle('playing', ui.screen === 'game');
  document.body.classList.toggle('battling', ui.screen === 'battle');
  app.classList.toggle('opening-selection-screen', ['scenarios', 'rulers'].includes(ui.screen));
  const oldOrderList=app.querySelector('.strategy-order-scroll, .order-person-list');
  const orderScrollY=oldOrderList?.scrollTop ?? 0;
  const previousCommand = app.querySelector('[data-command-menu]');
  if (previousCommand) commandScroll.set(previousCommand.dataset.commandMenu, previousCommand.scrollTop);
  const view = { menu, gallery:()=>battleGallery(ui.frontCity,ui.pincer,ui.frontDifficulty), scenarios, rulers, game: gameScreen, battle: battleScreen, chronicle: chronicleArchiveScreen }[ui.screen] || menu;
  app.innerHTML = view() + (ui.toast ? `<div class="toast" role="status">${safe(ui.toast)}</div>` : '');
  if (ui.screen !== 'battle') {
    const ending = ui.screen === 'game' && app.querySelector('.campaign-ending') ? ui.game.state.winner : null;
    syncMusic(ui.screen, ui.game, ending);
  }
  mountWorld(app, ui.game, render);
  const shell=app.querySelector('.jade-campaign');
  if(shell)positionCampaignAlert();
  if(shell?.querySelector('.command-overlay,.order-overlay,.month-overlay,.save-overlay,.report-overlay')){
    for(const section of shell.querySelectorAll(':scope > .play-header,:scope > .play-stage,:scope > .play-footer'))section.inert=true;
  }
  const skillList = app.querySelector('.battle-skill-list');
  if (skillList) skillList.scrollTop = skillScroll;
  const skillCopy = app.querySelector('.battle-skill-copy');
  if (skillCopy) skillCopy.scrollTop=copyScroll;
  if (weatherHintOpen) app.querySelector('.battle-weather-control')?.setAttribute('open', '');
  fitBattleEquipment();
  if (ui.screen !== 'battle') drawBattleWeatherEdges(app);
  if (!wasEnding || ui.screen === 'chronicle') app.querySelector('#campaign-ending-title')?.focus({ preventScroll: true });
  const nextOpeningList = app.querySelector('.jade-opening .jade-scroll');
  if (nextOpeningList && ui.screen === renderedScreen) {
    nextOpeningList.scrollTop = openingScroll;
    nextOpeningList.children[focusedOpeningCard]?.focus({ preventScroll: true });
    if (ui.screen==='scenarios' && openingList.querySelector('[aria-pressed="true"]')?.dataset.id!==String(ui.scenario))
      nextOpeningList.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'});
    if(ui.screen==='rulers' && ui.ruler && openingList.querySelector('[aria-pressed="true"]')?.dataset.ruler!==ui.ruler)
      nextOpeningList.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'});
  } else if (ui.screen==='scenarios' && nextOpeningList) {
    if (renderedScreen==='rulers' && scrollBookmark?.width===nextOpeningList.clientWidth &&
        scrollBookmark.height===nextOpeningList.clientHeight) nextOpeningList.scrollTop=scrollBookmark.top;
    else nextOpeningList.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'});
    scrollBookmark=null;
  } else if (ui.screen === 'rulers' && ui.ruler) {
    nextOpeningList?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
  }
  const mapDialog = app.querySelector('.world-map-dialog');
  if (mapDialog) {
    mapDialog.addEventListener('cancel', event => {
      event.preventDefault();
      mapDialog.querySelector('[data-action="close-map-panel"]').click();
    });
    mapDialog.showModal();
  } else if (previousMapPanel && !ui.commandMenu && !ui.pendingOrder) {
    app.querySelector(`[data-action="open-map-panel"][data-id="${previousMapPanel}"]`)?.focus({ preventScroll: true });
  }
  const dispatchReport = app.querySelector('.dispatch-report');
  if (dispatchReport) {
    if (dispatchReport.classList.contains('month-dispatch')) {
      const immediate = !!ui.report;
      releaseMonthAudience = mountMonthAudience(dispatchReport, {
        world: ui.report || ui.worldReport, immediate, game: ui.game, catalog: ui.catalog,
        orderLabel: reportTypeLabel, renderPortrait: generalPortrait,
        history: !immediate && ui.worldReportFromHistory, resume: previousAudience,
        onClose: () => {
          if (immediate) {
            ui.report = null;
            if (ui.pendingItem?.fromWorldReport) ui.pendingItem = null;
            if (continueAfterReports()) return void revealBattle(render());
          } else closeWorldReport();
          render();
        }
      });
    }
    else dispatchReport.addEventListener('cancel', event => {
      event.preventDefault();
      dispatchReport.querySelector('.dispatch-report-footer button')?.click();
    });
    dispatchReport.showModal();
  }
  // Never let the second tap of an opening gesture approve an irreversible
  // action. Restrict this to valid confirmation buttons; rule blocks persist.
  const commit = shell?.querySelector('[data-action="confirm-month"], [data-action="confirm-raid"], ' +
    '[data-command-group="banish-review"] [data-action="confirm-personnel-review"], ' +
    '[data-command-group="execute-review"] [data-action="confirm-personnel-review"], .fo-break[data-action="embassy-dispatch"]');
  if (commit && !commit.disabled) {
    commit.disabled=true;
    // Short reviews are vertically centered. A second tap at the previous
    // button's coordinates can land on the backdrop instead of the button.
    const overlay=commit.closest('.command-overlay');
    if(overlay)overlay.dataset.openingReview='';
    setTimeout(()=>{
      if(!commit.isConnected)return;
      commit.disabled=false;
      if(overlay)delete overlay.dataset.openingReview;
    },400);
  }
  const monthEnd = app.querySelector('.month-end-dialog');
  if (monthEnd) {
    monthEnd.addEventListener('cancel', event => {
      event.preventDefault();
      monthEnd.querySelector('[data-action="cancel-month"]').click();
    });
    monthEnd.showModal();
  }
  fitOfficerEquipment();
  for (const entry of app.querySelectorAll('.ledger-entry')) {
    entry.addEventListener('toggle', () => {
      if (!entry.open) return;
      const pane = entry.closest('.command-body');
      const gap = entry.getBoundingClientRect().bottom - pane.getBoundingClientRect().bottom;
      const room = entry.getBoundingClientRect().top - pane.getBoundingClientRect().top;
      if (gap > 0 && room > 0) pane.scrollTop += Math.min(room, gap + 8);
    });
  }
  let terrain;
  const viewport = app.querySelector('.battle-viewport');
  if (viewport) {
    if (autoBattleEnabled) positionAutoControls();
    const focus = ui.battleFocus;
    prepareBattleSounds();
    drawBattleWeatherIcons(app);
    if (ui.battleFocus) {
      const cell = viewport.querySelector('.tile')?.getBoundingClientRect().width || 32;
      viewport.scrollLeft = Math.max(0, ui.battleFocus.x * cell - viewport.clientWidth / 2 + cell / 2);
      viewport.scrollTop = Math.max(0, ui.battleFocus.y * cell - viewport.clientHeight / 2 + cell / 2);
      ui.battleFocus = null;
    } else if (ui.battleViewport) {
      viewport.scrollLeft = ui.battleViewport.left;
      viewport.scrollTop = ui.battleViewport.top;
    } else if (ui.game?.battle) {
      const first = ui.game.battle.units.find(unit => unit.side === 'player' && alive(unit));
      const cell = viewport.querySelector('.tile')?.getBoundingClientRect().width || 32;
      viewport.scrollLeft = Math.max(0, (first?.x ?? ui.game.battle.map.width / 2) * cell - viewport.clientWidth / 2);
      viewport.scrollTop = Math.max(0, (first?.y ?? ui.game.battle.map.height / 2) * cell - viewport.clientHeight / 2);
    }
    ui.battleViewport = { left: viewport.scrollLeft, top: viewport.scrollTop };
    if (focusedTile && !ui.battleAnimating) {
      const { x, y } = focusedTile.dataset;
      viewport.querySelector(`.tile[data-x="${x}"][data-y="${y}"]`)?.focus({ preventScroll: true });
    }
    terrain = mountBattlefield({ viewport, battle: ui.battleReplay || ui.game.battle, focus,
      month: ui.game.state.month, busy: ui.battleAnimating || autoBattleEnabled,
      drawLegend: drawTerrainLegend, fallback: () => { drawBattleWeatherEdges(app); return drawBattleTerrain(); }
    }).catch(error => console.warn('战场地形载入失败', error));
    drawBattleOverview();
  } else releaseBattlefield();
  const newOrderList = app.querySelector('.strategy-order-scroll, .order-person-list');
  if (newOrderList) {
    const view=newOrderList.dataset.marchView;
    newOrderList.scrollTop=view && view!==oldOrderList?.dataset.marchView ? ui.pendingOrder?.[view+'Scroll'] || 0 : orderScrollY;
  }
  const commandBody = app.querySelector('[data-command-menu]');
  if (commandBody) commandBody.scrollTop = commandScroll.get(commandBody.dataset.commandMenu) || 0;
  if(shell){
    const overlay=shell.querySelector('.command-overlay,.order-overlay');
    if(overlay && !shell.querySelector('dialog[open]')){
      const title=overlay.querySelector('h2');
      if(title){title.tabIndex=-1;title.focus({preventScroll:true});}
    }
    pages.restore();
    const toast=app.querySelector('.toast');
    if(toast && !ui.saveMenu){
      const dialog=shell.querySelector('.month-end-dialog[open],.world-map-dialog[open]');
      if(dialog)dialog.append(toast);
      toast.classList.add('cp-receipt');
      if(ui.receipt)toast.insertAdjacentHTML('beforeend','<button data-action="review-receipt">查看详情</button>');
      setTimeout(()=>{if(toast.isConnected){toast.remove();ui.toast='';}},3400);
    }
  }
  if (renderedScreen !== ui.screen) window.scrollTo(0, 0);
  renderedScreen = ui.screen;
  return terrain;
}

function loadSlot(slot,stamp) {
  const save = slot===0 ? readCheckpoint(stamp) : readSlot(slot);
  if (!save) throw new Error('此位置尚无存档');
  const restored = GameModel.restore(save.state, ui.catalog);
  collectGallery(restored.state);
  restored.deferRivalBattles=true;
  const pending = restored.state.pendingMonth;
  const pendingReport = !restored.battle && Number.isInteger(pending?.lastBattleReportIndex) && restored.state.lastBattleReport;
  if (!pendingReport) restored.startNextSiege();
  stopAutoBattle();
  ui.game = restored;
  pages.reset();
  ui.inquiryQuery = '';
  playUiSound('load');
  Object.assign(ui, { mapPanel: null, personnelReview: null, disposalSelection: [] });
  commandScroll.clear();
  ui.economyDraft = null;
  ui.pendingItem = null;
  ui.generalId = null;
  ui.cityId = save.resumeCityId ?? restored.ownedCities()[0]?.id ?? 0;
  ui.commandMenu = null;
  ui.pendingOrder = null;
  endMapOrder();
  ui.pendingDistribution = null;
  ui.report = null;
  ui.worldReport = null;
  if (pendingReport) showBattleReport(pendingReport.cityId);
  else ui.worldReport = ui.game.finishPendingMonth();
  ui.pendingSiegeWorldReport = !ui.game.state.pendingMonth && ui.game.battle?.mode === 'defend' ? ui.game.worldHistory[0] || null : null;
  ui.worldReportFromHistory = false;
  ui.saveMenu = false;
  ui.saveConfirm = null;
  ui.importPreview = null;
  ui.unitId = null;
  ui.battleInspectId = null;
  ui.battleInspectTile = null;
  ui.battleTerrainOpen = false;
  ui.battleSkillInfoId = null;
  ui.battleMode = 'move';
  ui.battleSkillId = null;
  ui.battlePreview = null;
  ui.battleMoreOpen = false; ui.retreatConfirm = false;
  ui.battleLogOpen = false;
  ui.battleOverviewOpen = false;
  ui.battleViewport = null;
  ui.battleFocus = null;
  ui.battleFocusSourceId = null;
  ui.screen = ui.game.battle ? 'battle' : 'game';
  if(restored.battle?.resumeUnitId) {
    const b=restored.battle;
    const resume=b.units.find(u=>u.id===b.resumeUnitId && u.side==='player' && canAct(u));
    delete b.resumeUnitId;
    if(resume)selectBattleUnit(resume.id,true);
  }
  ui.toast = '';
  render();
  if (ui.screen === 'battle' && !acceptBattleDelegation()) scheduleEnemyTurnIfReady();
}

function selectMapCity(id,trigger) {
  if (ui.mapOrderDraft) return selectMapDestination(id,trigger);
  const city = ui.game.city(id);
  if (!city) return;
  pages.reset();
  ui.cityId = city.id;
}

function endMapOrder() {
  ui.mapOrderDraft = null;
}

function selectMapDestination(targetId,trigger) {
  const order = mapOrder(ui.game);
  if (!order) return;
  const target = order.targets.find(city => city.id === Number(targetId));
  if (!target) throw new Error(order.blocked || '请选择地图上高亮的目标城池');
  if (order.type === 'relief') {
    const map=ui.mapOrderDraft;
    const realm=reliefDraft(ui.game,order.source,target,map.relief);
    // Keep the route draft on this map only. Backing out of the map discards it.
    map.relief=realm;
    pages.open(trigger,{commandMenu:'relief',realm});
    return;
  }
  if (order.type === 'transport') {
    pages.back(state=>state.commandMenu==='transport');
    setTransportTarget(ui.game,ui.economyDraft,target);
    return;
  }
  const pendingOrder={type:order.type,cityId:order.source.id,targetId:target.id,selectedIds:[]};
  if (order.type === 'battle') {
    const team=ui.mapOrderDraft.company;
    Object.assign(pendingOrder,{money:0,foodManual:false});
    if(team)Object.assign(pendingOrder,{selectedIds:[...team.selectedIds],tactic:team.tactic,delegate:team.delegate,slot:team.slot});
  }
  const map=ui.mapOrderDraft;
  if(map.selection?.targetId===target.id)Object.assign(pendingOrder,map.selection);
  map.selection=pendingOrder;
  pages.open(trigger,{pendingOrder,mapOrderDraft:map});
}

function ownCity(id){
  const city=ui.game.city(id);
  if(!city || city.owner!==ui.game.player)throw Error('这座城池已不在治下');
  return city;
}

function enterEmbassy(trigger,options={}){
  const game=ui.game;
  const city=game.city(ui.cityId);
  const source=city.owner===game.player?city:preferredCommandCity(game,ui.cityId);
  if(!source || !game.state.diplomacy)throw Error('当前不能处理外交事务');
  const embassy={...options,directProfile:!!options.profile && ui.commandMenu==='city'};
  pages.open(trigger,{cityId:source.id,commandMenu:'embassy',embassy});
  embassy.originLabel=pages.label;
}

function openPromotion(trigger,city,g) {
  if(!g || !canPromote(ui.game,g))throw Error('该武将当前无法进阶');
  pages.open(trigger,{cityId:city.id,commandMenu:'promotion',generalId:g.id,
    branchId:branchOptions(g.armsType)[0],directPromotion:true});
}

function openAcademy(trigger,studyCity) {
  const studySelection=studyRoster(ui.game).filter(row=>bulkEligible(row) && (studyCity==null || row.city.id===studyCity)).map(row=>row.token);
  pages.open(trigger,{cityId:studyCity ?? ui.cityId,commandMenu:'academy',studyCity,studySelection});
}

function handleAgenda(trigger,task){
  const {city,kind,letter,g}=task;
  if(kind==='letter')return enterEmbassy(trigger,{tab:'inbox',letterId:letter.id});
  if(kind==='study'){
    const draft=studyDraft(ui.game,g,city.id,ui.commandMenu);
    pages.open(trigger,{cityId:city.id,commandMenu:'lesson',studyDraft:draft});
  }else if(kind==='food')pages.open(trigger,{cityId:city.id,mapPanel:'food'});
  else{
    const blocked=city.money<ORDER_RULES.govern.money?'救灾需要 '+ORDER_RULES.govern.money+' 金':executorReason(ui.game,city,'govern');
    if(blocked){
      pages.open(trigger,{cityId:city.id,commandMenu:'domestic'});
      ui.toast=city.name+' · '+blocked;
    }else pages.open(trigger,{cityId:city.id,pendingOrder:{type:'govern',cityId:city.id,selectedIds:[]}});
  }
}

function beginScout(trigger,source,target){
  if(!source || !target || target.owner===ui.game.player)throw Error('己方暂无可用斥候或金钱不足');
  const reason=executorReason(ui.game,source,'scout');
  if(reason || source.money<ORDER_RULES.scout.money)throw Error(reason || '侦察所需金钱不足');
  pages.open(trigger,{pendingOrder:{type:'scout',cityId:source.id,targetId:target.id,selectedIds:[]}});
}

function finishOrders(){
  // Drop the completed order's input and target pickers. Never re-apply the
  // selected officers, shipment or diplomacy target to the following order.
  pages.back(s=>isEdictBook(s.commandMenu) || s.confirmMonth || s.mapPanel==='food' ||
    ['city','intel','discoveries','embassy','general','disposal','talents','world'].includes(s.commandMenu));
}

function orderReceipt(game,pending,orders) {
  const city=game.city(pending.cityId);
  const rule=game.rules[pending.type];
  const label=city.name+' · '+reportTypeLabel(pending.type);
  if(orders.some(o=>!o.resolved)){
    const destination=['transport','move'].includes(pending.type)?game.city(pending.targetId)?.name:pending.targetName;
    return `${label}${destination?' → '+destination:''}已下令，月末执行`;
  }
  const metrics=orders.flatMap(o=>o.resultDetail?.metrics||[]);
  const changes=[...new Set(metrics.filter(m=>Number.isFinite(m.before)).map(m=>m.label))].map(name=>{
    const sum=metrics.filter(m=>m.label===name).reduce((n,m)=>n+m.value-m.before,0);
    return name+' +'+fmt(sum);
  });
  if(pending.type==='govern' && orders.some(o=>o.result?.includes('已解除')))changes.push('灾情已解除');
  if(pending.type==='exchange')return `${city.name} · ${pending.direction==='buy'?'买入':'卖出'} ${fmt(pending.amount)} 粮，余 ${fmt(city.money)} 金`;
  if(pending.type==='recruit')changes.push('后备 +'+fmt(orders.reduce((n,o)=>n+o.amount,0)));
  const cost=orders.reduce((sum,o)=>sum+(o.cost??rule.money),0);
  return `${label}完成　${changes.join(' · ')}${cost?' · 支出 '+fmt(cost)+' 金':''}`;
}

async function playBattleMotion(motion) {
  battleMotion = motion;
  const finish = () => motion.finish();
  document.addEventListener('baye-skip',finish);
  try {
    if (autoBattleEnabled) motion.playbackRate = autoBattleRate;
    await motion.finished;
  } finally {
    document.removeEventListener('baye-skip',finish);
    battleMotion = null;
  }
}

async function animateBattleMarch(path, {forced=false,brisk=false}={}) {
  if (path.length < 2 || document.hidden) return;
  const stepDuration=marchStepDuration(path.length-1,{forced,brisk:brisk && !autoBattleEnabled,replay:!!ui.battleReplay,pace:battlePace()});
  if(!stepDuration)return;
  const battle = ui.battleReplay || ui.game?.battle;
  const start = path[0];
  const unit = battle && occupantAt(battle, start.x, start.y);
  if (!unit) return;
  const soundAt = forced ? ()=>{} : marchAudio(unit.armsType, path.map(({x,y}) => isRiverTile(tileAt(battle,x,y))), stepDuration / (autoBattleEnabled ? autoBattleRate : 1));
  soundAt(0);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const grid = app.querySelector('.battle-grid');
  const viewport = app.querySelector('.battle-viewport');
  const source = grid?.querySelector(`[data-x="${start.x}"][data-y="${start.y}"]`);
  if (viewport?.jadeLayer) return viewport.jadeLayer.march(unit, path, stepDuration, soundAt, autoBattleEnabled ? currentAutoRate : null);
  if (!source || !viewport || !source.animate) return;
  const cell = source.getBoundingClientRect().width;
  const sprite = source.cloneNode(true);
  sprite.classList.remove('reachable', 'selected');
  sprite.classList.add('march-sprite');
  sprite.querySelector('.battle-wading-marker')?.remove();
  const logo = sprite.querySelector('.battle-unit-logo');
  let facing = unit.facing;
  let stance = riverStance(unit, tileAt(battle, start.x, start.y));
  sprite.removeAttribute('data-action');
  sprite.removeAttribute('data-x');
  sprite.removeAttribute('data-y');
  sprite.setAttribute('aria-hidden', 'true');
  sprite.tabIndex = -1;
  sprite.style.left = `${start.x * cell}px`;
  sprite.style.top = `${start.y * cell}px`;
  source.classList.add('march-origin');
  grid.append(sprite);
  const routeTiles = path.slice(1).map(({ x, y }) => grid.querySelector(`[data-x="${x}"][data-y="${y}"]`));
  routeTiles.forEach(tile => tile?.classList.add('march-route'));
  try {
    for (let step = 1; step < path.length; step++) {
      const from = path[step - 1], to = path[step];
      facing = battleFacing(from, to, facing);
      logo.dataset.facing = facing ?? 'right';
      const fromTransform = `translate(${(from.x - start.x) * cell}px, ${(from.y - start.y) * cell}px)`;
      const toTransform = `translate(${(to.x - start.x) * cell}px, ${(to.y - start.y) * cell}px)`;
      const screenX = to.x * cell - viewport.scrollLeft;
      const screenY = to.y * cell - viewport.scrollTop;
      if (screenX < cell || screenX > viewport.clientWidth - cell * 2) viewport.scrollLeft = to.x * cell - viewport.clientWidth / 2;
      if (screenY < cell || screenY > viewport.clientHeight - cell * 2) viewport.scrollTop = to.y * cell - viewport.clientHeight / 2;
      const motion = sprite.animate([{ transform: fromTransform }, { transform: toTransform }], {
        duration: stepDuration, easing: 'ease-in-out', fill: 'forwards'
      });
      await playBattleMotion(motion);
      if(skipReplay || document.hidden)break;
      soundAt(step);
      sprite.style.transform = toTransform;
      motion.cancel();
      const nextStance = riverStance(unit, tileAt(battle, to.x, to.y));
      if (nextStance !== stance) {
        stance = nextStance;
        logo.innerHTML = battleTileFigure(unit, stance);
      }
      routeTiles[step - 1]?.classList.remove('march-route');
    }
  } finally {
    sprite.remove();
    source.classList.remove('march-origin');
    routeTiles.forEach(tile => tile?.classList.remove('march-route'));
  }
}

async function finishBattleMarch(preview, unitId) {
  let autoFinishTurn = false;
  try {
    try { await animateBattleMarch(preview.path); }
    catch (error) { console.warn('行军动画中断，直接完成移动', error); }
    const targetCityId = ui.game.battle?.toId;
    ui.game.battleAction(unitId, preview.x, preview.y);
    if (!ui.game.battle) {
      ui.screen = 'game';
      ui.unitId = null;
      showBattleReport(targetCityId);
      return;
    }
    ui.battleFocus = {x:preview.x,y:preview.y,follow:true};
    const battle = ui.game.battle;
    const movedUnit = battle.units.find(unit => unit.id === unitId);
    const options = battleCombatOptions(battle, movedUnit);
    const othersCanAct = battle.units.some(unit => unit.side === 'player' && unit.id !== unitId && canAct(unit));
    if (autoBattleEnabled && !autoQuickPending && !options.attackReady && !options.anySkillReady && !othersCanAct) {
      ui.game.battleWait(unitId);
      ui.battleMode = 'move';
      autoFinishTurn = true;
    } else {
      ui.battleMode = autoBattleEnabled ? 'move' : battleMarchMode(movedUnit, options);
    }
  } catch (error) {
    console.error('行军失败', error);
    if (autoBattleEnabled) stopAutoBattle();
    ui.toast = error.message;
  } finally {
    ui.battleAnimating = false;
    skipReplay = false;
    if (!transferToQuickBattle()) {
      if (!autoFinishTurn || !scheduleEnemyTurnIfReady()) render();
      queueAutoBattleStep();
    }
  }
}

const battleMotionReduced = () => document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function applyBattleImpact(impact) {
  const targetUnit = ui.battleReplay.units.find(unit => unit.id === impact.targetId);
  if (!targetUnit) return;
  targetUnit.troops = impact.after;
  targetUnit.status = impact.status;
  const { x, y } = targetUnit;
  const layer = app.querySelector(`.battle-grid [data-x="${x}"][data-y="${y}"] .battle-state-layer`);
  if (layer) layer.innerHTML = alive(targetUnit) ? battleStatusMarkup(targetUnit.status) : '';
  updateBattleTroopBar(targetUnit);
}

function showBattleRetreatCaption(unit, line, duration) {
  const frame = app.querySelector('.battle-map-frame');
  if (!frame) return null;
  const caption = document.createElement('aside');
  caption.className = 'battle-retreat-caption';
  caption.setAttribute('role', 'status');
  caption.setAttribute('aria-atomic', 'true');
  caption.dataset.side = unit.side;
  caption.style.setProperty('--speaking-time', duration + 'ms');
  // Keep short clauses intact, but let longer sentences wrap on narrow phones.
  const words = (line.match(/[^，。！？；]+[，。！？；]*|[，。！？；]+/gu) || [line])
    .map(part => part.length <= 10 ? `<span>${safe(part)}</span>` : safe(part)).join('');
  caption.innerHTML = `<div class="retreat-scroll">
    <div class="retreat-bust">${generalPortrait(unit, unit.side)}</div>
    <div class="retreat-script">
      <div class="retreat-speaker"><strong>${safe(unit.name)}</strong>
        <small>${unit.side === 'player' ? '我军' : '敌军'}</small></div>
      <blockquote>${words}</blockquote>
    </div>
  </div>`;
  frame.append(caption);
  return caption;
}

function updateBattleTroopBar(unit) {
  const meter = app.querySelector(`.battle-grid .tile[data-x="${unit.x}"][data-y="${unit.y}"] .battle-troop-bar`);
  meter?.style.setProperty('--troop-fill', battleTroopFill(unit));
}

function refreshBattleUnitDetail() {
  const detail = app.querySelector('.battle-unit-detail');
  if (!detail) return;
  detail.outerHTML = battleUnitDetail(ui.game, ui.battleReplay, true);
  fitBattleEquipment();
}

function showReplayEnemy(unit) {
  if (unit?.side !== 'enemy' || unit.id === battleReplayEnemyId) return;
  battleReplayEnemyId = unit.id;
  refreshBattleUnitDetail();
}

function playBattleExchange(effect, quick) {
  const grid = app.querySelector('.battle-grid');
  const viewport = app.querySelector('.battle-viewport');
  const impacts = effect.impacts ?? [effect];
  let retreatCaption;
  const faceTarget = (from, to) => {
    const unit = occupantAt(ui.battleReplay, from.x, from.y);
    if (!unit || from.x === to.x) return;
    unit.facing = battleFacing(from, to);
    const logo = grid?.querySelector(`[data-x="${from.x}"][data-y="${from.y}"] .battle-unit-logo`);
    if (logo) logo.dataset.facing = unit.facing;
  };
  faceTarget(effect.from, effect.to);
  if (effect.type === 'hit') faceTarget(effect.to, effect.from);
  return playBattleCue({ grid, viewport, effect, impacts, quick:quick && !autoBattleEnabled,
    rate:autoBattleEnabled ? currentAutoRate : null,
    onImpact: () => {
      if(effect.field)ui.battleReplay.formations=[...(ui.battleReplay.formations||[]).filter(f=>f.sourceId!==effect.field.sourceId),effect.field];
      if (effect.weather) {
        ui.battleReplay.weather = effect.weather;
        updateBattleWeather(effect.weather);
      }
      if (effect.supplies) {
        const { side, after } = effect.supplies;
        ui.battleReplay.supplies[side] = after;
        const counter = side === 'player' && app.querySelector('.battle-player-supplies');
        if (counter) counter.textContent = fmt(after);
      }
      if (effect.recon?.side === 'enemy') {
        const { amount, round } = effect.recon;
        ui.battleReplay.enemySupplyIntel = { amount, round };
        const counter = app.querySelector('.battle-enemy-supplies');
        if (counter) counter.innerHTML = enemySupplyDisplay(ui.battleReplay.enemySupplyIntel);
      }
      for (const impact of impacts) applyBattleImpact(impact);
      if(effect.spentField){
        const used=ui.battleReplay.formations?.find(f=>f.sourceId===effect.spentField);
        if(used)spendField(ui.battleReplay,used);
      }
      if (effect.skillPoints) {
        const unit = ui.battleReplay.units.find(candidate => candidate.id === effect.skillPoints.unitId);
        if (unit) {
          unit.mp = effect.skillPoints.value;
          unit.acted = true;
          if (effect.artId) unit.resolve=0;
          if (effect.awakening?.holding) unit.holding=true;
          if (effect.awakening?.exposed) unit.exposed=true;
          if (effect.awakening?.food) unit.supplied=true;
        }
      }
      for (const {unitId,value} of effect.awakening?.points || []) {
        const recipient=ui.battleReplay.units.find(u=>u.id===unitId);
        if (recipient) recipient.mp=value;
      }
      refreshBattleUnitDetail();
    },
    onRetreatLine: (impact, duration) => {
      retreatCaption?.remove();
      retreatCaption = null;
      if (!impact) return;
      const unit = ui.battleReplay.units.find(candidate => candidate.id === impact.targetId);
      if (unit) retreatCaption = showBattleRetreatCaption(unit, impact.retreatLine, duration);
    },
    onExperience: effect.experience && (() => {
      const unit = ui.battleReplay.units.find(candidate => candidate.id === effect.experience.unitId);
      if (!unit) return;
      unit.experience = effect.promotion ? GENERAL_LEVEL_EXPERIENCE : effect.experience.value;
      refreshBattleUnitDetail();
    }),
    onPromotion: effect.promotion && (() => {
      const { unitId, level, maxMp } = effect.promotion;
      const unit = ui.battleReplay.units.find(candidate => candidate.id === unitId);
      if (!unit) return;
      unit.level = level;
      unit.maxMp = maxMp;
      if (effect.experience?.unitId === unitId) unit.experience = effect.experience.value;
      updateBattleTroopBar(unit);
      refreshBattleUnitDetail();
    })
  });
}

async function showBattleTurnNotice(side, day, previousWeather, weather) {
  const shell = app.querySelector('.battle-shell');
  const toolbar = shell?.querySelector('.battle-map-toolbar');
  if (!toolbar || document.hidden || battlePace()==='skip'||skipReplay) return;
  const overlay = document.createElement('div');
  const enemy = side === 'enemy';
  const weatherChanged = !enemy && previousWeather !== weather;
  overlay.className = 'battle-day-overlay';
  overlay.dataset.side = side;
  overlay.toggleAttribute('data-weather-changed', weatherChanged);
  overlay.setAttribute('role', 'status');
  const weatherNotice = weatherChanged ? `天气由${previousWeather}转为${weather}` : `天气${weather}`;
  overlay.setAttribute('aria-label', enemy ? `第 ${day} 天，敌军行动` : `第 ${day} 天，我军行动，${weatherNotice}`);
  overlay.innerHTML = `<div class="battle-day-band">${enemy
    ? `<p class="battle-day-title">敌军行动</p><span class="battle-day-context">第 ${safe(day)} 天</span>`
    : `<div><p class="battle-day-title">第 <span>${safe(day)}</span> 天</p>
       <p class="battle-day-action">我军行动</p></div>
       <div class="battle-day-weather">${weatherChanged ? `<span>${safe(previousWeather)}</span><span aria-hidden="true">→</span>` : ''}${battleWeatherBadge(weather)}</div>`}</div>`;
  const battle=ui.game?.battle,news=battle?.command?.notice;
  if(!enemy && news && !news.opening && news.turn===day-(battle.mode==='attack'?1:0)){
    const line=document.createElement('p');
    line.className='siege-day-report';
    line.textContent=news.text;
    overlay.append(line);
    overlay.setAttribute('aria-label',overlay.getAttribute('aria-label')+'，'+news.text);
  }
  const position = () => {
    const bounds = toolbar.getBoundingClientRect();
    overlay.style.setProperty('--battle-day-left', `${bounds.left}px`);
    overlay.style.setProperty('--battle-day-width', `${bounds.width}px`);
    overlay.style.setProperty('--battle-day-bottom', `${bounds.bottom - 8}px`);
  };
  position();
  window.addEventListener('resize', position);
  shell.inert = true;
  app.append(overlay);
  drawBattleWeatherIcons(overlay);
  try {
    // Read the overlay animation so controls stay locked until it fades away.
    const [fade] = overlay.getAnimations();
    if (fade) {if(battlePace()==='fast')fade.playbackRate=2;await playBattleMotion(fade);}
  } finally {
    window.removeEventListener('resize', position);
    overlay.remove();
    shell.inert = false;
  }
}

let skipReplay=false;
// Keep a single button outside the rerendered map so a tap across two
// consecutive cues still lands. Use the space of the disabled map controls.
function positionReplaySkip(button){
  const toolbar=app.querySelector('.battle-map-toolbar');
  if(!toolbar)return;
  const rect=toolbar.getBoundingClientRect();
  button.style.right=Math.max(8,innerWidth-rect.right+8)+'px';
  button.style.top=(rect.top+rect.bottom)/2+'px';
}
function interruptReplay(){
  if(skipReplay)return;
  skipReplay=true;
  stopBattleSounds();
  document.dispatchEvent(new Event('baye-skip'));
}
async function playBattleEffects(effects, targetCityId, quick = false, completedId = null) {
  skipReplay=false;
  const skip=document.createElement('button');
  skip.className='rq-skip';
  skip.textContent='跳过动画';
  skip.onclick=()=>{interruptReplay();skip.remove();};
  const position=()=>positionReplaySkip(skip);
  if (!autoBattleEnabled) {
    position();
    window.addEventListener('resize',position);
    document.body.append(skip);
  }
  try {
    for (const [index,effect] of effects.entries()) {
      if(skipReplay||document.hidden)break;
      if (effect.type === 'move') {
        const unit = ui.battleReplay.units.find(item => item.id === effect.unitId);
        showReplayEnemy(unit);
        await animateBattleMarch(effect.path,{forced:effect.forced,brisk:quick});
        if (unit) {
          if(!effect.forced) unit.facing = battlePathFacing(effect.path, unit.facing);
          const { x, y } = effect.path.at(-1);
          unit.x = x;
          unit.y = y;
        }
      } else if (['hit', 'cast', 'status', 'city-recovery'].includes(effect.type)) {
        if (quick && (effect.type === 'cast' || effect.type === 'hit') && effect.kind !== 'counter') {
          showReplayEnemy(occupantAt(ui.battleReplay, effect.from.x, effect.from.y));
        }
        await playBattleExchange(effect, quick);
      } else continue;
      // The final render below already draws the committed state, except during the day transition.
      if(!skipReplay && !document.hidden && (index+1<effects.length || ui.game.battle?.turn>ui.battleReplay.turn))render();
    }
  } catch (error) { console.warn('战斗特效中断，显示最终战况', error); }
  finally {
    window.removeEventListener('resize',position);
    skip.remove();
    const nextBattle = ui.game.battle;
    if (nextBattle?.turn > ui.battleReplay.turn) {
      const previousWeather = ui.battleReplay.weather;
      ui.battleReplay.weather = nextBattle.weather;
      updateBattleWeather(nextBattle.weather);
      await showBattleTurnNotice('player', nextBattle.turn, previousWeather, nextBattle.weather).catch(error => console.warn('战场换日动画中断', error));
    }
    skipReplay=false;
    battleReplayEnemyId = null;
    ui.battleReplay = null;
    ui.battleAnimating = false;
    if (transferToQuickBattle()) return;
    if (!ui.game.battle) { ui.screen = 'game'; ui.unitId = null; showBattleReport(targetCityId); }
    else if (quick) advanceBattleSelection();
    else if (advanceBattleSelection(completedId)) { queueAutoBattleStep(); return; }
    render();
    queueAutoBattleStep();
  }
}

function scheduleEnemyTurnIfReady() {
  const battle = ui.game?.battle;
  if (document.hidden || autoEnemyTurnPending || ui.screen !== 'battle' || !battle || battle.deployment) return false;
  const players = battle.units.filter(unit => unit.side === 'player' && alive(unit));
  if (!players.length || players.some(canAct)) return false;
  void startEnemyTurn(battle);
  return true;
}

async function startEnemyTurn(battle) {
  autoEnemyTurnPending = true;
  ui.battleAnimating = true;
  ui.unitId = null;
  ui.battleInspectId = null;
  ui.battleInspectTile = null;
  ui.battleMode = 'move';
  ui.battleSkillId = null;
  ui.battlePreview = null;
  battle.message = '敌军开始行动。';
  render();
  await showBattleTurnNotice('enemy', battle.turn).catch(error => console.warn('敌军过场动画中断', error));
  autoEnemyTurnPending = false;
  ui.battleAnimating = false;
  skipReplay = false;
  if (transferToQuickBattle()) return;
  if (ui.screen !== 'battle' || ui.game?.battle !== battle) return;
  try { if (!startBattleEffects(() => ui.game.endBattleTurn(), { resetSelection: true })) { render(); queueAutoBattleStep(); } }
  catch (error) { console.error('敌军回合失败', error); stopAutoBattle(); ui.toast = error.message; render(); }
}

function startBattleEffects(action, { resetSelection = false } = {}) {
  const before = JSON.parse(JSON.stringify(ui.game.battle));
  const completedId = resetSelection ? null : ui.unitId;
  ui.game.beginBattleEffects();
  let effects;
  try { action(); effects = ui.game.takeBattleEffects(); }
  catch (error) { ui.game.takeBattleEffects(); throw error; }
  if (resetSelection) ui.unitId = null;
  ui.battlePreview = null;
  ui.battleSkillId = null;
  ui.battleMode = 'move';
  const advancesDay = ui.game.battle?.turn > before.turn;
  if (advancesDay || !ui.game.battle || !autoBattleEnabled) saveProgress();
  if (battlePace()==='skip'||(!effects.length && !advancesDay)) {
    if (!ui.game.battle) { ui.screen = 'game'; showBattleReport(before.toId); }
    else if (resetSelection) advanceBattleSelection();
    return false;
  }
  ui.battleReplay = before;
  ui.battleAnimating = true;
  render();
  void playBattleEffects(effects, before.toId, resetSelection, completedId);
  return true;
}

function acceptBattleDelegation() {
  const b=ui.game?.battle;
  if(!b || b.deployment || b.delegate!==true || ui.screen!=='battle')return false;
  delete b.delegate;
  if(document.hidden)return false;
  beginQuickBattle();
  return true;
}

function beginQuickBattle(delay=0) {
  quickOpen=true;
  Object.assign(ui,{battleInspectId:null,battleInspectTile:null,battlePreview:null,battleSkillId:null,battleMode:'move'});
  stopQuick=startQuickBattle({
    game:ui.game,selectedId:ui.unitId,root:app,delay,
    onEnd:()=>leaveQuickBattle(),
    onError:error=>{
      console.error('快算中止',error);
      ui.toast='快算已停止，返回手动指挥。';
      leaveQuickBattle();
    }
  });
  render();
  app.querySelector('[data-action="quick-stop"]')?.focus({preventScroll:true});
}

function leaveQuickBattle(paint=true) {
  if(!quickOpen)return;
  quickOpen=false;
  const selected=stopQuick?.stop();
  if(stopQuick) {
    stopQuick=null;
    const b=ui.game.battle;
    ui.unitId=null;
    if(!b) {
      ui.screen='game';
      showBattleReport(ui.game.state.lastBattleReport.cityId);
    } else {
      const next=b.units.find(u=>u.id===selected && canAct(u)) || nextPlayer(b,null);
      if(next)selectBattleUnit(next.id,true);
    }
    saveProgress();
  }
  if(paint) {
    render();
    if(ui.screen==='battle')app.querySelector('[data-action="battle-more"]')?.focus({preventScroll:true});
  }
}

// Keep the actual buttons mounted outside the map, including while the
// turn banner makes the battlefield inert and while a finger is down.
function positionAutoControls() {
  const slot = app.querySelector('[data-auto-slot]');
  if (!slot || !autoControls) return;
  const {left,top,width,height} = slot.getBoundingClientRect();
  Object.assign(autoControls.style, {left:left+'px', top:top+'px', width:width+'px', height:height+'px'});
}

function setAutoSkipAnimations(skip) {
  autoSkipAnimations = skip;
  const toggle = autoControls.querySelector('[data-action="battle-skip"]');
  toggle.textContent = skip ? '恢复动画' : '跳过动画';
  toggle.setAttribute('aria-pressed', String(skip));
  for (const option of autoControls.querySelectorAll('[data-rate]'))
    option.setAttribute('aria-pressed', String(!skip && Number(option.dataset.rate) === autoBattleRate));
  const hint = app.querySelector('.battle-instruction-text');
  if (hint) hint.textContent = hint.title = autoBattleHint();
  if (skip && ui.battleAnimating) interruptReplay();
}

function startAutoBattle(rate = 1) {
  autoBattleEnabled = true;
  autoBattleRate = rate;
  ui.battleInspectId = null;
  ui.battleInspectTile = null;
  ui.battlePreview = null;
  autoControls = document.createElement('div');
  autoControls.className = 'battle-playback';
  autoControls.setAttribute('role','group');
  autoControls.setAttribute('aria-label','自动作战');
  autoControls.innerHTML = `
    <button data-rate="1" aria-label="自动作战 1 倍速" aria-pressed="${rate===1}">1×</button>
    <button data-rate="2" aria-label="自动作战 2 倍速" aria-pressed="${rate===2}">2×</button>
    <button data-action="battle-skip" aria-pressed="false">跳过动画</button>
    <button data-action="battle-quick" aria-label="快算本战">快算</button>
    <button class="battle-auto-toggle active" data-action="battle-auto-toggle" aria-label="接管作战，停止自动">接管</button>`;
  autoControls.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if (!button || !autoBattleEnabled) return;
    if (button.dataset.rate) {
      const remaining = Math.max(0,autoDeadline-performance.now()) * autoBattleRate;
      autoBattleRate = Number(button.dataset.rate);
      setAutoSkipAnimations(false);
      if (battleMotion) battleMotion.playbackRate = autoBattleRate;
      if (autoBattleTimer !== null) {
        clearTimeout(autoBattleTimer);
        autoBattleTimer = null;
        queueAutoBattleStep(remaining);
      }
    } else if (button.dataset.action === 'battle-skip') {
      setAutoSkipAnimations(!autoSkipAnimations);
    } else if (button.dataset.action === 'battle-quick') {
      autoQuickPending = true;
      if (ui.battleAnimating) interruptReplay();
      else transferToQuickBattle();
    } else takeOverBattle();
  });
  document.body.append(autoControls);
  window.addEventListener('resize',positionAutoControls);
  render();
  queueAutoBattleStep(1100);
}

// Movement is committed after the animation, attacks before it. Hand over
// only at a settled boundary so quick mode cannot repeat or drop an order.
function transferToQuickBattle() {
  if (!autoQuickPending || !ui.game?.battle || ui.screen !== 'battle') return false;
  stopAutoBattle();
  beginQuickBattle(1000);
  return true;
}

function takeOverBattle() {
  stopAutoBattle();
  if (ui.battleAnimating) interruptReplay();
  else render();
}

function stopAutoBattle() {
  autoBattleEnabled = false;
  autoSkipAnimations = false;
  autoQuickPending = false;
  autoControls?.remove();
  autoControls = null;
  window.removeEventListener('resize',positionAutoControls);
  if (autoBattleTimer !== null) clearTimeout(autoBattleTimer);
  autoBattleTimer = null;
}

function queueAutoBattleStep(delay = 650) {
  if (!autoBattleEnabled || autoBattleTimer !== null) return;
  if (ui.screen !== 'battle' || !ui.game?.battle) { stopAutoBattle(); return; }
  const wait = delay / autoBattleRate;
  autoDeadline = performance.now() + wait;
  autoBattleTimer = setTimeout(() => {
    autoBattleTimer = null;
    try { runAutoBattleStep(); }
    catch (error) { console.error('自动作战中断', error); stopAutoBattle(); ui.battleAnimating = false; ui.toast = `自动作战已停止：${error.message}`; render(); }
  }, wait);
}

function runAutoBattleStep() {
  if (!autoBattleEnabled || ui.screen !== 'battle' || !ui.game?.battle || ui.battleAnimating || autoEnemyTurnPending) return;
  const battle = ui.game.battle;
  const plan = planAutoBattleAction(battle, ui.unitId);
  if (!plan) {
    if (scheduleEnemyTurnIfReady()) return;
    stopAutoBattle();
    render();
    return;
  }
  const unit = battle.units.find(item => item.id === plan.unitId);
  ui.unitId = plan.unitId;
  ui.battleInspectId = null;
  ui.battleMode = 'move';
  ui.battleSkillId = null;
  ui.battlePreview = null;
  ui.battleFocus = {x:unit.x,y:unit.y,follow:true};
  try {
    if (plan.type === 'move') {
      ui.battleAnimating = true;
      render();
      void finishBattleMarch(plan, unit.id);
      return;
    }
    if (plan.type === 'attack' || plan.type === 'skill') {
      if (!startBattleEffects(() => executeAutoOrder(ui.game,plan))) {
        if (!advanceBattleSelection(unit.id)) render();
        queueAutoBattleStep();
      }
      return;
    }
    if(plan.type==='wait' && battle.cityDefense && (battle.mode==='defend' || battle.buildRules===1)) {
      const last=settleIdleOrders(ui.game,plan);
      ui.battleFocus=null;
      if(!scheduleEnemyTurnIfReady()) {
        selectBattleUnit(nextPlayer(battle,last)?.id,false);
        render();
        queueAutoBattleStep();
      }
      return;
    }
    executeAutoOrder(ui.game,plan);
    if (!advanceBattleSelection(unit.id)) render();
    queueAutoBattleStep();
  } catch (error) {
    console.error('自动作战中断', error);
    stopAutoBattle();
    ui.battleAnimating = false;
    ui.toast = `自动作战已停止：${error.message}`;
    render();
  }
}

// A projected tile can be just over one CSS pixel wide. A click rounds its
// coordinates to integers, while the preceding pointerup retains subpixels.
const insetTaps = new WeakMap();
app.addEventListener('pointerup', event => {
  const control = event.target.closest('.battle-minimap-button, .battle-overview-map');
  if (control && event.isPrimary && event.button === 0) {
    insetTaps.set(control, { clientX:event.clientX, clientY:event.clientY, detail:1 });
  }
});

app.addEventListener('click', event => {
  if (battleLoading) return;
  if (!event.target.closest('.battle-equipment')) toggleBattleDetailPanel('battle-equipment-panel', null);
  if (!event.target.closest('.branch-trigger, #branch-panel')) toggleBattleDetailPanel('branch-panel', null);
  if (!event.target.closest('.battle-status-control')) toggleBattleDetailPanel('battle-status-panel', null);
  if (event.target.matches('.world-map-dialog')) {
    event.target.querySelector('[data-action="close-map-panel"]')?.click();
    return;
  }
  const t = event.target.closest('[data-action]') ||
    (event.target.matches('.play-shell .command-overlay:not([data-opening-review]), .strategy-order-overlay') ?
      event.target.querySelector('.task-back, [data-action="close-command"], [data-action="cancel-distribution"], [data-action="cancel-order"]') : null);
  if (!t || !t.isConnected || t.disabled || t.closest('[inert]')) return;
  if (t.classList.contains('report-overlay') && event.target !== t) return;
  if (t.dataset.action === 'tile' && Date.now() - battleDragAt < 350) return;
  if (ui.battleAnimating && t.dataset.action !== 'battle-auto-toggle') return;
  try {
    ui.toast = '';
    const a = t.dataset.action;
    if(a!=='review-receipt')ui.receipt=null;
    if(a==='task-help'){
      const rules=ui.commandMenu==='relief';
      const sheet=document.createElement('dialog');
      sheet.className='task-help';
      sheet.setAttribute('aria-label',rules?'运粮规则':'托管说明');
      sheet.innerHTML=`<header><h2>${rules?'运粮规则':'托管说明'}</h2><button aria-label="关闭说明" autofocus>×</button></header>
        ${rules?reliefRules(ui.game,ui.realm):
          `<p>月底只调派未接令武将。先救灾，再追查线索、执行内政策略。每城每月最多寻访一次。</p><p>君主在城时任太守，否则由城中智力最高的武将代理。</p>
          <p>开垦、招商需 5 体力，寻访、追查需 8 体力。缺人且付得起政令与宴请时才宴请，每人 100 金。</p>
          <p>募兵、补兵、运粮可分别启用，关闭内政托管不影响军务。每月最多派一将募兵补缺，预留城金，粮不足即停。手动政令优先。</p>`}`;
      app.append(sheet);
      sheet.addEventListener('click',e=>{if(e.target===sheet || e.target.closest('button'))sheet.close();});
      sheet.addEventListener('close',()=>sheet.remove(),{once:true});
      sheet.showModal();
      return;
    }
    if(a==='draft59'){showDraft(app,ui,safe,render);return;}
    if(a==='gallery59'){closePlayMenu(true);showGallery(app,ui.catalog,ui.screen==='game'?ui.game:null,safe);return;}
    if(a==='quality'){
      closePlayMenu();
      const game=['game','battle'].includes(ui.screen)?ui.game:null;
      showQuality(app,{game,city:game?.city(ui.cityId)||game?.ownedCities()[0],guide:t.dataset.guide==='true',safe,
        finish:selector=>{
          ui.battleMoreOpen=false;
          render();
          if(selector)app.querySelector(selector)?.click();
          else app.querySelector('.cover-guide,.play-menu summary,[data-action="battle-more"]')?.focus({preventScroll:true});
        }});
      return;
    }
    if(a==='tactic-map'){
      const battle=ui.game.battle;
      openSurvey(app,ui.game,Number(t.dataset.from),Number(t.dataset.to),safe,
        battle&&!battle.deployment&&!ui.battlePreview?site=>{
          ui.battleFocus={x:site.x,y:site.y};
          ui.battleInspectId=null;
          ui.battleInspectTile={...ui.battleFocus,hint:site.broken?'此格设施已经失效':'点「兵种效果」查看设施规则'};
          render();
        }:null,JSON.parse(t.dataset.columns||'null'));
      return;
    }
    if(a==='open-saga') {
      closePlayMenu();
      showSaga(app,ui.game,{safe,generalPortrait,save:saveProgress,refresh:render});
      return;
    }
    if(a==='open-paths') {
      openOfficerPaths(ui.game.city(t.dataset.city),t.dataset.id);
      return;
    }
    if(a==='open-atlas') {
      // A preview must leave the source, allies, cargo and selection intact.
      const locate=ui.pendingOrder || ui.mapOrderDraft ? null : id=>{
        selectMapCity(id);
        ui.mapPanel=null;
        render();
      };
      showCityAtlas(app,ui.game,ui.game.city(t.dataset.city),locate);
      return;
    }
    if(ui.pendingOrder?.scoutId && a!=='march-scout')ui.pendingOrder.scoutId=null;
    if (a === 'deployment-bonds') {
      showDeploymentBonds(app,ui.game,ui.pendingOrder);
      return;
    }
    if (a === 'bond-story') {
      const roster=ui.screen==='chronicle'?ui.chronicleRecord?.officers:Object.values(ui.game?.state.chronicle?.officers||{});
      const memory=roster?.flatMap(o=>o.career?.memories||[]).find(m=>m.key===t.dataset.id);
      if(memory)replayMemory(app,memory,generalPortrait);
      return;
    }
    if (a === 'officer-career') {
      const state = ui.game?.state;
      const record = ui.screen === 'chronicle' ? ui.chronicleRecord :
        state?.winner === 'victory' ? campaignSummary(state,ui.catalog.scenarios[state.scenarioId]) : null;
      const id = t.dataset.id;
      const officer = record ? record.officers.find(o=>o.id===id) : state?.chronicle?.officers[id];
      if (officer) {
        const live = !record && ui.game.cities.flatMap(c=>c.generals).find(g=>g.id===id && g.owner===state.player);
        showCareer(app,live ? {...officer,level:live.level} : officer,record?.endedAt,{safe,fmt,generalPortrait,game:record?null:ui.game,record});
      }
      return;
    }
    let nextFocus;
    if(quickOpen && !['quick-stop','quick-start','quick-watch'].includes(a)) return;
    if (autoBattleEnabled && ui.screen === 'battle' && !['battle-auto-toggle', 'retreat', 'battle-minimap-pick', 'battle-focus-player', 'battle-focus-city'].includes(a)) return;
    // 短屏上行军后自动展开的计谋列表会盖住定位落点，定位时仅收起未选计谋的列表。
    if (ui.battleMode==='skills' && !ui.battlePreview &&
        ['battle-focus-city','battle-focus-player','battle-route-focus','battle-overview-pick','battle-minimap-pick'].includes(a)) {
      ui.battleMode='move';
      ui.battleSkillId=null;
    }
    if (['battle-move', 'battle-attack', 'battle-skill-open', 'battle-skill-pick', 'battle-wait',
      'battle-undo', 'battle-preview-confirm', 'battle-preview-cancel'].includes(a)) {
      ui.battleInspectId = null;
      ui.battleInspectTile = null;
    }
    if (a === 'toggle-music') {
      const enabled = toggleMusic();
      t.setAttribute('aria-pressed', String(enabled));
      t.querySelector('span').textContent = enabled ? '开启' : '关闭';
      return;
    }
    if (a === 'toggle-sound') {
      const enabled = !soundEffectsEnabled();
      setSoundEffectsEnabled(enabled);
      t.setAttribute('aria-pressed', String(enabled));
      t.querySelector('span').textContent = enabled ? '开启' : '关闭';
      if (event.isTrusted) playButtonSound(t);
      return;
    }
    if (event.isTrusted && !['map-pick', 'save-slot', 'load-slot', 'confirm-save-action'].includes(a)) playButtonSound(t);
    if (a === 'save-chronicle' && !ui.game?.state.practice && ui.game?.state.winner === 'victory') {
      const state = ui.game.state;
      const status = app.querySelector('.chronicle-save-status');
      try {
        saveCampaignSummary(campaignSummary(state, ui.catalog.scenarios[state.scenarioId]));
        t.disabled = true;
        t.textContent = '纪事已保存';
        status.textContent = '已保存，可从首页「霸业纪事」回看。';
      } catch {
        status.textContent = '暂时无法保存纪事，请检查浏览器存储空间。';
      }
      return;
    }
    if (a==='front-gallery' || (a==='front-city' && ui.screen==='gallery')) {
      ui.screen='gallery';
      ui.pincer=null;
      ui.frontCity=t.dataset.city || ui.frontCity || '徐州';
      ui.battleMoreOpen=false;
      render();
      window.scrollTo(0,0);
      return;
    }
    if (a==='front-mode' && ui.screen==='gallery') {
      ui.pincer=t.dataset.mode==='pair' ? {first:null} : null;
      return render();
    }
    if(a==='front-difficulty' && ui.screen==='gallery' && validDifficulty(t.dataset.id)){
      ui.frontDifficulty=t.dataset.id;
      render();
      app.querySelector('[data-action="front-difficulty"][aria-pressed="true"]')?.focus({preventScroll:true});
      return;
    }
    if (a==='front-practice' && ui.screen==='gallery') {
      const from=t.dataset.from;
      if(!ui.pincer)return openMapSample(ui.catalog,ui.frontCity,from);
      if(!ui.pincer.first || ui.pincer.first===from){
        ui.pincer.first=ui.pincer.first ? null : from;
        return render();
      }
      return openMapSample(ui.catalog,ui.frontCity,ui.pincer.first,from);
    }
    if (a === 'open-chronicle-archive') { ui.screen = 'chronicle'; ui.chronicleRecord = null; }
    else if (a === 'view-chronicle') { ui.chronicleRecord = campaignArchive().find(record => record.id === t.dataset.id); }
    else if (a === 'menu') { saveProgress(); ui.screen = 'menu'; ui.chronicleRecord = null; ui.commandMenu = null; ui.generalId = null; ui.economyDraft = null; ui.pendingItem = null; endMapOrder(); ui.confirmMonth = false; ui.pendingOrder = null; ui.pendingDistribution = null; ui.report = null; ui.worldReport = null; ui.pendingSiegeWorldReport = null; ui.worldReportFromHistory = false; ui.saveMenu = false; }
    else if (a === 'open-game-help') {
      closePlayMenu(true);
      app.querySelector('.play-help-dialog').showModal();
      return;
    }
    else if (a === 'return-scenarios') { ui.confirmScenarios = true; nextFocus = '[data-action="cancel-scenarios"]'; }
    else if (a === 'cancel-scenarios') { ui.confirmScenarios = false; nextFocus = '.play-menu summary'; }
    else if (a === 'confirm-scenarios') {
      saveProgress();
      resetDraft(ui,lastScenario); ui.confirmScenarios = false; ui.screen = 'scenarios'; ui.game = null; ui.ruler = null; ui.difficulty='standard';
      ui.commandMenu = null; ui.generalId = null; ui.economyDraft = null; ui.pendingItem = null;
      endMapOrder(); ui.pendingOrder = null; ui.pendingDistribution = null; ui.report = null; ui.worldReport = null;
      ui.pendingSiegeWorldReport = null; ui.confirmMonth = false; ui.saveMenu = false;
      Object.assign(ui, { mapPanel: null, personnelReview: null, disposalSelection: [] }); commandScroll.clear();
    }
    else if (a === 'new') { resetDraft(ui,lastScenario); ui.screen = 'scenarios'; ui.ruler = null; ui.difficulty='standard'; Object.assign(ui, { mapPanel: null, personnelReview: null, disposalSelection: [] }); commandScroll.clear(); }
    else if (a === 'open-difficulty') {
      const game=ui.screen==='game'?ui.game:null;
      if(game)closePlayMenu(true);
      showDifficulty(app,{game,scenario:ui.screen==='rulers'?draftScenario(ui):ui.catalog.scenarios[ui.scenario],ruler:ui.screen==='rulers'&&ui.ruler?ui.setup?.king?.name||ui.ruler:null,
        onPeace:game && !ui.pendingOrder && !ui.commandMenu && !ui.mapOrderDraft ? ({cityId,ruler,key})=>{
          pages.open(t,{cityId,commandMenu:'embassy',embassy:{ruler,profile:true,directProfile:true,key,originLabel:'返回地图'}});
          render();
        }:null,
        id:ui.difficulty,safe,onChoose:id=>{
          ui.difficulty=id;
          render();
          app.querySelector('[data-action="open-difficulty"]')?.focus({preventScroll:true});
        }});
      return;
    }
    else if (a === 'scenarios') ui.screen = 'scenarios';
    else if (a === 'scenario') {
      const id = Number(t.dataset.id);
      if (id===ui.scenario || !ui.catalog.scenarios[id]) return;
      resetDraft(ui,id);
      lastScenario=id;
      try { localStorage.setItem(scenarioPreference,String(id)); } catch { /* Keep the in-session choice. */ }
    }
    else if (a === 'rulers') ui.screen = 'rulers';
    else if (a === 'ruler') ui.ruler = t.dataset.ruler;
    else if (a === 'random-ruler') {
      const names = ui.catalog.scenarios[ui.scenario].rulers;
      ui.ruler = names[Math.floor(Math.random() * names.length)];
    }
    else if (a === 'opening-detail') { app.querySelector('.jade-faction-detail')?.showModal(); return; }
    else if (a === 'close-opening-detail') { app.querySelector('.jade-faction-detail')?.close(); return; }
    else if (a === 'start') {
      ui.game=new GameModel(ui.catalog,ui.scenario,ui.ruler,ui.draftSeed,ui.difficulty,ui.setup);
      collectGallery(ui.game.state);
      pages.reset();
      Object.assign(ui,{inquiryQuery:'',cityId:openingCities(ui.game.state,ui.game.player)[0]?.id ?? 0,report:null,worldReport:null,
        pendingSiegeWorldReport:null,worldReportFromHistory:false,saveMenu:false,screen:'game'});
    }
    else if (a === 'open-saves' || a === 'save') {
      if (ui.battleMoreOpen || t.closest('.play-menu')) nextFocus = '.save-heading button';
      ui.battleMoreOpen = false;
      ui.saveMenu = true;
      ui.saveConfirm = null;
      ui.importPreview = null;
    }
    else if (a === 'close-saves') {
      ui.saveMenu = false; ui.saveConfirm = null; ui.importPreview = null;
      if (ui.screen === 'battle') nextFocus = '[data-action="battle-more"]';
      else if (ui.screen === 'game') nextFocus = '.play-menu summary';
    }
    else if (a==='export-backup'&&ui.screen==='menu'){
      const {text,skipped}=exportBackup();
      const direct=downloadSave('三国霸业-换机备份-'+Date.now()+'.json',text);
      ui.toast=(direct?'已导出完整备份。':'请在系统中保存。')+(skipped?'已跳过 '+skipped+' 份损坏存档。':'');
    }
    else if (a==='import-backup'&&ui.screen==='menu'){
      ui.importSlot='backup';
      app.querySelector('.save-file-input')?.click();
      return;
    }
    else if (['save-slot', 'load-slot', 'export-slot', 'import-slot'].includes(a)) {
      const slot = Number(t.closest('[data-slot]')?.dataset.slot);
      if (a === 'save-slot') {
        if (!ui.game) throw new Error('请先进入战局');
        if (listSlots()[slot - 1]?.save || listSlots()[slot - 1]?.error) ui.saveConfirm = { slot, mode: 'save' };
        else {
          writeSlot(slot, playableSnapshot(),{resumeCityId:ui.cityId});
          playUiSound('save');
          ui.saveMenu = false;
          ui.toast = `战局已保存到存档 ${slot}。`;
          if (ui.screen === 'battle') nextFocus = '[data-action="battle-more"]';
        }
      } else if (a === 'load-slot') {
        if (ui.game && ['game','battle'].includes(ui.screen)) ui.saveConfirm = { slot, mode: 'load' };
        else return loadSlot(slot);
      } else if (a === 'export-slot') {
        const data = exportSlot(slot);
        const save = readSlot(slot);
        const filename = `三国霸业-${save.state.player}-${save.state.year}年${save.state.month}月-存档${slot}.json`;
        if(downloadSave(filename,data))ui.toast = `存档 ${slot} 已导出。`;
      } else {
        ui.importSlot = slot;
        app.querySelector('.save-file-input')?.click();
        return;
      }
    }
    else if(a==='restore-checkpoint'){
      ui.saveConfirm={mode:'recover',stamp:Number(t.dataset.time)};
      nextFocus='[data-action="confirm-save-action"]';
    }
    else if (a === 'cancel-save-confirm') ui.saveConfirm = null;
    else if (a === 'confirm-save-action') {
      const { slot, mode } = ui.saveConfirm;
      if (mode === 'recover')return loadSlot(0,ui.saveConfirm.stamp);
      if (mode === 'load') return loadSlot(slot);
      writeSlot(slot, playableSnapshot(),{resumeCityId:ui.cityId});
      playUiSound('save');
      ui.saveConfirm = null;
      ui.saveMenu = false;
      ui.toast = `战局已保存到存档 ${slot}。`;
      if (ui.screen === 'battle') nextFocus = '[data-action="battle-more"]';
    }
    else if (a === 'cancel-import') ui.importPreview = null;
    else if (a === 'confirm-import') {
      const { slot, state, resumeCityId } = ui.importPreview;
      writeSlot(slot, state,{resumeCityId});
      ui.importPreview = null;
      ui.saveMenu = false;
      ui.toast = `战局已导入到存档 ${slot}。`;
    }
    else if (a === 'open-map-panel'){
      if(t.dataset.id==='ready')pages.open(t,{commandMenu:'city',cityTab:'officers',officerFilter:'ready'});
      else pages.open(t,{mapPanel:t.dataset.id,mapOrderDraft:ui.mapOrderDraft,economyDraft:ui.economyDraft});
    }
    else if (a === 'close-map-panel' || a==='cancel-map-order')pages.back();
    else if(a==='switch-city' && ui.mapPanel==='filters'){
      const selected=ownCity(t.dataset.id);
      pages.back();
      pages.selectCity(selected.id);
      nextFocus='[data-action="filter-city"]';
    }
    else if (a==='filter-city')pages.open(t,{mapPanel:'filters',cityFilter:ui.cityFilter});
    else if (a==='step-city' || a==='filter-select'){
      if(a==='filter-select')pages.back();
      if(ui.pendingOrder || ui.economyDraft || ui.mapOrderDraft || (ui.commandMenu!=='city' && !isEdictBook(ui.commandMenu)))return;
      const filter=a==='filter-select'?t.dataset.id:ui.cityFilter;
      const list=citySequence(ui.game,filter);
      const current=list.findIndex(c=>c.id===ui.cityId);
      if(!list.length)throw Error('暂无符合条件的己城，请更换筛选');
      ui.cityFilter=filter;
      const step=a==='filter-select'?0:Number(t.dataset.id);
      const index=current<0?(step<0?list.length-1:0):(current+step+list.length)%list.length;
      pages.selectCity(list[index].id);
      nextFocus=step?`[data-action="step-city"][data-id="${step}"]`:'[data-action="filter-city"]';
    }
    else if (a==='city-tab' || a==='inspect-city'){
      const cityId=a==='inspect-city'?Number(t.dataset.id):ui.cityId;
      const tab=a==='inspect-city'?'overview':t.dataset.id;
      if(!ui.game.city(cityId))throw Error('城池已变动');
      if(ui.commandMenu==='city' && a==='city-tab'){
        ui.cityTab=tab;
        nextFocus=`.cp-tabs [data-id="${tab}"]`;
      }else if(isEdictBook(ui.commandMenu) && pages.previous?.commandMenu==='city' &&
          pages.previous.cityId===cityId && pages.previous.cityTab===tab){
        pages.back();
      }else pages.open(t,{cityId,commandMenu:'city',cityTab:tab,cityFilter:ui.cityFilter});
    }
    else if(a==='locate-city')selectMapCity(ui.cityId,t);
    else if(a==='officer-filter'){ui.cityTab='officers';ui.officerFilter=t.dataset.id;}
    else if(a==='intel-tab'){
      ui.intelTab=t.dataset.id;
      nextFocus='.cp-tabs [aria-pressed="true"]';
    }
    else if(a==='talent-filter')ui.talentFilter=t.dataset.id;
    else if(a==='open-disposal')pages.open(t,{commandMenu:'disposal'});
    else if(a==='company-open'){
      pages.open(t,{commandMenu:'company',companyDraft:{cityId:ui.cityId,type:'battle',selectedIds:[],teamOpen:true}});
    }
    else if(a==='company-start'){
      pages.open(t,{mapOrderDraft:{type:'battle',sourceId:ui.cityId,company:ui.companyDraft}});
    }
    else if(a==='choose-company' || (a==='choose-general' && ui.commandMenu==='company')){
      const draft=ui.companyDraft;
      const id=t.dataset.id;
      draft.overwrite=false;
      if(draft.selectedIds.includes(id))draft.selectedIds=draft.selectedIds.filter(item=>item!==id);
      else if(draft.selectedIds.length>=MAX_BATTLE_GENERALS)throw Error('最多选择十将');
      else if(ui.game.availableGenerals(ui.cityId,'battle').some(g=>g.id===id))draft.selectedIds.push(id);
    }
    else if(a==='toggle-month-reminders' && ui.confirmMonth){
      showMonthReminders=!showMonthReminders;
      try {localStorage.setItem(reminderKey,showMonthReminders?'on':'off');} catch {ui.toast='提醒设置仅本次有效';}
      nextFocus='[data-action="toggle-month-reminders"]';
    }
    else if(a==='month-task' && ui.confirmMonth){
      const task=monthOpportunities(ui.game,ui.cityId).find(item=>item.key===t.dataset.id);
      if(!task)throw Error('该事项已处理或已失效');
      const {city,kind,person}=task;
      if(kind==='promotion')openPromotion(t,city,person);
      else if(kind==='academy')openAcademy(t,city.id);
      else if(kind==='search')pages.open(t,{cityId:city.id,pendingOrder:{type:'search',cityId:city.id,selectedIds:[]}});
      else pages.open(t,{cityId:city.id,commandMenu:kind});
    }
    else if(a==='urgent-task' || a==='govern-city' || a==='read-letter'){
      const taskKey=a==='urgent-task'?t.dataset.id:(a==='read-letter'?'letter:':'disaster:')+t.dataset.id;
      const task=campaignAgenda(ui.game).find(r=>r.key===taskKey);
      if(!task)throw Error('该事项已处理或已失效');
      handleAgenda(t,task);
    }
    else if(a==='supply-origins'){
      const city=ownCity(t.dataset.id);
      pages.open(t,{cityId:city.id,commandMenu:'donors'});
    }
    else if(a==='choose-donor'){
      const target=ownCity(ui.cityId);
      const source=supplyOrigins(ui.game,target,executorReason).find(c=>c.city.id===Number(t.dataset.id));
      if(!source || source.reason)throw Error(source?.reason||'道路不通');
      const cityId=source.city.id;
      pages.open(t,{cityId,commandMenu:'transport',economyDraft:{type:'transport',cityId,targetId:target.id,
        food:source.amount,money:0,troops:0}});
    }
    else if(a==='march-origins')pages.open(t,{commandMenu:'origins'});
    else if(a==='choose-origin'){
      const target=ui.game.city(ui.cityId);
      const origin=marchOrigins(ui.game,target,executorReason).find(r=>r.city.id===Number(t.dataset.id));
      if(!origin || origin.reason)throw Error(origin?.reason||'出征道路或条约已变');
      const cityId=origin.city.id;
      pages.open(t,{cityId,mapOrderDraft:{type:'battle',sourceId:cityId},
        pendingOrder:{type:'battle',cityId,targetId:target.id,selectedIds:[],money:0,foodManual:false}});
    }
    else if (a === 'map-pick') {
      let distance = 25, nearest;
      for (const button of t.querySelectorAll('.map-city:not(:disabled)')) {
        const rect = button.getBoundingClientRect();
        const candidate = Math.hypot(event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2);
        if (candidate <= distance) { distance = candidate; nearest = button; }
      }
      if (!nearest) return;
      if (event.isTrusted) playButtonSound(nearest);
      selectMapCity(nearest.dataset.id,nearest);
    }
    else if (a === 'city') selectMapCity(t.dataset.id,t);
    else if (a === 'map-order-target') selectMapDestination(t.dataset.id,t);
    else if (a==='scout-foreign')beginScout(t,ownCity(ui.cityId),ui.game.city(t.dataset.id));
    else if (a === 'scout-selected-city') {
      const target = ui.game.city(ui.cityId);
      const source = target && target.owner !== ui.game.player ? scoutingSource(ui.game, target) : null;
      beginScout(t,source,target);
    }
    else if (a === 'start-map-order') {
      pages.open(t,{mapOrderDraft:{type:t.dataset.id,sourceId:ui.cityId}});
    }
    else if (a === 'open-command') {
      const commandMenu=t.dataset.id;
      if(isEdictBook(commandMenu) && isEdictBook(ui.commandMenu)){
        ui.commandMenu=commandMenu;
        nextFocus='.edict-book nav [aria-pressed="true"]';
      }else if(isEdictBook(commandMenu) && ui.commandMenu==='city' &&
          pages.previous?.commandMenu===commandMenu && pages.previous.cityId===ui.cityId){
        pages.back();
      }else pages.open(t,{commandMenu,cityFilter:ui.cityFilter});
    }
    else if (a==='grain-ledger'){
      pages.open(t,{cityId:ownCity(t.dataset.id).id,mapPanel:'food'});
    }
    else if (a === 'front-supply') {
      pages.open(t,{commandMenu:'front-supply',supplyDraft:{fronts:frontSupplyPlan(ui.game),excluded:new Set()}});
      commandScroll.delete(ui.cityId+'-front-supply');
    }
    else if (a === 'supply-toggle') {
      const id=Number(t.dataset.id),excluded=ui.supplyDraft.excluded;
      if(!excluded.delete(id))excluded.add(id);
    }
    else if (a === 'supply-all') {
      const draft=ui.supplyDraft;
      if(draft.excluded.size)draft.excluded.clear();
      else draft.excluded=new Set(draft.fronts.flatMap(f=>f.columns.map(c=>c.from)));
    }
    else if (a === 'supply-back' || a === 'supply-send' || (a==='close-command' && ui.commandMenu==='front-supply')) {
      const {fronts,excluded}=ui.supplyDraft;
      if(a==='supply-send'){
        const selected=fronts.flatMap(f=>f.columns).filter(c=>!excluded.has(c.from));
        const orders=dispatchFrontSupply(ui.game,selected);
        ui.toast='已派 '+orders.length+' 路粮队，月底送达';
        saveProgress();
      }
      pages.back();
    }
    else if(a==='realm-overview')pages.open(t,{commandMenu:'realm'});
    else if (a === 'toggle-automation') {
      const city=ownCity(t.dataset.id);
      toggleAutomation(ui.game,city);
      saveProgress();
    }
    else if (a === 'realm-edit') {
      pages.open(t,{commandMenu:'realm-edit',realm:governanceDraft(ui.game,t.dataset.id)});
      commandScroll.delete(ui.cityId+'-realm-edit-'+ui.realm.scope);
    }
    else if(a==='relief-edit'){
      pages.open(t,{commandMenu:'relief',realm:governanceDraft(ui.game,ui.realm.scope)});
    }
    else if(a==='grain-preset' || a==='economy-max'){
      applyPreset(t);
      return;
    }
    else if(a==='relief-save'){
      const {scope,routeId,targetFood,reserveFood,allowRisk}=ui.realm;
      const patch={routeId,targetFood,reserveFood,allowRisk};
      assignPolicy(ui.game,scope,patch);
      pages.back(state=>state.commandMenu==='realm-edit');
      Object.assign(ui.realm,patch);
      ui.toast='粮道已保存 · '+grainPreview(ui.game,governanceDraft(ui.game,scope)).note;
      saveProgress();
    }
    else if(a==='relief-map'){
      if(ui.commandMenu==='relief' && pages.previous?.mapOrderDraft?.type==='relief'){
        pages.back(state=>state.mapOrderDraft?.type==='relief' && !state.mapPanel);
      }else pages.open(t,{mapOrderDraft:{type:'relief',sourceId:ui.realm.scope,
        relief:ui.commandMenu==='relief'?{...ui.realm}:null}});
    }
    else if(a==='relief-off'){
      Object.assign(ui.realm,{routeId:null,allowRisk:false,targetFood:0,reserveFood:0});
      ui.toast='保存后关闭自动运粮';
    }
    else if(a==='realm-pause'){
      ui.realm.paused=!ui.realm.paused;
      nextFocus='[data-action="realm-save"]';
    }
    else if(a==='realm-close' || (a==='command-back' && ui.commandMenu==='realm-edit' && ui.realm.closing)){
      ui.realm.closing=a==='realm-close';
      nextFocus=ui.realm.closing?'[data-action="command-back"]':'[data-action="realm-close"]';
    }
    else if(a==='realm-restore'){
      const city=ui.game.city(ui.realm.scope);
      Object.assign(ui.realm,city.domesticDelegation?.resume);
      ui.toast='已载入上次设置，确认开启后生效';
    }
    else if (a === 'realm-option') {
      const {key,id}=t.dataset;
      if (key==='enabled') {
        ui.realm.enabled=id==='yes';
      } else if (key==='policy') {
        ui.realm.policy=id;
        if(typeof ui.realm.scope==='number')ui.realm.enabled=true;
        nextFocus=`[data-key="policy"][data-id="${id}"]`;
      }
      else if (key==='replenish') ui.realm[key]=id;
      else if (['treasures','recruit','allowRisk'].includes(key)) ui.realm[key]=id==='yes';
    }
    else if (a === 'realm-save') {
      const {scope,closing,...settings}=ui.realm;
      if(closing && typeof scope==='number'){
        closeAutomation(ui.game,ui.game.city(scope));
        ui.toast='已关闭本城托管，保留上次设置';
      }else{
        if(typeof scope==='number' && !hasAutomation(settings))settings.paused=false;
        const patch=scope==='new' || typeof scope==='number' ? settings :
          settings.policy==='manual' ? {enabled:false} : {enabled:true,policy:settings.policy};
        assignPolicy(ui.game,scope,patch);
        const onCard=pages.previous?.commandMenu==='domestic';
        ui.toast=settings.paused?(onCard?'':'本月暂停，下月自动恢复'):
          settings.routeId!=null && !settings.allowRisk && convoyRoute(ui.game,scope,settings.routeId)?.risk
          ? '策略已保存 · 未允许走险路，自动运粮暂停' : onCard?'':'城池策略已保存';
      }
      pages.back();
      saveProgress();
    }
    else if(a==='open-embassy') {
      const ruler=t.dataset.ruler;
      const cityId=ruler && ui.game.city(ui.cityId)?.owner===ruler ? ui.cityId : null;
      enterEmbassy(t,{tab:t.dataset.tab,ruler,profile:!!ruler,cityId});
    }
    else if(a==='close-command' && ui.commandMenu==='embassy' && ui.embassy.directProfile) {
      // A direct negotiation has no diplomacy overview underneath. The bottom
      // Back button still returns to the draft for edits.
      pages.back();
    }
    else if((a.startsWith('embassy-') || a==='close-command') && ui.commandMenu==='embassy') {
      const result=diplomacyAction(ui.game,ui.game.city(ui.cityId),ui.embassy,a==='close-command'?{dataset:{action:'embassy-back'}}:t);
      if(result.back)pages.back();
      if(result.message)saveProgress();
    }
    else if(a==='rescue-select') {
      const game=ui.game,city=game.city(ui.cityId);
      const person=displaced(game).find(p=>p.id===t.dataset.id);
      const offer=offers(game,city,person).find(o=>(o.other?.id||'')===t.dataset.other);
      const rescue=rescueDraft(game,city,person,offer);
      rescue.envoyId=envoys(game,city)[0]?.id;
      pages.open(t,{commandMenu:'rescue-terms',rescue});
    }
    else if(a==='rescue-envoy') ui.rescue.envoyId=t.dataset.id;
    else if(a==='rescue-confirm') {
      const report=recoverOfficer(ui.game,ui.rescue);
      finishOrders();
      ui.report={items:[report]};
      saveProgress();
    }
    else if(a==='close-command' && ui.pendingOrder?.joint)delete ui.pendingOrder.joint;
    else if(a==='cancel-raid' || (a==='close-command' && ui.raidReview))pages.back();
    else if(a==='close-command' && ui.personnelReview)ui.personnelReview=null;
    else if((a==='close-command'||a==='command-back') && ui.commandMenu==='distribution' && ui.mapOrderDraft?.march){
      const draft=ui.mapOrderDraft.march;
      const available=new Set(ui.game.availableGenerals(draft.cityId,'battle').map(g=>g.id));
      draft.selectedIds=draft.selectedIds.filter(id=>available.has(id));
      delete ui.mapOrderDraft.march;
      ui.pendingOrder=draft;
      ui.commandMenu=null;
    }
    else if (a === 'battle-prepare-distribution') pages.open(t,{commandMenu:'distribution',mapOrderDraft:ui.mapOrderDraft});
    else if (a === 'auto-replenish') {
      const city=ui.game.city(ui.cityId);
      if (city?.owner===ui.game.player && ['strength','off'].includes(t.dataset.id)) {
        city.replenish=t.dataset.id;
        delete city.domesticDelegation?.resume;
        saveProgress();
      }
    }
    else if(a==='promote-ready'){
      const city=ownCity(ui.cityId);
      openPromotion(t,city,ui.game.generals(city.id).find(g=>g.id===t.dataset.id));
    }
    else if(a==='branch-open'){
      const g=ui.game.generals(ui.cityId).find(p=>p.id===ui.generalId);
      ui.branchId=activeBranch(g)||branchOptions(g.armsType)[0];
      ui.commandMenu='promotion';
    }
    else if(a==='branch-select')ui.branchId=t.dataset.id;
    else if(a==='branch-confirm' && ui.commandMenu==='promotion' && t.dataset.id===ui.branchId){
      ui.toast=promoteArmy(ui.game,ui.cityId,ui.generalId,ui.branchId);
      if(ui.directPromotion)pages.back();
      else ui.commandMenu='general';
      saveProgress();
    }
    else if (a==='drill-open'){
      const g=ui.game.generals(ui.cityId).find(p=>p.id===ui.generalId);
      openArmySwitch(g);
    }
    else if (a==='drill-select') ui.drillType=t.dataset.type;
    else if (a==='drill-back' || (a==='close-command' && ['promotion','drill'].includes(ui.commandMenu))) {
      if(ui.directPromotion)pages.back();
      else ui.commandMenu='general';
    }
    else if (a==='drill-confirm' && ui.commandMenu==='drill' && ui.drillType===t.dataset.type){
      ui.toast=switchUnlockedArmy(ui.game,ui.cityId,ui.generalId,ui.drillType);
      ui.commandMenu='general';
      saveProgress();
    }
    else if(a==='study-roster' || a==='city-study'){
      openAcademy(t,a==='city-study'?ui.cityId:null);
    }
    else if(a==='study-open'){
      const cityId=t.dataset.city!=null?Number(t.dataset.city):ui.cityId;
      const id=t.dataset.id||ui.generalId;
      const g=ui.game.generals(cityId).find(p=>p.id===id);
      if(!g || ownCity(cityId).owner!==ui.game.player)throw Error('这名武将已不在本城');
      pages.open(t,{cityId,commandMenu:'lesson',studyDraft:studyDraft(ui.game,g,cityId,ui.commandMenu)});
      commandScroll.delete(cityId+'-lesson');
    }
    else if(a==='study-choice' && ui.commandMenu==='lesson'){
      const {key,id}=t.dataset;
      const g=ui.game.generals(ui.studyDraft.cityId).find(p=>p.id===ui.studyDraft.id);
      editStudyDraft(ui.game,g,ui.studyDraft,key,id);
    }
    else if(a==='study-confirm' && ui.commandMenu==='lesson'){
      const {cityId,id,choices,origin}=ui.studyDraft;
      ui.toast=studyOfficer(ui.game,cityId,id,choices);
      pages.back();
      if(origin==='academy'){
        const allowed=new Set(studyRoster(ui.game).filter(bulkEligible).map(row=>row.token));
        ui.studySelection=ui.studySelection.filter(token=>allowed.has(token));
      }
      saveProgress();
    }
    else if(a==='study-toggle' && ui.commandMenu==='academy'){
      const row=studyRoster(ui.game).find(row=>row.g.id===t.dataset.id && bulkEligible(row));
      if(row)ui.studySelection=ui.studySelection.includes(row.token)?
        ui.studySelection.filter(token=>token!==row.token):[...ui.studySelection,row.token];
    }
    else if(a==='study-all' && ui.commandMenu==='academy'){
      const all=studyRoster(ui.game).filter(row=>bulkEligible(row) && (ui.studyCity==null || row.city.id===ui.studyCity)).map(row=>row.token);
      ui.studySelection=all.every(token=>ui.studySelection.includes(token))?[]:all;
    }
    else if(a==='study-apply' && ui.commandMenu==='academy'){
      ui.toast=studyBatch(ui.game,ui.studySelection);
      ui.studySelection=[];
      saveProgress();
    }
    else if (a === 'choose-focus') {
      const options = app.querySelector('.focus-options');
      options.hidden = !options.hidden;
      t.setAttribute('aria-expanded',String(!options.hidden));
      if (!options.hidden) options.scrollIntoView({block:'nearest'});
      return;
    }
    else if (a === 'replace-focus') {
      train(ui.game,ui.cityId,ui.generalId,'focus',t.dataset.id);
      saveProgress();
    }
    else if (a === 'train'){
      if(t.dataset.path==='focus')train(ui.game,ui.cityId,ui.generalId,'focus');
      else setResearch(ui.game,ui.cityId,ui.generalId,t.dataset.path);
      saveProgress();
    }
    else if (a === 'view-general'){
      pages.open(t,{cityId:ownCity(t.dataset.city??ui.cityId).id,generalId:t.dataset.id,commandMenu:'general'});
    }
    else if (a === 'general-skill-info') {
      ui.generalSkillId = t.dataset.id;
      ui.commandMenu = 'general-skill';
      nextFocus = '#command-title';
    }
    else if (a === 'general-skill-back' || (a==='close-command' && ui.commandMenu==='general-skill')) {
      nextFocus = `[data-action="general-skill-info"][data-id="${CSS.escape(ui.generalSkillId ?? '')}"]`;
      ui.generalSkillId = null;
      ui.commandMenu = 'general';
    }
    else if((a==='close-command'||a==='command-back') && ui.pendingItem?.fromWorldReport){
      ui.commandMenu=null;
      ui.pendingItem=null;
    }
    else if (a==='close-command' || a==='command-back') {
      if(!pages.back())pages.reset();
    }
    else if (a === 'contact-sort') ui.contactSort=t.dataset.id;
    else if (a === 'diplomacy-action') pages.open(t,{diplomacyAction:t.dataset.id,commandMenu:'diplomacy-targets'});
    else if (a === 'diplomacy-target') {
      const type = ui.diplomacyAction;
      pages.open(t,{pendingOrder:{type,cityId:ui.cityId,selectedIds:[],targetId:t.dataset.id,
        targetCityId:t.dataset.targetCity==null?undefined:Number(t.dataset.targetCity),targetOwner:t.dataset.targetOwner,targetName:t.dataset.targetName}});
    }
    else if (a === 'select-give-item')pages.open(t,{pendingItem:{itemId:t.dataset.id},commandMenu:'item-people'});
    else if (a === 'review-treat-batch') ui.personnelReview = { kind: 'treat-batch' };
    else if (a === 'confirm-treat-batch') {
      const city = ui.game.city(ui.cityId), people = ui.disposalSelection.map(id => city.generals.find(person => person.id === id));
      const spent = people.length * BANQUET_COST;
      if (!people.length || city.money < spent || people.some(person => ui.game.treatTargetReason(city, person))) throw new Error('金钱不足或武将已不可宴请');
      const items = people.map(person => ui.game.treatGeneral(city.id, person.id));
      finishOrders();
      ui.report = { kind:'banquet', items, spent };
      saveProgress();
    }
    else if (a === 'review-treat') ui.personnelReview = { kind: 'treat', personId: t.dataset.id };
    else if (a === 'review-give-item') ui.personnelReview = { kind: 'give', personId: t.dataset.id, itemId: ui.pendingItem.itemId };
    else if (a === 'choose-equipment-replacement' && ui.personnelReview?.kind === 'give') {
      ui.personnelReview.replaceId = t.dataset.id;
      nextFocus = `[data-action="choose-equipment-replacement"][data-id="${CSS.escape(t.dataset.id)}"]`;
    }
    else if (a === 'review-confiscate-item') {
      const city = ui.game.city(t.dataset.city ?? ui.cityId);
      if (city?.owner !== ui.game.player) throw new Error('只能没收己城道具');
      ui.personnelReview = { kind: 'confiscate', cityId: city.id, personId: t.dataset.person, itemId: t.dataset.id };
    }
    else if (a === 'choose-disposal' || a === 'choose-treat') {
      const id = t.dataset.id;
      const selected = ui.disposalSelection;
      const index = selected.indexOf(id);
      if (index >= 0) selected.splice(index, 1);
      else {
        if (a === 'choose-treat' && (selected.length + 1) * BANQUET_COST > ui.game.city(ui.cityId).money) throw new Error(`金钱不足，每人需要 ${BANQUET_COST} 金`);
        selected.push(id);
      }
      const hadFocus = document.activeElement === t;
      render();
      if (hadFocus) app.querySelector(`[data-action="${a}"][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
      return;
    }
    else if (a === 'review-dispose') ui.personnelReview = { kind: ui.commandMenu, personIds: [...ui.disposalSelection] };
    else if (a === 'cancel-personnel-review') {
      if (DISPOSAL_ACTIONS[ui.personnelReview.kind]) {
        const eligibleIds = new Set(ui.game.disposalTargets(ui.cityId, ui.personnelReview.kind).map(person => person.id));
        ui.disposalSelection = ui.disposalSelection.filter(id => eligibleIds.has(id));
      }
      ui.personnelReview = null;
    }
    else if (a === 'confirm-personnel-review') {
      const { kind, personId, personIds, itemId, replaceId, cityId: reviewCityId } = ui.personnelReview;
      const disposal = DISPOSAL_ACTIONS[kind];
      const cityId = reviewCityId ?? (kind === 'give' ? (ui.pendingItem?.cityId ?? ui.cityId) : ui.cityId);
      const items = disposal ? ui.game.disposeGenerals(ui.cityId, personIds, kind)
        : [kind === 'treat' ? ui.game.treatGeneral(cityId, personId) : ui.game.manageItem(cityId, personId, itemId, kind, replaceId)];
      if(ui.pendingItem?.fromWorldReport){
        ui.commandMenu=null;
        ui.personnelReview=null;
      }else if(kind==='give' && ui.commandMenu==='general')ui.personnelReview=null;
      else if(kind==='confiscate' && ui.commandMenu==='treasure-book')ui.personnelReview=null;
      else finishOrders();
      ui.report = { items };
      saveProgress();
    }
    else if (a === 'open-economy' || a==='buy-grain') {
      const city=ownCity(a==='buy-grain'?t.dataset.id:ui.cityId);
      const type=a==='buy-grain'?'exchange':t.dataset.id;
      let economyDraft;
      if(type==='exchange'){
        const direction=exchangeLimit(city,'buy') || !exchangeLimit(city,'sell') ? 'buy' : 'sell';
        economyDraft={type,cityId:city.id,direction,amount:exchangeDefault(ui.game,city,direction),amounts:{}};
      }else economyDraft={type,cityId:city.id,targetId:null,food:0,money:0,troops:0};
      pages.open(t,{cityId:city.id,commandMenu:type,economyDraft});
    }
    else if (a === 'economy-direction') {
      const draft=ui.economyDraft;
      if(draft.direction===t.dataset.id)return;
      draft.amounts[draft.direction]=draft.amount;
      draft.direction=t.dataset.id;
      draft.amount=draft.amounts[draft.direction] ?? exchangeDefault(ui.game,ui.game.city(draft.cityId),draft.direction);
    }
    else if (a === 'economy-preset') ui.economyDraft.amount = Number(t.dataset.id);
    else if (a === 'economy-map-target')pages.open(t,{economyDraft:ui.economyDraft,mapOrderDraft:{type:'transport',sourceId:ui.economyDraft.cityId}});
    else if (a === 'economy-choose-general') {
      const draft = ui.economyDraft, city = ui.game.city(draft.cityId);
      if (draft.type === 'exchange') {
        const max = exchangeLimit(city, draft.direction);
        if (!Number.isSafeInteger(draft.amount) || draft.amount < 1 || draft.amount > max) throw new Error('交易数量超出可交易范围');
      } else if (!ui.game.transportTargets(city.id).some(item => item.city.id === draft.targetId) || ![draft.food, draft.money, draft.troops].some(Boolean)) throw new Error('请选择目的城和至少一种物资');
      pages.open(t,{pendingOrder:{...draft,selectedIds:[]}});
    }
    else if (a === 'menu-order') {
      const city = ui.game.city(ui.cityId), type = t.dataset.id;
      pages.open(t,{pendingOrder:{type,cityId:city.id,selectedIds:[],recruitTotal:type==='recruit'?maxRecruitAmount(city):0}});
    }
    else if (a==='search-direction' && ui.pendingOrder?.type==='search') ui.pendingOrder.direction=t.dataset.id;
    else if(a==='legend-route' && ui.pendingOrder?.type==='investigate') ui.pendingOrder.legendRoute=t.dataset.id;
    else if (a==='inquiry-period' && ui.pendingOrder?.type==='investigate') ui.pendingOrder.continueInquiry=t.dataset.id==='1';
    else if (a==='inquiry-register') {
      const lead = registerTreasureRumour(ui.game, Number(t.dataset.city), t.dataset.id, ui.inquiryQuery ?? '');
      ui.toast = '已登记' + lead.name + '的线索，可派人追查。';
      saveProgress();
    }
    else if(a==='loyalty-award' && ui.worldReport && !ui.worldReportFromHistory){
      const cityId=Number(t.dataset.city),personId=t.dataset.id;
      if(!ui.game.grantOptions(cityId,personId).length)throw Error('暂无可赏赐道具');
      ui.pendingItem={personId,cityId,fromWorldReport:true};
      ui.commandMenu='give';
    }
    else if(a==='review-loyalty-award' && ui.pendingItem?.fromWorldReport){
      const {cityId,personId}=ui.pendingItem;
      ui.personnelReview={kind:'give',cityId,personId,itemId:t.dataset.id};
    }
    else if (a === 'inquiry-award') {
      const cityId = Number(t.dataset.city);
      const item = ui.game.awardableItem(cityId,t.dataset.id);
      if (!item) throw new Error('这件道具已无法赏赐');
      const pendingItem={itemId:item.id,cityId,fromWorldReport:t.dataset.worldAward==='true'};
      if(pendingItem.fromWorldReport)Object.assign(ui,{pendingItem,commandMenu:'item-people'});
      else pages.open(t,{pendingItem,commandMenu:'item-people'});
    }
    else if (['inquiry-pause','inquiry-resume','inquiry-stop'].includes(a)) {
      setTracking(ui.game,ui.game.city(Number(t.dataset.id)),a.slice(8));
      ui.toast=a==='inquiry-stop'?'已撤回委派，保留进度':a==='inquiry-pause'?'已暂停委派':'已恢复逐月追查';
    }
    else if (a==='pursue-treasure') {
      const city=ui.game.city(Number(t.dataset.city));
      const lead=city && leads(city)[Number(t.dataset.id)];
      if(city?.owner!==ui.game.player || !lead || ui.game.treasureInvestigator(city)) throw Error('本月无法追查');
      const recommended=t.dataset.person && ui.game.availableGenerals(city.id,'investigate')
        .find(person=>person.id===t.dataset.person && !checkLead(ui.game,city,lead,person));
      pages.open(t,{pendingOrder:{type:'investigate',cityId:city.id,targetId:lead.id,selectedIds:recommended?[recommended.id]:[],
        continueInquiry:!city.tracking || city.tracking.id===lead.id}});
    }
    else if (a === 'menu-surrender-target')pages.open(t,{pendingOrder:{type:'surrender',cityId:ui.cityId,targetId:t.dataset.id,selectedIds:[]}});
    else if (a === 'menu-distribute-general' || a === 'general-distribute') {
      const city = ui.game.city(ui.cityId), general = city.generals.find(person => person.id === (a === 'general-distribute' ? ui.generalId : t.dataset.id));
      pages.open(t,{mapOrderDraft:ui.mapOrderDraft,pendingDistribution:{cityId:city.id,personId:general.id,amount:Math.min(ui.game.maxTroops(general),city.troops+general.troops)}});
    }
    else if (a === 'cancel-order' || a==='cancel-distribution')pages.back();
    else if (a === 'distribution-amount') ui.pendingDistribution.amount = Number(t.dataset.amount);
    else if (a === 'distribute-all') {
      const march=distributionMarch();
      const result = ui.game.distributeAll(ui.cityId,march);
      refreshAdoptedMarch(ui.game,march);
      if(result.assigned)saveProgress();
      ui.toast = `已为 ${fmt(result.count)} 将补充 ${fmt(result.assigned)} 兵，后备兵剩余 ${fmt(result.reserve)}。`;
    }
    else if (a === 'save-distribution') {
      const pending = ui.pendingDistribution;
      const general = ui.game.city(pending.cityId).generals.find(person => person.id === pending.personId);
      const result = ui.game.distribute(pending.cityId, pending.personId, pending.amount);
      pages.back();
      if(ui.mapOrderDraft?.type==='battle' && !ui.mapOrderDraft.march && mapOrder(ui.game)?.targets.length)pages.back();
      ui.toast = `${general.name}分配完成，带兵 ${fmt(result.after)}，后备兵剩余 ${fmt(result.reserve)}。`;
      saveProgress();
    }
    else if(a.startsWith('march-') && ui.pendingOrder?.type==='battle'){
      const game=ui.game,draft=ui.pendingOrder;
      const city=game.city(draft.cityId),target=game.city(draft.targetId);
      if(a==='march-intel' || a==='march-roster'){
        draft[draft.intelOpen?'intelScroll':'rosterScroll']=app.querySelector('.strategy-order-scroll').scrollTop;
        draft.intelOpen=a==='march-intel';
        draft.scoutId=null;
      }else if(a==='march-supplies'){
        editMarchSupplies(app,game,draft,battleCargoPlan,patch=>{
          Object.assign(draft,patch);
          render();
          app.querySelector('[data-action="march-supplies"]')?.focus({preventScroll:true});
        });
        return;
      }else if(a==='march-review'){
        const plan=battleCargoPlan(game,draft);
        const reason=orderSubmitReason(game,draft,plan);
        if(reason)throw Error(reason);
        reviewMarch(app,game,draft,plan);
        return;
      }else if(a==='march-clear'){
        if(draft.selectedIds.length){
          draft.cleared={selectedIds:draft.selectedIds,adopted:draft.adopted,loadedSlot:draft.loadedSlot};
          draft.selectedIds=[];
          delete draft.adopted;
          delete draft.loadedSlot;
        }else if(draft.cleared){
          Object.assign(draft,draft.cleared);
          const ready=new Set(game.availableGenerals(city.id,'battle').map(p=>p.id));
          draft.selectedIds=draft.selectedIds.filter(id=>ready.has(id));
          delete draft.cleared;
        }
        draft.overwrite=draft.leaderOpen=false;
        nextFocus='[data-action="march-clear"]';
      }else if(a==='march-leader'){
        draft.leaderOpen=!draft.leaderOpen;
        nextFocus='[data-action="march-leader"]';
      }else if(a==='march-invite') {
        const name=t.dataset.ruler;
        if(!potentialAllies(game,target).includes(name))throw Error('盟约或战线已变');
        draft.invited=draft.invited===name?null:name;
      }
      else if(a==='march-back')delete draft.joint;
      else if(a==='march-preview' || a==='march-confirm'){
        const plan=jointPlan(game,draft,battleCargoPlan(game,draft));
        if(a==='march-preview' && plan)draft.joint=plan;
        else if(!plan || JSON.stringify(plan)!==JSON.stringify(draft.joint)){
          delete draft.joint;
          ui.toast='出征条件已变化，请重新核对两路兵马';
        }else{
          game.queueJointExpedition(target.id,plan.first,plan.second);
          ui.toast=city.name+'、'+game.city(plan.second.cityId).name+'已下令合围'+target.name;
          ui.cityId=pages.mapCity;
          pages.reset();
          saveProgress();
        }
      }else if(a==='march-distribute'){
        ui.mapOrderDraft.march=draft;
        ui.commandMenu='distribution';
        ui.pendingOrder=null;
      }else if(a==='march-adopt'){
        const plan=recommendMarch(game,city,target);
        if(!plan.ids)throw Error(plan.reason);
        Object.assign(draft,{selectedIds:plan.ids,adopted:true,overwrite:false,scoutId:null});
        delete draft.cleared;
        delete draft.loadedSlot;
      }else if(a==='march-scout'){
        const scout=briefingScout(game,city,target,draft,recommendMarch(game,city,target));
        if(!scout)throw Error('暂无可派斥候');
        if(draft.scoutId===scout.id){
          game.action(city.id,'scout',scout.id,{targetId:target.id});
          refreshAdoptedMarch(game,draft);
          draft.money=Math.min(draft.money??0,city.money);
          draft.scoutId=null;
          saveProgress();
        }else draft.scoutId=scout.id;
      }else draft.scoutId=null;
    }
    else if (a.startsWith('company-')) {
      const defense=!!ui.game.battle?.deployment;
      const draft=defense?ui.game.battle.deployment:ui.companyDraft||ui.pendingOrder;
      const city=ui.game.city(defense?ui.game.battle.toId:draft.cityId);
      const slot=draft.slot || 'main';
      if(a!=='company-save') draft.overwrite=false;
      if(a==='company-toggle') draft.teamOpen=!draft.teamOpen;
      if(a==='company-slot') draft.slot=t.dataset.id;
      if(a==='company-tactic') draft.tactic=t.dataset.id;
      if(a==='company-control') draft.delegate=t.dataset.id==='delegate';
      if(a==='company-save') {
        if(ui.game.state.companies?.[slot] && !draft.overwrite) draft.overwrite=true;
        else {
          saveCompany(ui.game,city,slot,draft.selectedIds,draft.tactic||'steady',defense);
          draft.overwrite=false;
          ui.toast=companies[slot]+'编队已保存';
          saveProgress();
        }
      }
      if(a==='company-use') {
        const roll=companyRoll(ui.game,city,slot,defense);
        if(draft.type==='battle')delete draft.adopted;
        delete draft.cleared;
        draft.selectedIds=roll.selectedIds;
        draft.tactic=roll.tactic;
        draft.loadedSlot=slot;
        if(!roll.absent.length) draft.teamOpen=false;
        else ui.toast='缺席成员未入阵，请核对首将';
      }
    }
    else if (a === 'roster-ready' && ui.pendingOrder) ui.pendingOrder.readyOnly = !ui.pendingOrder.readyOnly;
    else if (a === 'roster-reserve' && ui.pendingOrder) ui.pendingOrder.includeFocus = !ui.pendingOrder.includeFocus;
    else if (a === 'roster-next' && ui.pendingOrder) {
      // Use the existing row action so recruitment and march drafts stay in sync.
      const row = [...t.closest('.order-roster').querySelectorAll('[data-action="choose-general"]:enabled[aria-pressed="false"]')]
        .find(button => button.dataset.id === t.dataset.id);
      if (row) {
        row.click();
        const chosen = [...app.querySelectorAll('.order-roster [data-action="choose-general"][aria-pressed="true"]')]
          .find(button => button.dataset.id === t.dataset.id);
        chosen?.scrollIntoView({block:'nearest'});
        return;
      }
    }
    else if (a === 'choose-general') {
      ui.pendingOrder.overwrite=false;
      ui.pendingOrder.leaderOpen=false;
      delete ui.pendingOrder.cleared;
      delete ui.pendingOrder.adopted;
      const selected = ui.pendingOrder.selectedIds;
      const id = t.dataset.id;
      if (selected.includes(id)) selected.splice(selected.indexOf(id), 1);
      else if (ui.pendingOrder.type === 'battle' && selected.length >= MAX_BATTLE_GENERALS) throw new Error(`最多选择 ${MAX_BATTLE_GENERALS} 名出征武将`);
      else if(ui.pendingOrder.type==='surrender' && ui.game.state.ruleset==='baye2' && selected.length===2) throw Error('一次最多派两人劝降');
      else if(ui.pendingOrder.type==='investigate' && selected.length===2) throw Error('仅可加派一名协办');
      else if(ui.pendingOrder.type==='investigate' && ui.game.state.ruleset==='baye2' && needsInvestigator(ui.game,ui.pendingOrder)) selected.unshift(id);
      else if (ui.pendingOrder.type === 'recruit') {
        const needed=levyOfficers(ui.game.city(ui.pendingOrder.cityId),ui.pendingOrder.recruitTotal);
        if(needed) selected.splice(needed-1,1,id);
      }
      else if (singleActor(ui.game,ui.pendingOrder.type)) selected.splice(0, selected.length, id);
      else selected.push(id);
    }
    else if (a === 'choose-commander' && ui.pendingOrder?.type === 'battle') { ui.pendingOrder.leaderOpen=false; ui.pendingOrder.overwrite=false; delete ui.pendingOrder.adopted; const ids = ui.pendingOrder.selectedIds; const index = ids.indexOf(t.dataset.id); if (index >= 0) ids.unshift(...ids.splice(index, 1)); }
    else if (a === 'recruit-amount') setRecruitTotal(Number(t.dataset.amount));
    else if (a === 'submit-order' || a==='confirm-raid') {
      const pending = ui.pendingOrder;
      if (!pending?.selectedIds.length) throw new Error('请选择执行武将');
      const cargo=pending.type==='battle'?battleCargoPlan(ui.game,pending):null;
      const reason=orderSubmitReason(ui.game,pending,cargo);
      if(reason)throw Error(reason);
      if(pending.type==='raid' && !ui.raidReview){
        pages.open(t,{pendingOrder:pending,raidReview:true});
        return render();
      }
      if((a==='confirm-raid')!==(pending.type==='raid'))return;
      const selectedIds = ['battle', 'surrender','investigate','recruit'].includes(pending.type) ? pending.selectedIds :
        ui.game.rankedGenerals(pending.cityId, pending.type, { targetId: pending.targetId, targetCityId: pending.targetCityId, targetOwner: pending.targetOwner })
          .filter(item => pending.selectedIds.includes(item.general.id)).map(item => item.general.id);
      if (pending.type === 'battle') {
        const { food, money } = cargo;
        const order = ui.game.queueExpedition(pending.cityId, pending.targetId, selectedIds, { food, money, tactic:pending.tactic, delegate:pending.delegate, invited:pending.invited });
        ui.toast = order.result;
        ui.cityId=pages.mapCity;
        pages.reset();
      }
      else {
        const orders = ui.game.issueOrders(pending.cityId, pending.type, selectedIds, { legendRoute:pending.legendRoute, continueInquiry:pending.continueInquiry, recruitTotal: pending.recruitTotal, targetId: pending.targetId, targetCityId: pending.targetCityId, targetOwner: pending.targetOwner, direction: pending.direction, amount: pending.amount, food: pending.food, money: pending.money, troops: pending.troops });
        finishOrders();
        const important=['scout','surrender'].includes(pending.type) ||
          orders.some(o=>['failure','skipped','warning'].includes(o.resultDetail?.status));
        if(important)ui.report={kind:pending.type,items:orders};
        else{
          ui.toast=orderReceipt(ui.game,pending,orders);
          ui.receipt={kind:pending.type,items:orders};
        }
      }
      saveProgress();
    }
    else if(a==='review-receipt' && ui.receipt) {
      const {kind,items}=ui.receipt;
      const acknowledgements=ORDER_ACKNOWLEDGEMENTS[kind],recent=[];
      ui.report={kind,items:items.map(order=>{
        if(order.resolved)return order;
        const officer=order.traveler||ui.game.city(order.cityId)?.generals.find(g=>g.id===order.personId);
        const dialogue=acknowledgements && chooseDialogue(acknowledgements,(officer?.character||0)+ui.game.state.month,recent);
        recent.unshift(dialogue);
        return {...order,pending:true,resultDetail:{dialogue}};
      })};
      ui.receipt=null;
    }
    else if (a === 'recruit-report-distribute' && ui.report?.kind === 'recruit') {
      pages.open(t,{cityId:ui.report.items[0].cityId,commandMenu:'distribution'});
      ui.report = null;
    }
    else if (a === 'close-report') {
      if (ui.report?.kind === 'battle') ui.game.acknowledgeBattleReport();
      ui.report = null;
      if (continueAfterReports()) return void revealBattle(render());
    }
    else if (a === 'choose-successor') {
      ui.game.chooseSuccessor(t.dataset.id);
      ui.cityId = ui.game.ownedCities()[0]?.id ?? 0;
      if (continueAfterReports()) return void revealBattle(render());
    }
    else if (a === 'read-order') {
      const report = ui.game.reports[Number(t.dataset.id)];
      if (report) {
        pages.push(t);
        ui.worldReport = { year:report.year, month:report.month, reports:[report], transcript:report.result };
        ui.worldReportFromHistory = true;
      }
    }
    else if (a === 'open-world-report') {
      ui.worldReport=ui.game.worldHistory[Number(t.dataset.id)]||null;
      if(ui.worldReport)pages.push(t);
      ui.worldReportFromHistory=!!ui.worldReport;
    }
    else if (a === 'close-world-report') closeWorldReport();
    else if (a === 'month')pages.open(t,{confirmMonth:true});
    else if (a === 'cancel-month')pages.back();
    else if (a === 'confirm-month') {
      const game=ui.game;
      if(!ui.confirmMonth || game.battle || game.state.pendingMonth || game.state.succession || game.state.winner || document.hidden)return;
      if (ui.approvedOrders !== monthApproval(game,monthlyInstructions(game),campaignAgenda(game))) {
        ui.toast='本月安排有变化，请重新确认';
        return render();
      }
      t.disabled=true;
      ui.approvedOrders=null;
      saveProgress();
      const world = game.endMonth();
      saveProgress();
      ui.cityId=pages.mapCity;
      pages.reset();
      commandScroll.clear();
      ui.worldReport = world;
      ui.worldReportFromHistory = false;
      ui.confirmMonth = false;
      if (ui.game.battle && enterQueuedBattle()) return void revealBattle(render());
    }
    else if(a==='defense-formation' && ui.game.battle?.deployment && ui.game.battle.command){
      const draft=ui.game.battle.deployment;
      draft.recommend=!draft.recommend;
    }
    else if (a === 'defense-bulk' && ui.game.battle?.deployment) {
      const {deployment,toId}=ui.game.battle;
      const limit=defenseLimit(ui.game.battle);
      const ranked=defenseCandidates(ui.game,ui.game.city(toId)).slice(0,limit);
      deployment.overwrite=false;
      deployment.selectedIds=deployment.selectedIds.length===ranked.length?[]:
        [...new Set([...deployment.selectedIds,...ranked.map(p=>p.id)])].slice(0,limit);
    }
    else if (a === 'choose-defender' && ui.game.battle?.deployment) {
      ui.game.battle.deployment.overwrite=false;
      const selected = ui.game.battle.deployment.selectedIds;
      const index = selected.indexOf(t.dataset.id);
      if (index >= 0) selected.splice(index, 1);
      else if (selected.length >= defenseLimit(ui.game.battle)) throw new Error(`最多选择 ${defenseLimit(ui.game.battle)} 名守城武将`);
      else selected.push(t.dataset.id);
    }
    else if (a === 'deploy-defenders' && ui.game.battle?.deployment) {
      const cityId = ui.game.battle.toId;
      ui.game.deployDefenders(ui.game.battle.deployment.selectedIds);
      if (!ui.game.battle) {
        ui.screen = 'game';
        showBattleReport(cityId);
        render();
        return;
      }
      battleLoading = true;
      unavailableBattleFigureSheets.clear();
      return void revealBattle(render());
    }
    else if(a==='quick-open' && ui.game.battle && !ui.game.battle.deployment) {
      ui.battleMoreOpen=false;
      quickOpen=true;
      nextFocus='[data-action="quick-stop"]';
    }
    else if(a==='quick-stop') return leaveQuickBattle();
    else if(a==='quick-watch' && stopQuick) {
      leaveQuickBattle(false);
      return startAutoBattle(Number(t.dataset.rate));
    }
    else if(a==='quick-start' && quickOpen && !stopQuick) return beginQuickBattle();
    else if (a === 'battle-auto-toggle' && !autoBattleEnabled && !ui.battleAnimating && ui.game?.battle) return startAutoBattle();
    else if (a === 'battle-focus-player') {
      const battle = ui.game.battle;
      if(isSiege(battle.map)){
        ui.battleInspectId=null;
        ui.battleInspectTile=null;
      }
      const allies = battle.units.filter(unit => unit.side === 'player' && alive(unit));
      const sources = battle.attackSourceIds?.filter(id => allies.some(unit => unit.originCityId === id));
      if (sources?.length > 1) {
        const current = sources.indexOf(ui.battleFocusSourceId ?? battle.fromId);
        const next = sources[(current + 1) % sources.length];
        ui.battleFocusSourceId = next;
        ui.battleFocus = allies.find(unit => unit.originCityId === next && canAct(unit)) || allies.find(unit => unit.originCityId === next);
        // A camera shortcut must never end a move or dismiss an attack preview.
        const active=allies.find(u=>u.id===ui.unitId);
        if(!active?.moved && !ui.battlePreview && !autoBattleEnabled && !ui.battleReplay && canAct(ui.battleFocus)){
          selectBattleUnit(ui.battleFocus.id,true);
        }
      } else {
        ui.battleFocus = (isSiege(battle.map)&&allies.find(u=>u.id===ui.unitId)) || allies.find(canAct) || allies[0];
      }
    }
    else if (a === 'puyang-locate') {
      const unit=occupantAt(ui.game.battle,Number(t.dataset.x),Number(t.dataset.y));
      if(!unit)return;
      if(unit.side==='player'){
        if(selectBattleUnit(unit.id,true))return;
      } else {
        ui.battleInspectTile=null;
        ui.battleInspectId=unit.id;
        ui.battleFocus=unit;
      }
    }
    else if (a === 'battle-focus-city') {
      const battle=ui.game.battle;
      ui.battleFocus=battle?.map.objective;
      if(isSiege(battle?.map)&&!autoBattleEnabled&&!ui.battlePreview){
        const {x,y}=battle.map.objective;
        ui.battleInspectId=occupantAt(battle,x,y)?.id??null;
        ui.battleInspectTile=ui.battleInspectId===null?{x,y,hint:'攻方进入此格即获胜'}:null;
      }
    }
    else if (a === 'battle-overview') ui.battleOverviewOpen = true;
    else if (a === 'battle-overview-close') ui.battleOverviewOpen = false;
    else if (a === 'battle-route-focus') {
      const x=Number(t.dataset.x), y=Number(t.dataset.y);
      const battle=ui.game.battle;
      ui.battleFocus = {x,y};
      if(isSiege(battle.map)&&!ui.battlePreview){
        const site=siteAt(battle,x,y);
        const gate=battle.command && siegeSurvey(battle.map).gates.find(g=>g.x===x&&g.y===y);
        const label=site?siteLabel(site):gate?.name || battle.map.routes?.find(([,a,b])=>a===x&&b===y)?.[0];
        ui.battleInspectId=occupantAt(battle,x,y)?.id??null;
        ui.battleInspectTile=ui.battleInspectId===null?{x,y,hint:label}:null;
      }
      ui.battleOverviewOpen = false;
    }
    else if (a === 'battle-overview-pick' || a === 'battle-minimap-pick') {
      const canvas = t.querySelector('canvas') || t;
      const camera = app.querySelector('.battle-viewport')?.jadeLayer?.camera;
      const tap = event.detail && insetTaps.get(t);
      insetTaps.delete(t);
      const focus = insetTile(ui.game.battle.map, canvas.getBoundingClientRect(), tap || event, camera);
      if (!focus) return;
      ui.battleFocus = focus;
      if (a === 'battle-overview-pick') ui.battleOverviewOpen = false;
    }
    else if (a === 'tile') {
      const battle = ui.game.battle;
      const x = Number(t.dataset.x), y = Number(t.dataset.y), occupant = occupantAt(battle, x, y);
      const chosen = battle.units.find(unit => unit.id === ui.unitId && unit.side === 'player' && alive(unit));
      const targetingSkill = battleTargetingSkill(battle, chosen);
      const targetingAttack = ui.battleMode === 'attack' || chosen?.moved && ui.battleMode !== 'skills';
      if (occupant) {
        ui.battleInspectTile = null;
        ui.battleInspectId = occupant.id;
        ui.battlePreview = null;
        const failure = targetingSkill && skillUnavailableReason(battle, chosen, targetingSkill, occupant);
        if (targetingSkill && !failure) {
          ui.battlePreview = { attackerId: chosen.id, targetId: occupant.id, skillId: targetingSkill };
        } else if (failure && ui.battleMode === 'skill' && (occupant.side !== 'player' || SKILLS[targetingSkill].target === 'ally')) {
          ui.toast = occupant.name + ' · ' + failure;
        } else if (occupant.side === 'player') {
          if (selectBattleUnit(occupant.id)) return;
        } else if (!targetingSkill && targetingAttack && !attackError(battle, chosen, occupant)) {
          ui.battlePreview = { attackerId: chosen.id, targetId: occupant.id, skillId: null };
        }
      } else {
        const hint = ui.battleMode === 'skills' ? '请先选择计谋' :
          targetingSkill || targetingAttack ? '请选择高亮目标' :
          !canAct(chosen) ? '请选择一名可行动的武将' : '';
        const move = !hint && reachableTiles(battle, chosen).find(tile => tile.x === x && tile.y === y);
        ui.battleInspectTile = move ? null : { x, y, hint: hint || '当前武将无法到达此格' };
        ui.battleInspectId = null;
        ui.battlePreview = null;
        if (move) {
          ui.battleAnimating = true;
          render();
          void finishBattleMarch({ x, y, path: move.path }, chosen.id);
          return;
        }
      }
    } else if (a === 'battle-preview-cancel') ui.battlePreview = null;
    else if (a === 'battle-preview-confirm') {
      const preview = ui.battlePreview;
      const battle = ui.game.battle;
      const attacker = battle?.units.find(unit => unit.id === preview?.attackerId && unit.side === 'player');
      const target = battle?.units.find(unit => unit.id === preview?.targetId);
      if (!attacker || !ui.game.battleStrikePreview(attacker, target, preview.skillId)) {
        ui.battlePreview = null;
        throw new Error('战况已变化，请重新选择目标');
      }
      const strike = preview.skillId
        ? () => ui.game.battleSkill(attacker.id, preview.skillId, target.id)
        : () => ui.game.battleAttack(attacker, target);
      if (!startBattleEffects(strike) && !advanceBattleSelection(attacker.id)) render();
      return;
    }
    else if (a === 'battle-move') { ui.battleMode = 'move'; ui.battleSkillId = null; ui.battlePreview = null; }
    else if (a === 'battle-attack') { ui.battleMode = 'attack'; ui.battleSkillId = null; ui.battlePreview = null; }
    else if (a === 'battle-skill-open') { if (!ui.unitId) throw new Error('请先选择我军武将'); ui.battleMode = 'skills'; ui.battlePreview = null; }
    else if (a === 'battle-skill-close') { ui.battleMode = 'move'; ui.battleSkillId = null; ui.battlePreview = null; }
    else if (a === 'battle-skill-info') {
      ui.battleSkillInfoId = t.dataset.id;
      nextFocus = '.battle-skill-dialog button';
    }
    else if (a === 'battle-skill-info-close') {
      nextFocus = `[data-action="battle-skill-info"][data-id="${ui.battleSkillInfoId}"]`;
      ui.battleSkillInfoId = null;
    }
    else if (a === 'battle-equipment' || a === 'battle-equipment-close') {
      toggleBattleDetailPanel('battle-equipment-panel', a === 'battle-equipment' ? t : null, a === 'battle-equipment-close');
      return;
    }
    else if(a==='branch-info'||a==='branch-close'){
      toggleBattleDetailPanel('branch-panel',a==='branch-info'?t:null,a==='branch-close');
      return;
    }
    else if (a === 'battle-status-info' || a === 'battle-status-close') {
      toggleBattleDetailPanel('battle-status-panel', a === 'battle-status-info' ? t : null, a === 'battle-status-close');
      return;
    }
    else if (a === 'battle-log') {
      ui.battleMoreOpen = false;
      ui.battleLogOpen = true;
      nextFocus = '.battle-log-entries';
    }
    else if (a === 'battle-log-close') {
      ui.battleLogOpen = false;
      nextFocus = '[data-action="battle-log"]';
    }
    else if (a === 'battle-terrain-open' && ui.battleInspectTile) {
      ui.battleTerrainOpen = true;
      nextFocus = '[data-action="battle-terrain-close"]';
    }
    else if (a === 'battle-terrain-close') {
      ui.battleTerrainOpen = false;
      nextFocus = '[data-action="battle-terrain-open"]';
    }
    else if (a === 'battle-orientation' && window.AndroidBattleView?.setLandscape) {
      wideBattle=!wideBattle;
      window.AndroidBattleView.setLandscape(wideBattle);
      ui.battleMoreOpen=false;
      nextFocus='[data-action="battle-more"]';
    }
    else if (a === 'battle-more' || a === 'battle-more-close') {
      ui.battleMoreOpen = a === 'battle-more' && !ui.battleMoreOpen;
      nextFocus = ui.battleMoreOpen ? '.battle-more-menu button' : '[data-action="battle-more"]';
    }
    else if (a === 'battle-skill-pick') {
      const skillId = t.dataset.id;
      const chosen = ui.game.battle.units.find(unit => unit.id === ui.unitId && unit.side === 'player');
      const error = skillUnavailableReason(ui.game.battle, chosen, skillId);
      if (error) throw new Error(error);
      if (SKILLS[skillId].target === 'none') {
        if (!startBattleEffects(() => ui.game.battleSkill(chosen.id, skillId)) && !advanceBattleSelection(chosen.id)) render();
        return;
      } else {
        ui.battleMode = 'skill';
        ui.battleSkillId = skillId;
        if(isFormation(skillId) && SKILLS[skillId].target==='ally'){
          ui.battlePreview={attackerId:chosen.id,targetId:chosen.id,skillId};
        }
      }
    }
    else if (a === 'battle-wait') { const completedId = ui.unitId; ui.game.battleWait(completedId); ui.battleMode = 'move'; ui.battleSkillId = null; ui.battlePreview = null; if (advanceBattleSelection(completedId)) return; }
    else if (a === 'battle-undo') { ui.game.battleUndoMove(ui.unitId); ui.battleMode = 'move'; ui.battlePreview = null; }
    else if (a === 'battle-turn') { void startEnemyTurn(ui.game.battle); return; }
    else if (a === 'retreat') {
      if (!ui.game.battle) throw new Error('当前没有战斗');
      stopAutoBattle();
      ui.battleMoreOpen = false;
      ui.retreatConfirm = true;
      nextFocus = '[data-action="cancel-retreat"]';
    }
    else if (a === 'cancel-retreat') {
      ui.retreatConfirm = false;
      nextFocus = '[data-action="battle-more"]';
    }
    else if (a === 'confirm-retreat') { const toId = ui.game.battle.toId; ui.game.retreat(); ui.unitId = null; ui.battleMoreOpen = false; ui.retreatConfirm = false; ui.screen = 'game'; showBattleReport(toId, true); }
    render();
    if (a==='step-city' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      app.querySelector('.cp-city-name')?.animate([
        {opacity:.35,transform:`translateX(${Number(t.dataset.id)*10}px)`},
        {opacity:1,transform:'translateX(0)'}
      ],{duration:160,easing:'ease-out'});
    }
    if (t.matches('.office-row')) finishOfficeSwitch(app,t);
    if (nextFocus) app.querySelector(nextFocus)?.focus({ preventScroll: true });
    if (event.detail === 0 && a === 'city' && !ui.pendingOrder) app.querySelector('.map-city[aria-pressed="true"]')?.focus({ preventScroll: true });
  } catch (error) { battleLoading = false; console.error('游戏交互失败', error); ui.toast = error.message; render(); }
});

document.addEventListener('click', event => {
  if (!event.target.closest('.play-menu') && closePlayMenu()) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  if (!event.target.closest('.battle-weather-control')) closeBattleWeatherHint();
}, true);

window.addEventListener('keydown', event => {
  // Native dialogs handle Escape through their own cancel/close handlers.
  // Never apply the same key to the map or order underneath.
  if (event.key !== 'Escape' || event.defaultPrevented || app.querySelector('dialog[open]')) return;
  const back = action => {
    const button=app.querySelector('[data-action="'+action+'"]:not(:disabled)');
    if(!button) return false;
    event.preventDefault();
    button.click();
    return true;
  };
  if (ui.saveMenu && back('close-saves')) return;
  if (ui.confirmScenarios && back('cancel-scenarios')) return;
  if (ui.pendingDistribution && back('cancel-distribution')) return;
  if (ui.personnelReview && back('cancel-personnel-review')) return;
  if (ui.raidReview && back('cancel-raid'))return;
  if (ui.pendingOrder?.joint && back('march-back')) return;
  if (ui.pendingOrder?.intelOpen && back('march-roster'))return;
  if (ui.pendingOrder && back('cancel-order')) return;
  if (['drill','promotion'].includes(ui.commandMenu) && back('drill-back')) return;
  if (ui.commandMenu === 'general-skill') {
    app.querySelector('[data-action="general-skill-back"]')?.click();
    event.preventDefault();
    return;
  }
  if (ui.screen === 'game' && closePlayMenu(true)) { event.preventDefault(); return; }
  if (ui.screen==='game' && ui.commandMenu==='embassy' && back('embassy-back'))return;
  if (ui.screen==='game' && ui.commandMenu==='front-supply' && back('supply-back'))return;
  if (ui.screen==='game' && ui.commandMenu && (back('command-back') || back('close-command'))) return;
  if (ui.screen==='game' && ui.mapOrderDraft && back('cancel-map-order'))return;
  if (ui.screen==='rulers' && back('scenarios')) return;
  if (['scenarios','gallery'].includes(ui.screen) && back('menu')) return;
  if (ui.screen !== 'battle') return;
  if (quickOpen) { event.preventDefault(); leaveQuickBattle(); return; }
  if (autoBattleEnabled) { event.preventDefault(); takeOverBattle(); return; }
  if (ui.battleSkillInfoId) {
    app.querySelector('.battle-skill-dialog button')?.click();
    event.preventDefault();
    return;
  }
  if (closeBattleWeatherHint() || toggleBattleDetailPanel('branch-panel',null,true) || toggleBattleDetailPanel('battle-status-panel', null, true) ||
      toggleBattleDetailPanel('battle-equipment-panel', null, true)) {
    event.preventDefault();
    return;
  }
  const close = app.querySelector('[data-action="battle-terrain-close"], [data-action="battle-more-close"], [data-action="battle-overview-close"], [data-action="battle-log-close"], [data-action="cancel-retreat"]')
    || (!ui.saveMenu && app.querySelector('[data-action="battle-skill-close"], [data-action="battle-preview-cancel"]'));
  if (close) {
    event.preventDefault();
    close.click();
  } else if (!ui.battleAnimating) back('battle-more');
});

window.bayeBack = () => {
  const skip=document.querySelector('.rq-skip');
  if(skip){skip.click();return true;}
  if(ui.game?.state.rivalBattle && suspendRivalBattle(true)){saveProgress();return true;}
  const modal = document.activeElement?.closest('#app dialog[open]') ||
    app.querySelector('.op-sheet[open], .ca-sheet[open], .memory-replay[open]') || app.querySelector('dialog[open]');
  if(ui.game?.state.practice && modal?.matches('.dispatch-report')){
    modal.querySelector('.dispatch-report-footer button')?.click();
    return true;
  }
  if (modal) {
    if(modal.dispatchEvent(new Event('cancel',{cancelable:true})) && modal.open)modal.close();
    return true;
  }
  const handled = !window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',cancelable:true}));
  if (!handled) saveProgress();
  return handled;
};

app.addEventListener('pointerdown', event => {
  if (!event.target.closest('.battle-viewport')) return;
  battlePointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
}, true);

app.addEventListener('pointermove', event => {
  if (battlePointer?.id !== event.pointerId) return;
  if (Math.hypot(event.clientX - battlePointer.x, event.clientY - battlePointer.y) > 8) battleDragAt = Date.now();
}, true);

for (const type of ['pointerup', 'pointercancel']) app.addEventListener(type, event => {
  if (battlePointer?.id === event.pointerId) battlePointer = null;
}, true);

app.addEventListener('scroll', event => {
  if (!event.target.classList?.contains('battle-viewport')) return;
  if (battlePointer) battleDragAt = Date.now();
  ui.battleViewport = { left: event.target.scrollLeft, top: event.target.scrollTop };
  drawBattleOverview();
}, true);

window.addEventListener('resize', () => {
  if(ui.screen==='game')positionCampaignAlert();
  if(app.querySelector('.rq-sheet[open]'))return;
  if (ui.screen === 'battle' && !ui.battleAnimating && !battleLoading) render();
  else fitOfficerEquipment();
});
document.fonts?.addEventListener('loadingdone', fitOfficerEquipment);

app.addEventListener('input', event => {
  if(event.target.matches('[data-grain-limit]') && ui.realm){
    const field=event.target;
    ui.realm[field.dataset.grainLimit]=readAmount(field);
    const result=grainPreview(ui.game,ui.realm);
    app.querySelector('.grain-estimate').innerHTML=result.estimate;
    const escort=app.querySelector('[data-grain-escort]');
    if(escort)escort.innerHTML=result.escort;
    return;
  }
  if(event.target.matches('[data-ask-officer]')) {
    ui.inquiryQuery = event.target.value;
    const reply = informantReply(ui.game, ui.inquiryQuery, name=>equipmentEffects(ui.game,name));
    app.querySelector('[data-answer]').textContent = reply.text;
    app.querySelector('[data-inquiry-options]').innerHTML = reply.actions;
    app.querySelector('[data-inquiry-alternatives]').innerHTML = reply.alternatives;
    return;
  }
  if (event.target.matches('[data-recruit-input]') && ui.pendingOrder?.type === 'recruit') {
    setRecruitTotal(Number(event.target.value) || 0);
    app.querySelector('[data-recruit-value]').textContent = `${fmt(ui.pendingOrder.recruitTotal)} 人`;
    syncStrategyOrderSummary();
    return;
  }
  if (event.target.matches('[data-distribution-input]') && ui.pendingDistribution) {
    updateDistributionInput(event.target);
    return;
  }
  if (event.target.matches('[data-economy-input]') && ui.economyDraft) {
    const draft = ui.economyDraft, city = ui.game.city(draft.cityId), key = event.target.dataset.economyInput;
    const max = key === 'amount' ? exchangeLimit(city, draft.direction) : city[key];
    const requested = draft.type==='transport'?readAmount(event.target):Number(event.target.value);
    draft[key] = Number.isSafeInteger(requested) && event.target.value !== '' ? requested : 0;
    if(key==='food')draft.foodManual=true;
    setDisabledReason(app.querySelector('[data-action="economy-choose-general"]'), economyReason(city, draft));
    app.querySelector('.economy-preview').textContent = draft.type === 'exchange' ? exchangePreview(ui.game,city,draft) : `输送 ${fmt(draft.food)} 粮、${fmt(draft.money)} 金、${fmt(draft.troops)} 后备兵`;
    if (draft.type === 'exchange') {
      app.querySelector('[data-exchange-amount]').innerHTML = `${fmt(draft.amount)} <small>/ 最多 ${fmt(max)}</small>`;
      app.querySelectorAll('.exchange-presets button').forEach(button => button.classList.toggle('selected', Number(button.dataset.id) === draft.amount));
    }
  }
});

app.addEventListener('change', event => {
  if(ui.commandMenu==='embassy' && event.target.matches('[data-embassy-field]')) {
    diplomacyAction(ui.game,ui.game.city(ui.cityId),ui.embassy,event.target);
    render();
    return;
  }
  if (event.target.matches('.save-file-input')) {
    const file = event.target.files?.[0];
    if (!file) return;
    const slot = ui.importSlot;
    ui.importSlot = null;
    const bundle=slot==='backup';
    if (file.size > (bundle?backupLimit:3_000_000)) { ui.toast = bundle?'备份文件超过 16 MiB。':'存档文件超过 3 MB。'; render(); return; }
    file.text().then(text => {
      if(!ui.saveMenu||!event.target.isConnected)return;
      if(bundle){
        if(ui.screen==='menu')confirmBackup(app,text,safe,()=>{
          ui.importPreview=null;ui.saveConfirm=null;ui.toast='备份已恢复，可选择战局继续。';render();
        });
        return;
      }
      const imported = parseImport(text);
      ui.importPreview = { slot, state: imported.state, resumeCityId: imported.resumeCityId };
      ui.saveConfirm = null;
      render();
    }).catch(error => { ui.toast = `导入失败：${error.message}`; render(); });
    return;
  }
  if (event.target.matches('[data-distribution-input]') && ui.pendingDistribution) {
    updateDistributionInput(event.target, true);
    return;
  }
  if (!event.target.matches('[data-recruit-input]') || !ui.pendingOrder || ui.pendingOrder.type !== 'recruit') return;
  setRecruitTotal(Number(event.target.value) || 0);
  render();
});

// The title-screen drill and local review links share a disposable model.
function openMapSample(catalog, name, origin, second) {
  const game=frontPractice({...catalog,scenarios:catalog.scenarios.slice(0,4)},name,origin,second,ui.frontDifficulty);
  ui.frontCity=name;
  ui.game=game;
  ui.cityId=game.battle.fromId;
  enterQueuedBattle();
  ui.battleOverviewOpen=false;
  return revealBattle(render());
}

loadCatalog().then(catalog => {
  ui.catalog = expandedCatalog(catalog);
  const params = new URLSearchParams(location.search);
  const name = params.get('battleMap');
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    if(validDifficulty(params.get('difficulty')))ui.frontDifficulty=params.get('difficulty');
    const arts = params.get('arts');
    if (arts && ['襄阳','长安','梓潼'].includes(name)) {
      return import('./game/ArtPractice.js').then(({artPractice})=>{
        ui.game=artPractice(catalog,name,arts==='ready');
        ui.cityId=ui.game.battle.fromId;
        enterQueuedBattle();
        ui.battleOverviewOpen=false;
        return revealBattle(render());
      });
    }
    if (name==='all') { ui.screen='gallery'; ui.frontCity='徐州'; return render(); }
    if (Object.hasOwn(EXPEDITION_NEIGHBORS, name)) return openMapSample(catalog,name,params.get('from'),params.get('flank'));
  }
  render();
}).catch(error => {
  app.innerHTML = `<div class="load-error"><h1>剧本加载失败</h1><p>${safe(error.message)}</p><p>请通过本地开发服务器打开项目。</p></div>`;
});
