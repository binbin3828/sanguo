// Report snapshots are also replayed from history. Never roll for a new result,
// look up current stats, or advance the officer's dialogue turn while reading.
const military = new Set(['battle', '守城', 'raid', 'recruit', 'scout']);
const envoys = new Set(['alienate', 'canvass', 'counterespionage', 'induce', 'surrender']);
const routineLines = {
  farm: ['田埂已修好，新垦的地也都分到了农户手里。', '城外那片荒地，如今也能下种了。', '已带乡亲们把荒地翻了一遍，只等农时。'],
  trade: ['商户带着货来了，集上又添了几家新铺。', '招来的商旅已在市中安顿，货摊都摆起来了。', '今日开市，邻郡的商队也赶来了。'],
  recruit: ['应募的新兵已点过名，都在营中候调。', '花名册已核过，新兵都编入后备了。', '招兵的榜文已经揭下，新兵已尽数入营。'],
  govern: ['已带人查过沟渠和堤岸，薄弱之处都补上了。', '各处都巡过了，防灾用的物料也已备齐。'],
  patrol: ['已走遍街巷，百姓的难处都记在册上了。', '巡过城中各坊，乡亲们肯坐下来与我说家常了。'],
  宴请: ['这席酒来得正好。诸位，满饮此杯！', '难得同席，今日就请诸位尽兴。'],
  move: ['人马已经进城，随时听候调遣。', '已到新驻地，一路人马都安顿好了。'],
  transport: ['车队已进城，交接的簿册也核对过了。', '这一路还算顺当，运来的物资都已点收。']
};
const relief = {
  旱灾: '旱情解了，田里的庄稼总算有水可浇。',
  水灾: '水退了，受灾的乡亲也都安顿下来了。',
  暴动: '城里的纷争已经平息，街市又开了。',
  饥荒: '饥荒已解，城中百姓终于有饭吃了。'
};
const treasureLines = {
  刘备: name => '这件' + name + '来得正好。收进库里，待我择人相赠。',
  关羽: name => '关某这一趟没有白走，' + name + '已带回来了。',
  张飞: name => '嘿！找了这许久，' + name + '总算叫俺寻着了！',
  赵云: name => '云亲自将' + name + '送回府库，已经点收。',
  诸葛亮: name => '果然是' + name + '。亮已验过，暂存府库。',
  孙尚香: name => '我把' + name + '带回来了。可得挑个识货的人用它。',
  黄月英: name => '我细看过了，确是' + name + '。先把它收好。',
  曹操: name => '得来倒费了一番周折。这件' + name + '，且收入府库！'
};
const farewells = {
  关羽: '关某这便告辞。青山不改，后会有期。',
  张飞: '走就走！日后再见，别说不认得俺老张。',
  赵云: '自此一别，云再不能随侍左右了。珍重。',
  诸葛亮: '亮便归去，山中还有几亩薄田。',
  貂蝉: '这一路，我想自己走。诸位不必送了。',
  孙尚香: '马牵来吧。天下这么大，总有我的去处。'
};
const metric = (label, value, unit = '') => ({ label, value, unit });
const pick = (lines, seed) => lines[Math.abs(seed) % lines.length];
const heard = report => report.resultDetail || {};
const acknowledged = report => report.pending === true || (report.resolved === false && !heard(report).status);
const destinationId = r => r.destinationId ?? r.targetCityId ?? (['move', 'transport', 'scout', 'battle'].includes(r.type) ? r.targetId : null);
const textOf = report => report.result || heard(report).summary || '';
// Navigation hints are stored in both old and new campaign histories. Update
// the directions when reading them without rewriting the saved transcript.
export function campaignHint(text) {
  return String(text ?? '').replace('军情「访贤问宝」','天下「访贤问宝」')
    .replace('军情 · 访贤问宝','天下 · 访贤问宝')
    .replace('战后可在成长修习中选择潜能','战后可在「武将培养」中选择潜能');
}
const actualRelief = report => /已解除(旱灾|水灾|暴动|饥荒)/.exec(textOf(report))?.[1] ||
  /^(旱灾|水灾|暴动|饥荒)已解/.exec(heard(report).dialogue || '')?.[1];

