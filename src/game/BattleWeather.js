function stroke(ctx, ...points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
}

function circle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
}

export function drawBattleWeatherIcons(root) {
  for (const canvas of root.querySelectorAll('.battle-weather-icon')) {
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    const { weather } = canvas.closest('[data-weather]').dataset;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = ctx.fillStyle = getComputedStyle(canvas).color;
    ctx.lineWidth = 1.55;
    ctx.lineCap = ctx.lineJoin = 'round';

    if (weather === '晴') {
      circle(ctx, 14, 14, 4.5);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const [x, y] = [Math.cos(angle), Math.sin(angle)];
        stroke(ctx, [14 + x * 7.5, 14 + y * 7.5], [14 + x * 10.6, 14 + y * 10.6]);
      }
    } else if (weather === '风') {
      for (const [x, y, end] of [[3, 9, 18], [2, 15, 21], [5, 21, 16]]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(end, y);
        ctx.quadraticCurveTo(end + 6, y, end + 3, y - 4);
        ctx.stroke();
      }
    } else {
      const y = weather === '阴' ? 19 : 15;
      ctx.beginPath();
      ctx.moveTo(6, y);
      ctx.bezierCurveTo(0, y - 3, 5, y - 9, 9, y - 7);
      ctx.bezierCurveTo(11, y - 14, 19, y - 13, 20, y - 6);
      ctx.bezierCurveTo(27, y - 8, 28, y, 22, y);
      ctx.closePath();
      ctx.stroke();
      if (weather === '阴') stroke(ctx, [8, 23], [20, 23]);
      if (weather === '雨' || weather === '冰雹') {
        for (const [x, dropY] of [[8, 21], [14, 23], [20, 20]]) {
          if (weather === '雨') stroke(ctx, [x, dropY - 3], [x - 2, dropY + 2]);
          else { circle(ctx, x, dropY, 1.35); ctx.fill(); }
        }
      }
    }
  }
}

const EDGE_COLORS = { 晴: '#ffdc95', 阴: '#d6ddd8', 风: '#dbebbc', 雨: '#9ad4f2', 冰雹: '#e0f0ff' };
// Coordinates in the accepted 390 × 720 preview, cropped to the map interior.
const REFERENCE_MAP = { left: 8, top: 152, width: 374, height: 416 };
const EDGE_AREAS = [[9, 149, 366, 26], [8, 185, 22, 116], [8, 382, 22, 157], [10, 546, 354, 21]];
const EDGE_INTENSITY = .72;

function wisp(ctx, x, y, span) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + span * .55, y - 4, x + span, y - 1);
  ctx.stroke();
}

function paintWeatherEdges(ctx, weather, color, time) {
  const sunny = weather === '晴';
  const wind = weather === '风';
  const rain = weather === '雨';
  ctx.lineCap = 'round';
  ctx.strokeStyle = ctx.fillStyle = color;
  EDGE_AREAS.forEach(([left, top, width, height], area) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, width, height);
    ctx.clip();
    if (sunny || weather === '阴') {
      const loops = sunny ? 2 : 3;
      for (let i = 0; i < loops; i++) {
        const x = left + width * (.1 + i / loops) + Math.sin(time / 1700 + i + area) * Math.min(17, width * .20);
        const y = top + height * (.16 + i * .16);
        const glow = ctx.createRadialGradient(x, y, 0, x, y, (sunny ? .45 : .6) * Math.max(width, 36));
        glow.addColorStop(0, color);
        glow.addColorStop(1, color + '00');
        ctx.globalAlpha = EDGE_INTENSITY * (sunny ? .22 : .26);
        ctx.fillStyle = glow;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, .24);
        ctx.fillRect(-width, -height * 3, width * 2, height * 6);
        ctx.restore();
        ctx.globalAlpha = EDGE_INTENSITY * .48;
        ctx.lineWidth = sunny ? 1.1 : 1.9;
        wisp(ctx, x, y, Math.min(sunny ? 34 : 44, width * .8));
      }
    } else {
      const count = wind ? 6 : rain ? 16 : 11;
      for (let k = 0; k < count; k++) {
        const x = left + (k * 69.3 + area * 11 + (wind ? time * .062 : 0)) % width;
        const y = top + (k * 53.7 + area * 39 + time * (wind ? .006 : rain ? .20 : .105)) % height;
        ctx.globalAlpha = EDGE_INTENSITY * ((wind ? .54 : rain ? .69 : .91) - (k % 3) * .09);
        if (wind) {
          ctx.lineWidth = 1.4;
          wisp(ctx, x, y, Math.min(width * .9, 23 + k % 4 * 5));
        } else if (rain) {
          ctx.lineWidth = 1;
          stroke(ctx, [x, y], [x - 3.4, y + 10]);
        } else {
          circle(ctx, x, y, 1.3 + k % 3 * .32);
          ctx.fill();
          if (k % 4 === 0) {
            ctx.lineWidth = .85;
            stroke(ctx, [x, y - 4], [x + .5, y - 1]);
          }
        }
      }
    }
    ctx.restore();
  });
}

let edgeFrame = 0;
let edgeWeather;
let edgeStartedAt = 0;

export function drawBattleWeatherEdges(root) {
  cancelAnimationFrame(edgeFrame);
  const canvas = root.querySelector('.battle-weather-effects');
  const weather = canvas?.dataset.weather;
  const color = EDGE_COLORS[weather];
  const ctx = canvas?.getContext('2d');
  if (!ctx || !color || !canvas.clientWidth || !canvas.clientHeight) {
    edgeWeather = undefined;
    return;
  }
  const now = performance.now();
  if (weather !== edgeWeather) {
    edgeWeather = weather;
    edgeStartedAt = now;
  }
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(canvas.clientWidth * pixelRatio);
  canvas.height = Math.round(canvas.clientHeight * pixelRatio);
  const scaleX = canvas.width / REFERENCE_MAP.width;
  const scaleY = canvas.height / REFERENCE_MAP.height;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function draw(timestamp) {
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scaleX, 0, 0, scaleY, -REFERENCE_MAP.left * scaleX, -REFERENCE_MAP.top * scaleY);
    paintWeatherEdges(ctx, weather, color, reducedMotion.matches ? 0 : Math.max(0, timestamp - edgeStartedAt));
    if (!reducedMotion.matches) edgeFrame = requestAnimationFrame(draw);
  }
  draw(now);
}
