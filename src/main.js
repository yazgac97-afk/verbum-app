import { state, loadSettings, setSetting, onChange, L, APP_VERSION, toast } from './core/state.js';
import { html, $, $$, esc, raw } from './core/util.js';
import { snapshotBeforeUpgrade } from './core/db.js';
import { migratePlainKey } from './core/secure.js';
import { icon, BRAND_MARK } from './ui/components.js';
import { GROUPS, SCREENS, MOBILE_TABS, groupOf, tabsFor, TOP, AFTER } from './ui/nav.js';
import { CATALOG, trackVisit } from './ui/catalog.js';
import { ACADEMIES, academy, academyName, SECTIONS, LANG_ACADEMIES } from './academies/registry.js';
import { getProfile, wordStates, switchAcademy, trackRoute, currentAcademy } from './academies/profile.js';
import { dueCards } from './srs/srs.js';
import { studyStreak } from './core/stats.js';
import { aiStatus, onAiStatus, emitStatus } from './ai/client.js';
import { openPalette } from './ui/palette.js';
import { pushLayer, popLayer, dropLayer, initShellBehaviours, resumeTarget } from './ui/layers.js';
import { initShortcuts, clearActions } from './ui/shortcuts.js';
import { initAiPanel, toggleAiPanel } from './ui/aipanel.js';
import { initAssist } from './ai/assist.js';
import { initChatAbout, COACH_MODES } from './ai/coach.js';
import { maybeOnboard } from './ui/onboarding.js';
import { maybeBackupReminder } from './ui/reminders.js';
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
// Layout: logo → academy switcher → menu search → (academy group) → favourites → recents → groups.
// Every group is collapsible; the whole list scrolls while the footer stays visible.
const POLY_LINKS = [['home', 'chart', 'Panel', 'Dashboard'], ['compare', 'grid', 'Kavram karşılaştırma', 'Concept comparison'], ['romance', 'layers', 'Romans Laboratuvarı', 'Romance Lab'], ['falsefriends', 'warn', 'Yalancı Eşler', 'False Friends'], ['etym', 'tree', 'Çok dilli etimoloji', 'Multilingual etymology'], ['professor', 'spark', 'Polyglot profesörü', 'Polyglot professor'], ['packs', 'download', 'Dil Paketi Merkezi', 'Language Pack Center']];
const PRO_LINKS = [['phrases', 'folder', 'Kalıplar', 'Phrases'], ['compare', 'grid', 'Dört dilde aynı işlev', 'Same function, four languages'], ['studio', 'quill', 'Yazı stüdyosu', 'Writing studio']];
async function academyToday(a) {
  if (!LANG_ACADEMIES.includes(a.id)) return null;
  const p = await getProfile(a.id); const today = new Date().toISOString().slice(0, 10);
  return { n: [...(await wordStates(a.id)).values()].filter((x) => x.countedOn === today).length, target: p.daily.target, paused: p.daily.paused };
}
async function academySummary(a) {
  if (!LANG_ACADEMIES.includes(a.id)) return '';
  const p = await getProfile(a.id); const today = new Date().toISOString().slice(0, 10);
  const n = [...(await wordStates(a.id)).values()].filter((x) => x.countedOn === today).length;
  return `${p.level} · ${p.daily.paused ? L('duraklatıldı', 'paused') : `${n}/${p.daily.target}`}`;
}
async function sidebarHtml() {
  const s = state.settings, fav = s.sidebar.favourites || [], route = state.route.name, closed = new Set(s.sidebar.closedGroups || []);
  const due = (await dueCards({ limit: 999 })).length;
  const ac = currentAcademy();
  const link = (id, { pinnable = true } = {}) => {
    const sc = SCREENS[id]; if (!sc) return '';
    const on = fav.includes(id);
    return html`<a class="sb-link ${route === id ? 'active' : ''}" href="#/${id}" data-nav="${id}" data-tip="${title(id)}" data-tip-pos="right">${icon(sc.icon)}<span>${title(id)}</span>
      ${id === 'review' && due ? html`<em class="count">${due}</em>` : ''}
      ${pinnable && id !== 'review' ? html`<button class="pin ${on ? 'on' : ''}" data-pin="${id}" aria-label="${on ? L('Sabitlemeyi kaldır', 'Unpin') : L('Sabitle', 'Pin')}" title="${on ? L('Sabitlemeyi kaldır', 'Unpin') : L('Favorilere sabitle', 'Pin to favourites')}">${icon('pin')}</button>` : ''}</a>`;
  };
  const group = (gid, label, inner, extra = '') => html`<div class="sb-group ${closed.has(gid) ? 'closed' : ''} ${extra}" data-group="${gid}"><button class="sb-gh eyebrow" data-gtoggle="${gid}" aria-expanded="${!closed.has(gid)}">${icon('chevdown')}<span>${label}</span></button><div class="sb-gbody">${inner}</div></div>`;
  // Trader Math-style area: the row opens the area's card page, the chevron opens its sub-items.
  const extraLink = (id) => { const c = CATALOG[id]; return html`<a class="sb-link ${location.hash === c.href ? 'active' : ''}" href="${c.href}" data-xnav="${id}" data-tip="${L(c.tr, c.en)}" data-tip-pos="right">${icon(c.icon)}<span>${L(c.tr, c.en)}</span></a>`; };
  const tmSection = (g) => { const op = !closed.has(g.id); return html`<div class="sb-group tm-sec ${op ? '' : 'closed'}" data-group="${g.id}">
    <div class="tm-row"><a class="sb-link tm-top ${route === g.hub ? 'active' : ''}" href="#/${g.hub}" data-nav="${g.hub}" data-tip="${L(g.tr, g.en)}" data-tip-pos="right">${icon(g.icon)}<span>${L(g.tr, g.en)}</span></a>
    <button class="tm-chev" data-gtoggle="${g.id}" aria-expanded="${op}" aria-label="${L(g.tr, g.en)} · ${op ? L('alt menüyü kapat', 'collapse') : L('alt menüyü aç', 'expand')}">${icon('chevdown')}</button></div>
    <div class="sb-gbody">${g.items.filter((id) => id !== g.hub).map((id) => link(id))}${(g.extra || []).map(extraLink)}</div></div>`; };
  const recents = (s.recents || []).filter((r) => SCREENS[r.id] && !fav.includes(r.id)).slice(0, 4);
  const hash = location.hash;
  const acLink = (href, ic, label) => html`<a class="sb-link ${acActive(href, hash) ? 'active' : ''}" href="${href}" data-ac="1" data-tip="${label}" data-tip-pos="right">${icon(ic)}<span>${label}</span></a>`;
  let acGroups = '';
  if (LANG_ACADEMIES.includes(ac.id)) acGroups = SECTIONS.map((g, k) => group(`${ac.id}-${k}`, `${ac.code} · ${L(...g.group)}`, g.items.map(([id, ic, tr, en]) => acLink(`#/la/${ac.id}/${id}`, ic, L(tr, en))), 'sb-ac'));
  else if (ac.id === 'poly') acGroups = group('poly', academyName(ac), POLY_LINKS.map(([id, ic, tr, en]) => acLink(`#/poly/${id}`, ic, L(tr, en))), 'sb-ac');
  else if (ac.id === 'pro') acGroups = group('pro', academyName(ac), PRO_LINKS.map(([id, ic, tr, en]) => acLink(`#/pro/${id}`, ic, L(tr, en))), 'sb-ac');
  else if (ac.id === 'ota') acGroups = group('ota', academyName(ac), [acLink('#/academy/historical', 'cap', L('Osmanlıca Akademisi', 'Ottoman Academy')), acLink('#/atlas', 'tree', L('Etimoloji Atlası', 'Etymology Atlas')), acLink('#/lexicon', 'book', L('Sözlük', 'Lexicon'))], 'sb-ac');
  const sum = await academySummary(ac);
  return html`
    <div class="sb-head"><a class="wordmark" href="#/today" aria-label="Verbum"><span class="v">${raw(BRAND_MARK)}</span><span class="rest">Verbum</span></a><span class="grow"></span>
      <button class="icon-btn collapse-btn" id="sbCollapse" aria-label="${L('Kenar çubuğunu daralt', 'Collapse sidebar')}" title="${L('Daralt', 'Collapse')} (Ctrl+B)">${icon('sidebar')}</button></div>
    <div class="ac-switch" style="--academy:${ac.accent}">
      <button class="ac-current" id="acBtn" aria-haspopup="listbox" aria-expanded="false" aria-label="${L('Akademi seç', 'Choose academy')}: ${academyName(ac)}" data-tip="${academyName(ac)}" data-tip-pos="right">
        <span class="ac-code">${ac.code}</span><span class="ac-txt"><b>${academyName(ac)}</b><small>${ac.native}${sum ? ' · ' + sum : ''}</small></span>${icon('chevdown')}</button>
      <div class="ac-menu" id="acMenu" role="listbox" aria-label="${L('Akademiler', 'Academies')}" hidden>${ACADEMIES.map((a) => html`<button class="ac-opt ${a.id === ac.id ? 'on' : ''}" role="option" aria-selected="${a.id === ac.id}" data-academy="${a.id}" style="--academy:${a.accent}"><span class="ac-code">${a.code}</span><span class="ac-txt"><b>${academyName(a)}</b><small>${a.native}</small></span>${a.id === ac.id ? icon('check') : ''}</button>`)}</div>
    </div>
    <div class="sb-search"><input class="input sm" id="sbSearch" type="search" placeholder="${L('Menüde ara…', 'Search the menu…')}" aria-label="${L('Menüde ara', 'Search the menu')}" autocomplete="off"></div>
    <div class="sb-scroll" id="sbScroll">
      ${acGroups}
      <div class="sb-group tm-main" data-group="main"><div class="sb-gbody">${TOP.map((id) => link(id))}</div></div>
      ${GROUPS.map((g) => tmSection(g))}
      <div class="sb-group tm-main" data-group="main2"><div class="sb-gbody">${AFTER.map((id) => link(id))}</div></div>
      ${fav.length ? group('fav', L('Yer imleri', 'Bookmarks'), fav.map((id) => link(id)), 'tm-fav') : ''}
      ${s.sidebar.showRecents && recents.length ? group('recent', L('Son açılanlar', 'Recent'), recents.map((r) => html`<a class="sb-link" href="${r.href}" data-tip="${r.label}" data-tip-pos="right">${icon(SCREENS[r.id].icon)}<span>${r.label}</span></a>`), 'sb-recent') : ''}
      <p class="sb-empty tiny muted" hidden>${L('Eşleşen menü öğesi yok.', 'No matching menu item.')}</p>
    </div>
    <div class="sb-foot">
      <a class="sb-link" href="#/aisettings" data-tip="${L('Yapay Zekâ Ayarları', 'AI Settings')}" data-tip-pos="right" id="sbAi">${icon('key')}<span>${L('Yapay Zekâ', 'AI')} · <em id="sbAiState" class="tiny"></em></span></a>
      <button class="sb-link" id="sbExpand" aria-label="${L('Kenar çubuğunu genişlet', 'Expand sidebar')}">${icon(s.sidebar.collapsed ? 'chevron' : 'command')}<span>${L('Komut paleti', 'Command palette')} <kbd>Ctrl K</kbd></span></button>
    </div>`;
}
function acActive(href, hash) {
  let h = hash.replace(/\/+$/, '');
  if (/^#\/la\/[a-z]{2}$/.test(h)) h += '/home';
  if (h === '#/poly') h += '/home';
  if (h === '#/pro') h += '/phrases';
  return h === href || h.startsWith(href + '/');
}
function markAcLinks() { $$('#sidebar [data-ac]').forEach((a) => a.classList.toggle('active', acActive(a.getAttribute('href'), location.hash))); }
function filterMenu(q) {
  const sb = $('#sidebar'); if (!sb) return;
  const t = q.trim().toLocaleLowerCase(state.settings.lang === 'tr' ? 'tr-TR' : 'en');
  sb.classList.toggle('searching', !!t);
  let any = false;
  $$('.sb-group', sb).forEach((g) => {
    let n = 0;
    $$('.sb-link', g).forEach((a) => { const hit = !t || a.textContent.toLocaleLowerCase(state.settings.lang === 'tr' ? 'tr-TR' : 'en').includes(t); a.hidden = !hit; if (hit) n++; });
    g.hidden = !!t && !n; if (n) any = true;
  });
  const e = $('.sb-empty', sb); if (e) e.hidden = !t || any;
}
function closeAcMenu() { const m = $('#acMenu'), b = $('#acBtn'); if (m) m.hidden = true; if (b) b.setAttribute('aria-expanded', 'false'); }
// Desk-style status bar (visible with the Trading Terminal themes on wide screens): study academy,
// level and today's new words, reviews due, connection, clock and version — all from live data.
let statusTimer = 0;
async function updateStatus() {
  const bar = $('#statusBar'); if (!bar) return;
  if (!String(state.settings.theme).startsWith('terminal') || innerWidth < 1024) { bar.innerHTML = ''; return; }
  const ac = currentAcademy(), due = await dueCards({ limit: 999 });
  const mine = LANG_ACADEMIES.includes(ac.id) ? due.filter((c) => c.lang === ac.id).length : null;
  const sum = await academySummary(ac);
  // Daily goal: the academy's own word target, otherwise the Today screen's new-word goal.
  const [st, at] = await Promise.all([studyStreak(), academyToday(ac)]);
  const goalN = at ? at.n : st.newToday, goalT = at ? at.target : (state.settings.newPerDay || 10) * 2;
  const goalPct = goalT ? Math.min(100, Math.round((100 * goalN) / goalT)) : 0;
  const t = new Date(), hh = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
  const online = navigator.onLine !== false, ai = await aiStatus();
  bar.innerHTML = String(html`<span class="sb-cell"><b>${ac.code}</b> ${academyName(ac)}${sum ? ' · ' + sum : ''}</span>
    <a class="sb-cell" href="#/review${mine != null ? '/lang/' + ac.id : ''}">${L('TEKRAR', 'DUE')} <b>${mine != null ? mine : due.length}</b>${mine != null ? html` / ${due.length}` : ''}</a>
    <a class="sb-cell" href="#/today" title="${L('Günlük hedef', 'Daily goal')}: ${goalN}/${goalT}">${L('HEDEF', 'GOAL')} <b>${at?.paused ? '—' : goalPct + '%'}</b><span class="sb-meter" aria-hidden="true"><i style="width:${at?.paused ? 0 : goalPct}%"></i></span></a>
    <a class="sb-cell" href="#/progress" title="${L('Arka arkaya çalışılan gün', 'Consecutive study days')}">${L('SERİ', 'STREAK')} <b>${st.streak}</b> ${L('gün', 'd')}</a>
    <span class="sb-grow"></span>
    <span class="sb-cell" title="${L('İnternet bağlantısı', 'Internet connection')}"><span class="sb-dot ${online ? '' : 'off'}"></span>${L('İNTERNET', 'INTERNET')} <b>${online ? L('VAR', 'ON') : L('YOK', 'OFF')}</b></span>
    <a class="sb-cell" href="#/aisettings" title="${L('Yapay zekâ sağlayıcısı', 'AI provider')}"><span class="sb-dot ${ai === 'connected' || ai === 'connecting' ? '' : ai === 'unverified' ? 'warn' : 'off'}"></span>AI <b>${L(...STATUS_TEXT[ai]).toLocaleUpperCase(state.settings.lang === 'tr' ? 'tr-TR' : 'en')}</b></a>
    <span class="sb-cell">${hh}</span><span class="sb-cell">v${APP_VERSION}</span>`);
}
function scheduleStatus() { clearTimeout(statusTimer); statusTimer = setTimeout(updateStatus, 60); }
setInterval(() => scheduleStatus(), 30000);
function renderTabs() {
  const nav = $('#mobTabs'); if (!nav) return;
  const tabs = tabsFor(currentAcademy().id);
  nav.innerHTML = String(html`${tabs.map((t) => html`<a href="${t.href}" data-tab="${t.id}">${icon(t.icon)}<span>${L(t.tr, t.en)}</span></a>`)}`);
  markTabs();
}
function markTabs() { const tabs = tabsFor(currentAcademy().id); $$('.mobile-tabs [data-tab]').forEach((a) => { const t = tabs.find((x) => x.id === a.dataset.tab); a.classList.toggle('active', !!t && t.match(state.route)); }); }
// v0.7: phones and the unfolded Fold use the top-left menu drawer; bottom tabs come back from Appearance.
function applyNavPrefs() { document.body.classList.toggle('tabs-on', !!state.settings.sidebar.tabs); }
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
  if (pill) { pill.dataset.s = s; pill.querySelector('.lbl').textContent = 'AI · ' + t; pill.title = L('Yapay Zekâ durumu: ', 'AI status: ') + t + ' — ' + L('ayarları aç', 'open settings'); }
  const sbs = $('#sbAiState'); if (sbs) sbs.textContent = t;
  // Internet and AI are separate: an offline badge appears only when the device itself is offline.
  document.body.classList.toggle('net-off', navigator.onLine === false);
  scheduleStatus();
}