function pendingScene(r, base, target) {
  const name = r.targetName || r.targetOwner;
  const routes = {
    move: '人马已齐，我这就前往' + (target || '新驻地') + '。',
    transport: '车队已备，我随队押送到' + (target || '目的城') + '。',
    battle: '粮秣已备，月末向' + (target || '目标城') + '进军。',
    search: '我去城里走一趟，看能访到些什么。',
    investigate: '我这就循着线索去查，月底复命。',
    raid: '我去筹取金粮，月底报上数目。',
    canvass: '我去拜会' + (name || '那位将军') + '，探探投效之意。',
    alienate: '我去打探' + (name || '对方') + '与主家的嫌隙，见机行事。',
    counterespionage: '我去见' + (name || '那位太守') + '，劝其自立门户。',
    induce: '我这便呈书，请' + (name || '对方') + '罢兵归顺。'
  };
  const line = heard(r).dialogue || routes[r.type] || '我这就去办。';
  const metrics = [];
  if (r.cargo) {
    for (const [key, label] of [['food','粮草'], ['money','金钱'], ['troops','后备兵']]) {
      if (r.cargo[key] != null) metrics.push(metric(label, r.cargo[key]));
    }
  }
  if (r.type === 'move' && Number.isFinite(r.traveler?.troops)) {
    metrics.push(metric('随行兵力', r.traveler.troops, '兵'));
  }
  if (r.personIds?.length) metrics.unshift(metric('领命', r.personIds.length, '将'));
  return [{ ...base, kind: base.kind + '领命', line, metrics, highlight: name || target || '' }];
}

// The emissary speaks first. Put the figures and next steps with the reply
// so the first tap never reveals the outcome before the addressee speaks.
function conversation(scene, opening, name, reply) {
  if (!name || !reply) return [{ ...scene, line: opening }];
  const answer = { ...scene, speaker: name, personId: null, line: reply };
  if (!opening) return [answer];
  return [{ ...scene, line: opening, result: '', metrics: [], importantResult: false }, answer];
}

// The saved greeting often records an acknowledgement to the ruler, or a
// report after the fact. At the meeting, address the person in front of us.
function invitation(scene, name, ruler, seed, greeting) {
  if (greeting && (/^(?:将军|阁下|先生|足下|久仰)/.test(greeting) ||
    greeting.startsWith(name) && /^(?:将军|先生)?[，！]/.test(greeting.slice(name.length)))) return greeting;
  const address = name + (scene.type === 'search' || /哥$|大侠$/.test(name) ? '，' : '将军，');
  const byRuler = scene.speaker === ruler;
  if (scene.type === 'search') {
    if (greeting?.includes('百姓') || greeting?.includes('近况')) return address + '城中百姓的疾苦，我愿洗耳恭听。可否过府一叙？';
    if (greeting?.includes('翻倒')) return address + '我来帮你扶车。等忙完了，可愿随我到府上坐坐？';
    if (greeting?.includes('领兵')) return address + '营里缺一位领兵的人，你可愿意来？';
    if (greeting?.includes('空缺')) return address + '军中尚有空缺，你可愿来一展所长？';
    if (greeting?.includes('老人和孩子')) return address + '听说你牵挂城中老幼，我正想与你商议安民之道。';
    return address + (byRuler ? '今日我登门求贤，愿请你出山相助。你意下如何？'
      : pick(['我家主公求贤若渴，特叫我登门相请。', '久闻大名，今日得见。可愿随我去见主公？', '军中正缺人才，可愿与我们一道做些事？'], seed));
  }
  if (byRuler) return address + (scene.speaker === '刘备' ? '备今日亲来相请，愿与你共扶汉室。你意下如何？'
    : '我亲自来请你，可愿到我帐下，一同成就一番事业？');
  switch (scene.speaker) {
    case '诸葛亮': return address + '我家主公惜才，特命亮来相请。可愿与我们共事？';
    case '关羽': return address + '关某敬你的胆识。可愿与我并肩，效力于我家主公？';
    case '张飞': return address + '俺老张佩服你的本事！往后咱俩一同上阵，如何？';
    case '赵云': return address + '云奉主公之命来请。若得你相助，军中便多了一员良将。';
    case 'Bobby哥': return address + '你这一身本事，总得有个地方施展。跟我们干，怎么样？';
    case '郭大侠': return address + '若还有什么放不下的，先说给我听。去留的事，咱们慢慢谈。';
    default: return address + pick(['我家主公久慕大名，可愿随我去见他？', '你有这般才干，可愿与我等共事？', '我奉主公之命相邀，阁下意下如何？'], seed);
  }
}

