// The rim is made of four narrow lacquer strips. Reuse opposite strips and
// reproject them on rotation, keeping the guardian reliefs facing the viewer.
const CELL = 60;
const LIP = 60;
const RATIO = 1.5;

function gradient(c, x, y, dx, dy, stops) {
  const g = c.createLinearGradient(x,y,dx,dy);
  for (const [offset, color] of stops) g.addColorStop(offset,color);
  return g;
}

const gilding = [[0,'#633817'],[.09,'#f7c779'],[.24,'#fff2b3'],[.58,'#b97932'],[.83,'#ffcf7b'],[1,'#663b21']];

function endPiece(c, gold) {
  // Gilded cloud hooks rising out of the band into the clasp.
  const fin = new Path2D('M-14 0 L-14 -38 Q12 -46 34 -36 C57 -25 83 -36 105 -28 Q89 -28 85 -24 Q105 -25 132 -16 L156 -10 L149 0 Z');
  c.fillStyle=gradient(c,0,-41,0,1,[[0,'#153936'],[.36,'#287773'],[.7,'#144640'],[1,'#132923']]);
  c.fill(fin);
  c.strokeStyle='#39230e';c.lineWidth=5;c.stroke(fin);
  c.strokeStyle=gold;c.lineWidth=2.8;c.stroke(fin);
  const hook = new Path2D('M6 -7 C42 -4 70 -10 70 -20 C70 -30 51 -27 54 -18 C55 -14 61 -14 62 -19 M65 -13 Q76 -24 97 -23 M42 -10 Q44 -30 26 -33 M49 -12 Q47 -27 54 -30 M77 -10 Q87 -20 103 -15 L134 -8 Q93 -13 77 -10 M18 -5 L131 -5');
  c.strokeStyle='#402e1d'; c.lineWidth=3.8; c.stroke(hook);
  c.strokeStyle=gold;c.lineWidth=1.9;c.stroke(hook);
  const eye = new Path2D('M129 -8 L149 -15 L173 -8 L149 -1 Z');
  c.fillStyle='#774022';c.fill(eye);c.lineWidth=1.6;c.stroke(eye);
  c.fillStyle='#ffd891';
  c.fill(new Path2D('M143 -8 L149 -11 L155 -8 L149 -5 Z'));
}

function rail(length, water, dry) {
  const canvas=document.createElement('canvas');
  canvas.width=(length+44)*RATIO;
  canvas.height=(LIP+4)*RATIO;
  const c=canvas.getContext('2d');
  c.scale(RATIO,RATIO); c.translate(22,LIP); c.lineJoin='round'; c.lineCap='round';
  const gold=gradient(c,0,0,170,0,gilding);
  c.shadowColor='#32200dd0'; c.shadowBlur=8; c.shadowOffsetY=-2;
  c.fillStyle='#291e12'; c.fillRect(0,-17,length,18);
  c.shadowBlur=0; c.shadowOffsetY=0;
  c.fillStyle=gradient(c,0,-16,0,-2,[[0,'#0b1a17'],[.5,water?'#125268':dry?'#6d3428':'#175049'],[1,'#102f2c']]);
  c.fillRect(0,-16,length,14);
  for(const y of [-16.8,-3.4]){
    c.fillStyle=gradient(c,0,y,0,y+3,gilding);
    c.fillRect(0,y,length,3);
  }
  // Flowing water, stepped ridgelines and cloud fretwork use the same pitch.
  c.strokeStyle=water?'#9cd5cdad':'#ebc780b8'; c.lineWidth=1.16;
  const pattern = new Path2D(water
    ? 'M0 -7 Q6 -15 12 -7 T24 -7 T36 -7 T48 -7 T60 -7 M0 -5 Q6 -13 12 -5 M24 -5 Q30 -13 36 -5 M48 -5 Q54 -13 60 -5'
    : dry ? 'M0 -7 L10 -12 L21 -7 L30 -12 L41 -7 L50 -12 L60 -7 M6 -6 L10 -8 L14 -6 M26 -6 L30 -8 L34 -6 M46 -6 L50 -8 L54 -6'
    : 'M0 -11 H12 V-6 H6 V-8 M12 -6 H22 V-11 H17 V-9 M22 -11 H30 M30 -11 H42 V-6 H36 V-8 M42 -6 H52 V-11 H47 V-9 M52 -11 H60');
  for(let i=0;i<length;i+=CELL){
    c.save();c.translate(i,0);c.stroke(pattern);
    c.fillStyle='#ffd88b'; c.fillRect(-1,-5,2,4);
    c.restore();
  }
  const stud=new Path2D('M-25 -9 L-9 -15 L0 -23 L9 -15 L25 -9 L0 -2 Z');
  for(let i=length*.5%300; i<length-175; i+=300) {
    if(i<175) continue;
    c.save();c.translate(i,0);
    c.fillStyle='#0d3836';c.fill(stud);c.lineWidth=3.5;c.strokeStyle='#432917';c.stroke(stud);
    c.lineWidth=2;c.strokeStyle=gradient(c,-15,-9,15,-9,gilding);c.stroke(stud);
    c.fillStyle='#ffe4a6';c.fill(new Path2D('M-6 -11 L0 -17 L6 -11 L0 -6 Z'));
    c.restore();
  }
  endPiece(c,gold);
  c.translate(length,0);c.scale(-1,1);
  endPiece(c,gradient(c,0,0,170,0,gilding));
  return canvas;
}

export function battleRim(PIXI, atlas, layers, map, profile) {
  const water = [3,4,5].includes(map.template);
  const dry = profile.climate === 'dry' || map.template === 1;
  const boards = [map.width,map.height].map(size => {
    const texture=atlas.from(rail(size*CELL,water,dry));
    texture.source.autoGenerateMipmaps=true;
    return texture;
  });
  const edges = [0,1,0,1].map(i=>layers.floor.addChild(new PIXI.Sprite(boards[i])));
  // Place the round clasps above the painted peaks, but below units.
  const mounts = layers.banners.addChild(new PIXI.Graphics());
  const crests = [3,0,1,2].map(i => {
    if (!atlas.guardians[i]) return null;
    const sprite = layers.banners.addChild(new PIXI.Sprite(atlas.guardians[i]));
    sprite.anchor.set(.5);
    sprite.width=sprite.height=72;
    return sprite;
  });
  return plane => {
    const points = [[0,0],[map.width,0],[map.width,map.height],[0,map.height]];
    const tangents = [[1,0],[0,1],[-1,0],[0,-1]];
    mounts.clear();
    points.forEach(([x,y],i)=>{
      const [dx,dy]=tangents[i];
      const u=plane.world(dx,dy), v=plane.world(-dy,dx);
      const {x:a,y:b}=plane.world(x-(22*dx-LIP*dy)/CELL,y-(22*dy+LIP*dx)/CELL);
      const k=1/(RATIO*CELL);
      edges[i].setFromMatrix(new PIXI.Matrix(u.x*k,u.y*k,v.x*k,v.y*k,a,b));
      const outward=plane.world(dx-dy,dy+dx);
      const gap=31/Math.hypot(outward.x,outward.y);
      const p=plane.world(x-gap*(dx-dy),y-gap*(dy+dx));
      mounts.circle(p.x,p.y+3,35.6).fill({color:0x291c0c,alpha:.48})
        .circle(p.x,p.y,34).fill(0x123c36).stroke({width:2,color:0x5b3616})
        .circle(p.x,p.y,33).stroke({width:1.5,color:0xf6d18b});
      crests[i]?.position.set(p.x,p.y);
    });
  };
}
