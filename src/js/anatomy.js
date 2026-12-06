// Claim anatomy: transparent, rule-based reading of a claim.
// No AI. Every rule comes from /data/rules.<lang>.json (plain word lists).
// This file has no DOM code, so it can be tested on its own.

export const PARTS = ['amount', 'unit', 'purpose', 'checker', 'limit', 'frequency'];
// v3: the word patterns for "what it does not show" and "how often" are the least reliable
// (people write them in many ways), so a gap there is shown as "check this" but is NOT counted
// as a point to fix. A wrongly flagged good claim costs more trust than a missed weak one.
export const SOFT = new Set(['limit', 'frequency']);
const PREPOSITIONS = new Set(['to', 'towards', 'for', 'naar', 'aan', 'voor']);
const ALL_TYPE = { parts: PARTS, optional: [] };

// "Whole word" boundaries that also work for letters like é and ë.
const B = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const alt = (list) =>
  [...new Set(list || [])]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((s) => esc(s.trim()).replace(/\s+/g, '\\s+'))
    .join('|') || '(?!)';
const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();

function all(re, text) {
  re.lastIndex = 0;
  const out = [];
  let m;
  while ((m = re.exec(text))) {
    out.push(m);
    if (m[0].length === 0) re.lastIndex++;
  }
  return out;
}

const compiled = new WeakMap();
function compile(r) {
  if (compiled.has(r)) return compiled.get(r);
  const num = '\\d+(?:[.,]\\d+)?';
  const unitWords = [];
  const unitType = {};
  for (const [type, words] of Object.entries(r.unit.types)) {
    for (const w of words) { unitWords.push(w); unitType[norm(w)] = type; }
  }
  const freqKey = {};
  const freqPhrases = [];
  for (const [key, list] of Object.entries(r.frequency)) {
    if (key.startsWith('_')) continue;
    for (const p of list) { freqKey[norm(p)] = key; freqPhrases.push(p); }
  }
  const wordLeads = r.unit.lead.filter((l) => l !== '/');
  const c = {
    money: new RegExp(
      `${B}(?:(?:${alt(r.amount.currency)})\\s?${num}|(?:${num}|(?:${alt(r.amount.numberWords)}))\\s?(?:${alt(r.amount.moneyUnits)})${E})`,
      'giu'
    ),
    count: new RegExp(`${B}${num}\\s?(?:${alt(r.amount.countNouns)})${E}`, 'giu'),
    unit: new RegExp(`${B}(?:${alt(wordLeads)})\\s+(${alt(unitWords)})${E}`, 'giu'),
    unitSlash: new RegExp(`\\/\\s?(${alt(unitWords)})${E}`, 'giu'),
    unitAfterAmount: new RegExp(`${B}(?:${alt(r.unit.leadAfterAmount)})\\s+(${alt(unitWords)})${E}`, 'giu'),
    litreWords: new RegExp(`${B}(?:${alt(r.unit.types.litre.filter((w) => w.length > 1))})${E}`, 'giu'),
    portionWords: new RegExp(`${B}(?:${alt(r.unit.types.portion)})${E}`, 'giu'),
    freq: new RegExp(`${B}(?:${alt(freqPhrases)})${E}`, 'giu'),
    limit: new RegExp(`${B}(?:${alt(r.limit.lead)})${E}`, 'giu'),
    url: /(?<![\p{L}\p{N}@.])(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s,;()]*)?/giu,
    whereWords: new RegExp(`${B}(?:${alt(r.checker.whereWords)})${E}`, 'giu'),
    // "checked by" also matches "checked every year by": an optional frequency before the last word
    byLead: new RegExp(`${B}(?:${r.checker.byLead.map((ph) => {
      const w = ph.trim().split(/\s+/);
      const last = w.pop();
      return w.length ? `${alt([w.join(' ')])}(?:\\s+(?:${alt(freqPhrases)}))?\\s+${alt([last])}` : alt([last]);
    }).join('|')})\\s+`, 'giu'),
    verbs: new RegExp(`${B}(?:${alt(r.checker.verbs)})${E}`, 'giu'),
    nouns: new RegExp(`${B}(?:${alt(r.checker.nouns)})${E}`, 'iu'),
    indepTest: new RegExp(`${B}(?:${alt(r.flags.independent)})${E}`, 'iu'),
    purpose: new RegExp(`${B}(?:${alt(r.purpose.lead)})\\s+`, 'giu'),
    purposeWeak: new RegExp(
      `${B}(?:${alt(r.purpose.weakLead)})\\s+(?!(?:${alt(r.purpose.notAfterWeakLead)})${E})`,
      'giu'
    ),
    stop: new RegExp(`${B}(?:${alt(r.stopWords)})${E}`, 'giu'),
    flags: {}
  };
  for (const type of ['vague', 'outcome', 'absolute', 'independent']) {
    c.flags[type] = new RegExp(`${B}(?:${alt(r.flags[type])})${E}`, 'giu');
  }
  c.unitType = unitType;
  c.freqKey = freqKey;
  c.notNames = new Set([
    ...r.checker.notNames,
    ...r.checker.nouns,
    ...r.checker.selfWords,
    ...r.amount.countNouns,
    ...r.flags.independent,
    ...r.flags.vague
  ].map(norm));
  c.selfWords = r.checker.selfWords.map(norm);
  compiled.set(r, c);
  return c;
}

