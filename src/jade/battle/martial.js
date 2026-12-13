// All distances are projected cells. age is the replay clock relative to the
// first contact (ms), so fast-forward, hit-stop and replay share the same poses.
const PI = Math.PI;
const tau = PI * 2;
const { sin, cos, atan2, hypot } = Math;
const phase = (t, start, duration) => Math.min(1, Math.max(0, (t - start) / duration));
const ease = u => 1 - (1 - u) ** 3;
const fade = (t, start, duration) => 1 - phase(t, start, duration);
const appear = (t, start, hold, end) => phase(t, start, Math.min(90, hold - start)) * fade(t, hold, end - hold);
const ore = ['#4b210e', '#ed9e36', '#fff8c5'];
const jade = ['#113841', '#53dace', '#f3ffea'];
const iron = ['#142841', '#86c4fc', '#fffdf4'];
const cinnabar = ['#581021', '#fe5031', '#fff3ab'];
const plum = ['#291638', '#b476cd', '#ffe5e0'];
const soil = ['#48261c', '#b07239', '#f6cf80'];
const chalk = ['#302b35', '#897363', '#eed19b'];

function ellipse(c, x, y, rx, ry, color, alpha) {
  if (alpha <= .005) return;
  const opacity = c.globalAlpha;
  c.fillStyle = color;
  c.globalAlpha = alpha * opacity;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, tau);
  c.fill();
  c.globalAlpha = opacity;
}

function polygon(c, points, color, alpha) {
  c.fillStyle = color;
  c.globalAlpha = alpha;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.fill();
}

// The three layers share a curved spine. The uneven split tips and offset
// highlight keep the direction legible against pale sand and dark water.
function brush(c, x, y, angle, length, bend, width, palette, alpha) {
  if (alpha <= .005 || length < .01) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(length, 1);
  for (let i = 0; i < 3; i++) {
    const w = width * (i === 0 ? 1.5 : i === 1 ? 1 : .45);
    const core = bend - i * width * .18;
    c.fillStyle = palette[i];
    c.globalAlpha = alpha * (i ? 1 : .79);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(.6, core - w, 1, 0);
    c.quadraticCurveTo(.61, core + w, .12, core * .21);
    c.lineTo(.22, core * .33);
    c.fill();
  }
  c.globalAlpha = alpha * .78;
  c.beginPath();
  c.moveTo(.08, bend * .15 - width * .6);
  c.quadraticCurveTo(.53, bend * .9 - width * 2, .91, bend * .16 - width * .4);
  c.quadraticCurveTo(.57, bend * .89 - width * 1.65, .08, bend * .15 - width * .6);
  c.fill();
  c.restore();
}

// A sweep crosses the contact point as the simulation lands the hit. Shrink
// the trailing edge first and let the leading edge overshoot.
function cut(c, x, y, a, reach, curve, palette, age) {
  const alpha = appear(age, -136, 44, 330);
  if (!alpha) return;
  const u = phase(age, -136, 160);
  const v = ease(phase(age, 0, 330));
  const left = reach * (.98 - 1.3 * v);
  const length = reach * (.12 + 1.84 * u * u - 1.11 * v);
  const bend = curve * reach * (1 - .6 * v);
  c.save();
  c.translate(x, y);
  c.rotate(a);
  brush(c, -left, -.45 * bend, 0, length, bend, reach * (.055 + .113 * alpha), palette, alpha);
  c.restore();
}

const glintPath = [-1,0, -.15,-.055, 0,-.49, .1,-.06, 1,0, .1,.06, 0,.49, -.15,.055];
function glint(c, x, y, angle, size, palette, age, opacity = 1) {
  const a = appear(age, -25, 33, 170) * opacity;
  if (!a) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle + age * .0018);
  const k = size * (.6 + .55 * ease(phase(age, -25, 67)));
  c.scale(k, k);
  polygon(c, glintPath, palette[1], a);
  c.scale(.76, .68);
  polygon(c, glintPath, palette[2], a);
  c.restore();
}

function hit(s, p, palette, scale, i = 0, height = .48) {
  if (s.age < 0 || s.after >= 1) return;
  glint(s.ctx, p.x, p.y - height, s.angle + .34, scale * .73, palette, s.age);
  s.sparks(p.x, p.y - height, palette[1], Math.ceil(12 * scale), scale, i * 29 + 2);
}

