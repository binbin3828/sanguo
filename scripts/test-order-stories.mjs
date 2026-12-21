// node --experimental-default-type=module --test scripts/test-order-stories.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameModel, ORDER_RULES } from '../src/game/GameModel.js';
import { tellOrders } from '../src/jade/orderStories.js';

const officer = (name, fields = {}) => ({
  id: name, name, owner: '刘备', status: 'active', armsType: '步兵', character: 1, level: 2,
  force: 80, intelligence: 85, stamina: 90, loyalty: 75, troops: 100, equipment: [], ...fields
});
function fixture(extra = []) {
  const city = {
    id: 0, name: '成都', governor: '刘备', owner: '刘备', farming: 100, farmingLimit: 500,
    population: 5000, populationLimit: 20000, commerce: 100, commerceLimit: 500,
    money: 900, food: 1800, troops: 100, disaster: 50, loyalty: 60,
    items: [{ name: '六韬', id: 'book', found: true }],
    generals: [...['刘备','诸葛亮','关羽','张飞','赵云'].map(name => officer(name)), ...extra]
  };
  const enemy = { ...city, id: 1, name: '汉中', owner: '曹操', governor: '张辽', items: [],
    generals: ['曹操','张辽'].map(name => officer(name, {owner:'曹操', cityId:1})) };
  const game = GameModel.restore({ version: 8, scenarioId: 3, player: '刘备', year: 225, month: 1,
    cities: [city, enemy], itemSystemInitialized: true, messages: [],
    goods: [{name:'六韬', type:'装备', intelligence:9, description:'智力提升。'}]
  });
  game.runAI = () => {};
  return game;
}
const tell = (game, reports) => tellOrders(reports, game, t => ORDER_RULES[t]?.label || t, 1);
const numbers = scene => Object.fromEntries(scene.metrics.map(m => [m.label, m.value]));
function rolls(values, fn) {
  const old = Math.random;
  Math.random = () => values.shift() ?? .5;
  try { return fn(); } finally { Math.random = old; }
}

test('征兵逐将登场，仅末将结算整批和现存兵力，回放不改变存档', () => {
  const game = fixture();
  const orders = game.issueOrders(0, 'recruit', ['关羽','张飞'], { recruitAmount: 120 });
  const snapshot = JSON.stringify(game.state);
  const [[first], [last]] = tell(game, orders);
  assert.equal(first.speaker, '关羽');
  assert.equal(last.speaker, '张飞');
  assert.deepEqual(numbers(first), { 新征兵力:120, 支出:12 });
  assert.deepEqual(numbers(last), { 新征兵力:120, 支出:12, 本批征兵:240, 现有后备兵:340 });
  assert.deepEqual(tell(game, orders), [[first], [last]]);
  assert.equal(JSON.stringify(game.state), snapshot);
});

test('内政逐人，满额跳过不误报，治水与出巡准确保留实数', () => {
  const game = fixture();
  Object.assign(game.city(0), { farmingLimit:101, calamity:'flood' });
  const [[a], [b]] = tell(game, game.issueOrders(0, 'farm', ['关羽','张飞']));
  assert.equal(a.metrics[0].before, 100);
  assert.equal(a.metrics[0].value, 101);
  assert.doesNotMatch(a.line, /已增/);
  assert.match(b.line, /上限/);
  assert.equal(b.metrics.length, 0);
  const [[c]] = tell(game, game.issueOrders(0, 'govern', ['赵云']));
  assert.match(c.line, /水/);
  assert.equal(numbers(c).防灾, game.city(0).disaster);
  const [[patrol]] = tell(game, game.issueOrders(0, 'patrol', ['诸葛亮']));
  assert.equal(numbers(patrol).人口, game.city(0).population);
});

test('赏赐、没收、宴请保留将领原话和装备名称，宴请没有合并', () => {
  const g = fixture();
  const actions = [g.manageItem(0,'关羽','book','give'),g.manageItem(0,'关羽','book','confiscate'),
    g.treatGeneral(0,'关羽'),g.treatGeneral(0,'张飞')];
  const entries = tell(g, actions);
  assert.equal(entries.length,4);
  assert.deepEqual(entries.map(([s]) => s.kind),['赏赐','没收','宴请','宴请']);
  for (const [i,[shot]] of entries.entries()) {
    assert.equal(shot.line, actions[i].resultDetail.dialogue);
    assert.equal(shot.speaker, actions[i].personName);
    assert.deepEqual(shot.metrics, actions[i].resultDetail.metrics);
    if (i < 2) assert.match(shot.line + shot.result, /六韬/);
  }
});

