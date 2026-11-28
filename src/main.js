import { state, loadSettings, setSetting, onChange, L, APP_VERSION, toast } from './core/state.js';
import { html, $, $$, esc, raw } from './core/util.js';
import { snapshotBeforeUpgrade } from './core/db.js';
import { migratePlainKey } from './core/secure.js';
import { icon, BRAND_MARK } from './ui/components.js';
import { GROUPS, SCREENS, MOBILE_TABS, groupOf } from './ui/nav.js';
import { dueCards } from './srs/srs.js';
import { aiStatus, onAiStatus, emitStatus } from './ai/client.js';
import { openPalette } from './ui/palette.js';
import { pushLayer, popLayer, dropLayer, initShellBehaviours, resumeTarget } from './ui/layers.js';
import { initShortcuts, clearActions } from './ui/shortcuts.js';
import { initAiPanel, toggleAiPanel } from './ui/aipanel.js';
import { maybeOnboard } from './ui/onboarding.js';
import * as M from './modules/index.js';
import { backfillRecall } from './modules/academy.js';

// ── Router ── #/name/p0/p1 — route names are persistent IDs (unchanged since v0.1).
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [name, ...rest] = h.split('/');
  const params = {};
  rest.forEach((p, i) => { try { params[i] = decodeURIComponent(p); } catch { params[i] = p; } });
  // v0.1 links: #/settings/ai → AI Settings screen
  if (name === 'settings' && params[0] === 'ai') return { name: 'aisettings', params: {} };
  if (M[name]) return { name, params };
  return { name: 'today', params: {}, unknown: name || '' };
}
export function go(name, ...params) { location.hash = '#/' + [name, ...params.map(encodeURIComponent)].join('/'); }
globalThis.verbumGo = go;
globalThis.verbumRefresh = () => renderPage({ keepScroll: true });

const title = (id) => { const s = SCREENS[id]; return s ? L(s.tr, s.en) : id; };

// ── Sidebar ──
async function sidebarHtml() {
  const s = state.settings, fav = s.sidebar.favourites || [], route = state.route.name;
  const due = (await dueCards({ limit: 999 })).length;
  const link = (id, { pinnable = true } = {}) => {
    const sc = SCREENS[id]; if (!sc) return '';
    const on = fav.includes(id);
    return html`<a class="sb-link ${route === id ? 'active' : ''}" href="#/${id}" data-nav="${id}" data-tip="${title(id)}" data-tip-pos="right">${icon(sc.icon)}<span>${title(id)}</span>
      ${id === 'review' && due ? html`<em class="count">${due}</em>` : ''}
      ${pinnable && id !== 'review' ? html`<button class="pin ${on ? 'on' : ''}" data-pin="${id}" aria-label="${on ? L('Sabitlemeyi kaldır', 'Unpin') : L('Sabitle', 'Pin')}" title="${on ? L('Sabitlemeyi kaldır', 'Unpin') : L('Favorilere sabitle', 'Pin to favourites')}">${icon('pin')}</button>` : ''}</a>`;
  };
  const recents = (s.recents || []).filter((r) => SCREENS[r.id] && !fav.includes(r.id)).slice(0, 4);
  return html`
    <div class="sb-head"><a class="wordmark" href="#/today" aria-label="Verbum"><span class="v">${raw(BRAND_MARK)}</span><span class="rest">Verbum</span></a><span class="grow"></span>
      <button class="icon-btn collapse-btn" id="sbCollapse" aria-label="${L('Kenar çubuğunu daralt', 'Collapse sidebar')}" title="${L('Daralt', 'Collapse')} (Ctrl+B)">${icon('sidebar')}</button></div>
    <div class="sb-scroll">
      ${fav.length ? html`<div class="sb-group"><div class="eyebrow">${L('Favoriler', 'Favourites')}</div>${fav.map((id) => link(id))}</div>` : ''}
      ${s.sidebar.showRecents && recents.length ? html`<div class="sb-group sb-recent"><div class="eyebrow">${L('Son açılanlar', 'Recent')}</div>${recents.map((r) => html`<a class="sb-link" href="${r.href}" data-tip="${r.label}" data-tip-pos="right">${icon(SCREENS[r.id].icon)}<span>${r.label}</span></a>`)}</div>` : ''}
      ${GROUPS.map((g) => html`<div class="sb-group"><div class="eyebrow">${L(g.tr, g.en)}</div>${g.items.map((id) => link(id))}</div>`)}
    </div>
    <div class="sb-foot">
      <a class="sb-link" href="#/aisettings" data-tip="${L('Yapay Zekâ Ayarları', 'AI Settings')}" data-tip-pos="right" id="sbAi">${icon('key')}<span>${L('Yapay Zekâ', 'AI')} · <em id="sbAiState" class="tiny"></em></span></a>
      <button class="sb-link" id="sbExpand" aria-label="${L('Kenar çubuğunu genişlet', 'Expand sidebar')}">${icon(s.sidebar.collapsed ? 'chevron' : 'command')}<span>${L('Komut paleti', 'Command palette')} <kbd>Ctrl K</kbd></span></button>
    </div>`;
}
async function renderSidebar() {
  const sb = $('#sidebar'); if (!sb) return;
  sb.innerHTML = String(await sidebarHtml());
  updateAiState();
}

