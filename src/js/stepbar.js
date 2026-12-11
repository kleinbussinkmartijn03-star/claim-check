// The five step bar: it appears under the top bar while the visitor is on the steps (from
// step 1 to the claim card), and marks the step they are on. Works without any animation.
import { $, $$ } from './util.js';

export function initStepBar() {
  const bar = $('.steps');
  const first = $('#scenarios');
  const last = $('#card');
  const banner = $('.banner');
  if (!bar || !first || !last || !banner) return;
  const links = $$('a[href^="#"]', bar).map((a) => ({ a, sec: $(a.getAttribute('href')) })).filter((x) => x.sec);
  let queued = false;
  const update = () => {
    queued = false;
    document.documentElement.style.setProperty('--banner-h', `${banner.offsetHeight}px`);
    const on = first.getBoundingClientRect().top < innerHeight * 0.6 && last.getBoundingClientRect().bottom > 160;
    bar.classList.toggle('is-on', on);
    const mid = innerHeight * 0.45;
    let current = null;
    for (const { a, sec } of links) {
      const r = sec.getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) current = a;
    }
    // between two steps (the "Do not say" band), keep the last one that was passed
    if (!current) for (const { a, sec } of links) if (sec.getBoundingClientRect().bottom <= mid) current = a;
    // a thin line under the bar shows how far along the five steps the visitor is
    bar.style.setProperty('--p', current ? (links.findIndex((x) => x.a === current) + 1) / links.length : 0);
    const at = links.findIndex((x) => x.a === current);
    links.forEach(({ a }, i) => {
      a.classList.toggle('is-done', at > -1 && i < at);
      a.classList.toggle('is-current', a === current);
      if (a === current) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    });
    const list = bar.querySelector('ol');
    if (current && bar.classList.contains('is-on') && list.scrollWidth > list.clientWidth) list.scrollLeft = current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();
}