test('流放和处斩分别交代归还的兵与入库道具，不透露流放地', () => {
  const g = fixture([officer('夏侯惇',{ status:'captive', owner:null, equipment:[{name:'赤兔', id:'horse'}] })]);
  const entries = tell(g, [...g.disposeGenerals(0,['关羽','张飞'],'banish'),...g.disposeGenerals(0,['夏侯惇'],'execute')]);
  assert.equal(entries.length,3);
  assert.notEqual(entries[0][0].line,entries[1][0].line);
  assert.equal(numbers(entries[0][0]).返还后备兵,100);
  assert.doesNotMatch(entries[0][0].result,/汉中/);
  assert.match(entries[2][0].result,/赤兔/);
});

test('同一俘虏拒绝后再接受招降，两轮说客和原始回答都保留', () => {
  const g = fixture([officer('徐晃',{status:'captive',owner:null,loyalty:45})]);
  let attempts = 0;
  g.attemptSurrender = (_officer, captive) => {
    if (!attempts++) return false;
    Object.assign(captive,{status:'active',owner:'刘备',loyalty:53});
    return true;
  };
  const orders = g.issueOrders(0,'surrender',['张飞','关羽','赵云'],{targetId:'徐晃'});
  const entries = tell(g,orders);
  assert.deepEqual(entries.map(e => e.map(s=>s.speaker)),[['张飞','徐晃'],['关羽','徐晃']]);
  for (const [i,[speaker,reply]] of entries.entries()) {
    assert.match(speaker.line,/^徐晃将军，/);
    assert.doesNotMatch(speaker.line,/我来劝|让我去问问|接受|拒绝|已归降/);
    assert.equal(reply.line,orders[i].resultDetail.reply.line);
    assert.equal(speaker.metrics.length,0);
  }
  assert.match(entries[1][1].result,/1 名武将.*仍可接令/);
  assert.equal(numbers(entries[1][1]).忠诚,53);
});

test('领命与月底分开，外交招揽谈成由本人回应，策反自立不冒充加入', () => {
  for(const type of ['canvass','counterespionage','alienate']) {
    const g=fixture();
    g.recordCityIntel(g.city(1));
    g.rollDiplomacy = () => true;
    const orders = g.issueOrders(0,type,['关羽'],{targetCityId:1,targetId:'张辽'});
    const [[ack]] = tell(g,orders.map(r=>({...r,pending:true,resultDetail:{dialogue:'我这就去。'}})));
    assert.equal(ack.line,'我这就去。');
    assert.match(ack.kind,/领命$/);
    assert.equal(ack.metrics.length,0);
    const [entry] = tell(g,g.resolveOrders());
    assert.equal(entry[0].place,'汉中');
    assert.match(entry[0].line,/^张辽/);
    assert.equal(entry[0].metrics.length,0);
    if(type==='alienate') assert.equal(numbers(entry[1]).忠诚,71);
    else {
      assert.equal(entry[1].speaker,'张辽');
      if(type==='canvass') assert.equal(numbers(entry[1]).忠诚,g.city(0).generals.at(-1).loyalty);
      else assert.match(entry[1].line,/做主/);
    }
  }
});

test('劝降条件不足、侦察明细与中断均不丢失', () => {
  const g = fixture();
  const [[intel]] = tell(g,g.issueOrders(0,'scout',['张飞'],{targetId:1}));
  assert.equal(intel.metrics.length,4);
  assert.match(intel.result,/守将：曹操/);
  g.issueOrders(0,'induce',['关羽'],{targetOwner:'曹操'});
  const [[low]] = tell(g,g.resolveOrders());
  assert.match(low.result,/两倍/);
  assert.deepEqual(numbers(low),{我方城池:1,对方城池:1});
  g.issueOrders(0,'alienate',['赵云'],{targetCityId:1,targetId:'张辽'});
  g.city(1).owner = '孙权';
  const [[cancelled]] = tell(g,g.resolveOrders());
  assert.match(cancelled.line,/变动/);
});

