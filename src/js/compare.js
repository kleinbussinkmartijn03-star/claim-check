// Before and after: compare the issues of two versions of a claim. No score, only lists.
import { el } from './util.js';
import { t } from './i18n.js';
import { issueText } from './anatomy-view.js';

export function diffIssues(before, after) {
  const bKeys = new Set(before.issues.map((i) => i.key));
  const aKeys = new Set(after.issues.map((i) => i.key));
  return {
    fixed: before.issues.filter((i) => !aKeys.has(i.key)),
    open: after.issues.filter((i) => bKeys.has(i.key)),
    added: after.issues.filter((i) => !bKeys.has(i.key))
  };
}

function group(title, items, cls, emptyText) {
  const sec = el('div', { class: `pf-group pf-group--${cls}` }, el('h4', {}, title));
  if (!items.length) {
    if (emptyText) sec.append(el('p', { class: 'note' }, emptyText));
    return sec;
  }
  const ul = el('ul', { role: 'list' });
  for (const i of items) ul.append(el('li', { 'data-key': i.key }, issueText(i)));
  sec.append(ul);
  return sec;
}

export function renderPointsFixed(root, before, after) {
  root.textContent = '';
  const d = diffIssues(before, after);
  root.append(group(t('compare.fixedTitle'), d.fixed, 'fixed', t('compare.noneFixed')));
  if (d.added.length) root.append(group(t('compare.newTitle'), d.added, 'new'));
  root.append(group(t('compare.openTitle'), d.open, 'open', d.added.length ? '' : t('compare.noneOpen')));
  root.append(el('p', { class: 'note' }, t('compare.cannotVerify')));
  return d;
}
