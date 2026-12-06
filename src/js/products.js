// Three drawn scenes for the guest's eye view: a milk carton on a shelf, a sandwich on a board
// with a menu card, and a salad bar with a sign. Original drawings (ink style, like the
// biodiversity pictures), built here in code. The claim is placed on the product by guest.js.
const INK = '#1f2e27';
const W = 800, H = 500;
const wrap = (id, inner) => `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" focusable="false" aria-hidden="true"><defs>
  <filter id="wob-${id}" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="3.5"/></filter>
  <linearGradient id="wall-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3ead9"/><stop offset="1" stop-color="#e6d9c2"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#wall-${id})"/><g filter="url(#wob-${id})" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${inner}</g></svg>`;

function wood(x, y, w, h, base = '#c39a68', grain = '#a47c4c') {
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${base}"/>`;
  for (let i = 1; i < 5; i++) s += `<path d="M${x + 6} ${y + (h / 5) * i} q${w / 4} -4 ${w / 2} 0 t${w / 2 - 12} 0" fill="none" stroke="${grain}" stroke-width="1.4"/>`;
  return s;
}

/** A milk carton on a shop shelf, other cartons behind it. */
function label() {
  let s = '';
  // back cartons
  for (const [x, c] of [[70, '#dbe8f0'], [180, '#e3efd9'], [600, '#e3efd9'], [690, '#dbe8f0']]) {
    s += `<rect x="${x}" y="250" width="90" height="170" fill="${c}"/><path d="M${x} 250 L${x + 16} 222 L${x + 74} 222 L${x + 90} 250Z" fill="#cfd9db"/><rect x="${x + 14}" y="300" width="62" height="50" fill="#fffdf9" stroke-width="1.5"/>`;
  }
  // main carton: side, front, gable roof, fin
  s += `<path d="M540 150 L592 128 L592 392 L540 414Z" fill="#d9d1bf"/>`;
  s += `<rect x="256" y="150" width="284" height="264" fill="#fbf8f0"/>`;
  s += `<path d="M256 150 L300 96 L496 96 L540 150Z" fill="#e8eef0"/><path d="M540 150 L592 128 L548 78 L496 96Z" fill="#cbd5d6"/>`;
  s += `<rect x="318" y="84" width="150" height="14" fill="#dbe3e4" stroke-width="1.8"/>`;
  s += `<rect x="256" y="150" width="284" height="34" fill="#3f8f58"/><path d="M256 184 q35 12 70 0 t70 0 t70 0 t74 0" fill="#3f8f58"/>`;
  s += `<rect x="256" y="366" width="284" height="48" fill="#4f86b0"/>`;
  s += `<path d="M300 392 q10 -14 24 0 q10 -14 24 0 M420 392 q10 -14 24 0 q10 -14 24 0" fill="none" stroke="#fffdf9" stroke-width="3"/>`;
  // shelf plank and its shadow
  s += wood(0, 414, W, 40, '#bf9460', '#9c7446');
  s += `<rect x="0" y="454" width="${W}" height="46" fill="#cdbfa6"/><path d="M256 414 h336" stroke-width="0"/>`;
  return wrap('l', s);
}

/** A sandwich on a wooden board, and a menu card standing next to it. */
function menu() {
  let s = wood(0, 372, W, 128, '#c9a56f', '#a98351');
  s += `<ellipse cx="250" cy="418" rx="215" ry="52" fill="#b98957"/><ellipse cx="250" cy="410" rx="215" ry="50" fill="#d0a56d"/><rect x="438" y="400" width="40" height="18" rx="8" fill="#b98957"/>`;
  // sandwich: bottom bread, ham, cheese, tomato, lettuce, top bread
  s += `<path d="M128 392 q-10 -10 4 -28 h236 q14 18 4 28 q-30 12 -124 12 q-94 0 -120 -12Z" fill="#e3b46a"/>`;
  s += `<path d="M122 366 q20 -14 40 0 t40 0 t40 0 t40 0 t40 0 t36 -2 l-4 -14 h-232Z" fill="#e79aa0"/>`;
  s += `<path d="M134 350 L372 350 L384 340 L122 340Z" fill="#f4c542"/><path d="M122 340 h262 l-20 -18 h-222Z" fill="#f7d35a"/>`;
  for (const x of [170, 232, 294]) s += `<ellipse cx="${x}" cy="324" rx="30" ry="10" fill="#e24b3a"/><ellipse cx="${x}" cy="324" rx="19" ry="5.5" fill="#f08f7f" stroke-width="1.2"/>`;
  s += `<path d="M116 322 q18 -22 36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t30 0 l-4 -10 h-250Z" fill="#74b84a"/>`;
  s += `<path d="M128 312 q-14 -66 122 -78 q136 12 122 78 q-122 14 -244 0Z" fill="#e8b866"/>`;
  for (const [x, y] of [[190, 262], [226, 248], [262, 258], [298, 268], [214, 284], [252, 288], [284, 244], [172, 290]]) s += `<ellipse cx="${x}" cy="${y}" rx="5" ry="2.8" fill="#fbf0cf" stroke-width="1.2"/>`;
  // menu card on a little stand
  s += `<path d="M600 404 L616 384 h28 l16 20Z" fill="#9c8a6a"/>`;
  s += `<rect x="486" y="62" width="270" height="342" fill="#fffdf9"/><rect x="498" y="74" width="246" height="318" fill="none" stroke-width="1.2"/>`;
  s += `<path d="M498 96 h246 M642 348 v50" stroke-width="0"/>`;
  return wrap('m', s);
}

