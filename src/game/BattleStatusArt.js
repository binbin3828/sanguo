const statuses = {
  dread: ['震慑', 'M4 6l8 6 8-6M4 12l8 6 8-6', 'M4 8l8 8 8-8'],
  silence: ['禁咒', 'M5 5h14v14H5z M8 8l8 8m0-8-8 8', 'M7 4v8m10-8v8M5 13h14'],
  bind: ['定身', 'M8 3v7m8-7v7M4 9h16v6H4zM8 15v6m8-6v6', 'M2 8v8h20V8M6 4v4m12-4v4'],
  confusion: ['混乱', 'M12 3v3m8 1-2 2m2 7-3-1m-6 6v-4M4 16l3-1M4 7l2 2m3 3a3 3 0 1 1 3 3', 'M4 13l4 3 4-3 4 3 4-3'],
  ward: ['奇门', 'M12 2l9 10-9 10L3 12z M7 12h10m-5-5v10', 'M4 18l-2-5 4-3m14 8 2-5-4-3M8 21h8'],
  stone: ['石阵', 'M3 19l2-8h3l2 8m-1 0 2-14h3l2 14m-1 0 2-9h3l2 9', 'M2 17l4-7h3l3 7m0 0 3-8h4l3 8M2 19h20'],
  rout: ['退场', 'M5 20V4h9l-2 4 2 4H5m11 4h5m-2-2 2 2-2 2', '']
};

export function activeBattleStatuses(status = {}) {
  return Object.entries(statuses).flatMap(([key, [name]]) => status[key] ? [{ key, name }] : []);
}

export function battleStatusNames(status) {
  return activeBattleStatuses(status).map(({ name }) => name);
}

export function battleStatusMarkup(status = {}) {
  return Object.entries(statuses).map(([key, [name, icon, ground]]) => {
    if (!status[key] || key === 'rout') return '';
    return `<span class="battle-state battle-state-${key}" data-battle-state="${key}" aria-hidden="true">
      <svg class="battle-state-ground" viewBox="0 0 24 24" preserveAspectRatio="none"><path d="${ground}"/></svg>
      <span class="battle-state-icon" title="${name}"><svg viewBox="0 0 24 24"><path d="${icon}"/></svg></span>
    </span>`;
  }).join('');
}
