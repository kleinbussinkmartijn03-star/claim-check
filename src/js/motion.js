// Motion layer (GSAP + ScrollTrigger + DrawSVG), all served from /vendor.
// RULES: motion only explains something. It never changes what the checks say, never shows
// a score, and it does nothing at all when the visitor prefers reduced motion.
// What moves, and why:
// - the story scene: a vague claim breaks apart and six parts snap into six slots (the idea of the page)
// - the orange underline under the one orange word draws once (the editor's pen)
// - a chip pops when the checker finds a part; a meadow flower opens when a question is looked at;
//   sparks when a point is fixed (feedback on what the visitor just did)
// Nothing loops, tilts, drifts or fades in for decoration. Native scrolling, no smooth-scroll library.
// It watches the page (MutationObserver) instead of reaching into the checking code,
// so the tool works exactly the same with or without it.
import { $, $$ } from './util.js';

const root = document.documentElement;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const inView = (el) => el.getBoundingClientRect().top < innerHeight * 0.85;

const src = (f) => new URL(`../../vendor/${f}`, import.meta.url).href;
const script = (f) => new Promise((ok, fail) => {
  const s = document.createElement('script');
  s.src = src(f);
  s.async = false; // keep order: plugins after core
  s.onload = ok;
  s.onerror = fail;
  document.head.append(s);
});

let vendor;
let storyTl = null;

/** Finish and unpin the scroll story, so the guided demo can use the same elements. */
export function stopStory() {
  const sec = document.getElementById('story');
  if (!storyTl || !sec) return;
  storyTl.scrollTrigger?.kill(true);
  storyTl.progress(1).kill();
  storyTl = null;
  window.gsap.set(sec.querySelectorAll('#story-weak, .sw, .piece, .slot-name, #story-strong, .chip, #story-flags li, .story-label--after, .story-honest'), { clearProps: 'all' });
}
/** Start downloading the motion files early (only called when motion is allowed). */
export function preload() {
  vendor ||= script('gsap.min.js').then(() => Promise.all(['ScrollTrigger.min.js', 'DrawSVGPlugin.min.js'].map(script)));
  return vendor;
}

export async function start() {
  try { await setupMotion(); } finally { root.classList.add('motion-ready'); } // tests wait for this
}

async function setupMotion() {
  if (reduced()) { root.classList.remove('motion-wait'); return; }
  try {
    await preload();
  } catch {
    root.classList.remove('motion-wait'); // files missing: the page simply stays still
    return;
  }
  const { gsap, ScrollTrigger, DrawSVGPlugin } = window;
  gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);
  gsap.defaults({ ease: 'power3.out', duration: 0.8 });

  const mm = gsap.matchMedia();
  // re-runs (and reverts cleanly) when reduced motion or the desktop breakpoint changes
  mm.add({ motion: '(prefers-reduced-motion: no-preference)', desktop: '(min-width: 960px)' }, (ctx) => {
    const { motion, desktop } = ctx.conditions;
    if (!motion) return undefined;
    root.classList.add('has-gsap');
    const off = [];
    intro(gsap);
    story(gsap, desktop);
    dont(gsap);
    navCurrent(ScrollTrigger);
    off.push(watchChips(gsap), watchFlowers(gsap), watchFixed(gsap));
    return () => { off.forEach((f) => f && f()); root.classList.remove('has-gsap'); };
  });
}

/* ---------- hero: the editor's pen underlines the one orange word, once ---------- */
function intro(gsap) {
  const waiting = root.classList.contains('motion-wait');
  root.classList.remove('motion-wait');
  if (!waiting) return; // the safety timeout already showed the page: do not replay
  gsap.from('.scribble path', { drawSVG: '0%', duration: 0.9, stagger: 0.2, ease: 'power2.inOut', delay: 0.25 });
}

/* ---------- story: "watch a claim fall apart".
   The vague sentence is struck through and its words come loose. Six paper pieces, each one
   part of a claim that holds up, fly out of it and snap into their labelled slots. Then the
   whole better sentence is shown. Desktop: pinned and scrubbed (the only pin on the page).
   Phones: plays once. Reduced motion: never runs, the final state is the page. ---------- */
