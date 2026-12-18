import { paintGround } from './ground.js';

// Only map geometry, material samples and season cross this boundary. Input, orders and the
// Pixi scene stay with the main application.
self.onmessage = ({ data: { map, month, materials } }) => {
  const painting = paintGround(map, month, 64, new OffscreenCanvas(1, 1), materials);
  const image = painting.transferToImageBitmap();
  self.postMessage(image, [image]);
};
