// script.js — starts the app, switches pages and keeps the top bar in sync.
// Pages: #/home, #/quiz, #/domains, #/domain/<id>/<tab>, #/shortlist

import { store } from './js/store.js';
import { esc, loadIndex } from './js/ui.js';
import { homeView } from './js/home.js';
import { quizView } from './js/quiz.js';
import { exploreView } from './js/explore.js';
import { domainView } from './js/domain-view.js';
import { shortlistView, initShortlistDialog } from './js/shortlist.js';

const app = document.getElementById('app');
const PAGES = new Set(['home', 'quiz', 'domains', 'shortlist']);
let lastKey = null;
let firstRender = true;
let renderToken = 0;

/* ---------------- routing ---------------- */

async function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '').trim();
  if (!raw || raw === 'filters') return { name: 'home', key: 'home' };

  const parts = raw.split('/').filter(Boolean).map((p) => {
    try { return decodeURIComponent(p); } catch (err) { return p; }
  });
  const head = parts[0];

  if (PAGES.has(head)) {
    return { name: head, key: head === 'home' ? 'home' : parts.join('/') };
  }

  // #/domain/<id> or #/domain/<id>/<tab>
  if (head === 'domain' && parts[1]) {
    const id = parts[1];
    const tab = parts[2] || 'overview';
    return { name: 'domain', id, tab, key: `domain/${id}/${tab}` };
  }

  // Old links from the first version of this site looked like #ai or #nlp.
  try {
    const list = await loadIndex();
    if (parts.length === 1 && list.some((d) => d.id === head)) {
      const better = '#/domain/' + head;
      try { history.replaceState(null, '', better); } catch (err) { /* ignore */ }
      return { name: 'domain', id: head, tab: 'overview', key: 'domain/' + head + '/overview' };
    }
  } catch (err) { /* the error view will explain data loading problems */ }

  return { name: 'notfound', key: 'notfound/' + raw };
}

async function buildView(route) {
  switch (route.name) {
    case 'home': return homeView();
    case 'quiz': return quizView();
    case 'domains': return exploreView();
    case 'domain': return domainView(route);
    case 'shortlist': return shortlistView();
    default: return notFoundView();
  }
}

function notFoundView() {
  return {
    title: 'Page not found',
    html: `
      <div class="wrap">
        <div class="error-card">
          <p class="big-emoji" aria-hidden="true">🧭</p>
          <h1>This page wandered off the map</h1>
          <p class="muted">The address in your browser does not match any page on this site. It may be an old link or a small typo.</p>
          <div class="btn-row">
            <a class="btn btn-primary" href="#/home">Go to the home page</a>
            <a class="btn btn-ghost" href="#/domains">Explore domains</a>
          </div>
        </div>
      </div>`,
  };
}

function errorView(err) {
  console.error(err);
  const detail = err && err.message ? esc(err.message) : 'Unknown error';
  return {
    title: 'Could not load the data',
    html: `
      <div class="wrap">
        <div class="error-card">
          <p class="big-emoji" aria-hidden="true">🔌</p>
          <h1>I could not load the site’s data files</h1>
          <p>This site loads its guides from the <code>data</code> folder. Browsers block that when a file is opened by double-clicking it. Please:</p>
          <ol>
            <li>Open this folder in <strong>VS Code</strong>.</li>
            <li>Install the free <strong>Live Server</strong> extension if you have not already.</li>
            <li>Right-click <code>index.html</code> and choose <strong>Open with Live Server</strong>.</li>
          </ol>
          <p class="muted small">Technical detail: <code>${detail}</code></p>
          <a class="btn btn-primary" href="#/home">Try again</a>
        </div>
      </div>`,
  };
}

/* ---------------- top bar ---------------- */

function setActiveNav(route) {
  const active = route.name === 'domain' ? 'domains' : route.name;
  document.querySelectorAll('.mainnav a[data-nav]').forEach((a) => {
    if (a.dataset.nav === active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function effectiveTheme() {
  const set = document.documentElement.dataset.theme;
  if (set === 'light' || set === 'dark') return set;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function syncThemeButton() {
  const dark = effectiveTheme() === 'dark';
  const btn = document.getElementById('theme-toggle');
  const icon = document.getElementById('theme-icon');
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  if (icon) icon.textContent = dark ? '☀️' : '🌙';
  if (btn) { btn.setAttribute('aria-label', label); btn.title = label; }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0f0c22' : '#5b35f5');
}

function updateChrome() {
  const badge = document.getElementById('nav-shortlist-count');
  if (badge) {
    const n = store.getTopics().length;
    badge.textContent = String(n);
    badge.hidden = n === 0;
  }
  syncThemeButton();
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  store.setTheme(theme);
  syncThemeButton();
}

/* ---------------- render ---------------- */

async function render() {
  const myToken = ++renderToken;
  const route = await parseHash();

  let view;
  try {
    view = await buildView(route);
  } catch (err) {
    view = errorView(err);
  }
  if (myToken !== renderToken) return; // a newer navigation won the race

  // Each page gets its own fresh container, so event listeners from the previous
  // page are thrown away together with its DOM and can never fire twice.
  const page = document.createElement('div');
  page.innerHTML = view.html;
  app.replaceChildren(page);
  document.title = view.title ? `${view.title} · CSE Research Map` : 'CSE Research Map';
  setActiveNav(route);
  updateChrome();

  try {
    view.mount?.(page);
  } catch (err) {
    console.error(err);
  }

  const changed = route.key !== lastKey;
  lastKey = route.key;

  if (changed) {
    // Jump straight to the top; the stylesheet asks for smooth scrolling, which is wrong for a page change.
    try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (err) { window.scrollTo(0, 0); }
    if (!firstRender) {
      const h1 = app.querySelector('h1');
      if (h1) {
        h1.setAttribute('tabindex', '-1');
        h1.focus({ preventScroll: true });
      }
    }
  }
  firstRender = false;
}

/* ---------------- start ---------------- */

function init() {
  const themeBtn = document.getElementById('theme-toggle');
  themeBtn?.addEventListener('click', () => {
    applyTheme(effectiveTheme() === 'dark' ? 'light' : 'dark');
  });

  // If the user has never picked a theme, follow changes in the system setting.
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (!store.getTheme()) syncThemeButton();
  });

  // The skip link must move focus without changing the address bar:
  // the site uses the part after # for page routing, so "#main" would look like a page.
  document.querySelector('.skip-link')?.addEventListener('click', (event) => {
    event.preventDefault();
    const main = document.getElementById('main');
    if (!main) return;
    main.focus({ preventScroll: true });
    main.scrollIntoView({ block: 'start' });
  });

  store.onChange(updateChrome);
  initShortlistDialog();

  window.addEventListener('hashchange', render);
  render();
}

init();
