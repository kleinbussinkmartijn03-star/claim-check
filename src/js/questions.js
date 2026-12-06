// The six questions (plus extra ones per claim type) and the "points to fix" list.
import { el, $ } from './util.js';
import { t, tn } from './i18n.js';
import { issueText } from './anatomy-view.js';

const VALUES = ['yes', 'no', 'unsure'];

export function questionList(qdata, claimType) {
  const extra = (qdata.claimTypes[claimType] || {}).extra || [];
  return [...qdata.core, ...extra.map((id) => ({ id, extra: true }))];
}

/** Build the question list. onAnswer(id, value) is called when the user picks an answer. */
export function renderQuestions(root, list, answers, onAnswer) {
  root.textContent = '';
  let extraShown = false;
  list.forEach((q, i) => {
    if (q.extra && !extraShown) {
      root.append(el('h3', { class: 'extra-title' }, t('questions.extraTitle')));
      extraShown = true;
    }
    const n = i + 1;
    const legendId = `q-${q.id}-legend`;
    const fs = el('fieldset', { class: 'q', id: `q-${q.id}`, 'data-q': q.id });
    const legend = el('legend', { id: legendId, class: 'q-legend' },
      el('span', { class: 'badge', 'aria-hidden': 'true' }, String(n)),
      el('span', { class: 'visually-hidden' }, `${n}. `),
      el('span', { class: 'q-text' }, t(`q.${q.id}.q`)));
    fs.append(legend);
    const seg = el('div', { class: 'seg' });
    for (const v of VALUES) {
      const id = `a-${q.id}-${v}`;
      const input = el('input', { type: 'radio', name: `a-${q.id}`, id, value: v });
      input.checked = answers[q.id] === v;
      input.addEventListener('change', () => onAnswer(q.id, v));
      seg.append(el('span', { class: 'seg-item' }, input, el('label', { for: id }, t(`questions.${v}`))));
    }
    const body = el('div', { class: 'q-body' }, seg);
    body.append(el('div', { class: 'suggest', 'data-suggest': q.suggest || '' }));
    const det = el('details', { class: 'why' },
      el('summary', {}, t('questions.why')),
      el('p', {}, t(`q.${q.id}.why`)),
      el('p', { class: 'why-tip' }, el('strong', {}, t('questions.tip')), ' ', t(`q.${q.id}.tip`)));
    body.append(det);
    fs.append(body);
    root.append(fs);
  });
}

/** Show "Suggested from your claim: …" lines. The user must still choose. */
export function renderSuggestions(root, list, suggestions, answers, onUse) {
  for (const q of list) {
    const box = $(`#q-${q.id} .suggest`, root);
    if (!box) continue;
    box.textContent = '';
    const v = q.suggest ? suggestions[q.suggest] : null;
    if (!v) continue;
    const btn = el('button', { type: 'button', class: 'btn btn--small btn--ghost', 'data-use': q.id }, t('questions.use'));
    btn.addEventListener('click', () => onUse(q.id, v));
    box.append(
      el('span', { class: 'suggest-label' }, t('questions.suggested'), ' '),
      el('span', { class: 'suggest-text' }, t(`sug.${q.suggest}.${v}`)),
      ' '
    );
    if (answers[q.id] !== v) box.append(btn);
  }
}

/** The "Points to fix" box under the questions. */
export function renderResults(root, list, answers, analysis) {
  root.textContent = '';
  const open = list.filter((q) => !answers[q.id]).length;
  const fixes = list
    .map((q, i) => ({ q, n: i + 1, a: answers[q.id] }))
    .filter((x) => x.a === 'no' || x.a === 'unsure');
  const flags = analysis ? analysis.flags : [];

  if (open === list.length && !flags.length) {
    root.append(el('p', {}, t('results.empty')));
    return;
  }
  root.append(el('h3', { class: 'result-title' }, tn('results.count', fixes.length)));
  if (open > 0) root.append(el('p', { class: 'note' }, tn('results.open', open)));
  if (fixes.length) {
    const ul = el('ul', { class: 'fixes', role: 'list' });
    for (const f of fixes) {
      ul.append(el('li', {},
        el('span', { class: 'n', 'aria-hidden': 'true' }, String(f.n)),
        el('div', {}, el('strong', {}, t(`q.${f.q.id}.q`)), el('span', {}, t(`q.${f.q.id}.tip`)))));
    }
    root.append(ul);
  }
  if (flags.length) {
    root.append(el('h4', { class: 'notes-title' }, t('results.wordingTitle')));
    const ul = el('ul', { class: 'warn-list', role: 'list' });
    for (const f of flags) ul.append(el('li', { class: `warn warn--${f.type}` }, issueText({ kind: 'flag', ...f })));
    root.append(ul);
  }
  const issuesLeft = analysis ? analysis.issues.length : 0;
  if (open === 0 && fixes.length === 0 && issuesLeft === 0) {
    root.append(el('p', { class: 'done', 'data-done': '' }, t('results.done')));
  }
  root.append(el('p', { class: 'note' }, t('results.note')));
}
