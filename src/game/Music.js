const mountain = new Set('安定 天水 汉中 梓潼 成都 棉竹 绵竹 云南 巴郡 武陵 桂阳'.split(' '));
const river = new Set('襄平 北海 濮阳 下邳 寿春 建业 吴 襄阳 江夏 庐江 会稽 长沙 柴桑 零陵 豫章'.split(' '));
const fortress = new Set(['长安', '洛阳', '许昌']);

export function battleTrack(city) {
  return fortress.has(city) ? 9 : river.has(city) ? 8 : mountain.has(city) ? 7 : 6;
}

const key = 'sanguo-baye2-music';
let enabled = true;
try { enabled = localStorage.getItem(key) !== 'off'; } catch { /* Session only */ }
export const musicEnabled = () => enabled;

// Stream one track at a time. Keep the same media element across UI rebuilds.
const player = new Audio();
player.id = 'background-music';
player.preload = 'none';
document.body.append(player);
const volume = .27;
let track = 0, requested = 0, frame = 0;
let world = [3, 4, 14], worldIndex = 0, campaign;
let battle, base, urgentPlayed = false;
let scene;

function resume() {
  if (enabled && !document.hidden && track && player.paused && !player.ended) {
    // A fresh mobile WebView may require the next user gesture.
    player.play().catch(error => {
      if (error.name === 'NotAllowedError' && enabled && player.paused) {
        const label = document.querySelector('.cover-music span');
        if (label) label.textContent = '播放';
      }
    });
  }
}

function fade(to, ms, done) {
  cancelAnimationFrame(frame);
  const from = player.volume, start = performance.now();
  function tick(now) {
    const fraction = Math.min(1, Math.max(0, (now - start) / ms));
    player.volume = from + (to - from) * fraction;
    if (fraction < 1) frame = requestAnimationFrame(tick);
    else done?.();
  }
  frame = requestAnimationFrame(tick);
}

function switchTrack() {
  cancelAnimationFrame(frame);
  if (track !== requested) {
    track = requested;
    player.volume = 0;
    player.loop = scene !== 'world' && track !== 10 && track !== 13;
    player.src = new URL('../assets/audio/music/bgm_' + String(track).padStart(2, '0') + '.mp3', import.meta.url).href;
    player.load();
  }
  resume();
  fade(volume, 800);
}

function play(id) {
  if (requested === id) return;
  requested = id;
  if (player.paused || !enabled || document.hidden) switchTrack();
  else fade(0, 420, switchTrack);
}

player.addEventListener('ended', () => {
  if (requested !== track) return;
  if (scene === 'world') {
    worldIndex = (worldIndex + 1) % world.length;
    play(world[worldIndex]);
  } else if (track === 10) play(base);
});

export function syncMusic(screen, game, ending, urgent = false) {
  scene = ending || (screen === 'game' ? 'world' : screen);
  if (scene === 'world') {
    if (campaign !== game) {
      campaign = game;
      worldIndex = 0;
      world = [3, 4, 14];
    }
    if (world.length === 3 && game.ownedCities().length * 2 >= game.cities.length) world.push(5);
    return play(world[worldIndex]);
  }
  if (scene === 'battle' && game.battle) {
    if (battle !== game.battle) {
      battle = game.battle;
      base = battleTrack(game.city(battle.toId).name);
      urgentPlayed = false;
    }
    if (urgent && !urgentPlayed) {
      urgentPlayed = true;
      return play(10);
    }
    if (requested !== 10 || !urgentPlayed) play(base);
    return;
  }
  play(({ menu: 1, scenarios: 2, rulers: 2, chronicle: 12, victory: 11 })[scene] || 13);
}

export function toggleMusic() {
  if (enabled && player.paused && !player.ended) {
    resume();
    return true;
  }
  enabled = !enabled;
  try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch { /* Session only */ }
  if (enabled) switchTrack();
  else player.pause();
  return enabled;
}

document.addEventListener('visibilitychange', () => document.hidden ? player.pause() : resume());
window.addEventListener('pagehide', () => player.pause());
window.addEventListener('pageshow', resume);
document.addEventListener('click', event => {
  if (!event.target.closest?.('[data-action="toggle-music"]')) resume();
}, true);
document.addEventListener('keydown', resume, true);