const overlaps = (a, b) => a.start < b.end && b.start < a.end;
const inside = (pos, spans) => spans.some((s) => pos >= s.start && pos < s.end);

/** End of the clause that starts at `from`: next punctuation, or a start in `stops`. */
function clauseEnd(text, from, stops = []) {
  const re = /[.;:!?](?=\s|$)|,\s|\s[–—-]\s|\(|\n/g;
  re.lastIndex = from;
  const m = re.exec(text);
  let end = m ? m.index : text.length;
  for (const s of stops) if (s > from && s < end) end = s;
  return end;
}
function sentenceEnd(text, from) {
  const re = /[.!?](?=\s|$)|\n/g;
  re.lastIndex = from;
  const m = re.exec(text);
  return m ? m.index + 1 : text.length;
}
function trimSpan(text, start, end) {
  while (start < end && /[\s,;:]/.test(text[start])) start++;
  while (end > start && /[\s,;:.!?]/.test(text[end - 1])) end--;
  return { start, end };
}

const ASIDE = /,\s*(?:separate from|independent (?:of|from)|los van|losstaand van|onafhankelijk van)[^.;:!?,\n]*,\s*$/i;

/** Is this phrase plausibly someone who checks? Returns details, or null. */
function checkerInfo(phrase, c) {
  const p = phrase.trim();
  if (!p) return null;
  const lower = norm(p);
  const self = c.selfWords.some((w) => lower === w || lower.startsWith(w + ' '));
  const hasNoun = c.nouns.test(p);
  const indep = c.indepTest.test(p);
  const tokens = p.split(/\s+/).map((tk) => tk.replace(/^[“"'(]+|[”"'),.:;]+$/g, ''));
  const named =
    !self &&
    (tokens.some((tk) => /^\p{Lu}/u.test(tk) && !c.notNames.has(tk.toLowerCase())) ||
      /(?:[a-z0-9-]+\.)+[a-z]{2,}/i.test(p));
  if (!(self || hasNoun || indep || named)) return null;
  return { self, named, indep };
}

/**
 * Read a claim.
 * @param {string} text  the claim
 * @param {object} rules contents of rules.<lang>.json
 * @param {object} type  { parts:[...required], optional:[...] } from questions.json
 */
export function analyse(text, rules, type = ALL_TYPE) {
  const c = compile(rules);
  text = text || '';
  const res = {
    text,
    spans: [],
    flagSpans: [],
    parts: {
      amount: { found: false }, unit: { found: false }, purpose: { found: false },
      checker: { found: false }, where: { found: false }, limit: { found: false }, frequency: { found: false }
    },
    flags: [],
    issues: []
  };
  if (!text.trim()) return res;

  const accepted = [];
  const accept = (span) => {
    if (span.end <= span.start) return false;
    if (accepted.some((a) => overlaps(a, span))) return false;
    accepted.push(span);
    return true;
  };

  // 1. LIMIT: from a lead phrase to the end of the sentence.
  for (const m of all(c.limit, text)) {
    const s = trimSpan(text, m.index, sentenceEnd(text, m.index));
    const span = { ...s, part: 'limit' };
    if (accept(span) && !res.parts.limit.found) res.parts.limit = { found: true, text: text.slice(s.start, s.end) };
  }
  const limitSpans = accepted.slice();

  // 2. FREQUENCY
  for (const m of all(c.freq, text)) {
    const span = { start: m.index, end: m.index + m[0].length, part: 'frequency' };
    accept(span);
    if (!res.parts.frequency.found) {
      res.parts.frequency = { found: true, text: m[0], key: c.freqKey[norm(m[0])] || 'year' };
    }
  }

  // 3. AMOUNT (money first, then counts)
  const amounts = [];
  for (const m of all(c.money, text)) amounts.push({ start: m.index, end: m.index + m[0].length, kind: 'money', t: m[0] });
  for (const m of all(c.count, text)) {
    const a = { start: m.index, end: m.index + m[0].length, kind: 'count', t: m[0] };
    if (!amounts.some((b) => overlaps(a, b))) amounts.push(a);
  }
  amounts.sort((a, b) => a.start - b.start);
  for (const a of amounts) {
    accept({ start: a.start, end: a.end, part: 'amount' });
    if (!res.parts.amount.found || (res.parts.amount.kind === 'count' && a.kind === 'money')) {
      res.parts.amount = { found: true, text: a.t, kind: a.kind };
    }
  }

  // 4. UNIT
  const units = [];
  for (const m of all(c.unit, text)) units.push({ start: m.index, end: m.index + m[0].length, w: m[1], t: m[0] });
  for (const m of all(c.unitSlash, text)) units.push({ start: m.index, end: m.index + m[0].length, w: m[1], t: m[0] });
  for (const m of all(c.unitAfterAmount, text)) {
    if (amounts.some((a) => a.end <= m.index && text.slice(a.end, m.index).trim() === '')) {
      units.push({ start: m.index, end: m.index + m[0].length, w: m[1], t: m[0] });
    }
  }
  units.sort((a, b) => a.start - b.start);
  for (const u of units) {
    accept({ start: u.start, end: u.end, part: 'unit' });
    if (!res.parts.unit.found) res.parts.unit = { found: true, text: u.t, type: c.unitType[norm(u.w)] || 'item' };
  }

  // 5. WHERE TO LOOK (web address or a report)
  const wheres = [];
  for (const m of all(c.url, text)) {
    let t = m[0].replace(/[.,:;!?]+$/, '');
    wheres.push({ start: m.index, end: m.index + t.length, t });
  }
  for (const m of all(c.whereWords, text)) wheres.push({ start: m.index, end: m.index + m[0].length, t: m[0] });
  wheres.sort((a, b) => a.start - b.start);
  for (const w of wheres) {
    accept({ start: w.start, end: w.end, part: 'checker', sub: 'where' });
    if (!res.parts.where.found) res.parts.where = { found: true, text: w.t };
  }

  // 6. CHECKER: "checked by X" or "X checks it"
  const checkers = [];
  const occupiedStarts = () => accepted.map((a) => a.start);
  for (const m of all(c.byLead, text)) {
    if (inside(m.index, limitSpans)) continue;
    const from = m.index + m[0].length;
    const s = trimSpan(text, from, clauseEnd(text, from, occupiedStarts()));
    const phrase = text.slice(s.start, s.end);
    if (!phrase) continue;
    const info = checkerInfo(phrase, c) || { self: false, named: false, indep: false };
    checkers.push({ ...s, ...info, t: phrase });
  }
  for (const m of all(c.verbs, text)) {
    if (inside(m.index, limitSpans)) continue;
    // look back to the start of the clause, then after the last stop word, max 7 words
    // step over an aside such as ", separate from the fund," between the checker and the verb
    const back = text.slice(0, m.index).replace(ASIDE, '');
    let start = Math.max(back.search(/[^.;:!?,\n]*$/), 0);
    let phrase = text.slice(start, back.length);
    const stops = all(c.stop, phrase);
    if (stops.length) {
      const last = stops[stops.length - 1];
      start += last.index + last[0].length;
      phrase = text.slice(start, back.length);
    }
    const wordStarts = [...phrase.matchAll(/\S+/g)].map((w) => w.index);
    if (wordStarts.length > 7) start += wordStarts[wordStarts.length - 7];
    // "The X Foundation, an independent organisation, checks": keep the name before the description
    if (/^\s*(?:a|an|een)\s/i.test(text.slice(start, back.length))) {
      const head = /[^.;:!?,\n]+,\s*$/.exec(text.slice(0, start));
      if (head && checkerInfo(head[0].replace(/,\s*$/, ''), c)?.named) start = head.index;
    }
    let s = trimSpan(text, start, back.length);
    let info = checkerInfo(text.slice(s.start, s.end), c);
    if (!info) {
      // Dutch inversion: "Elk jaar controleert Stichting X dit"
      const from = m.index + m[0].length;
      const endClause = clauseEnd(text, from, occupiedStarts());
      const after = text.slice(from, endClause);
      const cut = after.search(/\s(?:it|this|that|them|dit|het|dat|deze|die)(?![\p{L}\p{N}])/iu);
      const seg = cut >= 0 ? after.slice(0, cut) : after;
      s = trimSpan(text, from, from + seg.length);
      info = checkerInfo(text.slice(s.start, s.end), c);
    }
    if (info) checkers.push({ ...s, ...info, t: text.slice(s.start, s.end) });
  }
  checkers.sort((a, b) => (b.named - a.named) || (a.self - b.self) || (a.start - b.start));
  for (const ch of checkers) {
    // a checker span may contain an address that was already marked: keep the part before it
    const clash = accepted.find((a) => overlaps(a, ch));
    let span = { start: ch.start, end: ch.end, part: 'checker' };
    if (clash && clash.part === 'checker' && clash.sub === 'where' && clash.start > ch.start) {
      span = { ...trimSpan(text, ch.start, clash.start), part: 'checker' };
    }
    const ok = accept(span);
    if ((ok || clash) && !res.parts.checker.found) {
      res.parts.checker = { found: true, text: ch.t, named: ch.named, self: ch.self, indep: ch.indep };
    }
  }

  // 7. PURPOSE: text after "goes to", up to the next comma or another part.
  const purposeFrom = (m) => {
    if (inside(m.index, accepted)) return false;
    let from = m.index + m[0].length;
    // keep the preposition with the purpose: "goes to a fund" -> "to a fund", "gaat naar een fonds" -> "naar een fonds"
    const lead = m[0].trimEnd();
    const lastWord = lead.split(/\s+/).pop();
    if (PREPOSITIONS.has(lastWord.toLowerCase())) from = m.index + lead.length - lastWord.length;
    const s = trimSpan(text, from, clauseEnd(text, from, occupiedStarts()));
    if (s.end - s.start < 3) return false;
    if (accept({ ...s, part: 'purpose' })) {
      res.parts.purpose = { found: true, text: text.slice(s.start, s.end) };
      return true;
    }
    return false;
  };
  let gotPurpose = all(c.purpose, text).some(purposeFrom);
  if (!gotPurpose && amounts.length) gotPurpose = all(c.purposeWeak, text).some(purposeFrom);

  res.spans = accepted.sort((a, b) => a.start - b.start);

  // 8. FLAGS
  const flagSpans = [];
  for (const typeName of ['outcome', 'absolute', 'vague', 'independent']) {
    if (typeName === 'independent' && res.parts.checker.named) continue;
    for (const m of all(c.flags[typeName], text)) {
      const f = { start: m.index, end: m.index + m[0].length, type: typeName, word: m[0] };
      // a limit sentence may mention an outcome in order to deny it ("not whether more birds come")
      if (typeName === 'outcome' && inside(f.start, limitSpans)) continue;
      if (!flagSpans.some((g) => overlaps(g, f))) flagSpans.push(f);
    }
  }
  res.flagSpans = flagSpans.sort((a, b) => a.start - b.start);
  const pSpan = res.spans.find((x) => x.part === 'purpose');
  if (pSpan) res.parts.purpose.text = cleanPart(text, pSpan, res.flagSpans);
  const seen = new Set();
  for (const f of res.flagSpans) {
    const key = f.type === 'independent' ? 'flag:independent' : `flag:${f.type}:${norm(f.word)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    res.flags.push({ type: f.type, word: f.word, key });
  }
  // litre-versus-portion mix-up
  const vagueSpans = res.flagSpans.filter((f) => f.type === 'vague');
  const litre = all(c.litreWords, text).some((m) => !inside(m.index, vagueSpans));
  const portion = all(c.portionWords, text).some((m) => !inside(m.index, vagueSpans));
  if (litre && portion) res.flags.push({ type: 'mismatch', key: 'flag:mismatch' });

  res.issues = issuesFor(res, type);
  return res;
}

/** Things to fix, each with a stable key so versions can be compared. */
export function issuesFor(res, type = ALL_TYPE) {
  const out = [];
  const p = res.parts;
  if (!res.text.trim()) return out;
  const required = new Set(type.parts || PARTS);
  for (const part of PARTS) {
    if (!required.has(part) || p[part].found) continue;
    if (part === 'unit' && p.amount.found && p.amount.kind === 'count') continue;
    if (SOFT.has(part)) continue; // shown as "check this" in the slots, not counted
    out.push({ key: `missing:${part}`, kind: 'missing', part });
  }
  const indepFlag = res.flags.some((f) => f.type === 'independent');
  if (p.checker.found) {
    if (p.checker.self) out.push({ key: 'checker:self', kind: 'checker', sub: 'self' });
    else if (!p.checker.named && !indepFlag) out.push({ key: 'checker:noname', kind: 'checker', sub: 'noname' });
  }
  if ((required.has('checker') || p.checker.found) && !p.where.found) {
    out.push({ key: 'checker:nowhere', kind: 'checker', sub: 'nowhere' });
  }
  for (const f of res.flags) out.push({ key: f.key, kind: 'flag', type: f.type, word: f.word });
  return out;
}

/** Suggested answers for the questions that the anatomy can say something about. */
export function suggest(res, type = ALL_TYPE) {
  if (!res.text.trim()) return {};
  const p = res.parts;
  const req = new Set(type.parts || PARTS);
  const out = {};
  // what & how much
  if (!p.amount.found) out.what = req.has('amount') ? 'no' : 'unsure';
  else {
    const purposeOk = p.purpose.found || !req.has('purpose');
    const unitOk = p.unit.found || !req.has('unit') || p.amount.kind === 'count';
    out.what = purposeOk && unitOk ? 'yes' : 'unsure';
  }
  // checkable
  if (!p.checker.found) out.check = 'no';
  else out.check = p.checker.named && !p.checker.self && p.where.found ? 'yes' : 'unsure';
  // limit
  out.limit = p.limit.found ? 'yes' : 'unsure'; // not finding it does not mean it is not there
  // wording
  out.wording = res.flags.length ? 'no' : 'yes';
  return out;
}

/** Part text without the flagged words inside it (they become wording notes), with 'an' fixed to 'a'. */
function cleanPart(text, span, flags) {
  let out = '';
  let pos = span.start;
  for (const f of flags) {
    if (f.start < span.start || f.end > span.end) continue;
    out += text.slice(pos, f.start);
    pos = f.end;
  }
  out += text.slice(pos, span.end);
  out = out.replace(/\s{2,}/g, ' ').trim();
  // "an  nature fund" -> "a nature fund" once the adjective is gone (English only; Dutch "een" needs no change)
  out = out.replace(/\b(an)\s+(?=[b-df-hj-np-tv-z])/gi, (m0, w) => (w[0] === 'A' ? 'A ' : 'a '));
  return out || text.slice(span.start, span.end);
}
