import test from 'node:test';
import assert from 'node:assert/strict';
import {officerGrade} from '../src/jade/officerGrade.js';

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
