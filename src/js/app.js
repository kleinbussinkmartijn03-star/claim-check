// ClaimCheck: page wiring. Content lives in /data and /locales.
import { initDemo, repaintDemo } from './demo.js';
import { initBio, repaintBio } from './bio.js';
import { initStepBar } from './stepbar.js';
import { realExists } from './realclaims.js';
import { feedbackOn, renderFeedback } from './feedback.js';
import { $, $$, el, loadJSON, debounce, download, copyText, flash, icon } from './util.js';
import { loadLocale, t, tn, applyDom, setGlobals, fill } from './i18n.js';
import { state, load, save, UNITS, FREQS, TYPES, FORMATS } from './state.js';
import { analyse, suggest } from './anatomy.js';
import { annotated, slots, notes, statusLine, issueText } from './anatomy-view.js';
import { questionList, renderQuestions, renderSuggestions, renderResults } from './questions.js';
import { renderPointsFixed } from './compare.js';
import { sentences, fillFromAnalysis } from './builder.js';
import { record, toJSON, toCSV, renderPrintCard, reviewPassed, today } from './card.js';
import { updateMeadow } from './meadow.js';
import { renderMock, renderOrder } from './guest.js';
import { renderScenarios, renderTimeline, renderFlyer } from './extras.js';
import { fillStory } from './story.js';

const D = { site: null, qdata: null, examples: null, scenarios: null, rules: null };
let fixedCount = 0;
let prevParts = new Set();
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Motion is optional decoration (src/js/motion.js). Start loading it early, hide the hero
// words for the intro, and always show them after 2.2 s even if motion never arrives.
const motion = import('./motion.js');
if (!reducedMotion()) {
  document.documentElement.classList.add('motion-wait');
  setTimeout(() => document.documentElement.classList.remove('motion-wait'), 2200);
  motion.then((m) => m.preload()).catch(() => {});
}
let analysis = null;
let rawAnalysis = null;
let improvedAnalysis = null;
let built = null;

const saveSoon = debounce(save, 250);
const announce = debounce((txt) => { $('#anat-status').textContent = txt; }, 900);
const typeCfg = () => D.qdata.claimTypes[state.claimType] || D.qdata.claimTypes.donation;
const qList = () => questionList(D.qdata, state.claimType);

