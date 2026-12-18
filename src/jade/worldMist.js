import { loadPixi } from './pixi.js';
import { observeSize } from './webview.js';
import { animateShore } from './worldShore.js';

// Decorative layer only. City buttons, roads and all orders stay interactive
// if WebGL is unavailable, a modal is open, or the user prefers less motion.
let painting;
let releaseTimer;
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

function mistTexture(PIXI) {
  const paper = document.createElement('canvas');
  paper.width = 400;
  paper.height = 80;
  const ctx = paper.getContext('2d');
  for (let i = 0; i < 13; ++i) {
    const x = 72 + i * 21, y = 40 + Math.sin(i * 2.3) * 8;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(2 + Math.sin(i) * .6, 1);
    const r = 17 + i * 7 % 11;
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    gradient.addColorStop(0, '#fffdf8bc');
    gradient.addColorStop(.55, '#fffffa69');
    gradient.addColorStop(1, '#fffffa00');
    ctx.fillStyle = gradient;
    ctx.fillRect(-r, -r, 2*r, 2*r);
    ctx.restore();
  }
  return PIXI.Texture.from(paper);
}

function crane(PIXI, layer, scale) {
  const bird = layer.addChild(new PIXI.Container());
  bird.scale.set(scale);
  const wing = (px, py, base, tip) => {
    const g = new PIXI.Graphics();
    g.moveTo(0, 0).quadraticCurveTo(-4, -9, -12, -11)
      .quadraticCurveTo(-5, -13, 3, -6).lineTo(4, 0).fill('#fff9ed')
      .moveTo(-12, -11).lineTo(-6, -10).lineTo(-6, -12).fill('#393631');
    g.position.set(px, py);
    g.scale.set(base, tip);
    return bird.addChild(g);
  };
  const far = wing(-2, 0, .6, 1);
  far.rotation = .75;
  bird.addChild(new PIXI.Graphics()
    .moveTo(-10, 1).lineTo(-16, 3).stroke({ color: 0x3b342c, width: 1 })
    .moveTo(-11, 0).lineTo(-4, -2).lineTo(6, -1).lineTo(12, -4).lineTo(14, -4)
    .lineTo(7, .4).lineTo(-3, 2).closePath().fill(0xfffaf1)
    .moveTo(-11, 0).lineTo(-7, -1).lineTo(-7, 2).fill(0x322923)
    .moveTo(6, -.2).lineTo(12, -3.8).lineTo(18, -4.8).stroke({ color: 0x362521, width: 1.6 })
    .circle(12, -4.5, 1.35).fill(0xb72d18));
  return { bird, far, near: wing(-3, .3, 1, 1) };
}


// Local coordinates measured on the painted riverbeds. Small bright waves run
// east along the two channels. A wider, slow swell catches the light offshore.
const northernRiver = [
  [143,183],[166,183],[188,189],[206,196],[209,205],[198,216],[203,226],
  [230,230],[251,234],[268,246],[265,262],[275,270],[303,275],[330,276],[349,271],
  [367,266],[385,258],[400,252],[421,252],[442,259],[464,263],[497,260],[511,255],
  [535,240],[554,237],[572,242],[585,253],[608,260],[639,260],[659,257],[678,251],
  [694,240],[721,234],[738,222],[728,207],[747,195],[775,188]
];
const southernRiver = [
  [100,722],[121,732],[126,747],[140,764],[164,774],[190,775],[218,771],[236,762],
  [246,745],[264,736],[282,732],[305,733],[334,739],[359,743],[378,741],[397,733],
  [426,724],[437,709],[446,696],[475,688],[503,685],[528,688],[551,698],[573,702],
  [593,700],[617,687],[623,678],[613,660],[630,647],[658,638],[690,635],[716,639],
  [742,641],[758,636],[777,625]
];

