// Content packs are embedded in index.html as <script type="application/json" id="vpack-NAME">
// and parsed only when an academy first needs them (nothing is parsed at start-up).
const cache = new Map();
const disabledKey = 'vpacks-off';
export function registerPack(name, data) { cache.set(name, data); } // tests / Node
export function pack(name) {
  if (cache.has(name)) return cache.get(name);
  let data = null;
  try { const el = typeof document !== 'undefined' && document.getElementById('vpack-' + name); if (el) data = JSON.parse(el.textContent); } catch { data = null; }
  cache.set(name, data);
  return data;
}
export function packList() {
  if (typeof document === 'undefined') return [...cache.keys()].map((name) => ({ name, bytes: 0 }));
  return [...document.querySelectorAll('script[id^="vpack-"]')].map((el) => ({ name: el.id.slice(6), bytes: new Blob([el.textContent]).size }));
}
// A pack can be switched off (its content hidden) without touching cards, states or history.
export function packEnabled(name) { try { return !JSON.parse(localStorage.getItem(disabledKey) || '[]').includes(name); } catch { return true; } }
export function setPackEnabled(name, on) {
  let off = []; try { off = JSON.parse(localStorage.getItem(disabledKey) || '[]'); } catch {}
  off = off.filter((x) => x !== name); if (!on) off.push(name);
  try { localStorage.setItem(disabledKey, JSON.stringify(off)); } catch {}
}
export const langPack = (lang) => (packEnabled(lang) ? pack(lang) : null);
export function freqList(lang) { const p = pack('freq-' + lang); return p ? p.words.split('\n') : []; }
