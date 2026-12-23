// node scripts/balance/report.mjs <result directory> [report directory]
// node scripts/balance/report.mjs --check [report directory]
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {routes,pairs,rosters} from './siege.mjs';

const [input,out='docs/战场平衡']=process.argv.slice(2);
const archive=join(out,'第52轮样本.json.gz'), report=join(out,'README.md');
const read=name=>JSON.parse(readFileSync(join(input,name+'.json'),'utf8'));
const data=input==='--check'?JSON.parse(gunzipSync(readFileSync(archive))):{
  base:read('base'),blind:read('blind'),full:read('final-full'),verify:read('verify'),levels:read('final-levels'),
  practice:read('practice-final'),gates:read('gates-final')
};
const {base,blind,full,verify,levels,practice,gates}=data;
const route=r=>r.from+'→'+r.to, is=(rows,group)=>rows.filter(r=>r.group===group);
const count=(rows,fn)=>rows.filter(fn).length;
const pct=(n,total)=>(n*100/total).toFixed(1)+'%';
const rate=(rows,fn=r=>r.win)=>pct(count(rows,fn),rows.length);
const avg=(rows,key)=>rows.length?(rows.reduce((s,r)=>s+r[key],0)/rows.length).toFixed(1):'—';
const median=n=>{
  const a=[...n].sort((a,b)=>a-b);
  return (a[(a.length-1)>>1]+a[a.length>>1])/2;
};
const split=(rows,fn)=>Object.entries(Object.groupBy(rows,fn));
const both=[...full,...verify];
const standard=rows=>rows.filter(r=>['同阵','攻配','守配'].includes(r.group));
const queue=r=>r.stall>=3, jam=r=>r.jam>=3, inner=r=>r.innerJam>=3, pass=r=>r.fieldJam>=3;
const anyJam=r=>jam(r)||inner(r)||pass(r);
const timeout=r=>r.end==='时限';
const leader=r=>r.end==='主将';
const key=r=>[r.from,r.to,r.flank,r.mode,r.group,r.att,r.def,r.n,r.at,r.dt,r.level,r.ability,r.seed].join('/');
const expected=routes.map(route).sort();
assert.deepEqual([new Set(routes.map(r=>r.to)).size,routes.length,pairs.length],[38,108,125]);
for(const list of [practice,gates])assert.deepEqual(list.map(route).sort(),expected);
assert.deepEqual([base.length,full.length,verify.length,levels.length,blind.length],[7162,7162,7162,5184,864]);
assert.deepEqual(base.map(key),full.map(key),'前后必须逐场配对');
for(const rows of [base,full,verify,levels,blind]){
  assert.equal(new Set(rows.map(key)).size,rows.length);
  for(const [i,r] of rows.entries()){
    assert.ok(r.i===i && r.days>=1 && r.days<=30 && [0,1].includes(r.win));
    assert.ok(r.jam>=0 && r.jam<=r.stall && r.stall<=r.days && r.stall<=r.blocked);
    assert.ok(r.innerJam>=0 && r.innerJam<=r.days && r.fieldJam>=0 && r.fieldJam<=r.days);
    assert.ok(r.enter<=r.days && r.reach<=r.days && (!r.enter||r.reach<=r.enter));
    assert.ok(['主将','全歼','夺城','时限','断粮'].includes(r.end));
    if(timeout(r))assert.ok(!r.win && r.days===30);
  }
  for(const [,list] of split(rows.filter(r=>!r.flank),r=>[r.group,r.level,r.att,r.def,r.mode,r.seed].join('/'))){
    assert.deepEqual(list.map(route).sort(),expected);
  }
}
assert.equal(new Set([...both,...levels,...blind].map(key)).size,both.length+levels.length+blind.length);
const joint=is(both,'合围');
for (const {to,from,flank} of pairs)for(const [a,b] of [[from,flank],[flank,from]]){
  assert.equal(count(joint,r=>r.to===to&&r.from===a&&r.flank===b),2);
}
const checks=is(full,'同阵'), holdout=is(verify,'同阵'), control=[...checks,...holdout,...blind];
const mixed=standard(both), old=standard(base), oldControl=is(base,'同阵');
assert.equal(control.length,2592);
assert.ok(blind.every(r=>r.group==='同阵' && !both.some(other=>other.seed===r.seed)));
assert.equal(mixed.length,12096);
const lines=[], line=s=>lines.push(s), heading=s=>line('\n## '+s+'\n');
function table(header,rows){
  line('| '+header.join(' | ')+' |');
  line('| '+header.map(()=>'---').join(' | ')+' |');
  for(const row of rows)line('| '+row.join(' | ')+' |');
}
const summary=(name,rows)=>[name,rows.length,count(rows,r=>r.win),rate(rows),rate(rows,r=>!r.win),
  rate(rows,leader),rate(rows,timeout),avg(rows,'days'),count(rows,queue),count(rows,anyJam)];