function searchScene(r, scene, seed, ruler) {
  const d = heard(r), text = textOf(r);
  const joined = d.joinedName || /^寻得(.+?)，已招入麾下/.exec(text)?.[1];
  const item = d.itemName || /^寻得(.+?)，已入.+?道具库/.exec(text)?.[1];
  const visitor = d.reply?.name || /^打听到(.+?)在本城/.exec(text)?.[1];
  if (item) {
    const note = text.replace(/^寻得.+?，已入.+?道具库。/, '');
    return [{ ...scene, line: d.dialogue || treasureLines[scene.speaker]?.(item) ||
      pick(['找到了！' + item + '已经送入城中府库。', '这一趟寻到了' + item + '，请过目。', '您瞧，这便是我带回来的' + item + '。'], seed), highlight: item,
      importantResult: true, result: note === text ? scene.result : note }];
  }
  if (joined) {
    scene.highlight = joined;
    scene.importantResult = true;
    return conversation(scene, invitation(scene, joined, ruler, seed, d.dialogue), joined,
      d.reply?.line || pick(['蒙您相邀，我愿留下效力。', '承蒙看重，往后有事尽管吩咐。', '今日既来相投，便愿和诸位共担风雨。'], seed));
  }
  if (visitor) {
    scene.highlight = visitor;
    scene.importantResult = true;
    const opening = d.reply?.line ? invitation(scene, visitor, ruler, seed, d.dialogue) : text;
    return conversation(scene, opening, visitor, d.reply?.line);
  }
  if (d.status === 'lead' || d.label === '访得线索') {
    return [{ ...scene, reward: 'clue', importantResult: true, line: text || d.dialogue || d.label }];
  }
  if (d.status === 'empty' || text === '寻访未有所获。') {
    return [{ ...scene, line: pick(['城里走了一圈，这趟没什么收获。', '问过几户人家，都没有消息。', '这趟空手而回，我改日再访。'], seed) }];
  }
  if (d.label === '寻得物资' && scene.metrics.length) {
    const capped = d.summary && d.summary !== text;
    const line = capped ? '带回的东西，库里已经装不下了。' :
      pick(['这一趟有些收获，已交库吏点收。', '东西都带回来了，请查收。', '城里走这一趟，总算没有白跑。'], seed);
    return [{ ...scene, line, result: capped ? d.summary : '' }];
  }
  return [{ ...scene, line: d.dialogue || text || d.label || '这趟寻访尚无下文。' }];
}

function diplomacyScene(r, scene, seed, ruler) {
  const d = heard(r), text = textOf(r);
  const found = /^招揽成功：(.+?)离开(.+?)，/.exec(text);
  const changed = /^策反成功：(.+?)反叛(.+?)，在(.+?)自立/.exec(text);
  const divided = /^离间成功：(.+?)对(.+?)的忠诚/.exec(text);
  const refusal = /^(?:招揽|离间|策反)(.+?)未能成功/.exec(text);
  const name = d.reply?.name || d.joinedName || found?.[1] || changed?.[1] || divided?.[1] ||
    refusal?.[1] || /^(.+?)(?:接受招降|拒绝招降|接受劝降)/.exec(text)?.[1] ||
    /^劝降(.+?)失败/.exec(text)?.[1] || r.targetName;
  const success = d.status ? d.status === 'success' : /^(招揽成功|策反成功|离间成功)|接受[招劝]降/.test(text);
  const character = /性格[：:](.+?)）/.exec(text)?.[1];
  scene.importantResult = true;
  scene.highlight = name || '';
  if (character) scene.result = (name || '对方') + '性格为' + character + '。';
  if (d.unattempted > 0) scene.result = '另有 ' + d.unattempted + ' 名武将无需再劝，仍可接令。';
  if (/^(?:目标为势力君主|目标不是|玩家君主不能)/.test(text)) return [{ ...scene, line: text }];
  if (r.type === 'induce' && text.includes('两倍')) {
    return [{ ...scene, line: '我军地盘还不够大，此时去劝降，对方不肯点头。',
      result: d.summary || text }];
  }
  if (!name || (!d.status && !success && !refusal && !d.reply && !text.includes('拒绝招降'))) {
    return [{ ...scene, line: text || d.summary || d.label || '未能谈妥。' }];
  }
  let opening, reply;
  switch (r.type) {
    case 'surrender':
      opening = invitation(scene, name, ruler, seed, d.dialogue);
      reply = success ? '我愿归降，从此听候差遣。' : '你我各有其主，归降之事不必再提。';
      break;
    case 'canvass':
      opening = invitation(scene, name, ruler, seed, d.dialogue);
      reply = success ? (found ? '我已辞别' + found[2] + '，今日起，愿随诸位共事。' : '蒙您相邀，我愿前来效力。')
        : pick(['承蒙错爱，恕我不能改换门庭。', '心意领了。若为招揽而来，就请回吧。'], seed);
      break;
    case 'counterespionage':
      opening = name + '，一城兵马都听你的，何不自立？';
      reply = success ? (changed ? '从今日起，' + changed[3] + '由我做主。守将们也已随我脱离' + changed[2] + '。' : '我意已决，今日就自立门户。')
        : '我受命守城，岂能因你几句话就背主？';
      break;
    case 'induce':
      opening = name + '，何苦再让两地百姓受战乱之苦？不如罢兵归顺。';
      reply = success ? '我愿献上所辖城池，携众将一同归顺。' : '我还有城池可守，岂能就此归降？';
      // 复看时只读当时结算的实力比，不能用本月势力重新估算。
      if (!success && d.summary?.includes('综合实力对比')) scene.result = d.summary;
      break;
    case 'alienate':
      opening = name + '将军，你在外奔波，后方可有人替你在主公面前说句公道话？';
      reply = success ? '你这一问，倒叫我想起几件旧事。容我再想想。'
        : '主公待我如何，我心里有数。你少在这里挑拨！';
      break;
  }
  return conversation(scene, opening, name, d.reply?.line || reply);
}

