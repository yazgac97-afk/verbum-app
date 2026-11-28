import { L } from '../core/state.js';
import { db } from '../core/db.js';
import { tokenize, foldKey } from '../core/turkish.js';
import { importFile } from './import.js';
import { ai } from '../ai/client.js';

// Private library: storage, BM25 retrieval, source-grounded AI answers with verified citations.

export class ImportError extends Error { constructor(code, message) { super(message); this.code = code; } }
const normTitle = (t) => String(t || '').toLocaleLowerCase('tr-TR').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Cheap pre-check before parsing: same file name and size as a book already on the shelf.
export async function sameFile(file) { return (await listBooks()).find((b) => b.fileName === file.name && b.fileSize === file.size) || null; }
export async function sameTitle(meta) { const t = normTitle(meta.title), a = normTitle(meta.author); return t ? (await listBooks()).find((b) => normTitle(b.title) === t && (!a || !b.author || normTitle(b.author) === a)) || null : null; }
export async function parseBook(file, onProgress) {
  const { meta, chunks } = await importFile(file, onProgress);
  if (!meta.title) meta.title = file.name.replace(/\.[^.]+$/, '');
  Object.assign(meta, { fileName: file.name, fileSize: file.size, addedAt: new Date().toISOString(), chunkCount: chunks.length });
  return { meta, chunks };
}
// Book + all its chunks are written in ONE transaction: a failure (e.g. storage quota) leaves no
// half-imported book behind.
export async function saveParsed({ meta, chunks }, extra = {}) {
  Object.assign(meta, extra);
  meta.tag = meta.tag || detectTag(meta, chunks);
  try { await db.putAtomic([...chunks.map((c) => ['chunks', c]), ['books', meta]]); }
  catch (e) {
    if (e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''))) {
      let info = '';
      try { const est = await navigator.storage?.estimate?.(); if (est) info = ` (${(est.usage / 1048576).toFixed(0)} / ${(est.quota / 1048576).toFixed(0)} MB)`; } catch {}
      throw new ImportError('QUOTA', L('Cihazda yeterli depolama alanı yok', 'Not enough storage on this device') + info + L('. Kullanmadığın bir kitabı silip tekrar dene.', '. Remove a book you no longer need and try again.'));
    }
    throw e;
  }
  invalidate();
  return meta;
}
export async function addBook(file, onProgress, extra = {}) { return saveParsed(await parseBook(file, onProgress), extra); }
export async function removeBook(id) {
  await db.delWhere('chunks', 'book', id);
  await db.del('books', id);
  invalidate();
}
export const listBooks = () => db.all('books');
export const bookChunks = (id) => db.byIndex('chunks', 'book', id).then((r) => r.sort((a, b) => a.i - b.i));

// Recognise the two Masterclass books so the module can link to the user's own copy.
function detectTag(meta, chunks) {
  const head = (meta.title + ' ' + meta.author + ' ' + chunks.slice(0, 30).map((c) => c.text).join(' ')).toLowerCase();
  if (/how to talk to anyone/.test(head) && /lowndes/.test(head)) return 'lowndes';
  if (/scientifically proven ways to be persuasive/.test(head) || (/\byes!/.test(head) && /cialdini/.test(head))) return 'yes';
  return '';
}

// ── BM25 index (built lazily in memory from IndexedDB chunks) ──
let index = null;
function invalidate() { index = null; }
async function getIndex() {
  if (index) return index;
  const chunks = await db.all('chunks');
  const books = Object.fromEntries((await db.all('books')).map((b) => [b.id, b]));
  const docs = chunks.map((c) => ({ c, toks: tokenize(c.text) }));
  const df = new Map();
  docs.forEach((d) => new Set(d.toks).forEach((t) => df.set(t, (df.get(t) || 0) + 1)));
  const avgdl = docs.reduce((a, d) => a + d.toks.length, 0) / Math.max(1, docs.length);
  index = { docs, df, avgdl, N: docs.length, books };
  return index;
}

