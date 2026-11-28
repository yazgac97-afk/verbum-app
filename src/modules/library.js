import { html, raw, $, md, pickFile, esc } from '../core/util.js';
import { L, state, toast, setSetting, setContext, THEMES } from '../core/state.js';
import { db } from '../core/db.js';
import { lookup, summarize } from '../lexicon/lookup.js';
import { setActions } from '../ui/shortcuts.js';
import { icon, spinner, srcBadge, confirmBox, progressBar, modal } from '../ui/components.js';
import { addBook, removeBook, listBooks, bookChunks, search, askBooks, citeLabel, parseBook, saveParsed, sameFile, sameTitle } from '../books/library.js';
import { kvGet, kvSet } from '../core/db.js';
import { pushLayer, popLayer } from '../ui/layers.js';
import { currentProvider, PROVIDERS } from '../ai/client.js';
import { runAI, configureAI } from './shared.js';
import { addCard } from '../srs/srs.js';
import { aiJSON, aiReady } from '../ai/client.js';

// 09 · BOOKS & KNOWLEDGE LIBRARY — private, on-device. Import → chapters/pages → search →
// grounded Q&A with verified citations → notes, flashcards, quizzes from a chapter.
// Reading status from the reader session: unread → reading (with %) → finished; a manual mark wins.
function bookStatus(b, rs) {
  const n = b.chapters?.length || 1;
  if (rs?.status === 'finished') return { k: 'finished', pct: 100 };
  if (rs?.status === 'unread' || !rs) return { k: 'unread', pct: 0 };
  const pct = Math.round(100 * Math.min(1, ((rs.ch || 0) + (rs.pos?.[rs.ch || 0] || 0)) / n));
  return pct >= 98 ? { k: 'finished', pct: 100 } : { k: 'reading', pct };
}
const STATUS_L = { unread: ['Okunmadı', 'Unread'], reading: ['Okunuyor', 'Reading'], finished: ['Bitti', 'Finished'] };

