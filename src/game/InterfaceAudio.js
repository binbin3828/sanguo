import {presentation} from './Presentation.js';
import { actionCues, uiCues, skillAudioCues, skillAudioSampleRate } from './ShanheAudio.js';

const confirmations = new Set([
  'start', 'load-slot', 'save-slot', 'submit-order', 'save-distribution',
  'battle-preview-confirm', 'battle-turn'
]);
const selections = new Set(['ruler', 'city', 'unit', 'choose-general', 'battle-skill-pick']);
const skillAudioSprite = 'sh-skills';
// These two takes have the windup and the strike in a single recording.
const strikes = {
  步兵: ['sh-sword', .108, .65],
  骑兵: ['sh-lance', .127, .65]
};
const interfaceClips = new Set(['sh-ui', 'sh-city', 'sh-officer', 'sh-order', 'sh-treasure', 'sh-join']);
const battleClips = ['sh-actions', skillAudioSprite, 'sh-sword', 'sh-lance'];
const soundPreferenceKey = 'sanguo-baye2-sound-effects';
let soundEnabled = true;
try { soundEnabled = globalThis.localStorage?.getItem(soundPreferenceKey) !== 'off'; }
catch { /* Audio still works when browser storage is unavailable. */ }
let context;
let output;
let lastPlayed = -Infinity;
let selectionVoice,selectionSerial=0;
const battleVoices=new Set();
let battleSerial=0;
const selectionClips=new Set(['sh-ui','sh-city','sh-officer']);
function fadeVoice({source,gain,audio}){
  const now=audio.currentTime;
  try{
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0,now,.003);
    source.stop(now+.014);
  }catch{
    // A device can close the context while the app is being suspended.
    gain.disconnect();
  }
}
export function stopSelectionSound(){
  selectionSerial++;
  if(!selectionVoice)return;
  fadeVoice(selectionVoice);
  selectionVoice=null;
}
export function stopBattleSounds(){
  // Invalidate samples that are still decoding as well as audible voices.
  battleSerial++;
  for(const voice of battleVoices)fadeVoice(voice);
  battleVoices.clear();
}
const sampleBuffers = new Map();

export const soundEffectsEnabled = () => soundEnabled;

export function updateSoundGain(){
  if(output)output.gain.value=soundEnabled?presentation.sound/100:0;
}

export function setSoundEffectsEnabled(enabled) {
  soundEnabled = enabled;
  if(!enabled){stopSelectionSound();stopBattleSounds();}
  updateSoundGain();
  if (enabled && globalThis.document?.body.classList.contains('battling')) prepareBattleSounds();
  try { globalThis.localStorage?.setItem(soundPreferenceKey, enabled ? 'on' : 'off'); }
  catch { /* Keep the setting for this session if it cannot be saved. */ }
}

function audioContext() {
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!context && Audio) {
    context = new Audio();
    output = context.createGain();
    updateSoundGain();
    output.connect(context.destination);
  }
  return context;
}

function loadSample(audio, clip) {
  if (!sampleBuffers.has(clip)) {
    const url = new URL(`../assets/audio/battle/${clip}.wav`, import.meta.url);
    const pending = fetch(url).then(response => {
      if (!response.ok) throw new Error(`音效载入失败 (${response.status})`);
      return response.arrayBuffer();
    }).then(data => audio.decodeAudioData(data)).catch(() => {
      sampleBuffers.delete(clip);
      return null;
    });
    sampleBuffers.set(clip, pending);
  }
  return sampleBuffers.get(clip);
}

export function prepareBattleSounds() {
  if (!soundEnabled || document.hidden) return;
  try {
    const audio = audioContext();
    if (audio) for (const clip of battleClips) loadSample(audio, clip);
  } catch {
    // A missing audio device does not block the battle.
  }
}

export function prepareBattleSkillAudio() {
  try {
    const audio = soundEnabled && audioContext();
    return audio ? loadSample(audio, skillAudioSprite) : Promise.resolve(null);
  } catch {
    return Promise.resolve(null);
  }
}

