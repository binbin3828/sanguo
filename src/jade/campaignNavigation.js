import { chapters } from './campaignLabels.js';

// Keep drafts and navigation out of GameModel/save data. A suspended page
// owns its draft until back() resumes it, or a successful commit discards it.
const initial = () => ({
  commandMenu:null, mapPanel:null, confirmMonth:false, mapOrderDraft:null,
  pendingOrder:null, pendingDistribution:null, economyDraft:null,
  pendingItem:null, personnelReview:null, disposalSelection:[],
  generalId:null, generalSkillId:null, directPromotion:false, studyDraft:null, studySelection:[],
  studyCity:null, diplomacyAction:null, embassy:null, realm:null,
  rescue:null, supplyDraft:null, companyDraft:null, raidReview:false,
  cityTab:'overview', officerFilter:'all', intelTab:'tasks',
  talentFilter:'all', cityFilter:'owned', supplyTarget:null
});
const keys=['cityId',...Object.keys(initial())];
const panes='.command-body, .strategy-order-scroll, .world-panel-content, .month-end-body, .jw-order-choices';

function surface(app) {
  return app.querySelector('.month-end-dialog[open], .world-map-dialog[open], .strategy-command-overlay, .strategy-order-overlay') || app;
}

function mark(app,trigger) {
  const root=surface(app);
  const dataset={...trigger?.dataset};
  const action=dataset.action;
  return {
    action,dataset,
    scroll:[...root.querySelectorAll(panes)].map(p=>[p.scrollLeft,p.scrollTop]),
    expanded:[...root.querySelectorAll('details')].flatMap((d,i)=>d.open?[i]:[])
  };
}

function resume(app,bookmark) {
  const root=surface(app);
  root.querySelectorAll('details').forEach((d,i)=>{
    if(bookmark.expanded.includes(i))d.open=true;
  });
  root.querySelectorAll(panes).forEach((pane,i)=>{
    const position=bookmark.scroll[i];
    if(position)[pane.scrollLeft,pane.scrollTop]=position;
  });
  const trigger=[...root.querySelectorAll('[data-action]:not(:disabled)')].find(b=>
    b.dataset.action===bookmark.action && Object.keys(bookmark.dataset).every(k=>b.dataset[k]===bookmark.dataset[k]));
  (trigger || root.querySelector('[aria-pressed="true"]:not(:disabled), header button, .play-city-main'))?.focus({preventScroll:true});
}

export function campaignNavigation(app,ui) {
  const pages=[];
  let focus=null;
  function push(trigger) {
    const state=Object.fromEntries(keys.map(key=>[key,ui[key]]));
    pages.push({state,bookmark:mark(app,trigger)});
  }
  function back(until=()=>true){
    if(!pages.length)return false;
    let frame;
    do frame=pages.pop(); while(pages.length && !until(frame.state));
    Object.assign(ui,frame.state);
    focus=frame.bookmark;
    return true;
  }
  return {
    push,back,
    open(trigger,next) {
      push(trigger);
      Object.assign(ui,initial(),next);
    },
    reset(){
      pages.length=0;
      focus=null;
      Object.assign(ui,initial());
    },
    // Direct chapter switches move the map selection too. A chapter opened
    // from a report or a city detail must leave that parent's context intact.
    selectCity(id){
      ui.cityId=id;
      if(pages.length===1 && Object.hasOwn(chapters,ui.commandMenu))pages[0].state.cityId=id;
    },
    get previous(){return pages.at(-1)?.state;},
    get mapCity(){return pages[0]?.state.cityId ?? ui.cityId;},
    get label(){
      const state=pages.at(-1)?.state;
      if(state?.confirmMonth)return '返回月末';
      if(state?.mapPanel)return state.mapPanel==='food'?'返回粮账':
        state.mapPanel==='destinations'?'返回选城':'返回邻城';
      if(state?.pendingOrder)return '返回选将';
      if(state?.mapOrderDraft)return '返回选城';
      const names={...chapters,'realm-edit':'托管设置',relief:'粮道',city:'详情',world:'天下',intel:state?.intelTab==='tasks'?'待办':'奏报',
        talents:'武将管理',academy:'培养',general:'武将',realm:'城池管理',disposal:'处置',
        items:'道具管理',give:'赏赐道具',discoveries:'访贤问宝','treasure-book':'宝物簿',
        distribution:'分配兵力',donors:'供粮城',origins:'出发城',captives:'俘虏',
        'diplomacy-targets':'目标列表',exchange:'修改',transport:'修改',company:'编队'};
      return state?.commandMenu ? names[state.commandMenu]?'返回'+names[state.commandMenu]:'上一步' : '返回地图';
    },
    restore(){
      // A report can temporarily cover a native monthly confirmation.
      if(!focus || ui.report || ui.worldReport)return;
      resume(app,focus);
      focus=null;
    }
  };
}
