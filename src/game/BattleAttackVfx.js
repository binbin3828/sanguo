// Every mark follows the battle replay clock. Durations are in milliseconds,
// distances in the drawing functions are in hundredths of a projected cell.
const styles = {
  sword:   { windup: 158, travel: 108, tail: 442, ink: '#75311a', body: '#eb8219', light: '#ffe073', edge: '#fffde3' },
  short:   { windup: 135, travel: 100, tail: 430, ink: '#163945', body: '#228b8e', light: '#f4cc66', edge: '#fffde2' },
  halberd: { windup: 248, travel: 135, tail: 516, ink: '#45142a', body: '#c32b1b', light: '#ff8c34', edge: '#fff9be' },
  lance:   { windup: 162, travel: 127, tail: 462, ink: '#77221b', body: '#c9441e', light: '#ffbd34', edge: '#fffbea' },
  bow:     { windup: 167, travel: 144, tail: 403, ink: '#1a334b', body: '#296aa6', light: '#8cefff', edge: '#fffef0' },
  harpoon: { windup: 160, travel: 150, tail: 462, ink: '#003448', body: '#068aa1', light: '#55f6dc', edge: '#f8fffa' },
  mystic:  { windup: 221, travel: 162, tail: 465, ink: '#321c52', body: '#7740bf', light: '#d6a2ff', edge: '#fff8bc' }
};
const forms = { 步兵: 'sword', 弓兵: 'bow', 骑兵: 'lance', 水军: 'harpoon', 水兵: 'harpoon', 极兵: 'halberd', 玄兵: 'mystic' };
const phase = (time, start, end) => Math.max(0, Math.min(1, (time - start) / (end - start)));
const smooth = t => t * t * (3 - 2 * t);
const out = t => 1 - (1 - t) ** 3;
const tau = Math.PI * 2;

export function attackChoreography(effect, onWater = false) {
  const type = forms[effect.armsType];
  if (effect.type !== 'hit' || !type) return null;
  const counter = effect.kind === 'counter';
  const shortBlade = type === 'harpoon' && !onWater;
  const shape = shortBlade ? 'sword' : type;
  const style = styles[shortBlade ? 'short' : shape];
  const distance = effect.from && effect.to
    ? Math.hypot(effect.to.x - effect.from.x, effect.to.y - effect.from.y) : 1;
  const ranged = shape === 'bow' || shape === 'harpoon' || shape === 'mystic';
  const extra = Math.min(98, Math.max(0, distance - 1) * (ranged ? 56 : 24));
  const release = Math.round(style.windup * (counter ? .61 : 1));
  const contact = release + Math.round((style.travel + extra) * (counter ? .78 : 1));
  const tail = Math.round(style.tail * (counter ? .74 : 1));
  return { shape, style, counter, shortBlade, ranged, distance, release, contact, tail };
}

export function attackPose(attack, time, cell, heading, facing) {
  const { shape, release, contact, tail, ranged, distance, counter } = attack;
  const heavy = shape === 'halberd', rush = shape === 'lance', casting = shape === 'mystic';
  const load = smooth(phase(time, 0, release));
  const swing = phase(time, release, contact);
  const drive = rush || heavy ? swing * swing : smooth(swing);
  const settle = phase(time, contact + tail * .08, contact + tail * .78);
  const follow = drive * (1 - smooth(settle));
  const lift = 4 * swing * (1 - swing);
  const recoil = phase(time, release, release + 190);
  const kick = 4 * recoil * (1 - recoil) ** 2;
  const brace = load * (1 - (ranged ? out(recoil) : drive));
  const reach = rush ? Math.min(1.55, distance - .28) : heavy ? .66 : .59;
  const returnStep = 4 * settle * (1 - settle);
  const advance = ranged ? -.11 * brace - .2 * kick
    : -.23 * brace + reach * follow - .035 * returnStep;
  const x = cell * heading.x * advance;
  const y = cell * (heading.y * advance - (casting ? .15 * brace : ranged ? .06 * kick : (heavy ? .34 : .14) * lift));
  const lean = facing * (counter ? .82 : 1) * (ranged ? -5 * brace + 11 * kick : -13 * brace + (heavy ? 21 : 15) * follow);
  const squash = (ranged ? .035 : .10) * brace - .05 * lift + (heavy ? .09 : .025) * follow;
  return { x, y, transform: `translate(${x}px,${y}px) rotate(${lean}deg) scale(${1 + squash * .65},${1 - squash})` };
}

