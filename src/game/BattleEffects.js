import { playBattleAttackSound, playBattleChargeSound, playBattleImpactSound, playBattleSkillSound, battleSkillSoundRatio, playOfficerDefeatSound, playOfficerLevelUpSound } from './InterfaceAudio.js?v=20261213-shanhe';
import { portraitStyle } from '../jade/art.js';
import { officerLevel } from '../jade/officerLevel.js';
import { attackChoreography, attackPose, paintAttackFrames } from './BattleAttackVfx.js';

import { battleSkillCue, paintSkillCue } from './BattleSkillVfx.js';
import { battleStatusNames } from './BattleStatusArt.js';
import { playbackClock, retreatReadingTime } from './Presentation.js';
import { cameraKick, cueClock, effectSurface, impactPower } from '../jade/battle/impact.js';
import { waterImpact } from '../jade/battle/water.js';

// Paint short-lived effects over the viewport. The model commits the result;
// the replay applies it at contact so the bar and the number agree.
const impactLabelDuration = 538;
const reconLabelDuration = 2300;
const experienceDuration = 468;
const feedbackPause = 94;
const promotionDuration = 960;
const retreatFade = 620;
const lossPop = .17;
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const phase = (time, start, end) => clamp((time - start) / (end - start));
const easeOut = value => 1 - (1 - value) ** 3;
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

function paintRecovery(ctx, target, time, contact, cell) {
  const lift = phase(time, contact, contact + 390);
  const opacity = Math.sin(Math.PI * lift);
  oval(ctx, target.x, target.y, cell * (.35 + lift * .23), cell * .18, '#deebd6', opacity, true);
  scatter(ctx, target.x, target.y - lift * cell * .64, lift, 10, '#deebd6', cell);
}

function feedbackLabels(effect, entries, frame, readingScale) {
  const label = (text, point, tone = 'condition') => labelElement(frame, { text, tone }, point);
  if (effect.failed) return [label(effect.spentField?'鹰视反制 · 阵破':'施计失败', effect.from)];
  if (effect.field) {
    const labels={hawkWatch:'反制待发',tenVictories:effect.field.charges===3?'破绽 · 三次':'破绽 · 两次',weiBanner:'魏武 · 攻防',riverWall:'江东 · 固守',eightGates:'八阵 · 困敌'};
    return [label(labels[effect.field.id],effect.to)];
  }
  const labels = [];
  for (const entry of entries) {
    if (entry.loss) {
      const sign = entry.loss < 0 ? '+' : '−';
      const tone = entry.loss < 0 ? 'gain' : entry.side === 'player' ? 'own-loss' : 'opposing-loss';
      labels.push(label(sign + Math.abs(entry.loss).toLocaleString('zh-CN') + ' 兵', entry.to, tone));
    }
    // A replay snapshot also holds older conditions, e.g. a lingering roar.
    const conditions = entry.condition ? battleStatusNames({[entry.condition]:true}) : [];
    if (entry.cleared?.length) {
      const keys = Object.fromEntries(entry.cleared.map(status => [status, true]));
      conditions.push(battleStatusNames(keys).join('、') + '解除');
    }
    for (const condition of conditions) labels.push(label(condition, entry.to));
    if (entry.mpChange) labels.push(label((entry.mpChange>0?'+':'−')+Math.abs(entry.mpChange)+' 计谋点',entry.to,entry.mpChange>0?'gain':'condition'));
    else if (effect.type === 'cast' && !entry.loss && !conditions.length && !effect.supplies) labels.push(label('兵力未变', entry.to));
  }
  if (effect.supplies?.gain) labels.push(label('+' + effect.supplies.gain + ' 粮',effect.to,'gain'));
  else if (effect.supplies) labels.push(label('−' + effect.supplies.loss.toLocaleString('zh-CN') + ' 粮', effect.to, 'supply'));
  if (effect.weather) labels.push(label('天气 · ' + effect.weather, effect.from));
  if (effect.recon) {
    const side = effect.recon.side === 'enemy' ? '敌军' : '我军';
    labels.push(labelElement(frame, {
      text: side + '剩余粮草 ' + effect.recon.amount.toLocaleString('zh-CN'),
      tone: 'supply', duration: reconLabelDuration * readingScale
    }, effect.from));
  }
  return labels;
}

function labelElement(frame, label, point) {
  const element = document.createElement('span');
  element.className = 'battle-effect-label ' + label.tone;
  element.textContent = label.text;
  if (label.tone === 'promotion') element.insertAdjacentHTML('beforeend', officerLevel(label.level));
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
  return { ...label, element, point };
}

