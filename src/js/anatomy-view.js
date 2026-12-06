// Draws the result of analyse(): highlighted chips, part slots, wording notes.
import { el } from './util.js';
import { t } from './i18n.js';
import { PARTS, SOFT } from './anatomy.js';

/** The claim text with colour-coded chips (parts) and underlined flags. */
export function annotated(res) {
  const p = el('p', { class: 'anat-text' });
  const text = res.text;
  if (!text.trim()) return p;
  const cuts = new Set([0, text.length]);
  for (const s of [...res.spans, ...res.flagSpans]) { cuts.add(s.start); cuts.add(s.end); }
  const points = [...cuts].sort((a, b) => a - b);
  const spanAt = (pos) => res.spans.find((s) => pos >= s.start && pos < s.end);
  const flagAt = (pos) => res.flagSpans.find((s) => pos >= s.start && pos < s.end);

  let chip = null;
  let chipSpan = null;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (a === b) continue;
    const span = spanAt(a);
    const flag = flagAt(a);
    const seg = text.slice(a, b);
    // a flag inside a part chip is only underlined (its note is in the list below), so it never reads as a second part
    const node = flag
      ? (span
        ? el('mark', { class: `flag flag--${flag.type} flag--inline`, title: t(`flagLabel.${flag.type}`) }, seg)
        : el('mark', { class: `flag flag--${flag.type}` }, seg, el('span', { class: 'flag-tag' }, ' ', t(`flagLabel.${flag.type}`))))
      : document.createTextNode(seg);
    if (span) {
      if (span !== chipSpan) {
        const part = span.sub === 'where' ? 'where' : span.part;
        chip = el('span', { class: `chip chip--${span.part}${span.sub ? ' chip--where' : ''}` },
          el('span', { class: 'chip-tag' }, t(`parts.${part}.label`)), ' ');
        chipSpan = span;
        p.append(chip);
      }
      chip.append(node);
    } else {
      chip = null;
      chipSpan = null;
      p.append(node);
    }
  }
  return p;
}

/** The parts as a checklist. A rule can only say "I did not find this", so a gap reads
 *  "check this", never "missing". The visitor can mark a part as covered by hand; that
 *  overrides the rule. opts: { covered: Set, onCover(part, on) }. */
export function slots(res, type, opts = {}) {
  const required = new Set(type.parts);
  const optional = new Set(type.optional || []);
  const covered = opts.covered || new Set();
  const ul = el('ul', { class: 'slots', role: 'list' });
  for (const part of PARTS) {
    if (!required.has(part) && !optional.has(part)) continue;
    const info = res.parts[part];
    const manual = Boolean(info.manual);
    const found = info.found;
    // a checker that is found but has no name, is the seller itself, or has no place to look:
    // it is in the wording, but a guest still cannot check it
    const unclear = found && !manual && part === 'checker' && (info.self || !info.named || !res.parts.where.found);
    const li = el('li', { class: `slot slot--${part}${found ? ' is-found' : ' is-missing'}${unclear ? ' is-unclear' : ''}${manual ? ' is-manual' : ''}${optional.has(part) ? ' is-optional' : ''}` });
    const state = manual ? t('anatomy.covered') : unclear ? t('anatomy.unclear') : found ? t('anatomy.found') : (optional.has(part) ? t('anatomy.optional') : t('anatomy.missing'));
    li.append(el('span', { class: 'slot-head' },
      el('span', { class: 'slot-label' }, t(`parts.${part}.label`)),
      el('span', { class: 'slot-state' }, state)));
    if (manual) {
      li.append(el('span', { class: 'slot-tip' }, t('anatomy.coveredText')));
    } else if (found) {
      li.append(el('span', { class: 'slot-text' }, info.text));
      if (part === 'checker') {
        if (info.self) li.append(el('span', { class: 'slot-tip' }, t('checker.self')));
        else if (!info.named) li.append(el('span', { class: 'slot-tip' }, t('checker.noname')));
        if (!res.parts.where.found) li.append(el('span', { class: 'slot-tip' }, t('checker.nowhere')));
        else li.append(el('span', { class: 'slot-sub' }, `${t('anatomy.where')}: `, res.parts.where.text, /\.example\b/.test(res.parts.where.text) ? ` ${t('anatomy.fictionalAddr')}` : ''));
      }
    } else if (!optional.has(part)) {
      li.append(el('span', { class: 'slot-tip' }, t(`parts.${part}.tip`)));
      if (SOFT.has(part)) li.append(el('span', { class: 'slot-sub slot-soft' }, t('anatomy.softNote')));
    }
    // the visitor's own judgement beats the word patterns
    if (opts.onCover && res.text.trim() && (manual || (!found && required.has(part)) || (part === 'checker' && covered.has(part)))) {
      const on = covered.has(part);
      li.append(el('button', {
        type: 'button', class: 'cover-btn', 'data-cover': part, 'aria-pressed': String(on),
        onclick: () => opts.onCover(part, !on)
      }, on ? t('anatomy.uncover') : t('anatomy.cover')));
    }
    ul.append(li);
  }
  return ul;
}

/** Text for an issue (used in notes, before/after and print). */
export function issueText(issue) {
  if (issue.kind === 'missing') return `${t(`parts.${issue.part}.label`)}: ${t(`parts.${issue.part}.tip`)}`;
  if (issue.kind === 'checker') return t(`checker.${issue.sub}`);
  if (issue.type === 'mismatch') return t('flags.mismatch');
  return t(`flags.${issue.type}`, { w: issue.word });
}

/** Wording notes (flags only). */
export function notes(res) {
  const wrap = el('div', { class: 'notes' });
  wrap.append(el('h4', { class: 'notes-title' }, t('anatomy.notesTitle')));
  if (!res.flags.length) {
    wrap.append(el('p', { class: 'notes-none' }, t('anatomy.noNotes')));
    return wrap;
  }
  const ul = el('ul', { class: 'warn-list', role: 'list' });
  for (const f of res.flags) ul.append(el('li', { class: `warn warn--${f.type}` }, issueText({ kind: 'flag', ...f })));
  wrap.append(ul);
  return wrap;
}

/** One short sentence for screen readers. */
export function statusLine(res, type) {
  if (!res.text.trim()) return '';
  const req = type.parts;
  const found = req.filter((p) => res.parts[p].found).map((p) => t(`parts.${p}.label`));
  const missing = req.filter((p) => !res.parts[p].found).map((p) => t(`parts.${p}.label`));
  const bits = [];
  bits.push(found.length ? t('anatomy.statusFound', { list: found.join(', ') }) : t('anatomy.statusNone'));
  if (missing.length) bits.push(t('anatomy.statusMissing', { list: missing.join(', ') }));
  return bits.join(' ');
}
