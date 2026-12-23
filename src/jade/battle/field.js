import { presentation } from '../../game/Presentation.js';
import { isSiege } from '../../game/SiegeScene.js';
import { drawWorks } from './works.js';
import { terrainHold, enemyCoverage, drawCoverage, puyangRect } from './puyang.js';
import { loadPixi } from '../pixi.js';
import { observeSize } from '../webview.js';
import { alive } from '../../game/BattleCore.js?v=20261212-joint-defense';
import { TILE_SIZE, dragThreshold, cameraFor, add, delta, interpolate, point, scale } from './projection.js';
import { prepareGround } from './ground.js';
import { landscape, hull } from './landscape.js';
import { armyLayers } from './units.js';
import { battlefieldAtlas } from './atlas.js';
import { atmosphere } from './atmosphere.js';
import { mapInset } from './overview.js';
import { terrainGuide } from './terrainGuide.js';

const reduced = () => presentation.quality==='light'||matchMedia('(prefers-reduced-motion:reduce)').matches;
const size = element => [Math.max(80,element.clientWidth), Math.max(80,element.clientHeight)];
const resolution = (w,h) => presentation.quality==='light'?1:Math.max(1,Math.min(3,Math.max(1.5,window.devicePixelRatio || 1),
  Math.sqrt(3600000/(w*h))));
const $ = (parent, selector) => parent.querySelector(selector);
const conceal = (element, hidden) => { if (element) element.hidden=hidden; };


