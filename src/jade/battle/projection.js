// Unit positions count from the centre of each native cell. The camera is
// intentionally independent from movement rules and terrain traversal.
export const point = (x, y) => ({ x, y });
export const add = (p, q) => point(p.x + q.x, p.y + q.y);
export const delta = (p, q) => point(p.x - q.x, p.y - q.y);
export const scale = (p, amount) => point(p.x * amount, p.y * amount);
export const interpolate = (p, q, amount) => add(p, scale(delta(q, p), amount));
export const clamp = (min, max, v) => Math.max(min, Math.min(max, v));

const tileWidth = 62;
const tileHeight = 45;
// The gilded corner reliefs reach up to 70 world pixels outside the tiles.
const rim = 70;

// A linear map allows the HTML tile buttons, GPU ground and Canvas effects
// to share the same coordinate system at every zoom and bearing.
export function projection(width, height, degrees) {
  const angle = degrees * Math.PI / 180;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const world = (x, y) => point(tileWidth * (cos * x - sin * y), tileHeight * (sin * x + cos * y));
  const at = ({ x, y }) => world(x + .5, y + .5);
  const inverse = ({ x, y }) => point(x * cos / tileWidth + y * sin / tileHeight - .5,
    y * cos / tileHeight - x * sin / tileWidth - .5);
  const corner = (x, y) => [world(x,y), world(x+1,y), world(x+1,y+1), world(x,y+1)];
  const bounds = point(tileWidth * (width * Math.abs(cos) + height * Math.abs(sin)),
    tileHeight * (width * Math.abs(sin) + height * Math.abs(cos)));
  return { at, world, inverse, corner, bounds, degrees };
}

export function cameraFor(map, width, height) {
  const { width: columns, height: rows } = map;
  const middle = point((columns - 1) / 2, (rows - 1) / 2);
  // Align the longer map axis with the available view. A narrow north-south
  // pass should open along the phone, as a broad river does in landscape.
  const turn = (columns >= rows) !== (width / height > 1.24);
  const cam = {
    width, height, middle, center: middle, zoom: 1,
    plane: projection(columns, rows, ['han-river-v1','city-scroll-v1'].includes(map.scene) ? 0 : turn ? 66 : 19),
    get fit() {
      return Math.min((cam.width - 14) / (cam.plane.bounds.x + rim * 2),
        (cam.height - 18) / (cam.plane.bounds.y + rim * 2));
    },
    get scale() {
      return clamp(.76, 1.3, cam.width / cam.height > 1.24 ?
        Math.min(cam.width / 980, cam.height / 475) : Math.min(cam.width / 397, cam.height / 475));
    },
    get offset() {
      return delta(point(cam.width / 2, cam.height / 2), scale(cam.plane.at(cam.center), cam.zoom));
    },
    get inOverview() { return cam.zoom <= cam.fit * 1.03; },
    project(p) { return add(cam.offset, scale(cam.plane.at(p), cam.zoom)); },
    unproject(p) { return cam.plane.inverse(scale(delta(p, cam.offset), 1 / cam.zoom)); },
    matrix(cellSize) {
      const { x, y } = cam.offset;
      const a = scale(cam.plane.world(1, 0), cam.zoom / cellSize);
      const b = scale(cam.plane.world(0, 1), cam.zoom / cellSize);
      return [a.x, a.y, b.x, b.y, x, y];
    },
    pan(p) {
      // At full zoom out the board should not be dragged off the viewport.
      const room = clamp(0, 1, (cam.zoom - cam.fit) / .36);
      cam.center = point(clamp(middle.x * (1 - room), middle.x + columns / 2 * room, p.x),
        clamp(middle.y * (1 - room), middle.y + rows / 2 * room, p.y));
    },
    zoomAt(p, factor) {
      const before = cam.unproject(p);
      cam.zoom = clamp(cam.fit, Math.max(2.35, cam.fit), cam.zoom * factor);
      cam.pan(add(cam.center, delta(before, cam.unproject(p))));
    },
    view(p, zoom = cam.zoom) {
      cam.zoom = clamp(cam.fit, Math.max(2.35, cam.fit), zoom);
      cam.pan(p);
    },
    frame(points, force = false) {
      if (!points.length) return;
      const locations = points.map(p => cam.plane.at(p));
      const xs = locations.map(p => p.x), ys = locations.map(p => p.y);
      const [l,r,t,b] = [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];
      const offset = cam.offset;
      if (!force && !cam.inOverview && l * cam.zoom + offset.x > 45 && r * cam.zoom + offset.x < cam.width - 58
          && t * cam.zoom + offset.y > 95 && b * cam.zoom + offset.y < cam.height - 45) return;
      const z = Math.min((cam.width-28)/(r-l+90), (cam.height-24)/(b-t+123), cam.inOverview ? cam.scale : cam.zoom);
      cam.view(cam.plane.inverse(point((l+r)/2, (t+b)/2-20)), Math.max(.54, z));
    },
    focus(p) {
      // Leave some space over the unit for its crest and terrain.
      const z = Math.max(cam.scale, cam.zoom);
      const anchor = cam.plane.inverse(delta(cam.plane.at(p), point(0, .065 * cam.height / z)));
      cam.view(anchor, z);
    },
    rotate() {
      const a = cam.plane.degrees;
      const overview = cam.inOverview;
      cam.plane = projection(columns, rows, a > 50 ? 35 : a > 26 ? 19 : a > 5 ? 0 : 66);
      cam.view(cam.center, overview ? cam.fit : cam.zoom);
    },
    resize(w,h) {
      const overview = cam.inOverview;
      cam.width = w;
      cam.height = h;
      cam.view(cam.center, overview ? cam.fit : cam.zoom);
    }
  };
  cam.zoom = cam.scale;
  return cam;
}
