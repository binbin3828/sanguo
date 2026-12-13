// World-space ripples stay on the tile that produced them, even after a turn.
const foam = 0xe1fff7;
const jade = 0x70f8d0;
const deep = 0x094465;
const styles = {
  步兵: [12, 7, 3], 骑兵: [21, 17, 7], 弓兵: [10, 5, 2],
  极兵: [19, 11, 6], 玄兵: [15, 9, 4], 水军: [20, 6, 3], 水兵: [20, 6, 3]
};

export function waterTrail(g, route, points, progress, armsType, near) {
  const [size, height, drops] = styles[armsType] || styles.步兵;
  const magic = armsType === '玄兵';
  const ink = magic ? jade : foam;
  // Two alternating contacts per tile. Never move a footprint onto dry land.
  for (let i = Math.max(0, Math.floor(progress * 2) - 3); i <= progress * 2; i++) {
    const t = i / 2;
    const tile = Math.round(t);
    if (!route[tile]) continue;
    const enter = i % 2 && !route[tile - 1];
    const boat = route[tile] === 'aboard';
    if (boat && !enter && i % 2) continue;
    const a = points[Math.floor(t)], b = points[tile];
    const x = (a.x + b.x) / 2 + (boat ? 0 : i % 2 ? -4 : 4);
    const y = (a.y + b.y) / 2 + 3;
    const age = (progress - t) / 1.5;
    const life = 1 - age;
    const r = size * (.42 + age) * (enter ? 1.4 : 1);
    // Leave the ring open on both ends so it cannot be mistaken for selection.
    g.moveTo(x-r,y).quadraticCurveTo(x-r*.3,y+r*.67,x+r*.83,y+r*.11)
      .stroke({color:deep,width:2.4,alpha:.42*life});
    g.moveTo(x-r,y-1).quadraticCurveTo(x-r*.3,y+r*.67-1,x+r*.83,y+r*.11-1)
      .moveTo(x-r*.66,y-r*.24).quadraticCurveTo(x+r*.21,y-r*.62,x+r,y)
      .stroke({color:ink,width:1.2,alpha:.78*life});
    if (!near || age > .84 || (boat && !enter)) continue;
    const count = drops + (enter ? 5 : 0);
    for (let j=0;j<count;j++) {
      const side = (i+j)%2 ? -1 : 1;
      const spread = ((j*7+i*3)%11)/11;
      const rise = Math.sin(age*3.74)*height*(.6+spread)*(enter?1.55:1);
      const sx = x + side*(9 + r*(.75+spread)), sy = y - rise + (j%3)*2;
      g.moveTo(sx,sy).lineTo(sx-side*life*2,sy+life*(magic?6:4));
    }
    g.stroke({color:ink,width:1.7,alpha:life});
  }
}

// Project the wake along the actual heading, including vertical travel.
export function vesselWake(g, p, a, b, stride, near) {
  const len = Math.hypot(b.x-a.x,b.y-a.y) || 1;
  const dx=(b.x-a.x)/len, dy=(b.y-a.y)/len;
  const stroke=Math.sin(stride*Math.PI*2);
  for (const side of [-1,1]) {
    const nx=-dy*side, ny=dx*side;
    const x=p.x+dx*17, y=p.y+dy*9+2;
    const reach=42+stroke*4;
    g.moveTo(x,y).quadraticCurveTo(p.x+nx*23,p.y+ny*14,
      p.x-dx*reach+nx*27,p.y-dy*reach+ny*19).stroke({color:0x60cbdc,width:4,alpha:.52});
    g.moveTo(x,y).quadraticCurveTo(p.x+nx*24,p.y+ny*15,
      p.x-dx*reach+nx*28,p.y-dy*reach+ny*20).stroke({color:foam,width:1.4,alpha:.9});
    if (!near) continue;
    for(let j=0;j<6;j++) {
      const f=(stride+j/6)%1;
      const sx=x-dx*f*52+nx*(9+22*f), sy=y-dy*f*43+ny*(6+13*f)-Math.sin(f*5)*2;
      g.moveTo(sx,sy).lineTo(sx-dx*3,sy-dy*3);
    }
    g.stroke({color:foam,width:1.5,alpha:.84});
  }
}

// Canvas overlay uses projected CSS pixels, just like the attack choreography.
export function waterImpact(ctx, at, heading, cell, age, quality, retreat=false, arrow=false) {
  if (age<0 || age>=1) return;
  const life=1-age, spread=1-life*life;
  ctx.save();
  ctx.translate(at.x,at.y+cell*.06);
  ctx.scale(cell/48,cell/48);
  ctx.lineWidth=1.3;
  for(let i=0;i<(retreat?3:2);i++) {
    const r=(retreat?36:27)*(spread-.16*i)+4;
    if(r<3)continue;
    ctx.globalAlpha=life*(1-i*.19);
    ctx.strokeStyle=i?'#9fe9eb':'#f3fff6';
    ctx.beginPath();
    ctx.ellipse(0,0,r,r*.42,0,.22+i,5.87+i);
    ctx.stroke();
  }
  if (!retreat) {
    const n=Math.round(quality*12);
    const dx=heading.x*spread*12,dy=heading.y*spread*8;
    const lift=4*age*life*(arrow?39:24);
    ctx.globalAlpha=life;
    if(arrow){
      ctx.beginPath();
      ctx.moveTo(-5,0);
      ctx.quadraticCurveTo(dx-1,-lift*.3,dx,dy-lift);
      ctx.quadraticCurveTo(dx+2,-lift*.35,6,0);
      ctx.fillStyle='#bcffff';
      ctx.fill();
    }
    for(let i=0;i<n;i++) {
      const side=i%2?1:-1, f=(i*7%13)/13;
      const x=dx+side*(arrow?9:22)*spread*f;
      const y=dy-lift*(1-.62*f)+side*3;
      ctx.strokeStyle=i%3?'#ddffff':'#5fc9df';
      ctx.lineWidth=(i%3?1.45:3)*life;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.quadraticCurveTo(x-side*3,y-2,x-side*4,y+life*7);
      ctx.stroke();
    }
  }
  ctx.restore();
}
