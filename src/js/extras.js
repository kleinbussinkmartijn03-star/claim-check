// Scenario cards, the A4 flyer and the claim timeline.
import { el, $, icon } from './util.js';

const SC_ICON = { 'menu-cheese': 'utensils', 'salad-bar': 'salad', 'counter-coffee': 'coffee' };
import { t, lang } from './i18n.js';
import { today } from './card.js';

/* ---------- situations: a ruled list, one row each, "add my own" as the last row ---------- */
export function renderScenarios(root, scenarios, onUse, onOwn) {
  root.textContent = '';
  scenarios.forEach((sc, i) => {
    const loc = sc[lang()] || sc.en;
    root.append(el('article', { class: 'sc', 'data-scenario': sc.id },
      el('span', { class: 'sc-n', 'aria-hidden': 'true' }, icon(SC_ICON[sc.id] || 'sprout')),
      el('div', { class: 'sc-body' },
        el('h3', {}, loc.title),
        el('p', {}, loc.situation)),
      el('span', { class: 'sc-unit' }, t(`units.${sc.unit}.per`)),
      el('button', { type: 'button', class: 'btn', onclick: () => onUse(sc), 'aria-label': `${t('scenarios.use')}: ${loc.title}` }, t('scenarios.use'))));
  });
  root.append(el('article', { class: 'sc sc--own' },
    el('span', { class: 'sc-n', 'aria-hidden': 'true' }, icon('pencil-line')),
    el('div', { class: 'sc-body' },
      el('h3', {}, t('scenarios.own')),
      el('p', {}, t('scenarios.ownText'))),
    el('span', { class: 'sc-unit sc-unit--empty', 'aria-hidden': 'true' }),
    el('button', { type: 'button', class: 'btn btn--ghost', 'data-own': '', onclick: onOwn }, t('scenarios.own'))));
}

/* ---------- timeline ---------- */
const DAY = 86400000;
const toDate = (s) => new Date(s + 'T12:00:00');
function rel(dateStr) {
  const days = Math.round((toDate(dateStr) - toDate(today())) / DAY);
  const rtf = new Intl.RelativeTimeFormat(lang() === 'nl' ? 'nl' : 'en', { numeric: 'auto' });
  const a = Math.abs(days);
  if (a < 45) return rtf.format(days, 'day');
  if (a < 540) return rtf.format(Math.round(days / 30.4), 'month');
  return rtf.format(Math.round(days / 365), 'year');
}
const fmt = (d) => toDate(d).toLocaleDateString(lang() === 'nl' ? 'nl-NL' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function renderTimeline(root, last, review) {
  root.textContent = '';
  root.append(el('h3', {}, t('timeline.title')));
  const now = today();
  if (!last || !review) {
    root.append(el('p', { class: 'note' }, t('timeline.empty')));
    return;
  }
  const msgs = [t('timeline.lastAgo', { ago: rel(last) })];
  let state = 'ok';
  if (review < last) { msgs.push(t('timeline.order')); state = 'order'; }
  else if (review < now) { msgs.push(t('timeline.passed', { ago: rel(review) })); state = 'late'; }
  else if ((toDate(review) - toDate(now)) / DAY <= 30) { msgs.push(t('timeline.soon', { in: rel(review) })); state = 'soon'; }
  else msgs.push(t('timeline.ok', { in: rel(review) }));

  const pts = [['last', last], ['today', now], ['review', review]];
  const times = pts.map(([, d]) => toDate(d).getTime());
  const min = Math.min(...times);
  const max = Math.max(...times);
  const pos = (d) => (max === min ? 50 : ((toDate(d).getTime() - min) / (max - min)) * 100);
  const track = el('div', { class: 'tl-track', 'aria-hidden': 'true' }, el('div', { class: 'tl-line' }));
  const span = el('div', { class: `tl-span${state === 'late' ? ' is-late' : ''}` });
  span.style.setProperty('--a', `${Math.min(pos(last), pos(review))}%`);
  span.style.setProperty('--b', `${Math.max(pos(last), pos(review))}%`);
  track.append(span);
  for (const [key, d] of pts) {
    const x = pos(d);
    const p = el('div', { class: `tl-pt tl-pt--${key}${key === 'review' && state === 'late' ? ' is-late' : ''}${x < 12 ? ' edge-l' : ''}${x > 88 ? ' edge-r' : ''}` },
      el('b', {}, t(`timeline.${key}`)), el('span', {}, fmt(d)));
    p.style.setProperty('--x', `${x}%`);
    track.append(p);
  }
  root.append(track);
  root.append(el('p', { class: `tl-msg${state === 'late' || state === 'order' ? ' warn' : ''}`, 'data-state': state }, msgs.join(' ')));
}

/* ---------- flyer ---------- */
const CHECK = 'M4 12.5l5 5L20 6.5';
function pill(text) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', CHECK);
  s.append(p);
  return el('div', { class: 'fl-pill' }, s, text);
}