/** A salad bar: bowls on a counter and a sign on a pole. */
function counter() {
  let s = `<rect x="0" y="388" width="${W}" height="112" fill="#3c5a4f"/><rect x="0" y="366" width="${W}" height="26" fill="#d2d9d6"/><path d="M0 392 h${W}" stroke-width="3"/>`;
  s += `<rect x="395" y="298" width="12" height="72" fill="#8a8f89"/><rect x="360" y="352" width="82" height="16" fill="#8a8f89"/>`;
  s += `<rect x="240" y="40" width="320" height="262" rx="6" fill="#1a4d42"/><rect x="250" y="50" width="300" height="242" rx="3" fill="none" stroke="#f4ede4" stroke-width="1.6"/>`;
  const bowl = (cx, topColour, dots) => {
    let b = `<path d="M${cx - 64} 332 h128 q-6 38 -64 38 q-58 0 -64 -38Z" fill="#fbf8f0"/>`;
    b += `<path d="M${cx - 62} 334 q8 -34 62 -34 q54 0 62 34Z" fill="${topColour}"/>`;
    for (const [dx, dy, c] of dots) b += `<circle cx="${cx + dx}" cy="${334 + dy}" r="6" fill="${c}" stroke-width="1.3"/>`;
    return b;
  };
  s += bowl(110, '#6fb44a', [[-30, -14, '#e24b3a'], [10, -22, '#f4c542'], [34, -10, '#e24b3a'], [-8, -8, '#fbf0cf']]);
  s += bowl(250, '#8ac55a', [[-24, -18, '#f08f3a'], [8, -12, '#f08f3a'], [30, -20, '#f4c542'], [-4, -26, '#e24b3a']]);
  s += bowl(560, '#5aa84a', [[-30, -12, '#f4c542'], [-6, -22, '#e24b3a'], [22, -12, '#fbf0cf'], [40, -22, '#e24b3a']]);
  s += bowl(700, '#7fbf55', [[-28, -20, '#e24b3a'], [0, -10, '#f08f3a'], [26, -22, '#f4c542'], [-12, -26, '#fbf0cf']]);
  s += `<path d="M30 366 L170 366 L150 280 L50 280Z M180 366 L320 366" fill="rgba(210,230,236,.35)" stroke-width="1.2"/>`;
  return wrap('c', s);
}

const SCENES = {
  label: { svg: label, region: { x: 272, y: 192, w: 254 }, mobileX: 140 },
  menu: { svg: menu, region: { x: 500, y: 78, w: 242 }, mobileX: 300 },
  counter: { svg: counter, region: { x: 256, y: 58, w: 288 }, mobileX: 150 }
};

export const sceneSvg = (format) => (SCENES[format] || SCENES.label).svg();

/** Put the claim on the product: position and size follow the drawing, also on a phone. */
export function placeOnProduct(stage, mock, format) {
  const sc = SCENES[format] || SCENES.label;
  const mobile = matchMedia('(max-width: 600px)').matches;
  const x0 = mobile ? sc.mobileX : 0, vw = mobile ? 500 : W;
  const svg = stage.querySelector('.scene svg');
  if (svg) svg.setAttribute('viewBox', `${x0} 0 ${vw} ${H}`);
  const pct = (v) => `${Math.round(v * 1000) / 10}%`;
  mock.style.left = pct((sc.region.x - x0) / vw);
  mock.style.top = pct(sc.region.y / H);
  mock.style.width = pct(sc.region.w / vw);
  mock.style.setProperty('--u', `${Math.round((sc.region.w / vw) * 1000) / 10}cqw`);
}