const STATUS_TEXT = {
  connected: ['Bağlı', 'Connected'], unconfigured: ['Yapılandırılmadı', 'Not configured'], connecting: ['Bağlanıyor…', 'Connecting…'],
  error: ['Hata', 'Error'], offline: ['Çevrimdışı', 'Offline'], unverified: ['Test edilmedi', 'Not tested'],
};
async function updateAiState(s) {
  s = s || await aiStatus();
  const t = L(...STATUS_TEXT[s]);
  const pill = $('#aiStatus');
  if (pill) { pill.dataset.s = s; pill.querySelector('.lbl').textContent = t; pill.title = L('Yapay Zekâ durumu: ', 'AI status: ') + t + ' — ' + L('ayarları aç', 'open settings'); }
  const sbs = $('#sbAiState'); if (sbs) sbs.textContent = t;
}

const SUB = { browse: ['Kartlar', 'Cards'], new: ['Yeni kart', 'New card'], daily: ['Günün kelimeleri', 'Today’s words'], historical: ['Osmanlıca', 'Ottoman'], tools: ['Araçlar', 'Tools'], engine: ['Dönüşüm Motoru', 'Transformation Engine'], argument: ['Argüman Mimarı', 'Argument Architect'], challenge: ['Günün görevi', 'Daily challenge'], replace: ['Kelime değiştirme', 'Word replacement'], rehearse: ['Konuşma provası', 'Rehearsal'], manipulation: ['Manipülasyon dedektörü', 'Manipulation detector'], library: ['Teknik kütüphanesi', 'Technique library'], lab: ['Uygulama lab.', 'Application lab'], lowndes: ['Lowndes', 'Lowndes'], yes: ['Yes!', 'Yes!'], explore: ['Kâşif', 'Explorer'], phrases: ['İfade defteri', 'Phrasebook'], play: ['Oyun', 'Game'], customise: ['Düzenle', 'Customise'], course: ['Kurs', 'Course'], device: ['Söz sanatı', 'Device'], topic: ['Konu', 'Topic'], drill: ['Alıştırma', 'Drill'], book: ['Kitap', 'Book'], '@compare': ['Karşılaştır', 'Compare'] };
function subLabel(r) {
  const p0 = String(r.params[0]), p1 = r.params[1] != null ? String(r.params[1]) : '';
  if (/^\d+$/.test(p1)) return (SUB[p0] ? L(...SUB[p0]) : p0) + ' #' + p1;
  if (SUB[p0] && !p1) return L(...SUB[p0]);
  const raw = p1 || p0;
  return SUB[raw] ? L(...SUB[raw]) : raw.replace(/[-_]/g, ' ');
}
function crumbsHtml() {
  const r = state.route, g = groupOf(r.name);
  const parts = [];
  if (g) parts.push(html`<span>${L(g.tr, g.en)}</span>`);
  parts.push(r.params[0] != null ? html`<a href="#/${r.name}">${title(r.name)}</a>` : html`<span class="here">${title(r.name)}</span>`);
  const sub = state.crumb || (r.params[0] != null ? subLabel(r) : '');
  if (sub && r.params[0] != null) parts.push(html`<span class="here">${sub}</span>`);
  return parts.map((p, i) => html`${i ? html`<span class="sep">/</span>` : ''}${p}`);
}

