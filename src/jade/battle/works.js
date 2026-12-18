import {occupantAt} from '../../game/BattleCore.js';

// One footprint per real cell. Rotate the base with the board and keep the
// low silhouette upright. Under a unit leave only the outline and pennant.
export function drawWorks(g,plane,battle) {
  g.clear();
  for(const p of battle.tactics?.sites||[]){
    const {x,y,kind,broken}=p;
    const c=plane.world(x+.5,y+.5), gold=0xffe499,ink=0x30251e,roof=0x235348;
    const polygon=(points,color,edge=ink)=>g.poly(points.flatMap(([u,v])=>[c.x+u,c.y+v]))
      .fill(color).stroke({width:1.6,color:edge,join:'round'});
    const line=(x1,y1,x2,y2,color=ink,width=2)=>g.moveTo(c.x+x1,c.y+y1).lineTo(c.x+x2,c.y+y2).stroke({color,width});
    g.poly(plane.corner(x,y).flatMap(v=>[v.x,v.y])).fill({color:broken?ink:0xe6ac39,alpha:.22})
      .stroke({color:broken?0x7a7060:gold,width:2.6});
    if(broken){
      polygon([[-15,7],[-9,-2],[-3,2],[6,-5],[16,5],[8,10]],0x695347);
      line(-6,-6,6,7,gold);line(-6,7,6,-6,gold);
      continue;
    }
    g.ellipse(c.x,c.y+8,20,7).fill({color:ink,alpha:.45});
    if(!occupantAt(battle,x,y)){
      if(kind==='camp'){
        polygon([[-19,7],[-3,-16],[9,-14],[20,7],[8,10]],0xf4deb0);
        polygon([[-3,-16],[9,-14],[20,7],[8,10]],roof);
        polygon([[-9,8],[-4,-5],[1,9]],ink);
        line(-13,0,3,1,0xb64125,3);
      }else{
        const h=kind==='tower'?13:5;
        polygon([[-13,9],[-11,-h],[11,-h],[14,9]],0xc88746);
        for(const i of [-9,0,9])line(i,-h,i,9,ink,2);
        if(kind==='tower'){
          line(-9,7,8,-10);line(-9,-10,8,7);
          polygon([[-15,-9],[-15,-16],[15,-16],[15,-9]],0x983c23);
          line(-13,-12,13,-12,gold);
        }else{
          for(const i of [-8,0,8])g.ellipse(c.x+i,c.y+4,4,6).fill(0xf3c261).stroke({color:ink,width:1.3});
        }
        polygon([[-19,-h],[-9,-h-5],[0,-h-11],[13,-h-4],[19,-h],[2,-h+2]],roof);
        line(-16,-h,16,-h,gold,1.6);
      }
    }
    line(17,7,17,-20);
    polygon([[17,-20],[28,-17],[17,-12]],kind==='camp'?roof:0xb34023,gold);
  }
}
