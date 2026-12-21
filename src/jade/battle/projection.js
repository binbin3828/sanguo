import { FRONTS,isSiege } from '../../game/SiegeScene.js';
// Unit positions count from the centre of each native cell. The camera is
// intentionally independent from movement rules and terrain traversal.
export const point = (x, y) => ({ x, y });
export const add = (p, q) => point(p.x + q.x, p.y + q.y);
export const delta = (p, q) => point(p.x - q.x, p.y - q.y);
export const scale = (p, amount) => point(p.x * amount, p.y * amount);
export const interpolate = (p, q, amount) => add(p, scale(delta(q, p), amount));
export const clamp = (min, max, v) => Math.max(min, Math.min(max, v));

export const TILE_SIZE = 62;
export const dragThreshold = event => event.pointerType==='touch' ? 8 : 5;
// The gilded corner reliefs reach up to 70 world pixels outside the tiles.
const rim = 70;

// A linear map allows the HTML tile buttons, GPU ground and Canvas effects
// to share the same coordinate system at every zoom and bearing.
export function projection(width, height, degrees) {
  const angle = degrees * Math.PI / 180;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const world = (x, y) => point(TILE_SIZE * (cos * x - sin * y), TILE_SIZE * (sin * x + cos * y));
  const at = ({ x, y }) => world(x + .5, y + .5);
  const inverse = ({ x, y }) => point(x * cos / TILE_SIZE + y * sin / TILE_SIZE - .5,
    y * cos / TILE_SIZE - x * sin / TILE_SIZE - .5);
  const corner = (x, y) => [world(x,y), world(x+1,y), world(x+1,y+1), world(x,y+1)];
  const bounds = point(TILE_SIZE * (width * Math.abs(cos) + height * Math.abs(sin)),
    TILE_SIZE * (width * Math.abs(sin) + height * Math.abs(cos)));
  return { at, world, inverse, corner, bounds, degrees };
}

