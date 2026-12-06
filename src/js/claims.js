// claims.html: "Test with real claims". One row per claim: what the tool flagged, the
// builder's coding, and whether they point the same way.
import { $, $$, el } from './util.js';
import { loadLocale, t, applyDom } from './i18n.js';
import { issueText } from './anatomy-view.js';
import { loadReal, compare, summary, pick, reasonFor } from './realclaims.js';

let rows = null;

/** The three points raised most often, with how many claims each. */
function common(list) {
  const n = new Map();
  for (const r of list) for (const text of new Set(r.res.issues.map(issueText))) n.set(text.split(/[.:?]/)[0], (n.get(text.split(/[.:?]/)[0]) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, 3);
}

function render(lang) {
  const out = $('#real-out');
  out.textContent = '';
  if (!rows) {
    out.append(el('p', { class: 'real-missing' }, t('real.missing')), el('p', {}, t('real.missingHelp')));
    return;
  }
  out.append(el('p', { class: 'real-summary', id: 'real-summary' }, t('real.summary', summary(rows))), el('p', { class: 'real-rule' }, t('real.rule')),
    el('p', { class: 'real-rule', id: 'real-common' }, `${t('real.common')} `, common(rows).map(([k, n]) => `${k} (${n})`).join(' · ')),
    el('ol', { class: 'real-list' }, rows.map((r) => el('li', { class: `real-row is-${r.verdict}` },
      el('h2', {}, t('real.claim', { n: r.n })),
      r.retailer ? el('p', { class: 'real-src' }, `${r.retailer} · ${r.source || ''}`) : null,
      el('p', { class: 'real-text', lang: r.lang === 'en' ? 'en' : 'nl' }, r.text),
      r.textKind === 'summary' ? el('p', { class: 'real-note' }, t('real.summaryNote')) : null,
      el('div', { class: 'real-cols' },
        el('div', {}, el('h3', {}, t('real.tool')),
          r.flagged ? el('ul', {}, r.res.issues.map((i) => el('li', {}, issueText(i)))) : el('p', {}, t('real.nothing'))),
        el('div', {}, el('h3', {}, t('real.coding')),
          el('p', { class: 'real-code' }, r.type ? `${r.type}${r.typeInfo ? `: ${pick(r.typeInfo.label, lang)}` : ''}` : t('real.noType')),
          el('p', {}, reasonFor(r, lang)))),
      el('p', { class: 'real-verdict' }, t(`real.${r.verdict}`))))));
}

async function setLang(l) {
  await loadLocale(l);
  document.documentElement.lang = l;
  document.title = t('real.pageTitle');
  history.replaceState(null, '', `#lang=${l}`);
  $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
  $('#real-back').setAttribute('href', `index.html#lang=${l}`);
  $('#real-expo').setAttribute('href', `expo.html#lang=${l}`);
  applyDom();
  render(l);
}

async function boot() {
  const m = /lang=(en|nl)/.exec(location.hash);
  const data = await loadReal();
  rows = data ? await compare(data) : null;
  $$('.lang button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  await setLang(m ? m[1] : ((navigator.language || '').toLowerCase().startsWith('nl') ? 'nl' : 'en'));
  document.documentElement.classList.add('is-ready');
}

boot().catch((e) => console.error(e));
