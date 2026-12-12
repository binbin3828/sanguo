import { paintGround } from './ground.js';

// Only map geometry and season cross this boundary. Input, orders and the
// Pixi scene stay with the main application.
self.onmessage = ({ data: { map, month } }) => {
  const painting = paintGround(map, month, 64, new OffscreenCanvas(1, 1));
  const image = painting.transferToImageBitmap();
  self.postMessage(image, [image]);
};
