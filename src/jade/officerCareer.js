import {honorsFor} from '../game/OfficerHonors.js';
import {careerPages} from './officerLegacy.js';
import {careerBattles,merit} from '../game/OfficerCareer.js';

const stamp=d=>d.year+'年'+d.month+'月';
const month=n=>stamp({year:Math.floor(n/12),month:n%12+1});
const labels={service:'行迹',battle:'征战',growth:'成长',award:'赏赐',civic:'政绩'};

export function careerEntry(state,g,safe){
  const o=state.chronicle?.officers[g.id];
  if(!o || g.owner!==state.player || g.status!=='active')return '';
  const c=o.career;
  const title=honorsFor(c).find(h=>h.earned)?.title;
  const note=title?'荣誉 · '+title:'荣誉与羁绊';
  return '<button type="button" class="study-entry career-entry" data-action="officer-career" data-id="'+safe(g.id)+'"><strong>个人生涯</strong><span>'+note+'　›</span></button>';
}

export function careerRoster(state,safe,fmt,generalPortrait){
  const all=Object.values(state.chronicle?.officers || {});
  if(!all.length)return '';
  const points=o=>o.career?merit(o.career):0;
  const active=new Set(state.cities.flatMap(city=>city.generals)
    .concat(state.orders.filter(o=>o.traveler && !o.resolved).map(o=>o.traveler))
    .filter(g=>g.status==='active' && g.owner===state.player).map(g=>g.id));
  all.sort((a,b)=>points(b)-points(a)||b.battles-a.battles||b.level-a.level);
  const row=o=>'<button type="button" data-action="officer-career" data-id="'+safe(o.id)+'">'+generalPortrait(o)+
    '<b>'+safe(o.name)+'</b><span>'+fmt(o.battles)+' 战</span><strong>'+(o.career?fmt(points(o))+' 功':'旧档')+'　›</strong></button>';
  const past=all.filter(o=>!active.has(o.id));
  return '<details class="career-roster"><summary class="realm-entry"><strong>武将生涯</strong><span>按战功排序 · '+all.length+' 将　▾</span></summary>'+
    all.filter(o=>active.has(o.id)).map(row).join('')+
    (past.length?'<div class="command-detail-title">已离队 · '+past.length+' 将</div>'+past.map(row).join(''):'')+'</details>';
}

function statistics(c,fmt,oldBattles){
  if(!c)return '<p>旧纪事'+(oldBattles?'记载参战 '+fmt(oldBattles)+' 次，':'')+'未记载详细战绩。</p>';
  const battles=careerBattles(c);
  const fields=[
    ['攻城',c.attacks+' 战 '+(c.wins-c.defenseWins)+' 胜'],['守城',c.defenses+' 战 '+c.defenseWins+' 胜'],
    ['实际杀伤',fmt(c.damage)+' 兵'],['击退',fmt(c.routed)+' 将'],
    ['救治',fmt(c.healed)+' 兵'],['援助 / 护卫',c.rescues+' / '+c.guards],
    ['施计 / 战法',c.tactics+' / '+c.arts],['攻占核心',c.cores+' 次'],
    ['最佳连胜',c.longest+' 战'],['领赏',c.awards+' 次'],
    ['被俘 / 归队',c.captures+' / '+c.returns],['访贤 / 寻宝',c.recruits+' / '+c.finds]
  ];
  const strip=[['参战',battles],['胜',c.wins],['负',battles-c.wins],['战功',merit(c)]];
  return (c.partial?'<p class="career-note">自 '+month(c.since)+' 起详记。旧档另有 '+c.previous+' 战，胜负不详。</p>':'')+
    '<dl class="career-tally">'+strip.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+fmt(v)+'</dd></div>').join('')+'</dl>'+
    '<dl class="career-data">'+fields.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+
    '<details><summary>战功如何计算</summary><p>每胜一战记 2 功。每攻占核心或击退一将记 3 功。累计杀伤每 500 兵、救治每 300 兵各记 1 功。</p>'+
    '<p>援助友军恢复兵力或解除异常、护卫分担伤害，每次记 1 功。施计与战法仅统计成功次数。</p>'+
    '<p>另有政绩 '+fmt(c.deeds)+' 功。开垦、招商、出巡、治理取得实效，访得人才、寻得宝物、迎回俘将、招揽或劝降成功，每次记 1 功。战功仅作纪念。</p></details>';
}

function renderEvent(e,safe,fmt){
  const date='<small>'+safe(e.date)+(e.city?'　'+safe(e.city):'')+'</small>';
  if(e.kind!=='battle')return '<li>'+date+'<b>'+labels[e.kind]+'</b>'+safe(e.text)+'</li>';
  const tags={damage:'杀伤',routed:'击退',healed:'救治',rescues:'援助',guards:'护卫',arts:'战法',tactics:'施计'};
  const detail=Object.entries(tags).filter(([k])=>e.result[k])
    .map(([k,name])=>'<span>'+name+' '+fmt(e.result[k])+'</span>').join('');
  return '<li>'+date+'<b class="career-result">'+(e.won?'胜':'负')+'</b>'+safe(e.text)+
    (detail?'<div class="career-contribution">'+detail+'</div>':'')+'</li>';
}

export function showCareer(app,officer,ending,tools){
  const {safe,fmt,generalPortrait}=tools;
  if(!officer || app.querySelector('dialog[open]'))return;
  const c=officer.career;
  const events=(c?.events||[]).map(e=>({...e,date:month(e.when)}));
  if(ending && officer.active)events.unshift({kind:'service',date:stamp(ending),text:'随军一统天下'});
  const timeline=events.map(e=>renderEvent(e,safe,fmt)).join('');
  const subtitle=officer.joinedAt?stamp(officer.joinedAt)+' 入仕 · LV.'+fmt(officer.initialLevel)+(officer.level!==officer.initialLevel?'→'+fmt(officer.level):''):'LV.'+fmt(officer.level);
  const dialog=document.createElement('dialog');
  dialog.className='career-scroll';
  dialog.setAttribute('aria-labelledby','career-name');
  dialog.innerHTML='<header>'+generalPortrait(officer)+'<div><h2 id="career-name">'+safe(officer.name)+' <small>个人生涯</small></h2>'+
    '<span>'+safe(subtitle)+'</span></div><form method="dialog"><button aria-label="关闭生涯" autofocus>×</button></form></header>'+
    '<section></section>';
  const content=statistics(c,fmt,officer.battles)+(timeline?'<h3>生涯纪要</h3><ol>'+timeline+'</ol>':'')+
    (c?'<p class="career-note">仅记在我方效力期间的经历。纪要保留最近 12 战及各类近期要事，统计持续累计。</p>':'');
  careerPages(dialog,content,officer,ending,tools);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  app.append(dialog);
  dialog.showModal();
}
