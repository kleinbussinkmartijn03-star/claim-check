// One optional, anonymous question. Off unless data/site.json "feedback" is true or the
// address has ?feedback=1. Nothing is written until the visitor agrees AND answers. There is
// no server: the count stays in this browser (localStorage) and is never sent.
import { $, el } from './util.js';
import { t } from './i18n.js';

export const KEY = 'claimcheck-feedback';
const OPTIONS = ['yes', 'no', 'unsure'];
let view = 'consent'; // consent | question | declined | counted

export const feedbackOn = (site) => site.feedback === true || new URLSearchParams(location.search).get('feedback') === '1';

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY)) || {};
    return Object.fromEntries(OPTIONS.map((k) => [k, Number.isInteger(v[k]) && v[k] > 0 ? v[k] : 0]));
  } catch { return null; }
}

function go(next, msg = '') {
  view = next;
  renderFeedback();
  $('#feedback-status').textContent = msg;
  $('#feedback-body button')?.focus({ preventScroll: true });
}

function answer(k) {
  try {
    const v = read() || { yes: 0, no: 0, unsure: 0 };
    v[k] += 1;
    localStorage.setItem(KEY, JSON.stringify(v));
    go('counted', t('feedback.thanks'));
  } catch { go('declined', t('feedback.failed')); }
}

const button = (id, label, onclick, ghost) => el('button', { type: 'button', class: `btn${ghost ? ' btn--ghost' : ''}`, id, onclick }, label);

export function renderFeedback() {
  const body = $('#feedback-body');
  if (!body || $('#feedback').hidden) return;
  body.textContent = '';
  if (view === 'consent') {
    body.append(el('p', { class: 'fb-consent' }, t('feedback.consent')),
      el('p', { class: 'fb-row' }, button('fb-agree', t('feedback.agree'), () => go('question')),
        button('fb-decline', t('feedback.decline'), () => go('declined', t('feedback.declined')), true)));
  } else if (view === 'question') {
    body.append(el('p', { class: 'fb-q', id: 'fb-q' }, t('feedback.q')),
      el('div', { class: 'fb-row', role: 'group', 'aria-labelledby': 'fb-q' }, OPTIONS.map((k) => button(`fb-${k}`, t(`feedback.${k}`), () => answer(k), true))));
  } else {
    const v = view === 'counted' ? read() : null;
    if (v) body.append(el('p', { class: 'fb-tally' }, t('feedback.tally', v)));
    body.append(el('p', { class: 'fb-row' }, button('fb-next', t('feedback.nextVisitor'), () => go('consent'), true),
      v ? button('fb-clear', t('feedback.clear'), () => { localStorage.removeItem(KEY); go('consent', t('feedback.cleared')); }, true) : null));
  }
}
