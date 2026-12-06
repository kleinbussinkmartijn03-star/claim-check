// Living meadow. It reacts to PROGRESS IN THE PROCESS (questions looked at, points fixed
// in the new version). It never reacts to how good the claim is, and it is not a score.
import { $, $$ } from './util.js';
import { t, tn } from './i18n.js';

export function updateMeadow({ answered, total, fixed }) {
  const qFlowers = $$('#meadow .flower[data-flower^="q"]');
  const fFlowers = $$('#meadow .flower[data-flower^="f"]');
  // spread the question flowers over the questions, so 6 flowers also work for 7 questions
  const openQ = total ? Math.round((answered / total) * qFlowers.length) : 0;
  qFlowers.forEach((f, i) => f.classList.toggle('is-open', i < openQ));
  fFlowers.forEach((f, i) => f.classList.toggle('is-open', i < fixed));

  const parts = [];
  if (answered > 0) parts.push(t('meadow.progress', { n: answered, total }));
  if (fixed > 0) parts.push(tn('meadow.fixed', fixed));
  const cap = $('#meadow-progress');
  if (cap) cap.textContent = parts.join(' ');
}
