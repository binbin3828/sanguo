import { WORLD_MAP_POSITIONS, EXPEDITION_NEIGHBORS, EXPEDITION_ROUTES, expeditionApproach } from '../game/MapData.js';

// Positions on the regional painting (the same 853 × 1050 units as the
// moving clouds). Leave the central court and the skyline above it open.
const compass = {
  NW:[197,215], N:[423,165], NE:[650,215],
  W:[132,516], E:[720,516],
  SW:[195,772], S:[420,849], SE:[666,790]
};
// The river on the right bank turns inland twice. Keep the eastern gates
// on the dry side of it, leaving space for the shipping channel.
const riverbank = { ...compass, NE:[635,215], E:[690,505], SE:[627,775] };
const centre = [426,536];
const approaches = Object.keys(compass);
const direction = (dx,dy) => Math.atan2(dy,dx);

const frontier = new Set(['西凉','天水','安定','晋阳','河内','北平','襄平','南皮','平原','邺','北海','濮阳','长安']);
const gorge = new Set(['汉中','梓潼','巴郡','棉竹','成都','云南','武陵','零陵','桂阳']);

// The original Jiangxia composition also shows these three places beyond
// its direct neighbours. They are landmarks, not new destinations for an army.
const distant = {
  江夏: { NW:'宛城', NE:'寿春', SE:'柴桑' },
  襄平: { SW:'南皮', S:'北海' },
  西凉: { E:'晋阳', S:'天水' },
  云南: { N:'梓潼', E:'巴郡' }
};

export function regionPlan(name) {
  const landscape = frontier.has(name) ? 'frontier' : gorge.has(name) ? 'gorge' : 'valley';
  const seats = landscape === 'valley' ? riverbank : compass;
  const direct = EXPEDITION_NEIGHBORS[name];
  // The atmosphere layer uses the point's identity to spot a landing.
  const positions = new Map([[name,[...centre]]]);
  const seat = (city,key) => {
    if (!positions.has(city) && ![...positions.values()].includes(seats[key])) positions.set(city,seats[key]);
  };
  for (const city of direct) seat(city,expeditionApproach(city,name));
  if (distant[name]) {
    for (const [key,city] of Object.entries(distant[name])) seat(city,key);
  } else {
    // Fill spare space with places one more road away, keeping their
    // geographical bearing. At the frontier the landscape stays open.
    const [x,y] = WORLD_MAP_POSITIONS[name];
    const choices = [];
    for (const city of new Set(direct.flatMap(other=>EXPEDITION_NEIGHBORS[other]))) {
      if (positions.has(city)) continue;
      const [u,v] = WORLD_MAP_POSITIONS[city];
      for (const key of approaches) {
        const [sx,sy] = seats[key];
        const alignment = Math.cos(direction(sx-centre[0],sy-centre[1])-direction(u-x,v-y));
        if (alignment>.65) choices.push({ city,key,score:alignment-Math.hypot(u-x,v-y)*.002 });
      }
    }
    for (const {city,key} of choices.sort((a,b)=>b.score-a.score)) {
      if (positions.size>=7) break;
      seat(city,key);
    }
  }
  const roads=[];
  for(const [a,b] of EXPEDITION_ROUTES){
    if(!positions.has(a)||!positions.has(b))continue;
    const start=a===name||b===name ? name : a, end=start===a?b:a;
    const [x,y]=positions.get(start), [u,v]=positions.get(end);
    const length=Math.hypot(u-x,v-y);
    // Never let a background road cut through the main gate.
    if(start!==name && length>455)continue;
    const bend=(u>x?1:-1)*Math.min(42,length*.15);
    const cx=(x+u)/2-(v-y)*bend/length, cy=(y+v)/2+(u-x)*bend/length;
    roads.push({start,end,cx,cy,length,path:'M'+x+' '+y+' Q'+cx+' '+cy+' '+u+' '+v});
  }
  return {positions,roads,landscape};
}

export function regionalRoads(plan,name) {
  const paths = linked => plan.roads.filter(r=>(r.start===name)===linked).map(r=>r.path).join(' ');
  const routes=paths(true);
  return `<g class="jr-roads">
    <path d="${paths(false)}" stroke="#784b29a6" stroke-width="7"/>
    <path d="${paths(false)}" stroke="#f8e6ad" stroke-width="4"/>
    <path d="${routes}" stroke="#814018b8" stroke-width="14"/>
    <path d="${routes}" stroke="#f0a420" stroke-width="10"/>
    <path d="${routes}" stroke="#fff8bb" stroke-width="5"/>
  </g>`;
}