const header=['样本','场数','攻胜','攻胜率','守胜率','攻方主将失能结算','超时','平均回合','外门等待','占位受阻'];
const byMode=(name,rows)=>['attack','defend'].map(mode=>summary(name+(mode==='attack'?' · 委派攻':' · 委派守'),rows.filter(r=>r.mode===mode)));
const detail=split(mixed,route).map(([label,rows])=>{
  const c=is(rows,'同阵'), prev=old.filter(r=>route(r)===label);
  const gate=gates.find(r=>route(r)===label), drill=practice.find(r=>route(r)===label);
  assert.deepEqual([rows.length,c.length,prev.length],[112,16,56]);
  return {label,rows,c,prev,gate,drill,wins:count(rows,r=>r.win)};
});
const ranked=detail.toSorted((a,b)=>a.wins-b.wins);
const names=list=>list.map(r=>r.label+'（'+rate(r.rows)+'）').join('、');
line('# 第 52 轮 · 38 城战斗平衡实测\n');
line('本页保留第 52 轮的历史结果。按兵力与来路布阵、四档难度、玩家自动作战见[守城 AI 实测](./守城AI实测.md)与[全城布阵图](./全城布阵图.html)。\n');
line('2026-12-18　[分路地图与战术](../战场分路设计.md) · [逐场原始数据](./第52轮样本.json.gz) · [复跑方法](../../scripts/balance/README.md)\n');
line('覆盖 108 条单路和 125 对合围。调整前 7,162 场，调整后 20,372 场，另用剧本现有武将逐路演练。所有胜率均按攻城方或守城方统计，双方均由游戏内自动作战执行。\n');
line('4 级同兵力、同阵容的攻方胜率由 '+rate(oldControl)+' 变为 '+rate(checks)+'，更换种子后为 '+rate(holdout)+'。定版后再用四个未参与调参的种子独立复核，攻方胜率为 '+rate(blind)+'。三组合计 '+count(control,r=>r.win)+' 胜、'+count(control,r=>!r.win)+' 负。该结果用于发现规则或布阵偏差，不能预测真人胜率。');
heading('本轮改动');
line('- 攻军先检查能否合法占领空城核。护军先动，主将尽量避开交叉火力。守军保留前哨，缺粮、城核空缺或敌人接近时可提前行动。');
line('- 多门拥挤时优先尝试可达的替代路线。单门关隘保留原地形。城核仍只有一格，按原规则每回合恢复初始兵力的 5%，战斗时限仍为 30 回合。');
line('- 北平→北海、成都→云南、许昌→建业、建业→寿春、庐江→柴桑五路的出发中心前移两行。后两路对准南桥，前哨在未接敌时最多守到第五回合。');
line('- 水军上岸后在平原、城门每格耗 1 步，桥面攻防各加 10%，河流和浅滩攻击加 30%、防御加 20%。调整极兵和玄兵的基础攻防，保留兵种相克和技能解锁。');
line('- 演练双方各将 1,000 兵。北海保留首将原兵种，第二名武将带水军。正式剧本兵力仍由出征与守军实况决定。');
heading('同阵容对照');
line('委派攻表示玩家一侧自动攻城，委派守表示玩家一侧自动守城。电脑控制另一侧。两行都按攻方计算胜率。每将 1,000 兵，6 对 6，双方各 2,500 粮。\n');
table(header,[...byMode('第 51 轮',oldControl),...byMode('原种子复测',checks),...byMode('新种子复测',holdout),...byMode('定版复核',blind),summary('调整后合计',control)]);
heading('兵种搭配');
line('每次只改变一方，另一方始终为步步弓骑弓骑。固定首将为步兵。攻配列为该编成进攻时的胜率，守配列为该编成防守时的胜率。每个位置按调整前 432 场、调整后 864 场计算。\n');
const composition=(list,arm,attack)=>list.filter(r=>r.group===(attack?'攻配':'守配')&&(attack?r.att:r.def)===arm);
table(['出战顺序','原攻配','新攻配','原守配','新守配','进攻平均回合','进攻超时'],Object.entries(rosters).slice(1).map(([k,order])=>{
  const a=composition(both,k,true),d=composition(both,k,false);
  return [order,rate(composition(base,k,true)),rate(a),rate(composition(base,k,false),r=>!r.win),rate(d,r=>!r.win),avg(a,'days'),rate(a,timeout)];
}));
line('\n上述武将武力、智力、统率均为 80，无装备或进阶。直接指定兵种用于对照，未模拟获取兵符。单将混编另用 7 级、武智 90、统率 80 的双方，满足极兵、玄兵首次转兵的属性条件。只替换第二名步兵，每项 432 场。\n');
const single=is(levels,'单将');
table(['单将混编','攻配胜率','守配胜率'],['均','单水','单极','单玄'].map(k=>{
  const a=single.filter(r=>r.att===k&&r.def==='均'),d=single.filter(r=>r.att==='均'&&r.def===k);
  return [k==='均'?rosters.均:'步'+k[1]+'弓骑弓骑',rate(a),rate(d,r=>!r.win)];
}));
heading('等级、兵力和双路合围');
line('前三项只调整等级，随后两项检查解锁陷阱后的玄兵。增兵组每位攻将 1,200 兵。满编组为双方各 10 将。合围组两路各 4 将，对阵 8 名守将，同一对来路的主副顺序各跑两次。\n');
table(header,[...split(is(levels,'等级'),r=>r.level+' 级 · '+r.att+'攻'+r.def+'守').map(([k,v])=>summary(k,v)),
  summary('攻方多两成兵',is(both,'增兵')),summary('双方满编',is(both,'满编')),summary('双路合围',joint)]);
