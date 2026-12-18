// Exercise multi-front month transitions under real AI decisions and localStorage limits.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const {mount,archive,root}=require('./apk-mount.cjs');
  const zip=process.env.APK?archive(process.env.APK):null;
  try{
    const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='log')console.log(m.text())});
    if(zip)await mount(page,zip,errors);
    await page.goto(zip?root+'index.html':process.env.GAME_URL || 'http://127.0.0.1:8080/');
    const runs=await page.evaluate(async({chosenRuler,difficulty,rearOnly,buyRelief,strategy,advice,supply,trace,potential,awakened,graduates,veterans,months,seed,full,hold,sets,push,crown,scenario,verify,minor,defenseTactic,treasures})=>{
      const {canAct}=await import('./src/game/BattleCore.js');
      const {createBattleRun}=await import('./src/game/BattleSimulation.js');
      const {planAutoBattleAction}=await import('./src/game/AutoBattle.js');
      const {loadCatalog}=await import('./src/game/GameData.js');
      const {GameModel,battleFoodConsumption}=await import('./src/game/GameModel.js');
      const {writeSlot,readSlot,checkpoint,readCheckpoint}=await import('./src/game/SaveStore.js');
      const {assignPolicy,policies}=await import('./src/game/Governance.js');
      const {recommendMarch,marchScout,marchTargets}=await import('./src/game/MarchCouncil.js');
      const {frontSupplyPlan,dispatchFrontSupply}=await import('./src/game/FrontSupply.js');
      const {itemTier,leads,checkLead,inquiryGain,namedTreasureRumours,registerTreasureRumour}=await import('./src/game/Discovery.js');
      const data=await loadCatalog();
      const runs=[];
      for(let run=0;run<sets;run++) for (const s of data.scenarios) {
        if(scenario!==null && scenario!==s.id)continue;
        const record={scenario:s.id,seed:seed+run*101+s.id,councils:0,famine:0,noGold:0,rivalMarches:0,transports:0,reliefFood:0,moved:0,scouts:0,months:0,attack:0,defend:0,multi:0,successions:0,saves:0,maxBytes:0};
        if(verify)Object.assign(record,{compared:0,actions:0});
        const locals=r=>s.cities.filter(c=>c.owner===r);
        const staff=r=>locals(r).flatMap(c=>c.generals).filter(g=>g.owner===r && g.status==='active').length;
        const weakest=minor && s.rulers.filter(r=>locals(r).length===1 && staff(r)>=2).sort((a,b)=>staff(a)-staff(b))[0];
        if(minor && !weakest) throw Error('缺少小势力');
        const councilTimes=[];
        const ruler=chosenRuler || weakest || (s.rulers.includes('曹操')?'曹操':s.rulers.reduce((a,b)=>s.cities.filter(c=>c.owner===a).length>=s.cities.filter(c=>c.owner===b).length?a:b));
        record.ruler=ruler;record.difficulty=difficulty;record.startStaff=staff(ruler);
        let game=new GameModel(data,s.id,ruler,record.seed,difficulty), stage='';
        // Watch original hidden items without using the catalog to choose where to march.
        const concealed=new Map();
        const captures=new Map();
        if(treasures){
          for(const city of game.cities.filter(c=>c.owner && c.owner!==ruler)){
            const items=city.items.filter(item=>!item.found && ['传世','神器'].includes(itemTier(item.name)));
            if(!items.length)continue;
            for(const item of items){
              if(namedTreasureRumours(game,item.name).some(row=>row.item.id===item.id))
                throw Error('外城宝物在开局泄露');
            }
            concealed.set(city.id,items.map(({id,name})=>({id,name})));
          }
          record.treasure={initialCities:concealed.size,capturedCities:0,orders:0};
        }
        const investigateCapture=month=>{
          const sample=record.treasure;
          if(sample.foundMonth)return;
          for(const [cityId,capture] of captures){
            if(sample.cityId && sample.cityId!==cityId)continue;
            const city=game.city(cityId);
            if(city.owner!==game.player)continue;
            for(const item of concealed.get(cityId)){
              if(sample.itemId && sample.itemId!==item.id)continue;
              let lead=leads(city).find(row=>row.id===item.id);
              if(!lead){
                if(!namedTreasureRumours(game,item.name).some(row=>row.item.id===item.id))continue;
                lead=registerTreasureRumour(game,cityId,item.id,item.name);
              }
              const actor=game.availableGenerals(cityId,'investigate')
                .filter(person=>!checkLead(game,city,lead,person))
                .sort((a,b)=>inquiryGain(game,b,lead)-inquiryGain(game,a,lead))[0];
              if(!actor)continue;
              game.action(cityId,'investigate',actor.id,{targetId:item.id});
              if(!sample.itemId)Object.assign(sample,{...capture,cityId,city:city.name,itemId:item.id,item:item.name,firstOrderMonth:month});
              sample.orders++;
              return;
            }
          }
        };
        if(graduates){
          const {studyBatch,studyRivals,studyRoster,bulkEligible}=await import('./src/game/OfficerStudy.js');
          record.talents={};
          if(potential)record.potentials={};
          for(const city of game.cities)if(city.owner){
            for(const g of game.generals(city.id))g.level=potential?25:awakened?20:15;
            studyRivals(game,city);
          }
          const selected=studyRoster(game).filter(bulkEligible);
          studyBatch(game,selected.map(row=>row.token));
        }
        if(veterans){
          // Stress the late-game layer separately from a normal opening.
          const {branchOptions,promoteArmy,promoteRivals}=await import('./src/game/ArmyBranches.js');
          const assigned={};
          record.branches={};
          for(const city of game.cities){
            if(!city.owner)continue;
            for(const g of game.generals(city.id)){
              g.level=Math.max(10,g.level);
              if(city.owner===game.player){
                const pair=branchOptions(g.armsType);
                const n=assigned[g.armsType]||0;
                promoteArmy(game,city.id,g.id,pair[n%2]);
                assigned[g.armsType]=n+1;
              }
            }
            promoteRivals(game,city);
          }
        }
        const rnd=Math.random;
        Math.random=()=>{throw Error('游戏逻辑绕开了种子')};
        const restore=where=>{
          stage=where;
          const snapshot=game.state;
          for (const c of snapshot.cities) {
            const assets=[c.food,c.money,c.troops,c.population,...c.generals.map(p=>p.troops)];
            if(assets.some(n=>!Number.isSafeInteger(n)||n<0))throw Error(c.name+' 资源异常 '+JSON.stringify(assets));
          }
          if((sets>1 || push || crown) && !['结束','宝物入库'].includes(where) && !((push||crown) && where==='月初' && game.state.month===1) && !(crown && where==='整场战中' && record.saves<4))return;
          const slot=record.saves++%3+1;
          writeSlot(slot,snapshot);
          checkpoint(snapshot);
          record.maxBytes=Math.max(record.maxBytes,new Blob([JSON.stringify(snapshot)]).size);
          const backup=readCheckpoint();
          if (!backup || backup.state.month!==snapshot.month || backup.state.battle?.turn!==snapshot.battle?.turn) throw Error('自动档回退异常');
          game=GameModel.restore(readSlot(slot).state,data);
          if(game.state.month!==snapshot.month || game.battle?.units.length!==snapshot.battle?.units.length)throw Error('战局不一致');
        };
        try {
          for(let month=0;month<months&&!game.state.winner;month++){
            const before=game.state.year*12+game.state.month;
            if(treasures)investigateCapture(month+1);
            const targets=new Set();
            // An expansion playthrough uses legal orders, including redeployment from the rear.
            const field=c=>game.expeditionTargets(c).length;
            const incoming=new Map();
            const forces=c=>game.generals(c.id).reduce((sum,p)=>sum+p.troops,0)+(incoming.get(c.id)||0);
            const holdings=game.ownedCities();
            if(crown) {
              for(const c of holdings) game.distributeAll(c.id);
              holdings.sort((a,b)=>forces(b)-forces(a));
              if(month%6===0)console.log(JSON.stringify({month,scenario:s.id,owned:holdings.length,
                officers:holdings.reduce((n,c)=>n+game.generals(c.id).length,0),
                troops:holdings.reduce((n,c)=>n+forces(c),0),front:holdings.filter(field).map(c=>[c.name,forces(c),c.food])}));
            }
            for(const city of holdings){
              if(!city.domesticDelegation)assignPolicy(game,city.id,{
                enabled:true,policy:crown?'balanced':Object.keys(policies)[city.id%6],recruit:true,
                replenish:['focus','fair','strength'][city.id%3]
              });
              if(crown) {
                const open=game.expeditionTargets(city);
                if(!open.length) {
                  const reachable=game.transportTargets(city.id).map(t=>t.city).filter(c=>field(c)&&c.food>150);
                  if(!reachable.length) continue;
                  const movable=game.availableGenerals(city.id,'move').sort((a,b)=>b.troops-a.troops);
                  if(movable.length<2)continue;
                  const party=movable.slice(0,-1).filter(p=>p.troops>=300);
                  if(!party.length) continue;
                  const destination=reachable.sort((a,b)=>forces(a)-forces(b))[0];
                  game.issueOrders(city.id,'move',party.map(p=>p.id),{targetId:destination.id});
                  incoming.set(destination.id,(incoming.get(destination.id)||0)+party.reduce((sum,p)=>sum+p.troops,0));
                  continue;
                }
                if(strategy){
                  if(game.orders.some(o=>o.type==='battle' && o.cityId===city.id && !o.resolved))continue;
                  const options=()=>marchTargets(game,city).filter(c=>!targets.has(c.target.id));
                  let pick=options()[0];
                  if(pick?.action==='scout' && city.money>=70 && (pick.support?.troops??pick.plan.review.combined)>=2200){
                    const scout=marchScout(game,city,pick.target,pick.plan.ids);
                    if(scout){
                      game.action(city.id,'scout',scout.id,{targetId:pick.target.id});
                      record.playerScouts=(record.playerScouts||0)+1;
                      pick=options()[0];
                    }
                  }
                  if(trace && month%3===0)console.log(JSON.stringify({road:city.name,month,money:city.money,
                    offers:options().map(o=>[o.target.name,o.label,o.plan.review?.combined,o.support?.troops,o.intel?.totalTroops])}));
                  if(!pick || ['hold','scout'].includes(pick.action))continue;
                  const {target,plan,support}=pick;
                  if(pick.action==='joint'){
                    game.queueJointExpedition(target.id,{cityId:city.id,ids:plan.ids,food:plan.food},
                      {cityId:support.source.id,ids:support.ids,food:support.food});
                    record.jointPlans=(record.jointPlans||0)+1;
                  }else game.queueExpedition(city.id,target.id,plan.ids,{food:plan.food});
                  targets.add(target.id);
                  continue;
                }
                if(advice){
                  // Consult the same public briefing as the player. Scout at most one city per turn.
                  const vacant=open.find(t=>!t.owner&&!targets.has(t.id));
                  const border=open.filter(t=>t.owner);
                  const age=t=>{
                    const intel=game.cityIntel(t);
                    return intel?(game.state.year-intel.year)*12+game.state.month-intel.month:Infinity;
                  };
                  const check=border.sort((a,b)=>age(b)-age(a))[0];
                  if(!vacant && check && age(check)>1 && city.money>=100 && forces(city)>=3000){
                    const scout=marchScout(game,city,check,[]);
                    if(scout && !scout.troops){
                      game.action(city.id,'scout',scout.id,{targetId:check.id});
                      record.playerScouts=(record.playerScouts||0)+1;
                    }
                  }
                  const target=vacant || border.filter(t=>age(t)<=1).sort((a,b)=>game.cityIntel(a).totalTroops-game.cityIntel(b).totalTroops)[0] || check;
                  if(!target)continue;
                  const plan=recommendMarch(game,city,target);
                  if(!plan.ids)continue;
                  const {combined,rounds,risks}=plan.review;
                  if(target.owner && (combined<2200 || rounds<14 || risks.includes('孤军出战') ||
                    (age(target)<=1 ? combined<game.cityIntel(target).totalTroops : combined<5000)))continue;
                  game.queueExpedition(city.id,target.id,plan.ids,{food:plan.food});
                  targets.add(target.id);
                  continue;
                }
                const ready=game.availableGenerals(city.id,'battle').sort((a,b)=>b.troops-a.troops);
                const free=open.find(c=>!c.owner && !targets.has(c.id));
                if(free && ready.length>=2 && city.food>15) {
                  game.queueExpedition(city.id,free.id,[ready.pop().id],{food:10});
                  targets.add(free.id);
                }
                const hostile=open.filter(c=>c.owner);
                if(!hostile.length || city.food<80 || !ready.length)continue;
                const target=hostile[(month+city.id)%hostile.length];
                const party=ready.slice(0,Math.min(10,Math.max(1,ready.length-1)));
                const troops=party.reduce((sum,p)=>sum+p.troops,0);
                if(troops<2200 || (troops<4000 && month%3))continue;
                const food=Math.min(Math.floor(city.food*.8),battleFoodConsumption(troops)*24+1);
                if(food<battleFoodConsumption(troops)*6)continue;
                game.queueExpedition(city.id,target.id,party.map(p=>p.id),{food});
                targets.add(target.id);
                continue;
              }
              if(push) {
                if (month%2 || targets.size>=3 || city.food<100)continue;
                const neighbors=game.expeditionTargets(city).filter(t=>!targets.has(t.id));
                if(!neighbors.length)continue;
                const target=neighbors.find(t=>!t.owner) || neighbors[month/2%neighbors.length];
                const ready=game.availableGenerals(city.id,'battle').sort((a,b)=>b.troops-a.troops);
                const party=ready.slice(0,Math.min(10,ready.length-1,target.owner?10:1));
                if(!party.length || (target.owner && party.reduce((sum,u)=>sum+u.troops,0)<1500))continue;
                game.queueExpedition(city.id,target.id,party.map(u=>u.id),{food:Math.floor(city.food*.75)});
                targets.add(target.id);
                continue;
              }
              if(hold || month%6 || targets.size>=2 || !city.food)continue;
              const target=game.expeditionTargets(city).find(t=>t.owner&&t.owner!==game.player&&!targets.has(t.id)&&game.battleDefenders(t).length);
              if(!target)continue;
              game.distributeAll(city.id);
              const troops=game.availableGenerals(city.id,'battle').filter(u=>u.troops&&u.name!==game.player).sort((a,b)=>b.troops-a.troops).slice(0,3);
              if(!troops.length)continue;
              game.queueExpedition(city.id,target.id,troops.map(u=>u.id));
              targets.add(target.id);
            }
            if(supply && crown){
              const fronts=frontSupplyPlan(game);
              const selected=fronts.flatMap(f=>f.columns).filter(c=>!rearOnly || !c.front);
              if(trace)for(const f of fronts.filter(f=>f.isolated)){
                console.log(JSON.stringify({watch:f.name,month:month+1,stock:f.stock,rounds:f.rounds,
                  urgent:f.urgent,needed:f.needed,gap:f.gap,cash:game.city(f.id).money}));
              }
              if(buyRelief)for(const f of fronts.filter(f=>f.isolated && f.urgent)){
                const city=game.city(f.id);
                const clerk=game.availableGenerals(f.id,'exchange').find(p=>city.tracking?.paused || city.tracking?.actor!==p.id);
                const amount=Math.min(f.gap,Math.floor(city.money/game.grainPrice(city,'buy')));
                if(clerk && amount>0){
                  game.action(f.id,'exchange',clerk.id,{direction:'buy',amount});
                  record.purchases=(record.purchases||0)+1;
                  record.paid=(record.paid||0)+amount*game.grainPrice(city,'buy');
                }
              }
              if(selected.length){
                dispatchFrontSupply(game,selected);
                record.relief=(record.relief||0)+selected.filter(c=>c.front).length;
                record.dispatches=(record.dispatches||0)+selected.length;
                record.grain=(record.grain||0)+selected.reduce((n,c)=>n+c.food,0);
              }
            }
            const plan=JSON.stringify(game.domesticDelegationPlans());
            restore('月初');
            if(JSON.stringify(game.domesticDelegationPlans())!==plan)throw Error('读档改变了本月安排');
            game.onCouncil=({cityId,start,end,orders,banquets})=>{
              const totals={...start};
              totals.money-=banquets*100;
              const actions=new Set();
              for(const o of orders){
                for(const id of o.personIds||[o.personId]){
                  if(actions.has(id))throw Error('重复接令 '+id);
                  actions.add(id);
                }
                totals.money-=game.rules[o.type].money;
                if(o.type==='scout')record.scouts++;
                if(o.type==='transport'){
                  for(const key of Object.keys(totals)) totals[key]-=o.cargo[key];
                  record.reliefFood+=o.cargo.food;
                  record.transports++;
                }
                if(o.type==='move'){totals.troops-=o.traveler.troops;record.moved++}
                if(o.type==='battle'){totals.food-=o.cargo.food;totals.money-=o.cargo.money;record.rivalMarches++}
                if(o.type==='recruit'){totals.money-=o.amount/10;totals.troops+=o.amount}
                if(o.type==='exchange'){totals.money-=o.quantity*game.grainPrice(game.city(cityId),'buy');totals.food+=o.quantity}
                if(o.type==='surrender'&&o.resultDetail?.status==='success')
                  totals.troops+=game.generals(cityId).find(p=>p.id===o.targetId).troops;
              }
              if(JSON.stringify(totals)!==JSON.stringify(end))throw Error('收支不符 '+JSON.stringify({cityId,totals,end}));
              record.councils++;
              if(end.money===0)record.noGold++;
              if(end.food===0)record.famine++;
            };
            const council=game.runAI.bind(game);
            game.runAI=events=>{
              const then=performance.now();
              const result=council(events);
              councilTimes.push(performance.now()-then);
              game.runAI=council;
              return result;
            };
            game.endMonth();
            let fights=0;
            for(let step=0;game.state.pendingMonth&&step<80;step++){
              restore('结算中');
              if(game.state.succession){
                const heirs=game.successionCandidates();
                if(!heirs.length)throw Error('无可继任者');
                game.chooseSuccessor(heirs[0].id);
                record.successions++;
              }
              if(game.battle){
                fights++;
                record[game.battle.mode]++;
                if(game.battle.deployment){
                  const defenders=game.battleDefenders(game.city(game.battle.toId)).slice(0,10);
                  if(defenseTactic)game.battle.deployment.tactic=defenseTactic;
                  game.deployDefenders(defenders.map(u=>u.id));
                  restore('布阵后');
                }
                if(full && game.battle) {
                  const opening=game.battle;
                  if(graduates)for(const u of opening.units){
                    if(potential && u.potential)record.potentials[u.potential]=(record.potentials[u.potential]||0)+1;
                    if(u.mastery)record.talents[u.mastery]=(record.talents[u.mastery]||0)+1;
                  }
                  if(veterans)for(const u of opening.units){
                    if(u.branch)record.branches[u.branch]=(record.branches[u.branch]||0)+1;
                  }
                  const count=side=>opening.units.filter(u=>u.side===side).reduce((n,u)=>n+u.troops,0);
                  const snapshot=trace && {month:month+1,mode:opening.mode,city:game.city(opening.toId).name,
                    own:count('player'),foe:count('enemy'),food:opening.supplies.player,enemyFood:opening.supplies.enemy,
                    party:opening.units.filter(u=>u.side==='player').length,opposition:opening.units.filter(u=>u.side==='enemy').length};
                  const first=!record.first && {mode:opening.mode,month:month+1,player:count('player'),enemy:count('enemy'),
                    playerFood:opening.supplies.player,enemyFood:opening.supplies.enemy};
                  // Trace actual formations as well as outcomes, without consuming game RNG.
                  const core=opening.map.objective;
                  const radius=u=>Math.abs(u.x-core.x)+Math.abs(u.y-core.y);
                  if(first){
                    first.city=game.city(opening.toId).name;
                    first.tactic=opening.tactic;
                    first.maxRadius=0;
                    first.start=opening.units.map(u=>[u.side,u.name,u.armsType,u.troops,u.x,u.y]);
                  }
                  const test=verify?createComparison(game):null;
                  function createComparison(model) {
                    const other=Object.assign(Object.create(GameModel.prototype),{state:structuredClone(model.state)});
                    return {other,simulation:createBattleRun(other)};
                  }
                  function compare(order) {
                    if(!test)return;
                    const a=test.simulation.step();
                    if(JSON.stringify(a)!==JSON.stringify(order))throw Error('快算决策不一致 '+JSON.stringify({quick:a,regular:order}));
                    record.actions++;
                    const state=g=>JSON.stringify(g.battle?[g.battle.units,g.battle.supplies,g.battle.turn,g.battle.weather,
                      g.battle.log,g.battle.rngState,g.state.random]:g.state);
                    const regular=state(game),quick=state(test.other);
                    if(regular!==quick){
                      let i=0;
                      while(regular[i]===quick[i])i++;
                      throw Error('快算状态不一致 '+JSON.stringify(order)+' '+regular.slice(Math.max(0,i-90),i+150)+' vs '+quick.slice(Math.max(0,i-90),i+150));
                    }
                  }
                  let preferred=null;
                  for(let i=0;game.battle&&i<1600;i++){
                    const b=game.battle;
                    if(first && !first.contact){
                      const line=b.units.filter(u=>u.side==='player' && u.troops>0);
                      first.maxRadius=Math.max(first.maxRadius,...line.map(radius));
                      if(b.units.some(u=>u.troops<u.initialTroops)){
                        first.contact=b.turn;
                        first.onCore=line.some(u=>radius(u)===0);
                        first.formation=line.map(radius);
                      }
                    }
                    const a=planAutoBattleAction(b,preferred);
                    if(test)game.beginBattleEffects();
                    preferred=null;
                    if(!a){
                      b.message='敌军开始行动。';
                      game.endBattleTurn();
                      if(test) {game.takeBattleEffects();compare(a)}
                      if(game.battle&&b.turn%5===0 && !test)restore('整场战中');
                      continue;
                    }
                    const u=b.units.find(unit=>unit.id===a.unitId);
                    if(a.type==='move'){ game.battleAction(u.id,a.x,a.y);preferred=u.id; }
                    else if(a.type==='attack')game.battleAttack(u,b.units.find(t=>t.id===a.targetId));
                    else if(a.type==='skill')game.battleSkill(u.id,a.skillId,a.targetId);
                    else if(a.type==='wait')game.battleWait(u.id);
                    else throw Error('未知行动 '+a.type);
                    if(test) {
                      game.takeBattleEffects();
                      compare(a);
                      // The animated HUD selects the next actionable officer after a completed order.
                      if(a.type!=='move' && game.battle) {
                        const player=b.units.filter(u=>u.side==='player');
                        const after=player.findIndex(u=>u.id===a.unitId)+1;
                        preferred=player.slice(after).concat(player.slice(0,after)).find(canAct)?.id??null;
                      }
                    }
                  }
                  if(test) record.compared++;
                  if(game.battle) throw Error('战局未结束');
                  if(treasures && opening.mode==='attack' && concealed.has(opening.toId) &&
                    game.state.lastBattleReport.winner==='player' && game.city(opening.toId).owner===game.player){
                    const {foodUsed,playerLoss,round}=game.state.lastBattleReport;
                    if(!captures.has(opening.toId))captures.set(opening.toId,{captureMonth:month+1,foodUsed,playerLoss,battleRounds:round});
                    record.treasure.capturedCities=captures.size;
                  }
                  if(trace){
                    const {winner,reason,round,playerLoss,enemyLoss}=game.state.lastBattleReport;
                    console.log(JSON.stringify({...snapshot,winner,reason,round,playerLoss,enemyLoss}));
                  }
                  if(first) {
                    const {winner,reason,round}=game.state.lastBattleReport;
                    record.first={...first,winner,reason,round};
                  }
                } else if(game.battle){
                  game.endBattleTurn();
                  restore('战中');
                }
                if(game.battle) game.retreat();
                restore('战后');
                game.acknowledgeBattleReport();
              }
              game.finishPendingMonth();
            }
            if(fights>1) record.multi++;
            if(game.state.pendingMonth || game.state.year*12+game.state.month!==before+1 || game.finishPendingMonth()!==null) throw Error('月份未正确推进');
            record.months++;
            const sample=record.treasure;
            if(sample?.itemId && !sample.foundMonth){
              const inVault=()=> {
                const city=game.city(sample.cityId);
                return city.owner===game.player && city.items.some(item=>item.id===sample.itemId && item.found);
              };
              if(inVault()){
                sample.foundMonth=month+1;
                restore('宝物入库');
                if(!inVault())throw Error('攻城取得的原物读档后不在府库');
              }
            }
          }
          restore('结束');
          record.result=game.state.winner||'进行中';
          record.cities=game.ownedCities().length;
          councilTimes.sort((a,b)=>a-b);
          record.p95Ms=Number(councilTimes[Math.floor(councilTimes.length*.95)].toFixed(2));
          const owners=game.cities.map(c=>c.owner).filter(Boolean);
          record.neutral=38-owners.length;
          record.factions=new Set(owners).size;
          record.largest=Math.max(...owners.map(r=>owners.filter(name=>name===r).length));
          record.hungry=game.cities.filter(c=>c.owner && (c.famine || c.food===0)).length;
          runs.push(record);
          console.log(JSON.stringify(record));
        }catch(e){
          throw Error(JSON.stringify({record,stage,ruler})+' '+e.stack);
        }finally{Math.random=rnd}
      }
      return runs;
    },{chosenRuler:process.env.RULER||'',difficulty:process.env.DIFFICULTY||'standard',rearOnly:process.env.REAR_ONLY==='1',buyRelief:process.env.BUY_RELIEF==='1',strategy:process.env.STRATEGY==='1',advice:process.env.ADVICE==='1',supply:process.env.SUPPLY==='1',trace:process.env.TRACE==='1',potential:process.env.POTENTIAL==='1',awakened:process.env.AWAKENED==='1',graduates:process.env.GRADUATES==='1',veterans:process.env.VETERANS==='1',defenseTactic:process.env.DEFENSE_TACTIC||'',minor:process.env.MINOR==='1',verify:process.env.VERIFY==='1',scenario:process.env.SCENARIO==null?null:Number(process.env.SCENARIO),crown:process.env.CROWN==='1',push:process.env.PUSH==='1',sets:Number(process.env.SEEDS||1),hold:process.env.HOLD==='1',full:process.env.FULL==='1',months:Number(process.env.MONTHS||24),seed:Number(process.env.SEED||20261213),treasures:process.env.TREASURES==='1'});
    assert.equal(runs.length,(process.env.SCENARIO==null?4:1)*Number(process.env.SEEDS||1));
    assert.deepEqual(errors,[]);
    if(process.env.CROWN==='1') {
      assert.ok(runs.every(r=>r.result!=='victory'||r.cities===38));
      if(process.env.WIN==='1')assert.ok(runs.every(r=>r.result==='victory'));
      if(runs.at(-1).result==='victory') {
        const tap=action=>page.locator('[data-action="'+action+'"]').first().tap({timeout:4000});
        await page.reload();
        await tap('load-slot');
        const summary=page.locator('.chronicle-headline-stats');
        const text=await summary.innerText({timeout:5000});
        assert.match(text,/38\s*\/\s*38/);
        if(process.env.SCREEN) await page.screenshot({path:'test-results/crown-'+runs.at(-1).scenario+'.jpg'});
        await tap('save-chronicle');
        assert.match(await page.locator('.chronicle-save-status').innerText(),/已保存/);
        await tap('menu');
        await page.reload();
        await tap('open-chronicle-archive');
        await tap('view-chronicle');
        await page.locator('section[aria-labelledby="chronicle-officers"] > ul [data-action="officer-career"]').first().tap();
        const career=page.locator('.career-scroll[open]');
        assert.match(await career.innerText({timeout:4000}),/随军一统天下/);
        assert.equal(await career.locator('.career-tally dd').count(),4);
        if(process.env.SCREEN)await page.screenshot({path:'test-results/career-victory.jpg'});
        await career.locator('nav button').nth(1).tap();
        assert.equal(await career.locator('.honor-row').count(),11);
        await career.locator('form button').tap();
        await career.waitFor({state:'hidden'});
        assert.equal(await summary.innerText(),text);
        console.log('一统天下、保存纪事、重启回看通过');
      }
      assert.deepEqual(errors,[]);
      return;
    }
    if(process.env.MINOR==='1'){
      assert.ok(runs.every(r=>r.startStaff>=2 && r.councils>0 && r.months>0 && r.saves>0));
      assert.deepEqual(errors,[]);
      return;
    }
    if(process.env.HOLD==='1'){
      assert.ok(runs.every(r=>!r.attack));
      return;
    }
    if(process.env.PUSH!=='1') assert.ok(runs.some(r=>r.multi>0));
    assert.ok(runs.some(r=>r.attack>0));
    if(process.env.FULL!=='1')assert.ok(runs.some(r=>r.defend>0));
  }finally{await browser.close();zip?.close()}
})();