/* ---------- site settings: organisation, demo mode, theme ---------- */
function applySite() {
  const s = D.site;
  const map = { cream: '--cream', paper: '--paper', ink: '--ink', green: '--green', soft: '--soft', muted: '--muted', orange: '--orange', orangeDark: '--orange-dark', line: '--line' };
  for (const [k, v] of Object.entries(s.theme || {})) {
    if (map[k] && /^#[0-9a-f]{3,8}$/i.test(v)) document.documentElement.style.setProperty(map[k], v);
  }
  if (s.logo && s.logo.src) {
    const slot = $('#logo-slot');
    slot.append(el('img', { src: s.logo.src, alt: s.logo.alt || '', height: '24' }));
    slot.hidden = false;
  }
  $('#banner-text').dataset.i18n = s.demoMode ? 'banner' : 'bannerLive';
}

/* ---------- language ---------- */
async function switchLang(l) {
  state.lang = l;
  const [, rules] = await Promise.all([loadLocale(l), loadJSON(`data/rules.${l}.json`)]);
  D.rules = rules;
  document.documentElement.lang = l;
  document.title = t('meta.title');
  $('meta[name="description"]').setAttribute('content', t('meta.description'));
  $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
  applyDom();
  renderStatic();
  fillStory();
  fillInputs();
  renderQuestionBlock();
  refresh();
  save();
}

function options(select, keys, labelFn, value) {
  select.textContent = '';
  keys.forEach((k) => select.append(el('option', { value: k }, labelFn(k))));
  select.value = value;
}

function list(ul, items) {
  ul.textContent = '';
  items.forEach((x) => ul.append(el('li', {}, x)));
}

const GF_ICON = { label: 'milk', menu: 'sandwich', counter: 'salad' };

function renderStatic() {
  const ex = $('#examples');
  ex.textContent = '';
  for (const e of D.examples.examples) {
    const loc = e[state.lang] || e.en;
    ex.append(el('button', {
      type: 'button', class: 'ex', 'data-example': e.id,
      onclick: () => {
        state.claim = loc.text;
        if (e.claimType && TYPES.includes(e.claimType)) state.claimType = e.claimType;
        state.b = BLANK_B();
        state.improved = null;
        fillInputs();
        renderQuestionBlock();
        refresh();
        autoFill();
        save();
      }
    }, loc.label));
  }
  renderScenarios($('#scenario-list'), D.scenarios.scenarios, useScenario, ownClaim);
  const gf = $('#guest-formats');
  gf.textContent = '';
  for (const f of FORMATS) {
    const input = el('input', { type: 'radio', name: 'guest-format', id: `gf-${f}`, value: f });
    input.checked = state.guest === f;
    input.addEventListener('change', () => { state.guest = f; renderGuest(); save(); });
    gf.append(el('span', { class: 'seg-item' }, input, el('label', { for: `gf-${f}` }, icon(GF_ICON[f]), t(`guest.formats.${f}`))));
  }
  options($('#claim-type'), TYPES, (k) => t(`types.${k}`), state.claimType);
  options($('#b-unit'), UNITS, (k) => t(`units.${k}.label`), state.b.unit);
  options($('#b-freq'), FREQS, (k) => t(`freqs.${k}`), state.b.freq);
  const dns = $('#dns-list');
  dns.textContent = '';
  t('dns.items').forEach((x) => dns.append(el('li', {}, el('span', { class: 'dont-phrase' }, x))));
  list($('#stored-list'), $('#feedback').hidden ? t('card.stored') : [...t('card.stored'), t('feedback.stored')]);
  renderFeedback();
  repaintDemo();
  repaintBio();
  list($('#limits-list'), t('about.limits'));
  const vars = { org: D.site.checkerName, farmer: D.site.exampleFarmer, domain: D.site.exampleDomain };
  $('#about-p1').textContent = t('about.p1', vars);
  $('#about-p2').textContent = t('about.p2', vars);
  $('#about-p3').textContent = t('about.p3', vars);
}

const B_FIELDS = ['amount', 'unit', 'product', 'purpose', 'checker', 'where', 'freq', 'limit'];
const K_FIELDS = ['owner', 'last', 'review', 'supplier', 'link'];

function fillInputs() {
  $('#claim').value = state.claim;
  $('#claim-type').value = state.claimType;
  B_FIELDS.forEach((f) => { $(`#b-${f}`).value = state.b[f]; });
  K_FIELDS.forEach((f) => { $(`#k-${f}`).value = state.k[f]; });
  const started = state.improved !== null;
  $('#ba-edit').hidden = !started;
  $('#ba-start-wrap').hidden = started;
  if (started) $('#improved').value = state.improved;
}

/* ---------- rendering ---------- */
function renderQuestionBlock() {
  renderQuestions($('#questions-list'), qList(), state.answers, onAnswer);
}

function onAnswer(id, value) {
  state.answers[id] = value;
  const input = $(`#a-${id}-${value}`);
  if (input) input.checked = true;
  const badge = $(`#q-${id} .badge`);
  if (badge && !reducedMotion()) { badge.classList.remove('pop'); void badge.offsetWidth; badge.classList.add('pop'); }
  renderAnswerDependent();
  save();
}

function renderAnswerDependent() {
  renderSuggestions($('#questions-list'), qList(), suggest(analysis, typeCfg()), state.answers, onAnswer);
  renderResults($('#results'), qList(), state.answers, analysis);
  updateProgress();
  updateFlow();
}

function updateProgress() {
  const list = qList();
  updateMeadow({ answered: list.filter((q) => state.answers[q.id]).length, total: list.length, fixed: fixedCount });
}

/** The visitor's "covered" marks override the rules: the part counts as found and its
 *  points to fix disappear. The raw result is kept for the before/after comparison. */
function withCovered(res) {
  if (!state.covered.length || !res.text.trim()) return res;
  const out = { ...res, parts: { ...res.parts } };
  for (const part of state.covered) {
    if (!out.parts[part]) continue;
    if (!out.parts[part].found) out.parts[part] = { ...out.parts[part], found: true, manual: true, text: t('anatomy.coveredText') };
  }
  const cov = new Set(state.covered);
  out.issues = res.issues.filter((i) => !((i.kind === 'missing' && cov.has(i.part)) || (i.kind === 'checker' && cov.has('checker'))));
  return out;
}

function onCover(part, on) {
  const set = new Set(state.covered);
  if (on) set.add(part); else set.delete(part);
  state.covered = [...set];
  refresh();
  save();
  const btn = $(`[data-cover="${part}"]`);
  if (btn) btn.focus();
}

function renderAnatomy() {
  const box = $('#anat-text');
  box.textContent = '';
  if (!state.claim.trim()) box.append(el('p', { class: 'anat-empty' }, t('anatomy.empty')));
  else box.append(annotated(analysis));
  const now = new Set(analysis.spans.map((sp) => sp.part + (sp.sub || '')));
  if (!reducedMotion()) {
    box.querySelectorAll('.chip').forEach((c) => {
      const key = (c.className.match(/chip--(\w+)/) || [])[1] + (c.classList.contains('chip--where') ? 'where' : '');
      if (!prevParts.has(key)) c.classList.add('is-new');
    });
  }
  prevParts = now;
  const s = $('#slots');
  s.textContent = '';
  s.append(slots(analysis, typeCfg(), { covered: new Set(state.covered), onCover }));
  const n = $('#notes');
  n.textContent = '';
  if (state.claim.trim()) n.append(notes(analysis));
  announce(statusLine(analysis, typeCfg()));
}

function renderSplit() {
  const box = $('#split');
  box.hidden = !state.claim.trim();
  $('#split-before').textContent = state.claim;
  const after = state.improved !== null && state.improved.trim() ? state.improved : '';
  $('#split-after').textContent = after || t('compare.splitEmpty');
  box.classList.toggle('is-empty', !after);
  $('#split-after-sr').textContent = after ? `${t('compare.after')}: ${after}` : '';
}

function renderCompare() {
  renderSplit();
  const before = $('#ba-before');
  before.textContent = '';
  if (!state.claim.trim()) before.append(el('p', { class: 'note' }, t('compare.emptyBefore')));
  else before.append(annotated(analysis));
  const pf = $('#points-fixed');
  if (state.improved === null) {
    renderResult();
    pf.hidden = true;
    fixedCount = 0;
    updateProgress();
    return;
  }
  improvedAnalysis = withCovered(analyse(state.improved, D.rules, typeCfg()));
  renderResult();
  const after = $('#ba-after');
  after.textContent = '';
  after.append(annotated(improvedAnalysis));
  pf.hidden = false;
  // compare against the raw rules result, so a part the visitor marked as covered counts as fixed
  fixedCount = renderPointsFixed(pf, rawAnalysis, improvedAnalysis).fixed.length;
  updateProgress();
  renderGuest();
}

/* ---------- guest's eye view ---------- */
let guestTimer = null;
function renderGuest() {
  clearTimeout(guestTimer);
  const res = cardAnalysis() || analysis;
  const order = renderMock($('#guest-stage'), res, state.guest, typeCfg());
  $('#guest-play').disabled = !order;
  $('#guest-play').textContent = t('guest.play');
  renderOrder($('#guest-out'), null);
  $('#guest-stage').dataset.order = order ? '1' : '';
  return order;
}
function playGuest() {
  const order = renderGuest();
  if (!order) return;
  const stage = $('#guest-stage');
  void stage.offsetWidth;
  stage.classList.add('is-reading');
  const finish = () => { renderOrder($('#guest-out'), order); $('#guest-play').textContent = t('guest.replay'); };
  if (reducedMotion()) finish();
  else guestTimer = setTimeout(finish, 5000);
}

/* ---------- scenarios ---------- */
function useScenario(sc) {
  const loc = sc[state.lang] || sc.en;
  state.claim = loc.claim;
  state.claimType = sc.claimType;
  state.guest = sc.format;
  state.improved = null;
  state.b = { amount: loc.amount, unit: sc.unit, product: loc.product, purpose: loc.purpose, checker: loc.checker, where: loc.where, freq: sc.freq, limit: loc.limit };
  renderStatic();
  fillInputs();
  renderQuestionBlock();
  refresh();
  $('#o-note').textContent = loc.unitNote;
  save();
  flash($('#scenario-status'), t('scenarios.loaded', { title: loc.title }), 6000);
  goToClaim();
}

/** After choosing a situation the visitor lands on the claim, ready to edit. */
function goToClaim() {
  $('#anatomy').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  $('#claim').focus({ preventScroll: true });
}
function ownClaim() {
  const hasContent = state.claim.trim() || Object.values(state.b).some((v) => v && !['litre', 'year'].includes(v));
  if (hasContent && !window.confirm(t('scenarios.confirmClear'))) return;
  state.claim = '';
  state.improved = null;
  state.b = { amount: '', unit: 'litre', product: '', purpose: '', checker: '', where: '', freq: 'year', limit: '' };
  fillInputs();
  refresh();
  save();
  goToClaim();
}

/* ---------- the guided flow: fill the gaps, show progress, show the result ---------- */
const BLANK_B = () => ({ amount: '', unit: 'litre', product: '', purpose: '', checker: '', where: '', freq: 'year', limit: '' });
// which "fill the gaps" field answers which claim part
const GAP_FIELDS = [['amount', 'amount'], ['purpose', 'purpose'], ['checker', 'checker'], ['where', 'where'], ['limit', 'limit']];

/** Copy the parts the page found in the claim into the empty fields. Never overwrites. */
function autoFill() {
  const textFields = ['amount', 'purpose', 'checker', 'where', 'limit'];
  if (!state.claim.trim() || textFields.some((f) => (state.b[f] || '').trim())) return false;
  fillFromAnalysis(state.b, analysis);
  B_FIELDS.forEach((f) => { $(`#b-${f}`).value = state.b[f]; });
  renderBuilder();
  renderCard();
  save();
  return true;
}

function renderFix() {
  const res = analysis;
  const req = new Set(typeCfg().parts);
  const hasClaim = res && res.text.trim();
  for (const [part, f] of GAP_FIELDS) {
    const box = $(`#b-${f}`).closest('.field');
    const inClaim = part === 'where' ? res && res.parts.where.found : res && res.parts[part].found;
    const needed = part === 'where' ? req.has('checker') : req.has(part);
    const gap = Boolean(hasClaim && needed && !inClaim && !(state.b[f] || '').trim());
    box.classList.toggle('is-gap', gap);
    let tag = box.querySelector('.gap-tag');
    if (gap && !tag) { tag = el('span', { class: 'gap-tag' }); box.querySelector('label').append(' ', tag); }
    if (tag) { tag.textContent = gap ? t('fix.gap') : ''; tag.hidden = !gap; }
  }
  const blank = t('sentences.blank');
  const text = `${built.staff}${built.limit ? ` ${built.limit}` : ''}`;
  $('#better-text').textContent = text;
  const ready = !built.staff.includes(blank);
  $('#better-use').disabled = !ready;
  $('#better-need').textContent = ready ? '' : t('fix.needMore');
}

function updateFlow() {
  const res = analysis;
  const req = typeCfg().parts;
  $('#next-status-2').textContent = res && res.text.trim()
    ? t('flow.st2', { n: req.filter((part) => res.parts[part].found).length, total: req.length }) : '';
  const qs = qList();
  $('#next-status-3').textContent = t('flow.st3', { n: qs.filter((q) => state.answers[q.id]).length, total: qs.length });
}

function renderResult() {
  const now = state.improved !== null && state.improved.trim() ? state.improved : state.claim;
  $('#r-claim').textContent = now.trim() ? now : t('result.empty');
  const res = cardAnalysis() || analysis;
  const lists = { check: $('#r-check'), missing: $('#r-missing'), improve: $('#r-improve') };
  Object.values(lists).forEach((u) => { u.textContent = ''; });
  $('#o-claim').textContent = now.trim() ? now : '';
  const has = res && res.text.trim();
  $('#r-cols').hidden = !has;
  if (!has) { $('#r-open').textContent = ''; return; }
  $('#r-open').textContent = res.issues.length ? tn('result.open', res.issues.length) : t('result.none');
  for (const part of typeCfg().parts) {
    const info = res.parts[part];
    const label = el('strong', {}, t(`parts.${part}.label`));
    if (info.found) {
      const unclear = part === 'checker' && !info.manual && (info.self || !info.named || !res.parts.where.found);
      lists.check.append(el('li', {}, label, `: ${info.manual ? t('anatomy.coveredText') : info.text}`,
        unclear ? el('span', { class: 'rs-flag' }, ` (${t('result.askSupplier')})`) : null));
    } else {
      lists.missing.append(el('li', {}, label, `: ${t(`parts.${part}.tip`)}`));
    }
  }
  for (const i of res.issues) if (i.kind !== 'missing') lists.improve.append(el('li', {}, issueText(i)));
  for (const u of Object.values(lists)) if (!u.children.length) u.append(el('li', { class: 'note' }, t('result.nothing')));
}

/** Tabs for the texts to copy: click, or arrow keys, Home and End (WAI-ARIA tabs pattern). */
function initTabs() {
  const tabs = $$('#out-tabs [role="tab"]');
  const select = (tab, focus) => {
    for (const x of tabs) {
      const on = x === tab;
      x.setAttribute('aria-selected', String(on));
      x.tabIndex = on ? 0 : -1;
      $(`#${x.getAttribute('aria-controls')}`).hidden = !on;
    }
    if (focus) tab.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      const n = tabs.length;
      const j = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (j === undefined) return;
      e.preventDefault();
      select(tabs[j], true);
    });
  });
}