heading('城门、关口与涉水');
line('外门等待按同一外围门连续 3 回合有后排原地待机统计，允许不同武将接续。范围为门外两格内，有友军更靠前，且本人未交战、未施计、没有可普攻目标。\n');
line('占位受阻要求同一武将在同一门连续 3 回合满足等待条件，且下令时没有更靠近城核的合法落点，单独移除其他友军才出现前进格。远近按地形耗步计算。该指标允许部队仍有横移或后撤空间。内门、野外关口按门周围两格观察。表内为发生过的对局数，一场可能涉及多处。\n');
table(['范围','场数','外门等待','外门受阻','内门受阻','野外关口受阻','任一受阻','攻方涉水兵损／场'],[
  ['原同阵',oldControl],['原种子同阵',checks],['新种子同阵',holdout],['定版复核',blind],['原六将混编',old],['新六将混编',mixed],
  ['原双方满编',is(base,'满编')],['新双方满编',is(both,'满编')],['新双路合围',joint]
].map(([label,rows])=>[label,rows.length,...[queue,jam,inner,pass,anyJam].map(fn=>count(rows,fn)),avg(rows,'wadingLoss')]));
line('\n涉水兵损只累计非水军站在河流或浅滩时，经游戏直接伤害结算扣除的兵力。桥面、舟上和后续状态扣兵不计。不能据此推断上岸后能少损失多少兵。\n');
const congested=detail.filter(d=>d.rows.some(anyJam)).sort((a,b)=>count(b.rows,anyJam)-count(a.rows,anyJam));
line('受阻场次较多的来路为'+congested.slice(0,5).map(d=>d.label+'（'+count(d.rows,anyJam)+'/112）').join('、')+'。\n');
line('空场另查 6 个出兵位 × 6 兵种 × 108 条路，共 3,888 组。每个起点均核对首日可点击落点、路径耗步及通往城核的最短回合。步兵即使可以涉水也只有单格可过的来路为'+gates.filter(g=>g.armies.步兵.required.length).map(route).join('、')+'。');
heading('空场行军');
line('每条路先取六个出兵位的中位数，再列出 108 条路中最快、中位和最慢的回合数。空场到门指实际踏上外围门格，实战到门还包括门外两格内的接战位置。以下不含战斗或友军占位。\n');
const open=gates.some(g=>g.armies.步兵.toPost);
if(open)line('有外门的战场统计到门回合。无外门的战场另计到达任一前沿防区的回合。两类战场均计入到城核回合。\n');
const times=(army,key)=>gates.filter(g=>g.armies[army][key]).map(g=>median(g.armies[army][key]));
const span=a=>[Math.min(...a),median(a),Math.max(...a)].join(' / ');
table(['兵种','到门回合',...(open?['到防区回合']:[]),'到城核回合','最慢来路'],Object.keys(gates[0].armies).map(army=>{
  const core=times(army,'toCore');
  return [army,span(times(army,'toGate')),...(open?[span(times(army,'toPost'))]:[]),span(core),gates.filter((_,i)=>core[i]===Math.max(...core)).map(route).join('、')];
}));
heading('逐路结果');
line('按混编样本看，攻方较难的五路为'+names(ranked.slice(0,5))+'。较容易的五路为'+names(ranked.slice(-5).reverse())+'。不同战场保留地形难度。\n');
line('同阵为调整后 24 场的胜场数。混编按原有两批对照计算，包括其中 16 场同阵及双方分别更换六种编成，调整前每路 56 场，调整后每路 112 场。到门与进城为首次到达外门两格内、越过外墙的回合中位数，只计到达者。超时、受阻列为混编场次，涉水为场均兵损。末列为等兵力真实武将演练各一次，攻方共胜 '+count(practice,r=>r.win)+' 场，共执行 '+practice.reduce((s,r)=>s+r.orders,0).toLocaleString('en-US')+' 次指令。\n');
const when=(rows,k)=>{const times=rows.map(r=>r[k]).filter(Boolean);return times.length?median(times):'—';};
table(['出发→目标','外场','同阵攻胜 / 24','原混编攻胜','新混编攻胜','新混编守胜','到门 / 进城','超时','外 / 内 / 关受阻','涉水','演练胜方'],detail.map(({label,rows,c,prev,gate,drill})=>[
  label,gate.name,count(c,r=>r.win)+count(blind,r=>route(r)===label&&r.win),rate(prev),rate(rows),rate(rows,r=>!r.win),when(rows,'reach')+' / '+when(rows,'enter'),
  count(rows,timeout),[jam,inner,pass].map(fn=>count(rows,fn)).join(' / '),avg(rows,'wadingLoss'),drill.win?'攻':'守'
]));
line('\n模拟在战斗胜负确定时停止，使用正常指令、战斗消耗和天气变化。首日与首份预报为晴。阵容固定，未覆盖所有将领、装备和手动战术的组合。真实演练另外走完整战报结算。');
const markdown=lines.join('\n')+'\n';
if(input==='--check'){
  assert.equal(markdown,readFileSync(report,'utf8'));
}else{
  mkdirSync(out,{recursive:true});
  writeFileSync(archive,gzipSync(JSON.stringify(data),{level:9}));
  writeFileSync(report,markdown);
}
console.log('已核对',base.length+both.length+levels.length+blind.length,'场对照与复测，',practice.length,'场演练，',gates.length,'条路径数据。');