// Cut a quadratic stroke to the currently visible interval. Its tip and its
// tail follow precisely the same path, even if a fast replay skips a frame.
function ribbon(ctx, x, y, cx, cy, ex, ey, start, end, width, color, alpha) {
  if (end <= start || alpha <= .005) return;
  const dx = cx - x, dy = cy - y;
  const ax = ex - cx - dx, ay = ey - cy - dy;
  const sx = x + start * (2 * dx + ax * start), sy = y + start * (2 * dy + ay * start);
  const tx = x + end * (2 * dx + ax * end), ty = y + end * (2 * dy + ay * end);
  const mx = sx + (end - start) * (dx + start * ax), my = sy + (end - start) * (dy + start * ay);
  // A stroke that has only just emerged cannot already be wider than it is long.
  const ratio = Math.min(.66, width / Math.hypot(tx - sx, ty - sy));
  const nx = (sy - ty) * ratio, ny = (tx - sx) * ratio;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(mx + nx, my + ny, tx, ty);
  ctx.quadraticCurveTo(mx - nx, my - ny, sx, sy);
  ctx.fill();
}

function brush(ctx, x, y, cx, cy, ex, ey, start, end, width, p, alpha) {
  ribbon(ctx, x, y, cx, cy, ex, ey, start, end, width * 1.4, p.ink, alpha * .78);
  ribbon(ctx, x, y, cx, cy, ex, ey, start, end, width, p.body, alpha);
  ribbon(ctx, x, y, cx, cy, ex, ey, start, end, width * .62, p.light, alpha);
  ribbon(ctx, x, y, cx, cy, ex, ey, start, end, width * .29, p.edge, alpha);
}

function glint(ctx, x, y, size, p, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = p.light;
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.bezierCurveTo(-.12, -.04, -.06, -.11, 0, -1.36);
  ctx.bezierCurveTo(.06, -.11, .15, -.04, 1, 0);
  ctx.bezierCurveTo(.15, .04, .06, .1, 0, 1.24);
  ctx.bezierCurveTo(-.06, .1, -.15, .04, -1, 0);
  ctx.fill();
  ctx.fillStyle = p.edge;
  ctx.beginPath();
  ctx.arc(0, 0, .18, 0, tau);
  ctx.fill();
  ctx.restore();
}

// Broken arcs leave the unit visible through the centre of the wash.
function ring(ctx, x, y, radius, squash, spin, p, alpha, count = 3) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, squash);
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const a = spin + tau * i / count;
    ctx.moveTo(radius * Math.cos(a), radius * Math.sin(a));
    ctx.arc(0, 0, radius, a, a + tau * .81 / count);
  }
  ctx.globalAlpha = alpha * .72;
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = p.edge;
  ctx.lineWidth = 2.7;
  ctx.stroke();
  ctx.restore();
}

// Deterministic paths, shared across replays. A lower detail setting simply
// skips the smaller fragments, without moving the remaining ones.
const flecks = Array.from({ length: 12 }, (_, i) => {
  const a = 2.4 * i + .47;
  const r = 50 + (i * 47 % 48);
  return { x: r * Math.cos(a), y: r * Math.sin(a), size: 1 - i * .036, life: .63 + (i * 7 % 11) * .037 };
});

