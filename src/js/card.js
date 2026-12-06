// Claim card: register record, JSON / CSV export and the print-ready A4 card.
import { el } from './util.js';
import { t, lang } from './i18n.js';
import { PARTS } from './anatomy.js';
import { issueText } from './anatomy-view.js';

export function today() {
  const d = new Date();
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export const reviewPassed = (review, now = today()) => Boolean(review) && review < now;

/** One row for a simple claim register. */
export function record(state, analysis, built, demoMode) {
  const shown = state.improved !== null && state.improved.trim() ? state.improved : state.claim;
  return {
    fictional_example: demoMode ? 'yes' : 'no',
    language: state.lang,
    claim_type: state.claimType,
    claim: shown,
    claim_first_version: state.claim,
    amount: state.b.amount,
    unit: state.b.unit,
    product: state.b.product,
    purpose: state.b.purpose,
    checker: state.b.checker,
    where_to_look: state.b.where,
    frequency: state.b.freq,
    limit: state.b.limit,
    staff_sentence: built.staff,
    menu_line: built.menu,
    claim_owner: state.k.owner,
    evidence_last_checked: state.k.last,
    next_review: state.k.review,
    supplier_contact: state.k.supplier,
    evidence_link: state.k.link,
    points_to_fix: analysis.issues.map(issueText).join(' | '),
    exported: today(),
    verified_by_this_tool: 'no'
  };
}

export function toJSON(rec) {
  return JSON.stringify({ note: t('print.disclaimer'), claims: [rec] }, null, 2);
}

/** CSV with a BOM so Excel opens accents correctly. Formula-looking cells are neutralised. */
export function toCSV(rec) {
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const keys = Object.keys(rec);
  return '﻿' + keys.join(',') + '\r\n' + keys.map((k) => cell(rec[k])).join(',') + '\r\n';
}

/** Fill the hidden print card (shown only by the print stylesheet). */
export function renderPrintCard(root, state, analysis, built, demoMode) {
  root.textContent = '';
  const shown = state.improved !== null && state.improved.trim() ? state.improved : state.claim;
  const row = (label, value) => (value ? el('div', { class: 'pc-row' }, el('dt', {}, label), el('dd', {}, value)) : null);
  const fmtDate = (d) => {
    if (!d) return '';
    try { return new Date(d + 'T12:00:00').toLocaleDateString(lang() === 'nl' ? 'nl-NL' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return d; }
  };

  root.append(el('p', { class: 'pc-fict' }, t('print.fictional'))); // on every printout
  root.append(el('h1', { class: 'pc-title' }, t('print.title')));
  root.append(el('h2', {}, t('print.claim')));
  root.append(el('p', { class: 'pc-claim' }, shown || '—'));
  if (shown !== state.claim && state.claim) {
    root.append(el('p', { class: 'pc-small' }, `${t('print.original')}: `, state.claim));
  }

  const parts = el('dl', { class: 'pc-parts' });
  for (const p of PARTS) {
    const info = analysis.parts[p];
    parts.append(el('div', { class: `pc-row pc-${info.found ? 'found' : 'missing'}` },
      el('dt', {}, t(`parts.${p}.label`)),
      el('dd', {}, info.found ? info.text : `— ${t('anatomy.missing')}`)));
  }
  root.append(el('h2', {}, t('print.parts')), parts);

  root.append(el('h2', {}, t('print.staff')), el('p', {}, built.staff));
  root.append(el('h2', {}, t('print.menu')), el('p', { class: 'pc-menu' }, built.menu));
  if (built.limit) root.append(el('h2', {}, t('print.ifAsked')), el('p', {}, built.limit));

  root.append(el('h2', {}, t('print.points')));
  if (analysis.issues.length) {
    const ul = el('ul', {});
    for (const i of analysis.issues) ul.append(el('li', {}, issueText(i)));
    root.append(ul);
  } else root.append(el('p', {}, t('print.nonePoints')));

  const reg = el('dl', { class: 'pc-register' },
    row(t('card.owner'), state.k.owner),
    row(t('card.last'), fmtDate(state.k.last)),
    row(t('card.review'), fmtDate(state.k.review)),
    row(t('card.supplier'), state.k.supplier),
    row(t('card.link'), state.k.link));
  root.append(el('h2', {}, t('print.register')), reg);
  if (reviewPassed(state.k.review)) root.append(el('p', { class: 'pc-warn' }, t('card.reviewPassed')));
  root.append(el('p', { class: 'pc-disclaimer' }, t('print.disclaimer'), ' ', t('print.generated', { date: fmtDate(today()) })));
}
