import { playBattleAttackSound, playBattleChargeSound, playBattleImpactSound, playOfficerDefeatSound, playOfficerLevelUpSound } from './InterfaceAudio.js?v=20261210-officer-level-up';
import { attackChoreography, attackPose, eliteAttackFigure, paintAttackFrames, prepareBattleAttackFrames } from './BattleAttackVfx.js?v=20261210-elite-white-blade';

export { prepareBattleAttackFrames };

// Paint short-lived effects over the viewport. The model commits the result;
// the replay applies it at contact so the bar and the number agree.
const casts = {
  charge: ['charge', 300], volley: ['volley', 350], arrows: ['arrows', 455],
  fire: ['fire', 360], rock: ['rock', 390], stone: ['rock', 390], flood: ['water', 415],
  bind: ['bind', 295], reinforce: ['help', 300], ward: ['ward', 320], change: ['weather', 360]
};
const skillShapes = {
  trample: 'charge', assault: 'charge', ambush: 'charge', logs: 'rock', struggle: 'charge',
  fireArrows: 'fire', ram: 'water', seal: 'bind', rumor: 'bind', blaze: 'fire', tsunami: 'water',
  trap: 'rock', surround: 'charge', torrent: 'water', reinforcements: 'help',
  onslaught: 'charge', deathmatch: 'charge', barrage: 'arrows', fireShip: 'fire',
  thunder: 'ward', tyranny: 'charge', breakFormation: 'charge',
  remedy: 'help', duel: 'charge', wildfire: 'fire', sweep: 'arrows', deception: 'bind',
  breakEnemy: 'charge', rout: 'charge', focus: 'bind', harmony: 'help', prayer: 'help'
};
const impactLabelDuration = 540;
const experienceDuration = 700;
const feedbackPause = 160;
const promotionDuration = 1150;
const retreatFade = 1300;
const rangedArms = new Set(['弓兵', '水军', '水兵', '玄兵']);
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const phase = (time, start, end) => clamp((time - start) / (end - start));
const easeOut = value => 1 - (1 - value) ** 3;
const mix = (from, to, progress) => from + (to - from) * progress;
const wave = (time, start, peak, end) =>
  Math.min(phase(time, start, peak), 1 - phase(time, peak, end));
const seed = i => {
  const value = Math.sin(i * 19.357 + 1.3) * 57317;
  return value - Math.floor(value);
};

function direction(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: dx / length, y: dy / length };
}

function focusIfNeeded(viewport, points, cell) {
  for (const [axis, prop, size] of [['x', 'scrollLeft', 'clientWidth'], ['y', 'scrollTop', 'clientHeight']]) {
    const coords = points.map(point => (point[axis] + .5) * cell);
    const min = Math.min(...coords);
    const max = Math.max(...coords);
    const length = viewport[size], margin = Math.min(cell * 1.4, length * .18);
    const current = viewport[prop];
    if (min < current + margin || max > current + length - margin) {
      const centre = max - min <= length - margin * 2 ? (min + max) / 2 : coords.at(-1);
      viewport[prop] = Math.max(0, centre - length / 2);
    }
  }
}

function stroke(ctx, points, color, width, opacity = 1) {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
  ctx.restore();
}

function oval(ctx, x, y, rx, ry, color, opacity, outline = false) {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (outline) { ctx.strokeStyle = color; ctx.lineWidth = 1.25; ctx.stroke(); }
  else { ctx.fillStyle = color; ctx.fill(); }
  ctx.restore();
}

function scatter(ctx, x, y, progress, count, color, size) {
  if (progress <= 0 || progress >= 1) return;
  for (let i = 0; i < count; i++) {
    const a = seed(i + 5) * Math.PI * 2;
    const r = size * (.21 + Math.abs(seed(i + 40)) * .52) * easeOut(progress);
    oval(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * .53, 1.1, .68, color, (1 - progress) * .77);
  }
}

