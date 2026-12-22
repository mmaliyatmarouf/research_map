// home.js — the Welcome page: what CSE research is and how a thesis works.

import { store } from './store.js';
import { esc, loadIndex } from './ui.js';

const GLOSSARY = [
  ['Research', 'A careful way of asking a question and finding an answer you can trust, check and explain to others.'],
  ['Thesis', 'Your long final-year project. You ask a clear question, study what others found, build or test something, and report the results. The rules differ by university, so always check your department’s thesis guide.'],
  ['Literature review', 'Reading and summarising the important papers on your question before you start. It stops you from repeating work and shows you what is still missing.'],
  ['Research paper', 'A written report of one study. Most papers are checked by other experts (called peer review) before they are published.'],
  ['Survey paper', 'A paper that summarises many studies in one area. It is usually the best first read when you enter a new field.'],
  ['Preprint', 'A paper shared publicly before peer review. arXiv (say “archive”) is a famous free website for preprints.'],
  ['Conference and journal', 'Places where research is published. A conference is an event where papers are presented; a journal is a periodical published over time. In computing, top conferences are often as respected as top journals.'],
  ['DOI', 'A permanent ID (like a barcode) for a paper. It still works even if the publisher changes the web address.'],
  ['Dataset', 'The collection of data (numbers, text, images, audio) used to train or test a method.'],
  ['Algorithm', 'A clear step-by-step recipe that a computer follows.'],
  ['Model', 'What a machine-learning program learns from data. It turns inputs (like an email) into outputs (like “spam” or “not spam”).'],
  ['Benchmark', 'A standard dataset plus rules that many researchers use, so their results can be compared fairly.'],
  ['Supervisor', 'The teacher who guides your thesis (also called an advisor). They must approve your topic, scope and ethics.'],
  ['Methodology', 'The steps you used to answer your question. Write them clearly so someone else could repeat your work.'],
  ['Limitation', 'Something your study could not cover or do perfectly. Good papers list their limitations honestly.'],
  ['Viva or defence', 'The meeting where you explain your thesis to examiners and answer their questions.'],
  ['Citation', 'Giving credit to the papers and data you used, so readers can find them.'],
  ['Plagiarism', 'Using someone else’s words, code or ideas as your own. It is a serious academic offence, so cite everything.'],
  ['Ethics approval', 'Permission from a committee before you collect data from people (surveys, interviews, private records).'],
  ['localStorage', 'A small storage box inside your web browser that remembers things on this device. This site keeps your quiz, progress, bookmarks and shortlist there, and never sends them anywhere.'],
];

const EM = [
  ['🧠', 6, 6, 70, '0s', '5.5s'], ['💬', 68, 2, 58, '0.6s', '6.5s'], ['👁️', 78, 34, 64, '0.2s', '5.8s'],
  ['🔐', 4, 42, 56, '0.9s', '6.8s'], ['📡', 86, 68, 62, '0.4s', '6.1s'], ['🤖', 12, 76, 66, '0.1s', '5.6s'],
  ['⚛️', 44, 84, 54, '0.7s', '7s'], ['🌱', 36, 34, 48, '0.3s', '6.3s'],
];

