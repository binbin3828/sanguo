import {monthIndex} from './Recovery.js';
import {difficultyOf} from './Difficulty.js';
import {commonEnemies, relation, warnCoalition} from './Treaties.js';
import {proposeAI} from './Diplomacy.js';
import {rulerStyle} from './RivalStrategy.js';

import {allied, friendly, politicalMap, willingness} from './ForeignPolicy.js';
export {willingness};

const engaged=(bond,now)=>bond.treaty?.target && now<bond.treaty.campaignUntil;
const paired=(record,a,b)=>record.a===a && record.b===b || record.a===b && record.b===a;
const recentLetter=(d,a,b,now)=>d.history.some(h=>paired(h,a,b) && now-h.month<7 &&
  ['envoy','decline','campaign'].includes(h.kind));

function activePartners(game,map,name,now) {
  return [...map.keys()].filter(b=>b!==name && engaged(relation(game,name,b),now));
}

// A proposal goes to the player, never on their behalf. The order between
// two rivals depends on their incentives, not the identity of the human.
function pairOrder(game,a,b) {
  return a===game.player || b!==game.player && rulerStyle(b).envoy>rulerStyle(a).envoy
    ? {from:b,to:a} : {from:a,to:b};
}

function dominantPower(game,map) {
  const [first,next]=map.values();
  const level=difficultyOf(game.state).id;
  // Threats are evaluated from public borders, for every ruler alike.
  if(level==='novice' && first.count<10)return null;
  // Assuming a royal title is public. Neighbours may now challenge a
  // joint leader, but only through the usual warning and treaty checks.
  const crowned=game.state.saga?.rank&&map.get(game.player);
  if(crowned&&crowned.count>=10&&crowned.count>=first.count&&map.size>=3)return crowned;
  if(level==='expert' && map.size>=3 && first.count>=6 &&
    first.count>=next.count+2 && first.count*5>=next.count*6)return first;
  if(!game.state.diplomacy.stage || map.size<3 || first.count<6 ||
    first.count<next.count+2 || first.count*4<next.count*5) return null;
  return first;
}

function coalition(game,map,now,events) {
  const d=game.state.diplomacy;
  const leader=dominantPower(game,map);
  if(!leader) return;
  const target=leader.name;
  const limit=d.stage===3 || difficultyOf(game.state).id==='expert' && leader.count>=12?2:1;
  if(d.treaties.filter(t=>t.target===target && t.campaignUntil>now).length>=limit) return;
  const eligible=[...map.values()].filter(r=>r.fronts.has(target) &&
    !activePartners(game,map,r.name,now).length);
  const pairs=[];
  for(let i=0;i<eligible.length;i++) for(const right of eligible.slice(i+1)) {
    const left=eligible[i];
    const {from,to}=pairOrder(game,left.name,right.name);
    const bond=relation(game,from,to);
    if(bond.retry>now || bond.treaty?.kind==='truce' || recentLetter(d,from,to,now) ||
      d.inbox.some(p=>p.from===from && p.to===to) ||
      !commonEnemies(game,from,to).includes(target)) continue;
    const letter={from,to,target,kind:'campaign',motive:target+'已据'+leader.count+'城。请从两境并进，分其兵力。'};
    if(!willingness(game,{...letter,from:to,to:from},map).accept ||
      to!==game.player && !willingness(game,letter,map).accept) continue;
    const warning=d.warnings.find(w=>paired(w,from,to) && w.target===target && now<w.until);
    const score=friendly(bond)+(allied(bond)?45:0)+rulerStyle(from).envoy+rulerStyle(to).envoy+
      Math.min(left.count,right.count)*3;
    pairs.push({letter,warning,score});
  }
  // Give the threatened faction a full turn to negotiate with either ruler.
  // Re-evaluate eligibility instead of blindly committing last month's plan.
  const ready=pairs.find(p=>p.warning && now>p.warning.month);
  if(ready) return proposeAI(game,ready.letter,events) ? ready.letter : null;
  const pending=d.warnings.some(w=>w.target===target && now<w.until) ||
    d.inbox.some(p=>p.kind==='campaign' && p.target===target);
  if(pending || !pairs.length) return;
  const {from,to}=pairs.sort((a,b)=>b.score-a.score)[0].letter;
  warnCoalition(game,from,to,target,events);
}

