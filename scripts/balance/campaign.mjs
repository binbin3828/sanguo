// Fixed seeds and public player decisions. Every battle uses the live order queue.
import assert from 'node:assert/strict';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {mkdirSync,writeFileSync,readFileSync,existsSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {GameModel,battleFoodConsumption} from '../../src/game/GameModel.js';
import {createBattleRun} from '../../src/game/BattleSimulation.js';
import {defenseLimit} from '../../src/game/AlliedArmies.js';
import {audience} from '../../src/game/Captivity.js';
import {assignPolicy,levyQuota} from '../../src/game/Governance.js';
import {answerEnvoy,foreignOffice,embassyOptions,sendEnvoy} from '../../src/game/Diplomacy.js';
import {marchScout,recommendMarch} from '../../src/game/MarchCouncil.js';
import {studyRoster,bulkEligible,studyBatch} from '../../src/game/OfficerStudy.js';
import {arts} from '../../src/game/BattleArts.js';
import {parseImport} from '../../src/game/SaveStore.js';
import {realCatalog} from '../real-catalog.mjs';

const rulers=[['曹操','刘备','董卓'],['曹操','张绣','袁绍'],['曹操','公孙康','孙权'],['曹丕','公孙康','刘禅']];
const levels=['novice','standard','veteran','expert'];
const count=(list,key)=>list.reduce((sum,item)=>sum+item[key],0);
// Separate sensitivity run. Concentrate mobile units on one front, compare
// paid reports before committing the best column, and leave a home guard.
function concentrate(g,r,cities){
  const study=studyRoster(g).filter(bulkEligible);
  if(study.length)studyBatch(g,study.map(row=>row.token));
  const sent=new Set(),forward=new Map();
  const army=c=>g.availableGenerals(c.id,'battle').sort((a,b)=>b.troops-a.troops);
  const weight=c=>count(army(c),'troops')+(forward.get(c.id)||0);
  const fronts=cities.filter(c=>g.expeditionTargets(c).length);
  const strength=new Map(cities.map(c=>[c,weight(c)]));
  for(const c of cities){
    const open=g.expeditionTargets(c).filter(t=>!sent.has(t.id));
    const free=open.find(t=>!t.owner);
    const staff=army(c);
    if(free && staff.length>=2 && c.food>50){
      g.queueExpedition(c.id,free.id,[staff.at(-1).id],{food:20});
      sent.add(free.id);
    }
    const enemies=open.filter(t=>t.owner);
    if(!enemies.length || c.food<80 || weight(c)<1700)continue;
    for(const t of enemies){
      if(c.money<80 || army(c).length<3)break;
      const scout=marchScout(g,c,t,[]);
      if(!scout || scout.troops>=600)continue;
      g.action(c.id,'scout',scout.id,{targetId:t.id});r.playerScouts++;
    }
    const observed=t=>{
      const intel=g.currentCityIntel(t);
      if(!intel)return 4800;
      return count(intel.defenders.slice().sort((a,b)=>b.troops-a.troops).slice(0,10),'troops')+
        Math.min(600,intel.troops*.25);
    };
    const t=enemies.sort((a,b)=>observed(a)-observed(b))[0];
    const fighters=army(c);
    const limit=Math.min(10,fighters.length-Number(fighters.length===g.battleDefenders(c).length));
    const column=fighters.slice(0,limit);
    const troops=count(column,'troops'),daily=battleFoodConsumption(troops);
    const food=Math.min(Math.floor(c.food*.85),daily*30+1);
    if(column.length<2 || troops<Math.max(1500,observed(t)*1.28) || food<daily*16)continue;
    g.queueExpedition(c.id,t.id,column.map(p=>p.id),{food,tactic:'charge'});
    sent.add(t.id);
  }
  for(const c of cities.slice().reverse()){
    const front=fronts.includes(c);
    const staff=g.availableGenerals(c.id,'move').sort((a,b)=>b.troops-a.troops);
    if(staff.length<2 || front && strength.get(c)>=5500)continue;
    const keep=front?2:1;
    const party=staff.slice(0,-keep).filter(p=>p.troops>=250);
    const reachable=g.transportTargets(c.id).map(t=>t.city).filter(t=>
      fronts.includes(t) && t.food>350 && weight(t)<12000 && (!front || strength.get(t)>strength.get(c)));
    if(!party.length || !reachable.length)continue;
    const target=reachable.sort((a,b)=>weight(b)-weight(a))[0];
    g.issueOrders(c.id,'move',party.map(p=>p.id),{targetId:target.id});
    forward.set(target.id,(forward.get(target.id)||0)+count(party,'troops'));
  }
}

function orders(g,r,m){
  const shelter=r.play==='shelter',cautious=shelter || r.play==='council';
  if(cautious){
    // Earlier letters can fill a depot or change a pact this same month.
    // Read the current terms again just as the confirmation screen does.
    for(const {id} of [...g.state.diplomacy.inbox]){
      const offer=foreignOffice(g).inbox.find(o=>o.id===id);
      if(offer && !offer.reason){answerEnvoy(g,id,true);r.accepted++;}
    }
    if((shelter?m<=12:m%6===1) && g.ownedCities().length<=2){
      const home=g.ownedCities()[0];
      const neighbors=g.expeditionTargets(home).filter(t=>t.owner);
      if(new Set(neighbors.map(t=>t.owner)).size>=(shelter?1:2)){
        const to=neighbors[0].owner;
        const truce=embassyOptions(g,home,to).find(x=>x.kind==='truce' && x.accepted && !x.reason);
        if(truce){sendEnvoy(g,home,to,truce.key);r.truces++;}
      }
    }
    const study=studyRoster(g).filter(bulkEligible);
    if(study.length)studyBatch(g,study.map(row=>row.token));
  }
  const cities=g.ownedCities(),sent=new Set(),incoming=new Map();
  const force=c=>count(g.generals(c.id),'troops')+(incoming.get(c.id)||0);
  for(const c of cities){
    if(!c.domesticDelegation)assignPolicy(g,c.id,{enabled:true,policy:'balanced',recruit:true,replenish:'strength'});
    g.distributeAll(c.id);
  }
  cities.sort((a,b)=>force(b)-force(a));
  if(r.play==='muster'){
    // Compare the same frontier plan with a funded, deliberate build-up.
    for(const c of cities){
      const levy=g.availableGenerals(c.id,'recruit').sort((a,b)=>a.troops-b.troops)[0];
      const room=g.generals(c.id).reduce((n,p)=>n+g.maxTroops(p)-p.troops,0)-c.troops;
      const amount=Math.floor(Math.min(room,levyQuota(c).remaining,c.loyalty*20,(c.money-120)*10)/10)*10;
      if(levy && amount>=100 && c.food>350 && !g.foodOutlook(c,c.food,amount).needed){
        g.action(c.id,'recruit',levy.id,{recruitAmount:amount});
        r.levied=(r.levied||0)+amount;
        g.distributeAll(c.id);
      }
      const envoy=g.availableGenerals(c.id,'surrender').sort((a,b)=>g.persuasion(b)-g.persuasion(a))[0];
      const prisoner=envoy && c.generals.find(p=>p.status==='captive' && !audience(g,p).reason && g.surrenderChance(envoy,p)>0);
      if(prisoner)g.action(c.id,'surrender',envoy.id,{targetId:prisoner.id});
    }
    if(m<=4)return;
  }
  if(['muster','concentrate'].includes(r.play))return concentrate(g,r,cities);
  for(const c of cities){
    const open=g.expeditionTargets(c);
    if(!open.length){
      const ready=g.availableGenerals(c.id,'move').sort((a,b)=>b.troops-a.troops);
      const party=ready.slice(0,-1).filter(p=>p.troops>=300);
      if(!party.length)continue;
      const target=g.transportTargets(c.id).map(t=>t.city).filter(t=>t.food>150 && g.expeditionTargets(t).length)
        .sort((a,b)=>force(a)-force(b))[0];
      if(!target)continue;
      g.issueOrders(c.id,'move',party.map(p=>p.id),{targetId:target.id});
      incoming.set(target.id,(incoming.get(target.id)||0)+count(party,'troops'));
      continue;
    }
    const ready=g.availableGenerals(c.id,'battle').sort((a,b)=>b.troops-a.troops);
    const free=open.find(t=>!t.owner && !sent.has(t.id));
    if(free && ready.length>=2 && c.food>15){
      g.queueExpedition(c.id,free.id,[ready.pop().id],{food:10});sent.add(free.id);
      if(cautious)continue;
    }
    const hostile=open.filter(t=>t.owner && !sent.has(t.id));
    if(!hostile.length || c.food<80 || !ready.length)continue;
    let target=hostile[(m-1+c.id)%hostile.length];
    if(cautious){
      if(ready.length<2 || force(c)<1300)continue;
      if(c.money>=75 && !g.currentCityIntel(target)){
        const scout=marchScout(g,c,target,[]);
        if(scout){g.action(c.id,'scout',scout.id,{targetId:target.id});r.playerScouts++;}
      }
      const plan=recommendMarch(g,c,target);
      if(!plan.ids || plan.review.rounds<14 || plan.review.combined<1300)continue;
      const intel=g.currentCityIntel(target);
      if(plan.review.combined<(intel?intel.totalTroops*(m<=24?1.08:.92):3800))continue;
      g.queueExpedition(c.id,target.id,plan.ids,{food:plan.food});
    }else{
      const party=ready.slice(0,Math.min(10,Math.max(1,ready.length-1)));
      const strength=count(party,'troops'),need=battleFoodConsumption(strength);
      if(strength<2200 || strength<4000 && (m-1)%3)continue;
      const food=Math.min(Math.floor(c.food*.8),need*24+1);
      if(food<need*6)continue;
      g.queueExpedition(c.id,target.id,party.map(p=>p.id),{food});
    }
    sent.add(target.id);
  }
}
function play(data,job){
  const {scenario,ruler,difficulty,seed,limit}=job;
  let g=new GameModel(data,scenario,ruler,seed,difficulty),m=0,last=0,low=null;
  const r={...job,year:data.scenarios[scenario].year,initial:g.ownedCities().length,months:0,
    truces:0,accepted:0,playerScouts:0,decisions:{},scouts:0,marches:0,supply:0,aiIdle:0,
    battles:0,rival:0,allied:0,attack:0,defense:0,defeats:0,regained:0,lossMonths:0,recurring:0,
    famine:0,cityMonths:0,noGold:0,unrest:0,arts:0,awakened:0,water:0,mystic:0,lateMonths:0,lateCities:0,delegated:0,
    checkpoints:{},saves:0,visits:0};
  const lostRoutes=new Map(),initial=new Set(g.state.chronicle.acquired);
  let previous=r.initial;
  function observe(){
    g.onCouncil=({orders,decision})=>{
      r.decisions[decision]=(r.decisions[decision]||0)+1;
      for(const o of orders){
        if(o.type==='scout')r.scouts++;
        if(o.type==='transport')r.supply++;
        if(o.type==='battle'){assert.ok(o.prepaid && o.cargo.food>0);r.marches++;last=m;}
      }
    };
    const finish=g.finishBattle.bind(g);
    g.finishBattle=(winner,...args)=>{
      const b=g.battle;
      if(b && ['player','enemy'].every(side=>b.initialSupplies[side]>0 && b.units.some(u=>u.side===side && u.initialTroops>0))){
        r.firstBattle??=m;r.battles++;
        if(b.contingents)r.allied++;
        if(b.rival)r.rival++;
        else{
          r.firstOwnBattle??=m;
          if(b.mode==='attack')r.attack++;else r.defense++;
          if(winner==='enemy')r.defeats++;
          const deployed=b.units.filter(u=>u.side==='player' && g.battleGeneral(u)?.owner===g.player);
          if(deployed.some(u=>u.level>=20))r.visits++;
          if(deployed.filter(u=>u.armsType==='水军').length>=3)r.water++;
          if(deployed.filter(u=>u.armsType==='玄兵').length>=3)r.mystic++;
        }
        if(b.rival || b.mode==='defend'){
          const key=[g.city(b.fromId).owner,b.fromId,b.toId,g.city(b.toId).owner].join('-');
          if(winner===(b.mode==='attack'?'player':'enemy'))lostRoutes.delete(key);
          else {if(m-(lostRoutes.get(key)||-99)<=3)r.recurring++;lostRoutes.set(key,m);}
        }
      }
      return finish(winner,...args);
    };
    const cast=g.battleSkillForSide.bind(g);
    g.battleSkillForSide=(id,skill,...args)=>{
      const u=g.battle.units.find(u=>u.id===id);
      if(!g.battle.rival && arts[skill] && g.battleGeneral(u)?.owner===g.player){
        r.arts++;if(u.level>=20){r.awakened++;r.firstAwakenedCast??=m;}
      }
      return cast(id,skill,...args);
    };
  }
  observe();
  while(!g.state.winner && m<limit){
    m++;
    orders(g,r,m);
    g.endMonth();
    for(let n=0;g.state.pendingMonth;n++){
      assert.ok(n<100,'月末无法结清');
      if(g.state.succession)g.chooseSuccessor(g.successionCandidates()[0].id);
      if(g.battle?.deployment){
        const list=g.battleDefenders(g.city(g.battle.toId));
        g.deployDefenders(list.slice(0,defenseLimit(g.battle)).map(p=>p.id));
      }
      if(g.battle){const run=createBattleRun(g);while(!run.finished)run.step();}
      g.finishPendingMonth();
    }
    assert.ok(!g.battle && !g.state.rivalBattle);
    r.aiIdle=Math.max(r.aiIdle,m-last);
    const own=g.ownedCities(),staff=own.flatMap(c=>g.generals(c.id)),counts=new Map();
    for(const city of g.cities){
      if(!city.owner)continue;
      assert.ok([city.food,city.money,city.troops,city.population].every(n=>Number.isSafeInteger(n) && n>=0),city.name);
      counts.set(city.owner,(counts.get(city.owner)||0)+1);
      r.cityMonths++;
      if(city.famine)r.famine++;
      if(!city.money)r.noGold++;
      if(city.calamity)r.unrest++;
    }
    if(own.length<previous){r.lossMonths++;low??=previous;}
    if(low && own.length>=low){r.regained++;low=null;}
    if(own.length>=15){r.lateMonths++;r.lateCities+=own.length;r.delegated+=own.filter(c=>c.domesticDelegation?.enabled).length;}
    previous=own.length;
    const chron=g.state.chronicle;
    const max=Math.max(0,...Object.values(chron.officers).map(g=>g.level));
    if(max>=12)r.first12??=m;
    if(max>=20)r.first20??=m;
    if(chron.totals.searchRecruits)r.firstRecruit??=m;
    if(chron.acquired.some(name=>!initial.has(name)))r.firstItem??=m;
    r.months=m;
    if([24,120,limit].includes(m) || (limit>240 && m===180) || g.state.winner){
      r.checkpoints[m]={held:own.length,staff:staff.length,food:count(own,'food'),max,
        factions:counts.size,largest:Math.max(0,...counts.values()),neutral:38-[...counts.values()].reduce((n,v)=>n+v,0),
        recruited:chron.totals.searchRecruits,finds:chron.totals.searchFinds,items:chron.acquired.length};
      const saved=parseImport(JSON.stringify({format:'sanguo-baye2-save',formatVersion:2,savedAt:1,state:g.state})).state;
      const resumed=GameModel.restore(saved,data);
      assert.deepEqual(resumed.state.random,g.state.random);
      assert.equal(resumed.state.difficulty,g.state.difficulty);
      g=resumed;observe();r.saves++;
    }
  }
  return {...r,result:g.state.winner||'open'};
}
if(!isMainThread){
  const data=await realCatalog();
  parentPort.on('message',job=>{
    try{parentPort.postMessage(play(data,job));}
    catch(e){throw Error(JSON.stringify(job)+' '+e.stack);}
  });
}else{
  const [dir,group='all',num='30',threads='6',months='180',variant='paired',prior]=process.argv.slice(2);
  assert.ok(['paired','concentrate','central','muster','shelter'].includes(variant));
  const flanks=[['董卓','刘焉','孙坚'],['袁绍','孙策','刘璋'],['曹操','孙权','刘璋'],['曹丕','孙权','刘禅']];
  const modes=group==='all'?levels:group.split(',');
  assert.ok(dir && modes.every(id=>levels.includes(id)) && new Set(modes).size===modes.length);
  assert.ok([num,threads,months].every(s=>Number.isSafeInteger(+s) && +s>0) && +threads<=10);
  mkdirSync(dir,{recursive:true});
  const jobs=[];
  for(let i=0;i<+num;i++)for(let scenario=0;scenario<4;scenario++)for(const difficulty of modes){
    if(['central','muster'].includes(variant) && scenario!==1)continue;
    if(variant==='shelter' && (scenario<2 || i%6!==1))continue;
    const seed=20261213+101*i+scenario;
    const lineup=['paired','shelter'].includes(variant)?rulers:flanks;
    const ruler=['central','muster'].includes(variant)?'曹操':lineup[scenario][i%3];
    const play=variant==='paired'?(i%2?'council':'advance'):variant==='central'?'concentrate':variant;
    jobs.push({scenario,ruler,seed,play,difficulty,limit:+months});
  }
  const path=j=>join(dir,[j.scenario,j.seed,j.difficulty].join('-')+'.json');
  if(prior) {
    assert.ok(variant==='paired' && +months>240);
    for(let i=jobs.length-1;i>=0;i--){
      const job=jobs[i];
      const row=JSON.parse(readFileSync(pathForPrior(job),'utf8'));
      assert.ok(row.limit===180 && row.ruler===job.ruler && row.play===job.play);
      if(row.result!=='open')jobs.splice(i,1);
    }
  }
  function pathForPrior(j){return join(prior,[j.scenario,j.seed,j.difficulty].join('-')+'.json');}
  const pending=jobs.filter(j=>{
    if(!existsSync(path(j)))return true;
    const row=JSON.parse(readFileSync(path(j),'utf8'));
    assert.ok(Object.keys(j).every(k=>j[k]===row[k]) && row.checkpoints[row.months],path(j));
    return false;
  });
  const start=Date.now();
  let cursor=0,done=jobs.length-pending.length;
  console.log('jobs',jobs.length,'remaining',pending.length);
  for(let i=0;i<Math.min(Number(threads),pending.length);i++){
    const worker=new Worker(new URL(import.meta.url));
    const next=()=>cursor<pending.length?worker.postMessage(pending[cursor++]):worker.terminate();
    worker.on('message',row=>{
      const name=path(row);
      if(prior){
        const first=JSON.parse(readFileSync(pathForPrior(row),'utf8'));
        for(const m of [24,120,180])assert.deepEqual(row.checkpoints[m],first.checkpoints[m],name);
      }
      writeFileSync(name+'.tmp',JSON.stringify(row)+'\n');
      renameSync(name+'.tmp',name);
      if(++done%12===0 || done===jobs.length)console.log(done,jobs.length,Math.round((Date.now()-start)/1000)+'s');
      next();
    });
    next();
  }
}
