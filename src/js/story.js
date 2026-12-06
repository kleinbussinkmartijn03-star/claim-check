// "Watch a claim fall apart": the same fictional promise written twice. Rendered in its
// final, readable state; motion.js only animates it in. Text lives in locales (story.*).
// - #story-weak: the vague sentence, one span per word (so it can break apart)
// - #story-slots: six labelled slots, each holding a paper piece with one part
// - #story-strong: the better sentence, with the six parts marked
import { $, el } from './util.js';
import { t } from './i18n.js';

const ORDER = ['amount', 'unit', 'purpose', 'checker', 'frequency', 'limit'];

export function fillStory() {
  const weak = $('#story-weak');
  const flags = $('#story-flags');
  const slots = $('#story-slots');
  const strong = $('#story-strong');
  if (!weak || !flags || !strong) return;

  weak.textContent = '';
  t('story.weak').split(/\s+/).forEach((w, i) => {
    if (i) weak.append(' ');
    weak.append(el('span', { class: 'sw' }, w));
  });

  flags.textContent = '';
  for (const f of t('story.flags')) flags.append(el('li', {}, f));

  const parts = {};
  strong.textContent = '';
  for (const [text, part] of t('story.strong')) {
    if (!part) { strong.append(text); continue; }
    parts[part] = text;
    strong.append(el('span', { class: `chip chip--${part}` }, text));
  }

  if (!slots) return;
  slots.textContent = '';
  ORDER.forEach((part, i) => {
    slots.append(el('li', { class: `slot-box slot-box--${part}` },
      el('span', { class: 'slot-name' }, el('b', {}, String(i + 1).padStart(2, '0')), ' ', t(`parts.${part}.label`)),
      // the label sits above the slot, outside it, so a piece never covers it
      el('span', { class: 'slot-well' }, el('span', { class: `piece piece--${part}` }, parts[part] || ''))));
  });
}
