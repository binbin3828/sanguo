// Keep the original transcript stable for campaign history and save files.
export function scoutTranscript(cityName, intel) {
  const roster = intel.defenders.map(p =>
    `${p.name}（武 ${p.force} / 智 ${p.intelligence} / 兵 ${p.troops} / 忠诚 ${p.loyalty}）`).join('、');
  return [
    `${cityName}（${intel.owner || '无主'}）`,
    `守军 ${intel.totalTroops} 兵，其中后备 ${intel.troops} 兵`,
    `金 ${intel.money} · 粮 ${intel.food}`,
    `农业 ${intel.farming} · 商业 ${intel.commerce} · 人口 ${intel.population}`,
    `民忠 ${intel.loyalty} · 防灾 ${intel.disaster}`,
    `太守：${intel.governor || '无'}`,
    `守将：${roster || '无'}。`
  ].join('\n');
}
