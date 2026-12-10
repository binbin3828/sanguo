// A few damped resonances and a soft noise transient give each click a wooden attack.
const sampleRate = 22050;
const cues = {
  tap: { duration: .058, strikes: [{ at: 0, tone: 360, level: .26 }] },
  select: { duration: .076, strikes: [{ at: 0, tone: 535, level: .25 }] },
  back: { duration: .071, strikes: [{ at: 0, tone: 264, level: .24 }] },
  confirm: { duration: .135, strikes: [{ at: 0, tone: 286, level: .29 }, { at: .034, tone: 468, level: .22 }] }
};
const battleCues = {
  sword: { duration: .27, strikes: [{ at: 0, tone: 116, level: .36 }, { at: .018, tone: 793, level: .16 }] },
  bow: { duration: .18, strikes: [{ at: 0, tone: 170, level: .38 }, { at: .012, tone: 512, level: .12 }] },
  lance: { duration: .24, strikes: [{ at: 0, tone: 100, level: .37, decay: 37 }, { at: .017, tone: 680, level: .17 }] },
  harpoon: { duration: .33, strikes: [
    { at: 0, tone: 146, level: .31, noise: 1.05, noiseDecay: 39 },
    { at: .037, tone: 313, level: .14, noise: 1.4, noiseDecay: 33 },
    { at: .083, tone: 248, level: .065, noise: 1.2, noiseDecay: 41 }
  ] },
  halberd: { duration: .38, strikes: [
    { at: 0, tone: 78, level: .47, decay: 25, noise: 1.1, noiseDecay: 70 },
    { at: .012, tone: 340, level: .18, decay: 30 },
    { at: .064, tone: 123, level: .12, decay: 36 }
  ] },
  mysticRelease: { duration: .31, strikes: [
    { at: 0, tone: 416, level: .17, decay: 23, noise: .95, noiseDecay: 49 },
    { at: .033, tone: 624, level: .12, decay: 27 },
    { at: .052, tone: 929, level: .095, decay: 32 }
  ] },
  mystic: { duration: .36, strikes: [
    { at: 0, tone: 125, level: .30, decay: 27 },
    { at: .013, tone: 485, level: .15, decay: 24 },
    { at: .069, tone: 706, level: .12, decay: 25 }
  ] }
};

const confirmations = new Set([
  'start', 'load-slot', 'save-slot', 'submit-order', 'save-distribution',
  'battle-preview-confirm', 'battle-turn'
]);
const selections = new Set(['scenario', 'ruler', 'city', 'unit', 'choose-general', 'battle-skill-pick']);
const battleAttackClips = {
  骑兵: 'attack-cavalry', 极兵: 'attack-cavalry',
  步兵: 'attack-infantry', 水军: 'attack-navy', 水兵: 'attack-navy', 弓兵: 'attack-archer'
};
const mysticArcane = {
  charge: { clip: 'mystic-arcane-charge', duration: 350 },
  release: { clip: 'mystic-arcane-launch', duration: 250 },
  impact: { clip: 'mystic-arcane-impact' }
};
const mysticArcaneClips = new Set(Object.values(mysticArcane).map(cue => cue.clip));
const battleClips = new Set(['march', 'bolt-pass', ...mysticArcaneClips, ...Object.values(battleAttackClips)]);
// Match the audition's gains and trim each clip's quiet lead to line up with the animation.
const referenceAttacks = {
  步兵: { release: 'se34', offset: .009, gain: .32 },
  骑兵: { release: 'se32', offset: .093, gain: .40 },
  弓兵: { release: 'se37', offset: .029, gain: .36 }
};
const eliteReferenceCues = {
  charge: { clip: 'se33-elite', gain: .47, duration: 416 },
  release: { clip: 'se37-elite', gain: .59 },
  impact: { clip: 'se36', gain: .45 }
};
const referenceClips = new Set(['se35', ...Object.values(eliteReferenceCues).map(cue => cue.clip),
  ...Object.values(referenceAttacks).map(cue => cue.release)]);