// Independent colour, embroidered clan name and flutter phase for each city.
function banner(c,color,clan,active,now) {
  if(!c.owner)return '';
  const period=3450+c.id*263%1330, delay=-Math.floor((now+c.id*827)%period);
  const w=clan.length===1?29:21;
  return `<svg class="jr-standard" viewBox="0 0 126 122" aria-hidden="true">
    <path d="M8 120V14" stroke="#422819" stroke-width="4.5"/>
    <path d="M7 120V14" stroke="#fac267" stroke-width="1.6"/>
    <path d="M8 1Q-2 13 8 15Q18 13 8 1M2 17H14V20H2Z" fill="#e9b54f" stroke="#583113" stroke-width="1.6"/>
    <g class="jw-pennon" style="--period:${period}ms;--delay:${delay}ms">
      <path d="M10 22 Q28 15 50 26 T92 31 Q104 31 121 43 Q98 35 88 42 Q77 45 66 40 Q80 53 101 53 L88 61 Q103 72 125 65 Q104 84 79 72 L89 84 Q69 70 56 71 Q26 60 10 69Z"
        fill="${color}" stroke="#fee4a4" stroke-width="1.6"/>
      <path d="M10 23 Q28 16 50 27 T92 32 L69 38 L88 56 L76 67 L82 77 Q36 57 10 68Z" fill="url(#jw-fold)"/>
      <path d="M14 23V66M18 25Q34 21 49 29T78 35M18 64Q33 60 54 68" stroke="#ffd18a" stroke-width="1.2" fill="none"/>
      <text x="${clan.length===1?38:41}" y="57" font-size="${active?w:w+2}" text-anchor="middle">${clan}</text>
    </g>
  </svg>`;
}

const passes = new Set(['西凉','安定','天水','汉中','梓潼','巴郡','云南','武陵','零陵','桂阳']);
const ports = new Set(['江夏','建业','庐江','吴','会稽','柴桑','长沙','豫章','北海']);
function district(name) {
  if (passes.has(name)) return 'pass';
  if (ports.has(name)) return 'river';
  return 'plain';
}

export function regionalCity(c,active,color,clan,ink,alert,escape,now) {
  const districtArt=active?'capital':district(c.name);
  return `<span class="jr-place jr-${districtArt}" aria-hidden="true">
    ${active?`<svg class="jr-circle" viewBox="0 0 330 122">
      <path d="M128 114C-44 105-26 9 138 6C53 13 5 36 10 64C13 88 50 100 128 114M204 113C366 89 340 17 204 7C354 9 388 99 204 113" fill="#a72c13"/>
      <path d="M132 117C-49 102-36 14 116 3M18 82C-8 57 23 31 61 22M224 7C353 21 373 95 203 113M271 96Q327 75 305 50" stroke="#df5123" stroke-width="2.2" fill="none" stroke-dasharray="45 2 18 4 2 3"/>
    </svg>`:''}
    <span class="jr-walls"></span>
    ${banner(c,color,escape(clan),active,now)}
    <svg class="jr-inscription" viewBox="-53 -21 106 42">
      <g transform="scale(${c.name.length === 1 ? .68 : 1} 1)">
        <path class="jw-plaque" fill="${ink}" d="M-48-12L-36-14L-44-17L-6-16L-20-19L34-17L46-14L41-11L51-8L46-5L48-1L42 4L50 7L40 12L43 15L18 15L34 18L-35 17L-49 13L-40 7L-53 6L-47 2L-42-7Z"/>
        <path d="M-43-12L-38-17L32-16L46-10L42 9L34 16L-40 16L-47 10Z" fill="url(#jw-wash)"/>
        <path d="M-44-17L-12-19M-37 20L9 18M26-19L42-16" stroke="${ink}" stroke-width="1.4"/>
      </g>
      <text x="0" y="10" class="jw-name" text-anchor="middle" font-size="32">${escape(c.name)}</text>
    </svg>
    ${alert?`<svg class="jr-alert" viewBox="-42 -40 32 32">${alert}</svg>`:''}
  </span>`;
}
