import { paintedBase } from './paintedBase.js';
import { cloudTexture } from './atmosphere.js';

// The scenery uses painting coordinates (1536 × 1024). Units, banners and
// route pins stay in world space, independent of the screen and zoom.
export function hanRiver(PIXI,atlas,layers,map) {
  const base=paintedBase(PIXI,atlas,layers,map);
  const {root,markCrossings}=base;
  const water=root.addChild(new PIXI.Graphics());
  const east=[[1002,337],[1122,369],[1235,366],[1340,324],[1480,258]];
  const west=[[336,365],[433,389],[551,366],[675,329],[787,308]];
  const fleet=[];
  if(atlas.junk){
    const texture=atlas.from(atlas.junk);
    texture.source.autoGenerateMipmaps=true;
    for(const [arc,width,period,phase] of [[east,46,47,.49],[east,31,47,.31],[west,36,53,.29]]){
      const boat=root.addChild(new PIXI.Sprite(texture));
      boat.anchor.set(.5,.83);
      boat.scale.set(width/texture.width);
      fleet.push({boat,arc,width,period,phase});
    }
  }
  function sail(t){
    for(const {boat,arc,width,period,phase} of fleet){
      const f=(t/period+phase)%1;
      const i=f*(arc.length-1), n=Math.floor(i), u=i-n;
      const [x,y]=arc[n], dx=arc[n+1][0]-x, dy=arc[n+1][1]-y;
      const a=x+dx*u, b=y+dy*u;
      const fade=Math.min(1,f*15,(1-f)*15);
      boat.position.set(a,b+Math.sin(t*2.4+phase*31)*.72);
      boat.rotation=.026*Math.sin(t*1.6+phase*21);
      boat.alpha=fade;
      water.ellipse(a,b+2,width*.41,width*.08).fill({color:0x063b39,alpha:.42*fade});
      for(let j=0;j<6;j++){
        const age=(t*.84+j/6)%1;
        const px=a-width*(.15+age*.61),py=b-(a-px)*dy/dx;
        const r=width*(.06+age*.22);
        for(const dir of [-1,1]){
          water.moveTo(px-3,py+dir*r).quadraticCurveTo(px,py+dir*r,px+4,py+dir*(r-1));
        }
        water.stroke({color:0xd9fff3,width:1,alpha:fade*(1-age)*.84});
      }
    }
  }
  const cloud=cloudTexture(atlas,88);
  const wisps=[[182,170,64],[358,85,242],[1070,48,283],[187,900,335],[1373,825,293],
    [220,466,34],[349,553,47],[368,512,30]].map(([x,y,w],i)=>{
    const sprite=root.addChild(new PIXI.Sprite(cloud));
    sprite.anchor.set(.5);
    return {sprite,x,y,w,i};
  });
  // Tiny foreground reeds and willow tips give the banks directional wind.
  const trees=[[440,269],[689,360],[745,348],[1044,370],[1103,400],[1233,425],[1458,325]];
  function animate(ms,gust){
    const t=ms*.001;
    for(const {sprite,x,y,w,i} of wisps){
      const smoke=i>=5;
      const f=(t*.21+i*.39)%1;
      sprite.x=x+(smoke?f*14*gust:Math.sin(t*.15+i)*w*.19);
      sprite.y=y+(smoke?14-f*50:Math.sin(t*.39+i)*4);
      sprite.width=w*(smoke ? .5+f : 1);
      sprite.height=w*(smoke ? .7+f : .35);
      sprite.alpha=smoke ? .62*Math.sin(f*Math.PI) : .32+.12*Math.sin(t*.72+i);
    }
    water.clear();
    sail(t);
    for(let i=0;i<16;i++){
      const f=(t*(.74+.12*(i%4))+i*.317)%1;
      const x=164+i%13+8*f,y=97+61*f;
      water.moveTo(x,y).lineTo(x+.8,y+10).stroke({color:0xeeffff,width:1.4,alpha:.6*Math.sin(Math.PI*f)});
      const r=((t*.8+i*.19)%1)*11;
      water.ellipse(x+Math.sin(i*8)*12,172+Math.cos(i*7)*4,r,r*.28)
        .stroke({color:0xebfffa,width:1,alpha:.36*(1-r/11)});
    }
    for(const [x,y] of trees) {
      for(let i=-4;i<=4;i++){
        const a=x+i*4,b=y+Math.abs(i)*2;
        const sway=gust*(2+Math.sin(t*2.5+a*.1)*2);
        water.moveTo(a,b).quadraticCurveTo(a+2+sway,b+7,a+sway,b+14+Math.sin(a)*4);
      }
      water.stroke({width:1.4,color:0xd2d457,alpha:.46});
    }
  }
  return Object.assign(base,{
    align(plane,standards){
      markCrossings(plane);
      const size=plane.world(map.width,map.height);
      root.scale.set(size.x/atlas.panorama.width,size.y/atlas.panorama.height);
      for(const [x,y] of [[588,484],[1148,481],[523,716],[1233,717],[675,417]]){
        standards.push({x:x*root.scale.x,y:y*root.scale.y});
      }
      animate(0,1);
    },
    animate
  });
}