async function renderShell() {
  const s = state.settings;
  $('#app').innerHTML = String(html`
  <aside class="sidebar" id="sidebar" aria-label="${L('Gezinme', 'Navigation')}"></aside>
  <div class="sheet-back" id="navBack"></div>
  <main class="main" id="main">
    <header class="topbar">
      <button class="icon-btn menu-btn" id="menuBtn" aria-label="${L('Menü', 'Menu')}">${icon('menu')}</button>
      <nav class="crumbs" id="crumbs" aria-label="breadcrumb"></nav>
      <button class="top-search" id="topSearch" aria-label="${L('Ara ya da komut çalıştır', 'Search or run a command')}">${icon('search')}<span class="label">${L('Ara, git, çalıştır…', 'Search, jump, run…')}</span><span class="kbd">Ctrl K</span></button>
      <div class="top-actions">
        <span class="offline-chip" id="offChip" role="status" ${navigator.onLine === false ? '' : 'hidden'} title="${L('Çevrimdışı: kartlar, kitaplar, notlar ve kayıtlı sözlük girişleri çalışır; AI ve yeni sözlük aramaları bağlantı ister.', 'Offline: cards, books, notes and saved dictionary entries work; AI and new dictionary lookups need a connection.')}">${icon('wifioff')}<span class="hide-m">${L('Çevrimdışı', 'Offline')}</span></span>
        <button class="ai-status" id="aiStatus" data-s="unconfigured"><span class="dot"></span><span class="lbl"></span></button>
        <div class="seg hide-m" role="group" aria-label="${L('Dil', 'Language')}"><button data-lang="tr" class="${s.lang === 'tr' ? 'on' : ''}">TR</button><button data-lang="en" class="${s.lang === 'en' ? 'on' : ''}">EN</button></div>
        <button class="icon-btn hide-m" id="themeBtn" aria-label="${L('Görünüm', 'Appearance')}" title="${L('Görünüm: tema, vurgu rengi, yazı boyutu', 'Appearance: theme, accent, text size')}">${icon('palette')}</button>
        <button class="icon-btn" id="aiToggle" aria-label="${L('AI panelini aç', 'Open AI panel')}" title="${L('AI paneli', 'AI panel')} (Ctrl+J)">${icon('spark')}</button>
      </div>
    </header>
    <div class="page" id="page"></div>
  </main>
  <aside class="ai-panel" id="aiPanel" hidden aria-label="${L('AI Mentor paneli', 'AI Mentor panel')}"></aside>
  <nav class="mobile-tabs" aria-label="${L('Ana sekmeler', 'Main tabs')}">${MOBILE_TABS.map((t) => html`<a href="#/${t.id}" data-tab="${t.id}">${icon(t.icon)}<span>${L(t.tr, t.en)}</span></a>`)}</nav>`);

  await renderSidebar();
  $('#menuBtn').onclick = () => (document.body.classList.contains('nav-open') ? closeNav() : openNav());
  $('#navBack').onclick = () => closeNav();
  $('#topSearch').onclick = () => openPalette();
  $('#aiStatus').onclick = () => go('aisettings');
  $('#aiToggle').onclick = () => toggleAiPanel();
  $('#themeBtn').onclick = () => go('appearance');
  $$('.topbar [data-lang]').forEach((b) => (b.onclick = () => setSetting('lang', b.dataset.lang)));
  $('#sidebar').addEventListener('click', (e) => {
    const pin = e.target.closest('[data-pin]');
    if (pin) { e.preventDefault(); e.stopPropagation(); togglePin(pin.dataset.pin); return; }
    if (e.target.closest('#sbCollapse')) { setSetting('sidebar.collapsed', true); return; }
    if (e.target.closest('#sbExpand')) { if (state.settings.sidebar.collapsed) setSetting('sidebar.collapsed', false); else openPalette(); return; }
    if (e.target.closest('a')) closeNav(true);
  });
  initAiPanel($('#aiPanel'));
}

function togglePin(id) {
  const fav = (state.settings.sidebar.favourites || []).slice();
  const i = fav.indexOf(id);
  i >= 0 ? fav.splice(i, 1) : fav.push(id);
  setSetting('sidebar.favourites', fav);
  toast(i >= 0 ? L('Favorilerden çıkarıldı.', 'Removed from favourites.') : L('Favorilere sabitlendi.', 'Pinned to favourites.'), 'ok', 1800);
}

function rememberRecent(r) {
  if (r.params[0] == null) return;
  const href = location.hash || '#/' + r.name;
  const label = state.crumb ? `${title(r.name)} · ${state.crumb}` : title(r.name);
  const list = (state.settings.recents || []).filter((x) => x.href !== href && x.label !== label);
  list.unshift({ id: r.name, href, label, at: Date.now() });
  setSetting('recents', list.slice(0, 12), { silent: true });
}

// Default context = the screen itself; modules refine it with setContext().
function setContextQuiet(r) { state.context = { label: title(r.name), at: Date.now() }; document.dispatchEvent(new CustomEvent('verbum:context', { detail: state.context })); }

// ── Page rendering ──
let renderToken = 0, lastRoute = '';
let navLayer = null;
function openNav() { document.body.classList.add('nav-open'); if (!navLayer) navLayer = pushLayer(() => { navLayer = null; document.body.classList.remove('nav-open'); }, 'nav'); }
function closeNav(navigating = false) { document.body.classList.remove('nav-open'); if (navLayer) { const l = navLayer; navLayer = null; if (navigating) dropLayer(l); else popLayer(l); } }

