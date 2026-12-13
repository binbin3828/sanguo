// Fixed 32-bit streams. One world stream for strategic decisions, a separate
// seed sequence for battles. Each battle already serializes its own dice.
const valid = n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;

export function newStreams(seed = crypto.getRandomValues(new Uint32Array(1))[0]) {
  if (!valid(seed)) throw Error('剧本种子无效');
  return {seed,world:seed,war:(seed ^ 0x9e3779b9) >>> 0};
}

export function restoreStreams(state) {
  if (state.ruleset !== 'baye2') return;
  if (state.random === undefined) {
    // Same early alpha backup always migrates to the same streams.
    let seed = 2166136261;
    for (const ch of String(state.chronicle?.id ?? [state.scenarioId,state.player,state.year,state.month])) {
      seed = Math.imul(seed ^ ch.codePointAt(0),16777619);
    }
    state.random = newStreams(seed >>> 0);
  }
  if (!['seed','world','war'].every(key=>valid(state.random?.[key]))) throw Error('随机进度损坏');
}

export function draw(streams, key) {
  // Mulberry32 with explicit serializable state, including seed zero.
  let n = streams[key] = (streams[key] + 0x6d2b79f5) >>> 0;
  n = Math.imul(n ^ (n >>> 15), n | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 0x100000000;
}
