// Foreground motifs in the native coordinates of each scroll. Each vessel
// stays in its own reach of open water, clear of headlands and harbour gates.
// [waterline x, y, size, time for a tack, relative course through the inlet]
const ports = {
  world: [
    [833,222,.82,15, [[-6,-15],[0,-8],[5,4],[7,21]]],
    [823,415,1,19, [[15,-36],[6,-18],[-3,0],[-7,19]]],
    [827,636,1.05,17, [[-11,14],[-5,4],[6,-16],[13,-36]]]
  ],
  frontier: [
    [1075,183,1.06,14, [[-27,5],[-8,0],[18,-8]]],
    [1016,216,1.12,20, [[38,-17],[0,0],[-42,13]]],
    [1090,267,1.48,18, [[-44,3],[-14,-2],[12,-14]]]
  ],
  valley: [
    [1039,293,1.35,15, [[-44,-37],[0,-9],[44,16]]],
    [998,395,1.35,21, [[88,-28],[61,-5],[21,12],[-12,22]]],
    [903,501,2,23, [[-53,-15],[-26,-24],[4,-32],[38,-46]]],
    [1035,828,2.2,25, [[52,-40],[13,-10],[-32,10],[-79,21]]],
    [1033,1060,1.8,24, [[-78,14],[-34,-3],[17,-21],[56,-50]]]
  ],
  gorge: []
};

// A bank of cloud and swirls of jade water sit in front of the still
// illustration. With motion disabled the original painting alone is visible.
const defs = `<defs>
  <radialGradient id="js-cloud">
    <stop offset="0" stop-color="#fffdf6"/><stop offset=".58" stop-color="#f2f2ef"/>
    <stop offset=".78" stop-color="#d7e0e3" stop-opacity=".86"/>
    <stop offset="1" stop-color="#d8e1e4" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="js-wave">
    <stop stop-color="#8acdc4"/><stop offset=".6" stop-color="#93cec4"/>
    <stop offset="1" stop-color="#93cec4" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="js-silk" x2="1" y2=".4">
    <stop stop-color="#ad5426"/><stop offset=".42" stop-color="#efb061"/><stop offset="1" stop-color="#c47231"/>
  </linearGradient>
  <g id="js-flight">
    <path d="M-8 2Q-9-4-15-9Q-24-13-29-25L-22-21L-30-30L-19-25L-29-35L-15-27L-23-37Q-16-30-7-25C4-19 0-11 7-2Z"
      fill="#fffcf0" stroke="#9f8061" stroke-width=".75"/>
    <path d="M-9 2L-19-5L-15-6L-22-11L-15-10L-23-16L-11-12L-5-3Z" fill="#423935"/>
    <path d="M-6-8L-18-18M-5-11L-21-24M-6-15L-21-29M-5-19L-15-26" fill="none" stroke="#d5bd9f"/>
  </g>
  <g id="js-crane">
    <path d="M-9 2L-39 14M-10 4L-36 16" stroke="#342d28" stroke-width="1.4"/>
    <path d="M-18 5Q-4-6 10-3C18-3 18-14 28-14L34-13C20-12 25-5 13 0Q3 8-18 5" fill="#fffdf2" stroke="#a78563" stroke-width=".8"/>
    <path d="M-10 1L-7 5L-23 8L-17 4L-24 5Z" fill="#3e342c"/>
    <path d="M10 0C21-2 20-14 30-13L43-15" stroke="#2e241d" stroke-width="2" fill="none"/>
    <ellipse cx="29" cy="-14.5" rx="3.3" ry="1.9" fill="#ce2e10"/>
  </g>
  <g id="js-junk">
    <path fill="#3b281b" d="M-13-4L-5-2L14-6L9-1L-9 1Z"/>
    <path stroke="#ffc776" stroke-width="1.2" fill="none" d="M-12-4L-6-3L12-6"/>
    <path stroke="#432e17" stroke-width="1" d="M-1-27V-4M8-17V-5"/>
    <path d="M-7-21L4-26Q3-17 4-9L-7-6ZM6-13L11-16V-9L6-8Z" fill="url(#js-silk)" stroke="#7b4b22" stroke-width=".7"/>
    <path d="M-7-17L3-21M-7-13L3-17M-7-10L3-13" stroke="#905225" stroke-width=".75"/>
  </g>
</defs>`;

const cloud = new URL('../assets/jade/world/cloud.webp', import.meta.url).href;
function bank(region) {
  if (region === 'gorge') return '';
  const y = region === 'frontier' ? 1163 : region === 'valley' ? 1134 : 967;
  const scale = region === 'world' ? 1 : 1.39;
  return `<g transform="translate(${77*scale} ${y}) scale(${scale})" fill="url(#js-cloud)">
    <ellipse rx="74" ry="35" transform="rotate(-12)"/>
    <ellipse cx="-19" cy="-22" rx="42" ry="32"/>
    <ellipse cx="53" cy="-39" rx="61" ry="29" transform="rotate(-7 53 -39)"/>
    <ellipse cx="42" cy="-56" rx="27" ry="29"/>
    <image class="js-mist" href="${cloud}" x="-114" y="-173" width="371" height="283" preserveAspectRatio="none"/>
  </g>`;
}

