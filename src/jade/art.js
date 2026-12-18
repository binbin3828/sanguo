import { officers, treasures } from './folio.js';
const newFaces=['张角','张宝','张梁','波才','程远志','裴元绍','管亥','刘辟','何进','卢植','皇甫嵩','朱儁','朱灵','龚都'];
let personal=[];
export function setCreatedPortraits(replay){
  personal=[replay?.king?.name,replay?.vassal?.name];
}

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
  if(!name)return '';
  const index=newFaces.indexOf(name),created=personal.indexOf(name);
  if(index>=0||created>=0)return surface(['replay-59',4,index>=0?index:14+created],.04);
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
