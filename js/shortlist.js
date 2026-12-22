// shortlist.js — compare saved thesis topics side by side, plus bookmarked papers/videos.

import { store } from './store.js';
import { esc, loadIndex, diffBadge, diffKey, toast } from './ui.js';

let indexCache = [];
let dialogReady = false;
let currentSort = 'newest';

/* ---------------- helpers ---------------- */

function approxWeeks(text) {
  const m = String(text || '').match(/(\d+(?:\.\d+)?)/);
  if (!m) return 9999;
  const n = parseFloat(m[1]);
  if (/year/i.test(text)) return n * 52;
  if (/month/i.test(text)) return n * 4.3;
  return n; // weeks
}

function sortedTopics(list) {
  const diffOrder = { beginner: 0, intermediate: 1, advanced: 2 };
  const copy = [...list];
  if (currentSort === 'difficulty') {
    copy.sort((a, b) => (diffOrder[diffKey(a.difficulty)] - diffOrder[diffKey(b.difficulty)]) || ((b.savedAt || 0) - (a.savedAt || 0)));
  } else if (currentSort === 'time') {
    copy.sort((a, b) => approxWeeks(a.time) - approxWeeks(b.time));
  } else if (currentSort === 'domain') {
    copy.sort((a, b) => String(a.domainName).localeCompare(String(b.domainName)) || String(a.title).localeCompare(String(b.title)));
  }
  return copy; // 'newest' is already sorted by store.getTopics()
}

