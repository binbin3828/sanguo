// Compare acquisition policies on the same campaign seeds and keep unfinished runs.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const cohorts = {
  small: [
    { scenario: 0, ruler: '孔融', city: '北海', target: '火药弹' },
    { scenario: 1, ruler: '张绣', city: '宛城', target: '孙膑兵法' },
    { scenario: 2, ruler: '公孙康', city: '襄平', target: '孙子兵法' },
    { scenario: 3, ruler: '公孙康', city: '北平', target: '孙膑兵法' }
  ],
  medium: [
    { scenario: 0, ruler: '刘表', city: '江夏', target: '的卢' },
    { scenario: 1, ruler: '刘表', city: '江夏', target: '的卢' },
    { scenario: 2, ruler: '刘璋', city: '棉竹', target: '双铁戟' },
    { scenario: 3, ruler: '刘禅', city: '成都', target: '六韬' }
  ],
  strong: [
    { scenario: 0, ruler: '董卓', city: '洛阳', target: '护心镜' },
    { scenario: 1, ruler: '袁绍', city: '邺', target: '吴子兵法' },
    { scenario: 2, ruler: '曹操', city: '襄阳', target: '白羽扇' },
    { scenario: 3, ruler: '曹丕', city: '洛阳', target: '赤兔' }
  ],
  external: [
    { scenario: 0, ruler: '董卓', city: '许昌', target: '倚天剑' },
    { scenario: 1, ruler: '吕布', city: '徐州', target: '爪黄飞电' },
    { scenario: 2, ruler: '曹操', city: '襄平', target: '孙子兵法' },
    { scenario: 3, ruler: '曹丕', city: '建业', target: '双股剑' },
    { scenario: 3, ruler: '公孙康', city: '北平', target: '孙膑兵法' }
  ]
};
const modes = ['named', 'search', 'delegate'].filter(mode => !process.env.MODE || mode === process.env.MODE);
const amount = Number(process.env.SEEDS ?? 20);
const start = Number(process.env.SEED ?? 20261213);
const horizon = 36;

function summarize(rows, metric) {
  const months = rows.map(row => row[metric]?.month ?? Infinity).sort((a, b) => a - b);
  const completed = rows.flatMap(row => row[metric] ? [row[metric]] : []);
  const percentile = p => {
    const value = months[Math.ceil(months.length * p) - 1];
    return Number.isFinite(value) ? value : null;
  };
  return {
    got: completed.length,
    medianMonth: percentile(.5),
    p90Month: percentile(.9),
    meanOrdersOnSuccess: completed.length ? Object.fromEntries(['manual', 'delegated', 'registrations']
      .map(key => [key, Math.round(100 * completed.reduce((sum, event) => sum + event[key], 0) / completed.length) / 100])) : null
  };
}