function renderBuilder() {
  // with no claim and no facts filled in yet, step 2 shows only the box to type in and step 5 points back to it
  const b = state.b || {};
  const has = Boolean(state.claim.trim() || (state.improved && state.improved.trim())
    || ['amount', 'product', 'purpose', 'checker', 'where', 'limit'].some((k) => (b[k] || '').trim()));
  document.documentElement.classList.toggle('has-claim', has);
  built = sentences(state.b, D.rules);
  $('#o-staff').textContent = built.staff;
  $('#o-menu').textContent = built.menu;
  $('#o-limit').textContent = built.limit;
  $('#o-limit-box').hidden = !built.limit;
  $('#o-note').textContent = built.note;
  const w = $('#o-warn');
  w.textContent = built.warn;
  w.hidden = !built.warn;
  if (analysis) { renderFix(); renderResult(); }
}

function cardAnalysis() {
  return state.improved !== null && state.improved.trim() ? improvedAnalysis : analysis;
}

function renderCard() {
  $('#k-review-warn').hidden = !reviewPassed(state.k.review);
  renderTimeline($('#timeline'), state.k.last, state.k.review);
  renderFlyer($('#flyer'), { state, analysis: cardAnalysis(), built, demoMode: D.site.demoMode, questions: D.qdata.core });
  renderPrintCard($('#print-card'), state, cardAnalysis(), built, D.site.demoMode);
}