function tableAreaHTML() {
  const list = sortedTopics(store.getTopics());
  const quiz = store.getQuiz();
  const topIds = new Set((quiz?.ranking || []).slice(0, 3).map((r) => r.id));

  const rows = list.map((t) => `
    <tr>
      <td class="sl-topic">
        <strong>${esc(t.title)}</strong>
        <small>${t.source === 'custom' ? 'My own topic' : 'From the ' + esc(t.domainName) + ' guide' + (t.subfield ? ' · ' + esc(t.subfield) : '')}</small>
      </td>
      <td>
        <a class="sl-domain" href="#/domain/${esc(t.domainId)}">${esc(t.emoji || '')} ${esc(t.domainName)}</a>
        ${topIds.has(t.domainId) ? '<br><span class="badge badge-beginner">In your quiz top 3</span>' : ''}
      </td>
      <td>${diffBadge(t.difficulty)}</td>
      <td>${esc(t.data || 'Not decided yet')}</td>
      <td>${esc(t.tools || 'Not decided yet')}</td>
      <td>${esc(t.time || 'Not decided yet')}</td>
      <td>
        <label class="sr-only" for="note-${esc(t.id)}">Your note for ${esc(t.title)}</label>
        <textarea class="note-input" id="note-${esc(t.id)}" data-note-id="${esc(t.id)}" rows="2" maxlength="400" placeholder="Add a note…">${esc(t.note || '')}</textarea>
      </td>
      <td>
        <button type="button" class="btn btn-danger btn-sm" data-remove-topic="${esc(t.id)}" aria-label="Remove “${esc(t.title)}” from the shortlist">Remove</button>
      </td>
    </tr>`).join('');

  return `
    <p class="scroll-hint">On a small screen, swipe the table sideways (or scroll inside it) to see every column. Notes save automatically when you click outside the box.</p>
    <div class="table-wrap" tabindex="0" role="region" aria-label="Shortlist comparison table, scrolls sideways">
      <table class="sl-table">
        <caption class="sr-only">Saved thesis topics compared by difficulty, data, tools and time</caption>
        <thead>
          <tr>
            <th scope="col">Topic</th>
            <th scope="col">Domain</th>
            <th scope="col">Difficulty</th>
            <th scope="col">Data needed</th>
            <th scope="col">Tools</th>
            <th scope="col">Time</th>
            <th scope="col">My note</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function bookmarksHTML(bookmarks) {
  if (!bookmarks.length) return '';
  return `
    <section class="bm-section" aria-labelledby="bm-title">
      <div class="block-head">
        <h2 id="bm-title">Bookmarked papers and videos</h2>
        <p>Things you starred while reading guides, kept here so you can find them again.</p>
      </div>
      <div class="bm-list">
        ${bookmarks.map((b) => `
          <div class="bm-item">
            <span class="badge ${b.type === 'video' ? 'badge-recent' : 'badge-survey'}">${esc(b.typeLabel || (b.type === 'video' ? 'Video' : 'Paper'))}</span>
            <div class="bm-main">
              <a class="bm-title" href="${esc(b.url)}" target="_blank" rel="noopener noreferrer">${esc(b.title)} ↗</a>
              <span class="bm-meta">${esc(b.emoji || '')} ${esc(b.domainName)} · ${esc(b.meta || '')}</span>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-remove-bookmark="${esc(b.id)}">Remove</button>
          </div>`).join('')}
      </div>
    </section>`;
}

function innerHTML() {
  const topics = store.getTopics();
  const bookmarks = store.getBookmarks();
  const quiz = store.getQuiz();
  const topIds = new Set((quiz?.ranking || []).slice(0, 3).map((r) => r.id));
  const readyDomain = indexCache.find((d) => d.hasGuide);

  const head = `
    <header class="sl-head">
      <div>
        <span class="eyebrow">Shortlist</span>
        <h1 id="sl-title" tabindex="-1">Compare your thesis ideas</h1>
        <p>Save topics from any guide (or add your own), then compare them here by difficulty, data needed, tools and time. A shortlist of three good options is easier to discuss with your supervisor than twenty vague ones.</p>
      </div>
      ${topics.length ? '<button type="button" class="btn btn-primary" data-open-topic-dialog>＋ Add my own topic</button>' : ''}
    </header>`;

  if (!topics.length) {
    return `${head}
      <section class="card empty-state">
        <p class="big-emoji" aria-hidden="true">📝</p>
        <h2>Your shortlist is empty (for now)</h2>
        <p>Nothing is saved yet, and that is completely fine. Here is how it works:</p>
        <div class="empty-steps">
          <div><b>1. Open a domain guide</b>Pick any field that looks interesting and open its “Subfields &amp; topics” tab.</div>
          <div><b>2. Press “＋ Save to shortlist”</b>Save every sample thesis question that makes you curious. You can remove it later.</div>
          <div><b>3. Compare and add your own</b>Come back here to see your saved topics side by side, add notes and add ideas of your own.</div>
        </div>
        <div class="btn-row" style="justify-content:center">
          <a class="btn btn-primary" href="#/domains">Explore domains</a>
          ${readyDomain ? `<a class="btn btn-soft" href="#/domain/${esc(readyDomain.id)}/subfields">Open the ${esc(readyDomain.name)} guide →</a>` : ''}
          <button type="button" class="btn btn-ghost" data-open-topic-dialog>＋ Add my own topic</button>
        </div>
      </section>
      ${bookmarksHTML(bookmarks)}`;
  }

  const beginnerCount = topics.filter((t) => diffKey(t.difficulty) === 'beginner').length;
  const ownCount = topics.filter((t) => t.source === 'custom').length;
  const matchedCount = topics.filter((t) => topIds.has(t.domainId)).length;

  let quizPill;
  if (quiz && topIds.size) {
    quizPill = matchedCount > 0
      ? `<span class="sl-pill quiz">✓ ${matchedCount} of your ${topics.length} topic${topics.length === 1 ? '' : 's'} ${matchedCount === 1 ? 'is' : 'are'} in your quiz top 3 · <a href="#/quiz">See result</a></span>`
      : `<span class="sl-pill quiz">None of these are in your quiz top 3 yet · <a href="#/quiz">See your matches</a></span>`;
  } else {
    quizPill = '<span class="sl-pill quiz">Tip: <a href="#/quiz">take the 3-minute quiz</a> to see which saved topics fit you best</span>';
  }

  return `${head}
    <div class="sl-summary">
      <span class="sl-pill">${topics.length} topic${topics.length === 1 ? '' : 's'} saved</span>
      <span class="sl-pill">${beginnerCount} beginner-friendly</span>
      ${ownCount ? `<span class="sl-pill">${ownCount} added by me</span>` : ''}
      ${quizPill}
    </div>
    <div class="sl-tools">
      <div class="sort-box">
        <label for="sl-sort">Sort by</label>
        <select id="sl-sort">
          <option value="newest"${currentSort === 'newest' ? ' selected' : ''}>Recently saved</option>
          <option value="difficulty"${currentSort === 'difficulty' ? ' selected' : ''}>Easiest first</option>
          <option value="time"${currentSort === 'time' ? ' selected' : ''}>Shortest time first</option>
          <option value="domain"${currentSort === 'domain' ? ' selected' : ''}>Domain A–Z</option>
        </select>
      </div>
      <span class="small muted">Difficulty, data, tools and time come from the guide’s honest estimate. Your supervisor may see them differently.</span>
    </div>
    <div id="sl-table-area">${tableAreaHTML()}</div>
    ${bookmarksHTML(bookmarks)}`;
}

function paint(root) {
  const el = root.querySelector('#shortlist-root');
  if (el) el.innerHTML = innerHTML();
}

function paintTable(root) {
  const el = root.querySelector('#sl-table-area');
  if (el) el.innerHTML = tableAreaHTML();
}

/* ---------------- "add your own topic" dialog ---------------- */

function showFormError(message) {
  const el = document.getElementById('ct-error');
  if (!el) return;
  el.textContent = message;
  el.hidden = !message;
}

export function initShortlistDialog() {
  if (dialogReady) return;
  dialogReady = true;

  const dialog = document.getElementById('topic-dialog');
  const form = document.getElementById('topic-form');
  if (!dialog || !form) return;

  dialog.addEventListener('click', (event) => {
    if (event.target.closest('[data-dialog-close]')) dialog.close();
  });
  // Click on the dark backdrop (outside the form) closes the dialog.
  dialog.addEventListener('mousedown', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    form.reset();
    showFormError('');
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const title = document.getElementById('ct-title').value.trim();
    const domainId = document.getElementById('ct-domain').value;
    if (!title) {
      showFormError('Please write a short title for your topic.');
      document.getElementById('ct-title').focus();
      return;
    }
    const meta = indexCache.find((d) => d.id === domainId);
    if (!meta) {
      showFormError('Please choose a domain from the list.');
      document.getElementById('ct-domain').focus();
      return;
    }
    const optional = (id, fallback) => (document.getElementById(id)?.value.trim() || fallback);
    const topic = {
      id: 'custom:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      domainId,
      domainName: meta.name,
      emoji: meta.emoji,
      title,
      difficulty: document.getElementById('ct-difficulty').value,
      data: optional('ct-data', 'Not decided yet'),
      tools: optional('ct-tools', 'Not decided yet'),
      time: optional('ct-time', 'Not decided yet'),
      note: optional('ct-note', ''),
      source: 'custom',
      savedAt: Date.now(),
    };
    const list = store.getTopics();
    list.push(topic);
    const ok = store.saveTopics(list);
    dialog.close();
    toast(ok ? 'Added to your shortlist.' : 'Added for this visit only (browser storage is blocked).');
    const root = document.getElementById('app');
    if (root) {
      paint(root);
      root.querySelector('#sl-title')?.focus({ preventScroll: true });
    }
  });
}

function openDialog() {
  const dialog = document.getElementById('topic-dialog');
  const select = document.getElementById('ct-domain');
  if (!dialog || !select) return;
  select.innerHTML = '<option value="">Choose a domain…</option>' + [...indexCache]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((d) => `<option value="${esc(d.id)}">${esc(d.emoji)} ${esc(d.name)}</option>`).join('');
  showFormError('');
  dialog.showModal();
  document.getElementById('ct-title')?.focus();
}

/* ---------------- view ---------------- */

export async function shortlistView() {
  indexCache = await loadIndex();

  return {
    title: 'My shortlist',
    html: '<div class="wrap" id="shortlist-root"></div>',
    mount(root) {
      const container = root.querySelector('#shortlist-root');
      if (!container) return;
      paint(root);

      container.addEventListener('click', (event) => {
        if (event.target.closest('[data-open-topic-dialog]')) {
          openDialog();
          return;
        }
        const removeTopicBtn = event.target.closest('[data-remove-topic]');
        if (removeTopicBtn) {
          store.removeTopic(removeTopicBtn.dataset.removeTopic);
          paint(root);
          root.querySelector('#sl-title')?.focus({ preventScroll: true });
          toast('Topic removed from your shortlist.');
          return;
        }
        const removeBmBtn = event.target.closest('[data-remove-bookmark]');
        if (removeBmBtn) {
          const bm = store.getBookmarks().find((b) => b.id === removeBmBtn.dataset.removeBookmark);
          if (bm) store.toggleBookmark(bm);
          paint(root);
          root.querySelector('#sl-title')?.focus({ preventScroll: true });
          toast('Bookmark removed.');
        }
      });

      container.addEventListener('change', (event) => {
        const target = event.target;
        if (target.id === 'sl-sort') {
          currentSort = target.value;
          paintTable(root);
        } else if (target.matches('textarea[data-note-id]')) {
          store.updateTopicNote(target.dataset.noteId, target.value);
          toast('Note saved.');
        }
      });
    },
  };
}
