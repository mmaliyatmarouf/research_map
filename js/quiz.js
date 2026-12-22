// quiz.js — the interest quiz: intro → 14 questions → top 3 matches.

import { QUESTIONS, CAVEAT_RULES, QUIZ_VERSION } from './quiz-data.js';
import { store } from './store.js';
import { esc, loadIndex, loadDomain, toast, diffBadge } from './ui.js';

let session = null;   // { stage: 'intro' | 'question' | 'result', index, answers, result }
let rootEl = null;
let indexCache = null;
let byId = new Map();

const TRAIT_QUESTIONS = [
  ['q9', 'Time'],
  ['q10', 'Equipment'],
  ['q3', 'Maths'],
  ['q4', 'Coding'],
  ['q11', 'A problem you care about'],
];

function freshSession() {
  return { stage: 'intro', index: 0, answers: {} };
}

function hasSavedResult() {
  const saved = store.getQuiz();
  return !!(saved && Array.isArray(saved.ranking) && saved.answers && typeof saved.answers === 'object');
}

/* ---------------- scoring ---------------- */

function computeResult(answers) {
  const raw = {};
  indexCache.forEach((d) => { raw[d.id] = 0; });

  for (const q of QUESTIONS) {
    const chosen = q.options.find((o) => o.id === answers[q.id]);
    if (!chosen) continue;
    for (const [id, w] of Object.entries(chosen.weights || {})) {
      if (id in raw) raw[id] += w;
    }
  }

  const maxRaw = Math.max(1, ...Object.values(raw));
  const ranked = indexCache
    .map((d, order) => ({
      id: d.id,
      raw: raw[d.id],
      score: Math.max(0, Math.round((100 * raw[d.id]) / maxRaw)),
      order,
    }))
    .sort((a, b) => b.raw - a.raw || a.order - b.order);

  return {
    version: QUIZ_VERSION,
    takenAt: new Date().toISOString(),
    answers: { ...answers },
    ranking: ranked.filter((r) => r.raw > 0).map((r) => ({ id: r.id, score: r.score })),
  };
}

function reasonsFor(domain, answers) {
  const tags = domain.tags || [];
  const found = [];
  const seen = new Set();

  for (const q of QUESTIONS) {
    const opt = q.options.find((o) => o.id === answers[q.id]);
    if (!opt) continue;
    const w = opt.weights?.[domain.id] || 0;
    if (w <= 0) continue;

    let phrase = opt.why?.[domain.id];
    if (!phrase) {
      for (const t of tags) {
        if (opt.why?.[t]) { phrase = opt.why[t]; break; }
      }
    }
    if (!phrase) phrase = `your answer to “${q.title}” points this way`;
    if (seen.has(phrase)) continue;
    seen.add(phrase);
    found.push({ w, phrase });
  }

  found.sort((a, b) => b.w - a.w);
  return found.slice(0, 3).map((f) => f.phrase);
}

