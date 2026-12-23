// Measured against the original PNG paintings. A new survey needs a visual
// registration check before it can reuse these silhouettes and crossings.
export const pngIndex = {
  濮阳: { court: 's1-de380c8c', roads: { 邺: 's1-c1b16abb', 徐州: 's1-b751989b', 许昌: 's1-726432c1', 南皮: 's1-2fb41230' } },
  徐州: { court: 's1-5333301e', roads: { 濮阳: 's1-75b84435', 北海: 's1-2b1599a5', 小沛: 's1-c2a3f362', 下邳: 's1-47db414d' } }
};

// Only the new sites on bare ground need a separate illustration. Each
// slot in front-yards.png holds at most three columns and two rows.
export const eastYards = [
  ['徐州',null,1,2,2,2], ['徐州',null,9,3,2,2], ['徐州','濮阳',10,9,2,2],
  ['徐州','北海',4,11,2,2], ['徐州','下邳',9,10,3,2], ['濮阳',null,6,1,2,2],
  ['濮阳','邺',2,11,2,2], ['濮阳','许昌',2,8,1,2], ['濮阳','南皮',6,5,2,2]
];
export const yardOrigin = i => [i%3*240,Math.floor(i/3)*116];
