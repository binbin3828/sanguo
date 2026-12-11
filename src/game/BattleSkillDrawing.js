const TAU = 2 * Math.PI;
export const clamp01 = n => Math.max(0, Math.min(n, 1));
export const travel = (t, start, end) => clamp01((t - start) / (end - start));
export const envelope = (t, start, peak, end) =>
  Math.min(travel(t, start, peak), 1 - travel(t, peak, end));
export const out = n => 1 - (1 - n) ** 3;
export const pick = n => {
  const value = Math.sin(n * 34.719 + 1.711) * 57317;
  return value - Math.floor(value);
};

export const art = {
  iron: ['#fff1c4', '#db9754', '#7e3227'],
  red: ['#ffe4ae', '#ff7750', '#8c2f36'],
  ember: ['#fff6ae', '#ff9d39', '#962c2f'],
  jade: ['#e7ffcf', '#84d9af', '#266a59'],
  teal: ['#e2fff1', '#68d6d9', '#285d8c'],
  storm: ['#effaff', '#a7bcff', '#524479'],
  violet: ['#fff1ff', '#d2a1fa', '#663683'],
  amber: ['#fff2ca', '#e7ba66', '#825936'],
  ash: ['#f2ddbb', '#b09a78', '#55453c']
};

export const between = (a, b, p, height = 0) => ({
  x: a.x + (b.x - a.x) * p,
  y: a.y + (b.y - a.y) * p - Math.sin(p * Math.PI) * height
});
export const offset = (p, x, y) => ({ x: p.x + x, y: p.y + y });
export const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const rotated = (p, x, y, angle) => offset(p, x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle));

function local(ctx, p, cell, opacity, draw, angle = 0) {
  if (!(opacity > 0)) return;
  ctx.save();
  ctx.globalAlpha *= clamp01(opacity);
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  ctx.scale(cell, cell);
  draw(ctx);
  ctx.restore();
}

function line(ctx, points, color, width) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function polygon(ctx, points, fill, edge = '', width = .018) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = width; ctx.stroke(); }
}

export function wash(ctx, p, cell, colors, opacity, radius = 1, flat = .48) {
  local(ctx, p, cell, opacity, c => {
    c.scale(1, flat);
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, colors[0] + '88');
    glow.addColorStop(.28, colors[1] + '69');
    glow.addColorStop(.67, colors[2] + '53');
    glow.addColorStop(1, colors[2] + '00');
    c.fillStyle = glow;
    c.fillRect(-radius, -radius, radius * 2, radius * 2);
  });
}

export function orbit(ctx, p, cell, colors, opacity, radius, { flat = .4, sides = 0, turn = 0, ticks = 0, dashed = false } = {}) {
  local(ctx, p, cell, opacity, c => {
    c.scale(1, flat);
    c.rotate(turn);
    const edge = r => {
      c.beginPath();
      if (sides) {
        for (let i = 0; i < sides; i++) {
          const a = i * TAU / sides - TAU / 4;
          c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
        }
        c.closePath();
      } else c.arc(0, 0, r, 0, TAU);
    };
    edge(radius);
    c.strokeStyle = colors[2] + 'a0';
    c.lineWidth = .095;
    c.stroke();
    edge(radius);
    c.strokeStyle = colors[0];
    c.lineWidth = .026;
    if (dashed) c.setLineDash([.12, .09]);
    c.stroke();
    c.setLineDash([]);
    edge(radius * .84);
    c.strokeStyle = colors[1];
    c.lineWidth = .016;
    c.stroke();
    for (let i = 0; i < ticks; i++) {
      const a = i * TAU / ticks, x = Math.cos(a), y = Math.sin(a);
      line(c, [[x * radius * .7, y * radius * .7], [x * radius * 1.04, y * radius * 1.04]], colors[1], .027);
    }
  });
}