function scatter(ctx, attack, heading, after, quality) {
  const { shape, style: p } = attack;
  const heavy = shape === 'halberd', spray = shape === 'harpoon';
  const count = Math.round((heavy || spray ? 12 : 9) * quality);
  for (let i = 0; i < count; i++) {
    const f = flecks[i], t = after / f.life;
    if (t >= 1) continue;
    const fly = out(t);
    const dx = f.x + heading.x * 29, dy = f.y + heading.y * 29;
    const fall = heavy || spray ? 104 : 34;
    const x = dx * (.08 + .84 * fly), y = dy * (.08 + .78 * fly) - t * (1 - t) * fall * 2.2 + t * 25;
    const size = (heavy ? 9 : 6) * f.size * (1 - t * .55);
    const alpha = 1 - smooth(t);
    const trail = (.39 - .27 * fly) * f.size;
    const tx = x - dx * trail, ty = y - (dy + 2 * fall * (t - .45)) * trail;
    if (shape === 'mystic') {
      glint(ctx, x, y, size * 1.9, p, alpha);
    } else if (heavy && i % 2 === 0) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(i + t * 6);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#533327';
      ctx.beginPath();
      ctx.moveTo(-size, -.6 * size);
      ctx.lineTo(.54 * size, -size);
      ctx.lineTo(size, .23 * size);
      ctx.lineTo(-.33 * size, .62 * size);
      ctx.fill();
      ribbon(ctx, -size, -.6 * size, 0, 0, size, .23 * size, 0, 1, size * .65, p.light, alpha);
      ctx.restore();
    } else {
      const mx = (tx + x) / 2, my = (ty + y) / 2;
      ribbon(ctx, tx, ty, mx, my, x, y, 0, 1, size * 1.45, p.ink, alpha * .82);
      ribbon(ctx, tx, ty, mx, my, x, y, .14, 1, size * .88, i % 3 ? p.edge : p.light, alpha);
    }
  }
}

// A small directional spray, confined to the point of impact. Wind, blade
// and heavy hits leave different silhouettes during the contact hold.
function impact(ctx, attack, facing, after, quality) {
  const { shape, counter, shortBlade, style: p } = attack;
  const fade = phase(after, 0, .39);
  if (fade >= 1) return;
  const alpha = 1 - smooth(fade);
  const burst = 1 - out(fade);
  const side = (counter ? -1 : 1) * facing;
  const size = shortBlade ? .77 : shape === 'halberd' ? 1.17 : 1;
  ctx.save();
  ctx.scale(size, side * size);
  if (shape === 'mystic') {
    ctx.rotate(.6 + fade);
    glint(ctx, 0, 0, burst * 44, p, alpha);
    ctx.rotate(.78);
    glint(ctx, 0, 0, burst * 36, p, alpha);
  } else {
    const linear = shape === 'bow' || shape === 'lance';
    ctx.rotate(linear ? -.15 : shape === 'halberd' ? .84 : -.67);
    const reach = (linear ? 62 : 48) + 24 * fade;
    brush(ctx, -32, 0, 3, -3, reach, 0, fade, 1, 13 * alpha, p, alpha);
    ribbon(ctx, -7, -3, 19, -11, 34 + fade * 28, -32, fade, 1, 8, p.light, alpha);
    ribbon(ctx, -18, -30, 2, 8, 13, 42, fade, 1, 6, p.edge, alpha);
    if (quality > .6) {
      ribbon(ctx, 0, 0, 15, 5, 51, 23, fade, 1, 5, p.light, alpha);
      ribbon(ctx, 5, 0, -7, 3, -29, 20, fade, 1, 6, p.edge, alpha);
    }
    glint(ctx, 0, 0, burst * 26, p, alpha);
  }
  ctx.restore();
}

