// Pure positional queries are shared by combat, previews and AI hypothetical moves.
// A formation of three or more needs only two members, and cannot stack with itself.
export const bonds = [
  ['peach','桃园结义',['刘备','关羽','张飞'],'同场入阵，已习得战法者战意 +16。相邻时每轮恢复 2 点计谋点。'],
  ['tigers','五虎协击',['关羽','张飞','赵云','马超','黄忠'],'两格内有另一位五虎将，普攻伤害提高 8%。'],
  ['phoenix','卧龙凤雏',['诸葛亮','庞统'],'相距三格内，伤兵类普通计谋威力提高 12%，围攻除外。'],
  ['jade','江东双璧',['孙策','周瑜'],'相距三格内，孙策普攻伤害提高 10%，周瑜伤兵类普通计谋和赤壁业火的直接伤害提高 12%，围攻除外。'],
  ['guards','虎卫互护',['典韦','许褚'],'相邻时，所受直接普攻伤害降低 12%。'],
  ['hebei','河北双雄',['颜良','文丑'],'两人紧邻同一敌军且分立两侧，普攻该敌军时伤害提高 18%。'],
  ['qiao','二乔同心',['大乔','小乔'],'新一轮相距两格内，未受控的一方替另一方解除一种石阵、混乱、定身或禁言。'],
  ['guan','父子同袍',['关羽','关平'],'相邻时，所受直接普攻伤害降低 10%。'],
  ['mentor','薪火相传',['诸葛亮','姜维'],'月底同城效力且诸葛亮等级更高，未满级的姜维额外获得 6 点经验。'],
  ['xiahou','夏侯并辔',['夏侯惇','夏侯渊'],'相距两格内，普攻伤害提高 8%。'],
  ['south','南中伉俪',['孟获','祝融夫人'],'相距两格内，所受直接普攻伤害降低 8%。'],
  ['hefei','合肥三将',['张辽','乐进','李典'],'守城时相距两格内，所受直接普攻伤害降低 10%。']
].map(([id,title,names,rule])=>({id,title,names,rule}));
const byName=new Map();
for(const b of bonds)for(const name of b.names){
  if(!byName.has(name))byName.set(name,[]);
  byName.get(name).push(b);
}
export const bondsFor=name=>byName.get(name)||[];
const gap=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const present=u=>u.personId!=null && u.troops>0 && !u.status?.rout;
const ready=u=>present(u) && !u.status?.stone && !u.status?.confusion;
const defending=(battle,side)=>side===(battle.mode==='defend'?'player':'enemy');
const paired=(b,team)=>b.names.filter(n=>team.some(u=>u.name===n)).length>=2;

export function teamBonds(team,defense){
  return bonds.filter(b=>b.id!=='mentor' && (b.id!=='hefei'||defense) && paired(b,team));
}

export function friend(battle,u,b,radius){
  return battle.units.find(p=>p.side===u.side && p.name!==u.name && b.names.includes(p.name) && ready(p) && gap(u,p)<=radius);
}

export function attackBondFactor(battle,u,target,notes,onBond,offenseOnly=false){
  if(!battle.bondRules || !present(u) || !present(target) || target.side===u.side)return 1;
  let factor=1;
  for(const b of bondsFor(u.name)){
    let boost=0;
    if(b.id==='tigers'||b.id==='xiahou')boost=8;
    if(b.id==='jade' && u.name==='孙策')boost=10;
    if(b.id==='hebei' && gap(u,target)===1)boost=18;
    if(!boost)continue;
    const p=friend(battle,u,b,b.id==='jade'?3:2);
    if(!p || (b.id==='hebei' && (p.x+u.x!==2*target.x || p.y+u.y!==2*target.y)))continue;
    factor*=1+boost/100;
    notes?.push(b.title);
    onBond?.(b.id,u,p);
  }
  if(offenseOnly)return factor;
  for(const b of bondsFor(target.name)){
    const reduction=b.id==='guards'?12:b.id==='guan'?10:b.id==='south'?8:
      b.id==='hefei' && defending(battle,target.side)?10:0;
    const p=reduction && friend(battle,target,b,b.id==='guards'||b.id==='guan'?1:2);
    if(p){
      onBond?.(b.id,target,p);
      factor*=1-reduction/100;
      notes?.push(b.title+'护持');
    }
  }
  return factor;
}

export function spellBond(battle,u,id,skill){
  if(!battle.bondRules || !present(u) || skill.target!=='enemy' || !skill.power || id==='surround' ||
    (skill.resolveCost && id!=='redCliffs'))return;
  return bondsFor(u.name).find(b=>(b.id==='phoenix'||(b.id==='jade'&&u.name==='周瑜')) && friend(battle,u,b,3));
}

export function openBonds(battle,log,onBond){
  if(battle.bondRules || !battle.cityDefense || battle.deployment)return;
  battle.bondRules=1;
  for(const side of ['player','enemy']){
    const team=battle.units.filter(u=>u.side===side && present(u));
    const available=teamBonds(team,defending(battle,side));
    if(!available.length)continue;
    const peach=available.find(b=>b.id==='peach');
    const joined=[];
    if(peach)for(const u of team){
      if(peach.names.includes(u.name) && u.resolve!=null){
        if(u.resolve<100)onBond?.(peach.id,u,team.find(p=>p.name!==u.name && peach.names.includes(p.name)));
        u.resolve=Math.min(100,u.resolve+16);
        joined.push(u.name);
      }
    }
    log((side==='player'?'我军':'敌军')+'同袍 · '+available.map(b=>b.title).join('、')+
      (joined.length?'，'+joined.join('、')+'战意 +16':'')+'。');
  }
}

const controls=['stone','confusion','bind','silence'];
export function refreshBonds(battle,log,onBond){
  if(!battle.bondRules)return;
  for(const u of battle.units){
    if(!present(u))continue;
    for(const b of bondsFor(u.name)){
      if(b.id==='peach' && u.mp<u.maxMp){
        const p=friend(battle,u,b,1);
        if(!p)continue;
        onBond?.(b.id,u,p);
        const gain=Math.min(2,u.maxMp-u.mp);
        u.mp+=gain;
        log(b.title+' · '+u.name+'恢复 '+gain+' 点计谋点。');
      }
      if(b.id==='qiao'){
        const key=controls.find(k=>u.status?.[k]);
        if(!key)continue;
        const p=friend(battle,u,b,2);
        if(!p || controls.some(k=>p.status?.[k]) || p.status?.dread)continue;
        delete u.status[key];
        onBond?.(b.id,u,p);
        if(key==='stone')delete u.stoneSource;
        log(b.title+' · '+p.name+'为'+u.name+'解除异常。');
      }
    }
  }
}

// Decide before monthly promotions so that roster order cannot change the outcome.
export function studentFor(city){
  const serving=name=>city.generals.find(g=>g.name===name && g.status==='active' && g.owner && g.owner===city.owner);
  const mentor=serving('诸葛亮'),student=serving('姜维');
  return mentor && student && mentor.level>student.level ? student : null;
}
