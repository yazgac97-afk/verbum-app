import { html, $, relDays, uid, esc } from '../core/util.js';
import { kvGet, kvSet } from '../core/db.js';
import { langName } from '../academies/registry.js';
import { L, state, toast, setContext } from '../core/state.js';
import { setActions } from '../ui/shortcuts.js';
import { icon, confirmBox, progressBar, modal } from '../ui/components.js';
import { db } from '../core/db.js';
import { dueCards, grade, previewLabels, undoLastGrade, learnState, STATE_LABEL, addCard, Rating, setSuspended } from '../srs/srs.js';
import { cueHtml, bindCue, panelHtml, bindPanel, chains } from './memory-aids.js';

// 13 · MEMORY & REVIEW — FSRS queue (recognition and production), card browser, card editor.
export async function render(el, params) {
  if (params[0] === 'browse') return browse(el);
  if (params[0] === 'new') return editor(el);
  if (params[0] === 'chain') return chains(el, params);
  if (params[0] === 'card') return cardView(el, params[1]);
  // Multilingual decks: #/review/lang/<code> or #/review/deck/<deck name> narrow the queue.
  const scope = params[0] === 'lang' ? (c) => c.lang === params[1] : params[0] === 'deck' ? (c) => c.deck === params[1] : null;
  const due = (await dueCards({ limit: scope ? 5000 : 300 })).filter((c) => !scope || scope(c)).slice(0, 300);
  const all = (await db.all('cards')).filter((c) => !scope || scope(c));
  if (!due.length) {
    const next = all.filter((c) => !c.suspended).map((c) => new Date(c.fsrs.due)).sort((a, b) => a - b)[0];
    const every = await db.all('cards'), langs = [...new Set(every.map((c) => c.lang || 'tr'))].sort();
    el.innerHTML = String(html`<div class="hero"><h1>${L('Hafıza ve Tekrar', 'Memory & Review')}</h1>${langs.length > 1 ? html`<div class="chips" style="margin-top:8px"><a class="chip ${!scope ? 'on' : ''}" href="#/review">${L('Tüm diller', 'All languages')}</a>${langs.map((l) => html`<a class="chip ${params[0] === 'lang' && params[1] === l ? 'on' : ''}" href="#/review/lang/${l}">${l.toUpperCase()} · ${every.filter((c) => (c.lang || 'tr') === l && !c.suspended && new Date(c.fsrs.due) <= new Date()).length}</a>`)}</div>` : ''}</div>
      <div class="empty"><h3>${L('Şu an tekrar edilecek kart yok', 'Nothing due right now')}</h3><p>${all.length ? (next ? L(`Sıradaki kart ${relDays(next, 'tr')}.`, `Next card ${relDays(next, 'en')}.`) : L('Tüm kartların askıda.', 'All your cards are suspended.')) : L('Sözlükten, Akademi’den ya da Masterclass’tan kart ekle.', 'Add cards from the Lexicon, Academy or Masterclass.')}</p>
      <div class="row" style="justify-content:center"><a class="btn" href="#/review/browse">${L('Kartlara göz at', 'Browse cards')} (${all.length})</a><a class="btn" href="#/review/new">${icon('plus')}${L('Kart oluştur', 'Create card')}</a><a class="btn" href="#/review/chain">${icon('tree')}${L('Hafıza zincirleri', 'Memory chains')}</a><a class="btn primary" href="#/academy/daily">${L('Yeni kelimeler', 'New words')}</a></div></div>`);
    return;
  }
  const scopeName = params[0] === 'lang' ? `${langName(params[1])} · ${L('Tekrar', 'Review')}` : params[0] === 'deck' ? `${params[1]} · ${L('Tekrar', 'Review')}` : L('Tekrar', 'Review');
  globalThis.verbumCrumb?.(scopeName);
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
  const tips = await kvGet('tips:review', {});
  let i = 0, shown = false, t0 = Date.now(), done = 0, againN = 0, cued = false, undoable = null;
  const show = () => {
    if (i >= due.length) { document.body.classList.remove('focus-mode'); el.innerHTML = String(html`<div class="empty"><h3>${L('Bugünlük tamam', 'Done for now')} · ${done}</h3><p>${againN ? L(`${againN} kart “Tekrar” ile yakında yeniden gelecek.`, `${againN} cards marked “Again” will return soon.`) : L('Hepsi planlandı.', 'All scheduled.')}</p>
      <div class="row" style="justify-content:center;flex-wrap:wrap">${undoable ? html`<button class="btn" id="undoEnd">${icon('undo')}${L('Son notu geri al', 'Undo last grade')}</button>` : ''}<a class="btn" href="#/review/browse">${L('Kartlar', 'Cards')}</a><a class="btn primary" href="${params[0] === 'lang' ? `#/la/${params[1]}/home` : '#/today'}">${L('Bugün', 'Today')}</a></div></div>`);
      $('#undoEnd', el)?.addEventListener('click', undo);
      document.dispatchEvent(new Event('verbum:cards-changed')); return; }
    const c = due[i];
    // Production practice: for word cards, alternate direction (definition → word) to test active recall.
    const produce = c.kind === 'word' && c.back && c.fsrs.reps % 2 === 1;
    const front = produce ? c.back : c.front, back = produce ? c.front : c.back;
    shown = false; cued = false; t0 = Date.now();
    const pAt = new Date(); const p = previewLabels(c, pAt, state.settings.lang);
    setContext({ label: scopeName, exercise: front, word: c.kind === 'word' ? c.front : undefined, lang: c.lang });
    el.innerHTML = String(html`<div class="player">
      <div class="player-top"><a class="icon-btn" href="#/review/browse" aria-label="${L('Kartlar', 'Cards')}">${icon('layers')}</a>${progressBar(i / due.length)}<span class="small muted nowrap">${i + 1}/${due.length}</span></div>
      <div class="row" style="gap:6px;margin-bottom:10px;flex-wrap:wrap"><span class="eyebrow">${c.deck}</span><span class="badge plain">${L(...STATE_LABEL[learnState(c)])}</span>${produce ? html`<span class="badge b" title="${L('Anlamdan kelimeyi üret', 'Produce the word from its meaning')}">${L('üretim', 'production')}</span>` : html`<span class="badge plain" title="${L('Kelimeyi gör, anlamını hatırla', 'See the word, recall its meaning')}">${L('tanıma', 'recognition')}</span>`}</div>
      <div class="flash-wrap"><div class="flash" id="fc" role="button" tabindex="0" aria-label="${L('Cevabı göster', 'Show answer')}">
        <div class="face"><span class="face-label eyebrow">${L('Ön', 'Front')}</span><div class="${produce ? 'def' : 'headword xl'}" style="${produce ? '' : 'font-size:clamp(2rem,6vw,3.4rem)'}">${front}</div><div class="tiny muted" style="margin-top:20px">${L('Cevabı aklında kur', 'Recall the answer first')}${touch ? html` · ${L('karta dokun', 'tap the card')}` : html` · <kbd>Space</kbd>`}</div>${cueHtml(c)}</div>
        <div class="face back"><span class="face-label eyebrow">${L('Arka', 'Back')}</span><div class="${produce ? 'headword xl' : 'def'}" style="white-space:pre-wrap">${back || '—'}</div>${c.extra?.example ? html`<p class="small" style="margin-top:10px"><em lang="${c.lang}">${c.extra.example}</em>${c.extra.exTr ? html`<br><span class="muted">${c.extra.exTr}</span>` : ''}</p>` : ''}${c.extra?.src === 'AI' ? html`<div class="badge d" style="margin-top:10px">${L('AI üretimi', 'AI-generated')}</div>` : ''}</div>
      </div></div>
      <div class="rv-dock">
        <button class="btn primary lg block" id="showBtn">${L('Cevabı göster', 'Show answer')}${touch ? '' : html` <kbd>Space</kbd>`}</button>
        <div class="grades" id="grades" hidden role="group" aria-label="${L('Ne kadar iyi hatırladın? Altındaki süre, bir sonraki tekrara kalan zaman.', 'How well did you recall? The time below is when the card comes back.')}">
          ${[[1, L('Tekrar', 'Again')], [2, L('Zor', 'Hard')], [3, L('İyi', 'Good')], [4, L('Kolay', 'Easy')]].map(([r, t]) => html`<button class="btn g${r}" data-r="${r}" aria-label="${t}, ${L('sonraki tekrar', 'next review')} ${p[r]}">${t}${touch ? '' : html` <kbd>${r}</kbd>`}<small>${p[r]}</small></button>`)}</div>
      </div>
      <div id="mn" hidden></div>
      <div class="player-controls">${undoable ? html`<button class="btn ghost sm" id="undoBtn" title="${L('Son verdiğin notu geri al: kart, sıra, geçmiş ve rapor eski hâline döner', 'Undo your last grade: card, queue, history and report go back')}">${icon('undo')}${L('Geri al', 'Undo')}</button>` : ''}<button class="btn ghost sm" id="speakBtn">${icon('speaker')}${L('Sesli oku', 'Read aloud')} <kbd class="hide-m">${(state.settings.shortcuts.repeat || 'r').toUpperCase()}</kbd></button><button class="btn ghost sm" id="skipBtn" title="${L('Kartı bu oturumun sonuna at; zamanlaması değişmez', 'Move the card to the end of this session; its schedule does not change')}">${icon('skip')}${L('Sonra', 'Later')}</button><button class="btn ghost sm" id="suspBtn" title="${L('Bu kartı tekrarlardan çıkar; geçmişi korunur', 'Leave this card out of reviews; its history is kept')}">${icon('pause')}${L('Askıya al', 'Suspend')}</button></div></div>`);
    const drawMn = () => { const box = $('#mn', el); if (!box) return; box.innerHTML = String(panelHtml(c)); bindPanel(box, c, drawMn); };
    drawMn(); bindCue(el);
    $('#mnCue', el)?.addEventListener('click', () => { cued = true; });
    // One way: front → answer. Grades appear only after the answer is shown (no flipping back by accident).
    const flip = () => { if (shown) return; shown = true; $('#fc', el).classList.add('flipped'); $('#fc', el).setAttribute('aria-label', L('Cevap gösteriliyor', 'Answer shown')); $('#showBtn', el).hidden = true; $('#grades', el).hidden = false; $('#mn', el).hidden = false; $('#grades [data-r="3"]', el)?.focus({ preventScroll: true }); };
    $('#fc', el).onclick = (e) => { if (!e.target.closest('button,a')) flip(); };
    $('#fc', el).onkeydown = (e) => { if (e.key === 'Enter') flip(); };
    $('#showBtn', el).onclick = flip;
    let busy = false;
    const doGrade = async (r) => {
      if (!shown || busy) return; busy = true;
      el.querySelectorAll('[data-r]').forEach((b) => (b.disabled = true));
      try { const ok = await grade(c, r, { ms: Date.now() - t0, dir: produce ? 'production' : 'recognition', mode: cued ? 'cue' : 'free', now: Date.now() - pAt.getTime() < 10 * 60000 ? pAt : undefined }); if (!ok) return; } catch (e) { busy = false; el.querySelectorAll('[data-r]').forEach((b) => (b.disabled = false)); toast(L('Kaydedilemedi: ', 'Could not save: ') + e.message, 'bad'); return; }
      undoable = { i, r }; done++; if (r === 1) againN++; i++; show();
    };
    el.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => doGrade(Number(b.dataset.r))));
    const say = () => { const t = c.kind === 'word' ? c.front : (shown ? back : front); import('./shared.js').then((m) => m.speak(t, c.lang || 'tr')); };
    $('#speakBtn', el).onclick = say;
    $('#undoBtn', el)?.addEventListener('click', undo);
    const firstUse = async (key, tr, en) => { if (tips[key]) return true; const ok = await confirmBox(L(tr, en), { okText: L('Anladım, devam', 'Got it, continue') }); if (ok) { tips[key] = true; await kvSet('tips:review', tips); } return ok; };
    $('#skipBtn', el).onclick = async () => { if (!(await firstUse('later', '“Sonra”, kartı bu oturumun sonuna atar. Kartın zamanlaması ve geçmişi değişmez; not vermemiş olursun.', '“Later” moves the card to the end of this session. Its schedule and history do not change; no grade is recorded.'))) return; due.push(due.splice(i, 1)[0]); show(); };
    $('#suspBtn', el).onclick = async () => { if (!(await firstUse('suspend', '“Askıya al”, kartı tekrar sırasından çıkarır; geçmişi ve zamanlaması korunur. Kartlar ekranından istediğin zaman geri alabilirsin.', '“Suspend” takes the card out of the review queue; its history and schedule are kept. You can undo it any time from the card browser.'))) return; await setSuspended([c.id], true); due.splice(i, 1); undoable = null; toast(L('Kart askıya alındı. Kartlar ekranından geri alabilirsin.', 'Card suspended. You can undo this from the card browser.'), 'ok', 2200); document.dispatchEvent(new Event('verbum:cards-changed')); show(); };
    setActions({ toggle: flip, pick: (k) => k <= 4 && doGrade(k), repeat: say, next: () => (shown ? doGrade(3) : flip()), undo });
  };
  async function undo() {
    if (!undoable) return;
    const restored = await undoLastGrade();
    if (!restored) { undoable = null; return; }
    const { i: at, r } = undoable; undoable = null;
    due[at] = restored; i = at; done = Math.max(0, done - 1); if (r === 1) againN = Math.max(0, againN - 1);
    document.body.classList.add('focus-mode');
    toast(L('Son not geri alındı; kart eski zamanlamasına döndü.', 'Last grade undone; the card is back on its previous schedule.'), 'ok', 1800);
    document.dispatchEvent(new Event('verbum:cards-changed'));
    show();
  }
  const onAssist = () => { if (!shown) cued = true; };
  document.addEventListener('verbum:assisted', onAssist);
  window.addEventListener('hashchange', () => document.removeEventListener('verbum:assisted', onAssist), { once: true });
  document.body.classList.add('focus-mode');
  show();
}

