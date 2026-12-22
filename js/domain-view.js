// domain-view.js — one full domain guide, split into tabs:
// overview · learn · subfields · papers · videos · people · future

import { store } from './store.js';
import {
  esc, loadIndex, loadDomain, tagPills, diffBadge, diffKey, kindBadge, ext,
  fmtDate, toast, totalItems, searchUrl, VIDEO_STAGES, PAPER_KINDS,
} from './ui.js';

const TABS = [
  ['overview', 'Overview'],
  ['learn', 'A–Z Lessons'],
  ['subfields', 'Subfields & topics'],
  ['papers', 'Papers'],
  ['videos', 'Videos'],
  ['people', 'People & venues'],
  ['future', 'Future & ethics'],
];

const TILE_COLORS = ['var(--pill-math-bg)', 'var(--pill-code-bg)', 'var(--pill-hardware-bg)', 'var(--pill-systems-bg)', 'var(--pill-people-bg)', 'var(--bg-2)'];
const LETTERS = 'ABCDEFGH';

function initials(name) {
  const parts = String(name).split(/\s+/).filter((p) => p && !/^(dr|prof|sir)\.?$/i.test(p));
  const first = parts[0]?.[0] || '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

function domainAccent(meta, domain) {
  return (domain && domain.accent) || meta.accent || '#5b35f5';
}

/* ====================================================================== */
/* Preview shown while a domain's guide has not been written yet          */
/* ====================================================================== */

function previewView(meta, index) {
  const acc = meta.accent || '#5b35f5';
  const name = meta.name;
  const ready = index.filter((d) => d.hasGuide && d.id !== meta.id);
  const scholar = searchUrl('scholar', name + ' survey');
  const arxiv = searchUrl('arxiv', name + ' survey');

  const html = `
    <div class="wrap">
      <nav class="crumbs" aria-label="Breadcrumb">
        <a href="#/domains">Explore</a><span aria-hidden="true">/</span><span aria-current="page">${esc(name)}</span>
      </nav>

      <header class="dhero" style="--acc:${esc(acc)}">
        <div class="dhero-main">
          <span class="dhero-emoji" aria-hidden="true">${esc(meta.emoji)}</span>
          <h1>${esc(name)}</h1>
          <p class="dhero-tag">${esc(meta.tagline)}</p>
          <div class="tagrow">${tagPills(meta.tags)}</div>
        </div>
      </header>

      <section class="preview-box" aria-labelledby="preview-title">
        <span class="status status-soon">Guide coming soon</span>
        <h2 id="preview-title" style="margin-top:12px">The full A–Z guide for ${esc(name)} is not written yet</h2>
        <p class="muted">This domain is on the map, and its complete guide is being added in a later batch: lessons, subfields with thesis questions, checked papers, videos for each stage, people, venues and honest concerns. Guides are written and checked by hand, so they arrive one or two at a time.</p>
        <p class="muted">Nothing here is auto-generated. A guide appears only after every paper, video and other link has been opened and checked.</p>

        <h3>What you can do now</h3>
        <ul>
          <li><strong>Use the quiz.</strong> If this domain matches your interests, it will appear in your top results with reasons. <a href="#/quiz">Take the quiz</a>.</li>
          <li><strong>Search for surveys yourself</strong> (a survey summarises many studies and is the best first read):
            <span class="btn-row" style="margin-top:6px">${ext(scholar, 'Google Scholar: ' + name + ' survey ↗', 'link-chip')}${ext(arxiv, 'arXiv: ' + name + ' survey ↗', 'link-chip')}</span>
          </li>
          ${ready.length ? `<li><strong>Read a finished guide</strong> in the meantime:
            <span class="btn-row" style="margin-top:6px">${ready.map((d) => `<a class="link-chip" href="#/domain/${esc(d.id)}">${esc(d.emoji)} ${esc(d.name)}</a>`).join('')}</span>
          </li>` : ''}
        </ul>

        <div class="btn-row" style="margin-top:18px">
          <a class="btn btn-primary" href="#/domains">← Back to all domains</a>
          <a class="btn btn-ghost" href="#/quiz">Take the interest quiz</a>
        </div>
      </section>
    </div>`;

  return {
    title: name,
    html,
    // Opening a preview still counts as exploring a domain, so the home-page
    // journey step ticks off and the card is marked as visited.
    mount() { store.markVisited(meta.id); },
  };
}

/* ====================================================================== */
/* Full guide                                                             */
/* ====================================================================== */

export async function domainView(route) {
  const index = await loadIndex();
  const meta = index.find((d) => d.id === route.id);
  if (!meta) {
    return {
      title: 'Domain not found',
      html: `
        <div class="wrap"><div class="error-card">
          <p class="big-emoji" aria-hidden="true">🗺️</p>
          <h1>I could not find that domain</h1>
          <p class="muted">The address “${esc(route.id)}” is not one of the ${index.length} domains on this map.</p>
          <a class="btn btn-primary" href="#/domains">Explore all domains</a>
        </div></div>`,
    };
  }

  if (!meta.hasGuide) return previewView(meta, index);
  const domain = await loadDomain(meta.id);
  if (!domain) return previewView(meta, index);

  const id = domain.id;
  const acc = domainAccent(meta, domain);
  const tab = TABS.some(([key]) => key === route.tab) ? route.tab : 'overview';
  const tabLabel = TABS.find(([key]) => key === tab)[1];

  /* ---- progress bookkeeping ---- */
  const total = totalItems(domain);
  store.setTotal(id, total);
  store.markVisited(id);
  const doneCount = store.doneCountFor(id);
  const pct = total ? Math.min(100, Math.round((doneCount / total) * 100)) : 0;

  const stageKey = (s) => `${id}:${s.id}`;
  const projectKey = `${id}:project`;
  const paperKey = (p) => `${id}:paper:${p.id}`;
  const videoKey = (v) => `${id}:video:${v.id}`;

  const bookmarked = (itemId) => store.isBookmarked(itemId);
  const savedTopic = (topicId) => store.isTopicSaved(`${id}:${topicId}`);

  const checkButton = (key, todoText, doneText, pressed) => `
    <button type="button" class="check-btn" data-toggle-done data-key="${esc(key)}" aria-pressed="${pressed}" data-todo-text="${esc(todoText)}" data-done-text="${esc(doneText)}">
      <span class="check-label">${esc(pressed ? doneText : todoText)}</span>
    </button>`;

  const bookmarkButton = (type, itemId, pressed) => `
    <button type="button" class="bookmark-btn" data-bookmark data-bookmark-type="${esc(type)}" data-bookmark-id="${esc(itemId)}" aria-pressed="${pressed}" data-todo-text="☆ Bookmark" data-done-text="★ Bookmarked">
      <span class="bookmark-label">${pressed ? '★ Bookmarked' : '☆ Bookmark'}</span>
    </button>`;

  /* ---------------- tab panels ---------------- */

  function overviewHTML() {
    const ov = domain.overview;
    return `
      <div class="block prose">
        <div class="block-head"><h2>What is ${esc(domain.name)}?</h2></div>
        ${ov.what.map((p) => `<p>${esc(p)}</p>`).join('')}
      </div>

      <div class="block">
        <div class="lead-card" style="--acc:${esc(acc)}">
          <h3>What a thesis in this area looks like</h3>
          <p>${esc(ov.thesisLooksLike)}</p>
        </div>
      </div>

      <div class="block two-col">
        <div class="card fit-card">
          <h3><span aria-hidden="true">😍</span> You might enjoy it if…</h3>
          <ul>${ov.likes.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
        </div>
        <div class="card fit-card meh">
          <h3><span aria-hidden="true">🤔</span> It may not be your thing if…</h3>
          <ul>${ov.dislikes.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
        </div>
      </div>

      <div class="block">
        <div class="block-head"><h2>At a glance</h2></div>
        <div class="glance-grid">
          ${ov.glance.map((g) => `<div class="glance"><b>${esc(g.label)}</b><span>${esc(g.value)}</span></div>`).join('')}
        </div>
        <div class="start-card">
          <p><strong>Where next?</strong> Learn the basics step by step, or jump straight to thesis questions you can save and compare.</p>
          <div class="btn-row">
            <a class="btn btn-primary btn-sm" href="#/domain/${esc(id)}/learn">Start the learning path →</a>
            <a class="btn btn-soft btn-sm" href="#/domain/${esc(id)}/subfields">See thesis questions</a>
          </div>
        </div>
      </div>`;
  }

  function learnHTML() {
    const pj = domain.practiceProject;
    const pjDone = store.isDone(projectKey);
    return `
      <div class="block">
        <div class="block-head">
          <h2>Prerequisites: what to know first</h2>
          <p>You do not need to master all of these before starting. Learn each one just in time, as your roadmap needs it.</p>
        </div>
        <div class="mini-grid">
          ${domain.prerequisites.map((p, i) => `<div class="mini-card"><span class="mini-num" aria-hidden="true">${i + 1}</span><div><h3>${esc(p.name)}</h3><p>${esc(p.why)}</p></div></div>`).join('')}
        </div>
      </div>

      <div class="block">
        <div class="block-head">
          <h2>Core concepts from A to Z</h2>
          <p>These are the words you will meet in almost every paper and video. Each one is explained in plain English.</p>
        </div>
        <dl class="concept-grid">
          ${domain.coreConcepts.map((c) => `<div class="concept"><dt>${esc(c.term)}</dt><dd>${esc(c.explain)}</dd></div>`).join('')}
        </dl>
      </div>

      <div class="block">
        <div class="block-head">
          <h2>Real examples</h2>
          <p>Places where this field already changed something. Links go to the original papers or official pages.</p>
        </div>
        <div class="example-grid">
          ${domain.realExamples.map((ex, i) => `
            <article class="example" style="--tile:${esc(acc)}">
              <h3>${esc(ex.title)}</h3>
              <p>${esc(ex.text)}</p>
              ${ex.links?.length ? `<div class="example-links">${ex.links.map((l) => ext(l.url, l.label + ' ↗', 'link-chip')).join('')}</div>` : ''}
            </article>`).join('')}
        </div>
      </div>

      <div class="block">
        <div class="block-head">
          <h2>Tools people use</h2>
          <p>All of these are free to start with. You do not need a powerful computer for most of them.</p>
        </div>
        <div class="tool-grid">
          ${domain.tools.map((t) => `<div class="tool">${ext(t.url, t.name + ' ↗')}<p>${esc(t.use)}</p></div>`).join('')}
        </div>
      </div>

      <div class="block">
        <div class="block-head">
          <h2>Your roadmap from beginner to advanced</h2>
          <p>Three stages, from your first week to a thesis-level question. Tick a stage when you can honestly do what it says.</p>
        </div>
        <div class="stages">
          ${domain.roadmap.map((s, i) => {
            const key = stageKey(s);
            const done = store.isDone(key);
            return `
            <article class="stage${done ? ' is-done' : ''}" data-item-card>
              <div class="stage-head">
                <span class="stage-badge">Stage ${i + 1} · ${esc(s.stage)}</span>
                <span class="stage-dur">${esc(s.duration)}</span>
                ${checkButton(key, 'Mark stage done', 'Stage done', done)}
              </div>
              <h3>${esc(s.title)}</h3>
              <div class="stage-grid">
                <div>
                  <h4>What to learn</h4>
                  <ul>${s.learn.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
                </div>
                <div class="stage-build">
                  <h4>What to build</h4>
                  <p>${esc(s.build)}</p>
                </div>
              </div>
            </article>`;
          }).join('')}
        </div>
      </div>

      <div class="block">
        <div class="block-head">
          <h2>Practice project</h2>
          <p>A small starter project to prove to yourself that you can do this. It is not your thesis, it is your warm-up.</p>
        </div>
        <article class="project${pjDone ? ' is-done' : ''}" data-item-card style="--acc:${esc(acc)}">
          <div class="project-head">
            <h3>🛠️ ${esc(pj.title)}</h3>
            <span class="badge badge-${diffKey(pj.level)}">${esc(pj.level)}</span>
            <span class="badge badge-plain">⏱ ${esc(pj.time)}</span>
            ${checkButton(projectKey, 'Mark project done', 'Project done', pjDone)}
          </div>
          <div class="project-body">
            <div>
              <h4>The goal</h4>
              <p class="project-goal">${esc(pj.goal)}</p>
              <h4>You need</h4>
              <div class="need-chips">${pj.youNeed.map((n) => `<span>${esc(n)}</span>`).join('')}</div>
              <h4>Steps</h4>
              <ol class="steps">
                ${pj.steps.map((s, i) => `<li><b>${i + 1}. ${esc(s.title)}</b>${esc(s.text)}</li>`).join('')}
              </ol>
            </div>
            <div>
              <h4>What you will learn</h4>
              <ul class="learn-list">${pj.learn.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
              <div class="stage-build">
                <h4>Finished?</h4>
                <p>When your project runs and you can explain the result in five sentences, press “Mark project done”. It counts towards your progress bar.</p>
              </div>
            </div>
          </div>
        </article>
      </div>`;
  }

  function subfieldsHTML() {
    return `
      <div class="block">
        <div class="notice">
          <span class="notice-ico" aria-hidden="true">💡</span>
          <p>Each subfield below has sample thesis questions with honest tags for difficulty, data, tools and time. Press <strong>Save to shortlist</strong> on the ones that excite you — you can compare them side by side on the <a href="#/shortlist">Shortlist</a> page. These questions are starting points to discuss with your supervisor, not ready-made proposals.</p>
        </div>
      </div>
      <div class="subfield-list">
        ${domain.subfields.map((sf, i) => `
          <article class="subfield" id="sf-${esc(sf.id)}">
            <div class="sf-head">
              <span class="sf-letter" style="--tile-bg:${TILE_COLORS[i % TILE_COLORS.length]}" aria-hidden="true">${LETTERS[i] || i + 1}</span>
              <h3>${esc(sf.name)}</h3>
            </div>
            <p>${esc(sf.explain)}</p>
            <div class="sf-topics">
              <h4>Sample thesis questions</h4>
              <div class="topic-list">
                ${sf.topics.map((t) => {
                  const saved = savedTopic(t.id);
                  return `
                  <div class="topic">
                    <div class="topic-head">
                      <h4>${esc(t.title)}</h4>
                      <button type="button" class="save-btn" data-save-topic data-sf="${esc(sf.id)}" data-topic="${esc(t.id)}" aria-pressed="${saved}">
                        <span class="save-label">${saved ? '✓ Saved' : '＋ Save to shortlist'}</span>
                      </button>
                    </div>
                    <div class="topic-meta">
                      <div><b>Difficulty</b>${diffBadge(t.difficulty)}</div>
                      <div><b>Data needed</b>${esc(t.data)}</div>
                      <div><b>Tools</b>${esc(t.tools)}</div>
                      <div><b>Time</b>${esc(t.time)}</div>
                    </div>
                    <p class="topic-why"><b>Why it works as a thesis:</b> ${esc(t.why)}</p>
                  </div>`;
                }).join('')}
              </div>
            </div>
            <div class="findmore">
              <span class="findmore-label">Find more papers on ${esc(sf.name)}:</span>
              ${(sf.findMore || []).map((l) => ext(l.url, l.label + ' ↗', 'link-chip')).join('')}
            </div>
          </article>`).join('')}
      </div>`;
  }

  function papersHTML() {
    const presentKinds = ['All', ...PAPER_KINDS.filter((k) => domain.papers.some((p) => p.kind === k))];
    return `
      <div class="block">
        <div class="notice">
          <span class="notice-ico" aria-hidden="true">📌</span>
          <p><strong>This is a hand-picked starting list, not every paper in ${esc(domain.name)}.</strong> It mixes beginner-friendly surveys, key older papers and recent work. To search further, use the “Find more papers” links inside each subfield on the <a href="#/domain/${esc(id)}/subfields">Subfields &amp; topics</a> tab.</p>
        </div>
        <div class="paper-filters chips mark" role="group" aria-label="Filter papers by type">
          ${presentKinds.map((k) => `<button type="button" class="chip" data-paper-filter="${esc(k)}" aria-pressed="${k === 'All'}">${esc(k === 'All' ? 'All papers' : k)}</button>`).join('')}
        </div>
        <p class="results-line" data-paper-count role="status">Showing ${domain.papers.length} of ${domain.papers.length} papers.</p>
        <div class="papers">
          ${domain.papers.map((p) => {
            const key = paperKey(p);
            const read = store.isDone(key);
            const bm = bookmarked(`paper:${id}:${p.id}`);
            return `
            <article class="paper${read ? ' is-read' : ''}" data-item-card data-kind="${esc(p.kind)}">
              <div class="paper-top">
                ${kindBadge(p.kind)}
                ${diffBadge(p.difficulty)}
                <span class="paper-year">${esc(p.year)}</span>
              </div>
              <h3 class="paper-title"><a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.title)} ↗</a></h3>
              <p class="paper-meta">${esc(p.authors)} · <em>${esc(p.venue)}</em></p>
              <p class="paper-summary">${esc(p.summary)}</p>
              <p class="paper-why"><b>Why read it:</b> ${esc(p.why)}</p>
              <div class="paper-actions">
                <a class="btn btn-soft btn-sm" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Read the paper (${esc(p.linkLabel)}) ↗</a>
                ${checkButton(key, 'Mark as read', 'Read', read)}
                ${bookmarkButton('paper', p.id, bm)}
              </div>
            </article>`;
          }).join('')}
        </div>
      </div>`;
  }

  function videosHTML() {
    const groups = VIDEO_STAGES
      .map((stage) => ({ stage, items: domain.videos.filter((v) => v.stage === stage) }))
      .filter((g) => g.items.length);
    return `
      <div class="block">
        <div class="notice">
          <span class="notice-ico" aria-hidden="true">🎬</span>
          <p>Videos are grouped by stage. Each link opens the exact video on YouTube in a new tab (no search pages), and every video was checked to exist with the title and channel shown. Different people learn differently: if one video does not click, try the next one.</p>
        </div>
        ${groups.map((g) => `
          <section class="vgroup" aria-label="${esc(g.stage)} videos">
            <div class="vgroup-head">
              <h3>${esc(g.stage)}</h3>
              <span>${g.items.length} video${g.items.length === 1 ? '' : 's'}</span>
            </div>
            <div class="video-grid">
              ${g.items.map((v) => {
                const key = videoKey(v);
                const watched = store.isDone(key);
                const bm = bookmarked(`video:${id}:${v.id}`);
                return `
                <article class="video${watched ? ' is-read' : ''}" data-item-card>
                  <a class="play" href="${esc(v.url)}" target="_blank" rel="noopener noreferrer" aria-label="Watch on YouTube: ${esc(v.title)}">▶</a>
                  <div class="video-body">
                    <h4 class="video-title"><a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">${esc(v.title)} ↗</a></h4>
                    <p class="video-meta">${esc(v.channel)} · YouTube</p>
                    <p class="video-why">${esc(v.why)}</p>
                    <div class="video-actions">
                      ${checkButton(key, 'Mark watched', 'Watched', watched)}
                      ${bookmarkButton('video', v.id, bm)}
                    </div>
                  </div>
                </article>`;
              }).join('')}
            </div>
          </section>`).join('')}
      </div>`;
  }

  function peopleHTML() {
    return `
      <div class="block">
        <div class="block-head">
          <h2>People who shaped ${esc(domain.name)}</h2>
          <p>A few researchers and engineers whose work you will keep hearing about. Each link goes to an official page or profile.</p>
        </div>
        <div class="people-grid">
          ${domain.people.map((p) => `
            <article class="person">
              <div class="avatar" aria-hidden="true">${esc(initials(p.name))}</div>
              <h3>${esc(p.name)}</h3>
              <p class="person-role">${esc(p.role)}</p>
              <p class="person-text">${esc(p.contribution)}</p>
              ${p.link ? ext(p.link.url, p.link.label + ' ↗') : ''}
            </article>`).join('')}
        </div>
      </div>

      <div class="block">
        <div class="block-head">
          <h2>Main journals and conferences</h2>
          <p>A <strong>conference</strong> is an event where researchers present papers; a <strong>journal</strong> is a periodical that publishes papers over time. In computing, both matter, and top conferences are often as respected as top journals. Publishing in these is hard, so do not panic if your first target is a local or student venue.</p>
        </div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Journals and conferences table">
          <table class="vtable">
            <caption class="sr-only">Main journals and conferences in ${esc(domain.name)}</caption>
            <thead>
              <tr><th scope="col">Name</th><th scope="col">Type</th><th scope="col">What it covers</th><th scope="col">Official link</th></tr>
            </thead>
            <tbody>
              ${domain.venues.map((v) => `
                <tr>
                  <td class="venue-name">${esc(v.name)}</td>
                  <td><span class="type-chip">${esc(v.type)}</span></td>
                  <td>${esc(v.scope)}</td>
                  <td>${ext(v.url, 'Official site ↗')}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <p class="checked-note">Official links checked on ${fmtDate(domain.checked)}.</p>
      </div>`;
  }

  function futureHTML() {
    return `
      <div class="block">
        <div class="block-head">
          <h2>Where ${esc(domain.name)} is heading</h2>
          <p>Future directions are not predictions. They are active areas where many researchers are currently publishing.</p>
        </div>
        <ul class="bullets">
          ${domain.futureDirections.map((f) => `<li>${esc(f)}</li>`).join('')}
        </ul>
      </div>

      <div class="block">
        <div class="block-head">
          <h2>Open problems worth a thesis</h2>
          <p>“Open problems” are questions that do not have a complete answer yet. You cannot solve them fully in one thesis, but you can take a small honest bite. That is exactly what a good thesis does.</p>
        </div>
        <ol class="bullets num">
          ${domain.openProblems.map((p) => `<li>${esc(p)}</li>`).join('')}
        </ol>
      </div>

      <div class="block">
        <div class="block-head">
          <h2>Ethics and practical concerns</h2>
          <p>Good research thinks about who could be helped or hurt, not only about accuracy numbers. These points are also great material for the “Ethics” and “Limitations” sections of your thesis.</p>
        </div>
        <div class="concern-grid">
          <div class="ethics-card">
            <h3>⚠️ Think about this</h3>
            <ul class="bullets warn">
              ${domain.ethicsConcerns.map((c) => `<li>${esc(c)}</li>`).join('')}
            </ul>
          </div>
          <div class="tips-card">
            <h3>✅ Practical tips for your thesis</h3>
            <ul class="bullets">
              ${domain.practicalTips.map((t) => `<li>${esc(t)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>`;
  }

  const panels = {
    overview: overviewHTML,
    learn: learnHTML,
    subfields: subfieldsHTML,
    papers: papersHTML,
    videos: videosHTML,
    people: peopleHTML,
    future: futureHTML,
  };

  const glance = domain.overview.glance || [];

  const html = `
    <div class="wrap">
      <nav class="crumbs" aria-label="Breadcrumb">
        <a href="#/domains">Explore</a><span aria-hidden="true">/</span><span aria-current="page">${esc(domain.name)}</span>
      </nav>

      <header class="dhero" style="--acc:${esc(acc)}">
        <div class="dhero-main">
          <span class="dhero-emoji" aria-hidden="true">${esc(domain.emoji || meta.emoji)}</span>
          <h1>${esc(domain.name)}</h1>
          <p class="dhero-tag">${esc(domain.tagline)}</p>
          <div class="tagrow">${tagPills(domain.tags)}</div>
          <div class="dhero-meta">
            ${glance.slice(0, 4).map((g) => `<span class="dmeta"><b>${esc(g.label)}</b>${esc(g.value)}</span>`).join('')}
          </div>
        </div>
        <aside class="dhero-side" aria-label="Your progress in this guide">
          <h2>Your progress</h2>
          <span class="hero-progress-label" data-progress-label>${doneCount} of ${total} done</span>
          <div class="bar" role="progressbar" aria-label="Guide progress" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${doneCount}" data-progress-track><i data-progress-bar style="width:${pct}%"></i></div>
          <p>Tick roadmap stages, the practice project, papers you read and videos you watch. Saved in this browser.</p>
        </aside>
      </header>

      <p class="checked-note">✓ Every paper, video and link in this guide was opened and checked by hand on ${fmtDate(domain.checked)}. Papers are a curated starting list, not all papers in the field.</p>

      <nav class="tabs" aria-label="${esc(domain.name)} guide sections">
        ${TABS.map(([key, label]) => `<a href="#/domain/${esc(id)}/${key}"${key === tab ? ' aria-current="page"' : ''}>${esc(label)}</a>`).join('')}
      </nav>

      <div class="panel" role="region" aria-label="${esc(tabLabel)}">
        ${panels[tab]()}
      </div>
    </div>`;

  return {
    title: `${domain.name}: ${tabLabel}`,
    html,
    mount(root) {
      const refreshProgress = () => {
        const done = store.doneCountFor(id);
        const p = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
        root.querySelectorAll('[data-progress-label]').forEach((el) => { el.textContent = `${done} of ${total} done`; });
        root.querySelectorAll('[data-progress-bar]').forEach((el) => { el.style.width = p + '%'; });
        root.querySelectorAll('[data-progress-track]').forEach((el) => { el.setAttribute('aria-valuenow', String(done)); });
      };

      const applyPaperFilter = (kind) => {
        root.querySelectorAll('[data-paper-filter]').forEach((c) => {
          c.setAttribute('aria-pressed', String(c.dataset.paperFilter === kind));
        });
        let shown = 0;
        root.querySelectorAll('.paper[data-kind]').forEach((card) => {
          const show = kind === 'All' || card.dataset.kind === kind;
          card.hidden = !show;
          if (show) shown += 1;
        });
        const count = root.querySelector('[data-paper-count]');
        if (count) count.textContent = `Showing ${shown} of ${domain.papers.length} papers.`;
      };

      root.addEventListener('click', (event) => {
        /* --- mark done / read / watched --- */
        const toggle = event.target.closest('[data-toggle-done]');
        if (toggle && root.contains(toggle)) {
          const key = toggle.dataset.key;
          const nowDone = store.toggleDone(key);
          toggle.setAttribute('aria-pressed', String(nowDone));
          const label = toggle.querySelector('.check-label');
          if (label) label.textContent = nowDone ? toggle.dataset.doneText : toggle.dataset.todoText;
          const card = toggle.closest('[data-item-card]');
          if (card) card.classList.toggle('is-done', nowDone);
          refreshProgress();
          toast(nowDone ? 'Marked as done. Progress saved.' : 'Marked as not done.');
          return;
        }

        /* --- save / unsave a thesis topic --- */
        const saveBtn = event.target.closest('[data-save-topic]');
        if (saveBtn && root.contains(saveBtn)) {
          const sf = domain.subfields.find((s) => s.id === saveBtn.dataset.sf);
          const t = sf?.topics.find((x) => x.id === saveBtn.dataset.topic);
          if (!sf || !t) return;
          const nowSaved = store.toggleTopic({
            id: `${id}:${t.id}`,
            domainId: id,
            domainName: domain.name,
            emoji: domain.emoji || meta.emoji,
            title: t.title,
            difficulty: t.difficulty,
            data: t.data,
            tools: t.tools,
            time: t.time,
            source: 'guide',
            subfield: sf.name,
            note: '',
          });
          saveBtn.setAttribute('aria-pressed', String(nowSaved));
          const label = saveBtn.querySelector('.save-label');
          if (label) label.textContent = nowSaved ? '✓ Saved' : '＋ Save to shortlist';
          toast(nowSaved ? 'Saved to your shortlist. Open “Shortlist” to compare it.' : 'Removed from your shortlist.');
          return;
        }

        /* --- bookmark a paper or video --- */
        const bmBtn = event.target.closest('[data-bookmark]');
        if (bmBtn && root.contains(bmBtn)) {
          const type = bmBtn.dataset.bookmarkType;
          const itemId = bmBtn.dataset.bookmarkId;
          let snapshot = null;
          if (type === 'paper') {
            const p = domain.papers.find((x) => x.id === itemId);
            if (p) {
              snapshot = {
                id: `paper:${id}:${p.id}`, type: 'paper', typeLabel: 'Paper',
                domainId: id, domainName: domain.name, emoji: domain.emoji || meta.emoji,
                title: p.title, url: p.url, meta: `${p.authors} · ${p.year} · ${p.venue}`,
              };
            }
          } else if (type === 'video') {
            const v = domain.videos.find((x) => x.id === itemId);
            if (v) {
              snapshot = {
                id: `video:${id}:${v.id}`, type: 'video', typeLabel: 'Video',
                domainId: id, domainName: domain.name, emoji: domain.emoji || meta.emoji,
                title: v.title, url: v.url, meta: `${v.channel} · ${v.stage}`,
              };
            }
          }
          if (!snapshot) return;
          const nowSaved = store.toggleBookmark(snapshot);
          bmBtn.setAttribute('aria-pressed', String(nowSaved));
          const label = bmBtn.querySelector('.bookmark-label');
          if (label) label.textContent = nowSaved ? bmBtn.dataset.doneText : bmBtn.dataset.todoText;
          toast(nowSaved ? `Bookmarked this ${type}. It now appears on your Shortlist page.` : 'Bookmark removed.');
          return;
        }

        /* --- paper type filter --- */
        const pf = event.target.closest('[data-paper-filter]');
        if (pf && root.contains(pf)) {
          applyPaperFilter(pf.dataset.paperFilter);
        }
      });
    },
  };
}