function showSkillTitle(frame, effect, cue) {
  if (!effect.skillName || !cue) return null;
  const title = document.createElement('span');
  title.className = 'battle-skill-title';
  title.setAttribute('aria-hidden', 'true');
  title.style.setProperty('--skill-bright', cue.palette[0]);
  title.style.setProperty('--skill-edge', cue.palette[1]);
  title.textContent = effect.skillName;
  if(effect.artId && effect.hero){
    title.classList.add('ft-signature');
    const seal=document.createElement('i'), credit=document.createElement('small');
    seal.style.cssText=portraitStyle(effect.hero);
    if(!seal.style.backgroundImage)seal.textContent=effect.hero[0];
    credit.textContent=effect.hero+(effect.awakening?' · 觉醒':' · 绝技');
    title.prepend(seal,credit);
  }
  frame.append(title);
  return title;
}

// Give the high crests and rising columns room to read. The labels stay above
// the action and take priority over experience when several targets overlap.
const clearance = { tsunami:2.34, torrent:1.66, blaze:2.22, wildfire:1.91, fireShip:1.98, fire:1.53,
  flood:1.4, prayer:1.93, change:2.05, recon:1.7, reinforce:1.7, reinforcements:1.95 };

function moveLabels(labels, span, project, time, contact, reduced, cell, heightInCells) {
  const taken = [...span.exclusions];
  const {width, height} = span;
  for (const label of labels) {
    const {element, point, tone, start = contact, duration = impactLabelDuration, halfWidth: w, halfHeight: h} = label;
    const promotion = tone === 'promotion';
    const progress = phase(time, start, start + duration);
    if (time < start || progress >= 1) { element.style.opacity = '0'; continue; }
    element.style.opacity = String(reduced ? 1 : clamp(Math.min(.58 + progress * 8, (1 - progress) * 7)));
    const p = project(point);
    if (p.x < -cell / 2 || p.x > width + cell / 2 || p.y < -cell || p.y > height + cell) {
      element.style.opacity = '0';
      continue;
    }
    const travel = reduced ? 0 : promotion ? 19 : 14;
    // Each label keeps its place when a neighbour fades. A change of camera
    // or viewport invalidates the whole placement, including reserved controls.
    let slot = label.slot;
    if (!slot || slot.controls !== span.exclusions || slot.px !== p.x || slot.py !== p.y) {
      const base = p.y - cell * (promotion || tone === 'experience' ? 1.19 : heightInCells);
      const anchor = clamp(base, h + travel, height - h);
      let x = clamp(p.x, w, width - w), y = anchor;
      place: for (const offset of [0, -.74, .74, -1.6, 1.6, -2.4, 2.4]) {
        const px=clamp(p.x+offset*w,w,width-w);
        for(const step of [0,-1,1,-2,2,-3,3,-4,4]){
          const py=clamp(anchor+step*(2*h+3),h+travel,height-h);
          // Labels that rise together retain their separation. Other labels
          // and controls must stay clear for the whole vertical sweep.
          if(taken.every(b=>Math.abs(b.x-px)>=w+b.w ||
            (start===b.start && duration===b.duration
              ? Math.abs(b.y-py)>=h+b.h
              : py-travel-h>=b.y+b.h || py+h<=b.y-b.travel-b.h))){
            x=px; y=py; break place;
          }
        }
      }
      slot=label.slot={x,y,w,h,travel,start,duration,px:p.x,py:p.y,controls:span.exclusions};
    }
    taken.push(slot);
    const y = slot.y - easeOut(progress) * travel;
    const pop = reduced || !tone.endsWith('loss') ? 1 : 1 + lossPop * Math.sin(Math.PI * clamp(progress * 4.5));
    element.style.transform = 'translate(' + slot.x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + pop + ')';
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

function applyPoses(source, entries, heading, time, contact, shape, cell, ctx, project, pose, power, origin) {
  const travel = wave(time, contact - 142, contact, contact + 165);
  const windup = wave(time, 12, contact * .29, contact * .57);
  const distance = cell * (shape === 'charge' ? .75 * easeOut(travel) : travel * .09);
  if (source?.figure && pose) {
    source.figure.style.setProperty('--battle-figure-motion', pose.transform);
  } else if (source?.figure) {
    const advance = distance - windup * cell * .12;
    source.figure.style.setProperty('--battle-figure-motion', 'translate(' + heading.x * advance + 'px,' + (heading.y * advance - distance * .10) + 'px)');
  }
  for (const entry of entries) {
    if (!entry.figure || (!(entry.loss > 0) && !entry.exit)) continue;
    const age = time - contact;
    const recoil = age >= 0 && age < 260 && entry.loss > 0 ? 1 - phase(age, 9, 260) : 0;
    const jolt = recoil * recoil * Math.cos(Math.max(0,age) * .023);
    const normal = entries.length > 1 ? direction(origin, project(entry.to)) : heading;
    const dx = normal.x || (!normal.y ? .34 : 0), dy = normal.y;
    const immediateExit = entry.exit && !entry.retreatLine;
    const retreat = immediateExit ? phase(time, contact + 145, contact + 535) : 0;
    const dead = entry.exit === 'death';
    const shift = cell * ((.078 + power * .146) * jolt + (dead ? .12 : .49) * easeOut(retreat));
    const x = dx * shift, y = dy * shift + cell * (retreat * (dead ? .23 : .12) - .048 * jolt);
    const turn = dead && retreat ? -50 * easeOut(retreat) : -5 * retreat + dx * jolt * (4 + 7 * power);
    const scale = 1 - retreat * .17;
    const squash = Math.max(0, jolt) * .065;
    entry.figure.style.setProperty('--battle-figure-motion', 'translate(' + x + 'px,' + y + 'px) rotate(' + turn + 'deg) scale(' + (scale + squash) + ',' + (scale - squash) + ')');
    const flash = age >= 0 && entry.loss > 0 ? 1 - phase(age,0,94) : 0;
    entry.figure.style.setProperty('--battle-impact-brightness', String(1 + flash * .68));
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

function runTimeline(length, speed, contact, power, rate, draw) {
  return new Promise((resolve, reject) => {
    const clock = cueClock(length, speed, contact, power);
    const elapsed = playbackClock(rate);
    let handle = 0, last;
    const finish = error => {
      cancelAnimationFrame(handle);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('baye-skip', onSkip);
      if (error) reject(error);
      else resolve();
    };
    const onVisibility = () => { if (document.hidden) finish(); };
    const onSkip = () => finish();
    document.addEventListener('baye-skip', onSkip);
    const tick = now => {
      const { time, impactAge } = clock(elapsed(now));
      const delta = last == null ? 0 : now - last;
      last = now;
      try { draw(time, impactAge, delta); } catch (error) { finish(error); return; }
      if (time < length) handle = requestAnimationFrame(tick);
      else finish();
    };
    document.addEventListener('visibilitychange', onVisibility);
    handle = requestAnimationFrame(tick);
  });
}

export async function playBattleCue({ grid, viewport, effect, impacts, quick, rate, onImpact, onExperience, onPromotion, onRetreatLine }) {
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
  const source = effect.kind==='facility' || effect.type === 'status' || retreats.some(entry => entry.tile === sourceTile) ? null : locate(sourceTile);
  const project = point => camera ? camera.project(point) : ({
    x: (point.x + .5) * cell - viewport.scrollLeft,
    y: (point.y + .78) * cell - viewport.scrollTop
  });
  const reduced = document.documentElement.dataset.quality==='light'||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cityRecovery = effect.type === 'city-recovery';
  const waterAt = tile => tile?.classList.contains('terrain-river') || tile?.classList.contains('terrain-ford');
  const wetTargets = entries.filter(entry => waterAt(entry.tile) && (entry.loss > 0 || entry.exit));
  const onWater = waterAt(sourceTile) || entries.some(entry => waterAt(entry.tile));
  const attack = attackChoreography(effect, onWater);
  const cue = battleSkillCue(effect);
  const audioId = effect.type === 'status' ? effect.pulse === 'stone' ? 'stoneTick' : 'statusRelease' : effect.skillId;
  const impactAudioId = audioId === 'change' && effect.weather ? 'weather-' + effect.weather : audioId;
  const shape = attack?.shape ?? (cue?.sound === 'hoof' && !effect.failed ? 'charge' : 'cast');
  const contact = reduced ? 0 : attack?.contact ?? (effect.failed ? 285 : cue?.windup ?? 0);
  const power = reduced ? 0 : impactPower(effect, entries, attack, cue);
  const promotion = effect.promotion;
  const experience = effect.experience?.gained;
  const fast=!rate && document.documentElement.dataset.pace==='fast';
  const speed = fast ? .5 : quick ? (attack?.counter ? .58 : cue ? .59 : .64) : 1;
  // The timeline itself runs faster. Keep standard text legible in automatic
  // battles and shorten it only when the player explicitly selects fast pace.
  const readingScale=(fast ? .62 : 1)/speed;
  const pause=feedbackPause*(fast?1:1/speed);
  let nextRetreatStart = contact + impactLabelDuration + pause;
  const departures = retreats.map(entry => {
    const start = nextRetreatStart;
    // Leave time to recognise the speaker and read the line even during auto-play.
    const lineDuration = retreatReadingTime(entry.retreatLine,fast);
    const fadeStart = start + lineDuration / speed;
    const end = fadeStart + retreatFade*(fast?1:1/speed);
    nextRetreatStart = end + pause;
    return { entry, start, fadeStart, end, soundPlayed: false };
  });
  // Different anchors allow the experience callout to share the recovery beat.
  const experienceStart = departures.length ? nextRetreatStart : contact + (quick ? 152 : 210);
  const experienceEnd = experience ? experienceStart + Math.max(experienceDuration, 320 / speed) : experienceStart;
  const promotionStart = experienceEnd + pause;
  const promotionTime = promotionDuration * readingScale;
  const focus = [effect.from, ...entries.map(entry => entry.to), effect.to];
  focusIfNeeded(viewport, focus, cell);
  if (camera) cell = camera.cell;
  const labels = feedbackLabels(effect, entries, frame, readingScale);
  const skillTitle = showSkillTitle(frame, effect, cue);
  if (experience) labels.push(labelElement(frame, {
    text: '经验 +' + experience.toLocaleString('zh-CN'), tone: 'experience',
    start: experienceStart, duration: experienceEnd - experienceStart
  }, effect.from));
  if (promotion) labels.unshift(labelElement(frame, {
    text: '升至 ', level: promotion.level, tone: 'promotion',
    start: promotionStart, duration: promotionTime
  }, effect.from));
  const span = effectSurface(viewport, frame, entries.length, quick, reduced);
  const reserveControls = () => {
    // Read untransformed sizes in one batch, including after a rotation.
    for (const label of labels) {
      const scale = !reduced && label.tone.endsWith('loss') ? 1 + lossPop : 1;
      label.halfWidth = label.element.offsetWidth * scale / 2 + 3;
      label.halfHeight = label.element.offsetHeight * scale / 2 + 2;
    }
    const rect = viewport.getBoundingClientRect();
    const controls = [...frame.querySelectorAll('.battle-minimap-button,.jade-camera,.battle-skill-title')];
    span.exclusions = controls.map(el=>{
      const box=el.getBoundingClientRect();
      return {x:box.left-rect.left+box.width/2,y:box.top-rect.top+box.height/2,
        w:box.width/2+(el===skillTitle?10:3),h:box.height/2+3,travel:0};
    });
  };
  reserveControls();
  const labelHeight = reduced || effect.failed ? 1.2 : clearance[effect.skillId] ?? 1.2;
  const {canvas, ctx} = span;
  const kick = cameraKick(viewport, canvas, quick ? .72 * power : power);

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
  const apply = (audible=true) => {
    if (applied) return;
    applied = true;
    if (skillTitle) skillTitle.dataset.resolved = effect.failed ? 'faded' : 'contact';
    if (audible && attack) {
      playBattleImpactSound(attack.shape, {
        armsType: effect.armsType, lethal: effect.loss > 0 && effect.after === 0, reduced, shortBlade: attack.shortBlade
      });
    } else if (audible && cue) playBattleSkillSound(impactAudioId, 'impact', speed, effect.failed);
    else if (audible && effect.type === 'hit') playBattleAttackSound(effect.armsType);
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
    const normalTail = reduced || effect.failed ? impactLabelDuration
      : Math.max(attack?.tail ?? cue?.tail ?? 475, entries.some(entry => entry.exit) ? 620 : impactLabelDuration);
    const feedbackEnd = promotion ? promotionStart + promotionTime + pause
      : experience ? experienceEnd : departures.length ? nextRetreatStart : contact;
    const labelEnd = Math.max(contact, ...labels.map(({ start = contact, duration = impactLabelDuration }) => start + duration));
    let lastPaint, cleared = false, settled = false;
    await runTimeline(Math.max(contact + normalTail, feedbackEnd, labelEnd), speed, contact, power, rate, (time, impactAge, delta) => {
      span.sample(delta);
      if (span.width !== viewport.clientWidth || span.height !== viewport.clientHeight) {
        span.resize();
        reserveControls();
        lastPaint = undefined;
        if (camera) { camera.focus(focus); cell = camera.cell; }
      }
      if (hasChargeCue && !reduced && !chargePlayed && time >= chargeAt && time < attack.release) {
        chargePlayed = true;
        playBattleChargeSound(attack.shape, (attack.release - time) * speed);
      }
      if (attack && !reduced && time >= attack.release) playRelease();
      if (cue && !reduced && !skillReleasePlayed && time >= contact * battleSkillSoundRatio(audioId)) {
        skillReleasePlayed = true;
        playBattleSkillSound(audioId, 'release', speed, effect.failed);
      }
      if (time >= contact) apply();
      if (time >= experienceStart) {
        if (!experienceApplied && experience && departures.length) focusIfNeeded(viewport, [effect.from], cell);
        applyExperience();
      }
      if (time >= promotionStart && applyPromotion()) playOfficerLevelUpSound();
      const from = project(effect.from), to = project(effect.to);
      const heading = direction(from, to);
      kick(impactAge, heading);
      // During hit-stop the existing canvas and Pixi pose are already correct.
      // Don't repaint the frozen particles, or a blank layer during dialogue.
      if (lastPaint === time) return;
      lastPaint = time;
      const active = time <= contact + normalTail;
      const leveling = promotion && time >= promotionStart && time < promotionStart + 540;
      if (ctx && !cleared) ctx.clearRect(0, 0, span.width + 1, span.height + 1);
      cleared = !active && !leveling;
      const updateFigure = active || !settled;
      settled = !active;
      if (ctx && updateFigure) {
        // A foreshortened lane may leave less than one cell between figures.
        // Shorten the lunge while keeping the tip, impact and timing on target.
        const melee = attack && (attack.shape === 'lance' || attack.shape === 'sword' || attack.shape === 'halberd');
        const travelCell = camera && melee
          ? clamp(Math.hypot(to.x - from.x, to.y - from.y) - cell * .55, cell * .39, cell * .71)
          : cell;
        const pose = attack && attackPose(attack, time, travelCell, heading, facing);
        if (attack) paintAttackFrames(ctx, attack, from, to, heading, pose, time, cell, facing, span.quality);
        if (cue && time < contact + cue.tail) {
          paintSkillCue(ctx, cue, from, to, entries.map(entry => project(entry.to)), cell, time,
            contact, cue.tail, effect.failed, effect.origins?.map(project), effect.weather, span.quality);
        } else if (cityRecovery) paintRecovery(ctx, to, time, contact, cell);
        source?.figure?.classList.toggle('battle-bow-draw', Boolean(attack?.shape === 'bow' && time < attack.release + 160));
        if (!cityRecovery) applyPoses(source, entries, heading, time, contact, shape, cell, ctx, project, pose, power, from);
        if (!effect.failed && !cityRecovery && time >= contact) {
          for (const entry of wetTargets) {
            const at = project(entry.to);
            const dir = direction(from, at);
            const elapsed = time - contact;
            // The thrown spear already paints its own spray.
            if (attack?.shape !== 'harpoon' && elapsed < 400)
              waterImpact(ctx, at, dir, cell, elapsed/400, span.quality, false, attack?.shape === 'bow');
            if (entry.exit && !entry.retreatLine && elapsed >= 160)
              waterImpact(ctx, at, dir, cell, (elapsed-160)/460, span.quality, true);
          }
        }
      } else if (reduced && time >= contact + 390) {
        for (const entry of entries) if (entry.exit && !entry.retreatLine && entry.logo) entry.logo.style.opacity = '0';
      }
      if (ctx && leveling) paintPromotion(ctx, from, time, promotionStart, cell);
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
        if (ctx && waterAt(entry.tile)) {
          waterImpact(ctx, project(entry.to), heading, cell, progress, span.quality, true);
          cleared = false;
        }
      }
      if (updateFigure || departure && time >= departure.fadeStart) camera?.pose(true, effect);
      moveLabels(labels, span, project, time, contact, reduced, cell, labelHeight);
    });
  } finally {
    try {
      // A skipped cue must settle the replay without starting a late hit.
      apply(false);
      applyExperience();
      applyPromotion();
    }
    finally {
      if (speaking) onRetreatLine?.(null);
      source?.figure?.classList.remove('battle-bow-draw');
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
      kick(-1);
      span.release();
      camera?.pose(false);
    }
  }
}
