import {resources} from './Treaties.js';

// The embassy agrees one fixed consignment. No hidden reserve is minted, and
// no one can change the destination or amount between the letter and the reply.
export function road(game,source,other,stop) {
  if(!source?.owner || !other || source.owner===other)return [];
  const queue=[[source]], seen=new Set([source.id]);
  for(let i=0;i<queue.length;i++) {
    const path=queue[i], last=path.at(-1);
    if(last.owner===other && (!stop || last===stop))return path;
    for(const c of game.adjacent(last)) {
      if(seen.has(c.id) || ![source.owner,other].includes(c.owner))continue;
      seen.add(c.id);
      queue.push([...path,c]);
    }
  }
  return [];
}

export function cargoPlan(game,p,fee=0) {
  const origin=game.city(p.cityId), other=game.city(p.otherId);
  const gift=p.kind==='gift';
  const resource=gift?'money':p.resource;
  const [label,amount,limit]=resources[resource];
  const [source,dest]=p.kind==='request'?[other,origin]:[origin,other];
  const path=gift?[]:road(game,source,dest.owner,dest);
  const feeHere=source===origin?fee:0;
  const left=source[resource]-amount-(resource==='money'?feeHere:0);
  let reason='';
  if(!gift && !path.length)reason='两境间没有连通的粮道';
  else if(left<0)reason=source.owner===game.player?source.name+label+'不足':'对方暂无可调拨的'+label;
  else if(dest[resource]+amount>limit)reason='接收城库存已满';
  else if(source.owner!==game.player && !gift && (
    resource==='food' && (source.famine || game.foodOutlook(source,left).needed>0) ||
    resource==='troops' && (game.totalTroops(source)-amount<600 || source.famine) ||
    resource==='money' && left<100))reason='对方须先保障本城守备';
  const shipment=amount+' '+label;
  const route=gift?'':path.map(c=>c.name).join(' → ');
  return {reason,source,dest,resource,amount,shipment,route};
}

export function deliver({source,dest,resource,amount}) {
  source[resource]-=amount;
  dest[resource]+=amount;
}
