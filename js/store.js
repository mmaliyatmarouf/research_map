// store.js — everything that should survive closing the tab lives here.
// We use localStorage: a small storage box inside the browser that keeps
// text on this device only (about 5 MB per site). Nothing is sent anywhere.

const PREFIX = 'crm:v1:';
const THEME_KEY = 'crm-theme';
const listeners = new Set();
// A copy kept in memory during this visit. It is the first place we read from, so if
// localStorage is full or blocked the site still remembers things until the tab closes.
const memory = new Map();

function read(key, fallback) {
  if (memory.has(key)) return memory.get(key);
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (err) {
    return fallback;
  }
}

function write(key, value) {
  memory.set(key, value);
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch (err) {
    return false; // private mode or storage full: the site still works for this visit
  }
}

function emit() {
  listeners.forEach((fn) => {
    try { fn(); } catch (err) { console.error(err); }
  });
}

const byNewest = (a, b) => (b.savedAt || 0) - (a.savedAt || 0);

export const store = {
  /* ---- change notifications (used to refresh the top bar) ---- */
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  /* ---- theme (kept outside PREFIX so the inline <head> script can read it) ---- */
  getTheme() {
    try {
      const t = localStorage.getItem(THEME_KEY);
      return t === 'light' || t === 'dark' ? t : '';
    } catch (err) { return ''; }
  },
  setTheme(theme) {
    try { localStorage.setItem(THEME_KEY, theme); } catch (err) { /* ignore */ }
    emit();
  },

  /* ---- quiz ---- */
  getQuiz() { return read('quiz', null); },
  saveQuiz(result) { const ok = write('quiz', result); emit(); return ok; },

  /* ---- shortlist of thesis topics ---- */
  getTopics() { return read('topics', []).sort(byNewest); },
  saveTopics(list) { const ok = write('topics', list); emit(); return ok; },
  isTopicSaved(id) { return this.getTopics().some((t) => t.id === id); },
  /** Adds the topic if it is not saved, removes it if it is. Returns true when saved. */
  toggleTopic(topic) {
    const list = this.getTopics();
    const at = list.findIndex((t) => t.id === topic.id);
    let saved;
    if (at >= 0) {
      list.splice(at, 1);
      saved = false;
    } else {
      list.push({ ...topic, note: topic.note || '', savedAt: Date.now() });
      saved = true;
    }
    write('topics', list);
    emit();
    return saved;
  },
  removeTopic(id) {
    write('topics', this.getTopics().filter((t) => t.id !== id));
    emit();
  },
  updateTopicNote(id, note) {
    const list = this.getTopics();
    const item = list.find((t) => t.id === id);
    if (item) { item.note = note; write('topics', list); }
  },

  /* ---- bookmarked papers and videos ---- */
  getBookmarks() { return read('bookmarks', []).sort(byNewest); },
  isBookmarked(id) { return this.getBookmarks().some((b) => b.id === id); },
  toggleBookmark(item) {
    const list = this.getBookmarks();
    const at = list.findIndex((b) => b.id === item.id);
    let saved;
    if (at >= 0) { list.splice(at, 1); saved = false; }
    else { list.push({ ...item, savedAt: Date.now() }); saved = true; }
    write('bookmarks', list);
    emit();
    return saved;
  },

  /* ---- progress: roadmap stages, practice project, papers, videos ---- */
  getDone() { return read('done', {}); },
  isDone(key) { return !!this.getDone()[key]; },
  toggleDone(key) {
    const done = this.getDone();
    let nowDone;
    if (done[key]) { delete done[key]; nowDone = false; }
    else { done[key] = Date.now(); nowDone = true; }
    write('done', done);
    emit();
    return nowDone;
  },
  doneCountFor(domainId) {
    const done = this.getDone();
    const prefix = domainId + ':';
    return Object.keys(done).filter((k) => k.startsWith(prefix)).length;
  },
  /** Totals are learned when a domain file is loaded, so cards can show progress. */
  getTotals() { return read('totals', {}); },
  setTotal(domainId, total) {
    const totals = this.getTotals();
    if (totals[domainId] !== total) { totals[domainId] = total; write('totals', totals); }
  },

  /* ---- visited domains (for the journey checklist) ---- */
  getVisited() { return read('visited', {}); },
  markVisited(domainId) {
    const v = this.getVisited();
    if (!v[domainId]) { v[domainId] = Date.now(); write('visited', v); }
  },
};
