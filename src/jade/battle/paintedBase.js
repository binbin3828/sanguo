import { paintSurvey, alignGates } from './survey.js';

// The original survey and the orthogonal game grid share a single plane.
export function paintedBase(PIXI,atlas,layers,map){
  const root=layers.floor.addChild(new PIXI.Container());
  const canvas=document.createElement('canvas');
  canvas.width=atlas.panorama.width;canvas.height=atlas.panorama.height;
  const c=canvas.getContext('2d');
  paintSurvey(c,atlas.panorama,map);
  alignGates(c,map);
  atlas.panorama=canvas;
  c.globalCompositeOperation='destination-in';
  for(const axis of [[canvas.width,0],[0,canvas.height]]){
    const edge=c.createLinearGradient(0,0,...axis);
    edge.addColorStop(0,'transparent');
    edge.addColorStop(.024,'black');
    edge.addColorStop(.976,'black');
    edge.addColorStop(1,'transparent');
    c.fillStyle=edge;
    c.fillRect(0,0,canvas.width,canvas.height);
  }
  const sheet=root.addChild(new PIXI.Sprite(atlas.from(canvas)));
  sheet.texture.source.autoGenerateMipmaps=true;
  // Trace only the playable thresholds. The illustration's gates are in
  // perspective, whereas a move always occupies one orthogonal cell.
  const paths=layers.grid.addChild(new PIXI.Graphics());
  function markCrossings(plane){
    paths.clear();
    map.tiles.forEach((row,y)=>row.forEach((kind,x)=>{
      if(kind!=='gate' && kind!=='ford' && kind!=='bridge')return;
      const p=plane.at({x,y});
      if(kind==='gate'){
        const sides=map.tiles[y-1]?.[x]==='wall';
        for(const d of [-1,1]){
          const a=sides?0:22*d,b=sides?15*d:0;
          const px=p.x+a,py=p.y+b;
          paths.poly([px-6,py,px,py-4,px+6,py,px,py+4])
            .fill(0xffe1a0).stroke({color:0x653617,width:1.6});
        }
      }else{
        paths.ellipse(p.x,p.y,kind==='ford'?5:3,2)
          .fill({color:0xffedb0,alpha:.85}).stroke({color:0x704526,width:1,alpha:.8});
      }
    }));
  }
  return {
    root,markCrossings,
    set visible(v){root.visible=paths.visible=v;},
    get visible(){return root.visible;},
    set tint(v){sheet.tint=v;}
  };
}
