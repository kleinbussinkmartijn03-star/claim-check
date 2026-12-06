// Spot the weak claim: a short kiosk game for the expo stand.
// Nothing is stored: no sign-in, no score, no leaderboard. State lives in memory only.
import { $, $$, el, loadJSON } from './util.js';
import { loadLocale, t, applyDom, setGlobals, fill } from './i18n.js';
import { loadReal, pick as text, reasonFor } from './realclaims.js';

const IDLE_MS = 120000;
const ROUND = 8;
let real = null; // data/claims.json when it exists: the game then uses those claims
let game = [];
let lang = 'en';
let index = -1; // -1 = start screen, game.length = end screen
let idle = null;

function setHashLang() {
  history.replaceState(null, '', `#lang=${lang}`);
}

async function setLang(l) {
  lang = l;
  await loadLocale(l);
  document.documentElement.lang = l;
  document.title = t('expo.pageTitle');
  if (real) {
    // these are not fictional claims: say what they are
    $('#banner-text').dataset.i18n = 'real.banner';
    $('.banner-short').dataset.i18n = 'real.bannerShort';
    $('.footer-bar p').dataset.i18n = 'real.endText';
  }
  $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
  $('#expo-back').setAttribute('href', `index.html#lang=${l}`);
  applyDom();
  setHashLang();
  render(false);
}

function dots() {
  return el('ol', { class: 'expo-dots', 'aria-hidden': 'true' },
    game.map((_, i) => el('li', { class: i < index ? 'is-seen' : i === index ? 'is-now' : '' })));
}

function render(moveFocus = true) {
  const screen = $('#expo-screen');
  screen.textContent = '';
  if (index < 0) {
    screen.append(el('div', { class: 'expo-card' },
      el('h1', { id: 'expo-h', tabindex: '-1' }, t('expo.title')),
      el('p', { class: 'expo-lead' }, real ? t('real.gameLead', { n: game.length }) : t('expo.lead')),
      el('button', { type: 'button', class: 'btn', id: 'expo-start', onclick: () => go(0) }, t('expo.start'))));
  } else if (index >= game.length) {
    screen.append(el('div', { class: 'expo-card' },
      el('h1', { id: 'expo-h', tabindex: '-1' }, real ? t('real.endTitle') : t('expo.endTitle')),
      el('p', { class: 'expo-lead' }, real ? t('real.endText') : t('expo.endText')),
      el('button', { type: 'button', class: 'btn', id: 'expo-again', onclick: () => go(0) }, t('expo.again'))));
  } else if (real) {
    renderReal(screen, game[index]);
  } else {
    const item = game[index];
    const loc = item[lang] || item.en;
    const claim = el('p', { class: 'expo-claim', id: 'expo-claim' });
    loc.parts.forEach((part, pi) => {
      part.t.split(/(\s+)/).forEach((w) => {
        if (!w) return;
        if (/^\s+$/.test(w) || /^[\p{P}]+$/u.test(w)) { claim.append(w); return; }
        claim.append(el('button', { type: 'button', class: 'word', 'data-part': pi, 'data-weak': part.weak ? '1' : '0', onclick: (e) => pick(e.currentTarget) }, w));
      });
    });
    screen.append(el('div', { class: 'expo-card' },
      el('h1', { class: 'visually-hidden' }, t('expo.title')),
      dots(),
      el('p', { class: 'expo-count', id: 'expo-h', tabindex: '-1' }, t('expo.counter', { n: index + 1, total: game.length })),
      el('p', { class: 'expo-tap', id: 'expo-tap' }, t('expo.tap')),
      claim,
      el('div', { id: 'expo-feedback', 'aria-live': 'polite' })));
  }
  if (moveFocus) $('#expo-h')?.focus();
}

