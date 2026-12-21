// Run with node --experimental-default-type=module --test scripts/test-battle-vfx.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attackChoreography, attackPose} from '../src/game/BattleAttackVfx.js';
import {SKILL_CUES} from '../src/game/BattleSkillVfx.js';
import {cueClock, impactPower, cameraKick} from '../src/jade/battle/impact.js';
import {waterTrail, waterImpact} from '../src/jade/battle/water.js';
import {marchCue} from '../src/game/InterfaceAudio.js';
import {actionCues} from '../src/game/ShanheAudio.js';
import {riverStance} from '../src/game/BattleCore.js';

test('跳过时取消待解码和已播放的战斗音效，不中断点选音，恢复后只播新动作',async t=>{
  const started=[],stopped=[];
  const originalFetch=globalThis.fetch;
  t.after(()=>{
    globalThis.fetch=originalFetch;
    delete globalThis.document;
    delete globalThis.AudioContext;
  });
  let finish;
  const decoded=new Promise(resolve=>{finish=resolve;});
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(0)});
  globalThis.document={hidden:false,body:{classList:{contains:()=>false}}};
  globalThis.AudioContext=class{
    state='running';
    currentTime=1;
    decodeAudioData(){return decoded;}
    createGain(){return {connect(){},disconnect(){},gain:{
      cancelScheduledValues(){},setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){}
    }};}
    createBufferSource(){return {
      connect(){},disconnect(){},start(){started.push(this);},stop(){stopped.push(this);}
    };}
  };
  const audio=await import('../src/game/InterfaceAudio.js?voice-test');
  const hit=()=>audio.playBattleSkillSound('breakFormation','impact');
  hit();
  await flush();
  audio.stopBattleSounds();
  finish({});
  await flush();
  assert.equal(started.length,0);
  hit();
  audio.marchAudio('步兵',[false,true],120)(0);
  audio.playUiSound('select');
  await flush();
  assert.equal(started.length,3);
  audio.stopBattleSounds();
  audio.stopBattleSounds();
  assert.deepEqual(stopped,started.slice(0,2));
  audio.stopSelectionSound();
  assert.deepEqual(stopped,started);
  hit();
  await flush();
  assert.equal(started.length,4);
  started.at(-1).onended();
  hit();
  audio.setSoundEffectsEnabled(false);
  audio.setSoundEffectsEnabled(true);
  await flush();
  assert.equal(started.length,4);
  assert.equal(stopped.length,3);
});

test('河流和浅滩按兵种播放音效，桥面沿用陆地声', () => {
  for (const [armsType, sound] of Object.entries({
    水军:'row', 水兵:'row', 骑兵:'splashRide', 步兵:'wade', 弓兵:'wade', 极兵:'splashHeavy', 玄兵:'splashSpirit'
  })) {
    assert.ok(actionCues[sound]);
    for (const tile of ['river','ford','bridge']) {
      const stance=riverStance({armsType},tile);
      const dry = armsType==='骑兵' ? 'ride' : 'march';
      assert.equal(marchCue(armsType,!!stance),tile==='bridge'?dry:sound);
    }
  }
});

test('跨岸时保留原水格浪纹，不在陆地生成新水花，退场后清空', () => {
  const points=[0,1,2,3].map(i=>({x:60*i,y:0}));
  const route=['','wading','',''];
  const marks=[];
  const brush={
    moveTo(x){marks.push(x);return this;},
    quadraticCurveTo(){return this;},stroke(){return this;},lineTo(){return this;}
  };
  waterTrail(brush,route,points,.3,'骑兵',true);
  assert.equal(marks.length,0);
  // At the shoreline the two previous contacts still have two arcs each.
  // Disable airborne spray here, since individual drops may cross the bank.
  waterTrail(brush,route,points,1.7,'骑兵',false);
  assert.equal(marks.length,6); // two foam arcs and one shadow per contact
  assert.ok(Math.max(...marks)<60);
  marks.length=0;
  waterTrail(brush,route,points,3,'骑兵',true);
  assert.equal(marks.length,0);
  for (const age of [-1,1,2]) waterImpact(null,null,null,48,age,1,true);
});

const hit = {type:'hit',from:{x:2,y:2},to:{x:3,y:1}};
const damage = [{loss:340}];

test('各兵种普攻与反击有独立出手点，水军上岸换招，动作结束回到原位', () => {
  const styles = new Set();
  for (const armsType of ['步兵','骑兵','弓兵','水军','极兵','玄兵']) {
    const attack = attackChoreography({...hit,armsType},true);
    const counter = attackChoreography({...hit,armsType,kind:'counter'},true);
    styles.add(attack.shape);
    assert.ok(counter.contact < attack.contact && counter.tail < attack.tail);
    for (const plan of [attack,counter]) {
      assert.ok(plan.release > 0 && plan.release < plan.contact);
      for (const time of [0,plan.contact+plan.tail]) {
        const pose = attackPose(plan,time,45,{x:-.6,y:.8},-1);
        assert.equal(Math.hypot(pose.x,pose.y),0);
      }
      assert.ok(impactPower(hit,damage,plan)>0);
    }
  }
  assert.equal(styles.size,6);
  assert.equal(attackChoreography({...hit,armsType:'水军'},false).shortBlade,true);
  assert.equal(attackChoreography({...hit,type:'cast',armsType:'水军'},true),null);
});

test('偶发长帧不会略过命中，震动按真实时间衰减，停顿不阻塞后续动作', () => {
  for(const speed of [1,.59]) {
    const clock=cueClock(1100,speed,380,1);
    assert.equal(clock(100).time,0);
    assert.ok(clock(224).time<380);
    assert.deepEqual(clock(2200),{time:380,impactAge:0});
    assert.deepEqual(clock(2220),{time:380,impactAge:20});
    assert.ok(clock(2260).time>380);
    assert.equal(clock(4200).time,1100);
    const spell=cueClock(1000,speed,0,0);
    assert.equal(spell(0).time,0);
    assert.ok(spell(1).time>0);
  }
});

test('无伤、失败、回复与情报都不震屏，群体只计算一次力度', () => {
  for (const cue of Object.values(SKILL_CUES)) {
    assert.equal(impactPower({},[{loss:-100},{loss:0}],null,cue),0);
    assert.equal(impactPower({failed:true},damage,null,cue),0);
    assert.equal(impactPower({},Array(10).fill(damage[0]),null,cue),impactPower({},damage,null,cue));
    assert.ok(cue.palette.every(ink=>/^#[0-9a-f]{6}$/i.test(ink)));
  }
  assert.equal(impactPower({},[],null,SKILL_CUES.recon),0);
  assert.ok(impactPower({},damage,null,SKILL_CUES.thunder)>impactPower({},damage,null,SKILL_CUES.volley));
});

test('命中只移动战场与特效，镜头结束或中断时复位', () => {
  const world={style:{}},canvas={style:{}};
  const kick=cameraKick({querySelector:()=>world},canvas,1.3);
  for(const end of [250,-1]) {
    kick(0,{x:.6,y:.8});
    assert.equal(world.style.translate,canvas.style.translate);
    assert.match(world.style.translate,/px/);
    kick(end);
    assert.equal(world.style.translate,'');
    assert.equal(canvas.style.translate,'');
  }
});
