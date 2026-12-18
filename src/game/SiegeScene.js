import { PUYANG } from './Puyang.js';

// Saved battles without a matching survey keep their original renderer.
export const FRONTS = 'city-front-v1';
export const isSiege = map => map?.scene === FRONTS || map?.scene === PUYANG;