export async function search(query, { bookIds = null, k = 8 } = {}) {
  const ix = await getIndex();
  const q = [...new Set(tokenize(query))];
  if (!q.length) return [];
  const k1 = 1.4, b = 0.75;
  const phrase = foldKey(query);
  const scored = [];
  for (const d of ix.docs) {
    if (bookIds && !bookIds.includes(d.c.book)) continue;
    let s = 0;
    const tf = new Map();
    d.toks.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
    for (const t of q) {
      const f = tf.get(t); if (!f) continue;
      const n = ix.df.get(t) || 0;
      const idf = Math.log(1 + (ix.N - n + 0.5) / (n + 0.5));
      s += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.toks.length / ix.avgdl));
    }
    if (s > 0 && phrase.length > 6 && foldKey(d.c.text).includes(phrase)) s *= 1.6;
    if (s > 0) scored.push({ chunk: d.c, book: ix.books[d.c.book], score: s });
  }
  return scored.sort((a, b2) => b2.score - a.score).slice(0, k);
}

export function citeLabel(hit) {
  const b = hit.book || {};
  const parts = [b.title || 'Untitled'];
  if (b.author) parts.push(b.author);
  if (hit.chunk.chapter) parts.push(hit.chunk.chapter);
  if (hit.chunk.page != null) parts.push('p. ' + hit.chunk.page);
  return parts.join(' · ');
}

// Grounded answer: the model sees numbered excerpts and must cite [n]. Afterwards every
// quotation in the answer is checked against the excerpts; unverifiable quotes are flagged.
// `hits` lets the caller pass the exact passages it previewed to the user, so what was shown is
// exactly what is sent.
export async function askBooks(question, { bookIds = null, onText, history = [], hits: given = null, signal, maxTokens = 1400 } = {}) {
  const hits = given || await search(question, { bookIds, k: 8 });
  if (!hits.length) return { answer: '', hits, verification: { quotes: [], unverified: [] }, empty: true };
  const excerpts = hits.map((h, i) => `[${i + 1}] (${citeLabel(h)})\n${h.chunk.text}`).join('\n\n');
  const system = `You are VERBUM's Book Scholar. Answer ONLY from the numbered excerpts of the user's own books below.
- Cite every claim with [n] right after it. If the excerpts do not contain the answer, say so plainly — do not fill gaps from general knowledge unless you label it explicitly as "(genel bilgi / general knowledge — not from the book)".
- Quote at most a short phrase (under 15 words) in double quotes, copied exactly from an excerpt; otherwise paraphrase.
- Distinguish: what the book explicitly says vs. your synthesis of it. Never attribute your own examples to the author.

EXCERPTS
${excerpts}`;
  const answer = await ai({ system, messages: [...history, { role: 'user', content: question }], onText, maxTokens, signal });
  return { answer, hits, verification: verifyQuotes(answer, hits) };
}

export function verifyQuotes(answer, hits) {
  const corpus = foldKey(hits.map((h) => h.chunk.text).join(' '));
  const quotes = [...answer.matchAll(/[“"]([^”"]{8,240})[”"]/g)].map((m) => m[1]);
  const unverified = quotes.filter((q) => !corpus.includes(foldKey(q)));
  const citeNums = [...answer.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]));
  const badCites = citeNums.filter((n) => n < 1 || n > hits.length);
  return { quotes, unverified, badCites, cited: [...new Set(citeNums)].filter((n) => n >= 1 && n <= hits.length) };
}

// Locate a Lowndes technique / Yes! chapter passage inside the user's imported copy.
export async function findPassage(tag, kind, n) {
  const book = (await listBooks()).find((b) => b.tag === tag);
  if (!book) return null;
  const chunks = await bookChunks(book.id);
  if (tag === 'lowndes') {
    const re = new RegExp(`T(?:e)?echnique #\\s*${n}\\b`);
    const i = chunks.findIndex((c) => re.test(c.text));
    if (i < 0) return { book, chunks: [] };
    return { book, chunks: chunks.slice(Math.max(0, i - 1), i + 2) };
  }
  if (tag === 'yes') {
    const { yesTitles } = await import('../data/yes-titles.js');
    const title = foldKey(yesTitles[n - 1]).slice(0, 40);
    const i = chunks.findIndex((c) => foldKey(c.chapter || '').startsWith(title) || foldKey(c.text).startsWith(title));
    if (i < 0) return { book, chunks: [] };
    const ch = chunks[i].chapter;
    return { book, chunks: chunks.filter((c, j) => j >= i && c.chapter === ch).slice(0, 12) };
  }
  return null;
}