// Silt at ground level, with a few chips on ballistic paths. Batch chips of
// each colour into one path. The count changes with the device, never the arc.
function debris(s, p, palette, size, age = s.age) {
  if (age < 0 || age >= 540) return;
  const c = s.ctx, u = age / 540, r = ease(u);
  const alpha = 1 - u * u;
  c.save();
  c.translate(p.x, p.y);
  c.scale(size, size);
  for (let side = -1; side <= 1; side += 2) {
    ellipse(c, side * (.14 + .49 * r), -.09 * r, .32 * r, .18 * r, palette[1], .38 * alpha);
    brush(c, side * .1, 0, side > 0 ? 0 : PI, .25 + r, -.36 * side, .076, palette, alpha);
  }
  const count = Math.ceil(7 * s.quality);
  for (let layer = 0; layer < 2; layer++) {
    c.fillStyle = palette[layer ? 2 : 0];
    c.globalAlpha = alpha * .9;
    c.beginPath();
    for (let i = 0; i < count; i++) {
      const k = (i * 2 + layer) * 2.4;
      const x = .99 * r * cos(k);
      const y = .32 * r * sin(k) - (1.95 + 1.29 * sin(k * 3)) * u * (1 - u);
      const w = (.05 + .02 * sin(k)) * (1 - .55 * u);
      c.moveTo(x - w, y);
      c.lineTo(x + w, y - w * .4);
      c.lineTo(x + w * cos(k + u * 8), y - 1.7 * w);
      c.closePath();
    }
    c.fill();
  }
  c.restore();
}

function surge(s, from, p, palette, age, duration, width, height = .46) {
  const c = s.ctx;
  const alpha = appear(age, -duration, 0, 186);
  if (!alpha) return;
  const dx = p.x - from.x, dy = p.y - from.y;
  const a = atan2(dy, dx), distance = hypot(dx, dy);
  const u = phase(age, -duration, duration) ** 2;
  const v = ease(phase(age, 0, 186));
  const front = (distance + .27) * u + .52 * v - .12;
  const length = (.18 + Math.min(1.62, distance * .9) * u) * (1 - .72 * v);
  c.save();
  c.translate(from.x, from.y - height);
  c.rotate(a);
  brush(c, front - length, 0, 0, length, .055, width, palette, alpha);
  if (s.quality > .65) {
    brush(c, front - length * 1.18, width * .58, -.08, length, width * 2, .03, palette, alpha);
    brush(c, front - length, -width, .15, length * .93, -width * 3, .02, palette, alpha);
  }
  c.restore();
}

// 践踏 — staggered hoof marks, then a suspended pair stamps into the dust.
function tread(c, x, y, a, size, alpha) {
  if (!alpha) return;
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(size, size * .77);
  c.globalAlpha = alpha;
  for (let i = 0; i < 3; i++) {
    c.lineWidth = .43 - i * .14;
    c.strokeStyle = ore[i];
    c.beginPath();
    c.arc(0, 0, .61, -2.37, 2.37);
    c.stroke();
  }
  c.restore();
}

function trample(s) {
  const {ctx:c, to:p, angle:a, age} = s;
  for (let i = 0; i < 4; i++) {
    const u = i * .225, side = (i % 2 ? 1 : -1) * .13;
    const dt = age + 305 - i * 67;
    tread(c, p.x * u - sin(a) * side, p.y * u + cos(a) * side, a, .2, .79 * appear(dt, 0, 100, 280));
  }
  for (let j = -1; j <= 1; j += 2) {
    const rise = 1 - phase(age, -160, 160) ** 3;
    const offset = j * (.21 + .14 * ease(s.after));
    tread(c, p.x - sin(a) * offset, p.y + cos(a) * offset - .86 * rise, a, .35 + .17 * rise, appear(age, -185, 32, 265));
  }
  debris(s, p, soil, 1.17);
  hit(s, p, ore, .86, 0, .11);
}

