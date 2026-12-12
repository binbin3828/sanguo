import { officers, treasures } from './folio.js';

/** @typedef {[sheet:string, columns:number, index:number]} SquareFrame */
/** @typedef {{url:string, x:number, y:number, width:number, height:number, armsType:string}} BattleFrame */

/**
 * Square CSS frames use proportional positions so UI scale never rounds to an adjacent cell.
 * @param {SquareFrame | undefined} frame
 * @param {number} inset Fraction of a frame trimmed from each edge.
 */
function surface(frame, inset = 0) {
  if (!frame) return '';
  const [sheet, cols, index] = frame;
  const crop = 1 - inset * 2;
  const offset = (n) => (100 * (n + inset) / (cols - crop)).toFixed(4) + '%';
  return `background-image:url('./src/assets/jade/folio/${sheet}.webp');background-size:${100 * cols / crop}% auto;background-position:${offset(index % cols)} ${offset(Math.floor(index / cols))};background-repeat:no-repeat`;
}

/** @param {string} name */
export function portraitStyle(name) {
  return surface(officers.get(name)?.face, .04);
}

/** @param {string} name */
export function itemPicture(name) {
  const frame = treasures.get(name);
  return frame ? `<i aria-hidden="true" class="jade-item-picture" style="${surface(frame)}"></i>` : '';
}

/** @param {string} name @returns {BattleFrame | null} Frame bounds are in texture pixels. */
export function battleArt(name) {
  const entry = officers.get(name);
  if (!entry?.unit) return null;
  const [sheet, x, y, width, height] = entry.unit;
  return { url: `./src/assets/jade/folio/${sheet}.webp`, x, y, width, height, armsType: entry.armsType };
}
