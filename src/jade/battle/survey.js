// Per-axis registration marks measured on the deposited paintings. Each pair
// maps a reference pixel to a grid line (integer) or cell centre (half).
// Maintain the same authored UVs for the map, preview and the touch targets.
const marks = {
  西凉:[330,292,[102,8.5,242,20.5],[139,15.5,246,27.5]],
  北平:[330,192,[167,18.5],[81,14.5]],
  襄平:[330,170,[121,14,165,18,249,26.5],[38,6.5,82,13.5,124,20.5]],
  安定:[281,312,[136,12.5],[179,23.5]],
  晋阳:[330,211,[162,16.5,220,23,249,26],[44,7.5,94,13.5,111,16.5,155,23.5]],
  平原:[330,173,[101,12,132,16,196,23.5],[39,6.5,89,14.5,107,18.5]],
  南皮:[330,165,[167,19.5],[90,13.5]],
  北海:[330,197,[180,18.5],[94,14.5]],
  天水:[330,191,[54,6.5,121,13.5,184,19.5,204,21.5],[66,11.5,85,14.5,102,17.5]],
  河内:[330,141,[104,13.5,168,21.5,225,28.5],[49,9.5,84,17,98,19]],
  长安:[330,223,[84,10.5,112,14.5,175,21.5,231,26.5,256,30.5],[41,9.5,57,11.5,77,15.5,105,20.5,134,24.5]],
  邺:[330,306,[120,11.5,205,18.5,216,19.5,258,24.5],[72,10.5,140,19.5,166,24.5,221,30.5]],
  濮阳:[330,227,[164,17.5],[93,15.5,121,21.5]],
  徐州:[330,207,[80,9.5,132,15.5,171,19.5,196,22.5,266,30.5],[74,13.5,97,17.5,112,20.5]],
  汉中:[318,312,[166,15.5],[165,21.5]],
  洛阳:[330,221,[80,10.5,119,13.5,138,15.5,188,21.5,197,22.5],[53,8.5,63,9.5,102,16,138,21.5]],
  许昌:[330,208,[122,14.5,150,17.5,165,19.5,208,24.5],[65,12.5,94,16.5,123,21.5]],
  小沛:[330,300,[164,14.5],[145,17.5]],
  下邳:[330,174,[137,15.5,147,16.5,198,22.5,239,27.5,265,30.5],[42,7.5,58,9.5,79,13.5,105,17.5]],
  梓潼:[303,312,[171,15.5],[161,19.5]],
  宛城:[330,277,[159,16.5],[156,21.5]],
  寿春:[330,190,[105,12.5,181,21.5,219,26.5],[70,13.5,122,20.5]],
  建业:[330,228,[124,14.5,156,17.5,249,28.5],[57,10.5,119,21.5,155,26.5]],
  吴:[330,174,[213,22.5],[90,13.5]],
  成都:[330,234,[102,11.5,158,17.5,218,23.5],[72,12.5,101,16.5,123,19.5,153,24.5]],
  棉竹:[330,170,[204,21.5],[90,13.5]],
  江夏:[330,202,[78,9.5,127,14.5,143,16.5,179,20.5,195,23.5,262,30.5],[42,7.5,72,11.5,90,15.5,116,20,136,22.5]],
  庐江:[330,200,[201,22.5],[64,11.5,111,17.5,132,21.5]],
  会稽:[284,312,[166,15.5],[175,21.5]],
  云南:[330,274,[125,10.5],[153,17.5]],
  巴郡:[330,176,[76,9.5,143,16.5,166,19.5,194,22.5],[77,13.5,100,17.5]],
  武陵:[330,194,[165,18.5,180,20,216,25,237,27],[58,9.5,95,16.5,123,20.5,155,26.5]],
  长沙:[330,203,[103,12.5,171,20.5],[55,9.5,94,15.5,125,21.5]],
  柴桑:[330,262,[89,9.5,117,12.5,168,17.5],[106,16.5,125,18.5,174,26.5]],
  零陵:[330,191,[96,10.5,156,16.5,180,19.5,190,20.5,208,22.5,219,23.5],[24,3.5,53,8.5,94,15,103,16.5,122,20,149,23.5]],
  桂阳:[330,178,[173,20.5],[98,17.5]],
  豫章:[330,233,[113,11.5,205,20.5],[130,20]]
};

