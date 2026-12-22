// explore.js — browse, search and filter all domains.

import { store } from './store.js';
import { esc, loadIndex, tagPills, TAGS } from './ui.js';

let query = '';
let family = 'all';
let sort = 'default';

function cardHTML(d, score) {
  const totals = store.getTotals();
  const total = totals[d.id] || 0;
  const done = store.doneCountFor(d.id);
  const visited = !!store.getVisited()[d.id];
  const pct = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
  const status = d.hasGuide
    ? '<span class="status status-ready">Full guide</span>'
    : '<span class="status status-soon">Guide coming soon</span>';

  return `
    <a class="dcard" href="#/domain/${esc(d.id)}" style="--acc:${esc(d.accent || '#5b35f5')}">
      <div class="dcard-top">
        <span class="dcard-emoji" aria-hidden="true">${esc(d.emoji)}</span>
        ${status}
      </div>
      <h3>${esc(d.name)}</h3>
      <p>${esc(d.tagline)}</p>
      <div class="tagrow">
        ${tagPills(d.tags)}
        ${score != null ? `<span class="pill" style="background:var(--good-bg);color:var(--good)">${score}% quiz match</span>` : ''}
        ${visited ? '<span class="pill" style="background:var(--green-bg, var(--good-bg));color:var(--good)">Visited</span>' : ''}
      </div>
      <div class="dcard-foot">
        ${total
          ? `<div class="dcard-progress"><div class="bar" role="progressbar" aria-label="Your progress in ${esc(d.name)}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><i style="width:${pct}%"></i></div><span>${done}/${total} done</span></div>`
          : '<span></span>'}
        <span class="dcard-go">${d.hasGuide ? 'Open guide →' : 'Preview →'}</span>
      </div>
    </a>`;
}

export async function exploreView() {
  const index = await loadIndex();
  const quiz = store.getQuiz();
  const hasQuiz = !!(quiz && Array.isArray(quiz.ranking));
  if (sort === 'match' && !hasQuiz) sort = 'default';

  const familyChips = [['all', 'Everything'], ...Object.entries(TAGS)];

  const html = `
    <div class="wrap">
      <header class="page-head">
        <span class="eyebrow">Domain exploration</span>
        <h1>Explore ${index.length} CSE research domains</h1>
        <p class="lead">Search by name or keyword, filter by what you enjoy, and open a card to see its guide. Cards marked “Guide coming soon” show a short preview and paper-search links for now.</p>
      </header>

      <div class="toolbar">
        <div class="search-box">
          <span class="search-ico" aria-hidden="true">🔍</span>
          <label class="sr-only" for="explore-search">Search domains</label>
          <input id="explore-search" type="search" placeholder="Search: robot, Bangla, security, chip…" value="${esc(query)}" autocomplete="off">
        </div>
        <div class="sort-box">
          <label for="explore-sort">Sort by</label>
          <select id="explore-sort">
            <option value="default"${sort === 'default' ? ' selected' : ''}>Default order</option>
            <option value="az"${sort === 'az' ? ' selected' : ''}>Name A–Z</option>
            ${hasQuiz ? `<option value="match"${sort === 'match' ? ' selected' : ''}>Best quiz match</option>` : ''}
          </select>
        </div>
      </div>

      <div class="chips" role="group" aria-label="Filter by interest" id="explore-chips">
        ${familyChips.map(([key, label]) => `<button type="button" class="chip" data-family="${key}" aria-pressed="${family === key}">${esc(label)}</button>`).join('')}
      </div>

      <p class="results-line" id="explore-count" role="status"></p>
      <div class="dcards" id="explore-list"></div>
    </div>`;

  function paintList() {
    const listEl = document.querySelector('#explore-list');
    const countEl = document.querySelector('#explore-count');
    if (!listEl || !countEl) return;

    const currentQuiz = store.getQuiz();
    const scoreMap = new Map((currentQuiz?.ranking || []).map((r) => [r.id, r.score]));
    const q = query.trim().toLowerCase();

    let list = index.filter((d) => family === 'all' || d.tags.includes(family));
    if (q) {
      list = list.filter((d) => {
        const haystack = [
          d.id, d.name, d.tagline,
          ...(d.tags || []).map((t) => TAGS[t] || t),
          ...(d.keywords || []),
        ].join(' ').toLowerCase();
        return haystack.includes(q);
      });
    }
    if (sort === 'az') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === 'match') list = [...list].sort((a, b) => (scoreMap.get(b.id) ?? -1) - (scoreMap.get(a.id) ?? -1));

    const bits = [`${list.length} of ${index.length} domains`];
    if (family !== 'all') bits.push(`in ${TAGS[family]}`);
    if (q) bits.push(`matching “${query.trim()}”`);
    countEl.textContent = bits.join(' ');

    if (!list.length) {
      listEl.innerHTML = `
        <div class="empty-panel" style="grid-column:1/-1">
          <p class="big-emoji" aria-hidden="true">🔍</p>
          <h2>No domains match that search</h2>
          <p class="muted">Try a shorter word like “robot”, or clear the filters and search again.</p>
          <button class="btn btn-soft" type="button" data-clear>Clear search and filters</button>
        </div>`;
      return;
    }

    listEl.innerHTML = list.map((d) => cardHTML(d, sort === 'match' ? scoreMap.get(d.id) : (scoreMap.get(d.id) ?? null))).join('');
  }

  return {
    title: 'Explore domains',
    html,
    mount(root) {
      const searchEl = root.querySelector('#explore-search');
      const sortEl = root.querySelector('#explore-sort');
      const chipsEl = root.querySelector('#explore-chips');

      searchEl?.addEventListener('input', () => {
        query = searchEl.value;
        paintList();
      });

      sortEl?.addEventListener('change', () => {
        sort = sortEl.value;
        paintList();
      });

      chipsEl?.addEventListener('click', (event) => {
        const chip = event.target.closest('[data-family]');
        if (!chip) return;
        family = chip.dataset.family;
        chipsEl.querySelectorAll('[data-family]').forEach((c) => {
          c.setAttribute('aria-pressed', String(c.dataset.family === family));
        });
        paintList();
      });

      root.addEventListener('click', (event) => {
        if (!event.target.closest('[data-clear]')) return;
        query = '';
        family = 'all';
        sort = 'default';
        if (searchEl) searchEl.value = '';
        if (sortEl) sortEl.value = 'default';
        chipsEl?.querySelectorAll('[data-family]').forEach((c) => {
          c.setAttribute('aria-pressed', String(c.dataset.family === 'all'));
        });
        paintList();
        searchEl?.focus();
      });

      paintList();
    },
  };
}
