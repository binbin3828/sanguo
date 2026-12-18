// The generator and the renderer sign the same row boundaries, including
// spaces outside the field. Bump the prefix when the pixel survey changes.
export function scrollHash(rows) {
  const tiles = rows.join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < tiles.length; i++) {
    hash = Math.imul(hash ^ tiles.charCodeAt(i), 0x01000193);
  }
  return 's1-' + (hash >>> 0).toString(16).padStart(8, '0');
}