function itemScene(r, scene, ruler) {
  const d = heard(r), text = d.summary || textOf(r);
  if (d.label === '已换装') return [{ ...scene, kind: '换装', line: text, highlight: d.itemName, importantResult: true }];
  const taken = d.label === '已没收' || text.startsWith('没收');
  scene.kind = taken ? '没收' : '赏赐';
  const name = d.itemName || (taken ? /^(.+?)已入/.exec(text)?.[1] : /(?:使用|装备)([^，；。]+)/.exec(text)?.[1]);
  if (!name) return [{ ...scene, line: d.dialogue || text || d.label, result: d.dialogue ? text : '' }];
  const line = d.dialogue || (taken ? '这件' + name + '，先收入城库。'
    : ruler ? '这件' + name + '，我正用得上。' : '谢主公赐下' + name + '。');
  const outcome = /使用[^，。]+，(.+)/.exec(text)?.[1];
  const note = line.includes(name) ? outcome || '' : text;
  return [{ ...scene, line, highlight: name, result: note,
    importantResult: true }];
}

// A surrender demand addresses a ruler. Its internal destination is only
// public after success or when that month's scout actually saw the ruler.
function reportDestination(r, game) {
  const id = destinationId(r);
  if (id == null) return '';
  if (r.type !== 'induce') return game.city(id)?.name || '';
  if (acknowledged(r)) return '';
  const status = heard(r).status, text = textOf(r);
  if (status === 'success' || (!status && /^.+?接受劝降，/.test(text))) return game.city(id)?.name || '';
  const ruler = r.targetOwner || r.targetName || /^劝降(.+?)失败/.exec(text)?.[1] ||
    /^劝降失败：需我方城池数至少为(.+?)的两倍/.exec(text)?.[1];
  if (!ruler || !r.year || !r.month) return '';
  const city = game.city(id);
  const intel = city && game.cityIntel?.(city);
  return intel?.owner === ruler && intel.year === r.year && intel.month === r.month &&
    intel.defenders?.some(person => person.name === ruler) ? city.name : '';
}