async function renderPage({ keepScroll = false } = {}) {
  const r = parseHash();
  const routeKey = r.name + '/' + Object.values(r.params).join('/');
  state.route = r; state.crumb = '';
  clearActions();
  if (routeKey !== lastRoute) setContextQuiet(r);
  if (navLayer) closeNav(true);
  document.body.classList.remove('nav-open', 'focus-mode');
  $$('#sidebar [data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === r.name));
  $$('.mobile-tabs [data-tab]').forEach((a) => a.classList.toggle('active', MOBILE_TABS.find((t) => t.id === a.dataset.tab).match.includes(r.name)));
  const page = $('#page');
  const token = ++renderToken;
  const t0 = performance.now();
  const view = document.createElement('div');
  view.className = routeKey !== lastRoute ? 'view-enter' : '';
  page.replaceChildren(view);
  page.className = 'page';
  const sy = window.scrollY;
  try {
    await M[r.name].render(view, r.params, () => token !== renderToken);
  } catch (e) {
    console.error(e);
    if (token === renderToken && view.isConnected) view.innerHTML = String(html`<div class="notice bad">${L('Bu ekran yüklenirken bir hata oldu:', 'This screen failed to load:')} ${String(e.message || e)}</div>`);
  }
  if (token !== renderToken) return;
  $('#crumbs').innerHTML = String(html`${crumbsHtml()}`);
  document.title = `${title(r.name)}${state.crumb ? ' · ' + state.crumb : ''} — Verbum`;
  if (r.unknown) toast(L(`“${r.unknown}” adında bir ekran yok; Bugün açıldı.`, `There is no screen called “${r.unknown}”; opened Today.`), 'warn', 3500);
  if (routeKey !== lastRoute) { rememberRecent(r); if (!keepScroll) window.scrollTo(0, 0); $('#page').focus?.({ preventScroll: true }); }
  else if (keepScroll) window.scrollTo(0, sy);
  lastRoute = routeKey;
  // Lightweight instrumentation for performance tests and diagnostics (no data leaves the device).
  const ms = Math.round(performance.now() - t0);
  globalThis.__verbumRender = { route: routeKey, ms, nodes: page.getElementsByTagName('*').length };
  window.dispatchEvent(new CustomEvent('verbum:rendered', { detail: globalThis.__verbumRender }));
}
// Modules may set a sub-crumb (e.g. the word on screen) and refresh the breadcrumb.
globalThis.verbumCrumb = (text) => { state.crumb = text; const c = $('#crumbs'); if (c) c.innerHTML = String(html`${crumbsHtml()}`); document.title = `${title(state.route.name)} · ${text} — Verbum`; };

async function boot() {
  await loadSettings();
  // Non-destructive upgrade: one snapshot of all learning data before the first v0.2 start; then
  // any plaintext key from v0.1 is moved into encrypted storage.
  try { if (await snapshotBeforeUpgrade(APP_VERSION)) console.info('Verbum: pre-upgrade snapshot saved'); } catch (e) { console.warn('snapshot failed', e); }
  try { await migratePlainKey(); } catch (e) { console.warn('key migration failed', e); }
  const resume = resumeTarget();
  if (resume) history.replaceState(null, '', resume.h);
  initShellBehaviours();
  // Connectivity: a persistent chip while offline, a short notice on each change.
  const syncOnline = (announce) => { const off = navigator.onLine === false; document.body.classList.toggle('is-offline', off); const c = document.getElementById('offChip'); if (c) c.hidden = !off; if (announce) toast(off ? L('Çevrimdışısın. Kartlar, kitaplar ve notlar çalışmaya devam eder; AI ve yeni sözlük aramaları bağlantı bekler.', 'You are offline. Cards, books and notes keep working; AI and new dictionary lookups wait for a connection.') : L('Bağlantı geri geldi.', 'Back online.'), off ? 'warn' : 'ok', off ? 4000 : 1600); };
  // One-time data migration for the vocabulary ladder, run when the app is idle.
  setTimeout(() => (globalThis.requestIdleCallback || ((f) => setTimeout(f, 0)))(() => backfillRecall().catch(() => {})), 2500);
  addEventListener('offline', () => syncOnline(true)); addEventListener('online', () => syncOnline(true)); document.addEventListener('verbum:rendered', () => syncOnline(false));
  await renderShell();
  await renderPage({ keepScroll: false });
  if (resume && resume.y) requestAnimationFrame(() => window.scrollTo(0, resume.y));
  window.addEventListener('hashchange', () => renderPage());
  onChange(async (st, path) => {
    if (path === 'lang') { await renderShell(); await renderPage({ keepScroll: true }); return; }
    if (path.startsWith('sidebar') || path === 'recents') await renderSidebar();
    if (path.startsWith('ai')) emitStatus();
  });
  onAiStatus(updateAiState);
  document.addEventListener('verbum:cards-changed', renderSidebar);
  initShortcuts();
  updateAiState();
  maybeOnboard();
}
boot();
