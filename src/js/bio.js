// "Same field, two futures": one drawn landscape, without and with biodiversity, with a
// handle to drag. An original illustration (drawn here in code), not data and not a photo.
// The picture is built at load from a fixed random seed, so it is the same every time.
import { $ } from './util.js';
import { t } from './i18n.js';

const W = 1200, H = 700, HORIZON = 300;
const INK = '#1f2e27';

function rng(seed) { // small seeded random generator
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t1 = Math.imul(a ^ (a >>> 15), 1 | a); t1 = (t1 + Math.imul(t1 ^ (t1 >>> 7), 61 | t1)) ^ t1; return ((t1 ^ (t1 >>> 14)) >>> 0) / 4294967296; };
}
const n1 = (v) => Math.round(v * 10) / 10;
const svg = (inner) => `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" focusable="false" aria-hidden="true"><defs>
  <filter id="bio-wob-%ID%" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
  <linearGradient id="bio-sky-%ID%" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe2bd"/><stop offset="1" stop-color="#f1f1da"/></linearGradient></defs>
  <rect width="${W}" height="${HORIZON + 20}" fill="url(#bio-sky-%ID%)"/><g filter="url(#bio-wob-%ID%)">${inner}</g></svg>`;

/** WITHOUT biodiversity: a bare ploughed field, straight furrows, a flat ditch, one thin tree line. */
function without() {
  const r = rng(11);
  let s = `<path d="M0 ${HORIZON - 10} Q 60 ${HORIZON - 22} 120 ${HORIZON - 10} T 240 ${HORIZON - 12} T 380 ${HORIZON - 9} T 520 ${HORIZON - 13} T 700 ${HORIZON - 9} T 900 ${HORIZON - 12} T ${W} ${HORIZON - 9} L ${W} ${HORIZON + 8} L 0 ${HORIZON + 8}Z" fill="#9aa890" stroke="${INK}" stroke-width="1.4"/>`;
  s += `<rect x="0" y="${HORIZON + 6}" width="${W}" height="12" fill="#a7b8b0" stroke="${INK}" stroke-width="1.4"/>`;
  s += `<rect x="0" y="${HORIZON + 18}" width="${W}" height="${H}" fill="#b6a37e"/>`;
  for (let i = -18; i <= 18; i++) {
    const x2 = 600 + i * 150;
    s += `<path d="M${600 + i * 16} ${HORIZON + 18} L${x2} ${H}" stroke="#7a6849" stroke-width="${n1(3 + Math.abs(i) * 0.25)}" fill="none"/>`;
    s += `<path d="M${600 + i * 16 + 7} ${HORIZON + 18} L${x2 + 38} ${H}" stroke="#cdbb97" stroke-width="${n1(2 + Math.abs(i) * 0.2)}" fill="none"/>`;
  }
  for (let k = 0; k < 70; k++) { // clods of earth
    const y = HORIZON + 30 + r() * (H - HORIZON - 40), x = r() * W, sz = 2 + (y - HORIZON) * 0.018;
    s += `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(sz * 1.6)}" ry="${n1(sz)}" fill="#8d7a58" stroke="${INK}" stroke-width="0.8"/>`;
  }
  s += `<rect x="1010" y="${HORIZON + 40}" width="9" height="46" fill="#7a6849" stroke="${INK}" stroke-width="1.4"/>`;
  return svg(s).replace(/%ID%/g, 'a');
}

function tree(x, base, size, r) {
  const greens = ['#2f7d46', '#3f9b55', '#1f5f3a', '#5aae5c'];
  let s = `<rect x="${n1(x - size * 0.06)}" y="${n1(base - size * 0.5)}" width="${n1(size * 0.12)}" height="${n1(size * 0.5)}" fill="#6b4f35" stroke="${INK}" stroke-width="1.2"/>`;
  for (let i = 0; i < 6; i++) {
    const cx = x + (r() - 0.5) * size * 0.7, cy = base - size * (0.55 + r() * 0.5), rad = size * (0.22 + r() * 0.14);
    s += `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(rad)}" fill="${greens[Math.floor(r() * greens.length)]}" stroke="${INK}" stroke-width="1.3"/>`;
  }
  return s;
}

