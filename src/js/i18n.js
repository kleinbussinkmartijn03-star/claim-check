// Language handling. All text lives in /locales/<lang>.json.
import { loadJSON, fmt, $$ } from './util.js';

export const LANGS = ['en', 'nl'];
let dict = {};
let current = 'en';

export async function loadLocale(lang) {
  dict = await loadJSON(`locales/${lang}.json`);
  current = lang;
  return dict;
}

export const lang = () => current;

// Values every text may use, e.g. {checker} (the checker's name from data/site.json).
let globals = {};
export function setGlobals(g) { globals = { ...g }; }

/** Fill {placeholders} in a string, or in every string of an array or object. */
export function fill(v, vars) {
  if (typeof v === 'string') return fmt(v, vars);
  if (Array.isArray(v)) return v.map((x) => fill(x, vars));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x, vars)]));
  return v;
}

/** t('anatomy.title') or t('flags.vague', { w: 'green' }). Returns the key if text is missing. */
export function t(key, vars) {
  const v = key.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), dict);
  if (v === undefined) return key;
  return fill(v, { ...globals, ...(vars || {}) });
}

/** Plural helper: keys `<base>.zero` (optional), `<base>.one`, `<base>.other`. */
export function tn(base, n) {
  const forms = t(base);
  if (n === 0 && forms && forms.zero) return fmt(forms.zero, { n });
  return fmt(n === 1 ? forms.one : forms.other, { n });
}

/** Fill every element that has data-i18n / data-i18n-placeholder / data-i18n-aria-label. */
export function applyDom(root = document) {
  $$('[data-i18n]', root).forEach((n) => { n.textContent = t(n.dataset.i18n); });
  $$('[data-i18n-placeholder]', root).forEach((n) => { n.placeholder = t(n.dataset.i18nPlaceholder); });
  $$('[data-i18n-aria-label]', root).forEach((n) => { n.setAttribute('aria-label', t(n.dataset.i18nAriaLabel)); });
  $$('[data-i18n-alt]', root).forEach((n) => { n.setAttribute('alt', t(n.dataset.i18nAlt)); });
}