const SUB = { browse: ['Kartlar', 'Cards'], new: ['Yeni kart', 'New card'], daily: ['Günün kelimeleri', 'Today’s words'], historical: ['Osmanlıca', 'Ottoman'], tools: ['Araçlar', 'Tools'], engine: ['Dönüşüm Motoru', 'Transformation Engine'], argument: ['Argüman Mimarı', 'Argument Architect'], challenge: ['Günün görevi', 'Daily challenge'], replace: ['Kelime değiştirme', 'Word replacement'], rehearse: ['Konuşma provası', 'Rehearsal'], manipulation: ['Manipülasyon dedektörü', 'Manipulation detector'], library: ['Teknik kütüphanesi', 'Technique library'], lab: ['Uygulama lab.', 'Application lab'], lowndes: ['Lowndes', 'Lowndes'], yes: ['Yes!', 'Yes!'], explore: ['Kâşif', 'Explorer'], phrases: ['İfade defteri', 'Phrasebook'], play: ['Oyun', 'Game'], customise: ['Düzenle', 'Customise'], course: ['Kurs', 'Course'], device: ['Söz sanatı', 'Device'], topic: ['Konu', 'Topic'], drill: ['Alıştırma', 'Drill'], book: ['Kitap', 'Book'], '@compare': ['Karşılaştır', 'Compare'] };
function subLabel(r) {
  const p0 = String(r.params[0]), p1 = r.params[1] != null ? String(r.params[1]) : '';
  if (r.name === 'mentor') { const m = COACH_MODES.find((x) => x[0] === p0); return m ? L(m[1], m[2]) : L('AI Koç', 'AI Coach'); } // never a conversation id or “new”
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
        <span class="net-badge" id="netBadge" role="status">${icon('wifioff')}<span>${L('İnternet yok', 'No internet')}</span></span>
        <button class="ai-status" id="aiStatus" data-s="unconfigured"><span class="dot"></span><span class="lbl"></span></button>
        <div class="seg hide-m" role="group" aria-label="${L('Dil', 'Language')}"><button data-lang="tr" class="${s.lang === 'tr' ? 'on' : ''}">TR</button><button data-lang="en" class="${s.lang === 'en' ? 'on' : ''}">EN</button></div>
        <button class="icon-btn hide-m" id="themeBtn" aria-label="${L('Görünüm', 'Appearance')}" title="${L('Görünüm: tema, vurgu rengi, yazı boyutu', 'Appearance: theme, accent, text size')}">${icon('palette')}</button>
        <button class="icon-btn" id="aiToggle" aria-label="${L('AI panelini aç', 'Open AI panel')}" title="${L('AI paneli', 'AI panel')} (Ctrl+J)">${icon('spark')}</button>
      </div>
    </header>
    <div class="page" id="page"></div>
    <footer class="statusbar" id="statusBar" aria-label="${L('Durum çubuğu', 'Status bar')}"></footer>
  </main>
  <aside class="ai-panel" id="aiPanel" hidden aria-label="${L('AI Koç paneli', 'AI Coach panel')}"></aside>
  <nav class="mobile-tabs" id="mobTabs" aria-label="${L('Ana sekmeler', 'Main tabs')}"></nav>`);
  renderTabs();
  applyNavPrefs();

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
    if (e.target.closest('#acBtn')) { const m = $('#acMenu'); const open = m.hidden; m.hidden = !open; $('#acBtn').setAttribute('aria-expanded', String(open)); if (open) ($('.ac-opt.on', m) || $('.ac-opt', m))?.focus(); return; }
    const opt = e.target.closest('[data-academy]');
    if (opt) { closeAcMenu(); closeNav(true); switchAcademy(opt.dataset.academy); return; }
    const gt = e.target.closest('[data-gtoggle]');
    if (gt) { const id = gt.dataset.gtoggle, set = new Set(state.settings.sidebar.closedGroups || []); set.has(id) ? set.delete(id) : set.add(id); gt.closest('.sb-group').classList.toggle('closed', set.has(id)); gt.setAttribute('aria-expanded', String(!set.has(id))); setSetting('sidebar.closedGroups', [...set], { silent: true }); return; }
    if (e.target.closest('a')) closeNav(true);
  });
  $('#sidebar').addEventListener('input', (e) => { if (e.target.id === 'sbSearch') filterMenu(e.target.value); });
  $('#sidebar').addEventListener('keydown', (e) => {
    if (e.target.id === 'sbSearch' && e.key === 'Enter') { const a = $$('#sbScroll .sb-link').find((x) => !x.hidden && !x.closest('.sb-group')?.hidden); if (a) { a.click(); location.hash = a.getAttribute('href'); } }
    if (e.target.closest('#acMenu')) {
      const opts = $$('#acMenu .ac-opt'), i = opts.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); opts[(i + 1) % opts.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); opts[(i - 1 + opts.length) % opts.length].focus(); }
      if (e.key === 'Escape') { e.stopPropagation(); closeAcMenu(); $('#acBtn').focus(); }
    }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.ac-switch')) closeAcMenu(); });
  initAiPanel($('#aiPanel'));
  initAssist();
  initChatAbout();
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
  $$('#sidebar [data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === r.name && !(r.name === 'progress' && r.params[0] === 'report') && !(r.name === 'review' && r.params[0] === 'browse') && !(r.name === 'drills' && r.params[0] === 'history')));
  $$('#sidebar [data-xnav]').forEach((a) => a.classList.toggle('active', location.hash === a.getAttribute('href')));
  markTabs(); markAcLinks(); scheduleStatus();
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
  if (routeKey !== lastRoute) trackVisit(r.name === 'progress' && r.params[0] === 'report' ? 'report' : r.name === 'review' && r.params[0] === 'browse' ? 'browse' : r.name === 'drills' && r.params[0] === 'history' ? 'drillhist' : r.name);
  lastRoute = routeKey;
  trackRoute();
  if (!/^(la|poly|pro)$/.test(r.name)) document.documentElement.style.setProperty('--academy', currentAcademy().accent);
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
    if (path.startsWith('sidebar') || path === 'recents') { applyNavPrefs(); await renderSidebar(); }
    if (path.startsWith('ai')) emitStatus();
  });
  onAiStatus(updateAiState);
  document.addEventListener('verbum:cards-changed', renderSidebar);
  document.addEventListener('verbum:academy', async () => { await renderSidebar(); renderTabs(); scheduleStatus(); });
  for (const ev of ['verbum:cards-changed', 'online', 'offline', 'resize']) (ev.startsWith('verbum') ? document : window).addEventListener(ev, scheduleStatus);
  onChange((_, path) => { if (path === 'theme' || path === 'lang') scheduleStatus(); });
  document.addEventListener('verbum:profile', () => renderSidebar());
  // New word cards get a keyword mnemonic in the background when the user allows it and AI is set up.
  document.addEventListener('verbum:card-added', (e) => { if (e.detail?.kind === 'word' && state.settings.mnemo?.auto) import('./srs/mnemonic.js').then((m) => m.queueMnemo(e.detail.id)); });
  initShortcuts();
  updateAiState();
  maybeOnboard();
  setTimeout(() => maybeBackupReminder().catch(() => {}), 5000);
}
boot();