function blade(ctx, point, heading, progress, cell) {
  const y = point.y - cell * .41, x = point.x + heading.x * progress * cell * .19;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(heading.y, heading.x));
  ctx.globalAlpha = (1 - progress) * .9;
  ctx.strokeStyle = '#ffe0a1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-cell * .40, cell * .22);
  ctx.quadraticCurveTo(0, -cell * .34, cell * .42, -cell * .22);
  ctx.stroke();
  ctx.restore();
  scatter(ctx, x, y, progress, 7, '#eac88b', cell);
}

function arrow(ctx, start, end, progress, lift, cell) {
  if (progress <= 0 || progress >= 1) return;
  const position = t => [mix(start.x, end.x, t), mix(start.y, end.y, t) - Math.sin(t * Math.PI) * lift];
  const tip = position(progress);
  const tail = position(Math.max(0, progress - .10));
  const d = direction({ x: tail[0], y: tail[1] }, { x: tip[0], y: tip[1] });
  const length = Math.max(3, cell * .16);
  stroke(ctx, [tail, tip], '#c39156', 2.05, .91);
  stroke(ctx, [[tip[0] - length * (d.x - .45 * d.y), tip[1] - length * (d.y + .45 * d.x)],
    tip, [tip[0] - length * (d.x + .45 * d.y), tip[1] - length * (d.y - .45 * d.x)]], '#ffecbe', 1.2);
}

function flames(ctx, {x, y}, progress, cell) {
  const opacity = Math.sin(progress * Math.PI);
  oval(ctx, x, y, cell * .47, cell * .18, '#e3894d', opacity * .42);
  for (let i = 0; i < 5; i++) {
    const px = x + (seed(i + 63) - .5) * cell * .54;
    const h = cell * (.17 + Math.abs(seed(i + 75)) * .35) * (1 - .35 * progress);
    ctx.save();
    ctx.globalAlpha = opacity * .78;
    ctx.fillStyle = i % 2 ? '#cf582f' : '#ef9c51';
    ctx.beginPath();
    ctx.moveTo(px - 3, y);
    ctx.bezierCurveTo(px - 5, y - h * .35, px + 4, y - h * .64, px + 1, y - h);
    ctx.bezierCurveTo(px + 9, y - h * .65, px + 7, y - 3, px + 5, y);
    ctx.fill();
    ctx.restore();
  }
  scatter(ctx, x, y - cell * .24, progress, 8, '#ffc480', cell);
}

function fallingRock(ctx, {x, y}, progress, cell) {
  const size = cell * .19;
  oval(ctx, x, y, size * (1 + progress * .38), size * .47, '#332922', .17 + progress * .24);
  ctx.save();
  ctx.translate(x + cell * .18 * (1 - progress), y - cell * 1.9 * (1 - progress ** 2));
  ctx.rotate(-.8 * (1 - progress));
  ctx.fillStyle = '#79614a';
  ctx.strokeStyle = '#554338';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-size, -size * .15);
  ctx.lineTo(-size * .42, -size * .84);
  ctx.lineTo(size * .66, -size * .62);
  ctx.lineTo(size, size * .20);
  ctx.lineTo(size * .23, size * .66);
  ctx.lineTo(-size * .72, size * .58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function water(ctx, {x, y}, d, progress, cell) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(Math.atan2(d.y,d.x));
  const alpha = Math.sin(progress * Math.PI);
  const sweep = (progress - .36) * cell * 1.34;
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = alpha * (1 - i * .18);
    ctx.strokeStyle = ['#96d4d1', '#e3ecd3', '#537c83'][i];
    ctx.lineWidth = 2.8 - i * .43;
    ctx.lineCap = 'round';
    const px = sweep + i * 4 - cell * .48, py = i * 4 - 4;
    ctx.beginPath();
    ctx.moveTo(px, py + 3);
    ctx.bezierCurveTo(px + 8, py - 7, px + 15, py + 8, px + cell * .78, py - 1);
    ctx.stroke();
  }
  ctx.restore();
}

