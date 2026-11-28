// Shell behaviour shared by every platform, designed first for the Android app:
//  • Layers: dialogs, sheets, the palette, the navigation drawer and phone AI sheet each push one
//    history entry, so the system Back button closes the top layer before it changes the route.
//  • Exit guard (Android app only): reaching the first history entry shows "press Back again to exit"
//    instead of closing the app at once.
//  • Drafts: text typed into <textarea>s (and inputs marked data-draft) is kept per screen, so a fold,
//    a language switch, a re-render or an Android process restart does not lose it.
//  • Resume: the last screen and scroll position are restored when the app starts without a route.
//  • Keyboard: body.kb-open while the on-screen keyboard is up (bottom tabs hide, composers stay visible).
import { L, toast } from '../core/state.js';

const stack = [];
let skipPops = 0;
let popWaiters = [];
const isApp = () => !!globalThis.VerbumAndroid;

export function pushLayer(close, name = '') {
  const id = 'L' + Math.random().toString(36).slice(2, 9);
  stack.push({ id, close, name });
  try { history.pushState({ vLayer: id }, ''); } catch { /* sandboxed */ }
  return id;
}
/** Call when a layer closes by itself (X button, Esc, backdrop). Removes its history entry; the returned
 *  promise resolves once that history step has completed, so a caller that navigates next (palette) does
 *  not race with it. */
export function popLayer(id) {
  const i = stack.findIndex((l) => l.id === id);
  if (i < 0) return Promise.resolve();
  stack.splice(i, 1);
  if (history.state && history.state.vLayer === id) {
    skipPops++; history.back();
    return new Promise((res) => { popWaiters.push(res); setTimeout(res, 400); });
  }
  return Promise.resolve();
}
/** Forget a layer whose closing coincides with a navigation (e.g. tapping a link in the drawer): its
 *  history entry is left behind and skipped automatically if Back ever reaches it. */
export function dropLayer(id) { const i = stack.findIndex((l) => l.id === id); if (i >= 0) stack.splice(i, 1); }
export const layerOpen = () => stack.length > 0;

if (typeof window !== 'undefined') window.addEventListener('popstate', (e) => {
  if (skipPops > 0) { skipPops--; const w = popWaiters; popWaiters = []; w.forEach((f) => f()); return; }
  const top = stack.pop();
  if (top) { try { top.close({ fromHistory: true }); } catch (err) { console.warn(err); } return; }
  // A stale layer entry (its layer already closed after a navigation): step over it.
  if (e.state && e.state.vLayer) { skipPops++; history.back(); return; }
  if (isApp() && e.state && e.state.vRoot) toast(L('Çıkmak için tekrar Geri’ye bas.', 'Press Back again to exit.'), 'info', 2200);
});

export function initShellBehaviours() {
  if (isApp()) {
    try { history.replaceState({ vRoot: true }, ''); history.pushState({ vBase: true }, ''); } catch { /* ignore */ }
  }
  initDrafts(); initKeyboard(); initResume();
}

// ── Drafts ──────────────────────────────────────────────────────────────────────────────────────
const DKEY = 'vdraft:';
const routeKey = () => location.hash.replace(/^#\/?/, '') || 'today';
const fieldKey = (el) => (el.id || el.dataset.draft ? DKEY + routeKey() + ':' + (el.dataset.draft || el.id) : '');
const draftable = (el) => el && ((el.tagName === 'TEXTAREA' && !el.readOnly) || (el.tagName === 'INPUT' && el.dataset.draft)) && !el.closest('[data-no-draft]') && el.type !== 'password';
function saveDraft(el) {
  const k = fieldKey(el); if (!k) return;
  try { if (el.value) localStorage.setItem(k, JSON.stringify({ v: el.value, at: Date.now() })); else localStorage.removeItem(k); } catch { /* storage full or blocked */ }
}
export function clearDraft(el) { const k = el && fieldKey(el); if (k) try { localStorage.removeItem(k); } catch { /* ignore */ } }
function restoreDrafts(root = document) {
  root.querySelectorAll('textarea[id], textarea[data-draft], input[data-draft]').forEach((el) => {
    if (!draftable(el) || el.value) return;
    try {
      const d = JSON.parse(localStorage.getItem(fieldKey(el)) || 'null');
      if (d && d.v && Date.now() - d.at < 7 * 864e5) { el.value = d.v; el.dispatchEvent(new Event('input', { bubbles: true })); el.classList.add('draft-restored'); }
    } catch { /* ignore */ }
  });
}
function initDrafts() {
  let t = null;
  document.addEventListener('input', (e) => { if (draftable(e.target)) { clearTimeout(t); const el = e.target; t = setTimeout(() => saveDraft(el), 300); } }, true);
  // Modules clear a composer by assigning value = '' after sending; treat that as "draft consumed".
  const desc = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
  Object.defineProperty(HTMLTextAreaElement.prototype, 'value', {
    configurable: true, get() { return desc.get.call(this); },
    set(v) { desc.set.call(this, v); if (v === '' && this.isConnected) clearDraft(this); },
  });
  window.addEventListener('verbum:rendered', () => restoreDrafts(document.getElementById('page') || document));
  // Screens that rebuild their editors after async loads get their drafts back too.
  let mt = null;
  new MutationObserver((muts) => {
    if (!muts.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && (n.tagName === 'TEXTAREA' || n.querySelector?.('textarea'))))) return;
    clearTimeout(mt); mt = setTimeout(() => restoreDrafts(document.getElementById('page') || document), 30);
  }).observe(document.documentElement, { childList: true, subtree: true });
}

// ── On-screen keyboard ──────────────────────────────────────────────────────────────────────────
function initKeyboard() {
  if (!matchMedia('(pointer: coarse)').matches) return;
  let maxH = innerHeight, orient = screen.orientation?.type || '';
  const editing = () => { const a = document.activeElement; return a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/^(checkbox|radio|range|button|submit|color|file)$/.test(a.type)) || a.isContentEditable); };
  const update = () => {
    const o = screen.orientation?.type || ''; if (o !== orient) { orient = o; maxH = innerHeight; }
    const h = globalThis.visualViewport ? visualViewport.height : innerHeight;
    if (innerHeight > maxH) maxH = innerHeight;
    const open = editing() && h < maxH * 0.78;
    document.body.classList.toggle('kb-open', open);
    if (open) { const a = document.activeElement; if (a && a.getBoundingClientRect().bottom > h - 8) a.scrollIntoView({ block: 'center' }); }
  };
  (globalThis.visualViewport || window).addEventListener('resize', update);
  document.addEventListener('focusin', () => setTimeout(update, 250));
  document.addEventListener('focusout', () => setTimeout(update, 250));
}

// ── Resume last screen ─────────────────────────────────────────────────────────────────────────
const RKEY = 'vlast';
function initResume() {
  const save = () => { try { localStorage.setItem(RKEY, JSON.stringify({ h: location.hash, y: Math.round(scrollY), at: Date.now() })); } catch { /* ignore */ } };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
  window.addEventListener('pagehide', save);
  let st = null;
  window.addEventListener('scroll', () => { clearTimeout(st); st = setTimeout(save, 600); }, { passive: true });
}
/** Returns the hash to open at start-up when the app was launched without one (null = default). */
export function resumeTarget() {
  if (location.hash && location.hash !== '#' && location.hash !== '#/') return null;
  try {
    const d = JSON.parse(localStorage.getItem(RKEY) || 'null');
    if (d && d.h && d.h.startsWith('#/') && Date.now() - d.at < 12 * 3600e3) return d;
  } catch { /* ignore */ }
  return null;
}
