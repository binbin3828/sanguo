// Atlas rows hold poses and impact frames at a fixed 128-pixel pitch.
const frameSize = 128;
const rows = {
  sword: 0, bow: 1, slash: 2, swordImpact: 3, arrowImpact: 4,
  lance: 5, harpoon: 6, halberd: 7, mystic: 8,
  chargeImpact: 9, wakeImpact: 10, cleave: 11, mysticImpact: 12
};
const additionalArms = { 骑兵: 'lance', 水军: 'harpoon', 水兵: 'harpoon', 极兵: 'halberd', 玄兵: 'mystic' };
const attackStyles = {
  lance: { windup: 260, travel: 155, tail: 740, size: 1.66, impact: 'chargeImpact', color: ['#fff3c8', '#f0bd76', '#b56946'] },
  harpoon: { windup: 305, travel: 165, perTile: 62, tail: 690, size: 1.47, impact: 'wakeImpact', color: ['#e5fff7', '#8ee4d0', '#45a09d'] },
  halberd: { windup: 425, travel: 98, tail: 785, size: 1.67, impact: 'swordImpact', color: ['#fff0ce', '#ff9a77', '#c94d4d'] },
  mystic: { windup: 365, travel: 175, perTile: 73, tail: 760, size: 1.82, impact: 'mysticImpact', color: ['#f8edff', '#c79cf6', '#b6f5dd'] }
};
const clamp = value => Math.max(0, Math.min(1, value));
const phase = (time, start, end) => clamp((time - start) / (end - start));
const ease = value => value * value * (3 - 2 * value);
const easeOut = value => 1 - (1 - value) ** 3;

let atlas;
let loadingAtlas;
const eliteAttackFigures = new Map();
let loadingEliteAttackFigures;

export function eliteAttackFigure(idleSheet) {
  return eliteAttackFigures.get(idleSheet);
}

export function prepareBattleAttackFrames() {
  if (loadingAtlas || matchMedia('(prefers-reduced-motion: reduce)').matches) return loadingAtlas;
  loadingEliteAttackFigures ??= Promise.all(['player', 'enemy'].map(async side => {
    const image = new Image();
    image.src = new URL(`../assets/images/battle-elite-attack-${side}.png`, import.meta.url);
    try {
      await image.decode();
      eliteAttackFigures.set(`battle-elite-${side}.png`, image.src);
    } catch {
      // Keep the armed idle sprite if the matching attack image is unavailable.
    }
  }));
  const image = new Image();
  image.src = new URL('../assets/images/battle-attack-frames.svg?v=20261210-elite-white-blade', import.meta.url);
  loadingAtlas = Promise.all([image.decode(), loadingEliteAttackFigures]).then(() => {
    // Bake the SVG once so each attack only blits small rectangles.
    const bitmap = document.createElement('canvas');
    bitmap.width = image.naturalWidth;
    bitmap.height = image.naturalHeight;
    const ctx = bitmap.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(image, 0, 0);
    atlas = bitmap;
  }).catch(() => {
    loadingAtlas = null;
  });
  return loadingAtlas;
}

export function attackChoreography(effect, onWater = false) {
  if (effect.type !== 'hit') return null;
  const counter = effect.kind === 'counter';
  if (effect.armsType === '步兵') {
    const contact = counter ? 305 : 415;
    return { shape: 'sword', contact, release: contact - 68, tail: counter ? 570 : 695 };
  }
  if (effect.armsType === '弓兵') {
    const distance = Math.hypot(effect.to.x - effect.from.x, effect.to.y - effect.from.y);
    const release = counter ? 230 : 335;
    const flight = Math.min(490, 190 + distance * 69);
    return { shape: 'bow', release, contact: release + flight, tail: counter ? 560 : 650 };
  }
  const shape = additionalArms[effect.armsType];
  if (shape === 'harpoon' && !onWater) {
    const contact = counter ? 270 : 375;
    return { shape: 'sword', shortBlade: true, contact, release: contact - 82, tail: 620 };
  }
  const style = attackStyles[shape];
  if (!style) return null;
  const distance = Math.hypot(effect.to.x - effect.from.x, effect.to.y - effect.from.y);
  const release = counter ? Math.round(style.windup * .71) : style.windup;
  const travel = style.travel + Math.min(275, distance * (style.perTile ?? 0));
  const contact = release + travel;
  const weaponEnd = style.perTile ? release + 175 : contact + 298;
  return { shape, style, distance, onWater, release, contact, weaponEnd, tail: counter ? 620 : style.tail };
}

