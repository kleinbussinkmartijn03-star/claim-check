// Claim Check: page wiring. Content lives in /data and /locales.
import { initDemo, repaintDemo } from './demo.js';
import { initBio, repaintBio } from './bio.js';
import { initStepBar } from './stepbar.js';
import { loadReal } from './realclaims.js';
import { feedbackOn, renderFeedback } from './feedback.js';
import { $, $$, el, loadJSON, debounce, download, copyText, flash } from './util.js';
import { loadLocale, t, applyDom, setGlobals, fill } from './i18n.js';
import { state, load, save, UNITS, FREQS, TYPES, FORMATS } from './state.js';
import { analyse, suggest } from './anatomy.js';
import { annotated, slots, notes, statusLine } from './anatomy-view.js';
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
        $('#claim').value = state.claim;
        $('#claim-type').value = state.claimType;
        renderQuestionBlock();
        refresh();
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
    gf.append(el('span', { class: 'seg-item' }, input, el('label', { for: `gf-${f}` }, t(`guest.formats.${f}`))));
  }
  options($('#claim-type'), TYPES, (k) => t(`types.${k}`), state.claimType);
  options($('#b-unit'), UNITS, (k) => t(`units.${k}.label`), state.b.unit);
  options($('#b-freq'), FREQS, (k) => t(`freqs.${k}`), state.b.freq);
  const dns = $('#dns-list');
  dns.textContent = '';
  t('dns.items').forEach((x) => dns.append(el('li', {}, el('span', { class: 'dont-phrase' }, x),
      // the strike sits on a copy laid over the text, so the marker crosses the ink, not behind it
      el('span', { class: 'dont-strike', 'aria-hidden': 'true' }, el('span', {}, x)))));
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
    pf.hidden = true;
    fixedCount = 0;
    updateProgress();
    return;
  }
  improvedAnalysis = withCovered(analyse(state.improved, D.rules, typeCfg()));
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

function renderBuilder() {
  built = sentences(state.b, D.rules);
  $('#o-staff').textContent = built.staff;
  $('#o-menu').textContent = built.menu;
  $('#o-limit').textContent = built.limit;
  $('#o-limit-box').hidden = !built.limit;
  $('#o-note').textContent = built.note;
  const w = $('#o-warn');
  w.textContent = built.warn;
  w.hidden = !built.warn;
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
  rawAnalysis = analyse(state.claim, D.rules, typeCfg());
  analysis = withCovered(rawAnalysis);
  renderAnatomy();
  renderAnswerDependent();
  renderCompare();
  renderGuest();
  renderBuilder();
  renderCard();
}

/* ---------- events ---------- */
function bind() {
  $$('.lang button').forEach((b) => b.addEventListener('click', () => { if (b.dataset.lang !== state.lang) switchLang(b.dataset.lang); }));

  $('#claim').addEventListener('input', (e) => { state.claim = e.target.value; refresh(); saveSoon(); });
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
    if (ok) flash($('#copy-status'), t('builder.copied'));
  }));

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

  // hero (phones): try your own claim straight away
  $('#try-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#try-claim').value.trim();
    if (v) {
      state.claim = v;
      $('#claim').value = v;
      refresh();
      save();
    }
    $('#anatomy').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    $('#claim').focus({ preventScroll: true });
  });

  // before and after: the split follows the range input
  $('#split-range').addEventListener('input', (e) => { $('#split').style.setProperty('--split', `${e.target.value}%`); });

  // In-page links (step nav, hero, skip link): scroll there and move focus, but leave the
  // URL hash alone, because the hash holds the visitor's answers.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    const id = a && a.getAttribute('href').slice(1);
    if (!id || id.includes('=')) return;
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
  loadReal().then((d) => { $('#real-link-box').hidden = !d; });
  await switchLang(state.lang);
  document.documentElement.classList.add('is-ready');
  motion.then((m) => m.start()).catch(() => document.documentElement.classList.remove('motion-wait'));
}

boot().catch((err) => {
  console.error(err);
  const main = $('#main');
  if (main) main.prepend(el('p', { class: 'wrap warn' }, 'Claim Check could not load its content files. If you opened index.html straight from disk, run a local web server instead (see README).'));
});
