// Screen-space flourishes for the slanted board. Original cue timings, hit
// resolution and per-skill animations remain owned by BattleEffects.
const tau = Math.PI * 2;
const clip = v => Math.min(1, Math.max(0,v));
const smooth = v => (1 - (1 - clip(v)) ** 3);

function orbit(ctx, point, unit, t, palette) {
  const rise = Math.sin(Math.PI*t);
  ctx.save();
  ctx.translate(point.x, point.y + unit*.05);
  ctx.scale(unit*(.3+.54*smooth(t)),unit*(.16+.31*smooth(t)));
  ctx.globalAlpha=rise*.92;
  ctx.rotate(t*1.5);
  for(let i=0;i<8;i++){
    ctx.rotate(tau/8);
    ctx.beginPath();
    ctx.arc(0,0,1,.11,.74);
    ctx.strokeStyle=palette[2];
    ctx.lineWidth=.08;
    ctx.stroke();
    ctx.lineWidth=.045;
    ctx.strokeStyle=palette[1];
    ctx.stroke();
    for(let n=0;n<3;n++){
      const y=.58+.12*n;
      ctx.beginPath();ctx.moveTo(-.19,y);ctx.lineTo(.19,y);
      ctx.lineWidth=.063;ctx.strokeStyle=palette[n===2?1:0];ctx.stroke();
    }
    ctx.fillStyle=palette[0];
    ctx.fillRect(-.05,1.03,.1,.1);
  }
  ctx.restore();
}

function glow(ctx,center,radius,color,opacity) {
  const gradient=ctx.createRadialGradient(center.x,center.y,0,center.x,center.y,radius);
  gradient.addColorStop(0,color);
  gradient.addColorStop(.5,color+'90');
  gradient.addColorStop(1,color+'00');
  ctx.fillStyle=gradient;
  ctx.globalAlpha=opacity;
  ctx.fillRect(center.x-radius,center.y-radius,2*radius,2*radius);
}

// Broken metallic sparks for impact, rising gold flecks for elemental tactics.
function bloom(ctx, p, unit, progress, palette, cast) {
  const life=1-progress;
  const center={x:p.x,y:p.y-unit*.37};
  glow(ctx,center,(cast?1.24:.86)*unit, palette[1], life*life*.94);
  ctx.save();
  ctx.translate(center.x,center.y);
  ctx.scale(unit,unit);
  for(let i=0;i<(cast?20:12);i++){
    const a=i*2.39996, radius=(.18+.93*smooth(progress))*(.49+i%5*.18);
    const x=radius*Math.cos(a);
    const y=radius*Math.sin(a)*.54 + progress*(cast?-.77:-.63)+(cast?0:progress**2*.92);
    const len=(cast?.06:.185)*life;
    ctx.save();
    ctx.translate(x,y);ctx.rotate(cast?progress*4+i:a);
    ctx.globalAlpha=life;
    ctx.beginPath();ctx.moveTo(-len,0);ctx.lineTo(0,.026);ctx.lineTo(len,0);ctx.lineTo(0,-.026);
    ctx.fillStyle=palette[i%2];ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function decorateImpact(ctx,{attack,cue,from,to,hits,cell,time,contact,failed}){
  if (!attack&&!cue) return;
  const palette=cue?.palette||['#fff8d7','#ffd165','#903321'];
  const phase=(time-contact)/(cue?430:320);
  if (phase>1 || cell<=0) return;
  ctx.save();
  if(cue&&contact>0&&time<contact+85) {
    orbit(ctx,from,cell,time/(contact+85),palette);
    ctx.globalCompositeOperation='screen';
    glow(ctx,{x:from.x,y:from.y-cell*.52},cell,palette[1],.25*Math.sin(Math.PI*time/(contact+85)));
  }
  if(!failed&&phase>=0){
    ctx.globalCompositeOperation='screen';
    for(const target of hits.length?hits:[to])bloom(ctx,target,cell,phase,palette,!!cue);
  }
  ctx.restore();
}
