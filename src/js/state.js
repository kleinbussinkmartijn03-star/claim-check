// Page state, kept ONLY in the URL hash (the part after #).
// The hash is never sent to a server. There is no localStorage, no cookies.
// Format: #lang=nl&s=<base64url JSON>

const MAX = 2000; // max length per text field, keeps links reasonable

export const UNITS = ['litre', 'kilo', 'portion', 'item'];
export const FREQS = ['year', 'half', 'quarter', 'month'];
export const TYPES = ['donation', 'practice', 'certification', 'local'];
export const FORMATS = ['label', 'menu', 'counter'];
const ANSWERS = ['yes', 'no', 'unsure'];
const PART_KEYS = ['amount', 'unit', 'purpose', 'checker', 'limit', 'frequency'];

export function freshState() {
  return {
    lang: 'en',
    claimType: 'donation',
    guest: 'label',
    claim: '',
    improved: null, // null = not started
    answers: {},
    covered: [], // parts the visitor marked as covered by hand (overrides the rules)
    b: { amount: '', unit: 'litre', product: '', purpose: '', checker: '', where: '', freq: 'year', limit: '' },
    k: { owner: '', last: '', review: '', supplier: '', link: '' }
  };
}

export const state = freshState();

const str = (v) => (typeof v === 'string' ? v.slice(0, MAX) : '');
const oneOf = (v, list, d) => (list.includes(v) ? v : d);
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Copy only known, well-formed fields from untrusted input (a shared link). */
export function sanitize(raw, base = freshState()) {
  const s = base;
  if (!raw || typeof raw !== 'object') return s;
  s.claimType = oneOf(raw.claimType, TYPES, s.claimType);
  s.guest = oneOf(raw.guest, FORMATS, 'label');
  s.claim = str(raw.claim);
  s.improved = typeof raw.improved === 'string' ? raw.improved.slice(0, MAX) : null;
  s.answers = {};
  if (raw.answers && typeof raw.answers === 'object' && !Array.isArray(raw.answers)) {
    for (const [k, v] of Object.entries(raw.answers)) {
      if (/^[a-z_]{1,32}$/.test(k) && ANSWERS.includes(v)) s.answers[k] = v;
    }
  }
  s.covered = Array.isArray(raw.covered) ? [...new Set(raw.covered.filter((x) => PART_KEYS.includes(x)))] : [];
  const b = raw.b || {};
  s.b = {
    amount: str(b.amount), unit: oneOf(b.unit, UNITS, 'litre'), product: str(b.product),
    purpose: str(b.purpose), checker: str(b.checker), where: str(b.where),
    freq: oneOf(b.freq, FREQS, 'year'), limit: str(b.limit)
  };
  const k = raw.k || {};
  s.k = {
    owner: str(k.owner), last: isDate(k.last) ? k.last : '', review: isDate(k.review) ? k.review : '',
    supplier: str(k.supplier), link: str(k.link)
  };
  return s;
}

function toB64(json) {
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64(b64) {
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function isEmpty(s) {
  const blank = freshState();
  return JSON.stringify({ ...s, lang: 'en' }) === JSON.stringify({ ...blank, lang: 'en' });
}

export function encodeHash(s = state) {
  const params = new URLSearchParams();
  params.set('lang', s.lang);
  if (!isEmpty(s)) {
    const { lang, ...rest } = s;
    params.set('s', toB64(JSON.stringify(rest)));
  }
  return '#' + params.toString();
}

/** Read state from a hash string. Returns null if the hash holds nothing usable. */
export function decodeHash(hash) {
  if (!hash || hash.length < 2) return null;
  const params = new URLSearchParams(hash.slice(1));
  const out = { lang: null, data: null };
  const l = params.get('lang');
  if (l === 'en' || l === 'nl') out.lang = l;
  const s = params.get('s');
  if (s) {
    try { out.data = JSON.parse(fromB64(s)); } catch (e) { out.data = null; }
  }
  return out.lang || out.data ? out : null;
}

export function load(hash = location.hash, navLang = navigator.language || '') {
  const d = decodeHash(hash);
  const fresh = freshState();
  Object.assign(state, d && d.data ? sanitize(d.data, fresh) : fresh);
  state.lang = (d && d.lang) || (navLang.toLowerCase().startsWith('nl') ? 'nl' : 'en');
}

export function save() {
  const h = encodeHash(state);
  if (h !== location.hash) history.replaceState(null, '', h);
}