function reportScene(r, game, orderLabel, seed) {
  const d = heard(r), text = textOf(r);
  const type = r.type;
  const origin = r.cityId == null ? '' : game.city(r.cityId)?.name || '';
  const target = reportDestination(r, game);
  const redirect = type !== 'induce' && /改往([^。]+)。/.exec(d.summary || text)?.[1];
  const pending = acknowledged(r);
  const land = envoys.has(type) ? 'envoys' : military.has(type) ? 'campaign'
    : ['transport','move'].includes(type) ? 'wharf' : 'tent';
  const speaker = r.personName?.split('、')[0] || '传令官';
  const scene = {
    category: 'order', type, kind: orderLabel(type), land: 'dispatch/' + land + '.webp',
    place: redirect || (!pending && target) || origin,
    speaker, personId: r.personId ?? r.personIds?.[0] ?? null,
    metrics: [...(d.metrics || [])],
    result: campaignHint(d.nextStep), highlight: '', importantResult: false
  };
  if (pending) return pendingScene(r, scene, target);
  if (d.status === 'cancelled' || d.status === 'skipped') {
    return [{ ...scene, line: d.summary || text || d.label || '这道令已撤回。', importantResult: true }];
  }
  // A save from before structured reports has only the complete, dated text.
  // Keep it intact rather than reconstructing missing details.
  if (!d.status && !d.reply && !d.dialogue && text) return [{ ...scene, line: text, importantResult: true }];
  if (type === 'search' || type === 'investigate') {
    if (d.status === 'failure') return [{ ...scene, line: text || d.label, importantResult: true }];
    return searchScene(r, scene, seed, game.player);
  }
  if (envoys.has(type)) return diplomacyScene(r, scene, seed, game.player);
  if (type === '道具') return itemScene(r, scene, speaker === game.player);
  if (d.reply?.line) return conversation(scene, d.dialogue, d.reply.name, d.reply.line);

  let line = d.dialogue || text || d.label || '未留下回报。';
  if (Object.hasOwn(routineLines, type) && d.status === 'success') {
    line = pick(routineLines[type], seed);
    const event = actualRelief(r);
    if (event) {
      line = relief[event];
      scene.reward = 'relief';
      scene.importantResult = true;
    } else if (type === '宴请') {
      if (d.dialogue) line = d.dialogue;
    } else if (d.dialogue && !/已增\s*\d|民忠增加\s*\d/.test(d.dialogue)) {
      line = d.dialogue;
    }
  } else if (type === 'exchange' && d.status === 'success') {
    line = scene.metrics.some(m => m.label === '卖出粮草') ? '粮已交给买家，换来的钱也已入库。' : '粮已买妥，过秤后就送进了粮仓。';
  } else if (type === 'scout') {
    const lines = text.split('\n');
    if (lines.length >= 4 && scene.metrics.length) {
      line = lines[0] + '的守备与钱粮都查明了，守将名册也在这里。';
      scene.result = lines.slice(3).join('\n');
    }
  } else if (type === '流放') {
    line = d.dialogue || farewells[speaker] || pick(['既要我走，就送到这里吧。往后的路，我自己走。', '城门在前，不劳相送。此去山长水远，诸位珍重。'], seed);
    scene.result = d.summary || '已成在野武将，去向不明。';
  } else if (type === '处斩') {
    line = d.dialogue || '事已至此，我无话可说。';
    scene.result = d.summary || '';
  } else if (type === 'move' && redirect) {
    scene.importantResult = true;
    line = (target || '原定驻地') + '已易主，我已带人马改赴' + redirect + '。';
  } else if (type === 'transport' && d.status === 'warning') {
    scene.importantResult = true;
    line = d.summary || text;
  } else if (type === 'transport' && d.status === 'failure') {
    scene.importantResult = true;
    line = d.label === '途中遇劫' ? '途中遇劫，押送的物资都折在路上了。' : '道路已失守，这批物资没能送到。';
  } else if (type === 'raid' && d.impacts?.length) {
    scene.importantResult = true;
    line = '钱粮已入库。只是这番搜括下来，百姓怨声不小，田市也都受了损。';
    const [morale, ...losses] = d.impacts;
    scene.metrics.push(...losses);
    scene.result = morale.label + ' ' + morale.before + ' → ' + morale.value;
  } else if (type === 'battle' || type === '守城') {
    scene.importantResult = true;
    line = d.summary && d.label && !d.summary.includes(d.label) ? d.label + '。' + d.summary : d.summary || text;
    if (/^已(进驻|增援)/.test(d.summary || '')) line = d.summary;
  }
  return [{ ...scene, line }];
}