// Card browser: filters, sort, bulk actions, inline edit and incremental rendering (a few
// thousand cards no longer build tens of thousands of DOM nodes at once).
async function browse(el) {
  const all = await db.all('cards');
  const decks = [...new Set(all.map((c) => c.deck))].sort();
  const kinds = [...new Set(all.map((c) => c.kind))].sort();
  const st = JSON.parse(sessionStorage.getItem('vbrowse') || '{}');
  let q = '', deck = st.deck || '', kind = st.kind || '', state_ = st.state || '', sort = st.sort || 'due', shown = 60, editing = null;
  const sel = new Set();
  const STATES = [['', L('Tüm durumlar', 'All states')], ...Object.entries(STATE_LABEL).map(([k, v]) => [k, L(...v)]), ['SUSPENDED', L('Askıda', 'Suspended')]];
  el.innerHTML = String(html`<a class="btn ghost small" href="#/review">${icon('back')}${L('Tekrar', 'Review')}</a>
    <div class="hero row between"><h1>${L('Kartlar', 'Cards')} <span class="muted" id="bN">(${all.length})</span></h1><a class="btn" href="#/review/new">${icon('plus')}${L('Kart oluştur', 'Create card')}</a></div>
    <div class="browse-bar">
      <div class="search-field" style="flex:1;min-width:200px">${icon('search')}<input class="input" id="fq" data-search placeholder="${L('Kartlarda ara…', 'Search cards…')}"></div>
      <select class="input" id="deck" aria-label="${L('Deste', 'Deck')}"><option value="">${L('Tüm desteler', 'All decks')}</option>${decks.map((d) => html`<option ${deck === d ? 'selected' : ''}>${d}</option>`)}</select>
      <select class="input" id="kind" aria-label="${L('Tür', 'Type')}"><option value="">${L('Tüm türler', 'All types')}</option>${kinds.map((k) => html`<option ${kind === k ? 'selected' : ''}>${k}</option>`)}</select>
      <select class="input" id="state" aria-label="${L('Durum', 'State')}">${STATES.map(([k, t]) => html`<option value="${k}" ${state_ === k ? 'selected' : ''}>${t}</option>`)}</select>
      <select class="input" id="sort" aria-label="${L('Sıralama', 'Sort')}">${[['due', L('Vade (yakın önce)', 'Due (soonest)')], ['created', L('En yeni', 'Newest')], ['front', L('Ön yüz A–Z', 'Front A–Z')], ['lapses', L('En çok unutulan', 'Most lapses')]].map(([k, t]) => html`<option value="${k}" ${sort === k ? 'selected' : ''}>${t}</option>`)}</select></div>
    <div class="bulk-bar" id="bulk" hidden><span id="selN" class="small"></span>
      <button class="btn sm" data-bulk="suspend">${icon('pause')}${L('Askıya al', 'Suspend')}</button><button class="btn sm" data-bulk="unsuspend">${icon('play')}${L('Askıdan çıkar', 'Unsuspend')}</button>
      <button class="btn sm" data-bulk="move">${icon('folder')}${L('Desteye taşı', 'Move to deck')}</button><button class="btn sm danger" data-bulk="delete">${icon('trash')}${L('Sil', 'Delete')}</button></div>
    <div class="row" style="gap:10px;align-items:center;margin:6px 0"><label class="row tiny" style="gap:6px;align-items:center"><input type="checkbox" id="selAll" class="bsel"> ${L('Görünenleri seç', 'Select visible')}</label><span class="tiny muted" id="bCount"></span></div>
    <div class="card browse-list" id="list"></div><div id="more" style="text-align:center;margin-top:var(--s-4)"></div>`);
  const filtered = () => {
    let l = all.filter((c) => (!deck || c.deck === deck) && (!kind || c.kind === kind) && (!state_ || (state_ === 'SUSPENDED' ? c.suspended : !c.suspended && learnState(c) === state_)) && (!q || (c.front + ' ' + c.back).toLocaleLowerCase('tr-TR').includes(q)));
    if (sort === 'created') l.sort((a, b) => String(b.created).localeCompare(String(a.created)));
    else if (sort === 'front') l.sort((a, b) => String(a.front).localeCompare(String(b.front), state.settings.lang === 'tr' ? 'tr' : 'en'));
    else if (sort === 'lapses') l.sort((a, b) => b.fsrs.lapses - a.fsrs.lapses);
    else l.sort((a, b) => new Date(a.fsrs.due) - new Date(b.fsrs.due));
    return l;
  };
  const row = (c) => editing === c.id ? html`<div class="list-row browse-edit" data-ed="${c.id}" data-no-draft><div class="grow stack" style="gap:6px"><textarea class="input" id="eF" rows="2" aria-label="${L('Ön yüz', 'Front')}">${c.front}</textarea><textarea class="input" id="eB" rows="3" aria-label="${L('Arka yüz', 'Back')}">${c.back}</textarea><div class="row" style="gap:6px;flex-wrap:wrap"><input class="input" id="eD" value="${c.deck}" list="deckList" aria-label="${L('Deste', 'Deck')}" style="max-width:220px"><button class="btn primary sm" id="eS">${L('Kaydet', 'Save')}</button><button class="btn ghost sm" id="eC">${L('Vazgeç', 'Cancel')}</button><span class="tiny muted">${L('Tekrar geçmişi ve zamanlama korunur.', 'Review history and scheduling are kept.')}</span></div></div></div>`
    : html`<div class="list-row ${c.suspended ? 'suspended' : ''}"><input type="checkbox" class="bsel" data-sel="${c.id}" ${sel.has(c.id) ? 'checked' : ''} aria-label="${L('Seç', 'Select')}: ${c.front}"><button class="grow browse-main" data-edit="${c.id}" title="${L('Düzenle', 'Edit')}"><strong>${c.front}</strong><div class="small ink2 clamp2">${c.back}</div><div class="tiny muted">${c.deck} · ${c.kind}</div></button><span class="badge ${c.suspended ? 'plain' : ''}">${c.suspended ? L('Askıda', 'Suspended') : L(...STATE_LABEL[learnState(c)])}</span><span class="tiny muted browse-due">${c.suspended ? '—' : relDays(c.fsrs.due, state.settings.lang)}</span></div>`;
  const draw = () => {
    const l = filtered(), vis = l.slice(0, shown);
    $('#bCount', el).textContent = L(`${l.length} kart gösteriliyor${l.length > shown ? ` (ilk ${shown})` : ''}`, `${l.length} cards${l.length > shown ? ` (first ${shown} shown)` : ''}`);
    $('#list', el).innerHTML = l.length ? String(html`<datalist id="deckList">${decks.map((d) => html`<option value="${d}">`)}</datalist>${vis.map(row)}`) : String(html`<div class="empty"><p>${all.length ? L('Bu filtrelerle eşleşen kart yok.', 'No cards match these filters.') : L('Henüz kart yok.', 'No cards yet.')}</p></div>`);
    $('#more', el).innerHTML = l.length > shown ? String(html`<button class="btn" id="moreBtn">${L(`Daha fazla göster (${l.length - shown})`, `Show more (${l.length - shown})`)}</button>`) : '';
    $('#moreBtn', el) && ($('#moreBtn', el).onclick = () => { shown += 120; draw(); });
    const bulk = $('#bulk', el); bulk.hidden = !sel.size; $('#selN', el).textContent = L(`${sel.size} seçili`, `${sel.size} selected`); $('#selAll', el).checked = vis.length > 0 && vis.every((c) => sel.has(c.id));
    const ed = el.querySelector('[data-ed]');
    if (ed) {
      $('#eC', ed).onclick = () => { editing = null; draw(); };
      $('#eS', ed).onclick = async () => { const c = all.find((x) => x.id === ed.dataset.ed), f = $('#eF', ed).value.trim(); if (!f) { toast(L('Ön yüz boş olamaz.', 'The front cannot be empty.'), 'warn'); return; } Object.assign(c, { front: f, back: $('#eB', ed).value.trim(), deck: $('#eD', ed).value.trim() || c.deck, edited: new Date().toISOString() }); await db.put('cards', c); editing = null; draw(); toast(L('Kart güncellendi.', 'Card updated.'), 'ok', 1300); document.dispatchEvent(new Event('verbum:cards-changed')); };
    }
  };
  const save = () => sessionStorage.setItem('vbrowse', JSON.stringify({ deck, kind, state: state_, sort }));
  $('#list', el).addEventListener('click', (e) => { const b = e.target.closest('[data-edit]'); if (b) { editing = b.dataset.edit; draw(); $('#eF', el)?.focus(); } });
  $('#list', el).addEventListener('change', (e) => { const c = e.target.closest('[data-sel]'); if (!c) return; c.checked ? sel.add(c.dataset.sel) : sel.delete(c.dataset.sel); $('#bulk', el).hidden = !sel.size; $('#selN', el).textContent = L(`${sel.size} seçili`, `${sel.size} selected`); });
  $('#selAll', el).onchange = (e) => { filtered().slice(0, shown).forEach((c) => (e.target.checked ? sel.add(c.id) : sel.delete(c.id))); draw(); };
  $('#fq', el).oninput = (e) => { q = e.target.value.trim().toLocaleLowerCase('tr-TR'); shown = 60; draw(); };
  for (const [id, set] of [['deck', (v) => (deck = v)], ['kind', (v) => (kind = v)], ['state', (v) => (state_ = v)], ['sort', (v) => (sort = v)]]) $('#' + id, el).onchange = (e) => { set(e.target.value); shown = 60; save(); draw(); };
  el.querySelectorAll('[data-bulk]').forEach((b) => (b.onclick = async () => {
    const ids = [...sel]; if (!ids.length) return;
    const a = b.dataset.bulk;
    if (a === 'suspend' || a === 'unsuspend') { await setSuspended(ids, a === 'suspend'); all.forEach((c) => { if (sel.has(c.id)) { if (a === 'suspend') c.suspended = true; else delete c.suspended; } }); toast(a === 'suspend' ? L(`${ids.length} kart askıya alındı; tekrar geçmişleri korunuyor.`, `${ids.length} cards suspended; their review history is kept.`) : L(`${ids.length} kart askıdan çıkarıldı.`, `${ids.length} cards unsuspended.`), 'ok', 2000); }
    if (a === 'move') { const name = await promptDeck(decks); if (!name) return; const rows = all.filter((c) => sel.has(c.id)); rows.forEach((c) => (c.deck = name)); await db.putAtomic(rows.map((c) => ['cards', c])); if (!decks.includes(name)) decks.push(name); toast(L(`${rows.length} kart “${name}” destesine taşındı.`, `${rows.length} cards moved to “${name}”.`), 'ok', 1800); }
    if (a === 'delete') { if (!(await confirmBox(L(`${ids.length} kart ve tekrar geçmişleri kalıcı olarak silinsin mi? Bu geri alınamaz.`, `Permanently delete ${ids.length} cards and their review history? This cannot be undone.`)))) return; for (const id of ids) { await db.del('cards', id); await db.delWhere('revlog', 'card', id).catch(() => {}); } for (const id of ids) all.splice(all.findIndex((c) => c.id === id), 1); toast(L(`${ids.length} kart silindi.`, `${ids.length} cards deleted.`), 'ok', 1600); }
    sel.clear(); $('#bN', el).textContent = `(${all.length})`; draw(); document.dispatchEvent(new Event('verbum:cards-changed'));
  }));
  draw();
}
function promptDeck(decks) {
  return new Promise((resolve) => {
    const m = modal(`<h3 style="margin-top:0">${esc(L('Desteye taşı', 'Move to deck'))}</h3><input class="input" id="mvD" list="mvL" placeholder="${esc(L('Deste adı', 'Deck name'))}"><datalist id="mvL">${decks.map((d) => `<option value="${esc(d)}">`).join('')}</datalist><div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn" data-close>${esc(L('Vazgeç', 'Cancel'))}</button><button class="btn primary" id="mvOk">${esc(L('Taşı', 'Move'))}</button></div>`, { onClose: () => resolve(null) });
    const ok = () => { const v = m.el.querySelector('#mvD').value.trim(); if (!v) return; resolve(v); m.close(); };
    m.el.querySelector('#mvOk').onclick = ok; m.el.querySelector('#mvD').addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    setTimeout(() => m.el.querySelector('#mvD').focus(), 30);
  });
}

