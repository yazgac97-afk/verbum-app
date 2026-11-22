import { state, loadSettings, setSetting, onChange, L, APP_VERSION, toast } from './core/state.js';
import { html, $, $$, esc } from './core/util.js';
import { snapshotBeforeUpgrade } from './core/db.js';
import { migratePlainKey } from './core/secure.js';
import { icon } from './ui/components.js';
import { GROUPS, SCREENS, MOBILE_TABS, groupOf } from './ui/nav.js';
import { dueCards } from './srs/srs.js';
import { aiStatus, onAiStatus, emitStatus } from './ai/client.js';
import { openPalette } from './ui/palette.js';
import { initShortcuts, clearActions } from './ui/shortcuts.js';
import { initAiPanel, toggleAiPanel } from './ui/aipanel.js';
import { maybeOnboard } from './ui/onboarding.js';
import * as M from './modules/index.js';

// ── Router ── #/name/p0/p1 — route names are persistent IDs (unchanged since v0.1).
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [name, ...rest] = h.split('/');
  const params = {};
  rest.forEach((p, i) => { params[i] = decodeURIComponent(p); });
  // v0.1 links: #/settings/ai → AI Settings screen
  if (name === 'settings' && params[0] === 'ai') return { name: 'aisettings', params: {} };
  return { name: M[name] ? name : 'today', params };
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
    <div class="sb-head"><a class="wordmark" href="#/today" aria-label="Verbum"><span class="v">V</span><span class="rest">ERBUM</span></a><span class="grow"></span>
      <button class="icon-btn collapse-btn" id="sbCollapse" aria-label="${L('Kenar çubuğunu daralt', 'Collapse sidebar')}" title="${L('Daralt', 'Collapse')} (Ctrl+B)">${icon('sidebar')}</button></div>
    <div class="sb-scroll">
      ${fav.length ? html`<div class="sb-group"><div class="eyebrow">${L('Favoriler', 'Favourites')}</div>${fav.map((id) => link(id))}</div>` : ''}
      ${s.sidebar.showRecents && recents.length ? html`<div class="sb-group sb-recent"><div class="eyebrow">${L('Son açılanlar', 'Recent')}</div>${recents.map((r) => html`<a class="sb-link" href="${r.href}" data-tip="${r.label}" data-tip-pos="right">${icon(SCREENS[r.id].icon)}<span>${r.label}</span></a>`)}</div>` : ''}
      ${GROUPS.map((g) => html`<div class="sb-group"><div class="eyebrow">${L(g.tr, g.en)}</div>${g.items.map((id) => link(id))}</div>`)}
    </div>
    <div class="sb-foot">
      <a class="sb-link" href="#/aisettings" data-tip="${L('Yapay Zekâ Ayarları', 'AI Settings')}" data-tip-pos="right" id="sbAi">${icon('key')}<span>${L('Yapay Zekâ', 'AI')} · <em id="sbAiState" class="tiny"></em></span></a>
      <button class="sb-link" id="sbExpand" style="border:0;background:none;cursor:pointer;width:100%" aria-label="${L('Kenar çubuğunu genişlet', 'Expand sidebar')}">${icon(s.sidebar.collapsed ? 'chevron' : 'command')}<span>${L('Komut paleti', 'Command palette')} <kbd>Ctrl K</kbd></span></button>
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