// Gold upward cut, reversed riposte or short jade slash. The inside curve is
// tangent to the target at t=.68. A dry-brush edge continues past contact.
function cut(ctx, attack, length, facing, load, swing, after, quality) {
  const { shortBlade, counter, style: p } = attack;
  const side = (counter ? -1 : 1) * facing * (shortBlade ? -1 : 1);
  ctx.scale(1, side);
  const size = shortBlade ? .76 : 1;
  const x = -Math.max(106 * size, length - 12);
  const cx = -x * .23;
  const end = .68 * swing ** 1.4 + .32 * out(phase(after, 0, .29));
  const start = phase(after, .03, .51);
  const fade = 1 - smooth(start);
  const width = (15 + 10 * swing) * fade * size;
  brush(ctx, x, 36 * size, cx, 76 * size, 0, -80 * size, start, end, width, p, fade);
  ribbon(ctx, x - 8, 16 * size, cx + 16, 99 * size, 21, -77 * size, start, end, 4 * size, p.light, fade);
  if (quality > .65) {
    ribbon(ctx, x, 22 * size, cx - 14, 59 * size, -8, -70 * size, start, end, 3, p.edge, fade);
    ribbon(ctx, x, 39 * size, cx + 6, 105 * size, 8, -66 * size, start, end, 3.4, p.ink, .8 * fade);
  }
  if (swing < 1) glint(ctx, x + 14 * load, 34 * size, 17 * load, p, 1 - swing);
}

function cleave(ctx, attack, length, facing, swing, after, quality) {
  const p = attack.style;
  const end = .75 * swing ** 1.8 + .25 * out(phase(after, 0, .2));
  const start = phase(after, 0, .53);
  const fade = 1 - smooth(start);
  ctx.scale(1, attack.counter ? -facing : facing);
  const x = -Math.max(119, length - 13);
  brush(ctx, x, -22, -x / 6 - 6, -133, 4, 92, start, end, 32 * fade, p, fade);
  ribbon(ctx, x, -37, 54, -147, 11, 80, start, end, 7, p.ink, fade);
  ribbon(ctx, x, -24, 7, -105, -15, 74, start, end, 5, p.light, fade);
  if (quality > .65) ribbon(ctx, x, -24, 81, -165, 25, 62, start, end, 3, p.body, fade);
}

function groundBreak(ctx, after, quality) {
  const reach = out(phase(after, 0, .39));
  if (!reach) return;
  const fade = 1 - smooth(after);
  ctx.save();
  ctx.translate(0, 36);
  ctx.scale(reach, reach * .47);
  for (let i = 0; i < 7 * quality; i++) {
    ctx.rotate(2.4);
    const r = 64 + i * 5;
    ctx.beginPath();
    ctx.moveTo(9, -3);
    ctx.lineTo(44, 1);
    ctx.lineTo(53, -7);
    ctx.lineTo(r, 4);
    ctx.lineTo(54, -1);
    ctx.lineTo(47, 7);
    ctx.lineTo(9, 4);
    ctx.fillStyle = '#4e2017';
    ctx.globalAlpha = fade * .82;
    ctx.fill();
    ribbon(ctx, 5, 3, 29, 5, 47, 1, 0, 1, 3, '#ffd98a', fade);
  }
  ctx.restore();
}

function rush(ctx, attack, length, swing, after, quality) {
  const p = attack.style;
  const start = phase(after, .01, .49);
  const end = .85 * swing ** 1.5 + .15 * out(phase(after, 0, .21));
  const alpha = 1 - smooth(start);
  const x = -length - 28;
  const tip = -x * .176;
  brush(ctx, x, 0, (x + tip) / 2, 0, tip, 0, start, end, 16, p, alpha);
  for (let i = 0; i < 6 * quality; i++) {
    const side = (i % 2 ? -1 : 1) * (attack.counter ? -1 : 1);
    const y = side * (18 + i * 6);
    const from = x - (i * 37 % 41);
    ribbon(ctx, from, y, x * .29, y * .72, tip, -y * .23, start, end, 7 - i, i < 2 ? p.body : p.edge, alpha);
    if (i < 2) ribbon(ctx, from, y, x * .29, y * .72, tip, -y * .23, start, end, 2.5, p.light, alpha);
  }
  if (end > 0 && after < .42) {
    const lead = x + (tip - x) * end;
    const wind = out(phase(after, 0, .42));
    ctx.save();
    ctx.translate(lead, 0);
    ctx.rotate(Math.PI / 2);
    ring(ctx, 0, 0, 27 + wind * 42, .33, 1 + wind * 3, p, (1 - wind) * swing, 2);
    ctx.restore();
  }
}