function seal(ctx, point, shape, progress, cell) {
  const opacity = Math.sin(progress * Math.PI) * .9;
  const color = shape === 'bind' ? '#efcf9d' : shape === 'ward' ? '#deebd6' : '#b9ecd5';
  const radius = cell * (shape === 'bind' ? .55 - progress * .17 : .35 + progress * .22);
  oval(ctx, point.x, point.y, radius, cell * .18, color, opacity, true);
  oval(ctx, point.x, point.y, radius * .77, cell * .12, color, opacity * .6, true);
  for (let i = 0; i < 5; i++) {
    const px = point.x + (seed(i + 14) - .5) * radius, py = point.y - easeOut(progress) * cell * .7;
    if (shape !== 'bind') stroke(ctx, [[px,py + 3],[px + 1,py - 2]], color, 1.4, opacity);
  }
}

function paintCue(ctx, shape, source, target, affected, time, contact, cell, span) {
  const d = direction(source, target);
  const after = phase(time, contact, contact + 325);
  const incoming = phase(time, contact - 200, contact + 395);
  if (shape === 'ranged' || shape === 'volley') {
    const count = shape === 'volley' ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * cell * .17;
      arrow(ctx, { x: source.x, y: source.y - cell * .66 + offset },
        { x: target.x, y: target.y - cell * .48 + offset },
        phase(time, 100 + i * 25, contact - (count - 1 - i) * 26), cell * .38, cell);
    }
  }
  if (shape === 'arrows') {
    const landing = affected.length ? affected : [target];
    for (const [j, point] of landing.entries()) {
      const highlight = wave(time, contact - 200, contact - 65, contact + 20);
      oval(ctx, point.x, point.y, cell * .39, cell * .15, '#edc98d', highlight * .85, true);
      for (let i = 0; i < (j === 0 ? 6 : 3); i++) {
        const offset = (seed(i + j * 7 + 31) - .5) * cell * .56;
        arrow(ctx, { x: point.x - cell * .96 + offset, y: point.y - cell * 2.5 },
          { x: point.x + offset, y: point.y - cell * .25 },
          phase(time, contact - 205 + i * 16, contact - 65 + i * 13), 0, cell);
      }
    }
  }
  if (shape === 'rock' && time >= contact - 220 && time < contact)
    fallingRock(ctx, target, phase(time, contact - 220, contact), cell);
  if (shape === 'water' && incoming > 0 && incoming < 1) water(ctx, target, d, incoming, cell);
  if (['bind', 'help', 'ward'].includes(shape) && incoming > 0 && incoming < 1)
    seal(ctx, target, shape, incoming, cell);
  if (shape === 'fire') {
    const flame = phase(time, contact - 25, contact + 445);
    if (flame > 0 && flame < 1) flames(ctx, target, flame, cell);
  }
  if (shape === 'weather') {
    const opacity = wave(time, 60, contact, contact + 350);
    const x = mix(source.x - span.width * .28, source.x + span.width * .22, phase(time, 65, contact + 290));
    oval(ctx, x, source.y - cell * 1.4, Math.max(10, span.width * .28), cell * .68, '#516869', opacity * .15);
    if (incoming > 0 && incoming < 1) seal(ctx, source, 'ward', incoming, cell);
  }
  if (shape === 'charge' && time > 95 && time < contact + 65) {
    const rush = phase(time, 100, contact + 65);
    scatter(ctx, mix(source.x, target.x, rush * .73), mix(source.y, target.y, rush * .73), rush, 9, '#d9b582', cell);
  }
  if (after > 0 && after < 1) {
    if (shape === 'melee' || shape === 'charge') blade(ctx, target, d, after, cell);
    else if (!['weather','bind','help','ward','fire'].includes(shape)) {
      for (const point of affected)
        scatter(ctx, point.x, point.y - cell * .20, after, shape === 'rock' ? 11 : 5,
          shape === 'water' ? '#acdcd4' : '#ebcd93', cell);
    }
  }
}

