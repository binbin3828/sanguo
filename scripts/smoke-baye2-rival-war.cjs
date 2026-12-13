// Compare real field orders, remote settlements, and interrupted turns.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',msg=>{if(msg.type()==='log')console.log(msg.text())});
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
  await page.evaluate(async()=>{
    const {GameModel}=await import('/src/game/GameModel.js');
    const {createBattleRun}=await import('/src/game/BattleSimulation.js');
    const {loadCatalog}=await import('/src/game/GameData.js');
    const {checkpoint,readCheckpoint}=await import('/src/game/SaveStore.js');
    const {stepRivalBattle}=await import('/src/game/RivalBattle.js');
    const data=await loadCatalog();
    const sample=new GameModel(data,2,'刘备',208);
    const pairs=sample.cities.filter(c=>c.owner).flatMap(c=>sample.expeditionTargets(c)
      .filter(d=>d.owner).map(d=>[c.id,d.id,Math.min(10,sample.generals(c.id).length)+Math.min(10,sample.generals(d.id).length)]))
      .sort((a,b)=>a[2]-b[2]);
    for(const [pos,food] of [[0,1250],[Math.floor(pairs.length/2),1250],[pairs.length-1,1250],[0,1]]){
      const [from,to]=pairs[pos];
      const owner=sample.city(from).owner;
      const game=new GameModel(data,2,owner,208+pos);
      const source=game.city(from),target=game.city(to);
      for(const city of [source,target]){
        city.food=1800;city.troops=0;
        for(const p of game.generals(city.id)) p.troops=Math.min(game.maxTroops(p),1300);
      }
      const party=game.battleDefenders(source).slice(0,10);
      const snapshot=structuredClone(game.state);
      game.openAttackBattle(source,target,party,food,0,'steady');
      const run=createBattleRun(game),times=[];
      const before=performance.now();
      while(!run.finished){
        const start=performance.now();
        run.slice();
        times.push(performance.now()-start);
      }
      const result=game.state.lastBattleReport;
      const visibleTime=performance.now()-before;
      const observer=data.scenarios[2].rulers.find(r=>r!==source.owner && r!==snapshot.cities.find(c=>c.id===to).owner && r!==owner);
      let remote=new GameModel(data,2,observer,208+pos);
      remote.state.cities=snapshot.cities;
      remote.deferRivalBattles=true;
      const sent=remote.battleDefenders(remote.city(from)).slice(0,10);
      remote.orderExpedition(remote.city(from),remote.city(to),sent,food);
      remote.state.pendingMonth={year:208,month:1,events:[],reports:[],before:[...remote.worldSnapshot()]};
      const initialLog=JSON.stringify(remote.state.chronicle);
      remote.resolveOrders(remote.state.pendingMonth.events);
      if(!remote.state.rivalBattle || remote.battle)throw Error('未隐藏交战');
      const begin=performance.now();
      let n=0;
      while(remote.state.rivalBattle){
        stepRivalBattle(remote,n===0?0:7);
        if(remote.battle) throw Error('战场泄漏');
        if((n===0 || n===5) && remote.state.rivalBattle){
          checkpoint(remote.state);
          remote=GameModel.restore(readCheckpoint().state,data);
          remote.deferRivalBattles=true;
          if(remote.finishPendingMonth()!==null || !remote.state.rivalBattle)throw Error('读档跳过战事');
        }
        if(++n>2000)throw Error('无法结束');
      }
      if(remote.state.lastBattleReport || initialLog!==JSON.stringify(remote.state.chronicle) ||
        remote.state.pendingMonth.reports.length) throw Error('玩家纪事被改写');
      const event=remote.state.pendingMonth.events.find(e=>e.battleOutcome);
      if(food===1 && result.winner!=='enemy')throw Error('断粮未能守住');
      if(!event || event.round!==result.round || (event.battleOutcome==='captured')!==(result.winner==='player'))
        throw Error('胜负与进程不一致');
      if(JSON.stringify(remote.state.random)!==JSON.stringify(game.state.random)) throw Error('随机序列不一致');
      const score=g=>g.cities.flatMap(c=>c.generals.map(p=>[c.id,p.id,p.status,p.troops,p.level,p.experience]));
      if(JSON.stringify(score(remote))!==JSON.stringify(score(game)) ||
        remote.city(to).money!==game.city(to).money || remote.city(to).food!==game.city(to).food || remote.city(to).owner!==game.city(to).owner)throw Error('实际损益不符');
      const remoteTime=performance.now()-begin;
      console.log(JSON.stringify({from:source.name,to:target.name,size:pairs[pos][2],winner:result.winner,reason:result.reason,
        turns:result.round,actions:run.actions,ms:Math.round(visibleTime),remoteMs:Math.round(remoteTime),maxSlice:Math.round(Math.max(...times))}));
    }
  });
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