function refresh() {
  $('#claim-count').textContent = state.claim ? tn('anatomy.count', state.claim.length) : '';
  rawAnalysis = analyse(state.claim, D.rules, typeCfg());
  analysis = withCovered(rawAnalysis);
  renderAnatomy();
  renderAnswerDependent();
  renderCompare();
  renderGuest();
  renderBuilder();
  renderCard();
  updateFlow();
}

/* ---------- events ---------- */
function bind() {
  $$('.lang button').forEach((b) => b.addEventListener('click', () => { if (b.dataset.lang !== state.lang) switchLang(b.dataset.lang); }));
  // the top links fold into a menu on phones and tablets
  const menu = $('.menu-btn'), bar = $('.banner');
  const setMenu = (open) => { bar.classList.toggle('is-menu', open); menu.setAttribute('aria-expanded', String(open)); };
  menu.addEventListener('click', () => setMenu(!bar.classList.contains('is-menu')));
  $('#topnav').addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('click', (e) => { if (!bar.contains(e.target)) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && bar.classList.contains('is-menu')) { setMenu(false); menu.focus(); } });
  matchMedia('(min-width: 1061px)').addEventListener('change', () => setMenu(false));

  $('#claim').addEventListener('input', (e) => { state.claim = e.target.value; refresh(); saveSoon(); });
  $('#fix').addEventListener('focusin', autoFill);
  $('#better-use').addEventListener('click', () => {
    state.improved = $('#better-text').textContent;
    fillInputs();
    renderCompare();
    renderGuest();
    renderCard();
    save();
    flash($('#better-status'), t('fix.used'), 6000);
  });
  $('#q-use-all').addEventListener('click', () => {
    const sug = suggest(analysis, typeCfg());
    let n = 0;
    for (const q of qList()) {
      const v = q.suggest ? sug[q.suggest] : null;
      if (v && !state.answers[q.id]) { onAnswer(q.id, v); n += 1; }
    }
    flash($('#q-all-status'), t('questions.usedAll', { n }), 8000);
  });
  $('#claim-type').addEventListener('change', (e) => {
    state.claimType = e.target.value;
    renderQuestionBlock();
    refresh();
    save();
  });

  $('#ba-start').addEventListener('click', () => {
    state.improved = state.claim;
    fillInputs();
    renderCompare();
    renderCard();
    save();
    $('#improved').focus();
  });
  $('#ba-reset').addEventListener('click', () => {
    state.improved = state.claim;
    $('#improved').value = state.improved;
    renderCompare();
    renderCard();
    save();
  });
  $('#improved').addEventListener('input', (e) => { state.improved = e.target.value; renderCompare(); renderCard(); saveSoon(); });

  B_FIELDS.forEach((f) => $(`#b-${f}`).addEventListener('input', (e) => {
    state.b[f] = e.target.value;
    renderBuilder();
    renderCard();
    saveSoon();
  }));
  $('#b-fill').addEventListener('click', () => {
    if (!state.claim.trim()) { flash($('#b-fill-status'), t('builder.nothingToFill'), 4000); return; }
    fillFromAnalysis(state.b, cardAnalysis());
    fillInputs();
    renderBuilder();
    renderCard();
    save();
    flash($('#b-fill-status'), t('builder.filled'), 4000);
  });
  $$('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
    const ok = await copyText($(`#${btn.dataset.copy}`).textContent);
    if (!ok) return;
    flash($('#copy-status'), t('builder.copied'));
    // the button itself confirms, then goes back after two seconds
    btn.classList.add('is-copied');
    btn.textContent = t('builder.copiedBtn');
    clearTimeout(btn._copied);
    btn._copied = setTimeout(() => { btn.classList.remove('is-copied'); btn.textContent = t('builder.copy'); }, 2000);
  }));
  initTabs();

  K_FIELDS.forEach((f) => $(`#k-${f}`).addEventListener('input', (e) => {
    state.k[f] = e.target.value;
    renderCard();
    saveSoon();
  }));

  $('#btn-print').addEventListener('click', () => { document.documentElement.dataset.print = 'card'; renderCard(); window.print(); });
  $('#btn-flyer').addEventListener('click', () => { document.documentElement.dataset.print = 'flyer'; renderCard(); window.print(); });
  window.addEventListener('afterprint', () => { delete document.documentElement.dataset.print; });
  $('#guest-play').addEventListener('click', playGuest);
  window.addEventListener('beforeprint', renderCard);
  // never lose the last keystrokes to the debounce when the page is closed or reloaded
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
  const rec = () => record(state, cardAnalysis(), built, D.site.demoMode);
  $('#btn-json').addEventListener('click', () => {
    download(`claim-card-${today()}.json`, toJSON(rec()), 'application/json');
    flash($('#card-status'), t('card.downloaded'));
  });
  $('#btn-csv').addEventListener('click', () => {
    download(`claim-register-${today()}.csv`, toCSV(rec()), 'text/csv');
    flash($('#card-status'), t('card.downloaded'));
  });
  $('#btn-share').addEventListener('click', async () => {
    save();
    const ok = await copyText(location.href);
    flash($('#card-status'), ok ? t('card.linkCopied') : location.href, 4000);
  });

  // the main action goes straight to the claim box (without moving the answers out of the address)
  $('#hero-cta').addEventListener('click', (e) => { e.preventDefault(); goToClaim(); });

  // before and after: the split follows the range input
  $('#split-range').addEventListener('input', (e) => { $('#split').style.setProperty('--split', `${e.target.value}%`); });

  // In-page links (step nav, hero, skip link): scroll there and move focus, but leave the
  // URL hash alone, because the hash holds the visitor's answers.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    const id = a && a.getAttribute('href').slice(1);
    if (e.defaultPrevented || !id || id.includes('=')) return;
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    const head = target.matches('section') ? (target.querySelector('h2') || target) : target;
    if (!head.hasAttribute('tabindex') && !head.matches('a, button, input, textarea, select')) head.setAttribute('tabindex', '-1');
    head.focus({ preventScroll: true });
  });

  // A pasted link (or the back button) changes the hash: read it again.
  window.addEventListener('hashchange', () => {
    load();
    switchLang(state.lang);
  });
}

