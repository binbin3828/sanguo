// Full offline QA: node scripts/scrolls/check.mjs
// Isolate a work in progress with --only=water,ramparts or --city=北海.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { segments } from './index.mjs';

const { createCanvas, loadImage } = createRequire(import.meta.url)('@napi-rs/canvas');
const checks = {
  water: { label: '水系', cells: '~bf', load: async () => (await import('./water.mjs')).paintWater },
  ramparts: { label: '城防', cells: '#+', load: async () => (await import('./ramparts.mjs')).paintRamparts },
  scenery: { label: '山林村营', cells: 'MFVK', load: async () => (await import('./scenery.mjs')).paintScenery },
  webp: { label: 'WebP', load: async () => (await import('./build.mjs')).renderScroll }
};
let selected = Object.keys(checks), city;
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('--only=')) selected = [...new Set(arg.slice(7).split(','))];
  else if (arg.startsWith('--city=')) city = arg.slice(7);
  else throw new Error('未知参数 ' + arg);
}
const specs = segments.filter(s => city === undefined || s.city === city);
if (!specs.length) throw new Error('没有该城的 WebP 画卷 ' + city);
for (const name of selected) if (!Object.hasOwn(checks, name)) throw new Error('未知验收项 ' + name);

function* centers({ rows, dx, dy }) {
  for (const [j, row] of rows.entries()) for (let i = 0; i < row.length; i++) {
    yield { tile: row[i], x: (i + .5) * dx, y: (j + .5) * dy, location: '(' + i + ',' + j + ') ' + row[i] };
  }
}

// Sampling only the two lane centres would miss a pier between them.
function* wideGates({ rows, dx, dy }) {
  for (const [j, row] of rows.entries()) for (const { index: i } of row.matchAll(/\+\+/g)) {
    yield { x: (i + 1) * dx, y: (j + .5) * dy, location: '(' + i + ',' + j + ') 双格门' };
  }
}

// The shadow under a gate must be visible but let the road show through.
const openGate = alpha => alpha > 0 && alpha < 200;
const radius = 4, samples = (2 * radius + 1) ** 2;

function checkLayer(spec, check, stats, pixels, width, fail) {
  for (const { tile, x, y, location } of centers(spec)) {
    const alpha = pixels[(y * width + x) * 4 + 3];
    if (!check.cells.includes(tile)) {
      stats.other++;
      if (alpha !== 0) fail(location + ' 非本层格中心受遮挡，alpha=' + alpha);
      continue;
    }
    stats.counts[tile]++;
    const hit = tile === '+' ? openGate(alpha)
      : check.cells === 'MFVK' ? alpha > 0 : alpha === 255;
    if (!hit) fail(location + ' 本层格中心异常，alpha=' + alpha);
  }
  if (check !== checks.ramparts) return;
  for (const { x, y, location } of wideGates(spec)) {
    for (let j = y - radius; j <= y + radius; j++) {
      const row = (j * width + x - spec.dx / 2) * 4 + 3;
      for (let i = 0; i <= spec.dx; i++) {
        const alpha = pixels[row + i * 4];
        if (!openGate(alpha)) return fail(location + ' 门洞未连通，alpha=' + alpha);
      }
    }
  }
}

// WebP is lossy. Test a 9 × 9 region centred on each cell rather than an
// exact screenshot hash. Both image-wide and individual errors matter: one
// missing bridge must not disappear into a large board's mean error.
function checkPatches(spec, expected, actual, width, stats, fail) {
  for (const { x, y, location } of [...centers(spec), ...wideGates(spec)]) {
    let sum = 0, opacity = 0;
    for (let j = y - radius; j <= y + radius; j++) {
      for (let i = x - radius; i <= x + radius; i++) {
        const k = (j * width + i) * 4;
        for (let c = 0; c < 3; c++) sum += Math.abs(expected[k + c] - actual[k + c]);
        opacity += Math.abs(expected[k + 3] - actual[k + 3]);
      }
    }
    const error = sum / (3 * samples);
    stats.samples++;
    stats.sum += error;
    if (error > stats.max) {
      stats.max = error;
      stats.worst = spec.city + '·' + spec.name + ' ' + location;
    }
    if (error > 24 || opacity / samples > 1) {
      fail(location + ' 中心 RGB 平均绝对误差 ' + error.toFixed(2) + '，alpha 误差 ' + (opacity / samples).toFixed(2));
    }
  }
}

async function run(check) {
  const paint = await check.load();
  if (typeof paint !== 'function') throw new Error(check.label + ' 绘制接口缺失');
  const stats = {
    counts: Object.fromEntries([...(check.cells || '')].map(c => [c, 0])),
    other: 0, samples: 0, sum: 0, max: 0, worst: '无差异'
  };
  let failures = 0, done = 0;
  function report(text) {
    if (++failures <= 12) console.error('[' + check.label + '] ' + text);
  }
  for (const spec of specs) {
    const { rows, dx, dy, city, from, file } = spec;
    const width = rows[0].length * dx, height = rows.length * dy;
    const fail = text => report(city + '·' + (from ? from + '来路' : '内城') + ' ' + file + ' ' + text);
    try {
      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext('2d');
      const pixels = target => target.getImageData(0, 0, width, height).data;
      if (check.cells) {
        // Never reuse the opaque ground or a previous pass's alpha channel.
        await paint(ctx, spec);
        checkLayer(spec, check, stats, pixels(ctx), width, fail);
      } else {
        const path = new URL('../../src/assets/jade/battle/scrolls/' + file, import.meta.url);
        const bytes = await readFile(path);
        if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') {
          throw new Error('文件不是 WebP');
        }
        const decoded = await loadImage(bytes);
        const reference = await paint(spec);
        for (const image of [decoded, reference]) {
          if (image.width !== width || image.height !== height) {
            throw new Error('尺寸 ' + image.width + '×' + image.height + '，应为 ' + width + '×' + height);
          }
        }
        ctx.drawImage(decoded, 0, 0);
        checkPatches(spec, pixels(reference.getContext('2d')), pixels(ctx), width, stats, fail);
      }
      done++;
    } catch (error) {
      fail(error.message);
    }
  }
  let summary;
  if (check.cells) {
    summary = Object.entries(stats.counts).map(([k, n]) => k + ' ' + n + ' 格').join('，') +
      '，另查非本层格 ' + stats.other;
  } else {
    const mean = stats.sum / Math.max(1, stats.samples);
    if (mean > 8) report('全图 RGB 平均绝对误差超出 8');
    summary = stats.samples + ' 个中心区，RGB 平均绝对误差 ' + mean.toFixed(2) +
      '，最大 ' + stats.max.toFixed(2) + ' ' + stats.worst;
  }
  console.log(check.label + ' ' + done + '/' + specs.length + ' 幅，' + summary + '，异常 ' + failures);
  if (failures) process.exitCode = 1;
}

for (const name of selected) await run(checks[name]);
