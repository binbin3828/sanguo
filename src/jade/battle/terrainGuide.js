import { footprintAt } from '../../game/TerrainShapes.js';
import { barrierAt } from '../../game/TerrainKinds.js';
import { TILE_SIZE } from './projection.js';
import { empty } from './landscape.js';

// The ink describes the ground. Green/red is reserved for the selected
// officer's actual defence change, which can reverse on water.
const ground={
  camp:     ['营',0xe69832,'#653113','#ffda80'],
  village:  ['村',0xffda76,'#594421','#fff0b8'],
  river:    ['水',0x137ca0,'#093d59','#c8f7ff'],
  ford:     ['滩',0x80ddcb,'#165452','#e1fff6'],
  bridge:   ['桥',0xd89549,'#5d3718','#ffedb3'],
  gate:     ['门',0xe7a045,'#64331c','#ffdc85'],
  forest:   ['林',0x205932,'#173c25','#d2f2b5'],
  mountain: ['山',0x424c56,'#343a42','#f1ead8']
};
const sides=[[0,-1],[1,0],[0,1],[-1,0]];
const size=TILE_SIZE;

export function traceGround(g,x,y,kind,map) {
  if(!['camp','village','river','ford'].includes(kind))return;
  const {tiles}=map;
  const camp=kind==='camp', wet=kind==='river'||kind==='ford';
  const color=wet?(kind==='ford'?0xffefad:0xace8f5):camp?0xffbe49:0xffedab;
  const ink=wet?0x073349:0x643311;
  const a=x*size,b=y*size;
  const corners=[[a,b],[a+size,b],[a+size,b+size],[a,b+size]];
  g.rect(a,b,size,size).fill({color:ground[kind][1],alpha:wet ? .11 : .08});
  for(const [i,[dx,dy]] of sides.entries()){
    const other=tiles[y+dy]?.[x+dx];
    if(other===kind)continue;
    const [u,v]=corners[i], [r,s]=corners[(i+1)%4];
    // Tick the rim where an internal grid line meets it. Leave the shared
    // courtyard clear of extra flags, even when zoomed in.
    const [px,py]=sides[(i+3)%4];
    const joint=!wet&&tiles[y+py]?.[x+px]===kind;
    for(const [tone,width] of [[ink,wet?3.2:5],[color,wet?1.6:2.6]]){
      g.moveTo(u-dx,v-dy).lineTo(r-dx,s-dy);
      if(joint)g.moveTo(u-dx,v-dy).lineTo(u-9*dx,v-9*dy);
      g.stroke({color:tone,width,alpha:wet ? .76 : .96});
    }
  }
  if(wet){
    const offshore=kind==='river'&&sides.every(([dx,dy])=>tiles[y+dy]?.[x+dx]===kind);
    if(offshore&&(x+2*y)%4!==0)return;
    // A dark under-stroke keeps the ripples visible even on a pale bank.
    for(const [tone,width] of [[ink,5],[color,2.4]]){
      for(const off of kind==='river'?[0,6]:[0]){
        const h=b+49+off;
        g.moveTo(a+7,h).lineTo(a+12,h-2).lineTo(a+17,h).lineTo(a+22,h-2).lineTo(a+27,h)
          .stroke({color:tone,width,join:'round',cap:'round',alpha:offshore ? .38 : 1});
      }
    }
    if(kind==='ford')for(const d of [10,18,26])g.circle(a+d,b+55,2.4).fill(color).stroke({color:ink,width:1.5});
  }else{
    const anchor=footprintAt(map,x,y).cells[0];
    if(x!==anchor.x||y!==anchor.y)return;
    // One pennant or roof per site. Detail mode still labels every tile.
    const path=camp?[5,4,24,4,18,11,24,17,8,17,8,25,5,25]:
      [4,14,14,5,24,14,21,14,21,22,16,22,16,16,12,16,12,22,7,22,7,14];
    g.poly(path.map((n,i)=>n+(i%2?b:a))).fill(color).stroke({color:ink,width:2.3,join:'round'});
  }
}

export function terrainGuide(PIXI,atlas,layers,map) {
  const root=layers.scenery.addChild(new PIXI.Container());
  const normal=root.addChild(new PIXI.Graphics());
  const tint=layers.water.addChild(new PIXI.Graphics());
  const names=root.addChild(new PIXI.Container());
  const arrows=root.addChild(new PIXI.Graphics());
  const values=root.addChild(new PIXI.Container());
  const tag=(group,text,bg,fg,x,y,font)=>{
    const sprite=group.addChild(atlas.tag(text,bg,fg,font));
    sprite.position.set(x,y);
  };
  map.tiles.forEach((row,y)=>row.forEach((kind,x)=>{
    const a=x*size,b=y*size;
    if(!kind||kind==='wall'){
      if(kind||barrierAt(map,x,y)){
        tint.rect(a,b,size,size).fill({color:0x0a181c,alpha:.58});
        for(let d=12;d<2*size;d+=16){
          const start=Math.max(0,d-size), end=Math.min(size,d);
          tint.moveTo(a+start,b+d-start).lineTo(a+end,b+d-end).stroke({color:0xe1dac2,width:1.8,alpha:.36});
        }
      }
      return;
    }
    const style=ground[kind];
    if(!style)return;
    const [text,color,bg,fg]=style;
    traceGround(normal,x,y,kind,map);
    tint.rect(a,b,size,size).fill({color,alpha:.43}).stroke({color:0xfff3d3,width:1.3,alpha:.48});
    tag(names,map.offshore&&kind==='river'?'海':text,bg,fg,a+16,b+15,17);
  }));

  function refresh(buttons){
    arrows.clear();
    empty(values);
    for(const tile of buttons.querySelectorAll('[data-march-defense]')){
      const x=+tile.dataset.x,y=+tile.dataset.y,n=+tile.dataset.marchDefense;
      // A tall rider in the next row can project into the last third of a tile.
      const u=(x+1)*size-13,v=y*size+20;
      const direction=n>0?1:-1;
      const bg=n>0?'#104938':'#882d18',fg=n>0?'#dfffa1':'#fff0c7';
      arrows.poly([u-9,v-9,u+9,v-9,u+9,v+3,u,v+11,u-9,v+3]).fill(bg).stroke({color:fg,width:1.7});
      arrows.moveTo(u-5,v+2*direction).lineTo(u,v-4*direction).lineTo(u+5,v+2*direction)
        .stroke({color:fg,width:3,join:'round'});
      tag(values,(n>0?'+':'')+n+'%',bg,fg,x*size+31,y*size+36,15);
    }
  }
  function style(zoom,grid,detail){
    root.visible=grid||detail;
    tint.visible=detail;
    normal.visible=!detail;
    names.visible=detail&&zoom>=.48;
    values.visible=zoom>=(detail ? .58 : .92);
    values.y=detail?0:-10;
    arrows.visible=!values.visible && zoom>=.48;
  }
  return {refresh,style};
}