export function attackPose(attack, time, cell, heading, facing) {
  if (attack.style) return additionalPose(attack, time, cell, heading, facing);
  const { shape, release, contact } = attack;
  const bow = shape === 'bow';
  const load = ease(phase(time, 0, release));
  const reach = easeOut(phase(time, release - 17, contact));
  const recover = ease(phase(time, contact + 55, contact + 355));
  const bowRecoil = Math.sin(Math.PI * phase(time, release, release + 200));
  const advance = cell * (bow
    ? -.095 * load * (1 - phase(time, release, release + 220)) - .09 * bowRecoil
    : -.17 * load * (1 - reach) + .64 * reach * (1 - recover));
  const x = heading.x * advance;
  const y = heading.y * advance - (bow ? .035 : .11) * cell * Math.max(0, advance / cell);
  const lean = facing * (bow ? -3.8 * bowRecoil : -9 * load * (1 - reach) + 15 * reach * (1 - recover));
  const compression = bow ? .024 * load * (1 - phase(time, release, release + 220)) : .07 * load * (1 - reach);
  return { x, y, transform: `translate(${x}px,${y}px) rotate(${lean}deg) scaleY(${1 - compression})` };
}

function additionalPose({ shape, style, distance, release, contact }, time, cell, heading, facing) {
  const load = ease(phase(time, 0, release));
  const strike = phase(time, release - 12, contact);
  const recover = ease(phase(time, contact + 62, contact + 405));
  const ranged = Boolean(style.perTile);
  const recoil = Math.sin(Math.PI * phase(time, release, release + 215));
  const thrust = shape === 'lance' ? Math.min(1.38, Math.max(.78, distance - .42)) : .61;
  const advance = ranged
    ? -.10 * load * (1 - phase(time, release, release + 200)) - .115 * recoil
    : -.20 * load * (1 - strike) + thrust * (shape === 'lance' ? strike ** 1.52 : easeOut(strike)) * (1 - recover);
  const x = heading.x * advance * cell;
  const y = heading.y * advance * cell - (ranged ? .045 * recoil : .18 * Math.sin(Math.PI * strike)) * cell;
  const angle = facing * (ranged ? -9 * recoil : -12 * load * (1 - strike) + 18 * strike * (1 - recover));
  return { x, y, transform: `translate(${x}px,${y}px) rotate(${angle}deg)` };
}

function drawFrame(ctx, row, frame, x, y, size, angle = 0, facing = 1, opacity = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(facing, 1);
  ctx.globalAlpha = opacity;
  ctx.drawImage(atlas, frame * frameSize, rows[row] * frameSize, frameSize, frameSize,
    -size / 2, -size / 2, size, size);
  ctx.restore();
}

const frameAt = (progress, count = 8) => Math.min(count - 1, Math.floor(progress * count));

function slash(ctx, target, heading, time, contact, cell, facing, shortBlade) {
  const elapsed = time - contact + 45;
  if (elapsed < 0 || elapsed >= 365) return;
  const progress = elapsed / 365;
  const angle = Math.atan2(heading.y, Math.abs(heading.x) + .6) * .62;
  const x = target.x + heading.x * cell * (progress * .65 - .23);
  const y = target.y - cell * .46 + heading.y * cell * (progress * .65 - .23);
  const width = shortBlade ? 1.96 : 2.55;
  drawFrame(ctx, 'slash', frameAt(progress), x, y, cell * (width + .45 * progress), angle, facing);
}