function meadowClone() {
  const src = $('#meadow');
  if (!src) return null;
  const c = src.cloneNode(true);
  c.removeAttribute('id');
  c.setAttribute('class', 'fl-meadow');
  c.setAttribute('aria-hidden', 'true');
  c.removeAttribute('aria-labelledby');
  c.querySelectorAll('title').forEach((n) => n.remove());
  c.querySelectorAll('[id]').forEach((n) => { n.id = `fl-${n.id}`; });
  c.querySelectorAll('[data-flower]').forEach((n) => { delete n.dataset.flower; });
  c.querySelectorAll('use').forEach((u) => { const h = u.getAttribute('href'); if (h) u.setAttribute('href', h.replace('#', '#fl-')); });
  return c;
}

export function renderFlyer(root, { state, analysis, built, demoMode, questions }) {
  root.textContent = '';
  const p = analysis.parts;
  const shown = state.improved !== null && state.improved.trim() ? state.improved : state.claim;
  const fact = state.b.amount.trim() && state.b.purpose.trim() ? built.fact : (shown.split(/(?<=[.!?])\s/)[0] || '');
  const checker = state.b.checker.trim() || (p.checker.found && !p.checker.self ? p.checker.text : '');
  const where = state.b.where.trim() || (p.where.found ? p.where.text : '') || state.k.link.trim();
  const limit = state.b.limit.trim() || (p.limit.found ? p.limit.text : '');
  const missing = t('flyer.missing');
  // always marked, whatever the settings: this is a prototype's example, not a real sheet
  const fict = el('p', { class: 'fl-fict' }, t('flyer.fictional'));

  const front = el('section', { class: 'fl-page' },
    fict,
    el('p', { class: 'fl-kicker' }, t('flyer.label')),
    el('p', { class: 'fl-fact' }, fact || missing),
    pill(t('flyer.whoChecks')),
    el('p', { class: 'fl-checker' }, checker || missing),
    // with no place to look, the printed placeholder stays: "Read the report: [link]"
    el('p', { class: 'fl-where' }, `${t('flyer.report')} ${where || t('flyer.reportPh')}`, /\.example\b/.test(where) ? ` ${t('anatomy.fictionalAddr')}` : ''),
    el('p', { class: 'fl-limit-t' }, t('flyer.limitTitle')),
    el('p', { class: 'fl-limit' }, limit || missing),
    el('p', { class: 'fl-try' }, t('flyer.qrLine')));
  const m = meadowClone();
  if (m) front.append(m);

  const back = el('section', { class: 'fl-page fl-page--back' },
    fict.cloneNode(true),
    el('p', { class: 'fl-kicker fl-kicker--back' }, t('flyer.backKicker')),
    el('h2', { class: 'fl-h' }, t('flyer.backTitle')),
    el('ol', { class: 'fl-qs' }, questions.map((q, i) => el('li', {}, el('span', { class: 'fl-badge' }, String(i + 1)), t(`q.${q.id}.q`)))),
    el('div', { class: 'fl-dns' }, el('h3', {}, t('dns.title')), el('ul', {}, t('dns.items').map((x) => el('li', {}, x)))),
    el('h3', { class: 'fl-staff-t' }, t('flyer.staff')),
    el('p', { class: 'fl-staff' }, `\u201c${built.staff}\u201d`),
    el('p', { class: 'fl-staff' }, `${t('flyer.onMenu')} \u201c${built.menu}\u201d`),
    el('div', { class: 'fl-qr' }, el('img', { src: 'assets/qr.svg', alt: '', width: '410', height: '410' }), el('p', {}, t('flyer.scan'))),
    el('div', { class: 'fl-art' }),
    el('p', { class: 'fl-foot' }, demoMode ? `${t('flyer.footer')} ` : '', t('flyer.notVerified')));
  root.append(front, back);
}