export async function homeView() {
  const index = await loadIndex();
  const total = index.length;
  const ready = index.filter((d) => d.hasGuide);
  const soon = index.filter((d) => !d.hasGuide);

  const quiz = store.getQuiz();
  const visitedIds = Object.keys(store.getVisited());
  const topics = store.getTopics();
  const doneKeys = Object.keys(store.getDone());
  const stageDone = doneKeys.some((k) => /:stage-/.test(k));
  const projectDone = doneKeys.some((k) => k.endsWith(':project'));
  const exploredDomain = visitedIds.find((id) => index.some((d) => d.id === id)) || '';

  const steps = [
    {
      title: 'Take the interest quiz',
      desc: '14 quick questions about what you enjoy, your maths and coding comfort, time and equipment.',
      done: !!quiz,
      href: '#/quiz',
      cta: quiz ? 'See your result' : 'Start the quiz',
      state: quiz ? 'Done ✓' : 'About 4 minutes',
    },
    {
      title: 'Explore one domain',
      desc: 'Read the plain-English guide for a field that caught your eye.',
      done: visitedIds.length > 0,
      href: exploredDomain ? '#/domain/' + exploredDomain : '#/domains',
      cta: exploredDomain ? 'Continue exploring' : 'Browse domains',
      state: visitedIds.length > 0 ? 'Done ✓' : 'Pick any card',
    },
    {
      title: 'Save a thesis topic',
      desc: 'Press “Save” on any sample thesis question, or add your own idea.',
      done: topics.length > 0,
      href: '#/shortlist',
      cta: topics.length > 0 ? 'Open shortlist' : 'See how it works',
      state: topics.length > 0 ? `Done ✓ (${topics.length} saved)` : 'Shortlist is empty',
    },
    {
      title: 'Mark a roadmap stage done',
      desc: 'Work through a beginner-to-advanced roadmap and tick off your first stage.',
      done: stageDone,
      href: ready.length ? '#/domain/' + ready[0].id + '/learn' : '#/domains',
      cta: 'Open a learning path',
      state: stageDone ? 'Done ✓' : 'Start small',
    },
    {
      title: 'Finish a practice project',
      desc: 'Build the small starter project in a guide and mark it complete.',
      done: projectDone,
      href: ready.length ? '#/domain/' + ready[0].id + '/learn' : '#/domains',
      cta: 'Find a project',
      state: projectDone ? 'Done ✓' : 'Build something tiny',
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  const html = `
  <div class="wrap">
    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-copy">
        <span class="eyebrow">Your thesis journey starts here</span>
        <h1 id="hero-title">Find your <span>research thing.</span></h1>
        <p class="hero-sub">You do not need to know your topic yet. Take a 3-minute quiz, explore computer science research in plain English, and leave with a shortlist of thesis ideas you can actually pull off.</p>
        <div class="hero-actions">
          <a class="btn btn-lime" href="#/quiz">Take the interest quiz →</a>
          <a class="btn btn-ghost" href="#/domains">Explore ${total} domains</a>
        </div>
        <p class="hero-note">Free · No sign-up · Works on your phone · Your answers stay in this browser</p>
      </div>
      <div class="hero-art" aria-hidden="true">
        ${EM.map(([emoji, left, top, size, delay, dur]) => `<span class="float-emoji" style="left:${left}%;top:${top}%;--s:${size}px;--delay:${delay};--dur:${dur}">${emoji}</span>`).join('')}
      </div>
    </section>

    <section class="section" aria-labelledby="journey-title">
      <div class="card journey">
        <div class="journey-head">
          <div>
            <span class="eyebrow">Progress tracker</span>
            <h2 id="journey-title">Your journey</h2>
          </div>
          <span class="journey-count">${doneCount} of ${steps.length} done</span>
        </div>
        <div class="bar" role="progressbar" aria-label="Journey progress" aria-valuemin="0" aria-valuemax="${steps.length}" aria-valuenow="${doneCount}"><i style="width:${Math.round((doneCount / steps.length) * 100)}%"></i></div>
        <div class="journey-grid">
          ${steps.map((s, i) => `
            <a class="jstep${s.done ? ' done' : ''}" href="${s.href}">
              <span class="step-num" aria-hidden="true">${s.done ? '✓' : i + 1}</span>
              <strong>${esc(s.title)}</strong>
              <small>${esc(s.desc)}</small>
              <span class="jstate">${esc(s.state)} · ${esc(s.cta)} →</span>
            </a>`).join('')}
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="what-title">
      <div class="sec-head">
        <span class="eyebrow">Start from zero</span>
        <h2 id="what-title">What is computer science research?</h2>
        <p class="lead">Research is not about knowing everything. It is about asking one small question nobody around you has answered yet, then answering it carefully.</p>
      </div>
      <div class="info-grid">
        <article class="card info-card">
          <div class="icon-tile" style="--tile-bg:var(--pill-math-bg)" aria-hidden="true">🔎</div>
          <h3>1. You ask a real question</h3>
          <p>Not “Is AI good?” but “Does a smaller model keep most of its accuracy on Bangla news headlines?” A good question is narrow enough to answer in the time you have.</p>
        </article>
        <article class="card info-card">
          <div class="icon-tile" style="--tile-bg:var(--pill-hardware-bg)" aria-hidden="true">📚</div>
          <h3>2. You read what is known</h3>
          <p>A <strong>literature review</strong> is a summary of the important papers on your question. It shows what worked, what failed, and what nobody has tried yet with your data or setting.</p>
        </article>
        <article class="card info-card">
          <div class="icon-tile" style="--tile-bg:var(--pill-systems-bg)" aria-hidden="true">🧪</div>
          <h3>3. You try something and measure it</h3>
          <p>You build a method, or compare existing methods, using a <strong>dataset</strong> (the data you test on). Then you measure the result with numbers, not opinions.</p>
        </article>
        <article class="card info-card">
          <div class="icon-tile" style="--tile-bg:var(--pill-people-bg)" aria-hidden="true">🗣️</div>
          <h3>4. You write it up and defend it</h3>
          <p>Your <strong>thesis</strong> is the written report. In a <strong>viva</strong> (or defence), you explain your choices to examiners and answer their questions about them.</p>
        </article>
      </div>
    </section>

    <section class="section" aria-labelledby="kinds-title">
      <div class="sec-head">
        <span class="eyebrow">Good news</span>
        <h2 id="kinds-title">You do not have to invent a new field</h2>
        <p class="lead">“Novelty” (something new) can be small and still count. Most good undergraduate theses are one of these four types. Always check with your <strong>supervisor</strong> what your department expects.</p>
      </div>
      <div class="info-grid">
        <article class="card info-card">
          <div class="icon-tile" style="--tile-bg:var(--pill-code-bg)" aria-hidden="true">🧩</div>
          <h3>Try a known method on new data</h3>
          <p>Example: use an existing classifier on a Bangla dataset that nobody has tested it on yet, and report where it works and where it fails.</p>
        </article>
        <article class="card info-card">
          <div class="icon-tile" style="--tile-bg:var(--pill-math-bg)" aria-hidden="true">⚖️</div>
          <h3>Compare methods fairly</h3>
          <p>Example: which of three lightweight models gives the best accuracy for the time it takes on a cheap phone? Same data, same rules.</p>
        </article>
        <article class="card info-card">
          <div class="icon-tile" style="--tile-bg:var(--pill-systems-bg)" aria-hidden="true">🔧</div>
          <h3>Improve one weakness</h3>
          <p>Example: make an existing method faster, smaller, fairer or more robust, and show the improvement with clear experiments.</p>
        </article>
        <article class="card info-card">
          <div class="icon-tile" style="--tile-bg:var(--pill-people-bg)" aria-hidden="true">🛠️</div>
          <h3>Build and study a prototype</h3>
          <p>Example: build a small tool and test it with real users through tasks, surveys or interviews, then report what you learned.</p>
        </article>
      </div>
    </section>

    <section class="section" aria-labelledby="steps-title">
      <div class="sec-head">
        <span class="eyebrow">The whole trip</span>
        <h2 id="steps-title">How a thesis works, step by step</h2>
      </div>
      <ol class="timeline">
        <li class="card tstep"><div class="tnum">1</div><h3>Pick a broad area</h3><p>Choose one or two domains that interest you. The quiz and the domain cards help here.</p></li>
        <li class="card tstep"><div class="tnum">2</div><h3>Read 2–3 survey papers</h3><p>A <strong>survey paper</strong> summarises many studies. Skim the introduction, the table of open challenges and the conclusion.</p></li>
        <li class="card tstep"><div class="tnum">3</div><h3>Find a gap, write a question</h3><p>Look at the “limitations” and “future work” sections. Turn one gap into a question you can answer in your time.</p></li>
        <li class="card tstep"><div class="tnum">4</div><h3>Plan data, tools and ethics</h3><p>Check that you can get the data, tools and hardware. If people are involved, you may need <strong>ethics approval</strong> first.</p></li>
        <li class="card tstep"><div class="tnum">5</div><h3>Build, test, measure</h3><p>Run your experiments or user study. Keep a logbook of what you tried. Compare fairly, using the same data and rules.</p></li>
        <li class="card tstep"><div class="tnum">6</div><h3>Write, present, defend</h3><p>Explain your question, method, results and limitations. Then answer questions in your <strong>viva</strong>.</p></li>
      </ol>
    </section>

    <section class="section" aria-labelledby="glossary-title">
      <div class="sec-head">
        <span class="eyebrow">Plain-English dictionary</span>
        <h2 id="glossary-title">Words you will hear (explained simply)</h2>
        <p class="lead">The site explains each term the first time it appears. Here is a quick reference you can come back to any time.</p>
      </div>
      <dl class="glossary">
        ${GLOSSARY.map(([term, def]) => `<div class="term"><dt>${esc(term)}</dt><dd>${esc(def)}</dd></div>`).join('')}
      </dl>
    </section>

    <section class="section" aria-labelledby="how-title">
      <div class="sec-head">
        <span class="eyebrow">How to use this site</span>
        <h2 id="how-title">Three steps to a shortlist</h2>
      </div>
      <div class="how-grid">
        <article class="card how-card">
          <div class="step-num" aria-hidden="true">1</div>
          <h3>Take the quiz</h3>
          <p>Answer 14 questions about your interests, maths and coding comfort, and the equipment you really have. You get your top 3 matching domains with a plain-English reason for each.</p>
        </article>
        <article class="card how-card">
          <div class="step-num" aria-hidden="true">2</div>
          <h3>Explore a domain</h3>
          <p>Each finished guide has lessons from A to Z, narrower subfields with sample thesis questions, checked papers at three levels, videos for each stage, people, venues and honest concerns.</p>
        </article>
        <article class="card how-card">
          <div class="step-num" aria-hidden="true">3</div>
          <h3>Compare your shortlist</h3>
          <p>Save thesis questions that excite you (or add your own). Your shortlist puts them side by side: difficulty, data needed, tools and time. Pick one to discuss with your supervisor.</p>
        </article>
      </div>
      <div class="note-card">
        <p><strong>Honest note:</strong> papers and videos here are a hand-picked starting list, not everything ever published. Every link in a finished guide was opened and checked by hand on 22 December 2026. Anything that could not be verified was left out.</p>
      </div>
      <div class="note-card" style="border-left-color:var(--brand)">
        <p><strong>Guides ready now:</strong> ${ready.map((d) => `<a href="#/domain/${esc(d.id)}">${esc(d.emoji)} ${esc(d.name)}</a>`).join(' · ') || 'none yet'}. <strong>Coming in the next batches:</strong> ${esc(soon.map((d) => d.name).join(', '))}.</p>
      </div>
    </section>

    <section class="cta-banner" aria-labelledby="cta-title">
      <div>
        <h2 id="cta-title">Ready to find your direction?</h2>
        <p>Start with the quiz if you have no idea. Skip straight to Explore if you already have a field in mind. Both ways are fine.</p>
      </div>
      <div class="btn-row">
        <a class="btn btn-lime" href="#/quiz">Take the quiz</a>
        <a class="btn btn-ghost" href="#/domains" style="color:#fff;border-color:rgba(255,255,255,.5)">Explore domains</a>
      </div>
    </section>
  </div>`;

  return { title: 'Find your thesis topic', html };
}
