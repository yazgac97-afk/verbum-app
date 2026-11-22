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
  return { card, duplicate: false };
}

export function preview(card, now = new Date()) {
  const r = scheduler.repeat(revive(card.fsrs), now);
  return { 1: r[Rating.Again].card.due, 2: r[Rating.Hard].card.due, 3: r[Rating.Good].card.due, 4: r[Rating.Easy].card.due };
}

export async function grade(card, rating, { ms } = {}) {
  const now = new Date();
  const r = scheduler.next(revive(card.fsrs), now, rating);
  card.fsrs = serialize(r.card);
  await db.put('cards', card);
  await db.put('revlog', { id: uid('rev'), card: card.id, kind: card.kind, rating, at: now.toISOString(), ms: ms || null, state: r.log.state, stability: r.card.stability });
  return card;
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

export async function dueCards({ limit = 200, kinds = null } = {}) {
  const now = Date.now();
  const all = await db.all('cards');
  return all
    .filter((c) => (!kinds || kinds.includes(c.kind)) && new Date(c.fsrs.due).getTime() <= now)
    .sort((a, b) => new Date(a.fsrs.due) - new Date(b.fsrs.due))
    .slice(0, limit);
}

export const STATE_LABEL = {
  NEW: ['Yeni', 'New'], LEARNING: ['Öğreniliyor', 'Learning'], REVIEWING: ['Tekrarda', 'Reviewing'],
  MASTERED: ['Ustalaşıldı', 'Mastered'], NEEDS_REINFORCEMENT: ['Pekiştirme gerekli', 'Needs reinforcement'],
};