export function flecks(ctx, p, cell, colors, progress, { count = 14, reach = .9, lift = .6, kind = 'spark', salt = 7 } = {}) {
  if (progress <= 0 || progress >= 1) return;
  const rad = out(progress);
  local(ctx, p, cell, (1 - progress) ** .75, c => {
    for (let i = 0; i < count; i++) {
      const a = pick(i + salt) * TAU;
      const r = reach * rad * (.23 + pick(i * 3 + salt) * .77);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * .58 - lift * Math.sin(Math.PI * progress) * (.35 + pick(i * 5 + salt));
      const size = (.019 + pick(i + 60) * .035) * (1 - progress * .55);
      c.fillStyle = colors[i % 3 === 0 ? 0 : 1];
      if (kind === 'dust') {
        c.globalAlpha *= .46;
        c.beginPath(); c.ellipse(x, y, size * 2.4, size * 1.24, 0, 0, TAU); c.fill();
        c.globalAlpha /= .46;
      } else if (kind === 'chip') {
        polygon(c, [[x-size,y],[x,y-size*1.7],[x+size,y],[x+.01,y+size]], c.fillStyle);
      } else if (kind === 'leaf') {
        polygon(c, [[x-size*1.6,y],[x,y-size],[x+size*1.6,y-size],[x+size*.4,y+size]], c.fillStyle);
      } else {
        line(c, [[x,y],[x+Math.cos(a)*size*2.8,y+Math.sin(a)*size*2.8]], colors[i % 3 === 0 ? 0 : 1], size * .8);
      }
    }
  });
}

export function slash(ctx, p, cell, colors, opacity, direction, size = 1, bend = 1) {
  local(ctx, p, cell * size, opacity, c => {
    const light = c.createLinearGradient(-.68, 0, .64, 0);
    light.addColorStop(0, colors[2] + '00');
    light.addColorStop(.39, colors[1] + 'e8');
    light.addColorStop(.75, colors[0]);
    light.addColorStop(1, colors[0] + '00');
    c.beginPath();
    c.moveTo(-.72, .29 * bend);
    c.bezierCurveTo(-.34, -.47 * bend, .24, -.57 * bend, .7, -.2 * bend);
    c.bezierCurveTo(.11, -.45 * bend, -.19, -.19 * bend, -.72, .29 * bend);
    c.fillStyle = light;
    c.fill();
    c.beginPath();
    c.moveTo(-.54, .13 * bend); c.quadraticCurveTo(.02, -.57 * bend, .61, -.25 * bend);
    c.strokeStyle = colors[0] + 'e8'; c.lineWidth = .024; c.stroke();
    line(c, [[-.16,.03 * bend],[.42,-.13 * bend]], colors[1] + 'a0', .02);
  }, direction);
}

