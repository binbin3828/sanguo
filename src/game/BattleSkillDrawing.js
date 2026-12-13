// All lengths in the spell paintings are projected cells, rooted at the caster's feet.
// Motion is sampled by age rather than integrated, so a skipped frame never moves a hit.
export const TAU = Math.PI * 2;
export const clip = x => Math.max(0, Math.min(1, x));
export const out = x => 1 - (1 - clip(x)) ** 3;
export const smooth = x => (x = clip(x), x * x * (3 - 2 * x));
export function hash(i) {
  let n = Math.imul(1013 + i, 0x45d9f3b);
  n = Math.imul(n ^ n >>> 16, 0x45d9f3b);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
}

export function layer(ctx, x, y, angle, opacity, draw) {
  if (opacity <= .001) return;
  ctx.save();
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  ctx.globalAlpha *= clip(opacity);
  draw(ctx);
  ctx.restore();
}

export function oval(c, x, y, rx, ry, color, width = 0, tilt = 0) {
  c.beginPath();
  c.ellipse(x, y, Math.abs(rx), Math.abs(ry), tilt, 0, TAU);
  if (width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  } else {
    c.fillStyle = color;
    c.fill();
  }
}

export function facet(c, points, fill, edge, width = .016) {
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke();
  }
}

// Bounded alpha sprites replace a radial gradient or a blur pass per particle.
const lights = new Map();
function bloom(color) {
  if (lights.has(color)) return lights.get(color);
  const image = document.createElement('canvas');
  image.width = image.height = 96;
  const c = image.getContext('2d');
  c.fillStyle = color;
  c.fillRect(0, 0, 96, 96);
  c.globalCompositeOperation = 'destination-in';
  const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, '#fff');
  g.addColorStop(.24, '#ffffffa0');
  g.addColorStop(.59, '#ffffff33');
  g.addColorStop(1, '#ffffff00');
  c.fillStyle = g;
  c.fillRect(0, 0, 96, 96);
  if (lights.size >= 48) lights.delete(lights.keys().next().value);
  lights.set(color, image);
  return image;
}

export function sceneFrame(ctx, from, to, targets, origins, cell, time, windup, tail, weather, quality, palette) {
  const local = p => ({ x: (p.x - from.x) / cell, y: (p.y - from.y) / cell });
  const end = local(to);
  const hits = targets.length ? targets.map(local) : [end];
  const age = time - windup, after = clip(age / tail), wind = clip(time / Math.max(1, windup));
  // Keep the art direction on every target, thin the secondary debris for crowds.
  quality = Math.max(.5, quality * Math.min(1, Math.sqrt(3 / hits.length)));
  const matrix = ctx.getTransform();
  const visible = p => {
    const x = matrix.e + matrix.a * p.x, y = matrix.f + matrix.d * p.y;
    return x > -matrix.a * 2 && x < ctx.canvas.width + matrix.a * 2 &&
      y > -matrix.d * 2 && y < ctx.canvas.height + matrix.d * 4;
  };
  function line(x1, y1, x2, y2, color, width, alpha = 1) {
    if (alpha <= 0 || width <= 0) return;
    const old = ctx.globalAlpha;
    ctx.globalAlpha = old * clip(alpha);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.globalAlpha = old;
  }
  function glow(x, y, r, color, alpha = 1) {
    if (alpha <= 0 || r <= 0) return;
    const old = ctx.globalAlpha;
    ctx.globalAlpha = old * clip(alpha);
    ctx.drawImage(bloom(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = old;
  }
  function sparks(x, y, color, count = 12, radius = 1, seed = 0) {
    if (age < 0 || after >= .95) return;
    for (let i = 0; i < Math.ceil(count * quality); i++) {
      const k = i + seed * 97, a = hash(k) * TAU;
      const life = after / (.48 + .48 * hash(k + 7));
      if (life >= 1) continue;
      const d = radius * (.45 + hash(k + 41) * .65);
      const vx = Math.cos(a) * d, vy = (Math.sin(a) - .27) * d * .78;
      const f = .12 + out(life) * .88, b = f - .26 * (1 - life);
      const drop = life * life * .59;
      line(x + b * vx, y + b * vy + drop, x + f * vx, y + f * vy + drop,
        i % 4 ? color : '#fffce0', .012 + .03 * (1 - life) * hash(k + 49), 1 - life);
    }
  }
  return {ctx, cell, from: {x:0, y:0}, to:end, hits, origins:origins.map(local),
    quality, wind, after, t:clip(time / (windup + tail)), age, weather, power:1,
    angle:Math.atan2(end.y, end.x), palette, line, glow, sparks,
    land(fn) { hits.forEach((p, i) => { if (visible(p)) fn(p, i); }); }
  };
}

// A tapered, slightly rippling brush stroke. Used for elemental streams and spirit ribbons.
export function ribbon(s, path, head, length, width, colors) {
  if (head <= 0 || head - length >= 1) return;
  const n = Math.ceil(18 * s.quality), lo = Math.max(0, head - length), hi = Math.min(1, head);
  let p = path(lo);
  for (let i = 1; i <= n; i++) {
    const u = lo + (hi - lo) * i / n, q = path(u);
    const w = smooth((u - head + length) / length) * width;
    s.line(p.x, p.y, q.x, q.y, colors[1], w, .76);
    s.line(p.x, p.y, q.x, q.y, colors[0], w * .39, .95);
    p = q;
  }
  s.glow(p.x, p.y, width * 2.3, colors[0], .8 * clip((1 - head + length) / length));
}

export function transit(s, color, bend = .42, thickness = .09, target = s.to) {
  const t = clip((s.wind - .23) / .77);
  if (t <= 0 || s.age > 110 || Math.hypot(target.x, target.y) < .05) return;
  ribbon(s, u => ({x: u * target.x, y: u * target.y - .5 - bend * Math.sin(u * Math.PI)}),
    t * t + Math.max(0, s.age / 180), .48, thickness, color);
}
