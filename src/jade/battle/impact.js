// Presentation only. The combat model has already rolled and resolved the action.
const force = {sword:.73, lance:.98, halberd:1.17, bow:.41, harpoon:.69, mystic:.76};
export function impactPower(effect, entries, attack, cue) {
  if (effect.failed || !entries.some(hit => hit.loss > 0 || hit.exit)) return 0;
  const strength = attack ? force[attack.shape] : cue?.power;
  if (!strength) return 0;
  return Math.min(1.4, strength * (attack?.counter ? .76 : 1) + (entries.some(hit=>hit.exit) ? .2 : 0));
}

// Advance on real elapsed time. Even if a slow frame skips across contact, sample
// contact exactly once. Only the replay clock holds; the camera settles in real time.
export function cueClock(length, speed, contact, power) {
  const hold = power > 0 ? Math.round((14 + 42 * power) * speed) : 0;
  let first, impactAt;
  return now => {
    first ??= now;
    const elapsed = (now - first) / speed;
    if (impactAt == null && elapsed >= contact) impactAt = now;
    const impactAge = impactAt == null ? -1 : now - impactAt;
    const time = impactAge < 0 ? elapsed : contact + Math.max(0, impactAge - hold) / speed;
    return {time:Math.min(length,time), impactAge};
  };
}

export function cameraKick(viewport, overlay, power) {
  const world = power > 0 && viewport.querySelector('.jade-war-canvas');
  let moved = false;
  return (age, heading) => {
    if (!world) return;
    if (age < 0 || age >= 182) {
      if (moved) world.style.translate = overlay.style.translate = '';
      moved=false;
      return;
    }
    const amplitude = Math.min(4.5, 3 * power ** 1.55) * (1-age/182)**2;
    const forward = amplitude * Math.cos(age*.099), vertical = amplitude * .46 * Math.sin(age*.136-.83);
    const x = (heading.x || (!heading.y ? .5 : 0))*forward;
    const y = heading.y*forward + vertical;
    world.style.translate = overlay.style.translate = x.toFixed(2)+'px '+y.toFixed(2)+'px';
    moved=true;
  };
}

// Keep one detached backing store between consecutive cues, including re-renders.
// Avoid reallocating a high-DPI surface for each unit in a long automatic turn.
let spare, slowFrames = 0;
export function effectSurface(viewport, frame, count, quick, reduced) {
  const low = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 3;
  const lean = low || slowFrames >= 4;
  const canvas = spare || document.createElement('canvas');
  spare = null;
  const ctx = reduced ? null : canvas.getContext('2d');
  const base = (lean ? .7 : 1) * (quick ? .91 : 1) * (count>5 ? .84 : 1);
  const state = {
    width:0, height:0, canvas, ctx, quality:Math.max(.5,base),
    resize() {
      state.width = viewport.clientWidth;
      state.height = viewport.clientHeight;
      if (!ctx) return;
      const budget = lean ? 624000 : 1280000;
      const ratio = Math.min(lean ? 1.5 : 2, window.devicePixelRatio || 1,
        Math.sqrt(budget / Math.max(1,state.width*state.height)));
      const w = Math.max(1, Math.round(state.width*ratio)), h = Math.max(1, Math.round(state.height*ratio));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      ctx.setTransform(ratio,0,0,ratio,0,0);
    },
    sample(delta) {
      if (delta <= 0 || delta > 120 || !ctx) return;
      slowFrames = Math.max(0, Math.min(10, slowFrames + (delta>36 ? 2 : delta<24 ? -.32 : 0)));
      if (slowFrames >= 4) state.quality=Math.max(.5,base*.72);
    },
    release() {
      canvas.remove();
      if (ctx) ctx.clearRect(0,0,state.width+1,state.height+1);
      spare=canvas;
    }
  };
  state.resize();
  if (ctx) {
    canvas.className='battle-effect-canvas';
    canvas.setAttribute('aria-hidden','true');
    frame.append(canvas);
  }
  return state;
}