function merchantBoat(PIXI, stage) {
  const boat = stage.addChild(new PIXI.Graphics());
  boat.moveTo(-26, 5).quadraticCurveTo(-14, 5, -5, 3)
    .moveTo(-16, 7).quadraticCurveTo(-8, 6, -1, 5)
    .moveTo(1, 5).lineTo(16, 3).stroke({ color: 0xfff5ce, width: 1.5, alpha: .86 })
    .moveTo(-13, 2).lineTo(6, 2).lineTo(12, -.5).lineTo(8, 4.5)
    .lineTo(-9, 5).closePath().fill(0x483521)
    .moveTo(-11, 1).lineTo(7, 1).lineTo(12, -1).stroke({ color: 0xffda84, width: 1.3 })
    .moveTo(-4, -21).lineTo(-4, 1).stroke({ color: 0x483521, width: 1.4 })
    .moveTo(-4, -19).quadraticCurveTo(3, -12, 3, -3).lineTo(-10, -2)
    .quadraticCurveTo(-11, -11, -4, -19).fill(0xb76236)
    .moveTo(-4, -19).quadraticCurveTo(1, -11, 0, -3).lineTo(-6, -2)
    .quadraticCurveTo(-7, -10, -4, -19).fill(0xffe5b1)
    .moveTo(-7, -11).lineTo(-1, -12).moveTo(-9, -7).lineTo(1, -8)
    .stroke({ color: 0x995a2a, width: .9 })
    .moveTo(5, -11).lineTo(10, -2).lineTo(5, -2).closePath().fill(0xf1b461);
  boat.scale.set(.84);
  return (time, arc, phase) => {
    boat.visible = !!arc;
    if (!arc) return;
    const progress = (time / 114 + phase) % 1;
    const pos = progress * (arc.length - 1), n = Math.floor(pos), pct = pos - n;
    const a = arc[n], b = arc[n+1];
    boat.position.set(a[0] + (b[0] - a[0]) * pct, a[1] + (b[1] - a[1]) * pct - 2 + Math.sin(time * 2.3));
    boat.rotation = Math.sin(time * 1.8) * .07;
    boat.alpha = Math.min(.9, progress * 20, (1 - progress) * 20);
  };
}

function sparkleTexture(PIXI, water) {
  const paper = document.createElement('canvas');
  paper.width = paper.height = 64;
  const c = paper.getContext('2d');
  c.translate(32, 32);
  if (water) {
    c.fillStyle = '#fff7cd';
    for (const [x,y,a] of [[-5,-10,20],[5,-5,26],[-2,0,23],[11,8,14],[-10,14,9]]) {
      c.beginPath();
      c.ellipse(x, y, a, 2.3, -.08, 0, Math.PI * 2);
      c.fill();
    }
  } else {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 32);
    g.addColorStop(0, '#fff');
    g.addColorStop(.13, '#fff');
    g.addColorStop(.23, '#ffffffe1');
    g.addColorStop(.39, '#ffffff60');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(-32, -32, 64, 64);
  }
  return PIXI.Texture.from(paper);
}

// A translucent, tapering brush mark. The same mask serves as petals, leaves
// and the small gold flecks made when the player touches the scroll.
function petalTexture(PIXI) {
  const paper = document.createElement('canvas');
  paper.width = paper.height = 64;
  const c = paper.getContext('2d');
  const ink = c.createLinearGradient(4, 55, 47, 7);
  ink.addColorStop(0, '#a5927a');
  ink.addColorStop(.55, '#f8e5d9');
  ink.addColorStop(1, '#ffffff');
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(4, 45);
  c.bezierCurveTo(8, 15, 45, 11, 60, 24);
  c.bezierCurveTo(44, 47, 24, 51, 4, 45);
  c.fill();
  c.strokeStyle = '#fffbeac0';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(6, 45);
  c.quadraticCurveTo(27, 26, 53, 26);
  c.stroke();
  return PIXI.Texture.from(paper);
}

