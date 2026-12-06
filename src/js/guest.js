// Guest's eye view: shows the claim as a label, menu line or counter display, and
// simulates what a hurried reader sees in 5 seconds (large and bold text first).
// It is a simulation of reading order, NOT a prediction of trust.
import { el } from './util.js';
import { t } from './i18n.js';
import { PARTS } from './anatomy.js';
import { sceneSvg, placeOnProduct } from './products.js';

/** Split the claim into a large headline and small print. */
export function layout(text) {
  const clean = text.trim();
  if (!clean) return { head: [0, 0], rest: [0, 0] };
  const offset = text.indexOf(clean);
  const m = /[.!?](\s|$)/.exec(clean);
  let end = m ? m.index + 1 : clean.length;
  const words = clean.slice(0, end).split(/\s+/);
  if (words.length > 16) {
    const comma = clean.slice(0, end).search(/,\s/);
    const commaWords = comma > 0 ? clean.slice(0, comma).split(/\s+/).length : 0;
    if (commaWords >= 5 && commaWords <= 16) end = comma + 1;
    else end = clean.split(/\s+/).slice(0, 12).join(' ').length;
  }
  return { head: [offset, offset + end], rest: [offset + end, offset + clean.length] };
}

/** Which parts land in the headline or in bold, and which stay in the small print. */
export function readingOrder(res, type) {
  const { head } = layout(res.text);
  const bold = res.spans.filter((s) => (s.part === 'amount' || s.part === 'unit') && s.start >= head[1]);
  const inHead = (s) => s.start < head[1];
  const noticed = [];
  const missed = [];
  for (const part of PARTS) {
    if (!res.parts[part].found) continue;
    const spans = res.spans.filter((s) => s.part === part && !s.sub);
    if (!spans.length) continue;
    const seen = spans.some(inHead) || spans.some((s) => bold.includes(s));
    (seen ? noticed : missed).push({ part, text: res.parts[part].text, required: type.parts.includes(part) });
  }
  return { noticed, missed, bold, head };
}

function textWithBold(text, from, to, bold) {
  const frag = document.createDocumentFragment();
  let pos = from;
  for (const b of bold.filter((s) => s.start >= from && s.end <= to)) {
    if (b.start > pos) frag.append(el('span', { class: 'm-rest' }, text.slice(pos, b.start)));
    frag.append(el('span', { class: 'm-bold' }, text.slice(b.start, b.end)));
    pos = b.end;
  }
  if (pos < to) frag.append(el('span', { class: 'm-rest' }, text.slice(pos, to)));
  return frag;
}

export function renderMock(stage, res, format, type) {
  stage.textContent = '';
  stage.classList.remove('is-reading');
  stage.append(el('span', { class: 'stage-tag' }, t('guest.mockLabel'), ' · ', t(`guest.formats.${format}`)));
  if (!res.text.trim()) {
    stage.append(el('p', { class: 'note' }, t('guest.empty')));
    return null;
  }
  const order = readingOrder(res, type);
  const mock = el('div', { class: `mock mock--${format}`, 'aria-hidden': 'true' });
  if (format === 'menu') mock.append(el('span', { class: 'm-dish' }, t('guest.menuDish')));
  if (format === 'counter') mock.append(el('span', { class: 'm-ctitle' }, t('guest.counterTitle')));
  // reading order, drawn in the margin like an editor's numbers: 1 = read first, 2 = small print
  mock.append(el('span', { class: 'ro' }, '1'), el('span', { class: 'm-big' }, res.text.slice(order.head[0], order.head[1]).trim()));
  const rest = el('span', { class: 'm-small' });
  rest.append(textWithBold(res.text, order.head[1], res.text.length, order.bold));
  if (rest.textContent.trim()) mock.append(el('span', { class: 'ro ro--2' }, '2'), rest);
  stage.dataset.format = format;
  const scene = el('div', { class: `scene scene--${format}`, 'aria-hidden': 'true' });
  scene.innerHTML = sceneSvg(format); // our own drawing, never visitor text
  stage.append(scene, mock, el('span', { class: 'stage-timer', 'aria-hidden': 'true' }));
  placeOnProduct(stage, mock, format);
  if (!stage._placed) { stage._placed = true; matchMedia('(max-width: 600px)').addEventListener('change', () => { const m = stage.querySelector('.mock'); if (m) placeOnProduct(stage, m, stage.dataset.format); }); }
  stage.append(el('p', { class: 'ro-key' }, el('span', { class: 'ro' }, '1'), ' ', t('guest.ro1'), ' ', el('span', { class: 'ro ro--2' }, '2'), ' ', t('guest.ro2')));
  return order;
}

export function renderOrder(out, order) {
  out.textContent = '';
  if (!order) return;
  const list = (items) => el('ul', {}, items.map((i) => el('li', {}, el('strong', {}, t(`parts.${i.part}.label`)), ': ', i.text)));
  out.append(el('div', {}, el('h4', {}, t('guest.noticed')), order.noticed.length ? list(order.noticed) : el('p', { class: 'note' }, '—')));
  const box = el('div', {}, el('h4', {}, t('guest.missed')));
  if (order.missed.length) {
    box.append(list(order.missed));
    if (order.missed.some((m) => m.part === 'checker' || m.part === 'limit')) box.append(el('p', { class: 'warn' }, t('guest.tipMissed')));
  } else box.append(el('p', { class: 'note' }, t('guest.noneMissed')));
  out.append(box);
}