function labelText(effect, entry) {
  if (effect.failed) return { text: '施计失败', tone: 'condition' };
  if (effect.type === 'city-recovery') return { text: '+' + (-entry.loss).toLocaleString('zh-CN') + '兵', tone: 'gain', centered: true };
  if (entry?.loss) {
    const sign = entry.loss < 0 ? '+' : '−';
    const tone = entry.loss < 0 ? 'gain' : entry.side === 'player' ? 'own-loss' : 'opposing-loss';
    return { text: sign + Math.abs(entry.loss).toLocaleString('zh-CN') + ' 兵', tone };
  }
  const text = entry?.status?.stone ? '石阵' : entry?.status?.bind ? '定身' :
    entry?.status?.confusion ? '混乱' : entry?.status?.silence ? '禁咒' : entry?.status?.ward ? '奇门' :
    effect.weather ? '天气 · ' + effect.weather : null;
  if (text) return { text, tone: 'condition' };
  return null;
}

function labelElement(frame, label, point) {
  const element = document.createElement('span');
  element.className = 'battle-effect-label ' + label.tone;
  element.textContent = label.text;
  element.setAttribute('aria-hidden', 'true');
  frame.append(element);
  const { width, height } = element.getBoundingClientRect();
  return { ...label, element, point, halfWidth: width / 2 + 4, halfHeight: height / 2 + 2 };
}

function moveLabels(labels, viewport, project, target, heading, time, contact, reduced, cell) {
  const taken = [];
  for (const {element, point, tone, centered, start = contact, duration = impactLabelDuration, halfWidth: w, halfHeight: h} of labels) {
    const promotion = tone === 'promotion';
    const progress = phase(time, start, start + duration);
    if (time < start || progress >= 1) { element.style.opacity = '0'; continue; }
    element.style.opacity = String(reduced ? 1 : clamp(Math.min(progress * 11, (1 - progress) * 5)));
    const p = project(point);
    const offsetX = centered ? 0 : (p.x < target.x ? -1 : heading.x < 0 ? -1 : 1) * cell * .38;
    const x = clamp(p.x + offsetX, w, Math.max(w, viewport.clientWidth - w));
    const base = p.y - cell * 1.18 - (reduced ? 0 : easeOut(progress) * (promotion ? 19 : 14));
    const positions = [0, -1, 1, -2, 2].map(step => clamp(base + step * h * 2, h, viewport.clientHeight - h));
    const y = positions.find(py => taken.every(other => Math.abs(other.x - x) >= w + other.w || Math.abs(other.y - py) >= h + other.h)) ?? positions[0];
    taken.push({x,y,w,h});
    element.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)';
  }
}

function paintPromotion(ctx, point, time, contact, cell) {
  if (time < contact) return;
  const progress = phase(time, contact, contact + 540);
  if (progress >= 1) return;
  const opacity = 1 - progress;
  const radius = cell * (.34 + .31 * easeOut(progress));
  oval(ctx, point.x, point.y, radius, radius * .34, '#ffd689', opacity * .83, true);
  oval(ctx, point.x, point.y, radius * .84, radius * .27, '#ffd689', opacity * .16);
  scatter(ctx, point.x, point.y - cell * (.20 + progress * .58), progress, 10, '#ffe5a2', cell);
}

function applyPoses(source, entries, heading, time, contact, shape, cell, ctx, project, pose) {
  const dash = shape === 'melee' || shape === 'charge';
  const travel = wave(time, contact - 142, contact, contact + 165);
  const windup = wave(time, 12, contact * .29, contact * .57);
  const distance = cell * (dash ? (shape === 'charge' ? .75 : .48) * easeOut(travel) : travel * .09);
  if (source?.figure && pose) {
    source.figure.style.setProperty('--battle-figure-motion', pose.transform);
  } else if (source?.figure) {
    const advance = distance - windup * cell * .12;
    source.figure.style.setProperty('--battle-figure-motion', 'translate(' + heading.x * advance + 'px,' + (heading.y * advance - distance * .10) + 'px)');
  }
  for (const entry of entries) {
    if (!entry.figure || (!(entry.loss > 0) && !entry.exit)) continue;
    const jolt = entry.loss > 0 ? wave(time, contact, contact + 39, contact + (pose ? 245 : 154)) : 0;
    const immediateExit = entry.exit && !entry.retreatLine;
    const retreat = immediateExit ? phase(time, contact + 145, contact + 535) : 0;
    const dead = entry.exit === 'death';
    const shift = cell * ((pose ? .34 : .18) * jolt + (dead ? .12 : .49) * easeOut(retreat));
    const x = heading.x * shift, y = heading.y * shift + cell * retreat * (dead ? .23 : .12);
    const turn = dead ? -50 * easeOut(retreat) : -5 * retreat + (pose ? heading.x * jolt * 12 : 0);
    entry.figure.style.setProperty('--battle-figure-motion', 'translate(' + x + 'px,' + y + 'px) rotate(' + turn + 'deg) scale(' + (1 - retreat * .17) + ')');
    if (pose) entry.figure.style.setProperty('--battle-impact-brightness', String(1 + .56 * wave(time, contact - 10, contact + 22, contact + 110)));
    if (immediateExit) {
      entry.logo.style.opacity = String(1 - easeOut(retreat) ** 1.5);
      const at = project(entry.to);
      scatter(ctx, at.x + x, at.y + y, retreat, dead ? 10 : 7, '#debe90', cell);
    }
  }
}