// The cyan feathers fan out as the projectile accelerates.
function feathers(ctx, p, travel, opacity) {
  for (let sign = -1; sign <= 1; sign += 2) {
    const y = sign * (13 + 8 * travel);
    ribbon(ctx, -34, 0, -47, y * .6, -57, y, 0, 1, 9, p.ink, opacity);
    ribbon(ctx, -34, 0, -47, y * .6, -57, y, 0, 1, 5, p.light, opacity);
    ribbon(ctx, -31, 0, -36, y * .6, -47, y, 0, 1, 3, p.edge, opacity);
  }
  brush(ctx, -48, 0, -21, 0, 0, 0, 0, 1, 6, p, opacity);
  glint(ctx, 0, 0, 10, p, opacity);
}

// A folded paper charm with a cinnabar seal. Shapes avoid tiny font glyphs.
function charm(ctx, x, y, size, spin, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.scale(size, size);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#492248';
  ctx.fillRect(-10, -17, 20, 34);
  ctx.fillStyle = '#ffda73';
  ctx.fillRect(-8, -15, 16, 30);
  ctx.strokeStyle = '#a3291f';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-4, -11, 8, 6);
  ctx.beginPath();
  ctx.moveTo(-5, 1);
  ctx.lineTo(4, -1);
  ctx.lineTo(-4, 7);
  ctx.lineTo(5, 4);
  ctx.lineTo(0, 12);
  ctx.stroke();
  ctx.restore();
}

function missile(ctx, attack, length, facing, load, swing, after, quality) {
  const { shape, counter, style: p } = attack;
  const wet = shape === 'harpoon', magic = shape === 'mystic';
  const bend = (counter ? -1 : 1) * facing * (wet ? 16 : magic ? -67 : -Math.min(95, .33 * length));
  const start = Math.max(0, swing - .73 + phase(after, 0, .39) * .73);
  const alpha = 1 - smooth(phase(after, 0, .39));
  const x = -length + 13;
  const y = 2 * bend * swing * (1 - swing);
  const tip = x * (1 - swing);
  const angle = Math.atan2(2 * bend * (1 - 2 * swing), -x);
  if (swing > 0) {
    brush(ctx, x, 0, x / 2, bend, 0, 0, start, swing, wet ? 18 : magic ? 14 : 8, p, alpha);
    if (quality > .65 || wet) {
      for (let sign = -1; sign <= 1; sign += 2) {
        const spread = wet ? 45 : 19;
        ribbon(ctx, x, sign * spread, x / 2, bend + sign * spread * .8, 0, 0,
          start, swing, wet ? 7 : 3, p.edge, alpha * .85);
      }
    }
  }
  if (magic) {
    const turn = load * .8 + swing * Math.PI;
    ring(ctx, tip, y, 32 - load * 9 + after * 47, 1, turn + after * 3, p, load * alpha, 6);
    charm(ctx, tip, y, load * (1 - after), turn, load * alpha);
    if (after > 0) {
      const drift = out(after);
      const count = Math.round(4 * quality);
      for (let i = 0; i < count; i++) {
        const theta = i * tau / count - drift;
        charm(ctx, 71 * Math.cos(theta) * drift, 61 * Math.sin(theta) * drift,
          .65 * (1 - after), theta + drift * 2, 1 - smooth(after));
      }
    }
  } else if (swing > 0 && alpha > 0) {
    ctx.save();
    ctx.translate(tip, y);
    ctx.rotate(angle);
    if (wet) {
      for (let i = -1; i <= 1; i += 2) {
        brush(ctx, -61, i * 24, -24, i * 31, 0, 0, 0, 1, 12, p, alpha);
        ribbon(ctx, -56, i * 26, -17, i * 44, 0, 0, 0, 1, 5, p.edge, alpha);
      }
      glint(ctx, 0, 0, 16, p, alpha);
    } else {
      feathers(ctx, p, swing, alpha);
    }
    ctx.restore();
  }
}

