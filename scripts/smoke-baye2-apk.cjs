// Offline web-content check, not an emulator. Read the signed package in place.
// Requires Python 3 and the same Chrome / Playwright setup as other smoke tests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {mount,archive,root}=require('./apk-mount.cjs');

(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 const zip=archive(process.argv[2]||'dist/sanguo-2-alpha.apk');
 try{
   const page=await browser.newPage({viewport:{width:360,height:800},hasTouch:true,isMobile:true,serviceWorkers:'block'});
   page.setDefaultTimeout(9500);
   const errors=[],assets=new Set();
   page.on('pageerror',e=>errors.push(e.message));
   await mount(page,zip,errors,assets);
   const tap=(action,id)=>page.locator('[data-action="'+action+'"]'+(id==null?'':'[data-id="'+id+'"]')).first().tap();
   await page.goto(root+'index.html');
   await tap('new');await tap('scenario',2);
   await tap('open-difficulty');
   assert.equal(await page.locator('[data-df-preview]').count(),4);
   assert.match(await page.locator('[data-df-preview][aria-pressed=true]').innerText(),/群雄逐鹿/);
   await page.locator('[data-df-preview][data-id=veteran]').tap();
   await page.locator('[data-df-confirm]').tap();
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
   await page.locator('.ca-open').tap();
   const cityFile=page.locator('[data-command-group=city]');
   assert.match(await cityFile.locator('.ca-detail').innerText(),/双江练舟/);
   await cityFile.locator('.ca-road summary').first().tap();
   assert.equal(await cityFile.locator('.ca-road button').count(),0);
   await tap('locate-city');
   await tap('open-command','world');
   await page.locator('.cp-world-grid [data-action=open-atlas]').tap();
   assert.equal(await page.locator('.ca-node').count(),38);
   assert.match(await page.locator('.ca-sheet .ca-detail').innerText(),/双江练舟/);
   await page.locator('[data-ca-group=produce]').tap();
   await page.locator('[data-ca-city="16"]').tap();
   assert.match(await page.locator('.ca-sheet .ca-detail').innerText(),/屯田枢纽/);
   await page.locator('[data-ca-close]').tap();
   await page.locator('[data-command-group=world] .task-back').tap();
   await page.locator('.ca-open').tap();
   assert.match(await cityFile.locator('.ca-detail').innerText(),/双江练舟/);
   await tap('city-tab','officers');
   await page.locator('[data-action=view-general]').filter({hasText:'赵云'}).tap();
   const go=key=>page.locator('.officer-book [data-go="'+key+'"]:not([inert] *)').first().tap();
   assert.match(await page.locator('.officer-book .talents').innerText(),/护主/);
   assert.match(await page.locator('.officer-book .xp').innerText(),/经验/);
   await go('tab:3');
   assert.match(await page.locator('.officer-book .tab3').innerText(),/五虎协击/);
   await go('tab:1');
   assert.match(await page.locator('.officer-book .signature').innerText(),/七进七出/);
   await go('skill:dragonPass');
   assert.match(await page.locator('.sheet-skill').innerText(),/20 级自动觉醒 · 回锋/);
   await go('back');
   await go('tab:2');
   assert.equal(await page.locator('[data-go=drill]').count(),0);
   assert.equal(await page.locator('[data-go=branch]').count(),1);
   await go('gear');
   assert.equal(await page.locator('.sheet-gear .slot').count(),2);
   await go('back');
   assert.equal(await page.locator('[data-action=officer-career]').count(),0);
   assert.doesNotMatch(await page.locator('.officer-book').innerText(),/研修|培养|潜能/);
   await page.reload();
   assert.match(await page.locator('[data-action=load-slot][data-slot="0"]').innerText(),/诸侯争霸/);
   await page.locator('[data-action=load-slot][data-slot="0"]').tap();
   await tap('open-command','city');
   await tap('city-tab','officers');
   await page.locator('[data-action=view-general]').filter({hasText:'赵云'}).tap();
   assert.match(await page.locator('.officer-book .hero').innerText(),/弓兵/);
   await page.reload();
   await page.locator('[data-action=load-slot][data-slot="0"]').tap();
   await tap('open-map-panel','food');
   assert.match(await page.locator('.world-map-dialog').innerText(),/守城约/);
   await tap('close-map-panel');
   await tap('open-command','world');
   await tap('open-command','realm');
   await tap('front-supply');
   assert.match(await page.locator('.supply-plan').innerText(),/前线留足口粮/);
   await tap('supply-back');
   await tap('command-back');
   await tap('command-back');
   await tap('open-command','diplomacy');
   await page.locator('.edict-book [data-action=open-embassy]:not([data-tab])').tap();
   assert.equal(await page.locator('.fo-city').count(),38);
   await page.locator('[data-action=embassy-tab][data-tab=relations]').tap();
   assert.match(await page.locator('.fo').innerText(),/诸侯关系图/);
   await tap('embassy-back');
   await page.locator('.edict-book footer [data-id=military]').tap();
   await tap('start-map-order','battle');
   await tap('open-map-panel','destinations');
   const panel=page.locator('.world-map-dialog');
   assert.match(await panel.innerText(),/选城参谋/);
   await panel.locator('.march-choice').first().tap();
   await tap('march-intel');
   assert.match(await page.locator('.march-conquest').innerText(),/占领后/);
   await tap('march-survey');
   assert.equal(await page.locator('.ft-matrix td').count(),36);
   assert.match(await page.locator('.ft-notes').innerText(),/步耗/);
   await page.locator('.ft-sheet [data-close]').tap();
   await tap('march-roster');await page.locator('.march-officer:enabled').first().tap();await tap('march-review');
   assert.match(await page.locator('.march-garrison').innerText(),/留守/);
   await page.locator('[data-action=submit-order]:enabled').waitFor();
   for(const file of ['game/OfficerTraits','game/OfficerPaths','game/HeroArts','game/LoadoutCouncil','jade/officerPaths','jade/battle/heroEffects','game/CitySpecialties','game/CityStrategy','game/CityService','game/MarchTerrain','jade/cityAtlas','jade/marchIntel','game/Diplomacy','game/DiplomacyAI','game/Treaties','game/AlliedArmies','game/ForeignAid','jade/diplomacy','game/OfficerBonds','game/BondStories','game/FrontSupply','game/MarchCouncil','jade/officerLegacy','game/CampaignGrowth'])
     assert.ok(assets.has('src/'+file+'.js'));

   assert.ok(assets.has('src/jade/officerPaths.css'));
   for(const asset of ['arts','talents'])assert.ok(assets.has('src/assets/jade/folio/'+asset+'.webp'));
   for(const name of ['commandBar.js','commandBar.css','marchDialogs.js','provisions.js'])
     assert.ok(assets.has('src/jade/'+name));
   assert.ok(assets.has('src/jade/page.css'));
   assert.ok(assets.has('src/jade/page.js'));
   for(const name of ['src/jade/campaignDifficulty.css','src/jade/campaignDifficulty.js','src/game/Difficulty.js'])
     assert.ok(assets.has(name),name);
   for(const path of ['game/FieldTactics.js','jade/battle/tactics.js','jade/tactics.css','game/Saga.js','jade/saga.js','game/ScenarioExpansion.js','game/Presentation.js','jade/quality.css'])
     assert.ok(assets.has('src/'+path),path);
   assert.ok(assets.has('src/game/BattleArts.js'));
   assert.ok(assets.has('src/game/CampaignGrowth.js') && assets.has('src/jade/officerPaths.js'));
   for (const name of ['campaign.css','campaignAgenda.js','campaignPanels.js','campaignNavigation.js',
      'orderRoster.css','orderRoster.js','worldLayers.js'])assert.ok(assets.has('src/jade/'+name),name);
   assert.deepEqual(errors,[]);
   console.log('包内四档难度、开局与续玩、天赋与推荐配装、38 城城略、占领预览、天下外交舆图与关系、个人荣誉与羁绊、战法觉醒说明、升级预告、兵种进阶入口、刷新续玩、粮账、前线筹粮、选城和出征参谋通过，已读取',assets.size,'项资源');
 }catch(e){console.error(e);process.exitCode=1;}
 finally{await browser.close();zip.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
