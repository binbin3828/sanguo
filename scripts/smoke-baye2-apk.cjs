// Offline web-content check, not an emulator. Read the signed package in place.
// Requires Python 3 and the same Chrome / Playwright setup as other smoke tests.
const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

const root='https://appassets.androidplatform.net/game/';
const types={html:'text/html',js:'text/javascript',css:'text/css',xml:'application/xml',json:'application/json',
  png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',mp3:'audio/mpeg',
  woff2:'font/woff2',woff:'font/woff',ttf:'font/ttf',ogg:'audio/ogg',wav:'audio/wav',ico:'image/x-icon'};
function archive(path){
  const zip=spawn(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['-u','-X','utf8','-c',`
import zipfile,sys,base64,json
with zipfile.ZipFile(sys.argv[1]) as z:
 # aapt2 writes UTF-8 names, sometimes without the ZIP language flag.
 paths={(f.filename if f.flag_bits&0x800 else f.filename.encode("cp437").decode("utf-8")):f for f in z.infolist()}
 for line in sys.stdin:
  try: print(base64.b64encode(z.read(paths["assets/www/"+json.loads(line)])).decode("ascii"))
  except KeyError: print("!")
`,path],{stdio:['pipe','pipe','inherit'],windowsHide:true});
  const pending=[];
  createInterface({input:zip.stdout}).on('line',line=>pending.shift()?.(line==='!'?null:Buffer.from(line,'base64')));
  let closed=false;
  const finish=()=>{closed=true;pending.splice(0).forEach(resolve=>resolve(null))};
  zip.on('error',e=>{console.error('APK 读取程序无法启动',e.message);finish();});
  zip.once('close',finish);
  return {
    read:name=>new Promise(resolve=>{
      if(closed)return resolve(null);
      pending.push(resolve);zip.stdin.write(JSON.stringify(name)+'\n');
    }),
    close:()=>zip.stdin.end()
  };
}

