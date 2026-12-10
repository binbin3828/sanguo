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
