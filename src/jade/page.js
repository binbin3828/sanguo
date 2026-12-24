// Full-screen tasks have one way back. Transient dialogs own their close button.
const safe = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');

// Keep the destination in the accessible name. Map exits and decisions retain their own captions.
const backArrow = '<svg class="ledger-mark back-mark" aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 4.2 1.7 10l5.8 5.8M1.7 10h10.8q5 0 5 5"/></svg>';
export const backCaption = `<span class="back-caption">${backArrow}返回</span>`;
export const mapBackCaption = `<span class="back-caption">${backArrow}回地图</span>`;

export const switchArrow = `<svg viewBox="0 0 32 32" aria-hidden="true">
  <circle cx="16" cy="16" r="15" fill="var(--disc,#fff7e4)" stroke="#a87a3e"/>
  <circle cx="16" cy="16" r="12.5" fill="none" stroke="#d4b47c" stroke-width=".8"/>
  <path fill="currentColor" d="M19 8.5 17.8 13 14.2 16 17.8 19 19 23.5 10 16Z"/>
</svg>`;

// Delegate to the stable parent, since changing a city or officer replaces the banner.
export function bindSwitchSwipe(root, findBanner, step) {
  let start;
  // Keep a horizontal flick from consuming the next tap. Only the active
  // banner needs a non-passive listener, so page scrolling stays native.
  function move(event) {
    if (!start || !event.cancelable || event.touches.length !== 1) return;
    const { touch } = start, current = event.touches[0];
    const dx = Math.abs(current.clientX - touch.clientX);
    if (dx >= 8 && dx >= 1.5 * Math.abs(current.clientY - touch.clientY)) event.preventDefault();
  }
  function clear() {
    start?.banner.removeEventListener('touchmove', move);
    start = null;
  }
  root.addEventListener('touchstart', event => {
    clear();
    const banner = event.touches.length === 1 && findBanner(event.target);
    if (!banner) return;
    start = { banner, touch: event.touches[0] };
    banner.addEventListener('touchmove', move, {passive:false});
  }, {passive:true});
  root.addEventListener('touchcancel', clear);
  root.addEventListener('touchend', event => {
    if (!start) return;
    const { banner, touch } = start;
    clear();
    const end = event.changedTouches[0];
    if (!banner.isConnected || end.identifier !== touch.identifier) return;
    const dx = end.clientX - touch.clientX;
    if (Math.abs(dx) < 40 || Math.abs(dx) < 1.5 * Math.abs(end.clientY - touch.clientY)) return;
    if (event.cancelable) event.preventDefault();
    step(dx < 0 ? 1 : -1, banner);
  }, {passive:false});
}

export function taskBar(title, action, label, tool = '', id = 'command-title', leading = '') {
  const length = Array.from(title).length;
  return `<div class="task-bar">
    ${leading || (action ? `<button type="button" class="task-back" data-action="${safe(action)}" aria-label="${safe(label || '返回')}" title="${safe(label || '返回')}">${backCaption}</button>` : '<span aria-hidden="true"></span>')}
    <h2 id="${id}" tabindex="-1" style="--title-chars:${Math.max(1,length)}">${safe(title)}</h2>
    ${tool}
  </div>`;
}

export function taskReturn(action, label = '返回', { primary = false } = {}) {
  const attrs = `data-action="${safe(action || 'command-back')}" aria-label="${safe(label)}"`;
  if (label === '返回地图' && primary) {
    return `<button type="button" class="ink-key campaign-primary-key task-back" ${attrs}><span class="campaign-key-copy">回地图</span></button>`;
  }
  const caption = label === '返回地图' ? mapBackCaption :
    label === '上一步' || label.startsWith('返回') ? backCaption : safe(label);
  return `<button type="button" class="task-back ink-key" ${attrs}>${caption}</button>`;
}

export function taskBanner(heading, caption, switcher = '', seal = '') {
  return `<div class="task-banner">${switcher || `<strong>${safe(heading)}${seal}</strong>`}${caption ? `<small>${safe(caption)}</small>` : ''}</div>`;
}