// 冲锋 — a gold-edged galloping steed, mane pulled back along the wake.
const steed = [-.73,.36,-.38,.06,-.58,.09,-.23,-.29,-.51,-.27,-.14,-.52,.09,-.53,.04,-.75,.28,-.55,.33,-.39,.65,-.07,.56,.09,.42,.08,.2,-.05,.14,.24,.28,.42,-.03,.27,-.34,.43,-.26,.23];
const blaze = [.05,-.4,.26,-.37,.59,-.062,.52,.011,.36,-.14,.14,-.21,-.34,.14];
function charge(s) {
  const {ctx:c, age, to:p} = s;
  const u = phase(age, -327, 327) ** 2, v = ease(phase(age, 0, 235));
  const alpha = appear(age, -365, -8, 165);
  surge(s, s.from, p, ore, age, 311, .25);
  if (alpha) {
    c.save();
    c.translate(p.x * (u + .47 * v), p.y * (u + .47 * v) - .63 - .19 * sin(u * PI));
    c.scale(p.x < 0 ? -1 : 1, 1);
    c.rotate(-.19 + .32 * u);
    polygon(c, steed, ore[2], alpha);
    c.scale(.91, .91);
    polygon(c, steed, ore[0], alpha * .9);
    polygon(c, blaze, ore[1], alpha);
    ellipse(c, .23, -.3, .042, .031, ore[2], alpha);
    c.restore();
  }
  debris(s, p, soil, .92);
  hit(s, p, ore, 1.26);
}

// 突击 — a red fork breaks into the gate; three converging points, one beat.
function assault(s) {
  const {ctx:c, to:p, angle:a, age} = s;
  c.save();
  c.translate(0, -.43);
  c.rotate(a);
  const d = hypot(p.x, p.y);
  for (let i = -1; i <= 1; i++) {
    const time = age - Math.abs(i) * 34;
    const u = phase(time, -325, 325) ** 2;
    const v = ease(phase(time, 0, 190));
    const alpha = appear(time, -325, 0, 190);
    const length = d * u + .16 + .32 * v;
    brush(c, -.28 + .75 * d * v, i * .33, -i * .07, length * (1 - v * .66), .46 * i, i ? .085 : .16, i ? ore : cinnabar, alpha);
  }
  c.restore();
  cut(c, p.x, p.y - .39, a + 1.4, .91, -.46, cinnabar, age - 30);
  debris(s, p, soil, .78);
  hit(s, p, cinnabar, 1.04);
}

// 突袭 — shadow sweeps behind the target; the cut returns against the dash.
function ambush(s) {
  const {ctx:c, to:p, age, angle:a} = s;
  const alpha = appear(age, -420, -102, 145);
  if (alpha) {
    const u = ease(phase(age, -410, 280));
    c.save();
    c.translate(p.x, p.y - .42);
    c.rotate(a);
    const d = hypot(p.x, p.y);
    brush(c, -d, 0, 0, (d + .82) * u, -1.19, .17, plum, alpha);
    brush(c, -d, -.14, 0, (d + .5) * u, -1.5, .04, iron, .85 * alpha);
    c.restore();
  }
  s.glow(p.x, p.y - .45, 1.14, plum[0], .67 * appear(age, -250, -20, 195));
  cut(c, p.x, p.y - .56, a + PI - .54, 1.42, -.27, iron, age);
  cut(c, p.x, p.y - .31, a + PI - .63, .88, -.4, plum, age - 59);
  hit(s, p, plum, 1.37);
}

// 奋战 — alternating fast backhands then a slower, heavier rising cut.
function struggle(s) {
  const {ctx:c, age, to:p, angle:a} = s;
  surge(s, s.from, p, jade, age, 310, .09);
  cut(c, p.x, p.y - .51, a + .89, .93, -.61, jade, age);
  cut(c, p.x, p.y - .5, a - .64, .8, .72, iron, age - 96);
  cut(c, p.x, p.y - .6, -1.37, 1.05, -.53, ore, age - 197);
  hit(s, p, jade, .94);
  glint(c, p.x, p.y - .53, .83, .72, ore, age - 197);
}

