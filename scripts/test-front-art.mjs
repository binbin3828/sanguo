import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {CITY_POSITIONS,EXPEDITION_NEIGHBORS} from '../src/game/MapData.js';
import {makeBattleMap} from '../src/game/BattleCore.js';
import {cameraFor} from '../src/jade/battle/projection.js';
import {frontArt,frontRect} from '../src/jade/battle/frontArt.js';
import {battleGallery} from '../src/jade/battle/gallery.js';

const names=Object.keys(CITY_POSITIONS);
const id=name=>names.indexOf(name);
const battle=(from,to)=>makeBattleMap(id(from),id(to));

test('每个方向开场均能点到我军，守城方的低檐内城名牌留在画面内',()=>{
  for(const name of names){
    const entry=battleGallery(name);
    const roads=EXPEDITION_NEIGHBORS[name];
    assert.equal(entry.match(/data-action="front-practice"/g).length,roads.length);
    assert.equal(entry.includes('两路合围'),roads.length>1);
    for(const source of roads){
      const map=battle(source,name);
      const label=source+'→'+name;
      assert.ok(entry.includes('data-from="'+source+'"'),label);
      assert.ok(entry.includes(map.fronts[0].name),label);
      for(const anchor of [map.attackerSpawns[0],map.objective]){
        const c=cameraFor(map,390,550);
        c.openReedbeds(anchor);
        for(const [width,height] of [[320,284],[390,550],[812,186],[860,620],[440,695]]){
          c.resize(width,height);
          const {x,y}=c.project(anchor);
          assert.ok(x>18&&x<width-18&&y>24&&y<height-24,label);
          assert.ok(c.zoom*62>=40,label+' 开场武将过小');
          if(anchor===map.attackerSpawns[0] && width<=440){
            for(const unit of map.attackerSpawns.slice(0,5)){
              const pos=c.project(unit);
              assert.ok(pos.x>=19 && pos.x<=width-19 && pos.y>=40 && pos.y<=height-19,
                label+' 出发位被裁切 '+JSON.stringify(pos));
            }
          }
          if(anchor===map.objective){
            const core=c.project(map.objective);
            assert.ok(core.y>Math.max(72*c.zoom,43)+13,label+' 城防牌被裁切 '+core.y);
            assert.ok(core.x>0&&core.x<width,label+' 城核偏离视野');
          }else{
            // 长路线保留武将的点选面积，核心按钮仍应能定位守将和城防牌。
            const focused=cameraFor(map,width,height);
            focused.openReedbeds(anchor);
            focused.focus(map.objective);
            const core=focused.project(map.objective);
            assert.ok(core.y>Math.max(72*focused.zoom,43)+13&&core.y<height-20,label+' 核心定位被裁切');
            assert.ok(core.x>18&&core.x<width-18,label+' 核心定位偏离视野');
          }
        }
      }
    }
  }
});

function asset(name){
  const data=readFileSync(new URL('../src/assets/jade/battle/'+name,import.meta.url));
  assert.equal(data.toString('ascii',1,4),'PNG');
  return {name,width:data.readUInt32BE(16),height:data.readUInt32BE(20)};
}

test('徐州与濮阳画卷按原画定位，同一扇门、桥面、营地与浅滩对准可点格',async()=>{
  const mock=[];
  const context={fillRect(){},drawImage:(art,...values)=>mock.push([art.name,...values])};
  globalThis.document={createElement:()=>({getContext:()=>context})};
  try{
    for(const name of ['front-ground.png','front-verge.png']){
      const page=asset(name);
      assert.equal(page.width,page.height);
    }
    for(const [to,from,quadrant,marks] of [
      ['徐州','濮阳',0,[[164,240,'camp'],[410,164,'plain']]],
      ['徐州','北海',1,[[155,212,'plain'],[331,299,'mountain']]],
      ['徐州','小沛',2,[[148,307,'bridge'],[455,148,'bridge']]],
      ['徐州','下邳',3,[[315,272,'bridge'],[332,119,'ford'],[86,216,'village']]],
      ['濮阳','邺',0,[[192,170,'bridge'],[455,377,'bridge'],[311,250,'camp']]],
      ['濮阳','徐州',1,[[178,223,'village'],[398,261,'village'],[128,380,'village'],[406,128,'village']]],
      ['濮阳','许昌',2,[[471,139,'camp'],[382,227,'plain']]]
    ]){
      const map=battle(from,to);
      mock.length=0;
      const canvas=await frontArt(map,asset);
      assert.deepEqual(frontRect(map),[0,0,canvas.width,canvas.height]);
      const tile=(call,x,y)=>{
        const [,l,t,w,h,u,v,dw,dh]=call;
        return map.tiles[Math.floor((v+(y-t)*dh/h)*map.height/canvas.height)]
          [Math.floor((u+(x-l)*dw/w)*map.width/canvas.width)];
      };
      if(to==='徐州'){
        for(const x of [477,1296])assert.equal(tile(mock[0],x,740),'gate');
        assert.equal(tile(mock[0],895,460),'city');
      }else{
        assert.equal(tile(mock[0],373,550),'gate');
        assert.equal(tile(mock[0],812,388),'gate');
        assert.equal(tile(mock[0],372,378),'city');
      }
      const plate=mock[1];
      const half=asset(plate[0]).width/2;
      for(const [x,y,type] of marks){
        assert.equal(tile(plate,x+quadrant%2*half,y+Math.floor(quadrant/2)*half),type,from+'→'+to+' '+x+','+y);
      }
    }
  }finally{delete globalThis.document;}
});