function createLight(PIXI, stage) {
  // Three small shared textures. There are no per-frame filters, canvas
  // uploads or allocations of Pixi objects when the player taps another city.
  const glow = sparkleTexture(PIXI, false), gleam = sparkleTexture(PIXI, true), petal = petalTexture(PIXI);
  const add = (texture = glow, tint = 0xffffdd) => {
    const s = stage.addChild(new PIXI.Sprite(texture));
    s.anchor.set(.5);
    s.tint = tint;
    return s;
  };
  function dot(s, x, y, width, height, alpha) {
    s.position.set(x, y);
    s.scale.set(width / 64, height / 64);
    s.alpha = alpha;
  }
  const tide = Array.from({length: 48}, () => add(gleam, 0xffffff));
  const north = merchantBoat(PIXI, stage), south = merchantBoat(PIXI, stage);
  const dust = Array.from({length: 62}, () => add());
  const lantern = add(glow, 0xffdf7b), core = add(glow, 0xfff4ad);
  const wake = Array.from({length: 6}, () =>
    Array.from({length: 6}, (_, i) => add(glow, i > 3 ? 0xffcd70 : 0xffffee)));
  const scatter = Array.from({length: 19}, (_, i) => i % 3 ? add(glow, 0xffe8a4) : add(petal, 0xffc34e));
  let selected, born, month, season, flow;
  return (time, scene) => {
    if (selected !== scene.city) {
      selected = scene.city;
      born = time;
    }
    if (month !== scene.month) {
      month = scene.month;
      season = Math.floor((month % 12) / 3);
      flow = [12, 8, -5, 10][season];
      const color = [0xf0faff, 0xffddca, 0xfff5a8, 0xffc779][season];
      dust.forEach((grain, i) => {
        const leaf = season % 2 && i % 3 === 1;
        grain.texture = leaf ? petal : glow;
        if (leaf) grain.tint = season === 1 ? (i % 2 ? 0xffb3ac : 0xffe7d5) : (i % 2 ? 0xe07f2e : 0xffc557);
        else grain.tint = i % 3 ? color : 0xfff8c6;
      });
    }
    for (let i = 0; i < tide.length; i++) {
      tide[i].visible = !scene.region;
      if (scene.region) continue;
      const arc = i < 16 ? northernRiver : southernRiver;
      const t = ((i * .618 + time * .29) % 1);
      const strength = Math.sin(Math.PI * t) ** 2;
      if (i >= 32) {
        const y = 198 + i * 151.13 % 604, x = 809 + (i * 79 % 32) + t * 10;
        dot(tide[i], x, y, 23 + 15 * t, 18, strength * .94);
      } else {
        const pos = (i * 2.67 + time * .49) % (arc.length - 1);
        const n = Math.floor(pos), pct = pos - n;
        const a = arc[n], b = arc[n+1];
        dot(tide[i], a[0] + (b[0]-a[0])*pct, a[1] + (b[1]-a[1])*pct,
          11 + t * 8, 7.5, strength * .97);
      }
    }
    north(time, scene.region ? null : northernRiver, .32);
    south(time, scene.region ? null : southernRiver, .54);
    // The near petals slip sideways in a gust and turn edge-on as they fall.
    // Distant motes remain soft so the roads and banners stay legible.
    const breeze = Math.sin(time * .47) * 13;
    for (let i = 0; i < dust.length; i++) {
      const f = i * .67, m = i % 9 / 8;
      const pulse = .5 + .5 * Math.sin(time * (.67 + m) + f * 18);
      const x = (i * 363.79 + (time * (2.4 + m * 4)) + Math.sin(f + time * .51) * 18) % 913 - 30;
      const y = ((i * 179.58 + time * (1 + m) * flow) % 1110 + 1110) % 1110 - 30;
      const size = 8 + 9 * m + 6 * pulse;
      const s = dust[i];
      if (s.texture === petal) {
        const roll = Math.sin(f * 7 + time * (1.32 + m));
        s.rotation = f + roll * .82;
        dot(s, x + breeze * (1 + m), y + roll * 7, 9 + m * 6, 3 + Math.abs(roll) * 9, .6 + .28 * pulse);
      } else {
        dot(s, x + breeze * m, y + Math.sin(f + time * .83) * 5, size, size,
          (.12 + .85 * pulse) * (season === 0 || i % 2 ? .92 : .45));
      }
    }
    const [x, y] = scene.city;
    const age = Math.min(1, (time - born) / .8);
    const pulse = Math.cos(time * 2.5);
    dot(lantern, x, y - 3, 218 + 20*pulse, 155, .6 + .16*pulse);
    dot(core, x, y - 6, 169 - 75*age, 111 - 33*age, .62 - .23*age);
    for (let i = 0; i < scatter.length; i++) {
      const fleck = scatter[i];
      if (age === 1) {
        fleck.visible = false;
        continue;
      }
      fleck.visible = true;
      const a = i * 2.4, d = 23 + (54 + i * 7 % 33) * (1 - (1 - age) ** 2);
      fleck.rotation = a + .4 + age * 2;
      dot(fleck, x + d * Math.cos(a), y + d * .68 * Math.sin(a) - 21 * age,
        17 - 9*age, 12, 1 - age);
    }
    for (let i = 0; i < wake.length; i++) {
      const route = scene.trails[i];
      if (!route && !wake[i][0].visible) continue;
      for (let j = 0; j < wake[i].length; j++) {
        const s = wake[i][j];
        s.visible = !!route;
        if (!route) continue;
        const t = ((time * 62 - j * 3) / route.length + i * .27 + 1) % 1, u = 1 - t;
        const px = u*u*x + 2*t*u*route.cx + t*t*route.end[0];
        const py = u*u*y + 2*t*u*route.cy + t*t*route.end[1];
        const light = Math.sin(t * Math.PI) ** 2;
        dot(s, px, py, j === 0 ? 28 : 14-j, j === 0 ? 28 : 14-j, light * (1 - j * .14));
      }
    }
  };
}