// 围攻 — only allies recorded by the model contribute a strike.
function surround(s) {
  const {ctx:c, to:p, origins, age} = s;
  for (let i = 0; i < origins.length; i++) {
    const o = origins[i], time = age - i * 78;
    const a = atan2(p.y - o.y, p.x - o.x);
    s.glow(o.x, o.y - .46, .71, ore[1], .61 * appear(time, -380, -233, 0));
    surge(s, o, p, i % 2 ? ore : jade, time, 273, .15);
    glint(c, p.x, p.y - .5, a, .68, ore, time);
  }
  if (!origins.length) surge(s, s.from, p, jade, age, 295, .18);
  cut(c, p.x, p.y - .4, s.angle + 1.16, 1.07, .55, ore, age - Math.max(0, origins.length - 1) * 78);
  hit(s, p, ore, 1.03);
}

// 强攻 — arched gates separate, hinges and lintel thrown out on impact.
const panel = [-.017,.01,-.017,-1.21,-.23,-1.17,-.41,-1.03,-.51,-.85,-.51,.01];
function onslaught(s) {
  const {ctx:c, to:p, age} = s;
  const v = ease(phase(age, 0, 380)), alpha = appear(age, -465, 0, 376);
  if (alpha) for (let side = -1; side <= 1; side += 2) {
    c.save();
    c.translate(p.x - side * v * .78, p.y - v * .11);
    c.scale(side * (.77 + .23 * s.wind), 1);
    c.rotate(v * -.87);
    polygon(c, panel, ore[2], alpha * .36);
    c.scale(.93, .96);
    polygon(c, panel, ore[0], alpha * .58);
    c.globalAlpha = alpha;
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ore[1];
      c.fillRect(-.5, -.24 - i * .31, .49, .044);
      ellipse(c, -.31, -.31 - i * .31, .033, .033, ore[2], 1);
    }
    ellipse(c, -.113, -.66, .067, .073, ore[2], 1);
    c.restore();
  }
  surge(s, s.from, p, cinnabar, age, 259, .26);
  cut(c, p.x, p.y - .62, 1.57, 1.23, -.12, ore, age);
  debris(s, p, soil, 1.36);
  hit(s, p, ore, 1.35);
}

// 死斗 — draw in two blood-red crescents, then seal the crossed strokes.
function deathmatch(s) {
  const {ctx:c, to:p, age} = s;
  const u = ease(phase(age, -450, 450)), v = ease(s.after);
  for (let side = -1; side <= 1; side += 2) {
    c.save();
    c.translate(p.x, p.y - .55);
    c.rotate(-1.86 + 1.86 * u + .53 * v);
    c.scale(side, side);
    brush(c, -.84 + .42 * u, -.89, PI / 2, 1.78, .88, .17, cinnabar, appear(age, -440, -10, 202));
    c.restore();
  }
  cut(c, p.x, p.y - .48, .71, 1.36, .19, cinnabar, age);
  cut(c, p.x, p.y - .49, 2.43, 1.27, -.21, cinnabar, age - 52);
  hit(s, p, cinnabar, 1.39);
  const seal = appear(age, 90, 254, 576);
  if (seal) for (let i = 0; i < 3; i++)
    brush(c, p.x - .43 + i * .08, p.y - .57 + .092 * i, -.16, .79 - i * .09, -.044, .085, plum, seal);
}

// 暴虐 — the standard unfurls, its split streamers sweep through every victim.
const banner = [-.14,-1.49,.31,-1.41,.92,-1.52,.6,-1.23,.94,-1.04,.18,-.91,-.14,-.98];
function tyranny(s) {
  const {ctx:c, age} = s;
  const rise = ease(phase(age, -474, 300)), alpha = appear(age, -480, -92, 139);
  if (alpha) {
    c.save();
    c.scale((s.to.x < 0 ? -1 : 1) * rise, .66 + .34 * rise);
    c.rotate(-.24 + .35 * s.wind ** 2);
    polygon(c, banner, ore[2], alpha);
    c.scale(.93, .976);
    polygon(c, banner, cinnabar[1], alpha);
    brush(c, -.16, -.01, -PI / 2, 1.67, 0, .068, ore, alpha);
    glint(c, .24, -1.2, -.22, .3, ore, 0, alpha);
    c.restore();
  }
  s.land((p, i) => {
    const a = atan2(p.y, p.x);
    surge(s, s.from, p, cinnabar, age, 310 - i % 3 * 36, .14);
    cut(c, p.x, p.y - .49, a - 1.1, i ? .7 : 1.03, -.68, cinnabar, age - i % 3 * 24);
    hit(s, p, cinnabar, i ? .53 : .91, i);
  });
}