export async function render(el, params) {
  if (params[0] === 'book') return book(el, params[1], params[2]);
  const books = await listBooks();
  const sessions = Object.fromEntries((await db.byIndex('sessions', 'kind', 'reader').catch(() => [])).map((r) => [r.id.slice(7), r]));
  const pref = await kvGet('lib:prefs', { view: 'grid', sort: 'recent', filter: 'all' });
  let scope = null; // null = all books
  el.innerHTML = String(html`
    <div class="hero row between"><div><h1>${L('Kitaplar ve Bilgi', 'Books & Knowledge')}</h1><p class="lede">${L('Kitapların yalnızca bu cihazda saklanır ve dizinlenir. AI cevapları kitap, bölüm ve sayfa göstererek verir; doğrulanamayan alıntıları işaretler.', 'Your books are stored and indexed only on this device. AI answers cite book, chapter and page, and flags any quotation it cannot verify.')}</p></div>
      <button class="btn primary" id="imp">${icon('upload')}${L('Kitap / belge ekle', 'Add book / document')}</button></div>
    <div id="prog"></div>
    ${books.length ? html`
      <div class="card"><form id="ask"><div class="row" style="flex-wrap:wrap"><div class="search-field" style="flex:1;min-width:220px">${icon('search')}<input class="input" id="q" placeholder="${L('Tüm kütüphanende ara ya da soru sor…', 'Search or ask across your library…')}"></div><button class="btn" data-m="search">${L('Ara', 'Search')}</button><button class="btn primary" data-m="ask">${icon('spark')}${L('Kitaplara sor', 'Ask the books')}</button></div>
        <div class="row" style="gap:12px;margin-top:10px;flex-wrap:wrap;align-items:center">
          <details class="scope"><summary class="btn sm ghost">${icon('library')}<span id="scopeL">${L('Kapsam: tüm kitaplar', 'Scope: all books')}</span></summary><div class="scope-list">${books.map((b) => html`<label class="row" style="gap:8px"><input type="checkbox" data-scope="${b.id}"> <span class="small">${b.title}</span></label>`)}<button type="button" class="btn sm ghost" id="scopeAll">${L('Tümünü kaldır', 'Clear')}</button></div></details>
          <label class="row small" style="gap:6px;align-items:center"><input type="checkbox" id="preview" checked> ${L('Göndermeden önce pasajları göster', 'Show passages before sending')}</label></div></form></div>
      <div id="ans" style="margin-top:12px"></div>
      <div class="section-title" style="flex-wrap:wrap;gap:8px"><h2>${L('Rafın', 'Your shelf')} <span class="muted small" id="shelfN"></span></h2>
        <div class="row" style="gap:6px;flex-wrap:wrap"><div class="chips">${['all', 'reading', 'unread', 'finished'].map((k) => html`<button class="chip ${pref.filter === k ? 'on' : ''}" data-lf="${k}" aria-pressed="${pref.filter === k}">${k === 'all' ? L('Tümü', 'All') : L(...STATUS_L[k])}</button>`)}</div>
          <select class="input" id="lsort" style="width:auto" aria-label="${L('Sıralama', 'Sort')}">${[['recent', L('Son okunan', 'Recently read')], ['added', L('Son eklenen', 'Recently added')], ['title', L('Başlık', 'Title')], ['author', L('Yazar', 'Author')]].map(([k, t]) => html`<option value="${k}" ${pref.sort === k ? 'selected' : ''}>${t}</option>`)}</select>
          <div class="seg" role="radiogroup" aria-label="${L('Görünüm', 'View')}"><button role="radio" data-lv="grid" aria-label="${L('Izgara', 'Grid')}">${icon('grid')}</button><button role="radio" data-lv="list" aria-label="${L('Liste', 'List')}">${icon('rows')}</button></div></div></div>
      <div id="shelf"></div>`
    : html`<div class="empty"><h3>${L('Rafın boş', 'Your shelf is empty')}</h3><p>${L('EPUB, PDF, DOCX, TXT ya da Markdown ekle. Lowndes ve Yes! kitaplarını eklediğinde Masterclass otomatik olarak kendi kopyandaki pasajlara bağlanır.', 'Add EPUB, PDF, DOCX, TXT or Markdown. When you add Lowndes and Yes!, the Masterclass links to passages in your own copy automatically.')}</p></div>`}
    <p class="tiny muted" style="margin-top:14px">${L('Telif hakkı: kitaplar kişisel çalışman içindir; dışa aktarımda tam metin varsayılan olarak dahil edilmez ve hiçbir yere yüklenmez. AI’a yalnızca sorunla ilgili kısa parçalar gönderilir (Ayarlar’dan kapatılabilir).', 'Copyright: books are for your private study; full text is excluded from exports by default and never uploaded. Only short passages relevant to your question are sent to the AI (can be turned off in Settings).')}</p>`);

  const drawShelf = () => {
    const box = $('#shelf', el); if (!box) return;
    let list = books.map((b) => ({ b, rs: sessions[b.id], st: bookStatus(b, sessions[b.id]) })).filter((x) => pref.filter === 'all' || x.st.k === pref.filter);
    const lc = state.settings.lang === 'tr' ? 'tr' : 'en';
    if (pref.sort === 'recent') list.sort((x, y) => String(y.rs?.at || '').localeCompare(String(x.rs?.at || '')));
    else if (pref.sort === 'added') list.sort((x, y) => String(y.b.addedAt || '').localeCompare(String(x.b.addedAt || '')));
    else if (pref.sort === 'title') list.sort((x, y) => x.b.title.localeCompare(y.b.title, lc));
    else list.sort((x, y) => (x.b.author || '~').localeCompare(y.b.author || '~', lc));
    $('#shelfN', el).textContent = `${list.length}/${books.length}`;
    el.querySelectorAll('[data-lv]').forEach((b) => { b.classList.toggle('on', b.dataset.lv === pref.view); b.setAttribute('aria-checked', String(b.dataset.lv === pref.view)); });
    const meta = (b) => `${b.chapters?.length || 0} ${L('bölüm', 'sections')} · ${b.hasPages ? L('sayfa numaralı', 'page-numbered') : L('sayfa numarası yok', 'no page numbers')}`;
    box.className = pref.view === 'list' ? 'stack shelf-list' : 'grid gauto';
    box.innerHTML = list.length ? String(html`${list.map(({ b, st }) => html`<a class="card hover book-card" href="#/library/book/${b.id}" style="text-decoration:none;color:inherit">
        <div class="row between"><span class="caps">${b.format?.toUpperCase()} ${b.tag ? html`· <span style="color:var(--accent)">Masterclass</span>` : ''}</span><span class="badge ${st.k === 'finished' ? 'ok' : st.k === 'reading' ? '' : 'plain'}">${L(...STATUS_L[st.k])}${st.k === 'reading' ? ' · ' + st.pct + '%' : ''}</span></div>
        <div class="book-main"><h3 style="margin-top:6px" class="clamp2">${b.title}</h3><div class="small muted">${b.author || ''}</div></div>
        <div class="tiny muted" style="margin-top:8px">${meta(b)}</div>${st.k === 'reading' ? html`<div style="margin-top:6px">${progressBar(st.pct / 100)}</div>` : ''}
        ${b.warning === 'scanned' ? html`<div class="badge warn" style="margin-top:6px">${L('Taranmış PDF — metin katmanı zayıf', 'Scanned PDF — weak text layer')}</div>` : ''}</a>`)}`) : String(html`<div class="empty" style="grid-column:1/-1"><p>${L('Bu filtrede kitap yok.', 'No books in this filter.')}</p></div>`);
  };
  const savePref = () => kvSet('lib:prefs', pref);
  el.querySelectorAll('[data-lf]').forEach((b) => (b.onclick = () => { pref.filter = b.dataset.lf; el.querySelectorAll('[data-lf]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); drawShelf(); savePref(); }));
  el.querySelectorAll('[data-lv]').forEach((b) => (b.onclick = () => { pref.view = b.dataset.lv; drawShelf(); savePref(); }));
  $('#lsort', el) && ($('#lsort', el).onchange = (e) => { pref.sort = e.target.value; drawShelf(); savePref(); });
  drawShelf();

  // Import with duplicate checks, atomic save and an import summary.
  $('#imp', el).onclick = async () => {
    const f = await pickFile('.epub,.pdf,.docx,.txt,.md,.markdown');
    if (!f) return;
    const dupF = await sameFile(f);
    if (dupF && !(await confirmBox(L(`Bu dosya zaten rafında görünüyor: “${dupF.title}”. Yine de ikinci kopya olarak eklensin mi?`, `This file already seems to be on your shelf: “${dupF.title}”. Add a second copy anyway?`)))) return;
    const pr = $('#prog', el);
    pr.innerHTML = String(html`<div class="card" style="margin-bottom:12px"><div class="row between"><span>${f.name}</span><span id="pct" class="muted small">0%</span></div><div style="margin-top:8px" id="bar">${raw(String(progressBar(0)))}</div></div>`);
    try {
      const parsed = await parseBook(f, (p) => { $('#pct', el).textContent = Math.round(p * 100) + '%'; $('#bar', el).innerHTML = String(progressBar(p)); });
      const dupT = !dupF && (await sameTitle(parsed.meta));
      if (dupT && !(await confirmBox(L(`Rafında aynı başlıkta bir kitap var: “${dupT.title}”. Yine de eklensin mi?`, `A book with the same title is already on your shelf: “${dupT.title}”. Add anyway?`)))) { pr.innerHTML = ''; return; }
      const meta = await saveParsed(parsed);
      const chars = parsed.chunks.reduce((a, c) => a + String(c.text).length, 0);
      // The reader opens straight away (as before); it shows this import summary once at the top.
      sessionStorage.setItem('vimported', JSON.stringify({ id: meta.id, format: meta.format, author: meta.author || '', sections: meta.chapters?.length || 0, chunks: parsed.chunks.length, chars, pages: !!meta.hasPages, scanned: meta.warning === 'scanned', tag: !!meta.tag }));
      toast(L('Eklendi: ', 'Added: ') + meta.title, 'ok');
      location.hash = '#/library/book/' + meta.id;
    } catch (e) { pr.innerHTML = String(html`<div class="notice bad">${L('İçe aktarılamadı: ', 'Import failed: ')}${e.message}</div>`); }
  };
  if (books.length) {
    let mode = 'ask';
    const syncScope = () => { const ids = [...el.querySelectorAll('[data-scope]:checked')].map((x) => x.dataset.scope); scope = ids.length ? ids : null; $('#scopeL', el).textContent = scope ? L(`Kapsam: ${ids.length} kitap`, `Scope: ${ids.length} book(s)`) : L('Kapsam: tüm kitaplar', 'Scope: all books'); };
    el.querySelectorAll('[data-scope]').forEach((c) => (c.onchange = syncScope));
    $('#scopeAll', el).onclick = () => { el.querySelectorAll('[data-scope]').forEach((c) => (c.checked = false)); syncScope(); };
    el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => (mode = b.dataset.m)));
    $('#ask', el).onsubmit = async (e) => { e.preventDefault(); const q = $('#q', el).value.trim(); if (!q) return; await answer($('#ans', el), q, mode, scope, { preview: $('#preview', el).checked }); };
  }
}

async function answer(out, q, mode, bookIds, { preview = false } = {}) {
  if (mode === 'search') {
    const hits = await search(q, { bookIds, k: 12 });
    out.innerHTML = String(html`<div class="card">${hits.length ? hits.map((h) => html`<div class="list-row" style="align-items:flex-start"><div class="grow"><div class="tiny muted">${citeLabel(h)}</div><p class="serif small" style="margin:4px 0 0">${h.chunk.text.slice(0, 420)}${h.chunk.text.length > 420 ? '…' : ''}</p></div></div>`) : L('Sonuç yok.', 'No results.')}</div>`);
    return;
  }
  if (!(await aiReady())) { out.innerHTML = String(html`<div class="small muted" style="margin-bottom:8px">${L('Yapay zekâ olmadan da “Ara” ile kitaplarında arama yapabilirsin.', 'Without AI you can still use Search across your books.')}</div>${configureAI()}`); return; }
  let given = null;
  if (preview) {
    // Show exactly which passages will leave the device before anything is sent.
    given = await search(q, { bookIds, k: 8 });
    if (!given.length) { out.innerHTML = String(html`<div class="card"><p class="muted">${L('Kitaplarında bu soruyla ilgili bir pasaj bulunamadı; bu yüzden hiçbir şey gönderilmedi.', 'No passage in your books matched this question, so nothing was sent.')}</p></div>`); return; }
    const chars = given.reduce((a, h) => a + h.chunk.text.length, 0), prov = PROVIDERS[currentProvider()]?.name || currentProvider();
    const go = await new Promise((resolve) => {
      out.innerHTML = String(html`<div class="card"><div class="row between" style="flex-wrap:wrap;gap:8px"><strong>${L('Gönderilecek bağlam', 'Context to be sent')}</strong><span class="tiny muted">${given.length} ${L('pasaj', 'passages')} · ${chars.toLocaleString()} ${L('karakter', 'characters')} → ${prov}</span></div>
        <ol class="ctx-prev">${given.map((h) => html`<li><div class="tiny muted">${citeLabel(h)}</div><p class="serif small clamp3" style="margin:2px 0 0">${h.chunk.text.slice(0, 300)}${h.chunk.text.length > 300 ? '…' : ''}</p></li>`)}</ol>
        <p class="tiny muted">${L('Kitabın tamamı değil, yalnızca bu pasajlar ve sorun gönderilir.', 'Only these passages and your question are sent — not the whole book.')}</p>
        <div class="row" style="gap:8px"><button class="btn primary" id="ctxGo">${icon('send')}${L('Gönder ve cevapla', 'Send and answer')}</button><button class="btn ghost" id="ctxNo">${L('Vazgeç', 'Cancel')}</button></div></div>`);
      $('#ctxGo', out).onclick = () => resolve(true); $('#ctxNo', out).onclick = () => resolve(false);
    });
    if (!go) { out.innerHTML = ''; return; }
  }
  out.innerHTML = String(html`<div class="card"><div class="row" style="margin-bottom:8px">${srcBadge('A')} ${srcBadge('B')}</div><div class="ai-out" id="aa">${spinner()}</div><div id="vv"></div><div id="cc"></div></div>`);
  try {
    const r = await askBooks(q, { bookIds, hits: given, onText: (full) => { $('#aa', out).innerHTML = md(full); } });
    if (r.empty) { $('#aa', out).innerHTML = String(html`<p class="muted">${L('Kitaplarında bu soruyla ilgili bir pasaj bulunamadı; bu yüzden cevap üretilmedi.', 'No passage in your books matched this question, so no answer was generated.')}</p>`); return; }
    $('#aa', out).innerHTML = md(r.answer).replace(/\[(\d+)\]/g, '<span class="cite" title="kaynak">[$1]</span>');
    const v = r.verification;
    $('#vv', out).innerHTML = String(html`<div class="notice ${v.unverified.length || v.badCites.length ? 'warn' : ''}" style="margin-top:10px">
      ${v.quotes.length ? (v.unverified.length ? html`${L('Doğrulanamayan alıntı(lar):', 'Unverified quotation(s):')} ${v.unverified.map((x) => html`<em>“${x}”</em> `)}` : L(`${v.quotes.length} alıntının tamamı kaynak metinde bulundu.`, `All ${v.quotes.length} quotation(s) found verbatim in the sources.`)) : L('Cevapta doğrudan alıntı yok.', 'No direct quotations in the answer.')}
      ${v.badCites.length ? html` · ${L('Geçersiz atıf numarası:', 'Invalid citation number:')} ${v.badCites.join(', ')}` : ''}</div>`);
    $('#cc', out).innerHTML = String(html`<details style="margin-top:10px"><summary class="small">${L('Kaynak pasajlar', 'Source passages')} (${r.hits.length})</summary>${r.hits.map((h, i) => html`<div class="list-row" style="align-items:flex-start"><span class="badge">${i + 1}</span><div class="grow"><div class="tiny muted">${citeLabel(h)}</div><p class="serif small" style="margin:4px 0 0">${h.chunk.text.slice(0, 600)}</p></div></div>`)}</details>`);
  } catch (e) { $('#aa', out).innerHTML = String(html`<div class="notice bad">${e.message}</div>`); }
}

function importNote(id) {
  let m = null; try { m = JSON.parse(sessionStorage.getItem('vimported') || 'null'); } catch {}
  if (!m || m.id !== id) return '';
  sessionStorage.removeItem('vimported');
  return html`<div class="card import-done" style="max-width:var(--r-width);margin:0 auto var(--s-5)"><div class="row between"><strong>${icon('check')} ${L('İçe aktarıldı', 'Imported')}</strong><button class="icon-btn sm" data-dismiss aria-label="${L('Kapat', 'Close')}">${icon('x')}</button></div>
    <div class="grid g3 small" style="margin-top:8px;gap:6px 16px"><div><span class="muted">${L('Biçim', 'Format')}:</span> ${String(m.format || '').toUpperCase()}</div><div><span class="muted">${L('Yazar', 'Author')}:</span> ${m.author || '—'}</div><div><span class="muted">${L('Bölüm', 'Sections')}:</span> ${m.sections}</div>
      <div><span class="muted">${L('Parça', 'Chunks')}:</span> ${m.chunks}</div><div><span class="muted">${L('Karakter', 'Characters')}:</span> ${Number(m.chars).toLocaleString()}</div><div><span class="muted">${L('Sayfa numarası', 'Page numbers')}:</span> ${m.pages ? L('var', 'yes') : L('yok', 'no')}</div></div>
    ${m.scanned ? html`<div class="notice warn" style="margin-top:8px">${L('Bu PDF taranmış görünüyor; metin katmanı zayıf olduğundan arama ve AI cevapları eksik kalabilir.', 'This PDF looks scanned; with a weak text layer, search and AI answers may be incomplete.')}</div>` : ''}
    ${m.tag ? html`<div class="notice" style="margin-top:8px">${L('Masterclass bu kitaptaki pasajlara bağlandı.', 'The Masterclass is now linked to passages in this book.')}</div>` : ''}</div>`;
}

// ── Book reader (spec §14): font size, line height, width, theme, highlights, notes, AI explain,
// dictionary lookup, translate, bookmarks, progress. Highlights/notes/bookmarks are kept on device.
async function book(el, id, chIdx) {
  const b = (await listBooks()).find((x) => x.id === id);
  if (!b) { el.innerHTML = String(html`<div class="notice">${L('Kitap bulunamadı.', 'Book not found.')}</div>`); return; }
  const RK = 'reader:' + id;
  const rs = (await db.get('sessions', RK)) || { id: RK, kind: 'reader', ch: 0, pos: {}, bookmarks: [] };
  const chunks = await bookChunks(id);
  const chapters = b.chapters?.length ? b.chapters : [{ title: b.title, firstChunk: 0 }];
  const ci = Math.max(0, Math.min(chIdx != null ? Number(chIdx) : rs.ch || 0, chapters.length - 1));
  const from = chapters[ci].firstChunk, to = chapters[ci + 1]?.firstChunk ?? chunks.length;
  const sec = chunks.slice(from, to);
  const hls = (await db.byIndex('notes', 'kind', 'highlight')).filter((h) => h.book === id);
  const R = { size: 1.12, lh: 1.75, width: 680, para: 1, font: 'serif', ...(state.settings.reader || {}) };
  const rStyle = () => `--r-size:${R.size}rem;--r-lh:${R.lh};--r-width:${R.width}px;--r-para:${R.para}em;--r-font:${R.font === 'sans' ? 'var(--sans)' : 'var(--serif)'}`;
  const marked = rs.bookmarks.some((x) => x.ch === ci);
  const ref = `${b.title}${b.author ? ' — ' + b.author : ''}${chapters[ci].title ? ' — ' + chapters[ci].title : ''}`;
  globalThis.verbumCrumb?.(b.title);
  setContext({ label: b.title, book: b.title, title: b.title });

  const paras = [];
  sec.forEach((c) => { if (c.page != null && (!paras.length || paras[paras.length - 1].page !== c.page)) paras.push({ pg: c.page }); String(c.text).split(/\n{1,}/).map((t) => t.trim()).filter(Boolean).forEach((t) => paras.push({ t })); });
  el.innerHTML = String(html`<div class="reader" id="rd" style="${rStyle()}">
    <div class="reader-bar">
      <a class="icon-btn" href="#/library" aria-label="${L('Kütüphane', 'Library')}">${icon('back')}</a>
      <button class="icon-btn" id="toc" aria-label="${L('İçindekiler, işaretler ve notlar', 'Contents, bookmarks and notes')}" title="${L('İçindekiler', 'Contents')}">${icon('menu')}</button>
      <div class="grow" style="min-width:0"><div class="small clamp2" style="font-weight:500">${chapters[ci].title || b.title}</div><div class="progress" style="margin-top:4px"><i id="rprog" style="width:${(100 * ci / chapters.length).toFixed(1)}%"></i></div></div>
      <span class="tiny muted nowrap hide-m">${ci + 1}/${chapters.length}</span>
      <button class="icon-btn" id="prev" ${ci === 0 ? 'disabled' : ''} aria-label="${L('Önceki bölüm', 'Previous section')}">‹</button><button class="icon-btn" id="next" ${ci >= chapters.length - 1 ? 'disabled' : ''} aria-label="${L('Sonraki bölüm', 'Next section')}">›</button>
      <button class="icon-btn ${marked ? 'on' : ''}" id="bm" aria-pressed="${marked}" title="${L('Yer işareti', 'Bookmark')}" style="${marked ? 'color:var(--accent)' : ''}">${icon('bookmark')}</button>
      <button class="icon-btn" id="aa" title="${L('Okuma ayarları', 'Reading settings')}" aria-label="${L('Okuma ayarları', 'Reading settings')}">Aa</button>
      <button class="icon-btn" id="focusR" title="${L('Odak modu', 'Focus mode')}" aria-label="${L('Odak modu', 'Focus mode')}" aria-pressed="false">${icon('expand')}</button>
      <button class="icon-btn" id="tools" title="${L('Çalışma araçları', 'Study tools')}" aria-label="${L('Çalışma araçları', 'Study tools')}">${icon('spark')}</button>
    </div>
    ${importNote(id)}
    <article class="reader-text" id="rt">${paras.map((p) => p.pg != null ? html`<span class="pg">— ${L('s.', 'p.')} ${p.pg} —</span>` : html`<p>${p.t}</p>`)}</article>
    <div class="row" style="justify-content:space-between;max-width:var(--r-width);margin:0 auto var(--s-10)">${ci > 0 ? html`<a class="btn" href="#/library/book/${id}/${ci - 1}">‹ ${L('Önceki', 'Previous')}</a>` : html`<span></span>`}${ci < chapters.length - 1 ? html`<a class="btn primary" href="#/library/book/${id}/${ci + 1}">${L('Sonraki bölüm', 'Next section')} ›</a>` : ''}</div>
  </div><div id="side"></div>`);
  const rt = $('#rt', el);
  el.querySelector('.import-done [data-dismiss]')?.addEventListener('click', (e) => e.currentTarget.closest('.import-done').remove());

  // Apply saved highlights (each lies within one paragraph).
  const applyHl = () => {
    hls.filter((h) => h.ch === ci).forEach((h) => {
      const p = [...rt.querySelectorAll('p')].find((x) => x.textContent.includes(h.text)); if (!p) return;
      const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) { const i = n.data.indexOf(h.text); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + h.text.length); const m = document.createElement('mark'); m.dataset.hl = h.id; if (h.note) { m.className = 'note'; m.title = h.note; } r.surroundContents(m); break; } }
    });
  };
  applyHl();

  // Progress: restore scroll and save as you read.
  const saveState = () => db.put('sessions', { ...rs, ch: ci, at: new Date().toISOString() });
  // Position is anchored to a paragraph (index + opening text), not a scroll fraction, so it
  // survives font-size, width and fold/unfold changes. The fraction is kept as a fallback.
  const barH = () => ($('.reader-bar', el)?.getBoundingClientRect().bottom || 0) + 8;
  const currentAnchor = () => { const ps = [...rt.querySelectorAll('p')], top = barH(); const i = ps.findIndex((p) => p.getBoundingClientRect().bottom > top); if (i < 0) return null; return { p: i, t: ps[i].textContent.slice(0, 48), off: Math.round(top - ps[i].getBoundingClientRect().top) }; };
  const gotoAnchor = (a) => { if (!a) return false; const ps = [...rt.querySelectorAll('p')]; let p = ps[a.p]; if (!p || !p.textContent.startsWith(a.t)) p = ps.find((x) => x.textContent.startsWith(a.t)); if (!p) return false; window.scrollTo(0, scrollY + p.getBoundingClientRect().top - barH() + (a.off > 0 ? Math.min(a.off, p.offsetHeight - 20) : 0)); return true; };
  requestAnimationFrame(() => { if (chIdx != null && rs.ch !== ci) return; if (!gotoAnchor(rs.anchor?.[ci])) { const y = rs.pos?.[ci]; if (y) window.scrollTo(0, y * (document.documentElement.scrollHeight - innerHeight)); } });
  let tmr = null;
  const onScroll = () => {
    if (!rt.isConnected) { removeEventListener('scroll', onScroll); return; }
    const f = Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
    $('#rprog', el).style.width = (100 * (ci + f) / chapters.length).toFixed(1) + '%';
    clearTimeout(tmr); tmr = setTimeout(() => { rs.pos = { ...(rs.pos || {}), [ci]: f }; rs.anchor = { ...(rs.anchor || {}), [ci]: currentAnchor() }; saveState(); }, 400);
  };
  // Focus mode: app chrome hidden, the text fills the screen. Back / Esc / the button exits.
  let focusLayer = null;
  const exitFocus = (fromHistory) => { const a = currentAnchor(); document.body.classList.remove('reader-focus'); $('#focusR', el)?.setAttribute('aria-pressed', 'false'); if (focusLayer && fromHistory !== true) popLayer(focusLayer); focusLayer = null; requestAnimationFrame(() => gotoAnchor(a)); };
  $('#focusR', el).onclick = () => { if (focusLayer) return exitFocus(); const a = currentAnchor(); document.body.classList.add('reader-focus'); $('#focusR', el).setAttribute('aria-pressed', 'true'); focusLayer = pushLayer(() => exitFocus(true), 'reader-focus'); requestAnimationFrame(() => gotoAnchor(a)); };
  addEventListener('hashchange', function off() { removeEventListener('hashchange', off); document.body.classList.remove('reader-focus'); focusLayer = null; });
  addEventListener('scroll', onScroll, { passive: true });
  saveState();

  $('#prev', el).onclick = () => { location.hash = `#/library/book/${id}/${ci - 1}`; };
  $('#next', el).onclick = () => { location.hash = `#/library/book/${id}/${ci + 1}`; };
  $('#bm', el).onclick = async () => {
    const i = rs.bookmarks.findIndex((x) => x.ch === ci);
    if (i >= 0) rs.bookmarks.splice(i, 1); else rs.bookmarks.push({ ch: ci, title: chapters[ci].title || '', at: new Date().toISOString() });
    await saveState(); toast(i >= 0 ? L('Yer işareti kaldırıldı.', 'Bookmark removed.') : L('Yer işareti eklendi.', 'Bookmarked.'), 'ok', 1400);
    const on = i < 0; $('#bm', el).style.color = on ? 'var(--accent)' : ''; $('#bm', el).setAttribute('aria-pressed', String(on));
  };

  // Side panels
  let sideKind = '';
  const toggleSide = (kind, fn) => { if (sideKind === kind && $('#side', el).innerHTML) { $('#side', el).innerHTML = ''; sideKind = ''; return; } sideKind = kind; fn(); };
  const side = (content) => { $('#side', el).innerHTML = String(html`<div class="reader-side" role="dialog">${content}</div>`); $('#side', el).querySelector('[data-x]')?.addEventListener('click', () => ($('#side', el).innerHTML = '')); };
  const head = (t) => html`<div class="row between" style="margin-bottom:12px"><h3 style="margin:0">${t}</h3><button class="icon-btn" data-x aria-label="${L('Kapat', 'Close')}">${icon('x')}</button></div>`;
  $('#toc', el).onclick = () => toggleSide('toc', () => {
    const mine = hls.slice().sort((a, b) => a.ch - b.ch);
    side(html`${head(b.title)}
      ${rs.bookmarks.length ? html`<div class="eyebrow" style="margin:6px 0">${L('Yer işaretleri', 'Bookmarks')}</div>${rs.bookmarks.map((x) => html`<a class="list-row small" href="#/library/book/${id}/${x.ch}">${icon('bookmark')}<span class="grow clamp2">${x.title || L('Bölüm ', 'Section ') + (x.ch + 1)}</span></a>`)}` : ''}
      ${mine.length ? html`<div class="eyebrow" style="margin:14px 0 6px">${L('Vurgular ve notlar', 'Highlights & notes')}</div>${mine.map((h) => html`<a class="list-row small" href="#/library/book/${id}/${h.ch}" style="align-items:flex-start"><div class="grow"><div class="serif clamp3">“${h.text}”</div>${h.note ? html`<div class="tiny" style="color:var(--accent)">${h.note}</div>` : ''}</div></a>`)}` : ''}
      <div class="eyebrow" style="margin:14px 0 6px">${L('İçindekiler', 'Contents')}</div>
      ${chapters.map((c, i) => html`<a href="#/library/book/${id}/${i}" class="list-row small" style="${i === ci ? 'color:var(--accent)' : ''}"><span class="grow clamp2">${c.title || L('Bölüm ', 'Section ') + (i + 1)}</span>${c.page != null ? html`<span class="tiny muted">p.${c.page}</span>` : ''}</a>`)}
      <div class="eyebrow" style="margin:14px 0 6px">${L('Okuma durumu', 'Reading status')}</div>
      <div class="seg" role="radiogroup" aria-label="${L('Okuma durumu', 'Reading status')}">${[['', L('Otomatik', 'Automatic')], ['unread', L('Okunmadı', 'Unread')], ['finished', L('Bitti', 'Finished')]].map(([k, t]) => html`<button role="radio" data-rst="${k}" class="${(rs.status || '') === k ? 'on' : ''}" aria-checked="${(rs.status || '') === k}">${t}</button>`)}</div>
      <button class="btn danger sm" id="del" style="margin-top:16px">${icon('trash')}${L('Kitabı sil', 'Delete book')}</button>`);
    $('#side', el).querySelectorAll('[data-rst]').forEach((b) => (b.onclick = async () => { rs.status = b.dataset.rst || null; await saveState(); $('#side', el).querySelectorAll('[data-rst]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); toast(L('Okuma durumu güncellendi.', 'Reading status updated.'), 'ok', 1200); }));
    $('#del', el).onclick = async () => { if (await confirmBox(L('Bu kitap, dizini, vurguları ve yer işaretleri cihazdan silinsin mi?', 'Delete this book, its index, highlights and bookmarks from the device?'))) { await removeBook(id); for (const h of hls) await db.del('notes', h.id); await db.del('sessions', RK); location.hash = '#/library'; } };
  });
  $('#aa', el).onclick = () => toggleSide('aa', () => {
    side(html`${head(L('Okuma ayarları', 'Reading settings'))}
      <label class="field"><span>${L('Yazı boyutu', 'Font size')}</span><input type="range" min="0.9" max="1.6" step="0.02" value="${R.size}" data-r="size"></label>
      <label class="field"><span>${L('Satır aralığı', 'Line height')}</span><input type="range" min="1.4" max="2.2" step="0.05" value="${R.lh}" data-r="lh"></label>
      <label class="field"><span>${L('Metin genişliği', 'Text width')}</span><input type="range" min="480" max="920" step="20" value="${R.width}" data-r="width"></label>
      <label class="field"><span>${L('Paragraf aralığı', 'Paragraph spacing')}</span><input type="range" min="0.4" max="2" step="0.1" value="${R.para}" data-r="para"></label>
      <div class="field"><span class="field-label">${L('Yazı tipi', 'Typeface')}</span><div class="seg" role="radiogroup">${[['serif', 'Literata'], ['sans', 'Inter']].map(([v, t]) => html`<button data-rf="${v}" class="${R.font === v ? 'on' : ''}" role="radio" aria-checked="${R.font === v}">${t}</button>`)}</div></div>
      <label class="field"><span>${L('Tema', 'Theme')}</span><select class="input" id="rTheme">${Object.entries(THEMES).map(([v, t]) => html`<option value="${v}" ${state.settings.theme === v ? 'selected' : ''}>${L(t.tr, t.en)}</option>`)}</select></label>`);
    $('#side', el).querySelectorAll('[data-r]').forEach((i) => (i.oninput = () => {
      const a = currentAnchor();
      R[i.dataset.r] = Number(i.value);
      $('#rd', el).setAttribute('style', rStyle());
      gotoAnchor(a); // keep the same paragraph in view while resizing
      setSetting('reader', { ...R }, { silent: true });
    }));
    $('#side', el).querySelectorAll('[data-rf]').forEach((b) => (b.onclick = () => {
      R.font = b.dataset.rf; $('#rd', el).setAttribute('style', rStyle()); setSetting('reader', { ...R }, { silent: true });
      $('#side', el).querySelectorAll('[data-rf]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
    }));
    $('#rTheme', el).onchange = (e) => setSetting('theme', e.target.value, { silent: true });
  });
  const secText = sec.map((c) => (c.page != null ? `[p.${c.page}] ` : '') + c.text).join('\n').slice(0, 24000);
  const gens = {
    notes: `Write structured study notes for this section. Every point must cite the page marker [p.N] it comes from (if markers exist). Separate (A) what the text says from (B) your synthesis. Do not add outside facts.`,
    quiz: `Write 6 multiple-choice questions testing understanding of this section, answerable ONLY from the text. Give the answer key with page references at the end.`,
    vocab: `Extract up to 15 advanced or precise words/expressions actually used in this section. For each: the word, the sentence fragment it appears in (≤12 words, exact), and a one-line gloss.`,
    rhet: `Identify rhetorical techniques the AUTHOR uses in this section (e.g. anecdote, analogy, tricolon, rhetorical question), quoting short exact fragments (≤12 words) and page markers. Then list any techniques the author TEACHES, in the author's own terms.`,
  };
  $('#tools', el).onclick = () => toggleSide('tools', () => {
    side(html`${head(L('Çalışma araçları', 'Study tools'))}
      <form id="ask" class="stack"><input class="input" id="q" placeholder="${L('Bu kitaba sor ya da ara…', 'Ask or search this book…')}"><div class="row" style="gap:6px"><button class="btn sm" data-m="search">${icon('search')}${L('Ara', 'Search')}</button><button class="btn primary sm" data-m="ask">${icon('spark')}${L('Sor', 'Ask')}</button></div></form>
      <div class="eyebrow" style="margin:16px 0 6px">${L('Bu bölümden', 'From this section')}</div>
      <div class="chips">${[['notes', L('Çalışma notu', 'Study notes')], ['cards', L('Kart üret', 'Flashcards')], ['quiz', L('Quiz', 'Quiz')], ['vocab', L('Kelime çıkar', 'Vocabulary')], ['rhet', L('Retorik teknikler', 'Rhetorical techniques')]].map(([k, t]) => html`<button class="chip" data-g="${k}">${t}</button>`)}</div>
      <div id="gen" style="margin-top:12px"></div>`);
    let mode = 'ask';
    $('#side', el).querySelectorAll('[data-m]').forEach((x) => (x.onclick = () => (mode = x.dataset.m)));
    $('#ask', el).onsubmit = (e) => { e.preventDefault(); const q = $('#q', el).value.trim(); if (q) answer($('#gen', el), q, mode, [id]); };
    $('#side', el).querySelectorAll('[data-g]').forEach((x) => (x.onclick = () => {
      const g = $('#gen', el);
      if (x.dataset.g === 'cards') return genCards(g, secText, ref, b);
      runAI(g, { system: `You are VERBUM's Book Scholar working on: ${ref}. Use only the provided text.`, prompt: gens[x.dataset.g] + '\n\nTEXT\n' + secText, maxTokens: 1800, feature: 'reader' });
    }));
  });

  // Selection toolbar
  let tb = null;
  const hideTb = () => { tb?.remove(); tb = null; };
  const showTb = () => {
    const sel = getSelection(); const t = String(sel || '').trim();
    if (!t || t.length < 2 || !rt.contains(sel.anchorNode)) return hideTb();
    const r = sel.getRangeAt(0).getBoundingClientRect();
    hideTb();
    tb = document.createElement('div'); tb.className = 'sel-toolbar'; tb.setAttribute('role', 'toolbar');
    const short = t.split(/\s+/).length <= 3;
    tb.innerHTML = String(html`<button data-s="hl">${icon('highlight')}${L('Vurgula', 'Highlight')}</button><button data-s="note">${icon('note')}${L('Not', 'Note')}</button><button data-s="explain">${icon('spark')}${L('Açıkla', 'Explain')}</button>${short ? html`<button data-s="dict">${icon('book')}${L('Sözlük', 'Dictionary')}</button>` : ''}<button data-s="tr">${icon('translate')}${L('Çevir', 'Translate')}</button><button data-s="card">${icon('layers')}${L('Kart', 'Card')}</button>`);
    document.body.appendChild(tb);
    const w = tb.offsetWidth;
    tb.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2 + scrollX)) + 'px';
    tb.style.top = (r.top + scrollY - tb.offsetHeight - 10 < scrollY + 60 ? r.bottom + scrollY + 10 : r.top + scrollY - tb.offsetHeight - 10) + 'px';
    setContext({ label: b.title, book: b.title, passage: t, title: b.title });
    tb.addEventListener('mousedown', (e) => e.preventDefault());
    tb.querySelectorAll('[data-s]').forEach((x) => (x.onclick = () => selAction(x.dataset.s, t, sel)));
  };
  const selAction = async (k, t, sel) => {
    hideTb();
    if (k === 'hl' || k === 'note') {
      const range = sel.rangeCount ? sel.getRangeAt(0) : null;
      const p1 = range?.startContainer.parentElement?.closest('p'), p2 = range?.endContainer.parentElement?.closest('p');
      if (!range || !p1 || p1 !== p2) { toast(L('Vurgu tek bir paragraf içinde olmalı.', 'A highlight must stay within one paragraph.'), 'warn'); return; }
      let note = '';
      if (k === 'note') { note = await askNote(); if (note == null) return; }
      const h = { id: 'hl_' + Date.now().toString(36), kind: 'highlight', book: id, ch: ci, text: t, note, page: sec.find((c) => c.text.includes(t))?.page ?? null, at: new Date().toISOString() };
      await db.put('notes', h); hls.push(h);
      const m = document.createElement('mark'); m.dataset.hl = h.id; if (note) { m.className = 'note'; m.title = note; }
      try { range.surroundContents(m); } catch { applyHl(); }
      sel.removeAllRanges(); toast(k === 'note' ? L('Not eklendi.', 'Note added.') : L('Vurgulandı.', 'Highlighted.'), 'ok', 1300);
    }
    if (k === 'explain') globalThis.verbumAsk?.(L(`Kitaptan seçtiğim bu pasajı açıkla (${ref}).`, `Explain this passage I selected (${ref}).`));
    if (k === 'tr') globalThis.verbumAsk?.(L('Seçili pasajı doğal bir şekilde çevir (TR↔EN) ve zor ifadeleri not et.', 'Translate the selected passage naturally (TR↔EN) and note difficult phrases.'));
    if (k === 'dict') dictPop(t);
    if (k === 'card') { await addCard({ kind: 'book', front: L('Bu pasajı kendi cümlelerinle hatırla: ', 'Recall this passage in your own words: ') + t.split(/\s+/).slice(0, 8).join(' ') + '…', back: t.slice(0, 900) + `\n— ${ref}`, deck: b.title, ref: 'sel:' + id + ':' + t.slice(0, 40) }); toast(L('Kart oluşturuldu.', 'Card created.'), 'ok'); document.dispatchEvent(new Event('verbum:cards-changed')); }
  };
  const askNote = () => new Promise((res) => {
    const m = modal(String(html`<h3 style="margin:0 0 10px">${L('Not ekle', 'Add a note')}</h3><textarea class="input" id="nn" rows="4"></textarea><div class="row" style="justify-content:flex-end;margin-top:10px;gap:8px"><button class="btn" data-close>${L('Vazgeç', 'Cancel')}</button><button class="btn primary" id="nok">${L('Kaydet', 'Save')}</button></div>`), { onClose: () => res(null) });
    $('#nok', m.el).onclick = () => { const v = $('#nn', m.el).value.trim(); m.el.parentElement.remove(); res(v); };
    setTimeout(() => $('#nn', m.el).focus(), 30);
  });
  const dictPop = async (t) => {
    const w = t.replace(/[^\p{L}\p{N}\s'’-]/gu, '').trim(); const lg = /[çğıöşüÇĞİÖŞÜ]/.test(w) || /tr/i.test(b.lang || '') ? 'tr' : 'en';
    const m = modal(String(html`<div class="row between"><div class="headword">${w}</div><button class="icon-btn" data-close aria-label="${L('Kapat', 'Close')}">${icon('x')}</button></div><div id="dd" style="margin-top:8px">${spinner()}</div>`));
    const e = await lookup(w, lg); const s = summarize(e);
    $('#dd', m.el).innerHTML = String(e.found ? html`<p class="def">${s.defs[0]?.def || ''}</p>${s.defs[1] ? html`<p class="small ink2">${s.defs[1].def}</p>` : ''}<div class="tiny muted">${e.sources.map((x) => x.name).join(' · ')}</div><div class="row" style="margin-top:10px;gap:8px"><a class="btn sm" href="#/lexicon/${encodeURIComponent(w)}/${lg}" data-close>${L('Girişi aç', 'Open entry')}</a></div>` : html`<p class="small muted">${L('Sözlükte bulunamadı ya da kaynağa ulaşılamadı.', 'Not found, or the source could not be reached.')}</p>`);
  };
  rt.addEventListener('mouseup', () => setTimeout(showTb, 10));
  rt.addEventListener('touchend', () => setTimeout(showTb, 250));
  document.addEventListener('selectionchange', function f() { if (!rt.isConnected) { document.removeEventListener('selectionchange', f); hideTb(); return; } if (!String(getSelection() || '').trim()) hideTb(); });
  rt.addEventListener('click', async (e) => {
    const m = e.target.closest('mark[data-hl]'); if (!m) return;
    const h = hls.find((x) => x.id === m.dataset.hl); if (!h) return;
    const md2 = modal(String(html`<div class="eyebrow">${L('Vurgu', 'Highlight')}</div><p class="serif">“${h.text}”</p>${h.note ? html`<p class="small" style="color:var(--accent)">${h.note}</p>` : ''}<div class="row" style="justify-content:flex-end;gap:8px"><button class="btn danger sm" id="rmh">${icon('trash')}${L('Kaldır', 'Remove')}</button><button class="btn sm" data-close>${L('Kapat', 'Close')}</button></div>`));
    $('#rmh', md2.el).onclick = async () => { await db.del('notes', h.id); hls.splice(hls.indexOf(h), 1); m.replaceWith(...m.childNodes); md2.close(); };
  });
  setActions({ next: () => ci < chapters.length - 1 && (location.hash = `#/library/book/${id}/${ci + 1}`), back: () => { if ($('#side', el).innerHTML) { $('#side', el).innerHTML = ''; sideKind = ''; } else location.hash = '#/library'; } });
}

async function genCards(box, text, ref, b) {
  box.innerHTML = String(spinner(L('Kartlar hazırlanıyor…', 'Preparing cards…')));
  try {
    const arr = await aiJSON({ system: `You create spaced-repetition flashcards strictly from the given text of ${ref}.`, prompt: `Create 8 flashcards (question → answer) testing the key ideas of this text. Each answer must be supported by the text; include the page marker if present. JSON array of {"front":"...","back":"...","page":"p.N or empty"}.\n\nTEXT\n${text}`, maxTokens: 1800 });
    box.innerHTML = String(html`<div class="caps">${L('Önerilen kartlar', 'Suggested cards')}</div>${arr.map((c, i) => html`<div class="list-row"><input type="checkbox" checked data-i="${i}"><div class="grow"><strong>${c.front}</strong><div class="small ink2">${c.back} <span class="tiny muted">${c.page || ''}</span></div></div></div>`)}<button class="btn primary" id="addSel" style="margin-top:10px">${L('Seçilenleri ekle', 'Add selected')}</button>`);
    $('#addSel', box).onclick = async () => {
      const picks = [...box.querySelectorAll('input[type=checkbox]')].filter((x) => x.checked).map((x) => arr[x.dataset.i]);
      for (const c of picks) await addCard({ kind: 'book', front: c.front, back: `${c.back}\n— ${ref}${c.page ? ', ' + c.page : ''}`, deck: b.title });
      toast(L(`${picks.length} kart eklendi.`, `${picks.length} cards added.`), 'ok'); document.dispatchEvent(new Event('verbum:cards-changed'));
    };
  } catch (e) { box.innerHTML = String(html`<div class="notice bad">${e.message}</div>`); }
}
