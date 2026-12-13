// Titles commemorate this campaign only. They never participate in combat math.
export const honors=[
  ['veteran','百战名将','累计参战',100,c=>c.previous+c.attacks+c.defenses],
  ['streak','常胜将军','最高连胜',10,c=>c.longest],
  ['hero','一骑当千','单战击退敌将',5,c=>c.bestRout??Math.max(0,...c.events.filter(e=>e.kind==='battle').map(e=>e.result.routed))],
  ['breach','破城先锋','亲取城池核心',5,c=>c.cores],
  ['defender','不动如山','守城参战',10,c=>c.defenses],
  ['healer','妙手回春','实际救治兵力',5000,c=>c.healed],
  ['advisor','神机妙算','成功施计',100,c=>c.tactics],
  ['treasure','寻珍名士','亲自寻得宝物',3,c=>c.finds],
  ['governor','经世济民','有效开垦、招商、出巡或治理',20,c=>c.administration||0],
  ['last','危城孤忠','仅余一城时守城获胜',1,c=>Number(!!c.lastStand)],
  ['founder','开国元勋','开局起始终在我方效力，随军统一',1,(c,ending)=>Number(Boolean(ending && c.original && c.serving))]
].map(([id,title,rule,goal,count])=>({id,title,rule,goal,count}));

export function honorsFor(c,ending=false){
  if(!c)return [];
  return honors.map(h=>{
    const score=h.count(c,ending);
    return {...h,score,earned:score>=h.goal,when:h.id==='founder'?null:c.distinctions?.[h.id]};
  });
}

// Existing campaign totals may meet a requirement before this feature was added.
// Only date and announce thresholds actually crossed by the current action.
export function pendingHonors(c){
  return honors.filter(h=>h.id!=='founder' && c.distinctions?.[h.id]==null && h.count(c,false)<h.goal);
}

export function confer(c,when,pending){
  const fresh=[];
  for(const h of pending){
    if(h.count(c,false)<h.goal)continue;
    (c.distinctions??={})[h.id]=when;
    fresh.push(h.title);
  }
  return fresh;
}
