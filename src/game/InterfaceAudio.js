// A few damped resonances and a soft noise transient give each click a wooden attack.
const sampleRate = 22050;
const cues = {
  tap: { duration: .058, strikes: [{ at: 0, tone: 360, level: .26 }] },
  select: { duration: .076, strikes: [{ at: 0, tone: 535, level: .25 }] },
  back: { duration: .071, strikes: [{ at: 0, tone: 264, level: .24 }] },
  confirm: { duration: .135, strikes: [{ at: 0, tone: 286, level: .29 }, { at: .034, tone: 468, level: .22 }] }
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
const battleClips = new Set(['march', ...Object.values(battleAttackClips)]);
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
    const url = new URL(`../assets/audio/battle/${clip}.mp3`, import.meta.url);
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
  if (sampleBuffers.size === battleClips.size || document.hidden) return;
  try {
    const audio = audioContext();
    if (audio) for (const clip of battleClips) loadBattleSample(audio, clip);
  } catch {
    // A missing audio device does not block the battle.
  }
}

function playBattleSample(clip, volume) {
  if (!clip || document.hidden) return;
  const requestedAt = performance.now();
  try {
    const audio = audioContext();
    if (!audio) return;
    const running = audio.state === 'running' ? Promise.resolve() : audio.resume();
    void Promise.all([running, loadBattleSample(audio, clip)]).then(([, buffer]) => {
      if (!buffer || document.hidden || performance.now() - requestedAt > 150) return;
      const source = audio.createBufferSource();
      const gain = audio.createGain();
      gain.gain.value = volume;
      source.buffer = buffer;
      source.connect(gain);
      gain.connect(audio.destination);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start();
    }).catch(() => {});
  } catch {
    // Audio availability should never prevent an action from running.
  }
}

export function playBattleAttackSound(armsType) {
  playBattleSample(battleAttackClips[armsType], .55);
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
  for (const { at, tone, level } of strikes) {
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
      samples[i] += level * attack * release * (body * Math.exp(-63 * time) + .67 * noise * Math.exp(-148 * time));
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
