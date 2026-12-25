// IndexedDB persistence. Every record lives on the device; nothing is sent anywhere
// unless the user calls an AI feature or a dictionary lookup.
const DB_NAME = 'verbum';
const DB_VERSION = 2; // v2 (Verbum 0.2): adds `usage`; existing stores untouched
export const STORES = {
  kv: { keyPath: 'k' },             // settings, daily state, misc
  cards: { keyPath: 'id' },         // spaced-repetition cards
  revlog: { keyPath: 'id' },        // every review (for analytics)
  lex: { keyPath: 'key' },          // cached dictionary lookups (with source + fetch time)
  books: { keyPath: 'id' },         // imported book metadata
  chunks: { keyPath: 'id' },        // book text chunks (private, local only)
  notes: { keyPath: 'id' },         // phrasebook, quotes, collections, personal notes
  sessions: { keyPath: 'id' },      // practice / conversation / speaking sessions
  usage: { keyPath: 'id' },         // AI request log: provider, model, tokens, status (no prompts, no keys)
};

let dbp = null;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const [name, opts] of Object.entries(STORES)) {
        if (!db.objectStoreNames.contains(name)) {
          const st = db.createObjectStore(name, opts);
          if (name === 'chunks') st.createIndex('book', 'book');
          if (name === 'revlog') st.createIndex('card', 'card');
          if (name === 'notes') st.createIndex('kind', 'kind');
          if (name === 'sessions') st.createIndex('kind', 'kind');
          if (name === 'usage') st.createIndex('at', 'at');
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const st = t.objectStore(store);
    let out;
    Promise.resolve(fn(st)).then((v) => { out = v; });
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}
const req2p = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const db = {
  get: (store, key) => tx(store, 'readonly', (st) => req2p(st.get(key))),
  put: (store, val) => tx(store, 'readwrite', (st) => req2p(st.put(val))),
  del: (store, key) => tx(store, 'readwrite', (st) => req2p(st.delete(key))),
  all: (store) => tx(store, 'readonly', (st) => req2p(st.getAll())),
  byIndex: (store, index, value) => tx(store, 'readonly', (st) => req2p(st.index(index).getAll(value))),
  clear: (store) => tx(store, 'readwrite', (st) => req2p(st.clear())),
  putMany: (store, vals) => tx(store, 'readwrite', (st) => { vals.forEach((v) => st.put(v)); }),
  async delWhere(store, index, value) {
    const rows = await db.byIndex(store, index, value);
    const key = STORES[store].keyPath;
    return tx(store, 'readwrite', (st) => { rows.forEach((r) => st.delete(r[key])); });
  },
  count: (store) => tx(store, 'readonly', (st) => req2p(st.count())),
  // The last n rows by key (ids are time-based, so this is roughly the most recent n).
  lastN: (store, n) => tx(store, 'readonly', (st) => new Promise((res) => { const out = []; const rq = st.openCursor(null, 'prev'); rq.onsuccess = () => { const c = rq.result; if (c && out.length < n) { out.push(c.value); c.continue(); } else res(out); }; rq.onerror = () => res(out); })),
  // Several stores in ONE transaction: either every write lands or none does.
  putAtomic: (writes) => open().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction([...new Set(writes.map((w) => w[0]))], 'readwrite');
    for (const [store, val, op] of writes) { if (op === 'del') t.objectStore(store).delete(val); else t.objectStore(store).put(val); }
    t.oncomplete = () => resolve(true); t.onerror = () => reject(t.error); t.onabort = () => reject(t.error);
  })),
};

export async function kvGet(k, dflt) {
  const r = await db.get('kv', k);
  return r ? r.v : dflt;
}
export const kvSet = (k, v) => db.put('kv', { k, v });

// Full personal-data export (books' full text is excluded by default: it is the user's
// copyrighted material and can be re-imported from the original file).
export async function exportAll({ includeBookText = false, skipLex = false, appVersion = '' } = {}) {
  const out = { app: 'verbum', version: 1, exportedAt: new Date().toISOString(), stores: {},
    meta: { appVersion, dbVersion: DB_VERSION, contains: [], excluded: ['API keys and encrypted secrets', 'earlier automatic backups', ...(includeBookText ? [] : ['full text of imported books (re-import the original files)']), ...(skipLex ? ['dictionary cache'] : [])], counts: {} } };
  for (const name of Object.keys(STORES)) {
    if (name === 'chunks' && !includeBookText) continue;
    if (name === 'lex' && skipLex) continue;
    let rows = await db.all(name);
    if (name === 'kv') rows = rows.filter((r) => !isPrivateKv(r.k)); // never export secrets or nested backups
    out.stores[name] = rows;
    out.meta.counts[name] = rows.length; out.meta.contains.push(name);
  }
  return out;
}

