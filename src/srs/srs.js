import { fsrs, generatorParameters, createEmptyCard, Rating, State } from 'ts-fsrs';
import { db } from '../core/db.js';
import { uid } from '../core/util.js';

// Spaced repetition on FSRS (ts-fsrs, MIT licence). Each saved word / concept is its own card.
// Card kinds: word, etymology, rhetoric, technique, principle, book, sentence, custom.
const scheduler = fsrs(generatorParameters({ request_retention: 0.9, maximum_interval: 3650, enable_fuzz: true }));
export { Rating };

export function newCard({ kind, front, back, lang, ref, deck, extra }) {
  const c = createEmptyCard(new Date());
  return {
    id: uid('card'), kind, front, back, lang: lang || 'tr', ref: ref || null, deck: deck || kind, extra: extra || {},
    created: new Date().toISOString(),
    fsrs: serialize(c),
  };
}
const serialize = (c) => ({ ...c, due: new Date(c.due).toISOString(), last_review: c.last_review ? new Date(c.last_review).toISOString() : null });
const revive = (f) => ({ ...f, due: new Date(f.due), last_review: f.last_review ? new Date(f.last_review) : undefined });

export async function addCard(spec) {
  // Avoid duplicates of the same reference (e.g. the same word saved twice).
  if (spec.ref) {
    const existing = (await db.all('cards')).find((c) => c.ref === spec.ref && c.kind === spec.kind);
    if (existing) return { card: existing, duplicate: true };
  }
  const card = newCard(spec);
  await db.put('cards', card);
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('verbum:card-added', { detail: { id: card.id, kind: card.kind } }));
  return { card, duplicate: false };
}

export function preview(card, now = new Date()) {
  const r = scheduler.repeat(revive(card.fsrs), now);
  return { 1: r[Rating.Again].card.due, 2: r[Rating.Hard].card.due, 3: r[Rating.Good].card.due, 4: r[Rating.Easy].card.due };
}

// One grade = one revlog entry + one schedule update, written in a single transaction. A card that is
// already being graded is ignored, so a double click/tap cannot create duplicate reviews.
const grading = new Set();
let lastGrade = null; // { before, revId } — for one-step undo
// `now` lets the caller grade at the same instant it previewed, so the shown interval and the saved due date match.
export async function grade(card, rating, { ms, dir, mode, now: at } = {}) {
  if (grading.has(card.id)) return null;
  grading.add(card.id);
  try {
    const before = JSON.parse(JSON.stringify(card));
    const now = at instanceof Date ? at : new Date();
    const r = scheduler.next(revive(card.fsrs), now, rating);
    const fsrsNext = serialize(r.card);
    // Recall facts used by the vocabulary ladder, kept on the card so the ladder never needs to
    // rescan the whole review log: ok = recalled at least once, prod = recalled in production.
    const recall = rating >= 2 ? { ok: 1, ...(card.recall?.prod || dir === 'production' ? { prod: 1 } : {}) } : card.recall;
    if (recall) card.recall = recall;
    // Memory aids may have been added to the stored card while this copy was on screen: keep them.
    const stored = await db.get('cards', card.id);
    if (stored?.extra) for (const k of ['mnemo', 'chain']) { if (stored.extra[k] && !card.extra?.[k]) card.extra = { ...(card.extra || {}), [k]: stored.extra[k] }; }
    // mode: how the item was recalled — 'cue' (memory aid shown), 'free' (plain recall), 'recog' (choice), 'prod' (own sentence)
    const revId = uid('rev');
    await db.putAtomic([['cards', { ...card, fsrs: fsrsNext }], ['revlog', { id: revId, card: card.id, kind: card.kind, rating, at: now.toISOString(), ms: ms || null, state: r.log.state, stability: r.card.stability, ...(dir ? { dir } : {}), ...(mode ? { mode } : {}) }]]);
    card.fsrs = fsrsNext;
    lastGrade = { before, revId, cardId: card.id };
    return card;
  } finally { grading.delete(card.id); }
}

/** Undo the most recent grade: restores the card's previous schedule and removes that review from the log in
 *  one transaction, so queues, history and reports all go back together. Returns the restored card or null. */
export async function undoLastGrade() {
  if (!lastGrade) return null;
  const { before, revId } = lastGrade; lastGrade = null;
  await db.putAtomic([['cards', before], ['revlog', revId, 'del']]);
  if (typeof document !== 'undefined') document.dispatchEvent(new Event('verbum:cards-changed'));
  return before;
}
export const canUndoGrade = () => !!lastGrade;
/** Human preview of the next due date for each rating, from the installed FSRS scheduler. */
export function previewLabels(card, now = new Date(), lang = 'tr') {
  const p = preview(card, now), out = {};
  for (const k of [1, 2, 3, 4]) {
    const mins = Math.max(0, Math.round((p[k] - now) / 60000));
    out[k] = mins < 60 ? `${Math.max(1, mins)} ${lang === 'en' ? 'min' : 'dk'}` : mins < 60 * 24 ? `${Math.round(mins / 60)} ${lang === 'en' ? 'h' : 'sa'}` : mins < 60 * 24 * 60 ? `${Math.round(mins / 1440)} ${lang === 'en' ? 'd' : 'g'}` : `${Math.round(mins / 43200)} ${lang === 'en' ? 'mo' : 'ay'}`;
  }
  return out;
}

// Verbum learning states, derived from FSRS memory state (Verbum's own thresholds).
export function learnState(card) {
  const f = card.fsrs;
  if (f.state === State.New) return 'NEW';
  if (f.state === State.Relearning || (f.lapses >= 3 && f.stability < 10)) return 'NEEDS_REINFORCEMENT';
  if (f.state === State.Learning) return 'LEARNING';
  if (f.stability >= 60) return 'MASTERED';
  return 'REVIEWING';
}

// Suspended cards keep their FSRS state and review log untouched; they are only left out of due
// queues until unsuspended.
export async function setSuspended(ids, on) {
  const set = new Set(ids), rows = (await db.all('cards')).filter((c) => set.has(c.id));
  rows.forEach((c) => { if (on) c.suspended = true; else delete c.suspended; });
  await db.putAtomic(rows.map((c) => ['cards', c]));
  return rows.length;
}
export async function dueCards({ limit = 200, kinds = null } = {}) {
  const now = Date.now();
  const all = await db.all('cards');
  return all
    .filter((c) => !c.suspended && (!kinds || kinds.includes(c.kind)) && new Date(c.fsrs.due).getTime() <= now)
    .sort((a, b) => new Date(a.fsrs.due) - new Date(b.fsrs.due))
    .slice(0, limit);
}

export const STATE_LABEL = {
  NEW: ['Yeni', 'New'], LEARNING: ['Öğreniliyor', 'Learning'], REVIEWING: ['Tekrarda', 'Reviewing'],
  MASTERED: ['Ustalaşıldı', 'Mastered'], NEEDS_REINFORCEMENT: ['Pekiştirme gerekli', 'Needs reinforcement'],
};