function vessel([x,y,size]) {
  return `<g transform="translate(${x} ${y}) scale(${size})">
    <ellipse rx="23" ry="37" cy="-7" fill="url(#js-wave)"/>
    <path d="M-15 8q10 1 17-3m2-15 12-6M-5 1l7-2m-16-12 5-3" stroke="#f7fff1" stroke-width="1.1" opacity=".49"/>
    <g data-life="ship">
      <use href="#js-junk" opacity=".22" transform="translate(0 2) scale(1 -.58)"/>
      <path class="js-wake" stroke="#fffae0" stroke-width="1.3" stroke-linecap="round" fill="none"
        d="M-22 6Q-12 6-3 2M-19 3L-8 1M2 2L12-1M-9 8H-3"/>
      <use class="js-hull" href="#js-junk"/>
    </g>
  </g>`;
}

const bird = `<g data-life="crane">
  <use class="js-far" href="#js-flight" opacity=".9"/>
  <use href="#js-crane"/>
  <use class="js-near" href="#js-flight"/>
</g>`;

// Use the same timeline after a city tap rebuilds the DOM. No extra JS
// animation loop is needed, and offsets scale with the SVG and map zoom.
export function animateShore(target, landscape) {
  if (!target.animate) return;
  const region = landscape || 'world', routes = ports[region];
  const width = landscape ? 1122 : 853, height = landscape ? 1402 : 1050;
  target.innerHTML = `<svg class="jw-shore" aria-hidden="true" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
    ${defs}${bank(region)}${routes.map(vessel).join('')}${bird}${bird}
  </svg>`;
  const now = document.timeline?.currentTime ?? performance.now();
  const animations = [];
  function loop(el, frames, seconds, offset, alternate = false) {
    animations.push(el.animate(frames, {
      duration: seconds*1000, iterations: Infinity,
      delay: -(now + offset*1000) % (seconds*1000*(alternate ? 2 : 1)),
      direction: alternate ? 'alternate' : 'normal',
      easing: alternate ? 'ease-in-out' : 'linear'
    }));
  }
  const mist = target.querySelector('.js-mist');
  if (mist) loop(mist, [{ transform:'translate(-10px, 2px)' }, { transform:'translate(11px, -3px)' }], 12, 0, true);
  target.querySelectorAll('[data-life="ship"]').forEach((ship,i) => {
    const [, ,size, period, course] = routes[i];
    const heading = course[0][0] < course.at(-1)[0] ? 1 : -1;
    loop(ship, course.map(([x,y]) => ({
      transform: `translate(${x/size}px,${y/size}px) scaleX(${heading})`
    })), period, i*8 + 5, true);
    loop(ship.querySelector('.js-hull'), [
      {transform:'translateY(-1px) rotate(-3deg)'}, {transform:'translateY(1px) rotate(3deg)'}
    ], 1.17+i*.15, i*.64, true);
    loop(ship.querySelector('.js-wake'), [
      {transform:'translateX(2px) scale(.8)',opacity:.95},
      {transform:'translateX(-4px) scale(1.22)',opacity:.32}
    ], 1.52+i*.19, i*.9, true);
  });

  target.querySelectorAll('[data-life="crane"]').forEach((crane,i) => {
    const size = (landscape ? 1.27 : .88) - .1*i;
    const y = height - (landscape ? 184 : 57);
    // Re-enter from the west, never play the flight backwards. Stagger
    // the two flights so one bird is visible as the other vanishes.
    const course = [[-40,17,0,2],[26,4,1,-4],[94,0,1,3],[160,-18,1,-4],[220,-19,1,2],[285,-30,.94,-3],[350,-55,0,-6]];
    loop(crane, course.map(([dx,dy,opacity,angle]) => ({
      opacity,
      transform: `translate(${dx*size}px,${y+(dy-32*i)*size}px) rotate(${angle}deg) scale(${size})`
    })), 19, 3+i*4.7);
    // Two strokes and a glide. The far wing is foreshortened and trails
    // the nearer wing slightly on the recovery stroke.
    for (const far of [false,true]) {
      const frames = [1,.58,-.64,.08,.97,.45,-.7,.24,1,.94,.87,.82,.86,.96,1];
      loop(crane.querySelector(far ? '.js-far' : '.js-near'),frames.map(lift => ({
        transform: `rotate(${far ? 38 : 4-lift*4}deg) scale(${far ? .63 : 1},${lift*(far ? .82 : 1)})`
      })),4.1+i*.57,i*1.24+(far ? .09 : 0));
    }
  });
  return () => animations.forEach(animation => animation.cancel());
}
