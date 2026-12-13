// Run with node --experimental-default-type=module --test scripts/test-battle-vfx.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attackChoreography, attackPose} from '../src/game/BattleAttackVfx.js';
import {SKILL_CUES} from '../src/game/BattleSkillVfx.js';
import {cueClock, impactPower, cameraKick} from '../src/jade/battle/impact.js';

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