export function cameraFor(map, width, height) {
  const { width: columns, height: rows } = map;
  const middle = point((columns - 1) / 2, (rows - 1) / 2);
  // A manual pan, zoom or rotation replaces center. Only reframe on resize
  // while the player is still looking at the original composition.
  let openingCenter, openingAnchor, focusedCenter, focusedTile;
  // Align the longer map axis with the available view. A narrow north-south
  // pass should open along the phone, as a broad river does in landscape.
  const turn = (columns >= rows) !== (width / height > 1.24);
  const cam = {
    width, height, middle, center: middle, zoom: 1,
    plane: projection(columns, rows, isSiege(map) || ['han-river-v1','city-scroll-v1'].includes(map.scene) ? 0 : turn ? 66 : 19),
    get fit() {
      return Math.min((cam.width - 14) / (cam.plane.bounds.x + rim * 2),
        (cam.height - 18) / (cam.plane.bounds.y + rim * 2));
    },
    get opening() {
      if(!isSiege(map))return cam.scale;
      // 地图越长也不压缩点选区。窄屏至少 40px，短横屏尽量保留四行。
      const across=cam.width/(map.court?.width??columns);
      const landscape=cam.width/cam.height>1.24;
      const side=landscape ? Math.min(across,cam.height/4.7) : Math.max(across,cam.width/9);
      return clamp(40,landscape?72:46,side)/TILE_SIZE;
    },
    openReedbeds(anchor) {
      if(cam.plane.degrees!==0)cam.plane=projection(columns,rows,0);
      const z=cam.opening, cell=TILE_SIZE*z;
      const home=map.fronts?.find(f=>anchor.y>=f.y && anchor.y<f.y+f.height &&
        anchor.x>=f.x && anchor.x<f.x+f.width);
      const centerX=home ? home.x+(home.width-1)/2 : middle.x;
      // 优先给主将前方留出行军空间，再把同路前五个出发位纳入视野。
      // 面积不足时保留先入阵的武将，不能为了另一支合围队伍拉远镜头。
      const slots=map.deployments?.find(d=>d.sourceId===home?.sourceId)?.spawns??map.attackerSpawns;
      const group=slots.some(p=>p.x===anchor.x&&p.y===anchor.y) ? slots.slice(0,5) : [];
      const halfX=Math.max(0,cam.width/2-cell/2)/cell;
      const top=Math.max(0,cam.height/2-1.12*cell)/cell;
      const bottom=Math.max(0,cam.height/2-cell/2)/cell;
      const anchorBottom=Math.max(0,cam.height/2-Math.max(26,cell/2))/cell;
      let left=anchor.x-halfX,right=anchor.x+halfX;
      let low=anchor.y-anchorBottom,high=anchor.y+top;
      for(const p of group){
        const l=Math.max(left,p.x-halfX),r=Math.min(right,p.x+halfX);
        const a=Math.max(low,p.y-bottom),b=Math.min(high,p.y+top);
        if(l<=r&&a<=b){left=l;right=r;low=a;high=b;}
      }
      const approach=anchor.y-Math.max(0,cam.height/2-Math.min(cam.height*.32,2.2*cell))/cell;
      const centerY=Math.max(approach,(anchor.y+map.objective.y)/2-16/cell);
      cam.view(point(clamp(left,right,centerX),clamp(low,high,centerY)),z);
      openingAnchor=point(anchor.x,anchor.y);
      openingCenter=cam.center;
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
    pan(p,gesture=false) {
      // At full zoom out the board should not be dragged off the viewport.
      const room = clamp(0, 1, (cam.zoom - cam.fit) / .36);
      if(isSiege(map) && cam.plane.degrees===0 && !gesture){
        const reachX=Math.max(0,(columns-cam.width/(TILE_SIZE*cam.zoom))/2);
        const reachY=Math.max(0,(rows-cam.height/(TILE_SIZE*cam.zoom))/2);
        // A few hill forts have the keep directly behind the north wall.
        // Allow its name and defence value to clear the top of the viewport.
        const headroom=map.scene===FRONTS && !cam.inOverview
          ? Math.max(0,(Math.max(72*cam.zoom,43)+18)/(TILE_SIZE*cam.zoom)-map.objective.y-.5) : 0;
        cam.center=point(middle.x+clamp(-reachX,reachX,p.x-middle.x),
          middle.y+clamp(-reachY-headroom,reachY,p.y-middle.y));
        return;
      }
      cam.center = point(clamp(middle.x * (1 - room), middle.x + columns / 2 * room, p.x),
        clamp(middle.y * (1 - room), middle.y + rows / 2 * room, p.y));
    },
    zoomAt(p, factor) {
      const before = cam.unproject(p);
      cam.zoom = clamp(cam.fit, Math.max(2.35, cam.fit), cam.zoom * factor);
      cam.pan(add(cam.center, delta(before, cam.unproject(p))),true);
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
    follow(p) {
      // 自动换将和行军结束只平移到安全区。手动缩放与显式定位互相独立。
      if(cam.inOverview||cam.zoom<(isSiege(map) ? .38 : .47))return cam.focus(p);
      // 即使这一步没触发平移，旋屏时也不再返回旧的布阵位置。
      openingCenter=focusedCenter=null;
      const q=cam.project(p), cell=TILE_SIZE*cam.zoom;
      const side=Math.min(cam.width*.3,Math.max(42,cell*.8));
      const top=Math.min(cam.height*.52,Math.max(64,cell*1.6));
      const bottom=Math.min(cam.height*.3,Math.max(35,cell*.8));
      const dx=q.x-clamp(side,cam.width-side,q.x);
      const dy=q.y-clamp(top,cam.height-bottom,q.y);
      if(dx||dy)cam.pan(cam.unproject(point(cam.width/2+dx,cam.height/2+dy)));
    },
    focus(p) {
      // Leave some space over the unit for its crest and terrain.
      const z = Math.max(cam.scale, cam.zoom);
      const anchor = cam.plane.inverse(delta(cam.plane.at(p), point(0, .065 * cam.height / z)));
      cam.view(anchor, z);
      focusedCenter=cam.center;
      focusedTile=p;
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
      if(cam.center===openingCenter)cam.openReedbeds(openingAnchor);
      else if(isSiege(map) && cam.center===focusedCenter)cam.focus(focusedTile);
      else cam.view(cam.center, overview ? cam.fit : cam.zoom);
    }
  };
  cam.zoom = cam.scale;
  return cam;
}