function streak(ctx, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function projectile(ctx, source, target, heading, time, attack, cell, facing) {
  const { release, contact } = attack;
  const fade = 1 - phase(time, contact + 80, contact + 265);
  if (time < release || fade === 0) return;
  const travel = phase(time, release, contact);
  const reach = Math.hypot(target.x - source.x, target.y - source.y) / cell;
  const lift = Math.min(.93, .40 + reach * .14) * cell;
  const x0 = source.x + facing * cell * .47;
  const y0 = source.y - cell * .40 + heading.y * cell * .09;
  const x1 = target.x - heading.x * cell * .08;
  const y1 = target.y - cell * .39 - heading.y * cell * .08;
  const x = t => x0 + (x1 - x0) * t;
  const y = t => y0 + (y1 - y0) * t - 4 * lift * t * (1 - t);
  const px = x(travel), py = y(travel);
  const angle = Math.atan2(y1 - y0 - 4 * lift * (1 - 2 * travel), x1 - x0);

  ctx.save();
  ctx.lineCap = 'round';
  const trailing = Math.max(0, travel - .42);
  const gradient = ctx.createLinearGradient(x(trailing), y(trailing), px, py);
  gradient.addColorStop(0, 'rgba(93,183,216,0)');
  gradient.addColorStop(.53, 'rgba(97,192,226,.42)');
  gradient.addColorStop(1, 'rgba(204,246,255,.91)');
  ctx.beginPath();
  ctx.moveTo(x(trailing), y(trailing));
  for (let i = 1; i <= 9; i++) {
    const t = trailing + (travel - trailing) * i / 9;
    ctx.lineTo(x(t), y(t));
  }
  ctx.strokeStyle = gradient;
  ctx.lineWidth = cell * .15;
  const trailOpacity = 1 - phase(time, contact, contact + 125);
  ctx.globalAlpha = trailOpacity;
  ctx.stroke();
  ctx.globalAlpha = .63 * trailOpacity;
  ctx.strokeStyle = '#e0faff';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = fade;

  ctx.translate(px, py);
  ctx.rotate(angle);
  const length = cell * .69;
  streak(ctx, -length, 0, 0, 0, '#2b231e', cell * .094);
  streak(ctx, -length, 0, -cell * .065, 0, '#e1bb81', cell * .048);
  ctx.fillStyle = '#d2edf1';
  ctx.beginPath();
  ctx.moveTo(-length, 0);
  ctx.lineTo(-length - cell * .10, -cell * .09);
  ctx.lineTo(-length + cell * .10, -cell * .06);
  ctx.lineTo(-length + cell * .23, 0);
  ctx.lineTo(-length + cell * .10, cell * .06);
  ctx.lineTo(-length - cell * .10, cell * .09);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fffce4';
  ctx.beginPath();
  ctx.moveTo(cell * .05, 0);
  ctx.lineTo(-cell * .18, -cell * .085);
  ctx.lineTo(-cell * .145, 0);
  ctx.lineTo(-cell * .18, cell * .085);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Seed each particle by index so motion is continuous across frames.
const seed = index => (Math.imul(index + 41, 2654435761) >>> 0) / 4294967296;

function impact(ctx, target, heading, age, cell, { shape, style, onWater }) {
  const bow = shape === 'bow';
  const lifetime = style ? 680 : 610;
  if (age < 0 || age >= lifetime) return;
  const x = target.x, y = target.y - cell * .38;
  const burstTime = style ? 315 : 240;
  const onLand = shape === 'harpoon' && !onWater;
  if (age < burstTime) {
    const frame = frameAt(age / burstTime);
    const row = onLand ? 'chargeImpact' : style?.impact ?? (bow ? 'arrowImpact' : 'swordImpact');
    const angle = shape === 'harpoon' && onWater ? 0 : Math.atan2(heading.y, heading.x);
    drawFrame(ctx, row, frame, x, y, cell * (style ? 2.23 : bow ? 1.53 : 1.92), angle);
  }
  const progress = age / lifetime;
  const count = style ? 28 : bow ? 17 : 25;
  const colors = style?.color ?? (bow ? ['#eaffff', '#84c9e8', '#d1aa73'] : ['#fff4c3', '#ffc067', '#ef773e']);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const start = seed(i * 3 + 5) * .075;
    const p = clamp((progress - start) / (.76 + seed(i * 2 + 4) * .22));
    if (p === 0 || p === 1) continue;
    const a = seed(i * 11 + 10) * Math.PI * 2;
    const spread = cell * (.62 + seed(i * 7) * (bow ? .92 : 1.24));
    const drift = easeOut(p) * spread;
    const vx = Math.cos(a) + heading.x * (bow ? .51 : .26);
    const vy = Math.sin(a) * .71 + heading.y * .28;
    const px = x + vx * drift, py = y + vy * drift + p ** 2 * cell * .53;
    const length = cell * (.06 + seed(i + 10) * .13) * (1 - p * .65);
    ctx.globalAlpha = (1 - p) ** 1.6;
    streak(ctx, px - vx * length, py - vy * length, px, py, colors[i % 3], 1 + seed(i + 9) * 1.3);
  }
  const dust = easeOut(progress);
  ctx.globalAlpha = (1 - progress) ** 2 * (bow ? .24 : .45);
  ctx.strokeStyle = style?.color[1] ?? (bow ? '#c1d4c5' : '#efd099');
  ctx.lineWidth = cell * .045;
  ctx.beginPath();
  ctx.ellipse(x, target.y + cell * .16, cell * (.26 + dust * .85), cell * (.07 + dust * .24), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function chargeTrail(ctx, source, heading, pose, time, { release, contact }, cell) {
  if (time < release || time > contact + 230) return;
  const thrust = phase(time, release, contact);
  const fade = 1 - phase(time, contact, contact + 230);
  const forward = Math.atan2(heading.y, heading.x);
  const x = source.x + pose.x, y = source.y + pose.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(forward);
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const offset = (i - 2) * .13 * cell;
    const length = cell * (.28 + thrust * .89) * (.71 + seed(i * 17) * .38);
    ctx.globalAlpha = fade * thrust * (i === 2 ? .84 : .47);
    streak(ctx, -length, offset + 3, cell * .39, offset, i % 2 ? '#ffbd70' : '#fff0cb', i === 2 ? 2.3 : 1.2);
  }
  ctx.restore();
  for (let i = 0; i < 3; i++) {
    const stamp = release + i * 52;
    if (time < stamp || time >= stamp + 260) continue;
    const spread = phase(time, stamp, stamp + 260);
    const step = thrust * i / 4;
    drawFrame(ctx, 'chargeImpact', frameAt(spread), source.x + pose.x * step - heading.x * cell * .28,
      source.y + pose.y * step + cell * .13, cell * (1 + .26 * spread), 0, 1, .48 * (1 - spread));
  }
}

function rangedTrace(ctx, source, target, heading, attack, time, cell, facing) {
  const { shape, style, contact, release, onWater } = attack;
  const mystic = shape === 'mystic';
  if (time < release || time > contact + 115) return;
  const progress = phase(time, release, contact);
  const fade = 1 - phase(time, contact, contact + 115);
  const x0 = source.x + facing * cell * (mystic ? .31 : .44);
  const y0 = source.y - cell * (mystic ? .61 : .49);
  const x1 = target.x - heading.x * cell * .09;
  const y1 = target.y - cell * .36;
  const lift = cell * (mystic ? .71 : .29);
  const x = t => x0 + (x1 - x0) * t;
  const y = t => y0 + (y1 - y0) * t - 4 * lift * t * (1 - t);
  const px = x(progress), py = y(progress);
  const angle = Math.atan2(y1 - y0 - 4 * lift * (1 - 2 * progress), x1 - x0);
  const trailing = Math.max(0, progress - .62);

  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const from = trailing + (progress - trailing) * i / 10;
    const to = trailing + (progress - trailing) * (i + 1) / 10;
    ctx.globalAlpha = fade * (i + 1) / 11;
    streak(ctx, x(from), y(from), x(to), y(to), style.color[1], cell * ((mystic ? .10 : .06) + i * .012));
    if (mystic && i % 2 === 0) {
      const curl = Math.sin(from * 15 - progress * 9) * cell * .14;
      streak(ctx, x(from), y(from) + curl, x(to), y(to) + curl * .7, style.color[2], 1.15);
    }
  }
  if (onWater && !mystic && progress > 0) {
    const groundY = source.y + (target.y - source.y) * progress + cell * .12;
    const radius = cell * (.17 + progress * .34);
    ctx.globalAlpha = fade * .7;
    streak(ctx, px - heading.x * radius + heading.y * radius, groundY - heading.y * radius - heading.x * radius * .35,
      px, groundY, style.color[1], 1.5);
    streak(ctx, px - heading.x * radius - heading.y * radius, groundY - heading.y * radius + heading.x * radius * .35,
      px, groundY, style.color[1], 1.5);
  }
  if (!mystic) {
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.globalAlpha = fade;
    streak(ctx, -cell * .81, 0, 0, 0, '#2c2522', cell * .106);
    streak(ctx, -cell * .79, 0, -cell * .045, 0, '#dfc699', cell * .047);
    ctx.fillStyle = '#effff4';
    ctx.beginPath();
    ctx.moveTo(cell * .055, 0);
    ctx.lineTo(-cell * .19, -cell * .095);
    ctx.lineTo(-cell * .13, 0);
    ctx.lineTo(-cell * .19, cell * .095);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (mystic) drawFrame(ctx, 'mysticImpact', frameAt(progress, 4), px, py, cell * 1.04, angle, 1, fade);
}

function eliteCleave(ctx, target, heading, time, contact, cell, facing) {
  const age = time - contact;
  if (age < -64 || age > 625) return;
  if (age < 410) {
    drawFrame(ctx, 'cleave', frameAt((age + 64) / 474), target.x - heading.x * cell * .18,
      target.y - cell * .44, cell * 3.22, heading.y * .28, facing);
  }
  if (age < 0) return;
  const fade = 1 - phase(age, 130, 625);
  const scale = .45 + .55 * easeOut(phase(age, 0, 215));
  ctx.save();
  ctx.translate(target.x, target.y + cell * .17);
  ctx.rotate(Math.atan2(heading.y, heading.x));
  ctx.scale(cell * scale, cell * scale * .56);
  ctx.globalAlpha = .68 * fade;
  ctx.beginPath();
  ctx.moveTo(-.53, -.12);
  ctx.lineTo(-.28, -.08);
  ctx.lineTo(-.11, .07);
  ctx.lineTo(.2, -.01);
  ctx.lineTo(.57, .14);
  ctx.moveTo(-.11, .07);
  ctx.lineTo(-.3, .39);
  ctx.lineTo(-.17, .56);
  ctx.moveTo(.2, -.01);
  ctx.lineTo(.27, -.28);
  ctx.lineTo(.54, -.41);
  ctx.strokeStyle = '#50302b';
  ctx.lineWidth = .072;
  ctx.stroke();
  ctx.globalAlpha = fade * (1 - phase(age, 65, 260));
  ctx.strokeStyle = '#ffc071';
  ctx.lineWidth = .026;
  ctx.stroke();
  ctx.restore();
}

function paintAdditionalFrames(ctx, attack, source, target, heading, pose, time, cell, facing, showEliteWeapon) {
  const { shape, style, release, contact, onWater, weaponEnd } = attack;
  const ranged = Boolean(style.perTile);
  const showWeapon = shape === 'halberd' ? showEliteWeapon : !(shape === 'harpoon' && time > release + 42);
  if (showWeapon && time < weaponEnd) {
    const index = time < release ? frameAt(phase(time, 0, release), ranged ? 5 : 4)
      : 4 + frameAt(phase(time, release, weaponEnd), 4);
    const fade = 1 - phase(time, weaponEnd - 105, weaponEnd);
    const grip = shape === 'halberd' ? -.08 : (shape === 'lance' ? .18 : .05);
    const x = source.x + pose.x + facing * cell * grip;
    const y = source.y + pose.y - cell * (shape === 'lance' ? .57 : .40);
    drawFrame(ctx, shape, index, x, y, cell * style.size, (ranged ? .24 : .41) * heading.y, facing, fade);
  }
  if (shape === 'lance') chargeTrail(ctx, source, heading, pose, time, attack, cell);
  if (shape === 'halberd') eliteCleave(ctx, target, heading, time, contact, cell, facing);
  if (ranged) {
    if (time >= release && time < release + 190 && (shape === 'mystic' || onWater)) {
      const opening = phase(time, release, release + 190);
      drawFrame(ctx, style.impact, frameAt(opening), source.x + facing * cell * .33,
        source.y - cell * (shape === 'mystic' ? .64 : .07), cell * 1.10, 0, 1, .82 * (1 - opening));
    }
    rangedTrace(ctx, source, target, heading, attack, time, cell, facing);
  }
  impact(ctx, target, heading, time - contact, cell, attack);
}

export function paintAttackFrames(ctx, attack, source, target, heading, pose, time, cell, facing, showEliteWeapon) {
  if (!atlas) return false;
  if (attack.style) {
    paintAdditionalFrames(ctx, attack, source, target, heading, pose, time, cell, facing, showEliteWeapon);
    return true;
  }
  const { shape, release, contact, shortBlade } = attack;
  const bow = shape === 'bow';
  const weaponSize = bow ? 1.56 : (shortBlade ? 1.07 : 1.39);
  const activeUntil = bow ? release + 190 : contact + 325;
  if (time < activeUntil) {
    const index = time < release
      ? frameAt(phase(time, 0, release), bow ? 6 : 4)
      : bow ? (time < release + 65 ? 6 : 7)
        : 4 + frameAt(phase(time, release, activeUntil), 4);
    const fade = 1 - phase(time, activeUntil - 92, activeUntil);
    const x = source.x + pose.x + facing * cell * (bow ? .07 : .04);
    const y = source.y + pose.y - cell * .39;
    const pitch = (bow ? .18 : .10) * heading.y * facing;
    drawFrame(ctx, shape, index, x, y, cell * weaponSize, pitch, facing, fade);
  }
  if (bow) {
    if (time >= release && time < release + 105) {
      drawFrame(ctx, 'arrowImpact', frameAt(phase(time, release, release + 105), 5),
        source.x + facing * cell * .44, source.y - cell * .40, cell * .68, 0, facing,
        .67 * (1 - phase(time, release, release + 105)));
    }
    projectile(ctx, source, target, heading, time, attack, cell, facing);
  } else {
    slash(ctx, target, heading, time, contact, cell, facing, shortBlade);
  }
  impact(ctx, target, heading, time - contact, cell, attack);
  return true;
}