const useReferenceClips = ['localhost', '127.0.0.1', '[::1]'].includes(globalThis.location?.hostname);
if (useReferenceClips) for (const clip of referenceClips) battleClips.add(clip);
let context;
let lastPlayed = -Infinity;
const buffers = new Map();
const sampleBuffers = new Map();

function audioContext() {
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (Audio) context ??= new Audio();
  return context;
}

function loadBattleSample(audio, clip) {
  if (!sampleBuffers.has(clip)) {
    const reference = referenceClips.has(clip);
    const extension = mysticArcaneClips.has(clip) ? 'wav' : 'mp3';
    const url = new URL(reference ? `../../refer/battle-audio/${clip}.wav` : `../assets/audio/battle/${clip}.${extension}`, import.meta.url);
    const pending = fetch(url).then(response => {
      if (!response.ok) throw new Error(`音效载入失败 (${response.status})`);
      return response.arrayBuffer();
    }).then(data => audio.decodeAudioData(data)).catch(() => {
      if (!reference) sampleBuffers.delete(clip);
      return null;
    });
    sampleBuffers.set(clip, pending);
  }
  return sampleBuffers.get(clip);
}

export function prepareBattleSounds() {
  if (sampleBuffers.size === battleClips.size || document.hidden) return;
  try {
    const audio = audioContext();
    if (audio) for (const clip of battleClips) loadBattleSample(audio, clip);
  } catch {
    // A missing audio device does not block the battle.
  }
}

function playBattleSample(clip, volume, offset = 0, speed = 1, fallback) {
  if (!clip || document.hidden) return;
  const requestedAt = performance.now();
  try {
    const audio = audioContext();
    if (!audio) return;
    const running = audio.state === 'running' ? Promise.resolve() : audio.resume();
    void Promise.all([running, loadBattleSample(audio, clip)]).then(([, buffer]) => {
      if (document.hidden || performance.now() - requestedAt > 150) return;
      if (!buffer) {
        fallback?.();
        return;
      }
      const source = audio.createBufferSource();
      const gain = audio.createGain();
      gain.gain.value = volume;
      source.buffer = buffer;
      source.playbackRate.value = 1 / speed;
      source.connect(gain);
      gain.connect(audio.destination);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start(0, offset);
    }).catch(() => {});
  } catch {
    // Audio availability should never prevent an action from running.
  }
}

export function playBattleChargeSound(shape, duration) {
  const cue = shape === 'mystic'
    ? mysticArcane.charge
    : shape === 'halberd' && useReferenceClips && eliteReferenceCues.charge;
  if (!cue) return;
  const { clip, gain = 1, duration: sampleDuration } = cue;
  playBattleSample(clip, gain, 0, duration / sampleDuration);
}

export function playBattleAttackSound(armsType, offset = 0, speed = 1, { shape, flightTime } = {}) {
  const fallback = () => playDefaultBattleAttackSound(armsType, offset, speed);
  if (shape === 'mystic') {
    const { clip, duration } = mysticArcane.release;
    playBattleSample(clip, 1, 0, speed * (flightTime ?? duration) / duration, fallback);
    return;
  }
  if (shape === 'harpoon') {
    playBattleSample('bolt-pass', .36, 0, speed, fallback);
    return;
  }
  if (useReferenceClips && shape === 'halberd') {
    const { clip, gain } = eliteReferenceCues.release;
    playBattleSample(clip, gain, 0, speed, fallback);
    return;
  }
  const reference = useReferenceClips && referenceAttacks[armsType];
  if (reference) {
    playBattleSample(reference.release, reference.gain, reference.offset, speed, fallback);
  } else {
    fallback();
  }
}

function playDefaultBattleAttackSound(armsType, offset = 0, speed = 1) {
  if (armsType === '玄兵') {
    playSynthesizedBattleCue('mysticRelease');
    return;
  }
  playBattleSample(battleAttackClips[armsType], .55, offset, speed);
}

