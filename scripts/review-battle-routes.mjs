// Identical lineups and seed on both sides of each of the 108 approaches.
import {routes, pairs, rosters, simulate} from './balance/siege.mjs';
const seed=Number(process.env.SEED||5901);
const armies=Object.keys(rosters).slice(1),levels=[1,5,10,15,18,25];
for (const mode of ['attack','defend','joint']) {
  const cases=mode==='joint'?pairs.filter((_,i)=>i%6===0):routes;
  const rows=cases.map((road,i)=>simulate({...road,mode:mode==='joint'?'attack':mode,
    att:armies[i%6],def:armies[Math.floor(i/6)%6],level:levels[(i+Math.floor(i/6))%6],seed}));
  const sum=key=>rows.reduce((n,r)=>n+r[key],0);
  console.log(JSON.stringify({seed,mode,count:rows.length,wins:sum('win'),turns:sum('days'),
    timeout:rows.filter(r=>r.end==='时限').length,attackLeft:sum('attackLeft'),defenseLeft:sum('defenseLeft')}));
}
