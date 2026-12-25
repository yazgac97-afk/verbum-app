// Independent learning profile per academy (level, daily target, pause, last screen, preferences).
// Stored in kv as `profile:<id>`; word/sense states and mistakes live in the `sessions` store with
// their own kinds, so no IndexedDB schema change is needed and nothing existing is touched.
import { db, kvGet, kvSet } from '../core/db.js';
import { state, setSetting } from '../core/state.js';
import { uid } from '../core/util.js';
import { ACADEMIES, academy } from './registry.js';

const DEFAULT_PROFILE = {
  level: 'A1', levelSource: 'default', // default | placement | manual
  daily: { target: 10, paused: false, minutes: 15 },
  explain: 'tr',           // tr | target | both | en
  region: 'es-ES',         // Spanish only: es-ES | es-419 | mixed
  lastRoute: '', startedAt: null, placement: null,
};
const cache = new Map();
export async function getProfile(id) {
  if (cache.has(id)) return cache.get(id);
  const p = { ...structuredClone(DEFAULT_PROFILE), ...(await kvGet('profile:' + id, {})) };
  p.daily = { ...DEFAULT_PROFILE.daily, ...(p.daily || {}) };
  cache.set(id, p);
  return p;
}
export async function saveProfile(id, patch) {
  const p = { ...(await getProfile(id)), ...patch };
  if (!p.startedAt) p.startedAt = new Date().toISOString();
  cache.set(id, p);
  await kvSet('profile:' + id, p);
  document.dispatchEvent(new CustomEvent('verbum:profile', { detail: { id } }));
  return p;
}
export const currentAcademy = () => academy(state.settings.academy || 'tr');

// Switching academy remembers where you were in the previous one and returns to where you were
// in the next one; the interface language is never changed by this.
export async function switchAcademy(id) {
  const prev = currentAcademy();
  if (prev.id === id) return;
  await saveProfile(prev.id, { lastRoute: location.hash });
  await setSetting('academy', id, { silent: true });
  const next = academy(id), p = await getProfile(id);
  const back = p.lastRoute && belongsTo(p.lastRoute, id) ? p.lastRoute : next.home;
  location.hash = back;
  document.dispatchEvent(new CustomEvent('verbum:academy', { detail: { id } }));
}
// A route "belongs" to an academy if it is that academy's own area.
export function belongsTo(hash, id) {
  const h = String(hash || '');
  if (['en', 'fr', 'it', 'es'].includes(id)) return h.startsWith('#/la/' + id);
  if (id === 'poly') return h.startsWith('#/poly');
  if (id === 'pro') return h.startsWith('#/pro');
  if (id === 'ota') return h.startsWith('#/academy/historical') || h.startsWith('#/atlas');
  return !/^#\/(la|poly|pro)\b/.test(h);
}
// Keep lastRoute fresh as the user moves around inside the current academy.
export function trackRoute() {
  const a = currentAcademy();
  // The write reads the profile at fire time so it can never overwrite a newer save with stale data.
  if (belongsTo(location.hash, a.id) && cache.has(a.id)) { const h = location.hash, id = a.id; cache.get(id).lastRoute = h; clearTimeout(trackRoute.t); trackRoute.t = setTimeout(() => { const cur = cache.get(id); if (cur) { cur.lastRoute = h; kvSet('profile:' + id, cur); } }, 800); }
}

// ── Per-sense word states (a word can be known in one sense and new in another) ──
// id: ws:<lang>:<lemma>#<sense>; state: new | learning | known | review ; fav
export const senseKey = (lang, lemma, sense = 0) => `ws:${lang}:${String(lemma).normalize('NFC').toLocaleLowerCase(lang)}#${sense}`;
export async function wordStates(lang) {
  const rows = await db.byIndex('sessions', 'kind', 'wordstate');
  return new Map(rows.filter((r) => r.lang === lang).map((r) => [r.id, r]));
}
export async function setWordState(lang, lemma, sense, patch) {
  const id = senseKey(lang, lemma, sense);
  const cur = (await db.get('sessions', id)) || { id, kind: 'wordstate', lang, lemma, sense, state: 'new', seen: 0, at: new Date().toISOString() };
  const next = { ...cur, ...patch, at: new Date().toISOString(), seen: (cur.seen || 0) + (patch.state ? 1 : 0) };
  await db.put('sessions', next);
  return next;
}

// ── Mistake intelligence ──
export const MISTAKE_CATS = [['article', 'Tanımlık', 'Article'], ['gender', 'Cinsiyet', 'Gender'], ['agreement', 'Uyum', 'Agreement'], ['vocab', 'Kelime', 'Vocabulary'], ['pron', 'Telaffuz', 'Pronunciation'], ['tense', 'Zaman', 'Tense'], ['mood', 'Kip', 'Mood'], ['prep', 'Edat', 'Preposition'], ['order', 'Sözcük sırası', 'Word order'], ['conj', 'Çekim', 'Conjugation'], ['translate', 'Çeviri', 'Translation'], ['register', 'Üslup', 'Register'], ['falsefriend', 'Yalancı eş', 'False friend'], ['interference', 'Dil karışması', 'Language interference'], ['spelling', 'Yazım / aksan', 'Spelling / accents']];
// One entry per item per day: reopening a lesson, retaking a test or reloading the page does not count the
// same mistake twice. Returns false when it was already recorded today.
export async function recordMistake(lang, cat, item, detail = '') {
  const it = String(item).slice(0, 200), day = new Date().toDateString();
  const dup = (await db.byIndex('sessions', 'kind', 'mistake')).some((m) => m.lang === lang && m.item === it && new Date(m.at).toDateString() === day);
  if (dup) return false;
  await db.put('sessions', { id: uid('mis'), kind: 'mistake', lang, cat, item: it, detail: String(detail).slice(0, 300), at: new Date().toISOString() });
  return true;
}
/** How an item was answered: first try wrong/right, and the follow-up “try again” independent or assisted. */
export async function recordAttempt(lang, item, rec) {
  await db.put('sessions', { id: uid('att'), kind: 'attempt', lang, item: String(item).slice(0, 200), ...rec, at: new Date().toISOString() });
}
export async function mistakes(lang) { return (await db.byIndex('sessions', 'kind', 'mistake')).filter((m) => !lang || m.lang === lang); }
// A category counts as a recurring weakness only with ≥3 mistakes on ≥2 different days in 30 days.
export function recurring(list) {
  const since = Date.now() - 30 * 864e5, by = {};
  list.filter((m) => new Date(m.at).getTime() >= since).forEach((m) => { (by[m.cat] ||= { n: 0, days: new Set(), items: [] }); by[m.cat].n++; by[m.cat].days.add(m.at.slice(0, 10)); by[m.cat].items.push(m); });
  return Object.entries(by).map(([cat, v]) => ({ cat, n: v.n, days: v.days.size, items: v.items, recurring: v.n >= 3 && v.days.size >= 2 })).sort((a, b) => b.n - a.n);
}
export { ACADEMIES };