// 冲阵 — a bronze boss splits open. The halves spin independently.
const buckler = [0,-.63,-.4,-.42,-.48,-.11,-.37,.27,0,.57,-.09,.14,0,.02,-.12,-.24];
function breakFormation(s) {
  const {ctx:c, to:p, age} = s;
  const u = ease(s.after), alpha = appear(age, -381, 50, 449);
  if (alpha) for (let i = -1; i <= 1; i += 2) {
    c.save();
    c.translate(p.x + i * .88 * u, p.y - .52 - .27 * sin(u * PI) + u * .24);
    c.scale(-i * .94, .94);
    c.rotate(-u * 1.63);
    polygon(c, buckler, ore[2], alpha);
    c.scale(.89, .89);
    polygon(c, buckler, jade[0], alpha * .83);
    c.scale(.85, .85);
    polygon(c, buckler, ore[1], alpha * .87);
    ellipse(c, -.19, 0, .086, .084, ore[2], alpha);
    c.restore();
  }
  surge(s, s.from, p, iron, age, 339, .28);
  debris(s, p, ore, .96);
  hit(s, p, iron, 1.04);
}

// 单挑 — two opposing swirls parry once between the combatants. The decisive
// gold stroke travels through the loser while the cool arc falls away.
function duel(s) {
  const {ctx:c, to:p, age} = s;
  const u = ease(phase(age, -527, 332));
  const mx = p.x * .5, my = p.y * .5 - .54;
  const alpha = appear(age, -540, -169, 73);
  if (alpha) for (let i = -1; i <= 1; i += 2) {
    c.save();
    c.translate(mx + i * p.x * (1 - u) * .55, my + i * p.y * (1 - u) * .55);
    c.rotate(s.angle + u * 2.54 - .87);
    c.scale(i, i);
    brush(c, -.94, 0, 0, 1.88, -1.45, .23, i > 0 ? iron : ore, alpha);
    c.restore();
  }
  glint(c, mx, my, -.3, .94, iron, age + 206);
  surge(s, s.from, p, ore, age, 192, .16);
  cut(c, p.x, p.y - .5, p.x < 0 ? -2.43 : -.71, 1.72, -.19, ore, age);
  cut(c, p.x, p.y - .48, p.x < 0 ? -2.4 : -.74, 1.43, .6, iron, age - 70);
  hit(s, p, ore, 1.57);
}

// 破敌 — an expanding two-edged circle, edged in jade.
function breakEnemy(s) {
  const {ctx:c, age} = s;
  const u = phase(age, -388, 388), v = ease(phase(age, 0, 362));
  const radius = .33 + u * u * .69 + v * .51;
  const alpha = appear(age, -380, 0, 345);
  if (alpha) {
    c.save();
    c.translate(0, -.42);
    c.scale(radius, radius * .73);
    c.rotate(u * 4 + v * 1.71);
    for (let i = 0; i < 2; i++) {
      c.rotate(PI);
      brush(c, -1.08, -.16, -.11, 2.03, -1.41, .18, jade, alpha);
      brush(c, -.6, -.5, -.17, 1.68, -.75, .041, ore, alpha);
    }
    c.restore();
  }
  s.land((p, i) => {
    cut(c, p.x, p.y - .5, atan2(p.y, p.x) + PI / 2, .77, .61, jade, age);
    hit(s, p, jade, .68, i);
  });
}

// 击溃 — pressure rolls out low, breaking each standard into ribbons.
function rout(s) {
  const {ctx:c, age} = s;
  const u = ease(s.after);
  s.land((p, i) => {
    const a = atan2(p.y, p.x);
    surge(s, s.from, p, ore, age, 306, .16, .18);
    const alpha = appear(age, -193, 50, 437);
    if (alpha) {
      c.save();
      c.translate(p.x * (1 + u * .58), p.y * (1 + u * .53) - .61 - .4 * sin(PI * u));
      c.rotate(a + u * 1.15);
      for (let j = -1; j <= 1; j++)
        brush(c, -.29, j * .11, j * u * .98, .57 + u * .29, .06 - .29 * u, .096, j ? iron : cinnabar, alpha);
      c.restore();
    }
    hit(s, p, ore, .74, i, .22);
  });
}

