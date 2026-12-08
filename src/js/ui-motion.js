// Interaction motion with Motion (motion.dev, MIT), served from /vendor. It only answers what
// the visitor does: new result lines settle in, a tab panel slides in, the Copy button confirms.
// Two scroll effects: the hero flyer drifts and the Do-not-say ribbon slides as the page moves on. Nothing runs when the
// visitor prefers reduced motion, and the page works the same without this file.
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

function loadMotion() {
  if (window.Motion) return Promise.resolve(window.Motion);
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = new URL('../../vendor/motion.min.js', import.meta.url).href;
    s.onload = () => ok(window.Motion);
    s.onerror = fail;
    document.head.append(s);
  });
}

export async function start() {
  if (reduce.matches) return;
  const { animate, scroll, stagger } = await loadMotion();
  const soft = { type: 'spring', stiffness: 260, damping: 26 };

  const flyer = document.querySelector('.flyer-obj');
  const hero = document.querySelector('.hero');
  if (flyer && hero) scroll(animate(flyer, { y: [0, -70], rotate: [0, -2.5] }, { ease: 'linear' }), { target: hero, offset: ['start start', 'end start'] });

  // the Do-not-say ribbon slides sideways while you scroll past it (it never moves on its own)
  const ribbon = document.querySelector('.ribbon');
  if (ribbon) scroll(animate('#ribbon-track', { x: ['0%', '-30%'] }, { ease: 'linear' }), { target: ribbon, offset: ['start end', 'end start'] });

  // result lines: only lines that are new since the last change move, so typing stays calm
  const seen = new WeakMap();
  const lists = document.querySelectorAll('#r-check, #r-missing, #r-improve');
  new MutationObserver(() => {
    const fresh = [];
    lists.forEach((ul) => {
      const before = seen.get(ul) || new Set();
      const now = new Set();
      ul.querySelectorAll('li').forEach((li) => { now.add(li.textContent); if (!before.has(li.textContent)) fresh.push(li); });
      seen.set(ul, now);
    });
    if (fresh.length && fresh.length < 12) animate(fresh, { opacity: [0, 1], x: [-8, 0] }, { ...soft, delay: stagger(0.04) });
  }).observe(document.getElementById('r-cols'), { childList: true, subtree: true });

  // a tab panel that opens slides in a little
  new MutationObserver((records) => {
    for (const r of records) if (!r.target.hidden) animate(r.target, { opacity: [0, 1], y: [10, 0] }, soft);
  }).observe(document.getElementById('out-tabs'), { attributes: true, attributeFilter: ['hidden'], subtree: true });

  // the Copy button gives a small press when it says Copied
  new MutationObserver((records) => {
    for (const r of records) if (r.target.classList.contains('is-copied') && !r.oldValue?.includes('is-copied')) animate(r.target, { scale: [0.92, 1] }, { type: 'spring', stiffness: 500, damping: 18 });
  }).observe(document.getElementById('main'), { attributes: true, attributeFilter: ['class'], attributeOldValue: true, subtree: true });
}