// 只合并连续、同月的普通回报。保留逐将明细，异常和奖励始终单独呈现。
function routineKey(r, game) {
  if (!r || acknowledged(r) || r.cityId == null || !r.year || !r.month || !r.personName) return;
  const d = heard(r);
  if (d.reply || d.dialogue || d.nextStep || d.joinedName || d.itemName) return;
  if (r.type === 'search' && d.status === 'empty' && !d.metrics?.length &&
      game.city(r.cityId)?.name && ['此行暂无新消息。','寻访未有所获。'].includes(textOf(r))) return 'search';
  if (r.type === 'move' && d.status === 'success' && destinationId(r) != null &&
      d.metrics?.length === 1 && d.metrics[0].label === '随行兵力' &&
      Number.isSafeInteger(d.metrics[0].value)) {
    const destination = game.city(destinationId(r))?.name;
    const summary = '已抵达' + destination + '。';
    if (!destination || ![summary, summary+'随行 '+d.metrics[0].value+' 兵。'].includes(textOf(r))) return;
    return 'move-' + r.cityId + '-' + destinationId(r);
  }
}

function routineBatch(batch, scene, game) {
  if (scene.type === 'search') {
    const list=batch.map(r=>(game.city(r.cityId)?.name || '') + ' ' + r.personName);
    return {...scene,speaker:'传令官',personId:null,place:'',
      line:batch.length+' 名武将寻访归来，暂无新消息。',result:list.join('、')};
  }
  const troops=r=>heard(r).metrics[0].value;
  return {...scene,line:'我等 '+batch.length+' 将已抵达'+scene.place+'，随时听候调遣。',
    result:batch.map(r=>r.personName+' '+troops(r).toLocaleString('zh-CN')+' 兵').join('、'),
    metrics:[metric('随行兵力',batch.reduce((sum,r)=>sum+troops(r),0),'兵')]};
}

export function tellOrders(reports, game, orderLabel, month = 0) {
  const entries = [], batches = new Map();
  // Pool routine deliveries while preserving each exceptional outcome and the full ledger.
  const convoys=(reports||[]).filter(r=>r?.type==='transport' && heard(r).frontSupply && heard(r).status==='success');
  let pooled=false;
  const convoyTotal=convoys.reduce((n,r)=>n+heard(r).arrived,0);
  for (let i=0;i<reports?.length;i++) {
    const r=reports[i];
    if (!r) continue;
    if(convoys.length>1 && convoys.includes(r)){
      if(!pooled)entries.push([{type:'transport',speaker:'粮官',kind:'前线补给',
        line:'主公，'+convoys.length+' 支粮队已平安抵达，前线共收到 '+convoyTotal.toLocaleString('zh-CN')+' 粮。',
        result:[...new Set(convoys.map(c=>game.city(c.destinationId)?.name).filter(Boolean))].join('、')}]);
      pooled=true;
      continue;
    }
    const entry = reportScene(r, game, orderLabel, month + entries.length);
    const group=routineKey(r,game);
    if (group) {
      const start=i;
      while (reports[i+1]?.year===r.year && reports[i+1]?.month===r.month && routineKey(reports[i+1],game)===group) i++;
      if (i>start) {
        entries.push([routineBatch(reports.slice(start,i+1),entry[0],game)]);
        continue;
      }
    }
    const result = heard(r);
    if (!acknowledged(r) && result.status === 'success' && entry.length) {
      if (result.joinedName) entry.at(-1).reward = 'join';
      else if (result.itemName && ['search', 'investigate'].includes(r.type)) {
        const shot = entry.at(-1);
        shot.reward = 'treasure';
        if (result.itemId) shot.award = { cityId: r.cityId, itemId: result.itemId };
      }
    }
    entries.push(entry);
    if (r.type !== 'recruit' || heard(r).status !== 'success' || acknowledged(r)) continue;
    const shot = entry[0];
    const amount = shot.metrics.find(m => m.label === '新征兵力')?.value;
    if (!Number.isFinite(amount)) continue;
    const key = JSON.stringify([r.cityId, r.year, r.month]);
    const batch = batches.get(key) || { amount: 0, shots: [] };
    batch.shots.push(shot);
    batch.amount += amount;
    batches.set(key, batch);
  }
  for (const { amount, shots } of batches.values()) {
    if (shots.length < 2) continue;
    const last = shots.at(-1);
    for (const shot of shots) {
      if (shot !== last) shot.metrics = shot.metrics.filter(m => m.label !== '现有后备兵');
    }
    last.metrics.push(metric('本批征兵', amount, '兵'));
  }
  return entries;
}