// Ranged cues use an analytic ground track and a separate altitude. Rotate
// each arrow by the tangent, including the downward slope at the last frame.
const feathers = [-.82,0,-.93,-.095,-.7,-.076,-.56,0,-.7,.076,-.93,.095];
const point = [0,0,-.24,-.083,-.18,0,-.24,.083];
function arrow(s, x, y, a, size, palette, alpha, trail) {
  if (alpha <= .005) return;
  const c = s.ctx;
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(size, size);
  if (trail > 0) brush(c, -1.58, 0, 0, 1.51, -.025, .111 * trail, palette, alpha * .79 * trail);
  c.globalAlpha = alpha;
  c.fillStyle = palette[0];
  c.fillRect(-.84, -.028, .72, .056);
  c.fillStyle = palette[2];
  c.fillRect(-.84, -.021, .68, .019);
  polygon(c, feathers, palette[1], alpha);
  polygon(c, point, palette[0], alpha);
  c.scale(.9, .69);
  polygon(c, point, palette[2], alpha);
  c.restore();
}

function loose(s, p, age, duration, height, size, palette, shift = 0, offset = 0) {
  const u = phase(age, -duration, duration);
  const alpha = appear(age, -duration, 34, 246);
  if (!alpha) return;
  const x = p.x * u, y = p.y * u;
  const z = .53 - offset * u + 4 * height * u * (1 - u);
  const a = atan2(p.y + offset - 4 * height * (1 - 2 * u), p.x);
  const tx = x - sin(s.angle) * shift, ty = y - z + cos(s.angle) * shift;
  ellipse(s.ctx, x, y + .04, .22, .041, ore[0], .39 * alpha / (1 + z));
  arrow(s, tx, ty, a, size, palette, alpha, fade(age, 0, 132));
  if (palette === cinnabar) {
    s.glow(tx, ty, .53, '#ff750d', alpha * .84);
    glint(s.ctx, tx, ty, a, .28, ore, 0, alpha);
  }
}

function drawBow(s, age, spread, palette) {
  const {ctx:c} = s;
  const u = phase(age, -160, 160);
  const alpha = appear(age, -180, 0, 124);
  if (!alpha) return;
  c.save();
  c.translate(0, -.51);
  c.rotate(s.angle);
  brush(c, .11, -spread, PI / 2, spread * 2, -.74 * u, .068, palette, alpha);
  c.globalAlpha = alpha;
  c.strokeStyle = palette[2];
  c.lineWidth = .019;
  c.beginPath();
  c.moveTo(.11, -spread);
  c.lineTo(.11 - .48 * u * fade(age, 0, 55), 0);
  c.lineTo(.11, spread);
  c.stroke();
  c.restore();
}

function volley(s) {
  const {ctx:c, to:p, age, angle} = s;
  drawBow(s, age + 229, .52, iron);
  loose(s, p, age, 268, .16, 1.05, iron);
  cut(c, p.x, p.y - .53, angle, .85, 0, iron, age);
  hit(s, p, iron, .78);
}

// 箭雨 — a high fan leaves the archer, then shafts plant in a staggered oval.
function arrows(s) {
  const {ctx:c, to:p, age} = s;
  const dir = p.x < 0 ? -1 : 1;
  const launch = phase(age, -471, 244);
  if (launch < 1) for (let i = -1; i <= 1; i++) {
    const a = -PI / 2 + dir * .44 + i * .24;
    arrow(s, cos(a) * launch * 2, -.56 + sin(a) * launch * 2, a, .76, iron, sin(launch * PI), 1);
  }
  const count = Math.ceil(13 * s.quality);
  for (let i = 0; i < count; i++) {
    const time = age - i * 19;
    const alpha = appear(time, -272, 75, 403);
    if (!alpha) continue;
    const a = 1.57 - dir * (.28 + .04 * (i % 3));
    const h = 2.65 * (1 - phase(time, -270, 270) ** 2);
    const x = p.x + (i ? .63 * cos(i * 2.4) : 0);
    const y = p.y + (i ? .28 * sin(i * 2.4) : -.51);
    arrow(s, x - cos(a) * h, y - sin(a) * h, a, i ? .68 : .98, iron, alpha, fade(time, 0, 103));
    glint(c, x, y, .08, .29, ore, time);
  }
  hit(s, p, iron, .77);
}