function cameraUI(state, view) {
  const {camera,army,redraw} = state;
  const shell = view.closest('.battle-shell');
  const frame = view.closest('.battle-map-frame');
  const tray=document.createElement('div');
  tray.className='jade-camera';
  tray.setAttribute('role','group');
  tray.setAttribute('aria-label','战场视角');
  tray.innerHTML='<button data-lens="plus" aria-label="放大战场">＋</button>'+
    '<button data-lens="minus" aria-label="缩小战场">−</button>'+
    '<button data-lens="overview" aria-label="俯瞰全境" title="俯瞰全境">'+
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M6 12l6-4 6 4-6 4z"/></svg></button>';
  tray.insertAdjacentHTML('beforeend','<button type="button" data-lens="home" aria-label="恢复开场视角" title="恢复开场视角">复位</button>');
  const hint=document.createElement('div');
  hint.className='jade-overview-hint';
  hint.textContent=state.map.width+' × '+state.map.height+'　点图放大';
  frame.append(tray,hint);
  const note=$(shell,'.battle-instruction');
  if(state.guide){
    note.insertAdjacentHTML('beforeend','<button type="button" data-lens="terrain" title="标明地形和可移动格防御变化" aria-pressed="'+!!state.detail+'">地形</button>');
    const hint=$(note,'.battle-instruction-text');
    if(state.detail)hint.textContent='防御变化 · 斜纹禁行';
  }
  note.insertAdjacentHTML('beforeend','<button type="button" data-lens="grid" title="切换地面网格"></button><button type="button" data-lens="names" title="切换武将名牌"></button>');
  if(isSiege(state.map)){
    terrainHold(view,state);
    tray.id='puyang-camera';
    tray.hidden=true;
    note.insertAdjacentHTML('beforeend','<button type="button" data-lens="danger" aria-label="显示敌军原地及移动后普攻范围" aria-pressed="'+!!state.danger+'">敌势</button>');
    const key=document.createElement('div');
    key.className='reed-threat-key';
    key.textContent='普攻威胁　红╱原地　金╲移后';
    key.hidden=!state.danger;
    frame.append(key);
    note.insertAdjacentHTML('beforeend','<button type="button" data-lens="tools" aria-controls="puyang-camera" aria-expanded="false">视角</button>');
  }
  const {signal}=state.binding;
  $(shell,'.battle-overview-map')?.addEventListener('keydown',event=>{
    if(event.key==='Enter'||event.key===' '){
      event.preventDefault();
      event.currentTarget.click();
    }
  },{signal});
  // Keep one tab stop for the board. Arrow keys follow the grid.
  const tiles=state.tiles;
  const focused=view.querySelector('.tile:focus');
  let tab=focused||view.querySelector('.tile.selected,.tile.player')||tiles[0];
  for(const tile of tiles)tile.tabIndex=tile===tab?0:-1;
  function mark(tile){
    if(tab)tab.tabIndex=-1;
    tab=tile;tab.tabIndex=0;
    const q=point(+tile.dataset.x,+tile.dataset.y);
    // Restoring keyboard focus after loading must not undo the opening frame.
    const p=camera.project(q);
    if(camera.inOverview || p.x<24 || p.x>camera.width-24 || p.y<38 || p.y>camera.height-24)camera.frame([q]);
    state.keyFocus.clear().poly(hull(camera.plane.corner(q.x,q.y))).stroke({color:0x432605,width:6})
      .poly(hull(camera.plane.corner(q.x,q.y))).stroke({color:0xffec69,width:3});
    redraw();
  }
  view.addEventListener('keydown',event=>{
    const vector={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[event.key];
    if(!vector||!event.target.matches('.tile'))return;
    event.preventDefault();
    if(state.casting||state.marching)return;
    const [dx,dy]=vector;
    const x=+event.target.dataset.x+dx,y=+event.target.dataset.y+dy;
    if(x<0||x>=state.map.width||y<0||y>=state.map.height)return;
    const next=tiles[y*state.map.width+x];
    if(!next.disabled)next.focus({preventScroll:true});
  },{signal});
  shell.addEventListener('click',event=>{
    const key=event.target.closest('button[data-lens]')?.dataset.lens;
    if (!key||state.marching||state.casting) return;
    if(key==='terrain'){
      state.detail=!state.detail;
      $(note,'[data-lens=terrain]').setAttribute('aria-pressed',String(state.detail));
      const hint=$(note,'.battle-instruction-text');
      hint.textContent=state.detail?'防御变化 · 斜纹禁行':hint.title;
      state.lastZoom=null;
    }
    if(key==='danger'){
      state.danger=!state.danger;
      $(note,'[data-lens=danger]').setAttribute('aria-pressed',String(state.danger));
      $(frame,'.reed-threat-key').hidden=!state.danger;
      state.showCoverage();
    }
    if(key==='tools'){
      tray.hidden=!tray.hidden;
      shell.querySelector('[data-lens=tools]').setAttribute('aria-expanded',String(!tray.hidden));
      state.labelLayout=state.lastZoom=null;
    }
    if(key==='plus'||key==='minus')camera.zoomAt(point(camera.width/2,camera.height/2),key==='plus'?1.22:1/1.22);
    if(key==='home'){
      state.saved=null;
      state.resetView();
    }
    if(key==='names')state.names=(state.names+1)%3;
    if(key==='grid')state.grid=!state.grid;
    if(key==='overview'){
      if(camera.inOverview)camera.view(state.saved?.center||state.anchor(),state.saved?.zoom||camera.scale);
      else {
        state.saved={center:camera.center,zoom:camera.zoom};
        camera.view(camera.middle,camera.fit);
      }
    }
    redraw();
  },{ signal });

  const pointers = new Map();
  const location = e => {const r=view.getBoundingClientRect();return point(e.clientX-r.left,e.clientY-r.top);};
  const distance = () => {const [a,b]=pointers.values();return Math.hypot(b.x-a.x,b.y-a.y);};
  let down=null,pinch=null,drag=false;
  view.onpointerdown=e=>{
    if(e.button!==0||state.marching||state.casting)return;
    const p=location(e);
    pointers.set(e.pointerId,p);
    if(pointers.size===1){down={p,center:camera.center};drag=false;}
    else {down=null;drag=true;pinch=distance();}
  };
  view.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    const q=location(e);pointers.set(e.pointerId,q);
    if(pointers.size===2){
      const [a,b]=pointers.values(),w=distance();
      if(w>3&&pinch>3)camera.zoomAt(interpolate(a,b,.5),w/pinch);
      pinch=w;
    } else if(down){
      const d=delta(down.p,q);
      if(!drag&&Math.hypot(d.x,d.y)<dragThreshold(e))return;
      drag=true;
      camera.pan(camera.plane.inverse(add(camera.plane.at(down.center),scale(d,1/camera.zoom))));
    }
    if(!view.hasPointerCapture(e.pointerId))view.setPointerCapture(e.pointerId);
    redraw();
  };
  view.onpointerup=view.onpointercancel=e=>{pointers.delete(e.pointerId);down=null;};
  view.addEventListener('click',event=>{
    if(event.detail===0)return;
    if(drag||state.marching||state.casting){
      event.preventDefault();event.stopPropagation();return;
    }
    const p=location(event);
    if(camera.inOverview||camera.zoom<(isSiege(state.map) ? .38 : .47)){
      event.preventDefault();event.stopPropagation();
      camera.view(camera.unproject(p),camera.scale);
      redraw();
      return;
    }
    const tile=army.hit(p);
    if(!tile && army.hitCore(p)){
      event.preventDefault();event.stopPropagation();
      $(shell,'[data-action=battle-focus-city]').click();
      return;
    }
    if (tile && tile!==event.target.closest('.tile')) {
      event.preventDefault();event.stopPropagation();tile.click();
    }
  },{capture:true,signal});
  view.addEventListener('wheel',event=>{
    event.preventDefault();
    if (state.marching||state.casting) return;
    camera.zoomAt(location(event),Math.exp(-event.deltaY*.0017));
    redraw();
  },{passive:false,signal});
  view.addEventListener('focusin',event=>{
    if(event.target.matches('.tile:focus-visible'))mark(event.target);
  },{signal});
  view.addEventListener('focusout',()=>{state.keyFocus.clear();redraw();},{signal});
  state.keyFocus.clear();
  if(focused?.matches(':focus-visible'))mark(focused);
  // Some browsers scroll a transformed element into view for keyboard focus.
  // Its scroll offset must not diverge from the GPU projection.
  view.onscroll=()=>{view.scrollLeft=view.scrollTop=0;};
}

