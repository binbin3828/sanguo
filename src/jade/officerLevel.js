// Older scout reports may have no level. Keep the same fallback as the roster.
export function levelNumber(value) {
  const level = Number(value);
  return Number.isSafeInteger(level) && level > 0 ? level : 1;
}

// Learning conditions and narrative text keep the Chinese unit “级”.
export const officerLevel = value => `<span class="officer-level"><i>Lv.</i>${levelNumber(value)}</span>`;