// 火箭 burns supplies. Put the blaze on the ground, not across the portrait.
function fireArrows(s) {
  const {ctx:c, to:p, age} = s;
  drawBow(s, age + 323, .61, cinnabar);
  loose(s, p, age, 363, .81, .97, cinnabar, 0, .42);
  const alpha = appear(age, -15, 244, 669);
  if (!alpha) return;
  s.glow(p.x, p.y - .26, 1.05, '#ff5a0a', .82 * alpha);
  for (let i = 0; i < 7; i++) {
    const u = phase(age, i * 12, 523);
    const x = p.x + (i - 3) * .148;
    const length = (.56 + .23 * cos(i * 5.2 + u * 13)) * alpha;
    brush(c, x, p.y + .11 * sin(i * 3.9), -1.71 + .13 * cos(i), length, .25 * sin(i * 6.8 + u * 14), .165, cinnabar, alpha);
  }
  s.sparks(p.x, p.y - .21, ore[1], 16, .93, 22);
}

// 连珠 — preserve the three beats even at reduced quality.
function barrage(s) {
  const {ctx:c, to:p, age} = s;
  drawBow(s, age + 239, .58, ore);
  for (let i = 0; i < 3; i++) {
    const time = age - i * 116;
    const palette = i === 1 ? jade : ore;
    loose(s, p, time, 273, .36 - .16 * i, .91, palette, (i - 1) * .13);
    glint(c, p.x, p.y - .53 + .12 * (i - 1), s.angle + 1.13, .62 + i * .085, palette, time);
  }
  hit(s, p, ore, .85);
}

// 扫射 — one draw fans out to the actual targets, not a screen-space cone.
function sweep(s) {
  const {ctx:c, age} = s;
  drawBow(s, age + 303, .79, jade);
  s.land((p, i) => {
    const time = age - i % 5 * 19;
    loose(s, p, time, 340, .27 + .05 * (i % 2), .74, jade);
    glint(c, p.x, p.y - .5, atan2(p.y, p.x), .5, jade, time);
    if (age >= 0 && i < 6) s.sparks(p.x, p.y - .46, jade[1], 5, .63, i + 8);
  });
}

// 滚木 — the grain cycles across the cylinder; drawing its end rings
// separately avoids rotating a flat rectangular decal on the map.
function log(c, x, y, a, turn, alpha) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.globalAlpha = alpha;
  c.fillStyle = soil[0];
  c.fillRect(-.52, -.18, 1.04, .36);
  c.fillStyle = soil[1];
  c.fillRect(-.51, -.16, 1.02, .23);
  for (let i = 0; i < 8; i++) {
    const theta = turn + i * PI / 4;
    if (cos(theta) <= 0) continue;
    c.fillStyle = i % 2 ? '#7a3e1c' : '#dca250';
    c.fillRect(-.49, .135 * sin(theta), .9 + .06 * sin(i * 7), .026);
  }
  c.fillStyle = '#352522';
  c.fillRect(.33, -.18, .059, .36);
  c.fillRect(-.39, -.18, .059, .36);
  for (let i = -1; i <= 1; i += 2) {
    ellipse(c, .51 * i, 0, .087, .18, soil[0], 1);
    ellipse(c, .51 * i, 0, .067, .146, soil[2], 1);
    ellipse(c, .51 * i, 0, .033, .078, soil[1], 1);
  }
  c.restore();
}

function logs(s) {
  const {ctx:c, to:p, age, angle:a} = s;
  for (let i = 0; i < 2; i++) {
    const time = age - i * 146;
    const alpha = appear(time, -404, 84, 402);
    if (!alpha) continue;
    const u = phase(time, -404, 404) ** 1.55, v = phase(time, 0, 402);
    const x = p.x * u + cos(a) * v * .84;
    const y = p.y * u + sin(a) * v * .84;
    const h = .18 + .62 * (1 - u) + .21 * Math.abs(sin(v * tau)) * (1 - v);
    ellipse(c, x, y, .56, .153, soil[0], .46 * alpha);
    log(c, x, y - h, a + PI / 2 + .1 * sin(u * 6 + i), u * 9 + v * 5, alpha);
  }
  debris(s, p, soil, 1.06);
  hit(s, p, ore, .86, 0, .23);
}