function fadeRetreatingOfficer({ tile, figure }, progress, heading, cell, reduced) {
  tile?.style.setProperty('--battle-retreat-opacity', String(1 - progress));
  if (!figure || reduced) return;
  const step = easeOut(progress);
  figure.style.setProperty('--battle-figure-motion',
    `translate(${heading.x * cell * .34 * step}px,${(heading.y * .22 + .18) * cell * step}px) rotate(${heading.x * 12 * step}deg)`);
  figure.style.filter = `saturate(${1 - .48 * progress})`;
}

function runTimeline(length, speed, draw) {
  return new Promise((resolve, reject) => {
    let handle = 0, first;
    const finish = error => {
      cancelAnimationFrame(handle);
      document.removeEventListener('visibilitychange', onVisibility);
      if (error) reject(error);
      else resolve();
    };
    const onVisibility = () => { if (document.hidden) finish(); };
    const tick = now => {
      first ??= now;
      const time = Math.min(length, (now - first) / speed);
      try { draw(time); } catch (error) { finish(error); return; }
      if (time < length) handle = requestAnimationFrame(tick);
      else finish();
    };
    document.addEventListener('visibilitychange', onVisibility);
    handle = requestAnimationFrame(tick);
  });
}

export async function playBattleCue({ grid, viewport, effect, impacts, quick, onImpact, onExperience, onPromotion, onRetreatLine }) {
  if (!grid || !viewport || document.hidden) {
    onImpact();
    onExperience?.();
    onPromotion?.();
    return;
  }
  const frame = viewport.parentElement;
  const cell = grid.querySelector('.tile')?.getBoundingClientRect().width || 32;
  const tileAt = point => grid.querySelector('[data-x="' + point.x + '"][data-y="' + point.y + '"]');
  const locate = tile => ({ logo: tile?.querySelector('.battle-unit-logo'), figure: tile?.querySelector('.battle-figure') });
  const entries = impacts.map(data => {
    const tile = tileAt(data.to);
    return { ...data, tile, ...locate(tile) };
  });
  const retreats = entries.filter(entry => entry.retreatLine);
  const sourceTile = tileAt(effect.from);
  const source = retreats.some(entry => entry.tile === sourceTile) ? null : locate(sourceTile);
  const project = point => ({
    x: (point.x + .5) * cell - viewport.scrollLeft,
    y: (point.y + .78) * cell - viewport.scrollTop
  });
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cityRecovery = effect.type === 'city-recovery';
  const counter = effect.kind === 'counter';
  const onWater = sourceTile?.classList.contains('terrain-river') || entries.some(entry => entry.tile?.classList.contains('terrain-river'));
  const attack = attackChoreography(effect, onWater);
  const attackFigure = attack?.shape === 'halberd' && eliteAttackFigure(source?.figure?.dataset.figureSheet);
  const normal = rangedArms.has(effect.armsType) ? ['ranged', counter ? 265 : 325] : ['melee', counter ? 175 : 225];
  const timing = cityRecovery ? ['help', 0] : casts[effect.skillId] || (skillShapes[effect.skillId] ? [skillShapes[effect.skillId], 360] : normal);
  const [shape, defaultContact] = timing;
  const contact = reduced ? 0 : attack?.contact ?? defaultContact;
  const promotion = effect.promotion;
  const experience = effect.experience?.gained;
  const speed = quick ? (promotion ? .78 : .56) : 1;
  let nextRetreatStart = contact + impactLabelDuration + feedbackPause / speed;
  const departures = retreats.map(entry => {
    const start = nextRetreatStart;
    const lineDuration = clamp(900 + Array.from(entry.retreatLine).length * 95, 1650, 2900);
    const fadeStart = start + lineDuration / speed;
    const end = fadeStart + retreatFade / speed;
    nextRetreatStart = end + feedbackPause / speed;
    return { entry, start, fadeStart, end, soundPlayed: false };
  });
  const experienceStart = nextRetreatStart;
  const experienceEnd = experience ? experienceStart + Math.max(experienceDuration, 470 / speed) : experienceStart;
  const promotionStart = experienceEnd + feedbackPause / speed;
  const promotionTime = promotionDuration / speed;
  focusIfNeeded(viewport, [effect.from, effect.to], cell);
  const labels = entries.map(entry => {
    const label = labelText(effect, entry);
    return label ? labelElement(frame, label, entry.to) : null;
  }).filter(Boolean);
  if (!entries.length) {
    const label = labelText(effect);
    if (label) labels.push(labelElement(frame, label, effect.from));
  }
  if (experience) labels.unshift(labelElement(frame, {
    text: '获得经验：' + experience.toLocaleString('zh-CN'), tone: 'experience', centered: true,
    start: experienceStart, duration: experienceEnd - experienceStart
  }, effect.from));
  if (promotion) labels.unshift(labelElement(frame, {
    text: '升至 LV.' + promotion.level, tone: 'promotion', centered: true,
    start: promotionStart, duration: promotionTime
  }, effect.from));
  const canvas = document.createElement('canvas');
  canvas.className = 'battle-effect-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!reduced && ctx) frame.append(canvas);
  const span = { width: viewport.clientWidth, height: viewport.clientHeight };
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(span.width * ratio));
  canvas.height = Math.max(1, Math.round(span.height * ratio));
  ctx?.scale(ratio, ratio);

  let applied = false;
  let experienceApplied = false;
  let promotionApplied = false;
  let releasePlayed = false;
  let chargePlayed = false;
  let speaking = null;
  let departureIndex = 0;
  const chargeAt = attack?.shape === 'mystic' ? 13 : 10;
  const hasChargeCue = attack?.shape === 'mystic' || attack?.shape === 'halberd';
  const facing = source?.logo?.dataset.facing === 'left' ? -1 : 1;
  const playRelease = () => {
    if (!attack || releasePlayed) return;
    releasePlayed = true;
    playBattleAttackSound(effect.armsType, .05, speed, { shape: attack.shape, flightTime: attack.contact - attack.release });
  };
  const apply = () => {
    if (applied) return;
    applied = true;
    if (attack) {
      playBattleImpactSound(attack.shape, {
        armsType: effect.armsType, lethal: effect.loss > 0 && effect.after === 0, reduced, shortBlade: attack.shortBlade
      });
    } else if (effect.type === 'hit') playBattleAttackSound(effect.armsType);
    for (const entry of entries)
      if (entry.loss || entry.exit) entry.tile?.classList.add('battle-hit-impact');
    onImpact();
  };
  const applyExperience = () => {
    if (!experience || experienceApplied) return;
    experienceApplied = true;
    onExperience?.();
  };
  const applyPromotion = () => {
    if (!promotion || promotionApplied) return false;
    promotionApplied = true;
    onPromotion?.();
    return true;
  };
  try {
    const normalTail = reduced ? 560 : Math.max(attack?.tail ?? 550, entries.some(entry => entry.exit) ? 690 : 550);
    const feedbackEnd = promotion ? promotionStart + promotionTime + feedbackPause / speed
      : experience ? experienceEnd : departures.length ? nextRetreatStart : contact;
    await runTimeline(Math.max(contact + normalTail, feedbackEnd), speed, time => {
      if (hasChargeCue && !reduced && !chargePlayed && time >= chargeAt && time < attack.release) {
        chargePlayed = true;
        playBattleChargeSound(attack.shape, (attack.release - time) * speed);
      }
      if (attack && !reduced && time >= attack.release) playRelease();
      if (time >= contact) apply();
      if (time >= experienceStart) {
        if (!experienceApplied && experience && departures.length) focusIfNeeded(viewport, [effect.from], cell);
        applyExperience();
      }
      if (time >= promotionStart && applyPromotion()) playOfficerLevelUpSound();
      const from = project(effect.from), to = project(effect.to);
      const heading = direction(from, to);
      if (!reduced && ctx) {
        ctx.clearRect(0, 0, span.width, span.height);
        const pose = attack && attackPose(attack, time, cell, heading, facing);
        const showEliteWeapon = Boolean(attackFigure && time < attack.weaponEnd);
        const painted = attack && paintAttackFrames(ctx, attack, from, to, heading, pose, time, cell, facing, showEliteWeapon);
        if (painted && showEliteWeapon) {
          source.figure.style.setProperty('--battle-attack-figure', `url("${attackFigure}")`);
        } else if (attackFigure) {
          source.figure.style.removeProperty('--battle-attack-figure');
        }
        if (!painted && !effect.failed) paintCue(ctx, shape, from, to, entries.map(entry => project(entry.to)), time, contact, cell, span);
        source?.figure?.classList.toggle('battle-bow-draw', painted && attack.shape === 'bow' && time < attack.release + 160);
        if (!cityRecovery) applyPoses(source, entries, heading, time, contact, shape, cell, ctx, project, pose);
        if (promotion) paintPromotion(ctx, from, time, promotionStart, cell);
      } else if (reduced && time >= contact + 390) {
        for (const entry of entries) if (entry.exit && !entry.retreatLine && entry.logo) entry.logo.style.opacity = '0';
      }
      while (departureIndex < departures.length && time >= departures[departureIndex].end) {
        const { entry } = departures[departureIndex++];
        fadeRetreatingOfficer(entry, 1, direction(from, project(entry.to)), cell, reduced);
      }
      const departure = departures[departureIndex];
      const nextSpeaker = departure && time >= departure.start && time < departure.fadeStart ? departure.entry : null;
      if (nextSpeaker !== speaking) {
        speaking = nextSpeaker;
        if (speaking) focusIfNeeded(viewport, [speaking.to], cell);
        onRetreatLine?.(speaking);
      }
      if (departure && time >= departure.fadeStart) {
        const { entry, fadeStart, end } = departure;
        if (!departure.soundPlayed) {
          departure.soundPlayed = true;
          playOfficerDefeatSound();
        }
        const progress = reduced ? 1 : phase(time, fadeStart, end);
        fadeRetreatingOfficer(entry, progress, direction(from, project(entry.to)), cell, reduced);
      }
      moveLabels(labels, viewport, project, to, heading, time, contact, reduced, cell);
    });
  } finally {
    try {
      apply();
      applyExperience();
      applyPromotion();
    }
    finally {
      if (speaking) onRetreatLine?.(null);
      source?.figure?.classList.remove('battle-bow-draw');
      source?.figure?.style.removeProperty('--battle-attack-figure');
      source?.figure?.style.removeProperty('--battle-figure-motion');
      for (const entry of entries) {
        entry.tile?.classList.remove('battle-hit-impact');
        if (entry.logo) entry.logo.style.opacity = '';
        entry.figure?.style.removeProperty('--battle-figure-motion');
        entry.figure?.style.removeProperty('--battle-impact-brightness');
        if (entry.retreatLine) {
          entry.tile?.style.setProperty('--battle-retreat-opacity', '0');
          entry.figure?.style.removeProperty('filter');
        }
      }
      for (const {element} of labels) element.remove();
      canvas.remove();
    }
  }
}