function median(values) {
  const sorted = values.sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (!sorted.length) return null;
  return (sorted[middle] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2;
}

function summarizeCrossCity(rows) {
  const occupied = rows.filter(row => row.crossCity.occupationMonth !== null);
  const acquired = rows.filter(row => row.exact);
  const afterOccupation = acquired.filter(row => row.crossCity.occupationMonth !== null);
  const fought = acquired.filter(row => row.crossCity.assaults.length);
  return {
    occupied: occupied.length,
    occupiedWithoutAcquisition: occupied.filter(row => !row.exact).length,
    acquiredWithoutOccupation: acquired.length - afterOccupation.length,
    confiscated: acquired.filter(row => row.crossCity.confiscated).length,
    medianOccupationMonth: median(occupied.map(row => row.crossCity.occupationMonth)),
    medianAcquisitionMonth: median(acquired.map(row => row.exact.month)),
    medianWaitAfterOccupation: median(afterOccupation.map(row => row.exact.month - row.crossCity.occupationMonth)),
    assaultCostSamples: fought.length,
    medianAssaultLoss: median(fought.map(row => row.crossCity.assaults.reduce((sum, battle) => sum + battle.playerLoss, 0))),
    medianAssaultFood: median(fought.map(row => row.crossCity.assaults.reduce((sum, battle) => sum + battle.foodUsed, 0)))
  };
}

async function sample(browser, cohort) {
  const page = await browser.newPage();
  try {
    await page.exposeFunction('recordTreasureRun', row => console.log(JSON.stringify({ ...cohort, ...row })));
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8080/');
    return await page.evaluate(async ({ cohort, modes, amount, start, horizon, traceCity, march }) => {
      const { loadCatalog } = await import('/src/game/GameData.js');
      const { GameModel } = await import('/src/game/GameModel.js');
      const { createBattleRun } = await import('/src/game/BattleSimulation.js');
      const { assignPolicy } = await import('/src/game/Governance.js');
      const { holdings } = await import('/src/game/TreasureLedger.js');
      const { writeSlot, readSlot } = await import('/src/game/SaveStore.js');
      const { marchTargets, marchScout } = await import('/src/game/MarchCouncil.js');
      const { checkLead, inquiryGain, itemTier, leads, namedTreasureRumours, registerTreasureRumour, searchReason } =
        await import('/src/game/Discovery.js');
      const catalog = await loadCatalog();
      const relevant = order => order.type === 'search' || order.type === 'investigate';
      const ownedItems = game => [...holdings(game.state)].filter(({ item, city, person, future, used }) =>
        !future && ['传世', '神器'].includes(itemTier(item.name)) &&
        (person ? person.owner === game.player && person.status === 'active' :
          used ? item.owner === game.player : city.owner === game.player && item.found));
      const settleMonth = (game, afterBattle) => {
        game.endMonth();
        for (let step = 0; game.state.pendingMonth; step++) {
          if (step >= 80) throw Error('月份未能结算');
          if (game.state.succession) game.chooseSuccessor(game.successionCandidates()[0].id);
          if (game.battle?.deployment) {
            const defenders = game.battleDefenders(game.city(game.battle.toId)).slice(0, 10);
            game.deployDefenders(defenders.map(person => person.id));
          }
          if (game.battle) {
            const battle = createBattleRun(game);
            while (!battle.finished) battle.step();
            afterBattle?.(game.state.lastBattleReport);
            game.acknowledgeBattleReport();
          }
          game.finishPendingMonth();
        }
      };
      const research = (game, city, targetId, row) => {
        if (row.mode === 'delegate' || row.mode === 'named' && !city.items.some(item => item.id === targetId)) return;
        let candidates = leads(city).filter(lead => lead.kind === 'treasure');
        if (row.mode === 'named') {
          candidates = candidates.filter(lead => lead.id === targetId);
          if (!candidates.length) {
            const rumour = namedTreasureRumours(game, cohort.target)
              .find(row => row.city.id === city.id && row.item.id === targetId);
            if (rumour) {
              candidates = [registerTreasureRumour(game, city.id, targetId, cohort.target)];
              row.registrations++;
            }
          }
        }
        for (const lead of candidates) {
          const actor = game.availableGenerals(city.id, 'investigate')
            .filter(person => !checkLead(game, city, lead, person))
            .sort((a, b) => inquiryGain(game, b, lead) - inquiryGain(game, a, lead))[0];
          if (actor) {
            game.action(city.id, 'investigate', actor.id, { targetId: lead.id });
            row.manual++;
            if (row.crossCity && lead.id === targetId) row.crossCity.pursuits++;
            return;
          }
        }
        if (row.mode === 'search' && !searchReason(game, city, 'treasure')) {
          const actor = game.availableGenerals(city.id, 'search')
            .sort((a, b) => game.intelligence(b) - game.intelligence(a))[0];
          if (actor) {
            game.action(city.id, 'search', actor.id, { direction: 'treasure' });
            row.manual++;
          }
        }
      };
      const planMarches = (game, priorityCityId) => {
        const committed = new Set();
        for (const city of game.ownedCities()) {
          const pick = () => {
            const options = marchTargets(game, city).filter(row => !committed.has(row.target.id));
            return options.find(row => row.target.id === priorityCityId && row.action !== 'hold') ?? options[0];
          };
          let move = pick();
          if (move?.action === 'scout' && city.money >= 70 &&
              (move.support?.troops ?? move.plan.review.combined) >= 2200) {
            const scout = marchScout(game, city, move.target, move.plan.ids);
            if (scout) {
              game.action(city.id, 'scout', scout.id, { targetId: move.target.id });
              move = pick();
            }
          }
          if (!move || ['hold', 'scout'].includes(move.action)) continue;
          const { target, plan, support } = move;
          if (move.action === 'joint') {
            game.queueJointExpedition(target.id, { cityId: city.id, ids: plan.ids, food: plan.food },
              { cityId: support.source.id, ids: support.ids, food: support.food });
          } else {
            game.queueExpedition(city.id, target.id, plan.ids, { food: plan.food });
          }
          committed.add(target.id);
        }
      };
      const rows = [];
      for (const mode of modes) for (let index = 0; index < amount; index++) {
        const seed = start + index;
        const game = new GameModel(catalog, cohort.scenario, cohort.ruler, seed);
        const targetCity = game.cities.find(city => city.name === cohort.city);
        const target = targetCity?.items.find(item => item.name === cohort.target);
        const initial = new Set(ownedItems(game).map(({ item }) => item.id));
        if (!target || initial.has(target.id) || !['传世', '神器'].includes(itemTier(target.name)))
          throw Error('指定目标必须是开局尚未持有的高阶原物');
        const row = { mode, seed, manual: 0, delegated: 0, registrations: 0, first: null, exact: null, months: 0, result: null };
        if (cohort.tier === 'external') {
          if (!targetCity.owner || targetCity.owner === game.player || target.found ||
              namedTreasureRumours(game, target.name).some(rumour => rumour.item.id === target.id)) {
            throw Error('外城样本要求开局藏在敌城且不公开的原物');
          }
          row.crossCity = { occupationMonth: null, assaults: [], pursuits: 0, confiscated: false };
        }
        const observed = traceCity && game.cities.find(city => city.name === traceCity);
        if (traceCity && !observed) throw Error('追踪城名无效');
        if (observed) row.timeline = [];
        const applyDelegation = game.applyDomesticDelegation.bind(game);
        game.applyDomesticDelegation = () => {
          const before = game.orders.length;
          if (observed) {
            const plan = game.domesticDelegationPlans().find(entry => entry.cityId === observed.id);
            row.timeline.push({
              month: row.months + 1, owner: observed.owner, money: observed.money, food: observed.food,
              disaster: observed.disaster, calamity: observed.calamity, famine: !!observed.famine, loyalty: observed.loyalty,
              available: game.availableGenerals(observed.id, 'search').map(person => person.name),
              otherOrders: game.orders.filter(order => order.cityId === observed.id).map(order => order.type),
              plans: plan?.orders.map(({ type, personName, targetName }) => [type, personName, targetName]),
              research: leads(observed).map(lead => [lead.name, lead.progress]),
              misses: observed.searchMisses?.treasure || 0
            });
          }
          const reports = applyDelegation();
          row.delegated += game.orders.slice(before).filter(relevant).length;
          return reports;
        };
        const began = performance.now();
        while (row.months < horizon && !game.state.winner && !(row.first && row.exact)) {
          for (const city of game.ownedCities()) {
            if (!city.domesticDelegation) {
              assignPolicy(game, city.id, { enabled: true, policy: mode === 'delegate' ? 'talent' : 'balanced',
                treasures: mode === 'delegate', recruit: true, replenish: 'strength' });
            }
            game.distributeAll(city.id);
            research(game, city, target.id, row);
          }
          planMarches(game, march === 'target' ? targetCity.id : null);
          settleMonth(game, row.crossCity && (report => {
            if (report.mode !== 'attack' || report.cityId !== targetCity.id) return;
            const { winner, playerLoss, foodUsed, round } = report;
            row.crossCity.assaults.push({ month: row.months + 1, winner, playerLoss, foodUsed, round });
          }));
          row.months++;
          if (row.crossCity) {
            if (targetCity.owner === game.player) row.crossCity.occupationMonth ??= row.months;
            if (!game.state.winner) for (const city of game.ownedCities()) {
              const prisoner = game.itemTargets(city, 'confiscate').find(person =>
                person.status === 'captive' && !game.orderFor(person.id) && person.equipment.some(item => item.id === target.id));
              if (!prisoner || city.acted) continue;
              game.manageItem(city.id, prisoner.id, target.id, 'confiscate');
              row.crossCity.confiscated = true;
              break;
            }
          }
          for (const { item } of ownedItems(game)) {
            if (initial.has(item.id)) continue;
            const { manual, delegated, registrations } = row;
            const event = { name: item.name, month: row.months, manual, delegated, registrations };
            row.first ??= event;
            if (item.id === target.id) row.exact ??= event;
          }
        }
        if (row.crossCity) {
          const original = [...holdings(game.state)].find(({ item }) => item.id === target.id);
          if (!original) throw Error('原物从宝物簿消失');
          const { item, person, city, used } = original;
          row.crossCity.lastLocation = { city: city?.name, owner: person?.owner || city?.owner, person: person?.name,
            status: used ? 'used' : person?.status ?? (item.found ? 'vault' : 'hidden') };
          if (row.exact) {
            writeSlot(3, game.state);
            const restored = GameModel.restore(readSlot(3).state, catalog);
            if (!ownedItems(restored).some(entry => entry.item.id === target.id)) throw Error('外城原物读档核对失败');
          }
        }
        row.result = game.state.winner || (row.exact ? 'acquired' : 'limit');
        row.elapsedMs = Math.round(performance.now() - began);
        rows.push(row);
        await window.recordTreasureRun(row);
      }
      return rows;
    }, { cohort, modes, amount, start, horizon, traceCity: process.env.TRACE_CITY || '', march: process.env.MARCH || '' });
  } finally {
    await page.close();
  }
}

(async () => {
  assert.ok(Number.isSafeInteger(amount) && amount > 0 && Number.isSafeInteger(start), '种子数或起始种子无效');
  assert.ok(modes.length, '寻宝方式必须是 named、search 或 delegate');
  const tier = process.env.COHORT ?? 'small';
  assert.ok(Object.hasOwn(cohorts, tier), '势力组必须是 small、medium、strong 或 external');
  assert.ok(!process.env.MARCH || tier === 'external' && process.env.MARCH === 'target', '指定出征目标仅用于外城组');
  assert.ok(tier !== 'external' || modes.length === 1 && modes[0] === 'named', '外城组请指定 MODE=named');
  const localRoute = process.env.ROUTE === 'local';
  assert.ok(!localRoute || tier === 'small' && process.env.SCENARIO === '3', '襄平备选仅用于剧本 3 的小势力组');
  const selected = cohorts[tier].filter(cohort => process.env.SCENARIO == null || cohort.scenario === Number(process.env.SCENARIO))
    .map(cohort => localRoute ? { ...cohort, city: '襄平', target: '吴子兵法' } : cohort);
  assert.ok(selected.length, '剧本编号应为 0 到 3');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    await Promise.all(selected.map(async configuration => {
      const cohort = { tier, ...configuration, ...(tier === 'external' && { march: process.env.MARCH || 'normal' }) };
      const rows = await sample(browser, cohort);
      for (const mode of modes) {
        const runs = rows.filter(row => row.mode === mode);
        assert.equal(runs.length, amount);
        console.log(JSON.stringify({ ...cohort, mode, runs: runs.length, first: summarize(runs, 'first'),
          exact: summarize(runs, 'exact'), defeat: runs.filter(row => row.result === 'defeat').length,
          ...(tier === 'external' && { crossCity: summarizeCrossCity(runs) }),
          manual: runs.reduce((sum, row) => sum + row.manual, 0),
          delegated: runs.reduce((sum, row) => sum + row.delegated, 0) }));
      }
    }));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