function caveatsFor(domain, answers) {
  const out = [];
  for (const rule of CAVEAT_RULES) {
    if (answers[rule.question] === rule.option && domain.quizCaveats?.[rule.key]) {
      out.push({ key: rule.key, text: domain.quizCaveats[rule.key] });
    }
  }
  return out;
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* ---------------- HTML pieces ---------------- */

function introHTML() {
  return `
    <section class="card quiz-intro">
      <span class="eyebrow">Interest quiz</span>
      <h1>Which research area fits you?</h1>
      <p class="lead">Fourteen quick questions about what you enjoy, how you like to work, and what you have access to. There are no right answers. Pick what feels true for you today.</p>
      <div class="quiz-facts">
        <div class="quiz-fact"><b>14</b><span>questions</span></div>
        <div class="quiz-fact"><b>~4 min</b><span>no timer, go slow</span></div>
        <div class="quiz-fact"><b>Top 3</b><span>matches with reasons</span></div>
        <div class="quiz-fact"><b>Private</b><span>stays in this browser</span></div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" type="button" data-q="start">Start the quiz →</button>
        ${hasSavedResult() ? '<button class="btn btn-soft" type="button" data-q="resume">See my saved result</button>' : ''}
        <a class="btn btn-ghost" href="#/domains">Skip and browse domains</a>
      </div>
      <p class="quiz-hint">You can go back and change any answer. At the end you will see your top 3 domains, why each one matched, and what to keep in mind. The quiz is a guide, not a verdict.</p>
    </section>`;
}

function questionHTML() {
  const q = QUESTIONS[session.index];
  const n = QUESTIONS.length;
  const chosen = session.answers[q.id];
  const last = session.index === n - 1;

  return `
    <div class="quiz-top">
      <span class="quiz-count">Question ${session.index + 1} of ${n}</span>
      <div class="bar" role="progressbar" aria-label="Quiz progress" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${session.index + 1}"><i style="width:${Math.round(((session.index + 1) / n) * 100)}%"></i></div>
      <span class="quiz-area">${esc(q.area)}</span>
    </div>
    <section class="card qcard">
      <form data-quiz-form novalidate>
        <h1 id="quiz-q-title" tabindex="-1">${esc(q.title)}</h1>
        <p class="qhelp" id="quiz-q-help">${esc(q.help)}</p>
        <div class="options" role="radiogroup" aria-labelledby="quiz-q-title" aria-describedby="quiz-q-help">
          ${q.options.map((o) => `
            <label class="opt">
              <input class="sr-only" type="radio" name="quiz-option" value="${esc(o.id)}"${chosen === o.id ? ' checked' : ''}>
              <span class="opt-mark" aria-hidden="true"></span>
              <span class="opt-text">${esc(o.label)}</span>
            </label>`).join('')}
        </div>
        <div class="quiz-nav">
          <button type="button" class="btn btn-ghost" data-q="back">← Back</button>
          <button type="submit" class="btn btn-primary" data-q="next"${chosen ? '' : ' disabled'}>${last ? 'See my results →' : 'Next question →'}</button>
        </div>
      </form>
      <p class="quiz-hint">Tip: use the arrow keys to move between answers, then press Enter for the next question. Your answers are saved only after the last question.</p>
    </section>`;
}

function resultHTML() {
  const result = session.result;
  const answers = result.answers;
  const scoreById = new Map(result.ranking.map((r) => [r.id, r.score]));
  const ids = result.ranking.map((r) => r.id).filter((id) => byId.has(id));
  const top = ids.slice(0, 3);
  const also = ids.slice(3, 7);
  const nDomains = indexCache.length;
  const savedHere = !!result.caveats;

  if (!top.length) {
    return `<section class="card pad"><h1>Hmm, no matches came out of those answers</h1><p>This can happen if the saved result is from an older version of the quiz. Please retake it.</p><button class="btn btn-primary" type="button" data-q="retake">Retake the quiz</button></section>`;
  }

  const traits = TRAIT_QUESTIONS.map(([qid, label]) => {
    const q = QUESTIONS.find((x) => x.id === qid);
    const opt = q?.options.find((o) => o.id === answers[qid]);
    return opt ? `<span class="trait"><b>${esc(label)}:</b> ${esc(opt.label)}</span>` : '';
  }).join('');

  const cards = top.map((id, i) => {
    const d = byId.get(id);
    const score = scoreById.get(id) ?? 0;
    const reasons = reasonsFor(d, answers);
    const caveats = result.caveats?.[id] || [];
    return `
      <li class="result-card" style="--acc:${esc(d.accent || '#5b35f5')}">
        <div class="result-rank" aria-label="Number ${i + 1} match">#${i + 1}</div>
        <div class="result-main">
          <div class="result-head">
            <span class="result-emoji" aria-hidden="true">${esc(d.emoji)}</span>
            <div>
              <h2>${esc(d.name)}</h2>
              <p>${esc(d.tagline)}</p>
            </div>
            <div class="result-score"><b>${score}%</b><span>match</span></div>
          </div>
          <div class="bar" role="progressbar" aria-label="Match for ${esc(d.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${score}"><i style="width:${score}%"></i></div>
          <h3>Why it matched</h3>
          <ul class="reasons">
            ${reasons.map((r) => `<li>${esc(capitalise(r))}.</li>`).join('')}
          </ul>
          ${caveats.map((c) => `<p class="caveat"><b>Keep in mind:</b> ${esc(typeof c === 'string' ? c : c.text)}</p>`).join('')}
          <div class="result-actions">
            <a class="btn btn-primary btn-sm" href="#/domain/${esc(d.id)}">${d.hasGuide ? 'Open the full guide →' : 'Preview this domain →'}</a>
            ${d.hasGuide ? `<a class="btn btn-ghost btn-sm" href="#/domain/${esc(d.id)}/papers">See the papers</a>` : ''}
          </div>
        </div>
      </li>`;
  }).join('');

  return `
    <section class="result-hero">
      <span class="eyebrow">Your quiz result</span>
      <h1>Your top 3 matches</h1>
      <p class="lead">Percentages compare your domains with each other: 100% is simply your strongest match from these 14 answers. This is a guide, not a verdict. Your curiosity and your teachers matter more than a score.</p>
      <div class="trait-row">${traits}</div>
    </section>
    <ol class="result-list">${cards}</ol>
    ${also.length ? `
      <section class="also">
        <h2>Also worth a look</h2>
        <div class="also-list">
          ${also.map((id) => { const d = byId.get(id); if (!d) return ''; return `<a class="also-chip" href="#/domain/${esc(d.id)}"><span aria-hidden="true">${esc(d.emoji)}</span>${esc(d.name)} <span>${scoreById.get(id)}%</span></a>`; }).join('')}
        </div>
      </section>` : ''}
    <div class="quiz-actions">
      <button class="btn btn-ghost" type="button" data-q="retake">↺ Retake the quiz</button>
      <a class="btn btn-soft" href="#/domains">Browse all ${nDomains} domains</a>
      <a class="btn btn-soft" href="#/shortlist">Open my shortlist</a>
    </div>
    <p class="quiz-hint">${savedHere ? 'Your result is saved in this browser.' : ''} Next step: open your top guide, read the overview, and save one or two thesis questions that excite you.</p>`;
}

/* ---------------- flow ---------------- */

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function paint(initial = false) {
  if (!rootEl || !session) return;
  if (session.stage === 'intro') rootEl.innerHTML = introHTML();
  else if (session.stage === 'question') rootEl.innerHTML = questionHTML();
  else rootEl.innerHTML = resultHTML();

  if (!initial) {
    const target = session.stage === 'question'
      ? rootEl.querySelector('#quiz-q-title')
      : rootEl.querySelector('h1');
    if (target) {
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }
    if (session.stage !== 'intro') {
      rootEl.scrollIntoView({ block: 'start', behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
  }
}

async function finish() {
  const result = computeResult(session.answers);

  // Attach the "keep in mind" notes written in each top domain's guide.
  const caveats = {};
  await Promise.all(result.ranking.slice(0, 3).map(async (r) => {
    if (!byId.get(r.id)?.hasGuide) return; // no guide written yet, so no "keep in mind" notes to fetch
    try {
      const domain = await loadDomain(r.id);
      const list = domain ? caveatsFor(domain, result.answers) : [];
      if (list.length) caveats[r.id] = list.map((c) => c.text);
    } catch (err) { /* guide not available: no caveat */ }
  }));
  result.caveats = caveats;

  const ok = store.saveQuiz(result);
  session = { stage: 'result', result };
  paint();
  if (!ok) toast('Browser storage is blocked, so this result lasts for this visit only.');
}

function goNext() {
  const q = QUESTIONS[session.index];
  if (!session.answers[q.id]) {
    toast('Please choose one answer first.');
    return;
  }
  if (session.index === QUESTIONS.length - 1) finish();
  else {
    session.index += 1;
    paint();
  }
}

function goBack() {
  if (session.index === 0) {
    session.stage = 'intro';
    paint();
  } else {
    session.index -= 1;
    paint();
  }
}

function onClick(event) {
  const btn = event.target.closest('[data-q]');
  if (!btn || btn.disabled) return;
  const action = btn.dataset.q;

  if (action === 'start') {
    session = { stage: 'question', index: 0, answers: {} };
    paint();
  } else if (action === 'resume') {
    const saved = store.getQuiz();
    if (saved) { session = { stage: 'result', result: saved }; paint(); }
  } else if (action === 'retake') {
    session = freshSession();
    paint();
  } else if (action === 'next') {
    // The button is type="submit", so the submit handler runs goNext().
  } else if (action === 'back') {
    goBack();
  }
}

function onChange(event) {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.name !== 'quiz-option') return;
  const q = QUESTIONS[session.index];
  session.answers[q.id] = input.value;
  const next = rootEl.querySelector('[data-q="next"]');
  if (next) next.disabled = false;
}

function onSubmit(event) {
  event.preventDefault();
  if (session?.stage === 'question') goNext();
}

/* ---------------- view entry ---------------- */

export async function quizView() {
  indexCache = await loadIndex();
  byId = new Map(indexCache.map((d) => [d.id, d]));

  if (!session) {
    const saved = store.getQuiz();
    session = saved && Array.isArray(saved.ranking) && saved.answers
      ? { stage: 'result', result: saved }
      : freshSession();
  }

  return {
    title: 'Interest quiz',
    html: '<div class="quiz-shell" id="quiz-root"></div>',
    mount(root) {
      rootEl = root.querySelector('#quiz-root');
      if (!rootEl) return;
      rootEl.addEventListener('click', onClick);
      rootEl.addEventListener('change', onChange);
      rootEl.addEventListener('submit', onSubmit);
      paint(true);
    },
  };
}
