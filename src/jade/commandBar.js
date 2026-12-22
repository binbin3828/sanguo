import {chapters} from './campaignLabels.js';
import {isFront} from '../game/Governance.js';

// Only the active chapter receives the translucent ink and the dry brush underline.
const dye=`<svg class="dye" viewBox="0 0 120 74" preserveAspectRatio="none" aria-hidden="true">
 <g fill="currentColor" class="tint">
 <path opacity=".54" d="M4 27Q18 16 48 12l-3-1q26-5 45-4l-9 3 27-1-8 3 14 .5-5 2.7 8 .8-11 5 10 1.6-5 3 3 4.6-5 6.1 6.5.8-10 4 7.4 1.9-6 1.6 5 5L103 51l9 1.5-18 4.2 6 1.6L67 60l4 1-37 1.2L8 60l9-4-12-.5 9-4.5-8-2 6-4.6L3 44l7-4.7-4-5 7-5.1z"/>
 <path opacity=".38" d="M0 36q11-8 36-12L9 25l9-3-8 1 46-10 12 1 33-4-3 2 22-1-11 5 4 2-12 4 9-.8 5 3.4-9 4.4 8-.4-6 4.7 9-.4-2 8-8 3 6 3-20 6 7 .7-34 3 4 1-49 3-15-3.3 9-3.4-8-2 4-6.9-7 1 10-7-7 2.7 3-4.6Z"/>
 <path opacity=".42" d="M4 22 61 8l-9-.4 36-3-34 6Zm11 39q33 1.8 77-5l-13 4-5-.7-27 3zM7 27l9-3 13-1zM89 7l21-2.3-7 1.6z"/>
 </g>
 <g fill="currentColor" class="swash">
 <path d="M9 65c9-2 18-2.4 33-2.9 23-1.3 40-2.9 63-1.5l-3 .9 11 .8-8 .9 3 1-11 .5 3 .7c-30-1.7-63 .2-88 2.8l3-1.2-8-.4 2-1 7-.7Z"/>
 <path opacity=".65" d="M18 69q29-4 66-3.5l-23 1.3 5 .4zm54-9.5 18-.8 11 .5-11 .5Z"/>
 </g>
</svg>`;

export function chapterBar(current, reminder = ()=>'') {
  const links = Object.entries(chapters).map(([id,label])=>{
    const selected = current===id;
    const state = current ? `aria-pressed="${selected}"` : 'aria-haspopup="dialog"';
    return `<button type="button" data-action="open-command" data-id="${id}" ${state}>
      ${selected?dye:''}<i aria-hidden="true"></i><span>${label}</span>${reminder(id)}
    </button>`;
  });
  return `<nav class="chapter-bar${current?'':' play-command-grid'}" aria-label="城池指令">${links.join('')}</nav>`;
}

export function positionSeal(game,city) {
  const front = isFront(game,city);
  return `<span class="position-seal${front?' front':''}">${front?'前线':'后方'}</span>`;
}

const outlines = {
  总兵力:'M3 13C3 2 17 2 17 13M1 13h18M10 2v7M5 13l-2 5h5v-5m4 0v5h5l-2-5',
  后备兵:'M4 18V2m0 2h12l-2 4 2 4H4m3-6h4M7 9h3',
  粮草:'M10 19V7m0 0C6 4 10 1 10 1s4 4 0 6ZM3 5q0 6 7 7Q8 6 3 5Zm14 0q0 6-7 7 2-6 7-7ZM2 11q0 6 8 6-3-5-8-6Zm16 0q0 6-8 6 3-5 8-6Z',
  金钱:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM7 7h6v6H7ZM5 9q0-3 4-4m2 10q3 0 4-4',
  查粮账:'M4 2h13v16H4Q1 18 1 15V5q0-3 3-3Zm1 0v16m4-12h5m-5 4h5m-5 4h3',
  换城:'M1 17h18M3 17V9h14v8m-9 0v-4h4v4M1 9l3-4h12l3 4M6 5V3h8v2m-4-2V1',
  托管:'M2 5h5m4 0h7M2 14h9m4 0h3M7 3h4v4H7Zm4 9h4v4h-4Z',
  天下:'M1 16 8 4l4 8 3-5 4 9M6 16l3-5 3 5',
  奏报:'M3 3h12v10H5V5a2 2 0 0 0-4 0v3h4m0 5v2a2 2 0 0 0 2 2h9q3 0 3-4h-9q0 4-3 4m1-10h4m-4 3h4'
};
export function ledgerMark(label) {
  const path=outlines[label];
  return path ? `<svg class="ledger-mark" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.45"><path d="${path}"/></svg>` : '';
}
