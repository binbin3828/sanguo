// The engine also uses its short order names in saved reports. Keep menu
// labels here so a change to navigation never changes the saved transcript.
export const chapters = { domestic:'内政', personnel:'人事', military:'军事', diplomacy:'外交' };
const names = {
  patrol:'出巡安民', govern:'防灾救灾', exchange:'粮食买卖', transport:'物资运输',
  move:'武将调动', surrender:'招降俘虏', raid:'掠夺本城', alienate:'离间敌将',
  canvass:'招揽敌将', counterespionage:'策反太守', induce:'劝降势力',
  banquet:'宴请武将', '宴请':'宴请武将'
};

export function orderName(type, fallback) {
  return Object.hasOwn(names,type) ? names[type] : fallback || type || '政令';
}

export function orderConfirmation({type,direction}) {
  if(type==='exchange')return direction==='buy'?'确认买粮':'确认卖粮';
  if(type==='transport')return '确认运输';
  if(type==='recruit')return '确认征兵';
  if(type==='raid')return '核对掠夺';
  return '确认下令';
}
