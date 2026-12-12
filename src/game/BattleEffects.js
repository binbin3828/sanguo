import { playBattleAttackSound, playBattleChargeSound, playBattleImpactSound, playBattleSkillSound, battleSkillSoundRatio, playOfficerDefeatSound, playOfficerLevelUpSound } from './InterfaceAudio.js?v=20261211-skill-wagang-heal';
import { attackChoreography, attackPose, eliteAttackFigure, paintAttackFrames, prepareBattleAttackFrames } from './BattleAttackVfx.js?v=20261210-elite-white-blade';

import { battleSkillCue, paintSkillCue } from './BattleSkillVfx.js';
import { battleStatusNames } from './BattleStatusArt.js';
import { decorateImpact } from '../jade/battle/impact.js';

export { prepareBattleAttackFrames };

// Paint short-lived effects over the viewport. The model commits the result;
// the replay applies it at contact so the bar and the number agree.
const impactLabelDuration = 540;
const reconLabelDuration = 2300;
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
  if (viewport.jadeLayer) return viewport.jadeLayer.cameraForCue.focus(points);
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

function paintBasicCue(ctx, shape, source, target, time, contact, cell) {
  const directionToTarget = direction(source, target);
  const after = phase(time, contact, contact + 325);
  if (shape === 'ranged') {
    arrow(ctx, { x: source.x, y: source.y - cell * .66 }, { x: target.x, y: target.y - cell * .48 },
      phase(time, 100, contact), cell * .38, cell);
  }
  if (shape === 'melee' && after > 0 && after < 1) blade(ctx, target, directionToTarget, after, cell);
  if (shape === 'help') {
    const lift = phase(time, contact, contact + 390);
    const opacity = Math.sin(Math.PI * lift);
    oval(ctx, target.x, target.y, cell * (.35 + lift * .23), cell * .18, '#deebd6', opacity, true);
    scatter(ctx, target.x, target.y - lift * cell * .64, lift, 10, '#deebd6', cell);
  }
}

function feedbackLabels(effect, entries, frame, speed) {
  const label = (text, point, tone = 'condition') => labelElement(frame, { text, tone, centered: true }, point);
  if (effect.failed) return [label('施计失败', effect.from)];
  const labels = [];
  for (const entry of entries) {
    if (entry.loss) {
      const sign = entry.loss < 0 ? '+' : '−';
      const tone = entry.loss < 0 ? 'gain' : entry.side === 'player' ? 'own-loss' : 'opposing-loss';
      labels.push(label(sign + Math.abs(entry.loss).toLocaleString('zh-CN') + ' 兵', entry.to, tone));
    }
    const conditions = effect.type === 'cast' ? battleStatusNames(entry.status) : [];
    if (entry.cleared?.length) {
      const keys = Object.fromEntries(entry.cleared.map(status => [status, true]));
      conditions.push(battleStatusNames(keys).join('、') + '解除');
    }
    for (const condition of conditions) labels.push(label(condition, entry.to));
    if (effect.type === 'cast' && !entry.loss && !conditions.length) labels.push(label('兵力未变', entry.to));
  }
  if (effect.supplies) labels.push(label('−' + effect.supplies.loss.toLocaleString('zh-CN') + ' 粮', effect.to, 'supply'));
  if (effect.weather) labels.push(label('天气 · ' + effect.weather, effect.from));
  if (effect.recon) {
    const side = effect.recon.side === 'enemy' ? '敌军' : '我军';
    labels.push(labelElement(frame, {
      text: side + '剩余粮草 ' + effect.recon.amount.toLocaleString('zh-CN'),
      tone: 'supply', centered: true, duration: reconLabelDuration / speed
    }, effect.from));
  }
  return labels;
}