/** A scanned claim: the visitor taps a type; then the coding and its one-line reason. */
function renderReal(screen, item) {
  screen.append(el('div', { class: 'expo-card' },
    el('h1', { class: 'visually-hidden' }, t('expo.title')),
    dots(),
    el('p', { class: 'expo-count', id: 'expo-h', tabindex: '-1' }, t('expo.counter', { n: index + 1, total: game.length })),
    el('p', { class: 'expo-tap', id: 'expo-tap' }, t('real.lead2')),
    item.retailer ? el('p', { class: 'expo-src' }, item.retailer) : null,
    el('p', { class: 'expo-claim', id: 'expo-claim', lang: item.lang === 'en' ? 'en' : 'nl' }, item.text),
    item.textKind === 'summary' ? el('p', { class: 'expo-src' }, t('real.summaryNote')) : null,
    el('div', { class: 'expo-types', role: 'group', 'aria-labelledby': 'expo-tap' }, Object.entries(real.types).map(([key, v]) =>
      el('button', { type: 'button', class: 'type-btn', 'data-type': key, onclick: (e) => choose(e.currentTarget, item) }, el('b', {}, key), ' ', text(v.label, lang)))),
    el('div', { id: 'expo-feedback', 'aria-live': 'polite' })));
}

function choose(btn, item) {
  bump();
  const right = btn.dataset.type === item.type;
  $$('.type-btn').forEach((b) => { b.disabled = true; b.classList.toggle('is-coded', b.dataset.type === item.type); });
  btn.classList.add('is-picked');
  after(el('div', { class: `expo-feedback ${right ? 'is-right' : 'is-wrong'}` },
    el('strong', {}, right ? t('real.right') : t('real.other')),
    el('span', { class: 'expo-type' }, t('real.codedAs', { type: `${item.type}: ${text(real.types[item.type]?.label, lang)}` })),
    el('p', { class: 'expo-why' }, reasonFor(item, lang) || t('real.noReason'))));
}

/** The answer, then one button to go on. */
function after(box) {
  const last = index === game.length - 1;
  const fb = $('#expo-feedback');
  const next = el('button', { type: 'button', class: 'btn', id: 'expo-next', onclick: () => go(index + 1) }, last ? t('expo.finish') : t('expo.next'));
  fb.append(box, next);
  next.focus({ preventScroll: true });
  fb.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function pick(btn) {
  bump();
  const item = game[index];
  const loc = item[lang] || item.en;
  const right = btn.dataset.weak === '1';
  $$('#expo-claim .word').forEach((w) => {
    w.disabled = true;
    if (w.dataset.weak === '1') w.classList.add('is-weak');
  });
  btn.classList.add('is-picked');
  after(el('div', { class: `expo-feedback ${right ? 'is-right' : 'is-wrong'}` },
    el('strong', {}, right ? t('expo.right') : t('expo.notQuite')),
    el('span', { class: 'expo-type' }, t(`expo.types.${item.type}`)),
    el('p', { class: 'expo-why' }, loc.why),
    el('p', { class: 'expo-better' }, el('b', {}, t('expo.better')), ' ', loc.better)));
}

/** A new random round of the scanned claims. */
function deal() {
  const pool = real.claims.filter((c) => real.types[c.type]);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  game = pool.slice(0, ROUND);
}

function go(i) {
  bump();
  if (real && i === 0) deal();
  index = i;
  render();
}

function reset() {
  index = -1;
  render();
}

function bump() {
  clearTimeout(idle);
  idle = setTimeout(() => { if (index !== -1) reset(); }, IDLE_MS);
}

async function boot() {
  const m = /lang=(en|nl)/.exec(location.hash);
  lang = m ? m[1] : ((navigator.language || '').toLowerCase().startsWith('nl') ? 'nl' : 'en');
  const [data, site] = await Promise.all([loadJSON('data/claims-examples.json'), loadJSON('data/site.json')]);
  const globals = { checker: site.checkerName, farmer: site.exampleFarmer, domain: site.exampleDomain };
  setGlobals(globals);
  game = fill(data.game || [], globals);
  real = await loadReal();
  if (real && !real.claims.some((c) => real.types[c.type])) real = null;
  if (real) deal();
  $$('.lang button').forEach((b) => b.addEventListener('click', () => { bump(); setLang(b.dataset.lang); }));
  $('#expo-reset').addEventListener('click', reset);
  ['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, bump, { passive: true }));
  await setLang(lang);
  document.documentElement.classList.add('is-ready');
}

boot().catch((e) => console.error(e));
