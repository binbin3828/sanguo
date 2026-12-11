// Package selected clips from the Wagang Build 39 audition. No synthesized layers.
import { spawnSync } from 'node:child_process';
import { readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { SKILLS } from '../src/game/BattleCore.js';

const source = new URL('../docs/assets/wagang-audio/', import.meta.url);
const output = new URL('../src/assets/audio/battle/skill-wagang-sprite.wav', import.meta.url);
const index = new URL('../src/game/BattleSkillAudio.js', import.meta.url);
const rate = 24000;

// Fraction of the windup, original release SE, original contact SE.
const assignments = {
  trample: [.13, 'se24', 'se36'],
  charge: [.18, 'se32', 'se36'],
  assault: [.23, 'se34', 'se35'],
  ambush: [.30, 'se47', 'se36'],
  fire: [.24, 'se08', 'se-m-00'],
  logs: [.18, 'se18', 'se-m-07'],
  rock: [.22, 'se08', 'se-m-06'],
  struggle: [.25, 'se07', 'se35'],
  volley: [.35, 'se37', 'se35'],
  arrows: [.29, 'se37', 'se35'],
  fireArrows: [.31, 'se37', 'se19'],
  flood: [.20, 'se29', 'se-m-02'],
  ram: [.18, 'se29', 'se36'],
  seal: [.24, 'se39', 'se-m-21'],
  bind: [.23, 'se08', 'se-m-21'],
  rumor: [.26, 'se39', 'se-m-22'],
  reinforce: [.19, 'se05', 'se-m-25'],
  blaze: [.17, 'se-m-00', 'se-m-01'],
  tsunami: [.13, 'se-m-16', 'se-m-03'],
  ward: [.22, 'se-m-17', 'se-m-28'],
  change: [.17, 'se-m-34', 'se-m-10'],
  stone: [.19, 'se-m-17', 'se-m-08'],
  trap: [.25, 'se18', 'se-m-21'],
  surround: [.20, 'se05', 'se36'],
  torrent: [.18, 'se-m-02', 'se-m-03'],
  reinforcements: [.18, 'se08', 'se-m-26'],
  recon: [.26, 'se39', 'se-m-29'],
  onslaught: [.20, 'se33', 'se36'],
  deathmatch: [.24, 'se07', 'se36'],
  barrage: [.27, 'se37', 'se35'],
  fireShip: [.18, 'se29', 'se-m-01'],
  thunder: [.14, 'se-m-13', 'se-m-18'],
  tyranny: [.17, 'se33', 'se36'],
  breakFormation: [.18, 'se32', 'se-m-07'],
  remedy: [.23, 'se41', 'se-m-25'],
  duel: [.24, 'se07', 'se36'],
  wildfire: [.16, 'se-m-16', 'se-m-01'],
  sweep: [.27, 'se37', 'se35'],
  deception: [.23, 'se39', 'se-m-20'],
  breakEnemy: [.22, 'se34', 'se36'],
  rout: [.19, 'se05', 'se-m-22'],
  focus: [.24, 'se39', 'se-m-23'],
  harmony: [.22, 'se08', 'se-m-26'],
  prayer: [.19, 'se-m-34', 'se-m-28'],
  stoneTick: [.20, null, 'se-m-06'],
  statusRelease: [.20, null, 'se-m-27'],
  failed: [.25, null, 'se-m-31'],
  'weather-晴': [.17, null, 'se-m-11'],
  'weather-阴': [.17, null, 'se-m-09'],
  'weather-风': [.17, null, 'se-m-04'],
  'weather-雨': [.17, null, 'se-m-10'],
  'weather-冰雹': [.17, null, 'se-m-36']
};

const filenames = new Map();
for (const name of await readdir(source)) {
  const match = name.match(/-(se(?:-m-)?\d{2})\.wav$/);
  if (match) filenames.set(match[1], name);
}
const missing = Object.keys(SKILLS).filter(id => !assignments[id]);
if (missing.length) throw new Error('Missing Wagang audio assignments: ' + missing.join(', '));

const tracks = [];
const ranges = new Map();
const recordings = new Map();
let frameOffset = 0;

function packClip(id, stage) {
  if (!id) return null;
  const key = stage + '/' + id;
  if (ranges.has(key)) return ranges.get(key);

  if (!recordings.has(id)) {
    const name = filenames.get(id);
    if (!name) throw new Error('Missing Wagang audition file: ' + id);
    const input = fileURLToPath(new URL(name, source));
    const result = spawnSync(process.env.FFMPEG_BIN || 'ffmpeg',
      ['-loglevel', 'error', '-i', input, '-ac', '1', '-ar', String(rate), '-f', 's16le', 'pipe:1']);
    if (result.status !== 0) throw new Error(result.error?.message || result.stderr.toString());
    recordings.set(id, result.stdout);
  }

  const pcm = recordings.get(id);
  const frames = pcm.length / 2;
  let sourcePeak = 0;
  for (let i = 0; i < frames; i++) sourcePeak = Math.max(sourcePeak, Math.abs(pcm.readInt16LE(i * 2)));
  let onset = 0;
  while (onset < frames && Math.abs(pcm.readInt16LE(onset * 2)) < sourcePeak * .07) onset++;
  const begin = Math.max(0, onset - Math.round(rate * .010));
  const limit = stage === 'release' ? .36 : stage === 'short' ? .48 : 2.25;
  const length = Math.min(frames - begin, Math.round(rate * limit));
  if (!sourcePeak || length < 2) throw new Error('Empty Wagang recording: ' + id);

  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(pcm.readInt16LE((begin + i) * 2)));
  // Keep the source pitch and transients. Fade the edits to avoid audible cut points.
  const gain = Math.min(2, (stage === 'release' ? .32 : .55) * 32767 / peak);
  const fadeOut = Math.round(rate * (length + begin < frames ? .042 : .012));
  const track = Buffer.alloc(length * 2);
  for (let i = 0; i < length; i++) {
    const edge = Math.min(1, i / 72, (length - 1 - i) / fadeOut);
    track.writeInt16LE(Math.round(pcm.readInt16LE((begin + i) * 2) * gain * edge), i * 2);
  }

  const range = [frameOffset, length, id];
  const gap = Buffer.alloc(Math.round(rate * .025) * 2);
  ranges.set(key, range);
  tracks.push(track, gap);
  frameOffset += length + gap.length / 2;
  return range;
}

const table = Object.entries(assignments).map(([id, [timing, release, impact]]) => {
  const stage = id === 'stoneTick' || id === 'statusRelease' ? 'short' : 'impact';
  return '  ' + JSON.stringify(id) + ': ' + JSON.stringify([timing, packClip(release, 'release'), packClip(impact, stage)]);
});

const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + frameOffset * 2, 4);
header.write('WAVEfmt ', 8);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22);
header.writeUInt32LE(rate, 24);
header.writeUInt32LE(rate * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(frameOffset * 2, 40);

await writeFile(output, Buffer.concat([header, ...tracks]));
await writeFile(index, '// Packed from the Wagang Build 39 audition by scripts/build-battle-skill-audio.mjs.\n' +
  '// Each clip gives its PCM frame offset, frame count and original SE identifier.\n' +
  'export const skillAudioSampleRate = ' + rate + ';\n' +
  'export const skillAudioCues = {\n' + table.join(',\n') + '\n};\n');
console.log(Object.keys(SKILLS).length + ' skills assigned to ' + recordings.size + ' original Wagang recordings.');
