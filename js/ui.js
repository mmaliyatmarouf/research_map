// ui.js — small shared helpers: HTML escaping, data loading, labels, toast.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Escape text before putting it inside HTML (protects against broken markup / injected code). */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

export const TAGS = {
  math: 'Maths',
  code: 'Coding',
  hardware: 'Hardware',
  systems: 'Systems',
  people: 'People',
};

export const VIDEO_STAGES = ['Beginner', 'Intermediate', 'Advanced', 'Research & real world'];

export const PAPER_KINDS = ['Survey', 'Key older paper', 'Recent'];

/* ---------- data loading (cached, friendly errors) ---------- */

async function fetchJSON(url) {
  let res;
  try {
    res = await fetch(url, { cache: 'no-cache' });
  } catch (err) {
    const e = new Error('Could not reach ' + url);
    e.kind = 'network';
    throw e;
  }
  if (res.status === 404) {
    const e = new Error('Not found: ' + url);
    e.kind = 'notfound';
    e.status = 404;
    throw e;
  }
  if (!res.ok) {
    const e = new Error('Server error ' + res.status + ' for ' + url);
    e.kind = 'http';
    throw e;
  }
  try {
    return await res.json();
  } catch (err) {
    const e = new Error('The file ' + url + ' is not valid JSON.');
    e.kind = 'parse';
    throw e;
  }
}

let indexPromise = null;
const domainCache = new Map();

/** Short list of all domains (id, name, emoji, tagline, tags, accent, hasGuide). */
export function loadIndex() {
  if (!indexPromise) {
    indexPromise = fetchJSON('data/domains.json').catch((err) => { indexPromise = null; throw err; });
  }
  return indexPromise;
}

/** Full guide for one domain, or null when the guide has not been written yet. */
export function loadDomain(id) {
  if (domainCache.has(id)) return domainCache.get(id);
  const p = fetchJSON('data/' + encodeURIComponent(id) + '.json')
    .then((data) => {
      if (!data || data.id !== id) throw new Error('The data file for "' + id + '" is damaged.');
      return data;
    })
    .catch((err) => {
      domainCache.delete(id);
      if (err.kind === 'notfound') return null;
      throw err;
    });
  domainCache.set(id, p);
  return p;
}

/* ---------- labels and badges ---------- */

export function tagPills(tags = []) {
  return tags.map((t) => `<span class="pill pill-${esc(t)}">${esc(TAGS[t] || t)}</span>`).join('');
}

export function diffKey(difficulty) {
  const first = String(difficulty || 'Beginner').toLowerCase().split(/[^a-z]/)[0];
  return ['beginner', 'intermediate', 'advanced'].includes(first) ? first : 'beginner';
}

export function diffBadge(difficulty) {
  return `<span class="badge badge-${diffKey(difficulty)}">${esc(difficulty || 'Beginner')}</span>`;
}

export function kindKey(kind) {
  if (kind === 'Survey') return 'survey';
  if (kind === 'Recent') return 'recent';
  return 'key';
}

export function kindBadge(kind) {
  return `<span class="badge badge-${kindKey(kind)}">${esc(kind)}</span>`;
}

/** Turn every external link in a string of HTML into a safe new-tab link. */
export function ext(url, label, cls = '') {
  return `<a${cls ? ` class="${cls}"` : ''} href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
}

export function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/* ---------- toast (announced politely to screen readers) ---------- */

let toastTimer = null;
export function toast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ---------- misc ---------- */

/** Number of checkable items in a domain guide (roadmap stages + project + papers + videos). */
export function totalItems(domain) {
  return (domain.roadmap?.length || 0) + 1 + (domain.papers?.length || 0) + (domain.videos?.length || 0);
}

export function searchUrl(site, query) {
  const q = encodeURIComponent(query);
  if (site === 'scholar') return 'https://scholar.google.com/scholar?q=' + q;
  if (site === 'arxiv') return 'https://arxiv.org/search/?searchtype=all&query=' + q;
  return 'https://www.semanticscholar.org/search?q=' + q;
}