async function makePainting() {
  const PIXI = await loadPixi();
  const app = new PIXI.Application();
  await app.init({
    width: 4, height: 4, backgroundAlpha: 0, autoStart: false, autoDensity: true,
    resolution: 1, antialias: window.devicePixelRatio < 2,
    preference: 'webgl', powerPreference: 'low-power'
  });
  const cloud = mistTexture(PIXI);
  const veils = [
    [0, 86, .91, .64], [322, 116, .58, .40], [558, 53, .76, .3], [60, 310, 1.14, .54],
    [149, 391, .65, .4], [-12, 594, .58, .5], [167, 869, .68, .50], [184, 987, 1.22, .8],
    [376, 1014, 1.05, .67], [664, 1009, .79, .48]
  ].map(([x, y, scale, alpha]) => {
    const veil = app.stage.addChild(new PIXI.Sprite(cloud));
    veil.anchor.set(.5);
    veil.scale.set(scale, scale * .82);
    veil.rotation = -.05;
    return { x, y, veil, alpha };
  });
  const birds = [.83, .6, .58].map(size => crane(PIXI, app.stage, size));
  const paintLight = createLight(PIXI, app.stage);
  let offsetX = 0, offsetY = 0;
  function draw(time, scene) {
    offsetX += (scene.shiftX - offsetX) * .25;
    offsetY += (scene.shiftY - offsetY) * .25;
    veils.forEach(({ x, y, veil, alpha }, i) => {
      veil.position.set(x + Math.sin(time * .21 + i) * 51 + offsetX * alpha,
        y + Math.sin(time * .31 + i*1.4) * 6 + offsetY * alpha);
      veil.alpha = alpha * (.7 + .25 * Math.cos(time * .35 + i));
    });
    paintLight(time, scene);
    const drift = ((time + 5) % 38) * 31;
    birds.forEach(({ bird, near, far }, i) => {
      bird.position.set(drift - i * 27 - 40, 202 - drift * .176 + Math.cos(i + time * .54) * 12 + [0, 20, -17][i]);
      const flap = Math.sin(time * 4 + i);
      near.scale.y = .1 + .92 * flap;
      far.scale.y = .42 + .57 * flap;
    });
    app.render();
  }
  // Keep native detail on 3× phones, bound GPU memory on larger displays.
  // Only the transparent effects use this render budget, never the labels.
  let limit = 3, width, height, resolution;
  function resize(w, h) {
    if (!w || !h) return;
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, limit, Math.sqrt(2000000 / (w * h))));
    if (width === w && height === h && resolution === dpr) return;
    width = w;
    height = h;
    resolution = dpr;
    app.renderer.resize(w, h, dpr);
    app.stage.scale.set(w / 853, h / 1050);
  }
  function easeLoad() {
    if (resolution > 1) {
      limit = Math.max(1, resolution * .75);
      resize(width, height);
    }
  }
  return { canvas: app.canvas, resize, draw, easeLoad, destroy() {
    app.destroy({ removeView: true }, { children: true, texture: true, textureSource: true });
  } };
}

export function attachAtmosphere(target, scene) {
  if(document.documentElement.dataset.quality==='light')return ()=>{};
  let removed = false, observer, frame;
  if (motion.matches) return () => {};
  const shell = target.closest('.play-shell');
  const paused = !!shell.querySelector('dialog[open], .command-overlay, .month-overlay, .save-overlay, .strategy-order-overlay, .report-overlay, .order-overlay');
  // The foreground still moves in WebViews without a working WebGL context.
  const stopShore = paused ? null : animateShore(target, scene.region);
  clearTimeout(releaseTimer);
  // A UI render replaces the DOM tree. Reparent a single canvas instead of
  // creating a fresh graphics context on each city tap.
  painting ??= makePainting().catch(error => {
    console.warn('山水动态层未加载，保留静态战图', error);
    return null;
  });
  painting.then(effect => {
    if (!effect || removed || !target.isConnected) return;
    target.appendChild(effect.canvas);
    effect.resize(target.clientWidth, target.clientHeight);
    observer = observeSize(target, () => effect.resize(target.clientWidth, target.clientHeight));
    let last = -100, slowFrames = 0;
    const interval = window.matchMedia('(pointer: coarse)').matches ? 48 : 32;
    const tick = stamp => {
      if (removed || !target.isConnected) return;
      if (paused || motion.matches) return;
      if (!document.hidden && stamp - last >= interval) {
        slowFrames = stamp - last > 100 && stamp - last < 350 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
        if (slowFrames >= 12) {
          effect.easeLoad();
          slowFrames = 0;
        }
        effect.draw(stamp / 1000, scene);
        last = stamp;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  });
  return () => {
    removed = true;
    stopShore?.();
    cancelAnimationFrame(frame);
    observer?.disconnect();
    releaseTimer = setTimeout(() => {
      painting?.then(effect => effect?.destroy());
      painting = null;
    }, 350);
  };
}