export function trail(ctx, a, b, cell, colors, opacity, width = .1, bend = .18) {
  if (!(opacity > 0)) return;
  const g = ctx.createLinearGradient(a.x, a.y, b.x === a.x && b.y === a.y ? b.x + 1 : b.x, b.y);
  g.addColorStop(0, colors[2] + '00'); g.addColorStop(.68, colors[1] + 'ba'); g.addColorStop(1, colors[0]);
  ctx.save();
  ctx.globalAlpha *= clamp01(opacity);
  ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineWidth = cell * width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - cell * bend, b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

const silhouettes = {
  arrow: [[-.48,0],[-.37,-.055],[-.26,-.02],[.08,-.02],[.075,-.092],[.25,0],[.075,.092],[.08,.021],[-.26,.021],[-.37,.055]],
  hoof: [[-.28,-.1],[-.3,-.31],[-.09,-.13],[.04,-.18],[.23,-.08],[.31,.08],[.15,.15],[.02,.09],[-.13,.23],[-.34,.22]],
  horse: [[-.55,-.16],[-.25,-.23],[.05,-.18],[.21,-.4],[.33,-.43],[.33,-.6],[.46,-.39],[.63,-.22],[.57,-.14],[.35,-.2],[.26,.02],[.08,.18],[.37,.21],[.43,.3],[.01,.26],[-.16,.08],[-.42,.26],[-.6,.22],[-.42,.02]],
  spear: [[-.8,-.025],[.32,-.025],[.29,-.11],[.64,0],[.29,.11],[.32,.025],[-.8,.025]],
  shield: [[-.27,-.31],[.27,-.31],[.245,.1],[.13,.27],[0,.35],[-.13,.27],[-.245,.1]],
  flag: [[-.15,.41],[-.15,-.49],[-.1,-.49],[-.1,-.43],[.34,-.4],[.18,-.21],[.34,-.06],[-.1,-.07],[-.1,.41]],
  boulder: [[-.36,-.07],[-.22,-.31],[.04,-.36],[.23,-.25],[.38,.03],[.28,.26],[-.09,.33],[-.33,.21]],
  log: [[-.47,-.16],[.34,-.16],[.46,-.04],[.43,.14],[-.46,.16],[-.54,.06],[-.54,-.06]],
  boat: [[-.58,.04],[-.37,.14],[.39,.14],[.6,-.03],[.28,.02],[.16,-.32],[-.07,-.41],[-.07,-.49],[-.13,-.49],[-.13,-.06],[-.37,-.06]],
  paper: [[-.32,-.37],[.27,-.36],[.32,.31],[.23,.39],[-.28,.37],[-.37,.26]],
  fan: [[0,.32],[-.42,.01],[-.49,-.13],[-.39,-.26],[-.21,-.37],[.05,-.42],[.29,-.36],[.45,-.23],[.49,-.07]],
  pot: [[-.27,-.36],[.27,-.36],[.17,-.21],[.34,-.07],[.39,.15],[.26,.34],[-.26,.34],[-.39,.15],[-.34,-.07],[-.17,-.21]],
  petal: [[0,.18],[-.23,-.03],[-.19,-.23],[-.03,-.27],[.06,-.16],[.19,-.28],[.29,-.14],[.24,-.02]]
};

export function object(ctx, p, cell, colors, opacity, kind, size = 1, turn = 0) {
  local(ctx, p, cell * size, opacity, c => {
    const gradient = c.createLinearGradient(0, -.5, 0, .35);
    gradient.addColorStop(0, colors[0]); gradient.addColorStop(.48, colors[1]); gradient.addColorStop(1, colors[2]);
    polygon(c, silhouettes[kind], gradient, colors[2], .035);
    if (kind === 'boat') {
      line(c, [[-.35,.05],[.28,.05],[.51,-.02]], colors[0], .023);
      line(c, [[-.1,-.39],[-.1,.03]], colors[2], .036);
    } else if (kind === 'paper') {
      for (let i = 0; i < 3; i++) line(c, [[-.18,-.19 + i*.17],[.18,-.19 + i*.17]], colors[2], .033);
    } else if (kind === 'shield') {
      line(c, [[-.19,-.24],[.19,-.24],[.16,.1],[0,.24],[-.16,.1],[-.19,-.24]], colors[0], .028);
      polygon(c, [[0,-.14],[.10,-.01],[0,.13],[-.10,-.01]], colors[2], colors[0], .025);
    } else if (kind === 'boulder') {
      polygon(c, [[-.32,-.07],[-.19,-.27],[.06,-.31],[.19,-.03],[-.08,.09]], colors[0] + '70');
      line(c, [[-.28,.1],[-.08,.09],[.19,-.03],[.32,.04]], colors[2], .024);
    } else if (kind === 'log') {
      c.beginPath(); c.ellipse(.34, 0, .115, .13, 0, 0, TAU);
      c.fillStyle = colors[0]; c.fill(); c.strokeStyle = colors[2]; c.lineWidth = .035; c.stroke();
      c.beginPath(); c.ellipse(.34, 0, .058, .075, 0, 0, TAU); c.stroke();
      line(c, [[-.43,.03],[.11,.02]], colors[2], .026);
    } else if (kind === 'fan') {
      for (const x of [-.34,-.17,0,.17,.34]) line(c, [[0,.22],[x,-.28 + Math.abs(x)*.24]], colors[2], .023);
    } else if (kind === 'pot') {
      line(c, [[-.21,-.07],[-.17,.17],[.02,.26],[.23,.17]], colors[0], .03);
    }
  }, turn);
}

export function waveCrest(ctx, p, cell, colors, opacity, turn, size = 1, height = .8, froth = 7) {
  local(ctx, p, cell * size, opacity, c => {
    const g = c.createLinearGradient(0, -height, 0, .47);
    g.addColorStop(0, colors[0]); g.addColorStop(.26, colors[1]); g.addColorStop(.83, colors[2] + 'e5'); g.addColorStop(1, colors[2] + '00');
    c.beginPath();
    c.moveTo(-.85,.39);
    c.bezierCurveTo(-.42,.13,-.55,-height,-.06,-height*.95);
    c.bezierCurveTo(.23,-height,.33,-height*.22,.79,-height*.54);
    c.quadraticCurveTo(.52,-.05,.86,.36); c.closePath();
    c.fillStyle = g; c.fill();
    c.beginPath();
    c.moveTo(-.44,.11); c.quadraticCurveTo(-.2,-height*.95,.06,-height*.76);
    c.quadraticCurveTo(.36,-height*.32,.70,-height*.48);
    c.strokeStyle = colors[0]; c.lineWidth = .032; c.stroke();
    for (let i = 0; i < froth; i++) {
      const x = pick(i + 23) * 1.35 - .6, y = -pick(i + 45) * height;
      c.beginPath(); c.ellipse(x, y, .018+pick(i+10)*.027, .017, 0, 0, TAU);
      c.fillStyle = colors[0] + 'd5'; c.fill();
    }
  }, turn);
}

export function firePlume(ctx, p, cell, colors, opacity, height = 1, tongues = 5, wind = .2) {
  local(ctx, p, cell, opacity, c => {
    for (let i = 0; i < tongues; i++) {
      const x = (i - (tongues - 1) / 2) * .145;
      const tall = height * (.54 + pick(i + 70) * .48);
      const g = c.createLinearGradient(0, -tall, 0, .12);
      g.addColorStop(0, colors[1] + '15'); g.addColorStop(.35, colors[1]);
      g.addColorStop(.8, colors[0]); g.addColorStop(1, colors[2] + '10');
      c.beginPath();
      c.moveTo(x - .19,.085);
      c.bezierCurveTo(x-.25,-tall*.46,x+wind*.25,-tall*.56,x+wind,-tall);
      c.bezierCurveTo(x+wind-.04,-tall*.55,x+wind+.2,-tall*.43,x+.18,.05);
      c.closePath(); c.fillStyle = g; c.fill();
    }
  });
}

export function beam(ctx, a, b, cell, colors, opacity, salt = 0, branches = 2) {
  if (!(opacity > 0)) return;
  const heading = angleTo(a, b);
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  const points = [[a.x,a.y]];
  for (let i = 1; i < 8; i++) {
    const p = rotated(a, distance * i / 8, (pick(i + salt) - .5) * cell * .62, heading);
    points.push([p.x,p.y]);
  }
  points.push([b.x,b.y]);
  ctx.save();
  ctx.globalAlpha *= opacity;
  line(ctx, points, colors[2] + '78', cell * .25);
  line(ctx, points, colors[1], cell * .079);
  line(ctx, points, colors[0], cell * .032);
  for (let i = 0; i < branches; i++) {
    const start = points[1 + i * 2], end = rotated({x:start[0],y:start[1]}, cell * .68, cell * (i % 2 === 0 ? -.59 : .56), heading);
    line(ctx, [start, [end.x - .09 * cell,end.y + .12 * cell], [end.x,end.y]], colors[1], cell * .025);
  }
  ctx.restore();
}

export function emblem(ctx, p, cell, colors, opacity, shape, size = 1, turn = 0) {
  local(ctx, p, cell * size, opacity, c => {
    const paths = {
      cross: [[[-.29,0],[.29,0]],[[0,-.29],[0,.29]]],
      knot: [[[-.32,-.30],[.32,.30],[.32,-.30],[-.32,.30],[-.32,-.30]]],
      lock: [[[-.26,0],[.26,0],[.26,.30],[-.26,.30],[-.26,0]],[[-.17,0],[-.17,-.21],[0,-.34],[.17,-.21],[.17,0]],[[0,.07],[0,.21]]],
      cracks: [[[-.6,-.1],[-.2,-.1],[-.29,-.42]], [[-.2,-.1],[.07,.07],[.08,.35]], [[.07,.07],[.26,-.19],[.59,-.19]]],
      gate: [[[-.33,.33],[-.33,-.28],[.33,-.28],[.33,.33]], [[-.44,-.22],[.44,-.22]], [[0,-.31],[0,.33]]],
      eye: [[[-.43,0],[-.24,-.19],[0,-.24],[.24,-.19],[.43,0],[.24,.19],[0,.24],[-.24,.19],[-.43,0]], [[0,-.12],[.11,0],[0,.12],[-.11,0],[0,-.12]]],
      music: [[[-.20,.25],[-.20,-.24],[.22,-.34],[.22,.14]], [[-.31,.31],[-.36,.22],[-.20,.17],[-.20,.27],[-.31,.31]], [[.11,.20],[.06,.11],[.22,.06],[.22,.16],[.11,.20]]],
      teeth: [[[-.45,.14],[-.3,-.15],[-.15,.15],[0,-.15],[.15,.15],[.3,-.15],[.45,.14]]],
      compass: [[[-.43,0],[0,-.10],[0,-.41],[.10,0],[.43,0],[0,.10],[0,.41],[-.10,0],[-.43,0]]]
    };
    for (const points of paths[shape]) {
      line(c, points, colors[2], .115);
      line(c, points, colors[0], .045);
    }
  }, turn);
}