function playSample(clip, volume, offset = 0, duration, selection=selectionClips.has(clip)) {
  if (!soundEnabled || !clip || document.hidden) return;
  const requestedAt = performance.now();
  if(selection)stopSelectionSound();
  const serial=selectionSerial;
  const battle=battleClips.includes(clip),generation=battleSerial;
  try {
    const audio = audioContext();
    if (!audio) return;
    const running = audio.state === 'running' ? Promise.resolve() : audio.resume();
    void Promise.all([running, loadSample(audio, clip)]).then(([, buffer]) => {
      if (!soundEnabled || document.hidden || performance.now() - requestedAt > (interfaceClips.has(clip) ? 500 : 150)) return;
      // A later tap supersedes a sound still waiting for decoding. Never
      // replay queued selections in a burst when a suspended context resumes.
      if (!buffer || (battle && generation!==battleSerial) ||
        (selection && (serial!==selectionSerial || performance.now()-requestedAt>150))) return;
      const source = audio.createBufferSource();
      const gain = audio.createGain();
      gain.gain.value = volume;
      if (duration != null) {
        const end = audio.currentTime + duration;
        gain.gain.setValueAtTime(volume, end - Math.min(.035, duration / 4));
        gain.gain.linearRampToValueAtTime(0, end);
      }
      source.buffer = buffer;
      source.connect(gain);
      gain.connect(output);
      const voice={source,gain,audio};
      source.onended = () => {
        if(selectionVoice?.source===source)selectionVoice=null;
        if(battle)battleVoices.delete(voice);
        source.disconnect(); gain.disconnect();
      };
      if (duration == null) source.start(0, offset);
      else source.start(0, offset, duration);
      if(selection)selectionVoice=voice;
      if(battle)battleVoices.add(voice);
    }).catch(() => {});
  } catch {
    // Audio availability should never prevent an action from running.
  }
}

// Durations in the index are PCM frames, independent of the device sample rate.
// Trim accelerated windups from the front, leaving the attack transient in sync.
function slice(bank, cue, gain, seconds = Infinity, keepEnd = false) {
  if (!cue) return;
  const [frame, count] = cue;
  const length = count / skillAudioSampleRate;
  const duration = Math.min(length, seconds);
  if (duration <= 0) return;
  const offset = frame / skillAudioSampleRate + (keepEnd ? length - duration : 0);
  playSample(bank, gain, offset, duration);
}

function action(name, gain, seconds, keepEnd) {
  slice('sh-actions', actionCues[name], gain, seconds, keepEnd);
}

export function playBattleChargeSound(shape, duration) {
  action(shape + 'Load', .34, duration / 1000, true);
}

export function playBattleAttackSound(armsType, offset = 0, speed = 1, { shape, flightTime } = {}) {
  if (strikes[armsType]) {
    const [clip, contact, gain] = strikes[armsType];
    const lead = Math.min(contact, (flightTime ?? contact * 1000) * speed / 1000);
    playSample(clip, gain, contact - lead, shape ? lead : undefined);
    return;
  }
  if (!shape) {
    const form = { 弓兵:'bow', 极兵:'halberd', 玄兵:'mystic', 水军:'harpoon', 水兵:'harpoon' };
    action((form[armsType] || 'short') + 'Hit', .52);
    return;
  }
  const key = shape === 'sword' ? 'short' : shape;
  action(key + 'Out', .39, flightTime == null ? Infinity : flightTime * speed / 1000);
}

export function playBattleImpactSound(shape, { armsType, lethal, shortBlade }) {
  if (strikes[armsType]) {
    const [clip, contact, gain] = strikes[armsType];
    playSample(clip, lethal ? gain * 1.12 : gain, contact);
  } else {
    action((shortBlade ? 'short' : shape) + 'Hit', lethal ? .65 : .55);
  }
}

const wetMarch = {
  水军:'row', 水兵:'row', 骑兵:'splashRide', 极兵:'splashHeavy', 玄兵:'splashSpirit'
};

export function marchCue(armsType, water) {
  if (water) return wetMarch[armsType] || 'wade';
  return armsType === '骑兵' ? 'ride' : 'march';
}