function windup(ctx, attack, load, swing, facing) {
  const p = attack.style;
  const alpha = load * (1 - out(swing));
  if (alpha <= 0) return;
  const arc = attack.shape === 'bow', heavy = attack.shape === 'halberd';
  if (arc) {
    brush(ctx, 14, -42, 54, 0, 14, 42, 0, 1, 6, p, alpha);
    for (let side = -1; side <= 1; side += 2) {
      ribbon(ctx, 14, side * 42, 10 - load * 11, side * 21, 9 - load * 26, 0, 0, 1, 2, p.edge, alpha);
    }
    glint(ctx, 31, 0, load * 18, p, alpha);
    return;
  }
  if (attack.shape === 'mystic') return;
  const gap = 68 - 34 * load;
  const sweep = (attack.counter ? -1 : 1) * facing;
  for (let side = -1; side <= 1; side += 2) {
    const y = gap * side;
    brush(ctx, -52, y, 0, y * .8, 32, side * 16, 0, 1, heavy ? 9 : 5, p, alpha);
    if (attack.shape === 'lance') {
      ribbon(ctx, -68, y * .52, -33, y * .34, 16, side * 10, 0, 1, 5, p.light, alpha);
    }
  }
  if (heavy) glint(ctx, 2, -gap * sweep, 27 * load, p, alpha);
}

function splash(ctx, p, after) {
  const t = out(phase(after, 0, .74));
  const alpha = 1 - smooth(after);
  ring(ctx, 0, 37, 19 + 66 * t, .34, -t * 2, p, alpha);
  for (let sign = -1; sign <= 1; sign += 2) {
    const x = sign * (17 + 48 * t);
    brush(ctx, 0, 34, x * .77, 42, x, 40 - 96 * t, after, 1, 23 * alpha, p, alpha);
    const foam = 40 - 96 * t;
    brush(ctx, x, foam, x * .72, foam - 15, x * .6, foam + 14, 0, t, 11, p, alpha);
    ribbon(ctx, x * .91, foam + 18, x * 1.13, foam - 8, x * 1.32, foam + 1,
      0, t, 6, p.edge, alpha);
  }
}

export function paintAttackFrames(ctx, attack, source, target, heading, pose, time, cell, facing, quality = 1) {
  const { shape, contact, release, tail, style: p } = attack;
  // Still claim the cue after the final fleck, or the fallback will play too.
  if (time <= 0 || time >= contact + tail || cell <= 0) return true;
  const load = smooth(phase(time, 0, release));
  const swing = phase(time, release, contact);
  const after = phase(time, contact, contact + tail);
  const length = Math.hypot(target.x - source.x, target.y - source.y) * 100 / cell;
  const angle = Math.atan2(heading.y, heading.x);
  ctx.save();
  ctx.translate(target.x, target.y - cell * .4);
  ctx.scale(cell / 100, cell / 100);
  if (swing < 1) {
    ctx.save();
    ctx.translate((source.x + pose.x - target.x) * 100 / cell, (source.y + pose.y - target.y) * 100 / cell);
    ctx.rotate(angle);
    windup(ctx, attack, load, swing, facing);
    ctx.restore();
  }
  ctx.save();
  ctx.rotate(angle);
  if (attack.ranged) missile(ctx, attack, length, facing, load, swing, after, quality);
  else if (shape === 'lance') rush(ctx, attack, length, swing, after, quality);
  else if (shape === 'halberd') cleave(ctx, attack, length, facing, swing, after, quality);
  else cut(ctx, attack, length, facing, load, swing, after, quality);
  ctx.restore();
  if (time >= contact) {
    if (shape === 'halberd') groundBreak(ctx, after, quality);
    if (shape === 'harpoon') splash(ctx, p, after);
    if (shape === 'bow') ring(ctx, 0, 0, 9 + 33 * out(after), 1, after * 2, p, 1 - phase(after, 0, .42));
    scatter(ctx, attack, heading, after, quality);
    ctx.rotate(angle);
    impact(ctx, attack, facing, after, quality);
  }
  ctx.restore();
  return true;
}