function priorities(game,own) {
  // Only assess the envoy's own stores. The transaction layer separately
  // verifies whether the addressee can actually provide or receive relief.
  const cities=game.cities.filter(c=>c.owner===own.name);
  const front=cities.filter(c=>game.adjacent(c).some(n=>own.fronts.has(n.owner)));
  const lost=game.cities.some(c=>c.lostBy===own.name && monthIndex(game.state)-c.lostMonth<=3);
  const needs=front.some(c=>c.famine || c.food<100 || game.foodOutlook(c).needed)?'food':
    front.some(c=>c.money<40)?'money':front.some(c=>game.totalTroops(c)<800)?'troops':null;
  const spare=cities.some(c=>!c.calamity && !c.famine && c.food>900 && game.foodOutlook(c).minimum>500);
  return {needs,lost,spare,wealthy:cities.some(c=>!c.famine && c.money>=380)};
}

function candidates(game,map,now) {
  const {inbox,history,warnings}=game.state.diplomacy;
  const first=dominantPower(game,map)?.name;
  const letters=[];
  for(const own of map.values()) {
    const from=own.name;
    if(from===game.player || inbox.some(p=>p.from===from)) continue;
    const style=rulerStyle(from);
    const {needs,lost,spare,wealthy}=priorities(game,own);
    const busy=activePartners(game,map,from,now);
    for(const other of map.values()) {
      const to=other.name;
      if(to===from || to===game.player && inbox.length>=2) continue;
      const bond=relation(game,from,to);
      if(bond.retry>now || to===game.player && history.some(h=>paired(h,from,to) &&
        (['decline','lapsed'].includes(h.kind) && now-h.month<4 ||
          h.kind==='envoy' && now-h.month<(allied(bond)?3:7)))) continue;
      const add=(kind,priority,motive,resource)=>{
        const proposal={from,to,kind,motive,...(resource?{resource}:{})};
        if(to===game.player || willingness(game,proposal,map).accept)
          letters.push({proposal,priority:priority+style.envoy+Math.min(10,friendly(bond)/5)});
      };
      if(allied(bond)) {
        if(!own.neighbors.has(to) || bond.aidRetry>now) continue;
        if(needs) add('request',84,'前线缺少军需，盼盟友接济。',needs);
        else if(spare && (busy.includes(to) || other.count<own.count))
          add('give',68,'军粮尚有余裕，愿助盟友守境。','food');
        continue;
      }
      if(bond.treaty || map.size<=2 || first===from || first===to) continue;
      if(history.some(h=>paired(h,from,to) && now-h.month<6 &&
          ['truce','alliance','campaign','decline','gift'].includes(h.kind))) continue;
      if(warnings.some(w=>now<w.until && (w.a===from || w.b===from || w.a===to || w.b===to))) continue;
      const adjacent=own.fronts.has(to);
      // A recently displaced ruler can buy time on one border. Do not
      // seal off the last front or override the normal diplomacy checks.
      if(adjacent && lost && own.count<=2 && own.fronts.size>=2 && other.fronts.size>=2 &&
        willingness(game,{from:to,to:from,kind:'truce'},map).accept) {
        add('truce',89,'新失城池，愿暂息一线，收拢残部。');
        continue;
      }
      const common=commonEnemies(game,from,to);
      // A challenge to the largest realm is always preceded by a warning.
      if(!busy.length && common.length && !common.includes(first) &&
        (style.envoy>0 || friendly(bond)>8 || lost) &&
        willingness(game,{from:to,to:from,kind:'alliance'},map).accept) {
        add('alliance',48,'两军面对同一强邻，愿相互照应。');
      } else if(adjacent && own.fronts.size>=2 && other.fronts.size>=2 &&
        (lost || needs || style.envoy>=4 || own.fronts.size>=3) &&
        willingness(game,{from:to,to:from,kind:'truce'},map).accept) {
        add('truce',lost?63:37,lost?'新近失地，愿暂时休兵。':'多面受敌，愿约定边境停战。');
      } else if(wealthy && style.envoy>0 && common.length && friendly(bond)<10 && !common.includes(first))
        add('gift',22,'邻境风云变幻，愿以薄礼修好。');
    }
  }
  return letters.sort((a,b)=>b.priority-a.priority);
}

export function conductDiplomacy(game,events=[]) {
  if(game.state.ruleset!=='baye2' || !game.state.diplomacy || game.state.winner) return;
  const map=politicalMap(game);
  if(map.size<3) return;
  const now=monthIndex(game.state);
  const sent=coalition(game,map,now,events);
  const busy=new Set(sent?[sent.from,sent.to]:[]);
  // Limit court interruptions and prevent two opposing deals for one ruler
  // on a single turn. Keep at least one residual campaign front per realm.
  const limit=map.size>9?2:1;
  for(const {proposal} of candidates(game,map,now)) {
    if(busy.size>=2*limit) break;
    const {from,to}=proposal;
    if(busy.has(from) || busy.has(to)) continue;
    if(proposeAI(game,proposal,events)) {
      busy.add(from);
      busy.add(to);
    }
  }
}
