const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({headless:true,channel:'chrome'});
  try {
    const p=await browser.newPage({viewport:{width:720,height:876}});
    await p.goto(process.env.GAME_URL||'http://127.0.0.1:8080/');
    const sheet=await p.evaluate(async()=>{
      const {vanguard}=await import('/src/jade/battle/vanguard.js');
      const {standardEffects}=await import('/src/jade/battle/standardEffects.js');
      const {heroCues}=await import('/src/game/BattleSkillVfx.js');
      if(Object.keys(heroCues).length!==32)throw Error('新增战法演出缺失');
      const all={...vanguard,...standardEffects,...heroCues};
      const {arts}=await import('/src/game/BattleArts.js');
      const {battleSkillCue,paintSkillCue}=await import('/src/game/BattleSkillVfx.js');
      const canvas=document.createElement('canvas');
      canvas.width=720;canvas.height=Object.keys(all).length*146;
      const c=canvas.getContext('2d');
      for(const [row,artId] of Object.keys(all).entries()){
        const skill=arts[artId];
        const cue=battleSkillCue({type:'cast',artId,skillId:skill.cue});
        if(cue!==all[artId])throw Error('专属特效未接入');
        const times=[-95,40,180];
        for(const [col,age] of times.entries()){
          const x=240*col,y=146*row,from={x:x+(skill.area?120:70),y:y+94};
          const to={x:from.x+(artId==='eagleEye'?133:50),y:y+85};
          const targets=(skill.area||standardEffects[artId])?[to,{x:from.x-50,y:from.y+9},{x:from.x-15,y:from.y-38}]:[to];
          c.save();
          c.fillStyle='#263b39';c.fillRect(x,y,239,145);
          c.beginPath();c.rect(x,y,239,145);c.clip();
          c.fillStyle='#a1af8a';
          for(const t of [from,...targets]){c.beginPath();c.ellipse(t.x,t.y,13,6,0,0,Math.PI*2);c.fill()}
          paintSkillCue(c,cue,from,to,targets,50,cue.windup+age,cue.windup,cue.tail,false,[],'晴',.7);
          c.restore();
          if(!c.getTransform().isIdentity)throw Error('画布未复位');
          if(!c.getImageData(x,y,239,145).data.some((v,i)=>i%4===0 && v>170))throw Error(artId+'空白帧 '+age);
          c.fillStyle='#ffebba';c.font='14px serif';c.fillText(skill.name+'  '+age+' ms',x+9,y+18);
        }
      }
      return {jpeg:canvas.toDataURL('image/jpeg',.94),count:Object.keys(all).length};
    });
    assert.ok(sheet);
    require('node:fs').writeFileSync('test-results/vanguard.jpg',Buffer.from(sheet.jpeg.split(',')[1],'base64'));
    console.log(sheet.count+' 门独立演出，共 '+sheet.count*3+' 个采样帧绘制通过');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