async function boot() {
  load();
  const [site, qdata, examples, scenarios] = await Promise.all([
    loadJSON('data/site.json'), loadJSON('data/questions.json'), loadJSON('data/claims-examples.json'), loadJSON('data/scenarios.json')
  ]);
  // one checker name for the whole page (data/site.json "checkerName")
  const globals = { checker: site.checkerName, farmer: site.exampleFarmer, domain: site.exampleDomain };
  setGlobals(globals);
  Object.assign(D, { site, qdata, examples: fill(examples, globals), scenarios: fill(scenarios, globals) });
  // the QR placeholder is a reminder for local testing only, never shown on the public site
  if (/^(localhost|127\.0\.0\.1|\[::1\])$|\.(localhost|test)$/.test(location.hostname)) $('#qr-dev').hidden = false;
  applySite();
  $('#feedback').hidden = !feedbackOn(site);
  bind();
  initDemo();
  initBio();
  initStepBar();
  // the link to the real-claims page only shows when that data file exists
  realExists().then((ok) => { $('#real-link-box').hidden = !ok; });
  await switchLang(state.lang);
  document.documentElement.classList.add('is-ready');
  motion.then((m) => m.start()).catch(() => document.documentElement.classList.remove('motion-wait'));
}

boot().catch((err) => {
  console.error(err);
  const main = $('#main');
  if (main) main.prepend(el('p', { class: 'wrap warn' }, 'ClaimCheck could not load its content files. If you opened index.html straight from disk, run a local web server instead (see README).'));
});
