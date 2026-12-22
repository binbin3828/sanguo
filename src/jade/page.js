// Full-screen tasks have one way back. Transient dialogs own their close button.
const safe = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');

export function taskBar(title, action, label, tool = '', id = 'command-title', leading = '') {
  const length = Array.from(title).length;
  return `<div class="task-bar">
    ${leading || (action ? `<button type="button" class="task-back" data-action="${safe(action)}" aria-label="${safe(label || '返回')}" title="${safe(label || '返回')}">返回</button>` : '<span aria-hidden="true"></span>')}
    <h2 id="${id}" tabindex="-1" style="--title-chars:${Math.max(1,length)}">${safe(title)}</h2>
    ${tool}
  </div>`;
}

export function taskReturn(action,label) {
  return `<button type="button" class="task-back ink-key" data-action="${safe(action || 'command-back')}" aria-label="${safe(label || '返回')}">${safe(label || '返回')}</button>`;
}

export function taskBanner(heading, caption, switcher = '', seal = '') {
  return `<div class="task-banner">${switcher || `<strong>${safe(heading)}${seal}</strong>`}${caption ? `<small>${safe(caption)}</small>` : ''}</div>`;
}

export const changeCity = '<button class="task-link ink-key" data-action="filter-city" aria-haspopup="dialog">换城</button>';
