import { PUYANG } from './Puyang.js';

// Saved battles without a matching survey keep their original renderer.
export const FRONTS = 'city-front-v1';
export const isSiege = map => map?.scene === FRONTS || map?.scene === PUYANG;

// The original reed-bank opening keeps its measured ranks even after
// switching to the shared court and road artwork.
export const fixedReedRanks = map => map?.scene===PUYANG ||
  (map?.scene===FRONTS && map.cityName==='濮阳' && map.fronts?.length===1 && map.fronts[0].sourceName==='南皮');