function story(gsap, desktop) {
  const sec = $('#story');
  const stage = $('.story-stage');
  const weak = $('#story-weak');
  if (!sec || !stage || !weak || sec.classList.contains('is-demo')) return;
  const words = $$('#story-weak .sw');
  const pieces = $$('#story-slots .piece');
  const names = $$('#story-slots .slot-name');
  const chips = $$('#story-strong .chip');
  const rnd = gsap.utils.random;
  // each piece starts inside the vague sentence, spread along it, as if torn out of it
  const fromWeak = (axis) => (i, el) => {
    const a = weak.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    if (axis === 'x') return a.left + a.width * (0.12 + (0.76 * i) / Math.max(1, pieces.length - 1)) - (b.left + b.width / 2);
    return a.top + a.height / 2 - (b.top + b.height / 2);
  };
  const banner = () => $('.banner')?.offsetHeight || 0;
  // pin only when the whole scene fits on the screen; otherwise it plays once, like on phones
  const pin = desktop && sec.offsetHeight <= innerHeight - banner();
  if (!pin && inView(stage)) return;
  const tl = storyTl = gsap.timeline({
    defaults: { ease: 'power2.out', duration: 0.5 },
    scrollTrigger: pin
      ? { trigger: sec, start: () => `top ${banner()}px`, end: '+=1500', pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true }
      : { trigger: stage, start: 'top 75%', once: true }
  });
  tl.fromTo(weak, { '--strike': 0 }, { '--strike': 1, duration: 0.7, ease: 'none' })
    .to(words, {
      // loose, but each word stays readable and inside its column
      x: () => rnd(-8, 8), y: () => rnd(-3, 10), rotation: () => rnd(-6, 6), opacity: 0.72,
      duration: 0.7, stagger: 0.05, ease: 'power2.inOut'
    })
    .from('#story-flags li', { x: -16, opacity: 0, stagger: 0.18, duration: 0.4 }, '<0.2')
    .from('.story-label--after', { opacity: 0, duration: 0.3 })
    .from(pieces, {
      x: fromWeak('x'), y: fromWeak('y'), rotation: () => rnd(-28, 28), scale: 0.86, opacity: 0, '--lift': 1,
      duration: 0.75, stagger: 0.22, ease: 'back.out(1.6)', immediateRender: true
    }, '<')
    .from(names, { opacity: 0.25, duration: 0.3, stagger: 0.22 }, '<0.35')
    .from('#story-strong', { y: 16, opacity: 0, duration: 0.5 })
    .fromTo(chips, { '--lit': 0 }, { '--lit': 1, stagger: 0.12, duration: 0.3 }, '<0.1')
    .from('.story-honest', { opacity: 0, y: 10, duration: 0.4 });
  if (pin) tl.to({}, { duration: 0.5 }); // a short hold before the pin releases
}

/* ---------- "Do not say": each phrase is crossed out with a marker as it reaches the middle
   of the screen, like an editor striking it. Reduced motion: shown crossed out at once. ---------- */
function dont(gsap) {
  $$('#dns-list li').forEach((li) => {
    gsap.fromTo(li, { '--strike': 0 }, {
      '--strike': 1, ease: 'none',
      scrollTrigger: { trigger: li, start: 'top 82%', end: 'top 50%', scrub: 0.4 }
    });
  });
}

/* ---------- step nav shows where you are ---------- */
function navCurrent(ScrollTrigger) {
  $$('.steps a[href^="#"]').forEach((a) => {
    const sec = $(a.getAttribute('href'));
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 45%', end: 'bottom 45%',
      onToggle: (self) => {
        a.classList.toggle('is-current', self.isActive);
        if (self.isActive) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      }
    });
  });
}

/* ---------- live reactions to what the visitor does ---------- */
function watchChips(gsap) {
  const box = $('#anat-text');
  if (!box) return null;
  const mo = new MutationObserver(() => {
    const fresh = $$('#anat-text .chip.is-new');
    if (fresh.length) {
      gsap.from(fresh, { y: 14, scale: 0.6, opacity: 0, duration: 0.55, stagger: 0.05, ease: 'back.out(2.4)', clearProps: 'transform,opacity' });
    }
  });
  mo.observe(box, { childList: true, subtree: true });
  return () => mo.disconnect();
}

function watchFlowers(gsap) {
  const flowers = $$('#meadow .flower');
  const mo = new MutationObserver((muts) => {
    for (const m of muts) {
      const was = String(m.oldValue || '').includes('is-open');
      const now = m.target.classList.contains('is-open');
      if (now && !was) {
        const bloom = m.target.querySelector('.bloom');
        // animate CSS variables: the CSS keeps transform-box: fill-box, so the bloom turns on its own centre
        bloom.classList.add('is-anim');
        gsap.fromTo(bloom, { '--s': 0.2, '--r': -70 }, {
          '--s': 1, '--r': 0, duration: 1.5, ease: 'elastic.out(1, 0.4)',
          onComplete: () => bloom.classList.remove('is-anim')
        });
      }
    }
  });
  flowers.forEach((f) => mo.observe(f, { attributes: true, attributeFilter: ['class'], attributeOldValue: true }));
  return () => mo.disconnect();
}

function watchFixed(gsap) {
  const box = $('#points-fixed');
  if (!box) return null;
  let seen = $$('#points-fixed .pf-group--fixed li').length;
  const mo = new MutationObserver(() => {
    const items = $$('#points-fixed .pf-group--fixed li');
    if (items.length > seen) items.slice(seen).forEach((li) => sparks(gsap, li));
    seen = items.length;
  });
  mo.observe(box, { childList: true, subtree: true });
  return () => mo.disconnect();
}

function sparks(gsap, li) {
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const s = document.createElement('span');
    s.className = 'spark';
    li.append(s);
    gsap.set(s, { left: 15, top: '50%', yPercent: -50, rotation: (a * 180) / Math.PI + 90 });
    gsap.fromTo(s, { x: 0, y: 0, scaleY: 0.3, opacity: 1 }, {
      x: Math.cos(a) * 26, y: Math.sin(a) * 26, scaleY: 1, opacity: 0, duration: 0.7, ease: 'power3.out',
      onComplete: () => s.remove()
    });
  }
  gsap.from(li, { scale: 0.94, duration: 0.6, ease: 'elastic.out(1, 0.5)', clearProps: 'transform' });
}