test('宝物线索与追查成功分开，只在找到实物后给出名称及说明', () => {
  const g=fixture(), city=g.city(0);
  city.items[0].found=false;
  g.issueOrders(0,'search',['关羽']);
  const reports=rolls([0,0,0],()=>g.settleEmptySearches(g.resolveOrders()));
  const [[clue]]=tell(g,reports);
  assert.equal(clue.line,reports[0].result);
  assert.match(clue.result,/追查/);
  assert.equal(clue.highlight,'');
  assert.equal(clue.reward, 'clue');
  g.issueOrders(0,'investigate',['诸葛亮'],{targetId:'book'});
  const [[found]]=tell(g,rolls([0],()=>g.resolveOrders()));
  assert.equal(found.highlight,'六韬');
  assert.equal(found.reward, 'treasure');
  assert.deepEqual(found.award,{cityId:0,itemId:'book'});
  assert.match(found.line,/六韬/);
  assert.equal(found.result,'智力提升。');
});

test('赏赐入口只接受月报所指的实际府库实例及可受赏武将', () => {
  const g=fixture(), city=g.city(0);
  city.items.push({id:'same',name:'六韬',found:true});
  const report={type:'investigate',cityId:0,result:'寻得六韬，已入成都道具库。',
    resultDetail:{status:'success',itemName:'六韬'}};
  assert.equal(tell(g,[report])[0][0].award,undefined);
  report.resultDetail.itemId='book';
  assert.deepEqual(tell(g,[report])[0][0].award,{cityId:0,itemId:'book'});
  assert.equal(g.awardableItem(0,'book').id,'book');
  g.manageItem(0,'诸葛亮','book','give');
  assert.equal(g.awardableItem(0,'book'),null);
  assert.equal(g.awardableItem(0,'same').id,'same');
  city.owner='曹操';
  assert.equal(g.awardableItem(0,'same'),null);
});

test('月末照用游戏过滤，旧档只有文字仍可看，寻访未获不误报', () => {
  const g=fixture();
  g.state.scenarioStartYear=200;
  const [auto]=g.issueOrders(0,'search',['关羽']);
  auto.delegatedSearch=true;
  g.issueOrders(0,'search',['张飞']);
  const reports=rolls([0,0],()=>g.settleEmptySearches(g.resolveOrders()));
  const entries=tell(g,reports);
  assert.equal(entries.length,1);
  assert.equal(entries[0][0].speaker,'张飞');
  assert.equal(entries[0][0].metrics.length,0);
  assert.deepEqual(tell(g,[]),[]);
  const [[legacy]]=tell(g,[{type:'farm',result:'农业 121 → 135。'}]);
  assert.equal(legacy.line,'农业 121 → 135。');
  const old='招揽成功：张辽离开曹操，加入刘备，忠诚 63。';
  assert.equal(tell(g,[{type:'canvass',result:old}])[0][0].line,old);
});

test('只汇总同月相邻的普通寻访和同路抵达，保留各将去向兵数及中间的异常和宝物',()=>{
  const g=fixture();
  const empty=(cityId,personName)=>({cityId,personName,year:225,month:1,type:'search',
    result:'此行暂无新消息。',resultDetail:{status:'empty',label:'无所得'}});
  const arrival=(personName,value)=>({cityId:0,destinationId:1,personName,year:225,month:1,type:'move',
    result:'已抵达汉中。',resultDetail:{status:'success',metrics:[{label:'随行兵力',value,unit:'兵'}]}});
  const treasure={...empty(0,'赵云'),result:'寻得六韬，已入成都道具库。',
    resultDetail:{status:'success',itemName:'六韬',itemId:'book'}};
  const redirect=arrival('黄忠',400);
  redirect.resultDetail.status='warning';
  redirect.result='目标城易主，改往成都。';
  const reports=[empty(0,'张飞'),empty(1,'关羽'),treasure,empty(0,'马超'),
    {...empty(1,'魏延'),month:2},arrival('赵云',650),arrival('诸葛亮',900),redirect,
    arrival('黄月英',200),{...arrival('刘备',700),destinationId:0}];
  const snapshot=structuredClone(reports);
  const entries=tell(g,reports).flat();
  assert.equal(entries.length,8);
  assert.match(entries[0].result,/成都 张飞、汉中 关羽/);
  assert.deepEqual(entries[1].award,{cityId:0,itemId:'book'});
  assert.equal(entries[2].speaker,'马超');
  assert.equal(entries[3].speaker,'魏延');
  assert.match(entries[4].result,/赵云 650 兵、诸葛亮 900 兵/);
  assert.equal(numbers(entries[4]).随行兵力,1550);
  assert.match(entries[5].line,/改赴成都/);
  assert.equal(entries[6].speaker,'黄月英');
  assert.equal(entries[7].speaker,'刘备');
  assert.deepEqual(tell(g,reports).flat(),entries);
  assert.deepEqual(reports,snapshot);
});