/** WITH biodiversity: hedges and trees, a pond, a flowering meadow, insects and birds. */
function withBio() {
  const r = rng(23);
  let s = `<rect x="0" y="${HORIZON + 14}" width="${W}" height="${H}" fill="#79b85e"/><rect x="0" y="${HORIZON + 14}" width="${W}" height="140" fill="#5fa24e"/>`;
  for (let i = 0; i < 17; i++) s += tree(30 + i * 72 + r() * 30, HORIZON + 22, 70 + r() * 70, r);
  s += `<ellipse cx="300" cy="${HORIZON + 62}" rx="170" ry="22" fill="#8dbab6" stroke="${INK}" stroke-width="1.5"/><path d="M200 ${HORIZON + 60} q40 -6 70 0 M330 ${HORIZON + 66} q40 -6 80 0" stroke="#e9f3ee" stroke-width="2" fill="none"/>`;
  for (let i = 0; i < 16; i++) { const x = 150 + r() * 300; s += `<path d="M${n1(x)} ${HORIZON + 64} l${n1((r() - 0.5) * 8)} -${n1(20 + r() * 14)}" stroke="#2c5a3a" stroke-width="2" fill="none"/>`; }
  const blades = ['#1f5a34', '#2c7a3f', '#3c9150', '#14502e'];
  for (let k = 0; k < 340; k++) { // grass: taller and thicker towards the viewer
    const y = HORIZON + 40 + Math.pow(r(), 0.8) * (H - HORIZON - 30), x = r() * W, h = 14 + (y - HORIZON) * 0.3 + r() * 14, lean = (r() - 0.5) * (10 + h * 0.4);
    s += `<path d="M${n1(x)} ${n1(y)} q${n1(lean * 0.3)} ${n1(-h * 0.55)} ${n1(lean)} ${n1(-h)}" stroke="${blades[Math.floor(r() * 4)]}" stroke-width="${n1(1.4 + (y - HORIZON) * 0.006)}" fill="none" stroke-linecap="round"/>`;
  }
  const colours = ['#e23b2e', '#f4b223', '#fff1d0', '#ee862d', '#8d5db3', '#e23b2e', '#f4b223'];
  const flowers = [];
  for (let k = 0; k < 150; k++) flowers.push({ x: r() * W, y: HORIZON + 50 + Math.pow(r(), 0.7) * (H - HORIZON - 40), c: colours[Math.floor(r() * colours.length)] });
  flowers.sort((a, b) => a.y - b.y); // far ones first, so near ones overlap them
  for (const f of flowers) {
    const sc = 0.35 + (f.y - HORIZON) / (H - HORIZON) * 1.3, h = 26 * sc + 8, rad = 5 * sc + 1.5;
    s += `<path d="M${n1(f.x)} ${n1(f.y)} l${n1((r() - 0.5) * 6)} -${n1(h)}" stroke="#2c6b3a" stroke-width="${n1(1 + sc * 0.8)}" fill="none"/>`;
    s += `<circle cx="${n1(f.x)}" cy="${n1(f.y - h)}" r="${n1(rad)}" fill="${f.c}" stroke="${INK}" stroke-width="${n1(0.8 + sc * 0.4)}"/><circle cx="${n1(f.x)}" cy="${n1(f.y - h)}" r="${n1(rad * 0.35)}" fill="${f.c === '#fff1d0' ? '#f4b223' : '#fff1d0'}"/>`;
  }
  // post with a lapwing, a bee, a butterfly, birds
  s += `<rect x="1010" y="${HORIZON + 70}" width="22" height="70" fill="#9c8a6a" stroke="${INK}" stroke-width="1.4"/>`;
  s += `<g transform="translate(1000 ${HORIZON + 8}) scale(0.62)"><path d="M70 126 L68 142 M80 126 L82 142" stroke="#a45a4a" stroke-width="3.5" stroke-linecap="round"/><path d="M24 62 C20 90 40 124 78 126 C104 127 122 108 128 88 L96 96 C70 100 46 86 40 62 Z" fill="#fbf6ee" stroke="${INK}" stroke-width="2"/><path d="M122 74 C108 52 70 44 44 60 C54 86 84 104 128 92 Z" fill="#1d4a3b" stroke="${INK}" stroke-width="2"/><circle cx="40" cy="48" r="20" fill="#fbf6ee" stroke="${INK}" stroke-width="2"/><path d="M22 44 C24 30 40 24 52 34 C46 42 38 44 22 44 Z" fill="#181f1c"/><path d="M38 30 C30 16 34 8 44 2 M42 30 C38 18 44 10 54 6" stroke="#181f1c" stroke-width="3.5" stroke-linecap="round" fill="none"/><circle cx="36" cy="46" r="3.2" fill="#181f1c"/><path d="M20 50 L6 54 L20 58 Z" fill="#2e2e2a"/></g>`;
  s += `<g transform="translate(700 ${HORIZON + 130})"><ellipse cx="0" cy="0" rx="14" ry="9" fill="#f4b223" stroke="${INK}" stroke-width="1.6"/><path d="M-4 -8 v16 M3 -8 v16" stroke="${INK}" stroke-width="3"/><ellipse cx="-4" cy="-13" rx="9" ry="6" fill="#e9f3ee" stroke="${INK}" stroke-width="1.2" transform="rotate(-25 -4 -13)"/></g>`;
  s += `<g transform="translate(900 ${HORIZON - 40})"><path d="M0 0 C-30 -34 -52 -6 -26 14 C-14 22 -4 12 0 0Z M0 0 C30 -34 52 -6 26 14 C14 22 4 12 0 0Z" fill="#f08a2c" stroke="${INK}" stroke-width="1.8"/><circle cx="-20" cy="-2" r="4" fill="#fff1d0"/><circle cx="20" cy="-2" r="4" fill="#fff1d0"/><path d="M0 -4 v18 M0 -4 l-6 -10 M0 -4 l6 -10" stroke="${INK}" stroke-width="2"/></g>`;
  for (const [x, y, k] of [[470, 110, 1], [530, 150, 0.8], [880, 80, 1.1], [560, 70, 0.7]]) s += `<path d="M${x - 16 * k} ${y} q${16 * k} -${14 * k} ${16 * k} ${2 * k} q${16 * k} -${16 * k} ${16 * k} -${2 * k}" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  return svg(s).replace(/%ID%/g, 'b');
}

let built = false;
function build() {
  if (built) return;
  built = true;
  $('#bio-without').innerHTML = without();
  $('#bio-with').innerHTML = withBio();
}

const setSplit = (fig, v) => fig.style.setProperty('--split', `${n1(v)}%`);

/** One compare slider: the layers, the line and the keyboard-and-pointer range input. */
function wire(fig, range) {
  const describe = () => range.setAttribute('aria-valuetext', t('bio.value', { n: Math.round(100 - range.value) }));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let done = reduced; // with reduced motion there is no sweep; it starts in the middle
  const move = (v) => { range.value = String(v); setSplit(fig, v); describe(); };
  range.addEventListener('input', () => { done = true; move(Number(range.value)); });
  move(reduced ? 50 : 100);
  // once: the picture on the right wipes in from the edge, as an invitation to drag
  const sweep = () => {
    if (done) return;
    done = true;
    const from = 100, to = 42, ms = 2200, t0 = performance.now();
    const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
    let cancelled = false;
    range.addEventListener('input', () => { cancelled = true; }, { once: true });
    const tick = (now) => {
      if (cancelled) return;
      const p = Math.min(1, (now - t0) / ms);
      move(from + (to - from) * ease(p));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  return { sweep, describe };
}

export function initBio() {
  const dairy = $('#bio-dairy'), field = $('#bio-fig');
  if (!dairy || !field) return;
  build();
  const slides = {
    dairy: { fig: dairy, ...wire(dairy, $('#bio-range-dairy')) },
    field: { fig: field, ...wire(field, $('#bio-range')) }
  };
  const show = (name) => {
    for (const [k, s] of Object.entries(slides)) s.fig.hidden = k !== name;
    $('#bio-facts').hidden = name !== 'dairy';
    $('#bio-note-field').hidden = name !== 'field';
    document.querySelectorAll('.bio-tab').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.slide === name)));
    if (name === 'field') requestAnimationFrame(() => slides.field.sweep());
  };
  document.querySelectorAll('.bio-tab').forEach((b) => b.addEventListener('click', () => show(b.dataset.slide)));
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    new IntersectionObserver((entries, obs) => { if (entries.some((e) => e.isIntersecting)) { obs.disconnect(); slides.dairy.sweep(); } }, { threshold: 0.3 }).observe(dairy);
  }
}

export const repaintBio = () => { document.querySelectorAll('.bio-range').forEach((r) => r.setAttribute('aria-valuetext', t('bio.value', { n: Math.round(100 - r.value) }))); };