// Validates a backup file before anything is written. Returns counts, problems and per-store row checks.
export function inspectBackup(data) {
  const problems = [], counts = {}, bad = {};
  if (!data || typeof data !== 'object' || data.app !== 'verbum') return { ok: false, problems: ['not-verbum'], counts, bad };
  if (!data.stores || typeof data.stores !== 'object') return { ok: false, problems: ['no-stores'], counts, bad };
  for (const [name, rows] of Object.entries(data.stores)) {
    if (!STORES[name]) { problems.push('unknown-store:' + name); continue; }
    if (!Array.isArray(rows)) { problems.push('not-array:' + name); continue; }
    const key = STORES[name].keyPath;
    const invalid = rows.filter((r) => !r || typeof r !== 'object' || r[key] == null || (name === 'cards' && (!r.fsrs || !r.fsrs.due)) || (name === 'revlog' && !r.card));
    counts[name] = rows.length - invalid.length; if (invalid.length) bad[name] = invalid.length;
  }
  return { ok: Object.keys(counts).length > 0, problems, counts, bad, exportedAt: data.exportedAt || '', appVersion: data.meta?.appVersion || '', dbVersion: data.meta?.dbVersion || null };
}
const newer = (a, b) => (a || '') > (b || '');
export const isPrivateKv = (k) => k === 'ai.apiKey' || k === 'vaultKey' || String(k).startsWith('secret:') || String(k).startsWith('backup:');

// Automatic snapshot taken the first time a new app version starts (books' text and dictionary cache excluded).
export async function snapshotBeforeUpgrade(version) {
  const key = 'backup:' + version;
  if (await db.get('kv', key)) return false;
  const data = await exportAll({ skipLex: true });
  await db.put('kv', { k: key, v: { at: new Date().toISOString(), data } });
  return true;
}
export async function listBackups() { return (await db.all('kv')).filter((r) => String(r.k).startsWith('backup:')).map((r) => ({ key: r.k, at: r.v.at, data: r.v.data })); }

// Merge keeps, for cards, whichever copy was reviewed more recently (so restoring an old backup never
// rolls a card's schedule back); other rows are added or updated by id. Replace clears only the stores
// present in the file, after an automatic safety snapshot of the current data.
export async function importAll(data, { merge = true } = {}) {
  const info = inspectBackup(data);
  if (!info.ok) throw new Error('Not a valid Verbum backup file');
  if (!merge && (Object.keys(info.bad).length || info.problems.length)) throw new Error('Damaged backup: only merging is allowed');
  if (!merge) { const snap = await exportAll({ skipLex: true }); await db.put('kv', { k: 'backup:pre-restore-' + new Date().toISOString().slice(0, 19), v: { at: new Date().toISOString(), data: snap } }); }
  const summary = {};
  for (let [name, rows] of Object.entries(data.stores || {})) {
    if (!STORES[name] || !Array.isArray(rows)) continue;
    const key = STORES[name].keyPath;
    rows = rows.filter((r) => r && typeof r === 'object' && r[key] != null);
    if (name === 'kv') rows = rows.filter((r) => !isPrivateKv(r.k));
    if (name === 'cards') rows = rows.filter((r) => r.fsrs && r.fsrs.due);
    let kept = 0;
    if (merge && name === 'cards') {
      const cur = new Map((await db.all('cards')).map((c) => [c.id, c]));
      rows = rows.filter((r) => { const c = cur.get(r.id); if (c && newer(c.fsrs?.last_review, r.fsrs?.last_review)) { kept++; return false; } return true; });
    }
    if (!merge) await db.clear(name);
    await db.putMany(name, rows);
    summary[name] = { written: rows.length, keptNewer: kept };
  }
  return summary;
}
export async function wipeAll() {
  for (const name of Object.keys(STORES)) await db.clear(name);
}