// One card: what it is, where it came from, its schedule — with edit and suspend. Opened from the reader's
// “Kartı aç” and other places that already know a card exists.
async function cardView(el, id) {
  const c = await db.get('cards', id);
  if (!c) { el.innerHTML = String(html`<a class="btn ghost sm" href="#/review/browse">${icon('back')}${L('Kartlar', 'Cards')}</a><div class="empty"><h3>${L('Kart bulunamadı', 'Card not found')}</h3></div>`); return; }
  globalThis.verbumCrumb?.(`${L('Kart', 'Card')} · ${c.front}`);
  const revs = (await db.byIndex('revlog', 'card', c.id).catch(() => [])).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const dir = c.extra?.dir === 'prod' ? L('üretim: anlam → ifade', 'production: meaning → phrase') : c.extra?.dir === 'rec' ? L('tanıma: ifade → anlam', 'recognition: phrase → meaning') : '';
  const draw = (editing) => {
    el.innerHTML = String(html`<a class="btn ghost sm" href="javascript:history.back()">${icon('back')}${L('Geri', 'Back')}</a>
      <div class="card" style="margin-top:10px;max-width:720px">
        <div class="row" style="gap:6px;flex-wrap:wrap"><span class="eyebrow">${c.deck}</span><span class="badge plain">${c.suspended ? L('Askıda', 'Suspended') : L(...STATE_LABEL[learnState(c)])}</span>${dir ? html`<span class="badge">${dir}</span>` : ''}</div>
        ${editing ? html`<div class="stack" style="gap:8px;margin-top:10px"><label class="field"><span>${L('Ön yüz', 'Front')}</span><textarea class="input" id="cvF" rows="2" lang="${c.lang}">${c.front}</textarea></label><label class="field"><span>${L('Arka yüz', 'Back')}</span><textarea class="input" id="cvB" rows="3">${c.back}</textarea></label><div class="row" style="gap:6px"><button class="btn primary sm" id="cvS">${L('Kaydet', 'Save')}</button><button class="btn ghost sm" id="cvC">${L('Vazgeç', 'Cancel')}</button><span class="tiny muted">${L('Tekrar geçmişi ve zamanlama korunur.', 'Review history and scheduling are kept.')}</span></div></div>`
          : html`<div class="headword xl" lang="${c.lang}" style="margin-top:8px">${c.front}</div><div class="def" style="white-space:pre-wrap">${c.back}</div>
        ${c.extra?.example ? html`<p class="small" style="margin-top:8px"><em lang="${c.lang}">${c.extra.example}</em>${c.extra.exTr ? html`<br><span class="muted">${c.extra.exTr}</span>` : ''}</p>` : ''}`}
        <p class="tiny muted" style="margin-top:10px">${c.suspended ? L('Tekrar sırasında değil.', 'Not in the review queue.') : L('Sıradaki tekrar', 'Next review') + ': ' + relDays(c.fsrs.due, state.settings.lang)} · ${L(`${revs.length} tekrar`, `${revs.length} reviews`)}${c.created ? ' · ' + L('eklendi', 'added') + ' ' + relDays(c.created, state.settings.lang) : ''}</p>
        ${editing ? '' : html`<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn sm" id="cvE">${icon('edit')}${L('Düzenle', 'Edit')}</button><button class="btn sm" id="cvSp">${icon(c.suspended ? 'play' : 'pause')}${c.suspended ? L('Askıdan çıkar', 'Unsuspend') : L('Askıya al', 'Suspend')}</button><a class="btn sm" href="#/review/lang/${c.lang}">${icon('repeat')}${L('Bu dilin tekrarı', 'Review this language')}</a></div>`}
      </div>`);
    $('#cvE', el)?.addEventListener('click', () => draw(true));
    $('#cvC', el)?.addEventListener('click', () => draw(false));
    $('#cvS', el)?.addEventListener('click', async () => { const f = $('#cvF', el).value.trim(); if (!f) return; Object.assign(c, { front: f, back: $('#cvB', el).value.trim(), edited: new Date().toISOString() }); await db.put('cards', c); document.dispatchEvent(new Event('verbum:cards-changed')); toast(L('Kart güncellendi.', 'Card updated.'), 'ok', 1300); draw(false); });
    $('#cvSp', el)?.addEventListener('click', async () => { await setSuspended([c.id], !c.suspended); if (c.suspended) delete c.suspended; else c.suspended = true; document.dispatchEvent(new Event('verbum:cards-changed')); draw(false); });
  };
  draw(false);
}

// Card creation: templates, live preview, duplicate check before saving.
const TEMPLATES = {
  basic: { tr: 'Soru → Cevap', en: 'Question → Answer', f: ['Soru', 'Question'], b: ['Cevap', 'Answer'] },
  word: { tr: 'Kelime → Anlam + örnek', en: 'Word → Meaning + example', f: ['Kelime', 'Word'], b: ['Anlam ve örnek cümle', 'Meaning and example sentence'], kind: 'word' },
  reverse: { tr: 'İki yönlü (iki kart)', en: 'Both directions (two cards)', f: ['Yüz A', 'Side A'], b: ['Yüz B', 'Side B'] },
  cloze: { tr: 'Boşluk doldurma', en: 'Cloze (fill the gap)', f: ['Cümle — gizlenecek kısmı {{ }} içine al', 'Sentence — wrap the hidden part in {{ }}'], b: ['Ek not (isteğe bağlı)', 'Extra note (optional)'], kind: 'sentence' },
};
const clozeFront = (t) => t.replace(/\{\{(.+?)\}\}/g, '[…]');
const clozeAnswer = (t) => (t.match(/\{\{(.+?)\}\}/g) || []).map((x) => x.slice(2, -2)).join(' · ');
function editor(el) {
  let tpl = sessionStorage.getItem('vtpl') || 'basic'; if (!TEMPLATES[tpl]) tpl = 'basic';
  const draw = () => {
    const T = TEMPLATES[tpl];
    el.innerHTML = String(html`<a class="btn ghost small" href="#/review">${icon('back')}${L('Tekrar', 'Review')}</a>
    <div class="hero"><h1>${L('Kart oluştur', 'Create card')}</h1></div>
    <div class="grid g2 editor-grid"><div class="card stack">
      <div class="field"><span>${L('Şablon', 'Template')}</span><div class="chips" role="radiogroup">${Object.entries(TEMPLATES).map(([k, t]) => html`<button class="chip ${tpl === k ? 'on' : ''}" role="radio" aria-checked="${tpl === k}" data-tpl="${k}">${L(t.tr, t.en)}</button>`)}</div></div>
      <label class="field"><span>${L(...T.f)}</span><textarea class="input" id="f"></textarea></label>
      <label class="field"><span>${L(...T.b)}</span><textarea class="input" id="b"></textarea></label>
      <div class="grid g2" style="gap:var(--s-3)"><label class="field"><span>${L('Tür', 'Type')}</span><select class="input" id="k">${[['custom', L('Serbest', 'Custom')], ['word', L('Kelime', 'Word')], ['etymology', L('Etimoloji', 'Etymology')], ['rhetoric', L('Retorik', 'Rhetoric')], ['sentence', L('Cümle', 'Sentence')]].map(([v, t]) => html`<option value="${v}" ${(T.kind || 'custom') === v ? 'selected' : ''}>${t}</option>`)}</select></label>
        <label class="field"><span>${L('Deste', 'Deck')}</span><input class="input" id="d" value="${sessionStorage.getItem('vdeck') || L('Kişisel', 'Personal')}"></label></div>
      <button class="btn primary" id="save">${L('Kaydet', 'Save')} <kbd class="hide-m">Ctrl S</kbd></button></div>
      <div class="card"><div class="eyebrow">${L('Önizleme', 'Preview')}</div><div id="pv" class="card-preview"></div></div></div>`);
    const pv = () => {
      const f = $('#f', el).value.trim(), b = $('#b', el).value.trim();
      const cards = build(f, b);
      $('#pv', el).innerHTML = cards.length ? String(html`${cards.map((c, i) => html`<div class="pv-card">${cards.length > 1 ? html`<div class="tiny muted">${L('Kart', 'Card')} ${i + 1}</div>` : ''}<div class="pv-front serif">${c.front}</div><div class="pv-sep"></div><div class="pv-back">${c.back || html`<span class="muted">—</span>`}</div></div>`)}`) : String(html`<p class="small muted">${tpl === 'cloze' ? L('Örn: “Retorikte {{anafora}}, cümle başlarında tekrar demektir.”', 'E.g. “In rhetoric, {{anaphora}} is repetition at the start of clauses.”') : L('Yazdıkça burada görünecek.', 'It appears here as you type.')}</p>`);
    };
    el.querySelectorAll('[data-tpl]').forEach((b) => (b.onclick = () => { tpl = b.dataset.tpl; sessionStorage.setItem('vtpl', tpl); draw(); }));
    $('#f', el).oninput = pv; $('#b', el).oninput = pv;
    // Text sent here from the selection toolbar (“Karta ekle”).
    try { const pf = JSON.parse(sessionStorage.getItem('vprefill') || 'null'); if (pf?.front) { $('#f', el).value = pf.front; sessionStorage.removeItem('vprefill'); setTimeout(() => $('#b', el).focus(), 30); } } catch {}
    pv();
    const saveIt = async () => {
      const f = $('#f', el).value.trim(), b = $('#b', el).value.trim();
      if (!f) { toast(L('Ön yüz boş olamaz.', 'The front cannot be empty.'), 'warn'); $('#f', el).focus(); return; }
      if (tpl === 'cloze' && !clozeAnswer(f)) { toast(L('Gizlenecek kısmı {{ }} içine al.', 'Wrap the hidden part in {{ }}.'), 'warn'); return; }
      const deck = $('#d', el).value.trim() || L('Kişisel', 'Personal'); sessionStorage.setItem('vdeck', deck);
      const cards = build(f, b), existing = await db.all('cards');
      const norm = (x) => String(x).toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();
      const dup = cards.map((c) => existing.find((e) => norm(e.front) === norm(c.front))).filter(Boolean);
      if (dup.length && !(await confirmBox(L(`Aynı ön yüzlü bir kart zaten var (“${dup[0].front}” · ${dup[0].deck}). Yine de kaydedilsin mi?`, `A card with the same front already exists (“${dup[0].front}” · ${dup[0].deck}). Save anyway?`)))) return;
      for (const c of cards) await addCard({ kind: $('#k', el).value, front: c.front, back: c.back, deck, extra: c.extra || {} });
      toast(cards.length > 1 ? L(`${cards.length} kart kaydedildi.`, `${cards.length} cards saved.`) : L('Kaydedildi.', 'Saved.'), 'ok');
      $('#f', el).value = ''; $('#b', el).value = ''; pv(); $('#f', el).focus();
      document.dispatchEvent(new Event('verbum:cards-changed'));
    };
    $('#save', el).onclick = saveIt;
    setActions({ save: saveIt });
  };
  const build = (f, b) => {
    if (!f) return [];
    if (tpl === 'reverse') return [{ front: f, back: b }, ...(b ? [{ front: b, back: f }] : [])];
    if (tpl === 'cloze') return [{ front: clozeFront(f), back: clozeAnswer(f) + (b ? '\n' + b : ''), extra: { cloze: f } }];
    return [{ front: f, back: b }];
  };
  draw();
}
