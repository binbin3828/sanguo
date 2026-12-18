import test from 'node:test';
import assert from 'node:assert/strict';
import {officerGrade,sortRoster,attributeGuide} from '../src/jade/officerGrade.js';

test('五种品级、扩展剧本和旧侦察记录沿用原有品级，未知人物不猜测',()=>{
  for(const [tier,letter] of ['SSS','SS','S','A','B'].entries()){
    assert.ok(officerGrade({tier}).includes('</span>'+letter+'</span>'));
  }
  assert.match(officerGrade({name:'张飞'},true),/SS · 传奇/);
  assert.match(officerGrade({name:'张角'},true),/SS · 传奇/);
  assert.match(officerGrade({name:'自建',tier:0},true),/SSS/);
  assert.equal(officerGrade({name:'未知'},true),'');
  assert.equal(officerGrade({tier:99}),'');
});

test('驻将综合分计入修习后的统率，保留原始顺序与五维说明',()=>{
  const game={force:g=>g.force,intelligence:g=>g.intelligence};
  const a={name:'甲',level:1,force:82,intelligence:65,leadership:70};
  const b={...a,name:'乙',force:81,path:'command'};
  const officers=[a,b];
  assert.deepEqual(sortRoster(game,officers),[b,a]);
  assert.deepEqual(officers,[a,b]);
  for(const stat of ['统率','武力','智力','政治','魅力']) assert.ok(attributeGuide().includes(stat));
});
