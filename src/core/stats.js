import { db } from './db.js';

// Shared study statistics (status bar, weekly report). Same rules as the Today screen: a study day is a
// day with a card review or a new card; today may still be empty without breaking the streak.
const day = (d) => d.toISOString().slice(0, 10);
export function streakFrom(dayset, now = new Date()) {
  const today = day(now);
  let streak = 0;
  for (const d = new Date(now); ; d.setDate(d.getDate() - 1)) {
    const k = day(d);
    if (dayset.has(k)) streak++;
    else if (streak === 0 && k === today) continue;
    else break;
  }
  return streak;
}
let cache = null;
export async function studyStreak({ fresh = false } = {}) {
  if (!fresh && cache && Date.now() - cache.at < 60000) return cache.v;
  const [rev, cards] = await Promise.all([db.all('revlog'), db.all('cards')]);
  const dayset = new Set(rev.map((r) => String(r.at).slice(0, 10)).concat(cards.map((c) => String(c.created || '').slice(0, 10))));
  const today = day(new Date());
  const v = { streak: streakFrom(dayset), newToday: cards.filter((c) => c.kind === 'word' && String(c.created || '').startsWith(today)).length };
  cache = { at: Date.now(), v };
  return v;
}
document.addEventListener('verbum:cards-changed', () => { cache = null; });