(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 const zip=archive(process.argv[2]||'dist/sanguo-2-alpha.apk');
 try{
   const page=await browser.newPage({viewport:{width:360,height:800},hasTouch:true,isMobile:true,serviceWorkers:'block'});
   page.setDefaultTimeout(9500);
   const errors=[],assets=new Set();
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async route=>{
     const request=route.request(),url=request.url();
     if(!url.startsWith(root)||request.method()!=='GET'){
       errors.push('非包内请求 '+url);
       return route.abort();
     }
     const name=decodeURIComponent(url.slice(root.length).split('?')[0]);
     const body=await zip.read(name);
     if(!body){errors.push('缺失 '+name);return route.fulfill({status:404,body:''});}
     assets.add(name);
     return route.fulfill({contentType:types[name.split('.').pop()]||'application/octet-stream',body});
   });
   const tap=(action,id)=>page.locator('[data-action="'+action+'"]'+(id==null?'':'[data-id="'+id+'"]')).first().tap();
   await page.goto(root+'index.html');
   await tap('new');await tap('scenario',2);
   assert.equal(await page.locator('[data-action=difficulty]').count(),4);
   assert.match(await page.locator('[data-action=difficulty][aria-pressed=true]').innerText(),/群雄逐鹿/);
   await tap('difficulty','veteran');
   await tap('rulers');
   await page.locator('[data-ruler="刘备"]').first().tap();
   assert.match(await page.locator('.df-open').innerText(),/诸侯争霸/);
   await tap('open-difficulty');
   assert.match(await page.locator('.df-sheet[open] .df-assessment').innerText(),/开局/);
   await page.locator('[data-df-confirm]').tap();
   await tap('start');
   await page.locator('.play-menu summary').tap();
   await tap('open-difficulty');
   assert.match(await page.locator('.df-sheet[open] .df-heading').innerText(),/诸侯争霸/);
   assert.equal(await page.locator('.df-sheet[open] [data-df-preview]').count(),0);
   await page.locator('[data-df-confirm]').tap();
   await tap('open-atlas');
   assert.equal(await page.locator('.ca-node').count(),38);
   assert.match(await page.locator('.ca-detail').innerText(),/双江练舟/);
   await page.locator('[data-ca-group=produce]').tap();
   await page.locator('[data-ca-city="16"]').tap();
   assert.match(await page.locator('.ca-detail').innerText(),/屯田枢纽/);
   await page.locator('[data-ca-close]').tap();
   await tap('open-command','city');
   await page.locator('[data-action=view-general]').filter({hasText:'赵云'}).tap();
   await tap('open-paths');
   const paths=page.locator('.op-sheet[open]');
   assert.match(await paths.innerText(),/护主/);
   assert.match(await paths.innerText(),/七进七出/);
   await paths.locator('[data-op-tab=path]').tap();
   assert.equal(await paths.locator('[data-op-path]').count(),5);
   await paths.locator('[data-op-tab=gear]').tap();
   assert.equal(await paths.locator('.op-slot').count(),2);
   await paths.locator('[data-op-tab=team]').tap();
   assert.ok(await paths.locator('[data-op-mate]').count()>0);
   await paths.locator('[data-op-close]').tap();
   await tap('officer-career');
   assert.match(await page.locator('.career-scroll[open]').innerText(),/加入刘备麾下/);
   const topics=page.locator('.career-scroll nav button');
   await topics.nth(1).tap();
   assert.equal(await page.locator('.honor-row').count(),11);
   await topics.nth(2).tap();
   assert.match(await page.locator('.bond-group').first().innerText(),/五虎协击/);
   await page.locator('.career-scroll form button').tap();
   await page.locator('.career-scroll').waitFor({state:'detached'});
   await tap('general-skill-info','dragonPass');
   assert.match(await page.locator('.general-skill-info').innerText(),/20 级自动觉醒 · 回锋/);
   await tap('general-skill-back');
   await tap('study-open');
   assert.match(await page.locator('.lesson').innerText(),/5 级解锁/);
   const potential=page.locator('[data-study=potential]');
   assert.match(await potential.innerText(),/25 级解锁/);
   assert.equal(await potential.locator('button:disabled').count(),5);
   await potential.locator('summary').tap();
   assert.match(await potential.innerText(),/主办追查/);
   await tap('command-back');await tap('drill-open');await tap('drill-confirm');
   await page.reload();
   assert.match(await page.locator('[data-action=load-slot][data-slot="0"]').innerText(),/诸侯争霸/);
   await page.locator('[data-action=load-slot][data-slot="0"]').tap();
   await tap('open-command','city');
   await page.locator('[data-action=view-general]').filter({hasText:'赵云'}).tap();
   assert.match(await page.locator('.general-profile-head').innerText(),/骑兵/);
   await page.reload();
   await page.locator('[data-action=load-slot][data-slot="0"]').tap();
   await tap('open-map-panel','food');
   assert.match(await page.locator('.world-map-dialog').innerText(),/守城约/);
   await tap('close-map-panel');
   await tap('open-command','intel');
   await tap('open-command','realm');
   await tap('front-supply');
   assert.match(await page.locator('.supply-plan').innerText(),/前线留足口粮/);
   await tap('supply-back');
   await tap('close-command');
   await tap('open-command','diplomacy');
   await tap('open-embassy');
   assert.equal(await page.locator('.fo-city').count(),38);
   await page.locator('[data-action=embassy-tab][data-tab=relations]').tap();
   assert.match(await page.locator('.fo').innerText(),/诸侯关系图/);
   await tap('close-command');
   await tap('open-command','military');
   await tap('start-map-order','battle');
   await tap('open-map-panel','destinations');
   const panel=page.locator('.world-map-dialog');
   assert.match(await panel.innerText(),/选城参谋/);
   await panel.locator('.march-choice').first().tap();
   assert.match(await page.locator('.march-conquest').innerText(),/占领后/);
   await tap('march-adopt');
   assert.match(await page.locator('[data-battle-cargo-preview]').innerText(),/留守/);
   assert.ok(await page.locator('[data-action=submit-order]').isEnabled());
   for(const file of ['game/OfficerTraits','game/OfficerPaths','game/HeroArts','game/LoadoutCouncil','jade/officerPaths','jade/battle/heroEffects','game/CitySpecialties','game/CityStrategy','game/CityService','game/MarchTerrain','jade/cityAtlas','jade/marchIntel','game/Diplomacy','game/DiplomacyAI','game/Treaties','game/AlliedArmies','game/ForeignAid','jade/diplomacy','game/OfficerHonors','game/OfficerBonds','game/BondStories','game/FrontSupply','game/MarchCouncil','jade/officerLegacy','game/OfficerCareer'])
     assert.ok(assets.has('src/'+file+'.js'));
   assert.ok(assets.has('src/jade/officerCareer.js'));
   assert.ok(assets.has('src/jade/officerPaths.css'));
   for(const name of ['src/jade/campaignDifficulty.css','src/jade/campaignDifficulty.js','src/game/Difficulty.js'])
     assert.ok(assets.has(name),name);
   assert.ok(assets.has('src/game/BattleArts.js'));
   assert.ok(assets.has('src/game/OfficerStudy.js') && assets.has('src/jade/officerStudy.js'));
   assert.deepEqual(errors,[]);
   console.log('包内四档难度、开局与续玩、武将流派四页、38 城城略、占领预览、天下外交舆图与关系、个人荣誉与羁绊、战法觉醒说明、武将修习及满级潜能预览、转兵、刷新续玩、粮账、前线筹粮、选城和出征参谋通过，已读取',assets.size,'项资源');
 }catch(e){console.error(e.message);process.exitCode=1;}
 finally{await browser.close();zip.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