test('移动两将按实际回报合并抵达，领命与存档逐人明细仍分开',()=>{
  const g=fixture();
  const dest=g.city(1);
  dest.owner=g.player;
  dest.generals=[];
  g.adjacent=c=>c.id===0?[dest]:[];
  const pending=g.issueOrders(0,'move',['关羽','张飞'],{targetId:dest.id});
  assert.equal(tell(g,pending).length,2);
  const reports=g.resolveOrders();
  assert.equal(reports.length,2);
  const snapshot=JSON.stringify(g.state);
  const entries=tell(g,reports);
  assert.equal(entries.length,1);
  assert.equal(entries[0][0].place,'汉中');
  assert.equal(numbers(entries[0][0]).随行兵力,200);
  assert.equal(JSON.stringify(g.state),snapshot);
});

test('招降与招揽当面劝说，答复之前不泄露成败，君主亲往不称我家主公', () => {
  for (const name of ['诸葛亮','刘备']) {
    for (const type of ['surrender','canvass']) {
      const openings = [];
      for (const success of [true,false]) {
        const g=fixture();
        g.recordCityIntel(g.city(1));
        g.rollDiplomacy=()=>success;
        g.attemptSurrender=()=>success;
        if (type === 'surrender') {
          const captive=g.city(1).generals.pop();
          g.city(0).generals.push(Object.assign(captive,{status:'captive',cityId:0,owner:null}));
        }
        const orders=g.issueOrders(0,type,[name],{targetCityId:1,targetId:'张辽'});
        const reports=type==='surrender'?orders:g.resolveOrders();
        const [[ask,answer]]=tell(g,reports);
        assert.match(ask.line,/^张辽将军，/);
        assert.equal(ask.metrics.length,0);
        assert.equal(ask.result,'');
        assert.equal(answer.speaker,'张辽');
        assert.equal(ask.reward, undefined);
        assert.equal(answer.reward, success ? 'join' : undefined);
        if (name==='刘备') assert.doesNotMatch(ask.line,/我家主公|奉命/);
        if (type==='surrender') assert.equal(answer.line,reports[0].resultDetail.reply.line);
        openings.push(ask.line);
        reports[0].resultDetail.dialogue='张辽将军，今日一别，不知何时再见？';
        assert.equal(tell(g,reports)[0][0].line,reports[0].resultDetail.dialogue);
      }
      assert.equal(openings[0],openings[1]);
    }
  }
});

test('寻访人物先请出仕，保留指定引荐人线索，成功后才展示入队数值', () => {
  const g=fixture([officer('黄月英',{owner:null,status:'free',patron:'诸葛亮'})]);
  g.issueOrders(0,'search',['关羽']);
  const reports=rolls([.3,0,0,0],()=>g.resolveOrders());
  const [[offer,answer]]=tell(g,reports);
  assert.match(offer.line,/^黄月英，/);
  assert.equal(answer.line,reports[0].resultDetail.reply.line);
  assert.match(answer.line,/卧龙/);
  assert.equal(answer.reward, undefined);
  assert.equal(answer.metrics.length,0);
  g.issueOrders(0,'search',['诸葛亮']);
  const [[invite,join]]=tell(g,rolls([.3,0,0,0],()=>g.resolveOrders()));
  assert.equal(invite.speaker,'诸葛亮');
  assert.equal(invite.reward, undefined);
  assert.equal(join.reward, 'join');
  assert.equal(join.speaker,'黄月英');
  assert.equal(invite.metrics.length,0);
  assert.equal(numbers(join).忠诚,70);
});

test('搜括后钱粮入账及民忠、农业、商业损失均有交代', () => {
  const g=fixture();
  g.issueOrders(0,'raid',['赵云']);
  const reports=g.resolveOrders();
  const [[shot]]=tell(g,reports);
  const [loyalty,...losses]=reports[0].resultDetail.impacts;
  assert.deepEqual(shot.metrics,[...reports[0].resultDetail.metrics,...losses]);
  assert.equal(shot.result,loyalty.label+' '+loyalty.before+' → '+loyalty.value);
});