// Follow the animation's tile crossings. No delayed audio survives a cancelled move.
export function marchAudio(armsType, wetTiles, stepMs) {
  let next = 0;
  return index => {
    if (index < next) return;
    const wet = wetTiles[index];
    const cue = marchCue(armsType, wet);
    const maxSteps = Math.max(1, Math.floor(720 / stepMs));
    next = index + 1;
    while (next < wetTiles.length && wetTiles[next] === wet && next-index < maxSteps) next++;
    const steps = next-index - (index === 0 ? .5 : 0) - (next === wetTiles.length ? .5 : 0);
    const duration = steps * stepMs / 1000 + (next === wetTiles.length ? .09 : .02);
    action(cue, wet ? .23 : .29, duration);
  };
}

export function battleSkillSoundRatio(id) {
  return skillAudioCues[id]?.[0] ?? .24;
}

export function playBattleSkillSound(id, stage, speed = 1, failed = false) {
  const release = stage === 'release';
  const cue = skillAudioCues[failed ? 'failed' : id]?.[release ? 1 : 2];
  if (!cue) return;
  const limit = release ? cue[1] / skillAudioSampleRate * speed : speed < .7 ? .62 : Infinity;
  slice(skillAudioSprite, cue, release ? .37 : .56, limit, release);
}

export function playOfficerDefeatSound() {
  action('defeat', .37);
}

export function playOfficerLevelUpSound() {
  action('level', .36);
}

const uiActions = {
  'open-command':'open', 'next-world-report':'next', 'previous-world-report':'next',
  'confirm-month':'month', 'battle-wait':'wait', 'battle-turn':'turn', start:'start'
};

function buttonCue(button) {
  const action = button.dataset.action || '';
  if (action === 'scenario' || (button.hasAttribute('aria-pressed') &&
      ['city-tab','intel-tab','open-command'].includes(action)))
    return button.getAttribute('aria-pressed')==='true' ? null : 'scrollSeal';
  if (Object.hasOwn(uiActions, action)) return uiActions[action];
  if (['city','step-city','locate-city','inspect-city','choose-origin','choose-donor'].includes(action)) return 'sh-city';
  if (action === 'unit' || button.matches('.officer-roster-row:not([aria-pressed="true"])')) return 'sh-officer';
  if (['submit-order', 'confirm-raid','embassy-answer','embassy-dispatch','supply-send','march-confirm',
    'confirm-personnel-review', 'confirm-treat-batch', 'deploy-defenders'].includes(action)) return 'sh-order';
  if (action === 'tile') {
    if (button.matches('.player')) return 'sh-officer';
    return button.matches('.reachable,.targetable') ? 'focusTile' : null;
  }
  if (confirmations.has(action) || action.startsWith('confirm-')) return 'confirm';
  if (action === 'menu' || action === 'scenarios' || /^(cancel|close)-|-(cancel|close|undo|back)(-|$)/.test(action)) return 'back';
  if (selections.has(action) || button.hasAttribute('aria-pressed')) return 'select';
  return 'tap';
}

export function playUiSound(name) {
  const gain = { tap:.18, select:.24, back:.21, next:.16, focusTile:.26, start:.4, turn:.39 };
  slice('sh-ui', uiCues[name], gain[name] ?? .32);
}

export function playRewardSound(reward) {
  if (reward === 'join') playSample('sh-join', .39);
  else if (reward === 'treasure') playSample('sh-treasure', .38);
  else playUiSound(reward);
}

export function playButtonSound(control) {
  if (!soundEnabled || !control.matches('button,[role="button"]') || control.matches(':disabled,[aria-disabled="true"]')) return;
  const cue = buttonCue(control);
  if (!cue || document.hidden) return;

  const now = performance.now();
  if (now - lastPlayed < (cue==='sh-city'?150:45)) return;
  lastPlayed = now;
  // A quiet seal, subject to the same stale-tap cancellation as city selections.
  if (cue==='scrollSeal') return playSample('sh-order', .23, 0, .32, true);
  if (interfaceClips.has(cue)) {
    playSample(cue, cue === 'sh-order' ? .51 : cue==='sh-city' ? .19 : .36);
    return;
  }
  playUiSound(cue);
}