function labelElement(frame, label, point) {
  const element = document.createElement('span');
  element.className = 'battle-effect-label ' + label.tone;
  element.textContent = label.text;
  if (frame.querySelector('.jade-viewport')) {
    // A dry ink edge keeps large figures legible against foam, snow and fire.
    const ink = {
      'own-loss':['#732b16','#fff0de'], 'opposing-loss':['#173248','#ffe9aa'],
      'gain':['#155448','#ebffd6'], 'promotion':['#81430d','#ffef9b']
    }[label.tone] || ['#26332e','#fff4d6'];
    Object.assign(element.style, {
      background: 'linear-gradient(96deg,transparent,' + ink[0] + 'ee 8% 92%,transparent)',
      padding: '3px 12px', color: ink[1], webkitTextStroke: '0', textShadow:'0 1px 2px #160d08',
      clipPath:'polygon(1% 11%,55% 0,99% 7%,96% 39%,100% 83%,82% 91%,3% 100%,6% 67%)'
    });
  }
  element.setAttribute('aria-hidden', 'true');
  frame.append(element);
  const { width, height } = element.getBoundingClientRect();
  return { ...label, element, point, halfWidth: width / 2 + 4, halfHeight: height / 2 + 2 };
}

function showSkillTitle(frame, effect, cue) {
  if (!effect.skillName || !cue) return null;
  const title = document.createElement('span');
  title.className = 'battle-skill-title';
  title.setAttribute('aria-hidden', 'true');
  title.style.setProperty('--skill-bright', cue.palette[0]);
  title.style.setProperty('--skill-edge', cue.palette[1]);
  title.textContent = effect.skillName;
  frame.append(title);
  return title;
}