function crumbsHtml() {
  const r = state.route, g = groupOf(r.name);
  const parts = [];
  if (g) parts.push(html`<span>${L(g.tr, g.en)}</span>`);
  parts.push(r.params[0] != null ? html`<a href="#/${r.name}">${title(r.name)}</a>` : html`<span class="here">${title(r.name)}</span>`);
  const sub = state.crumb || (r.params[0] != null ? String(r.params[1] ?? r.params[0]) : '');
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
        <button class="ai-status" id="aiStatus" data-s="unconfigured"><span class="dot"></span><span class="lbl"></span></button>
        <div class="seg hide-m" role="group" aria-label="${L('Dil', 'Language')}"><button data-lang="tr" class="${s.lang === 'tr' ? 'on' : ''}">TR</button><button data-lang="en" class="${s.lang === 'en' ? 'on' : ''}">EN</button></div>
        <button class="icon-btn hide-m" id="themeBtn" aria-label="${L('Tema', 'Theme')}" title="${L('Tema değiştir', 'Switch theme')}">${icon(s.theme === 'light' ? 'sun' : s.theme === 'paper' ? 'book' : 'moon')}</button>
        <button class="icon-btn" id="aiToggle" aria-label="${L('AI panelini aç', 'Open AI panel')}" title="${L('AI paneli', 'AI panel')} (Ctrl+J)">${icon('spark')}</button>
      </div>
    </header>
    <div class="page" id="page"></div>
  </main>
  <aside class="ai-panel" id="aiPanel" hidden aria-label="${L('AI Mentor paneli', 'AI Mentor panel')}"></aside>
  <nav class="mobile-tabs" aria-label="${L('Ana sekmeler', 'Main tabs')}">${MOBILE_TABS.map((t) => html`<a href="#/${t.id}" data-tab="${t.id}">${icon(t.icon)}<span>${L(t.tr, t.en)}</span></a>`)}</nav>`);

  await renderSidebar();
  $('#menuBtn').onclick = () => document.body.classList.toggle('nav-open');
  $('#navBack').onclick = () => document.body.classList.remove('nav-open');
  $('#topSearch').onclick = () => openPalette();
  $('#aiStatus').onclick = () => go('aisettings');
  $('#aiToggle').onclick = () => toggleAiPanel();
  $('#themeBtn').onclick = () => { const order = ['midnight', 'paper', 'light']; setSetting('theme', order[(order.indexOf(s.theme) + 1) % 3]); };
  $$('.topbar [data-lang]').forEach((b) => (b.onclick = () => setSetting('lang', b.dataset.lang)));
  $('#sidebar').addEventListener('click', (e) => {
    const pin = e.target.closest('[data-pin]');
    if (pin) { e.preventDefault(); e.stopPropagation(); togglePin(pin.dataset.pin); return; }
    if (e.target.closest('#sbCollapse')) { setSetting('sidebar.collapsed', true); return; }
    if (e.target.closest('#sbExpand')) { if (state.settings.sidebar.collapsed) setSetting('sidebar.collapsed', false); else openPalette(); return; }
    if (e.target.closest('a')) document.body.classList.remove('nav-open');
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
async function renderPage({ keepScroll = false } = {}) {
  const r = parseHash();
  const routeKey = r.name + '/' + Object.values(r.params).join('/');
  state.route = r; state.crumb = '';
  clearActions();
  if (routeKey !== lastRoute) setContextQuiet(r);
  document.body.classList.remove('nav-open', 'focus-mode');
  $$('#sidebar [data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === r.name));
  $$('.mobile-tabs [data-tab]').forEach((a) => a.classList.toggle('active', MOBILE_TABS.find((t) => t.id === a.dataset.tab).match.includes(r.name)));
  const page = $('#page');
  const token = ++renderToken;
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
  if (routeKey !== lastRoute) { rememberRecent(r); if (!keepScroll) window.scrollTo(0, 0); $('#page').focus?.({ preventScroll: true }); }
  else if (keepScroll) window.scrollTo(0, sy);
  lastRoute = routeKey;
}
// Modules may set a sub-crumb (e.g. the word on screen) and refresh the breadcrumb.
globalThis.verbumCrumb = (text) => { state.crumb = text; const c = $('#crumbs'); if (c) c.innerHTML = String(html`${crumbsHtml()}`); document.title = `${title(state.route.name)} · ${text} — Verbum`; };

async function boot() {
  await loadSettings();
  // Non-destructive upgrade: one snapshot of all learning data before the first v0.2 start; then
  // any plaintext key from v0.1 is moved into encrypted storage.
  try { if (await snapshotBeforeUpgrade(APP_VERSION)) console.info('Verbum: pre-upgrade snapshot saved'); } catch (e) { console.warn('snapshot failed', e); }
  try { await migratePlainKey(); } catch (e) { console.warn('key migration failed', e); }
  await renderShell();
  await renderPage();
  window.addEventListener('hashchange', () => renderPage());
  onChange(async (st, path) => {
    if (path === 'lang') { await renderShell(); await renderPage({ keepScroll: true }); return; }
    if (path === 'theme') { const b = $('#themeBtn'); if (b) b.innerHTML = String(icon(st.settings.theme === 'light' ? 'sun' : st.settings.theme === 'paper' ? 'book' : 'moon')); }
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
