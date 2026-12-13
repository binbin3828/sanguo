const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('?battleMap=襄阳&arts=ready',process.env.GAME_URL || 'http://127.0.0.1:8080/').href);
  await page.locator('[data-action="battle-skill-open"]').waitFor({timeout:15000});
  const runs=await page.evaluate(async ready=>{
    const {loadCatalog}=await import('/src/game/GameData.js');
    const {artPractice,practiceCities}=await import('/src/game/ArtPractice.js');
    const {planAutoBattleAction}=await import('/src/game/AutoBattle.js');
    const {arts}=await import('/src/game/BattleArts.js');
    const {checkpoint}=await import('/src/game/SaveStore.js');
    const data=await loadCatalog();
    const original=JSON.stringify(data);
    const runs=[];
    for(const name of practiceCities){
      const game=artPractice(data,name,ready);
      if(checkpoint(game.state))throw Error('演练污染存档');
      const fields={name,ready,actions:0,arts:[],turn:1};
      const cast=game.battleSkillForSide.bind(game);
      game.battleSkillForSide=(id,skill,...rest)=>{
        if(arts[skill])fields.arts.push([game.battle.turn,skill]);
        return cast(id,skill,...rest);
      };
      let preferred=null;
      while(game.battle && fields.actions++<500){
        const b=game.battle;
        fields.turn=b.turn;
        const action=planAutoBattleAction(b,preferred);
        preferred=null;
        if(!action){game.endBattleTurn();continue}
        const u=b.units.find(other=>other.id===action.unitId);
        if(action.type==='move'){game.battleAction(u.id,action.x,action.y);preferred=u.id}
        else if(action.type==='attack')game.battleAttack(u,b.units.find(other=>other.id===action.targetId));
        else if(action.type==='skill')game.battleSkill(u.id,action.skillId,action.targetId);
        else if(action.type==='wait')game.battleWait(u.id);
        else throw Error('未知行动 '+action.type);
      }
      if(game.battle || !game.state.lastBattleReport)throw Error('演练无法结束 '+name);
      fields.winner=game.state.lastBattleReport.winner;
      runs.push(fields);
    }
    if(original!==JSON.stringify(data))throw Error('污染原剧本');
    return runs;
  },process.env.READY==='1');
  console.log(JSON.stringify(runs));
  assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>/baye2-(save|auto)/.test(k))),false);
 }finally{await browser.close()}
})();
