// The guided demo: "good for nature" with all six parts failing, then rebuilt one part at a
// time into the flyer's claim, inside the story band. About 30 seconds. Replayable.
// With reduced motion nothing moves by itself: the visitor presses "Next step".
// It only shows and hides what the story already contains. It checks nothing and stores nothing.
import { $, $$ } from './util.js';
import { t } from './i18n.js';
import { stopStory } from './motion.js';

const ORDER = ['amount', 'unit', 'purpose', 'checker', 'frequency', 'limit'];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// step 0: weak sentence, six failures. Steps 1-6: one part each. Step 7: the whole sentence.
const LAST = ORDER.length + 1;
const WAIT = [5000, 3400, 3400, 3400, 3400, 3400, 3400]; // ms before the next step (25.4 s + the last read)
let step = -1;
let timer = null;

const sec = () => $('#story');

function show(el) {
  el?.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
}

function paint(follow = true) {
  const story = sec();
  const note = t('demo.notFound');
  ORDER.forEach((part, i) => {
    const slot = $(`.slot-box--${part}`);
    const filled = step > i;
    slot.classList.toggle('is-filled', filled);
    $('.slot-well', slot).dataset.note = note;
    $(`#story-strong .chip--${part}`)?.classList.toggle('is-filled', filled);
  });
  story.classList.toggle('is-done', step >= LAST);
  const status = $('#demo-status');
  if (step === 0) status.textContent = t('demo.start');
  else if (step >= LAST) status.textContent = t('demo.done');
  else status.textContent = t('demo.part', { part: t(`parts.${ORDER[step - 1]}.label`) });
  const small = innerWidth < 960;
  if (follow && small) show(step === 0 ? $('#story-weak') : step >= LAST ? $('#story-strong') : $(`.slot-box--${ORDER[step - 1]}`));
  $('#demo-next').hidden = !(reduced() && step < LAST);
  $('#demo-stop').hidden = step >= LAST;
  if (step >= LAST) $('#demo-play').textContent = t('demo.replay');
}

function schedule() {
  clearTimeout(timer);
  if (reduced() || step >= LAST) return;
  timer = setTimeout(() => { step += 1; paint(); schedule(); }, WAIT[step]);
}

export function playDemo() {
  clearTimeout(timer);
  stopStory(); // the scroll animation and the demo must not move the same pieces
  step = 0;
  sec().classList.add('is-demo');
  const banner = $('.banner')?.offsetHeight || 0;
  scrollTo({ top: sec().getBoundingClientRect().top + scrollY - banner, behavior: 'auto' });
  paint(false);
  schedule();
}

function stop() {
  clearTimeout(timer);
  step = -1;
  sec().classList.remove('is-demo', 'is-done');
  $$('#story .is-filled').forEach((n) => n.classList.remove('is-filled'));
  $('#demo-status').textContent = '';
  $('#demo-next').hidden = true;
  $('#demo-stop').hidden = true;
  $('#demo-play').textContent = t('demo.play');
  $('#demo-play').focus({ preventScroll: true });
}

export function initDemo() {
  $('#demo-play').addEventListener('click', playDemo);
  $('#demo-hero').addEventListener('click', () => { playDemo(); $('#demo-play').focus({ preventScroll: true }); });
  $('#demo-stop').addEventListener('click', stop);
  $('#demo-next').addEventListener('click', () => {
    step = Math.min(LAST, step + 1);
    paint();
    if (step >= LAST) $('#demo-play').focus({ preventScroll: true });
  });
}

/** The story is rebuilt when the language changes: put the demo's marks back. */
export function repaintDemo() {
  if (step >= 0) paint(false);
}