export function playBattleImpactSound(shape, { armsType, lethal, reduced, shortBlade }) {
  const fallback = reduced ? () => playDefaultBattleAttackSound(armsType) : () => playSynthesizedBattleCue(shape);
  const reference = useReferenceClips && referenceAttacks[armsType];
  if (shape === 'mystic') {
    playBattleSample(mysticArcane.impact.clip, 1, 0, 1, fallback);
  } else if (useReferenceClips && shape === 'halberd') {
    const { clip, gain } = eliteReferenceCues.impact;
    playBattleSample(clip, gain, 0, 1, fallback);
  } else if (useReferenceClips && (shortBlade || shape === 'harpoon')) {
    playBattleSample('se35', .36, .013, 1, fallback);
  } else if (reference) {
    playBattleSample(lethal ? 'se36' : 'se35', reference.gain, lethal ? 0 : .013, 1, fallback);
  } else {
    fallback();
  }
}

function playSynthesizedBattleCue(cue) {
  if (document.hidden) return;
  try {
    const audio = audioContext();
    if (audio?.state !== 'running') return;
    if (!buffers.has(cue)) buffers.set(cue, synthesizeCue(audio, battleCues[cue]));
    const source = audio.createBufferSource();
    source.buffer = buffers.get(cue);
    source.connect(audio.destination);
    source.onended = () => source.disconnect();
    source.start();
  } catch {
    // A local audio failure does not affect the strike.
  }
}

export function playBattleMarchSound() {
  playBattleSample('march', .42);
}

function buttonCue(button) {
  const action = button.dataset.action;
  if (action === 'tile') {
    return button.matches('.player,.reachable,.targetable') ? 'select' : null;
  }
  if (confirmations.has(action) || action.startsWith('confirm-')) return 'confirm';
  if (action === 'menu' || action === 'scenarios' || /^(cancel|close)-|-(cancel|close|undo)(-|$)/.test(action)) return 'back';
  if (selections.has(action) || button.hasAttribute('aria-pressed')) return 'select';
  return 'tap';
}

function synthesizeCue(audio, { duration, strikes }) {
  const buffer = audio.createBuffer(1, Math.ceil(duration * sampleRate), sampleRate);
  const samples = buffer.getChannelData(0);
  for (const { at, tone, level, decay = 63, noise: noiseLevel = .67, noiseDecay = 148 } of strikes) {
    const start = Math.round(at * sampleRate);
    let noise = 0;
    let seed = 21713;
    for (let i = start; i < samples.length; i++) {
      const time = (i - start) / sampleRate;
      const phase = 2 * Math.PI * tone * time;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      noise += .32 * (seed / 2147483648 - 1 - noise);
      const body = .66 * Math.sin(phase) + .23 * Math.sin(phase * 1.61) + .11 * Math.sin(phase * 2.27);
      const attack = Math.min(1, time / .0015);
      const release = Math.min(1, (samples.length - 1 - i) / (sampleRate * .008));
      samples[i] += level * attack * release * (body * Math.exp(-decay * time) + noiseLevel * noise * Math.exp(-noiseDecay * time));
    }
  }
  return buffer;
}

export function playButtonSound(control) {
  if (!control.matches('button,[role="button"]') || control.matches(':disabled,[aria-disabled="true"]')) return;
  const cue = buttonCue(control);
  if (!cue || document.hidden) return;

  const now = performance.now();
  if (now - lastPlayed < 35) return;
  lastPlayed = now;
  try {
    if (!audioContext()) return;
    const play = () => {
      if (!buffers.has(cue)) buffers.set(cue, synthesizeCue(context, cues[cue]));
      const source = context.createBufferSource();
      source.buffer = buffers.get(cue);
      source.connect(context.destination);
      source.onended = () => source.disconnect();
      source.start();
    };
    if (context.state === 'running') play();
    else void context.resume().then(() => {
      if (performance.now() - now < 250 && !document.hidden) play();
    }).catch(() => {});
  } catch {
    // Audio availability should never prevent an action from running.
  }
}