async function initialize(view,battle,month) {
  const PIXI=await loadPixi();
  const {map}=battle;
  const renderer=new PIXI.Application();
  const camera=cameraFor(map,...size(view));
  const textureJob=battlefieldAtlas(PIXI,battle.units,map,month);
  const options={
    width:camera.width,height:camera.height,autoStart:false,backgroundAlpha:0,
    antialias:presentation.quality!=='light',autoDensity:true,resolution:resolution(camera.width,camera.height)
  };
  const surface=renderer.init({...options, preference:'webgl'}).catch(async () => {
    await renderer.init({...options,preference:'canvas'});
  });
  const [loaded,ready]=await Promise.allSettled([textureJob,surface]);
  if(ready.status==='rejected'){
    if(loaded.status==='fulfilled')loaded.value.dispose();
    throw ready.reason;
  }
  if(loaded.status==='rejected'){renderer.destroy(true);throw loaded.reason;}
  const atlas=loaded.value;
  const stage=renderer.stage.addChild(new PIXI.Container());
  const layers = {};
  for(const key of ['floor','shade','water','grid','ranges','scenery','banners','works','pins','labels','fx','pieces','signs']) {
    layers[key]=stage.addChild(new PIXI.Container());
  }
  renderer.canvas.className='jade-war-canvas';
  renderer.canvas.setAttribute('aria-hidden','true');
  const dangerLayer=isSiege(map)?layers.shade.addChild(new PIXI.Graphics()):null;
  const worksLayer=isSiege(map)?layers.works.addChild(new PIXI.Graphics()):null;
  let threats;
  let world,army,sky,inset,ground,guide;
  try {
    // Only missing artwork and incompatible old maps need procedural terrain.
    if(!atlas.panorama)ground=await prepareGround(map,month);
    inset=mapInset(map,ground,atlas);
    sky=atmosphere(PIXI,atlas,renderer.stage,layers.shade,map,month);
    world=landscape(PIXI,atlas,layers,map,month,ground,battle.mode==='defend');
    world.rebuild(camera.plane);
    if(map.terrainGuide)guide=terrainGuide(PIXI,atlas,layers,map);
    army=armyLayers(PIXI,atlas,layers,camera,world);
  } catch(error){
    renderer.destroy(true,{children:true});
    atlas.dispose();
    throw error;
  }

  let animation,resize,last=-100,dirty=true;
  const state={map,camera,world,army,guide,refresh,redraw,attach,dispose,grid:true,names:1,
    coverage(){return threats??=enemyCoverage(state.battle);},
    showCoverage(){
      if(!dangerLayer)return;
      dangerLayer.visible=!!state.danger;
      if(state.danger)drawCoverage(dangerLayer,camera.plane,map.width,state.coverage());
    },
    keyFocus:layers.fx.addChild(new PIXI.Graphics()),
    anchor(){return state.battle.units.find(u=>u.side==='player'&&alive(u))||map.objective;},
    resetView(opening=true){
      const selected=state.anchor();
      const focal=interpolate(selected,map.objective,camera.width/camera.height>1.24?.5:.23);
      const shift=point(0,camera.height*.045/camera.scale);
      camera.view(camera.plane.inverse(delta(camera.plane.at(focal),shift)),camera.scale);
      camera.frame([selected]);
      if(opening && isSiege(map)){
        camera.openReedbeds(selected);
      } else if(opening && atlas.panorama){
        // Include the first approach without letting touches shrink too far.
        const z=Math.max(.64,Math.min(.9,camera.height/(TILE_SIZE*16)));
        const half=camera.height/(2*TILE_SIZE*z);
        const center=interpolate(selected,map.objective,.16);
        const halfWidth=camera.width/(2*TILE_SIZE*z);
        center.x=halfWidth*2>map.width?camera.middle.x:Math.min(map.width-halfWidth-.5,Math.max(halfWidth-.5,center.x));
        center.y=Math.min(map.height-half-.5,Math.max(half-.5,center.y));
        camera.view(center,z);
        camera.frame([selected]);
      }
    },
    cameraForCue:{
      get cell(){return camera.zoom*48;},
      project(p){return camera.project(p);},
      focus(points){camera.frame(points);redraw();},
      pose(playing,effect){state.casting=playing;army.pose(effect);dirty=true;},
      impact(){army.impact();dirty=true;}
    },
    async march(unit,path,ms,onStep,rate) {
      state.marching=true;
      try {await army.march(unit,path,ms,state.view,redraw,onStep,rate);}
      finally {state.marching=false;}
    },
    refreshWeather(){
      refresh();redraw();
    },
    minimap(){inset.paint(state.shell,camera,state.battle);}
  };

  function refresh(){
    state.lastZoom=null;
    threats=null;
    if(worksLayer)drawWorks(worksLayer,camera.plane,state.battle);
    state.showCoverage();
    army.refresh(state.battle,state.buttons,state.busy,state.tiles);
    guide?.refresh(state.buttons);
    dirty=true;
  }
  function redraw() {
    const {x,y}=camera.offset;
    stage.position.set(x,y);stage.scale.set(camera.zoom);
    state.content.style.transform='matrix('+camera.matrix(48).join(',')+')';
    const z=camera.zoom;
    if (z!==state.lastZoom || state.names!==state.lastNames || state.grid!==state.lastGrid) {
      army.setStyle(state.names,state.detail);
      world.style(z,state.grid,state.names!==0&&!state.detail);
      guide?.style(z,state.grid,!!state.detail);
      const shell=state.shell;
      conceal($(shell,'.battle-minimap-button'),camera.inOverview ||
        (isSiege(map) && z<=camera.opening*1.05));
      // Measure stationary HUD elements only on layout or visibility changes.
      // A pan can then move the map labels without reading back DOM layout.
      const wide=z<(isSiege(map) ? .38 : .47);
      const display = (camera.inOverview ? 'overview' : wide ? 'wide' : 'near')+$(shell,'.battle-minimap-button').hidden;
      if (state.labelLayout!==display) {
        inset.layout(shell,camera);
        const origin=state.view.getBoundingClientRect();
        const tray=$(shell,'.jade-camera'),hint=$(shell,'.jade-overview-hint');
        tray.classList.remove('jade-camera-row');
        tray.style.left='';
        conceal(hint,!(camera.inOverview||wide));
        if(camera.inOverview){
          // Keep the full map scale. Move the controls only if their normal
          // position would cover a corner relief.
          const corners=[[0,0],[map.width,0],[map.width,map.height],[0,map.height]]
            .map(([x,y])=>camera.project(point(x-.5,y-.5)));
          const gap=70*z;
          const covered=({left,top,width,height},x=left-origin.left,y=top-origin.top)=>
            corners.some(p=>p.x>=x-gap&&p.x<=x+width+gap&&p.y>=y-gap&&p.y<=y+height+gap);
          if(covered(hint.getBoundingClientRect()))conceal(hint,true);
          if(covered(tray.getBoundingClientRect())){
            tray.classList.add('jade-camera-row');
            const row=tray.getBoundingClientRect(),room=origin.width-row.width;
            const left=[room/2,room-7,7].find(x=>!covered(row,x));
            tray.style.left=(left??room/2)+'px';
          }
        }
        state.obstacles=[];
        for(const control of shell.querySelectorAll('.jade-camera,.battle-minimap-button,.jade-overview-hint')){
          const r=control.getBoundingClientRect();
          if (r.width) state.obstacles.push({
            x:r.left-origin.left-4,y:r.top-origin.top-4,
            right:r.right-origin.left+4,bottom:r.bottom-origin.top+4
          });
        }
        state.labelLayout=display;
      }
      $(shell,'[data-lens=names]').textContent=['简名','全名','隐名'][state.names];
      $(shell,'[data-lens=grid]').textContent=state.grid?'隐格':'显格';
      state.lastZoom=z;state.lastNames=state.names;state.lastGrid=state.grid;
    }
    world.placeLabels(camera, state.obstacles);
    army.placeMarkers();
    state.minimap();
    dirty=true;
  }
  function frame(time) {
    if(!state.view.isConnected)return;
    animation=requestAnimationFrame(frame);
    if(document.hidden)return;
    const still=reduced();
    const tick=!still&&time-last>40;
    if (tick||dirty) {
      sky.animate(still?0:time,camera,state.battle.weather,still);
    }
    if(still&&dirty)world.animate(0,camera);
    if (tick) {
      last=time;
      if(camera.zoom>=.34 || atlas.panorama) {
        world.animate(time,camera);
        if(camera.zoom>=.34)army.idle(time);
        dirty=true;
      }
    }
    if(dirty){ renderer.render();dirty=false; }
  }
  function detach() {
    cancelAnimationFrame(animation);
    state.binding?.abort();
    resize?.disconnect();
  }
  function dispose() {
    detach();
    renderer.destroy(true,{children:true});
    atlas.dispose();
    if(ground)ground.width=ground.height=0;
  }
  function attach({viewport,battle,focus,busy,drawLegend}) {
    detach();
    const initial=!state.view;
    state.shell=viewport.closest('.battle-shell');
    state.view=viewport;state.battle=battle;state.busy=busy;
    state.binding=new AbortController();
    state.buttons=$(viewport,'.battle-grid');
    state.tiles=state.buttons.querySelectorAll('.tile');
    state.content=$(viewport,'.battle-map-content');
    state.lastZoom=null;
    state.labelLayout=null;
    viewport.classList.add('jade-viewport');
    viewport.scrollLeft=viewport.scrollTop=0;
    viewport.jadeLayer=state;
    viewport.prepend(renderer.canvas);
    const resizeScene=()=>{
      const [width,height]=size(viewport);
      const ratio=resolution(width,height);
      if(camera.width===width&&camera.height===height&&Math.abs(ratio-renderer.renderer.resolution)<.001)return;
      camera.resize(width,height);
      renderer.renderer.resize(width,height,ratio);
      state.labelLayout=null;
      state.lastZoom=null;
      redraw();
    };
    cameraUI(state,viewport);
    resizeScene();
    if(state.previewShift?.shifted===camera.center)camera.pan(state.previewShift.original);
    state.previewShift=null;
    if(initial){
      const selected=state.anchor();
      state.resetView(!busy && battle.turn===1 && !battle.units.some(u=>u.moved||u.acted));
      // A commander may switch to the second route while artwork loads.
      // Honour that explicit focus after computing the default opening frame.
      if(focus&&(focus.x!==selected.x||focus.y!==selected.y))camera.focus(focus);
    } else if(focus?.follow)camera.follow(focus);
    else if(focus)camera.focus(focus);
    // A skill tray or confirmation may cover the lower part of the map.
    // Keep the active pair on screen and restore the previous framing when
    // dismissed, unless the player changed their view in the meantime.
    const panel=$(state.shell,'.battle-context-panel');
    if(panel&&!camera.inOverview){
      const r=viewport.getBoundingClientRect(),p=panel.getBoundingClientRect();
      if(p.left<r.right-5&&p.top<r.bottom){
        const original=camera.center;
        const tiles=state.buttons.querySelectorAll('.tile.selected,.tile.preview-target');
        const active=[...tiles].map(t=>camera.project(point(+t.dataset.x,+t.dataset.y)));
        const bottom=Math.max(85,p.top-r.top-24);
        const covered=active.filter(pos=>pos.x>p.left-r.left-24&&pos.x<p.right-r.left+24);
        if(covered.length&&active.length){
          const dy=Math.min(Math.max(...covered.map(k=>k.y))-bottom,Math.min(...active.map(k=>k.y))-70);
          if(dy>0) {
            camera.pan(camera.plane.inverse(add(camera.plane.at(camera.center),point(0,dy/camera.zoom))));
            state.previewShift={original,shifted:camera.center};
          }
        }
      }
    }
    refresh();redraw();
    if($(state.shell,'[data-terrain-legend]')){
      const rect=atlas.panorama && isSiege(map) ? puyangRect(map) : undefined;
      drawLegend(atlas.panorama || ground,map,rect);
      inset.legend(state.shell);
    }
    resize=observeSize(viewport,resizeScene);
    frame(performance.now());
  }
  return state;
}