// 落石 — the shadow tightens before fracture, then fragments arc out under
// gravity. Fixed facet coordinates keep playback deterministic at 30/60fps.
const stone = [-.95,.31,-.7,-.68,-.13,-.98,.64,-.67,.94,.09,.46,.81,-.34,.89];
const shade = [-.84,.31,-.64,-.61,-.16,-.88,.57,-.61,.18,.09,-.31,.68];
const sun = [-.64,-.61,-.16,-.88,.57,-.61,.17,-.23,-.33,-.15];
const rim = [.57,-.61,.84,.08,.41,.65,.19,.09];
function boulder(c, x, y, a, radius, alpha) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(radius, radius);
  polygon(c, stone, chalk[0], alpha);
  polygon(c, shade, chalk[1], alpha);
  polygon(c, sun, chalk[2], alpha);
  polygon(c, rim, '#594a41', alpha);
  c.restore();
}

function rock(s) {
  const {ctx:c, to:p, age} = s;
  const u = phase(age, -466, 466);
  const alpha = appear(age, -472, -7, 115);
  if (alpha) {
    const h = .48 + .29 * (1 - u) + 6.14 * u * (1 - u);
    const x = p.x * u, y = p.y * u;
    ellipse(c, x, y, .69 - .11 * h, .22, chalk[0], alpha * (.83 - .28 * h));
    brush(c, x - .29, y - h - .94, 1.57, 1.06, -.18, .061, ore, u * u * alpha);
    brush(c, x + .33, y - h - .8, 1.57, .95, .084, .049, ore, u * u * alpha);
    boulder(c, x, y - h, u * 4.9, .59, alpha);
  }
  debris(s, p, chalk, 1.23);
  hit(s, p, ore, 1.3, 0, .21);
  if (age < 0 || s.after >= 1) return;
  for (let i = 0; i < Math.ceil(9 * s.quality); i++) {
    const a = i * 2.4;
    const v = phase(age, 0, 515 + i * 17);
    const r = .27 + ease(v) * (.46 + .44 * sin(i * 3.76) ** 2);
    const h = v * (1 - v) * (1.31 + 2.16 * cos(i) ** 2);
    const x = p.x + r * cos(a), y = p.y + r * .49 * sin(a);
    boulder(c, x, y - h - .24 * (1 - v), a + v * 6, .18 - i * .011, fade(v, .45, .55));
  }
}

export const martial = {
  trample:        { windup: 340, tail: 540, sound: 'hoof',  scene: trample },
  charge:         { windup: 382, tail: 540, sound: 'hoof',  scene: charge },
  assault:        { windup: 355, tail: 540, sound: 'steel', scene: assault },
  ambush:         { windup: 440, tail: 545, sound: 'steel', scene: ambush },
  struggle:       { windup: 333, tail: 560, sound: 'steel', scene: struggle },
  surround:       { windup: 398, tail: 625, sound: 'steel', scene: surround },
  onslaught:      { windup: 480, tail: 585, sound: 'steel', scene: onslaught },
  deathmatch:     { windup: 466, tail: 614, sound: 'steel', scene: deathmatch },
  tyranny:        { windup: 491, tail: 569, sound: 'hoof',  scene: tyranny },
  breakFormation: { windup: 402, tail: 543, sound: 'hoof',  scene: breakFormation },
  duel:           { windup: 562, tail: 609, sound: 'steel', scene: duel },
  breakEnemy:     { windup: 404, tail: 516, sound: 'steel', scene: breakEnemy },
  rout:           { windup: 320, tail: 543, sound: 'hoof',  scene: rout },
  volley:         { windup: 420, tail: 448, sound: 'arrow', scene: volley },
  arrows:         { windup: 490, tail: 658, sound: 'arrow', scene: arrows },
  fireArrows:     { windup: 515, tail: 700, sound: 'flare', scene: fireArrows },
  barrage:        { windup: 432, tail: 595, sound: 'arrow', scene: barrage },
  sweep:          { windup: 495, tail: 487, sound: 'arrow', scene: sweep },
  logs:           { windup: 422, tail: 573, sound: 'earth', scene: logs },
  rock:           { windup: 490, tail: 695, sound: 'earth', scene: rock }
};