function intervals(pairs,reference,cells,pixels){
  let left=0,start=0;
  const result=[];
  for(let i=0;i<=pairs.length;i+=2){
    const right=Math.round((pairs[i]??reference)*pixels/reference);
    const end=Math.round((pairs[i+1]??cells)*pixels/cells);
    result.push({left,start,length:right-left,span:end-start});
    left=right;start=end;
  }
  return result;
}

// One pass at scene creation. Snap destination edges to whole pixels to
// prevent seams, and use the same calibrated surface for the miniature.
export function paintSurvey(c,image,map){
  const spec=marks[map.cityName];
  if(!spec){c.drawImage(image,0,0);return;}
  const [w,h,u,v]=spec;
  const columns=intervals(u,w,map.width,image.width);
  const rows=intervals(v,h,map.height,image.height);
  for(const x of columns)for(const y of rows){
    c.drawImage(image,x.left,y.left,x.length,y.length,x.start,y.start,x.span,y.span);
  }
}

// Painted tower centres after the global survey, in north/south/west/east order.
// Opposite gates are staggered on these maps, so register each wall separately.
const towers={
  长安:[20.8,20.9,21.15,21.15],
  许昌:[19.4,19.4,17,17],
  成都:[17.6,17.6,18.25,18.25]
};

export function alignGates(c,map){
  const centers=towers[map.cityName];
  if(!centers)return;
  const gates=[];
  map.tiles.forEach((row,y)=>row.forEach((tile,x)=>{
    if(tile==='gate')gates.push({x:x+.5,y:y+.5});
  }));
  if(gates.length!==4)return;
  const cell={x:c.canvas.width/map.width,y:c.canvas.height/map.height};
  const patch=document.createElement('canvas');
  centers.forEach((center,i)=>{
    const horizontal=i<2, along=horizontal?'x':'y', across=horizontal?'y':'x';
    const gate=gates.reduce((a,b)=>(i%2?a[across]>b[across]:a[across]<b[across])?a:b);
    const delta=gate[along]-center;
    if(Math.abs(delta)<.3)return;
    const unit=cell[along], normal=cell[across];
    const start=Math.round((Math.min(center,gate[along])-2.55)*unit);
    // North-facing roof ridges extend above the wall line.
    const above=horizontal?1.95:1.05;
    const edge=Math.round((gate[across]-above)*normal);
    const length=Math.round((5.1+Math.abs(delta))*unit), depth=Math.round((above+1.05)*normal);
    const [x,y,w,h]=horizontal?[start,edge,length,depth]:[edge,start,depth,length];
    patch.width=w;patch.height=h;
    patch.getContext('2d').drawImage(c.canvas,x,y,w,h,0,0,w,h);
    // Keep the roof intact, taper the offset into adjacent masonry.
    const left=Math.round((center-.67)*unit)-start,right=Math.round((center+.67)*unit)-start;
    c.save();
    for(let r=0;r<depth;r++){
      const fade=Math.min(1,Math.min(r,depth-1-r)/(.38*normal));
      c.globalAlpha=fade*fade*(3-2*fade);
      const shift=Math.round(delta*unit);
      function strip(u,size,v,span){
        if(horizontal)c.drawImage(patch,u,r,size,1,x+v,y+r,span,1);
        else c.drawImage(patch,r,u,1,size,x+r,y+v,1,span);
      }
      strip(0,left,0,left+shift);
      strip(left,right-left,left+shift,right-left);
      strip(right,length-right,right+shift,length-right-shift);
    }
    c.restore();
  });
}
