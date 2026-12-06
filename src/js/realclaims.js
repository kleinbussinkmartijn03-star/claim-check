// The builder's scanned claims (data/claims.json, format: data/claims.example.json) and what
// the word patterns say about them. Not a validation: the claims were not written for the
// tool, and one person coded them. Nothing is stored or sent.
import { analyse } from './anatomy.js';
import { loadJSON } from './util.js';
import { t } from './i18n.js';

const EXPECTS = ['flag', 'ok'];

/** Text that may be a string or {nl, en}. */
export const pick = (v, lang) => (v && typeof v === 'object' ? v[lang] || v.nl || v.en || '' : v || '');

/** The file, or null when it is not there or not usable. */
export async function loadReal() {
  try {
    const d = await loadJSON('data/claims.json');
    const claims = (d.claims || []).filter((c) => c && typeof c.text === 'string' && c.text.trim());
    return claims.length ? { types: d.types || {}, claims } : null;
  } catch { return null; }
}

/** Run the rules on every claim, in the claim's own language, and compare with the coding. */
export async function compare(data) {
  const qdata = await loadJSON('data/questions.json');
  const rules = {};
  return Promise.all(data.claims.map(async (c, i) => {
    const l = c.lang === 'en' ? 'en' : 'nl';
    rules[l] ||= loadJSON(`data/rules.${l}.json`);
    const cfg = qdata.claimTypes[c.claimType] || qdata.claimTypes.donation;
    const res = analyse(c.text, await rules[l], cfg);
    const type = data.types[c.type] || null;
    const expects = [c.expects, type?.expects].find((x) => EXPECTS.includes(x)) || null;
    const flagged = res.issues.length > 0;
    const verdict = !expects ? 'none' : (expects === 'flag') === flagged ? 'agree' : 'differ';
    return { ...c, n: i + 1, res, typeInfo: type, flagged, verdict };
  }));
}

/** Does data/claims.json exist? A HEAD request: nothing is downloaded. */
export async function realExists() {
  try {
    const r = await fetch(new URL('../../data/claims.json', import.meta.url).href, { method: 'HEAD', cache: 'no-store' });
    return r.ok;
  } catch { return false; }
}

export const summary = (rows) => rows.reduce((s, r) => { s[r.verdict] += 1; if (r.flagged) s.flagged += 1; return s; }, { total: rows.length, flagged: 0, agree: 0, differ: 0, none: 0 });

const word = (v) => t(`real.${String(v).toLowerCase()}`);

/** One line why: the builder's reason, or else the coding columns of the table. */
export function reasonFor(c, lang) {
  const r = pick(c.reason, lang);
  if (r || !c.coding) return r;
  const k = c.coding;
  return `${t('real.story')}: ${word(k.story)} · ${t('real.specific')}: ${word(k.specific)} · ${t('real.proof')}: ${word(k.proof)} · ${t('real.label')}: ${k.label}`;
}