// The host replaces the battle HTML after each action. Reattach a single
// existing GPU scene across renders, including the model's immutable replay
// snapshots. Avoid leaking previous maps when the campaign queues a new siege.
let session=null;
export function releaseBattlefield() {
  const previous=session;
  session=null;
  previous?.scene?.dispose();
}

export async function mountBattlefield({viewport,battle,month,focus,busy,drawLegend,fallback}) {
  const key=JSON.stringify([presentation.quality,battle.toId,battle.fromId,battle.mode,battle.map.cityName,
    battle.map.scene,battle.map.tiles,battle.map.deployments,month,battle.units.map(u=>u.name)]);
  if(key!==session?.key) {
    releaseBattlefield();
    session={key,ready:initialize(viewport,battle,month)};
  }
  const job=session;
  try {
    if (!job.scene) {
      viewport.classList.add('jade-waiting');
      viewport.setAttribute('aria-busy','true');
      const next=await job.ready;
      if(job!==session) {
        if(!job.disposed)next.dispose();
        job.disposed=true;
        return;
      }
      job.scene=next;
    }
    if (!viewport.isConnected) return;
    job.scene.attach({viewport,battle,focus,busy,drawLegend});
  } catch(error){
    if(job!==session||!viewport.isConnected)return;
    console.warn('立体战图不可用，返回平面战图',error);
    viewport.classList.remove('jade-viewport');
    viewport.jadeLayer=null;
    viewport.querySelector('.battle-map-content')?.style.removeProperty('transform');
    const shell=viewport.closest('.battle-shell');
    for(const item of shell.querySelectorAll('.jade-camera,.jade-war-canvas,.jade-overview-hint,.reed-threat-key,.march-preview,.battle-instruction button[data-lens]'))item.remove();
    conceal($(shell,'.battle-minimap-button'),false);
    releaseBattlefield();
    await fallback();
  } finally {
    viewport.classList.remove('jade-waiting');
    viewport.removeAttribute('aria-busy');
  }
}
