// A ford is open water for combat, equipment and skills. A bridge has a dry deck.
export const isRiverTile = tile => tile === 'river' || tile === 'ford';
export const isWaterway = tile => isRiverTile(tile) || tile === 'bridge';
