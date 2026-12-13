/** Local development server. The allowlist keeps workspace files off the LAN. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const root = __dirname;
const port = Number(process.env.PORT || 8080);
const host = process.env.HOST || '127.0.0.1';
const files = new Set([
  '/src/assets/audio/battle/sh-city.wav',
  '/src/assets/audio/battle/sh-officer.wav',
  '/src/assets/audio/battle/sh-order.wav',
  '/src/assets/audio/battle/sh-treasure.wav',
  '/src/assets/audio/battle/sh-join.wav',
  '/src/assets/audio/battle/sh-sword.wav',
  '/src/assets/audio/battle/sh-lance.wav',
  '/src/assets/audio/battle/sh-skills.wav',
  '/src/assets/audio/battle/sh-actions.wav',
  '/src/assets/audio/battle/sh-ui.wav',
  '/index.html', '/styles.css', '/data/dat.xml',
  '/src/assets/images/campaign-shanchuan.webp', '/src/assets/images/campaign-home.webp', '/src/assets/images/campaign-title-wordmark.webp',
  '/src/assets/images/campaign-world-map.webp', '/src/assets/images/campaign-world-header.webp',
  '/src/assets/images/dispatch/tent.webp', '/src/assets/images/dispatch/wharf.webp', '/src/assets/images/dispatch/flood.webp',
  '/src/assets/images/dispatch/envoys.webp', '/src/assets/images/dispatch/campaign.webp',
  '/src/assets/images/dispatch/dry-fields.webp', '/src/assets/images/dispatch/market-unrest.webp',
  '/src/assets/images/battle-terrain.webp', '/src/assets/images/battle-terrain-regional.webp', '/src/assets/images/battle-camp.webp',
  '/src/assets/images/battle-commanders-player.png', '/src/assets/images/battle-commanders-enemy.png',
  '/src/assets/images/battle-elite-player.png', '/src/assets/images/battle-elite-enemy.png',
  '/src/assets/images/battle-elite-attack-player.png', '/src/assets/images/battle-elite-attack-enemy.png',
  '/src/assets/images/battle-female-officers-player-faction.png', '/src/assets/images/battle-female-officers-enemy-faction.png',
  '/src/assets/images/attack-target.svg', '/src/assets/images/skill-target.svg', '/src/assets/images/battle-attack-frames.svg',
  '/src/assets/audio/battle/attack-cavalry.mp3', '/src/assets/audio/battle/attack-infantry.mp3',
  '/src/assets/audio/battle/attack-navy.mp3', '/src/assets/audio/battle/attack-archer.mp3',
  '/src/assets/audio/battle/march.mp3', '/src/assets/audio/battle/bolt-pass.mp3',
  '/src/assets/audio/battle/infantry-sword-release.wav', '/src/assets/audio/battle/cavalry-lance-release.wav',
  '/src/assets/audio/battle/archer-bow-release.wav', '/src/assets/audio/battle/elite-halberd-charge.wav',
  '/src/assets/audio/battle/elite-halberd-release.wav', '/src/assets/audio/battle/weapon-impact.wav',
  '/src/assets/audio/battle/heavy-impact.wav',
  '/src/assets/audio/battle/officer-defeat.wav', '/src/assets/audio/battle/officer-level-up.wav',
  '/src/assets/audio/battle/mystic-arcane-charge.wav',
  '/src/assets/audio/battle/mystic-arcane-launch.wav',
  '/src/assets/audio/battle/mystic-arcane-impact.wav', '/src/assets/audio/battle/skill-wagang-sprite.wav'
]);
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.xml': 'application/xml', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };

function allowed(pathname) {
  return files.has(pathname)
    || /^\/src\/assets\/audio\/music\/bgm_(?:0[1-9]|1[0-4])\.mp3$/.test(pathname)
    || /^\/src\/jade\/(?:[\w-]+\/)*[\w.-]+\.(?:js|css)$/.test(pathname)
    || /^\/src\/assets\/jade\/(?:[\w-]+\/)*[\w.-]+\.(?:webp|png|svg|woff2|js)$/.test(pathname)
    || /^\/src\/(?:main\.js|game\/[\w-]+\.js|assets\/images\/(?:terrain|army)\/[\w-]+\.svg)$/.test(pathname)
    || /^\/src\/assets\/images\/scenarios\/(?:header|wood|190|198|208|225)\.webp$/.test(pathname)
    || /^\/src\/assets\/images\/rulers\/(?:header|\p{Script=Han}{2,3})\.webp$/u.test(pathname)
    || pathname === '/src/assets/fonts/ma-shan-zheng-scenarios.woff2';
}

const server = http.createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405).end();
    return;
  }
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  if (pathname === '/') pathname = '/index.html';
  if (!allowed(pathname)) {
    response.writeHead(404).end('Not found');
    return;
  }
  const file = path.join(root, pathname.slice(1));
  if (pathname.startsWith('/src/assets/audio/music/')) {
    fs.stat(file, (error, stat) => {
      if (error) return response.writeHead(404).end();
      const size = stat.size;
      const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range || '');
      const start = !range ? 0 : range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      const end = range?.[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
      if (start > end) return response.writeHead(416, { 'Content-Range': `bytes */${size}` }).end();
      response.writeHead(range ? 206 : 200, {
        'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1,
        ...(range ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {})
      });
      if (request.method === 'HEAD') return response.end();
      const stream = fs.createReadStream(file, { start, end });
      response.on('close', () => stream.destroy());
      stream.on('error', () => response.destroy()).pipe(response);
    });
    return;
  }
  fs.readFile(file, (error, content) => {
    if (error) {
      response.writeHead(404).end('Not found');
      return;
    }
    const type = mime[path.extname(file)];
    response.writeHead(200, {
      'Content-Type': /^(?:image\/(?:webp|png)|font\/|audio\/)/.test(type) ? type : `${type}; charset=utf-8`,
      'Cache-Control': 'no-store'
    });
    response.end(request.method === 'HEAD' ? undefined : content);
  });
});

server.listen(port, host, () => {
  console.log(`电脑预览：http://localhost:${port}/`);
  if (host === '0.0.0.0') {
    const addresses = Object.values(os.networkInterfaces()).flat()
      .filter(item => item && item.family === 'IPv4' && !item.internal)
      .map(item => item.address);
    for (const address of [...new Set(addresses)]) {
      console.log(`手机同一 Wi-Fi 可尝试：http://${address}:${port}/`);
    }
  }
  console.log('按 Ctrl+C 停止服务');
});
