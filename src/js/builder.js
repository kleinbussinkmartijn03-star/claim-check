// Sentence builder. Writes a staff sentence and a menu/counter line from the user's facts.
// RULE: the unit is never converted. A per-litre amount stays per litre.
import { fmt, cap } from './util.js';
import { t } from './i18n.js';

const B = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** If the amount field itself mentions a different unit ("2 cents per portion" while unit = litre). */
export function unitClash(amount, unit, rules) {
  if (!amount || !rules) return null;
  for (const [type, words] of Object.entries(rules.unit.types)) {
    if (type === unit) continue;
    const list = words.filter((w) => w.length > 1).map(esc).join('|');
    if (!list) continue;
    const m = new RegExp(`${B}(?:${list})${E}`, 'iu').exec(amount);
    if (m) return m[0];
  }
  return null;
}

export function sentences(b, rules) {
  const blank = t('sentences.blank');
  const u = t(`units.${b.unit}`);
  const product = (b.product || '').trim();
  const withProduct = (s) => (product ? fmt(t('withProduct'), { unit: s, product }) : s);
  const where = (b.where || '').trim();
  const freq = t(`freqs.${b.freq}`);
  const vars = {
    unitEvery: withProduct(u.every),
    unitPer: withProduct(u.per),
    unitLabel: u.label,
    amount: (b.amount || '').trim() || blank,
    // "goes to {purpose}": drop a leading "to" / "naar" / "aan" taken from the claim, so it never reads "goes to to"
    purpose: (b.purpose || '').trim().replace(/[.!]+$/, '').replace(/^(to|naar|aan)\s+/i, '') || blank,
    checker: (b.checker || '').trim() || blank,
    freq,
    freqCap: cap(freq),
    where
  };
  const staff = cap(t(where ? 'sentences.staffWhere' : 'sentences.staff', vars));
  const menu = cap(t(where ? 'sentences.menuWhere' : 'sentences.menu', vars));
  const fact = cap(t('sentences.fact', vars));
  const clash = unitClash(b.amount, b.unit, rules);
  return {
    staff,
    menu,
    fact,
    limit: (b.limit || '').trim(),
    note: t(`builder.unitNote.${b.unit}`),
    warn: clash ? t('builder.amountUnitWarn', { w: clash, unit: u.label }) : ''
  };
}

/** Fill EMPTY builder fields from the claim anatomy. Returns the names of filled fields. */
export function fillFromAnalysis(b, res) {
  const p = res.parts;
  const filled = [];
  const set = (field, value) => {
    if (value && !(b[field] || '').trim()) { b[field] = value; filled.push(field); }
  };
  if (p.amount.found) set('amount', p.amount.text);
  if (p.purpose.found) set('purpose', p.purpose.text);
  if (p.checker.found && !p.checker.self) set('checker', p.checker.text);
  if (p.where.found) set('where', p.where.text);
  if (p.limit.found) set('limit', p.limit.text);
  // Selects: only take the claim's value, never a guess.
  if (p.unit.found && p.unit.type) { b.unit = p.unit.type; filled.push('unit'); }
  if (p.frequency.found && p.frequency.key) { b.freq = p.frequency.key; filled.push('freq'); }
  return filled;
}