function moveLabels(labels, viewport, project, target, heading, time, contact, reduced, cell) {
  const taken = [];
  const width = viewport.clientWidth, height = viewport.clientHeight;
  for (const {element, point, tone, centered, start = contact, duration = impactLabelDuration, halfWidth: w, halfHeight: h} of labels) {
    const promotion = tone === 'promotion';
    const progress = phase(time, start, start + duration);
    if (time < start || progress >= 1) { element.style.opacity = '0'; continue; }
    element.style.opacity = String(reduced ? 1 : clamp(Math.min(.58 + progress * 8, (1 - progress) * 7)));
    const p = project(point);
    if (p.x < -cell / 2 || p.x > width + cell / 2 || p.y < -cell || p.y > height + cell) {
      element.style.opacity = '0';
      continue;
    }
    const offsetX = centered ? 0 : (p.x < target.x ? -1 : heading.x < 0 ? -1 : 1) * cell * .38;
    const x = clamp(p.x + offsetX, w, Math.max(w, width - w));
    const base = p.y - cell * 1.18 - (reduced ? 0 : easeOut(progress) * (promotion ? 19 : 14));
    const positions = [0, -1, 1, -2, 2, -3, 3, -4, 4].map(step => clamp(base + step * (h * 2 + 1), h, height - h));
    const y = positions.find(py => taken.every(other => Math.abs(other.x - x) >= w + other.w || Math.abs(other.y - py) >= h + other.h)) ?? positions[0];
    taken.push({x,y,w,h});
    const pop = reduced || !tone.endsWith('loss') ? 1 : 1 + .095 * Math.sin(Math.PI * clamp(progress * 4));
    element.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + pop + ')';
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
  const camera = viewport.jadeLayer?.cameraForCue;
  let cell = camera?.cell || grid.querySelector('.tile')?.getBoundingClientRect().width || 32;
  const tileAt = point => grid.querySelector('[data-x="' + point.x + '"][data-y="' + point.y + '"]');
  const locate = tile => ({ logo: tile?.querySelector('.battle-unit-logo'), figure: tile?.querySelector('.battle-figure') });
  const entries = impacts.map(data => {
    const tile = tileAt(data.to);
    return { ...data, tile, ...locate(tile) };
  });
  const retreats = entries.filter(entry => entry.retreatLine);
  const sourceTile = tileAt(effect.from);
  const source = effect.type === 'status' || retreats.some(entry => entry.tile === sourceTile) ? null : locate(sourceTile);
  const project = point => camera ? camera.project(point) : ({
    x: (point.x + .5) * cell - viewport.scrollLeft,
    y: (point.y + .78) * cell - viewport.scrollTop
  });
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cityRecovery = effect.type === 'city-recovery';
  const counter = effect.kind === 'counter';
  const waterAt = tile => tile?.classList.contains('terrain-river') || tile?.classList.contains('terrain-ford');
  const onWater = waterAt(sourceTile) || entries.some(entry => waterAt(entry.tile));
  const attack = attackChoreography(effect, onWater);
  const attackFigure = attack?.shape === 'halberd' && eliteAttackFigure(source?.figure?.dataset.figureSheet);
  const normal = rangedArms.has(effect.armsType) ? ['ranged', counter ? 265 : 325] : ['melee', counter ? 175 : 225];
  const cue = battleSkillCue(effect);
  const audioId = effect.type === 'status' ? effect.pulse === 'stone' ? 'stoneTick' : 'statusRelease' : effect.skillId;
  const impactAudioId = audioId === 'change' && effect.weather ? 'weather-' + effect.weather : audioId;
  const [shape, defaultContact] = cue ? [cue.sound === 'hoof' ? 'charge' : 'cast', cue.windup] : cityRecovery ? ['help', 0] : normal;
  const contact = reduced ? 0 : attack?.contact ?? defaultContact;
  const promotion = effect.promotion;
  const experience = effect.experience?.gained;
  const speed = quick ? (promotion ? .78 : cue ? .49 : .56) : 1;
  let nextRetreatStart = contact + impactLabelDuration + feedbackPause / speed;
  const departures = retreats.map(entry => {
    const start = nextRetreatStart;
    // Leave time to recognise the speaker and read the line even during auto-play.
    const lineDuration = clamp(1000 + Array.from(entry.retreatLine).length * 115, 2300, 4200);
    const fadeStart = start + lineDuration / speed;
    const end = fadeStart + retreatFade / speed;
    nextRetreatStart = end + feedbackPause / speed;
    return { entry, start, fadeStart, end, soundPlayed: false };
  });
  const experienceStart = cue && !departures.length ? contact + 260 : nextRetreatStart;
  const experienceEnd = experience ? experienceStart + (cue && !departures.length ? 540 : Math.max(experienceDuration, 470 / speed)) : experienceStart;
  const promotionStart = experienceEnd + feedbackPause / speed;
  const promotionTime = promotionDuration / speed;
  const focus = [effect.from, ...entries.map(entry => entry.to), effect.to];
  focusIfNeeded(viewport, focus, cell);
  if (camera) cell = camera.cell;
  const labels = feedbackLabels(effect, entries, frame, speed);
  const skillTitle = showSkillTitle(frame, effect, cue);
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
  const sizeEffects = () => {
    span.width = viewport.clientWidth;
    span.height = viewport.clientHeight;
    const ratio = Math.min(3, window.devicePixelRatio || 1, Math.sqrt(3600000 / Math.max(1, span.width * span.height)));
    canvas.width = Math.max(1, Math.round(span.width * ratio));
    canvas.height = Math.max(1, Math.round(span.height * ratio));
    ctx?.scale(ratio, ratio);
  };
  sizeEffects();

  let applied = false;
  let experienceApplied = false;
  let promotionApplied = false;
  let releasePlayed = false;
  let chargePlayed = false;
  let skillReleasePlayed = false;
  let speaking = null;
  let departureIndex = 0;
  const chargeAt = attack?.shape === 'mystic' ? 13 : 10;
  const hasChargeCue = attack?.shape === 'mystic' || attack?.shape === 'halberd';
  const facing = (camera && Math.sign(project(effect.to).x - project(effect.from).x))
    || (source?.logo?.dataset.facing === 'left' ? -1 : 1);
  const playRelease = () => {
    if (!attack || releasePlayed) return;
    releasePlayed = true;
    playBattleAttackSound(effect.armsType, .05, speed, { shape: attack.shape, flightTime: attack.contact - attack.release });
  };
  const apply = () => {
    if (applied) return;
    applied = true;
    if (skillTitle) skillTitle.dataset.resolved = effect.failed ? 'faded' : 'contact';
    if (attack) {
      playBattleImpactSound(attack.shape, {
        armsType: effect.armsType, lethal: effect.loss > 0 && effect.after === 0, reduced, shortBlade: attack.shortBlade
      });
    } else if (cue) playBattleSkillSound(impactAudioId, 'impact', speed, effect.failed);
    else if (effect.type === 'hit') playBattleAttackSound(effect.armsType);
    for (const entry of entries)
      if (entry.loss || entry.exit) entry.tile?.classList.add('battle-hit-impact');
    onImpact();
    camera?.impact();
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
    const normalTail = reduced ? 560 : Math.max(attack?.tail ?? cue?.tail ?? 550, entries.some(entry => entry.exit) ? 690 : impactLabelDuration);
    const feedbackEnd = promotion ? promotionStart + promotionTime + feedbackPause / speed
      : experience ? experienceEnd : departures.length ? nextRetreatStart : contact;
    const labelEnd = Math.max(contact, ...labels.map(({ start = contact, duration = impactLabelDuration }) => start + duration));
    await runTimeline(Math.max(contact + normalTail, feedbackEnd, labelEnd), speed, time => {
      if (span.width !== viewport.clientWidth || span.height !== viewport.clientHeight) {
        sizeEffects();
        if (camera) { camera.focus(focus); cell = camera.cell; }
      }
      if (hasChargeCue && !reduced && !chargePlayed && time >= chargeAt && time < attack.release) {
        chargePlayed = true;
        playBattleChargeSound(attack.shape, (attack.release - time) * speed);
      }
      if (attack && !reduced && time >= attack.release) playRelease();
      if (cue && !reduced && !skillReleasePlayed && time >= contact * battleSkillSoundRatio(audioId)) {
        skillReleasePlayed = true;
        playBattleSkillSound(audioId, 'release', speed);
      }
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
        const hits = entries.map(entry => project(entry.to));
        if (camera) decorateImpact(ctx, { attack, cue, from, to, hits, cell, time, contact,
          failed: effect.failed, scout: !!(effect.recon || effect.weather) });
        // A foreshortened lane may leave less than one cell between figures.
        // Shorten the lunge while keeping the tip, impact and timing on target.
        const melee = attack && (attack.shape === 'lance' || attack.shape === 'sword' || attack.shape === 'halberd');
        const travelCell = camera && melee
          ? clamp(Math.hypot(to.x - from.x, to.y - from.y) - cell * .55, cell * .39, cell * .71)
          : cell;
        const pose = attack && attackPose(attack, time, travelCell, heading, facing);
        const showEliteWeapon = Boolean(attackFigure && time < attack.weaponEnd);
        const painted = attack && paintAttackFrames(ctx, attack, from, to, heading, pose, time, cell, facing, showEliteWeapon);
        if (painted && showEliteWeapon) {
          source.figure.style.setProperty('--battle-attack-figure', `url("${attackFigure}")`);
        } else if (attackFigure) {
          source.figure.style.removeProperty('--battle-attack-figure');
        }
        if (cue) {
          paintSkillCue(ctx, cue, from, to, hits, cell, time, contact,
            cue.tail, effect.failed, effect.origins?.map(project), effect.weather);
        } else if (!painted) paintBasicCue(ctx, shape, from, to, time, contact, cell);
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
        onRetreatLine?.(speaking, speaking ? (departure.fadeStart - time) * speed : 0);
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
      camera?.pose(true, effect);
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
      skillTitle?.remove();
      canvas.remove();
      camera?.pose(false);
    }
  }
}
