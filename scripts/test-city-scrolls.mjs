import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CITY_POSITIONS, EXPEDITION_NEIGHBORS} from '../src/game/MapData.js';
import {makeLegacyBattleMap} from '../src/game/BattleMaps.js';
import {cityScene} from '../src/jade/battle/cityScenes.js';
import {waterways} from '../src/jade/battle/cityScroll.js';
import {paintSurvey} from '../src/jade/battle/survey.js';
import {cameraFor} from '../src/jade/battle/projection.js';

const names=Object.keys(CITY_POSITIONS);
const read=name=>readFileSync(new URL('../src/assets/jade/battle/'+name,import.meta.url));
const titles=new Set();
for(const [id,name] of names.entries()){
  test(name+' · 旧档独立战图、航道和入口',()=>{
    const map=makeLegacyBattleMap(names.indexOf(EXPEDITION_NEIGHBORS[name][0]),id);
    const scene=cityScene(map);
    const preview=read('previews/'+id+'.webp');
    assert.equal(preview.toString('ascii',8,12),'WEBP');
    const cam=cameraFor(map,390,520);
    cam.view(cam.middle,cam.fit);
    cam.resize(844,390);
    assert.deepEqual(cam.matrix(48).slice(1,3),[0,0]);
    assert.ok(cam.inOverview);
    if(name==='濮阳'){
      assert.equal(map.scene,'puyang-reedbeds-v1');
      const art=read('puyang.png');
      assert.deepEqual([art.readUInt32BE(16),art.readUInt32BE(20)],[941,1672]);
      assert.equal(cityScene({...map,scene:'city-scroll-v1'}).id,id);
      assert.equal(read('cities/'+id+'.webp').toString('ascii',8,12),'WEBP');
      return;
    }
    if(name==='襄阳'){
      assert.equal(map.scene,'han-river-v1');
      assert.ok(read('xiangyang.png').length>100000);
      return;
    }
    assert.equal(scene.id,id);
    assert.ok(!titles.has(scene.title));
    titles.add(scene.title);
    const asset=read('cities/'+id+'.webp');
    assert.equal(asset.toString('ascii',8,12),'WEBP');
    const w=asset.readUInt16LE(26)&16383,h=asset.readUInt16LE(28)&16383;
    assert.ok(w>=800 && h>=750 && w<=2048 && h<=2048);
    assert.ok(Math.abs(w/h/(map.width*62/(map.height*45))-1)<.18,'painting aspect');
    const image={width:w,height:h};
    let area=0,panels=0;
    paintSurvey({drawImage(source,sx,sy,sw,sh,x,y,width,height){
      assert.equal(source,image);
      assert.ok(sw>0 && sh>0 && width>0 && height>0);
      assert.ok(x>=0 && y>=0 && x+width<=w && y+height<=h);
      area+=width*height;panels++;
    }},image,map);
    assert.ok(panels>1);
    assert.equal(area,w*h);
    if(scene.sails){
      const arcs=waterways(map);
      assert.ok(arcs.length>0);
      for(const {x,y,dx,dy,n} of arcs) for(let j=0;j<n;j++){
        assert.equal(map.tiles[y+j*dy][x+j*dx],'river');
      }
    }
    delete map.scene;
    assert.equal(cityScene(map),null);
  });
}
