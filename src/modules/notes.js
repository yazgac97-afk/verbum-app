import { html, $, uid, md, raw } from '../core/util.js';
import { L, toast } from '../core/state.js';
import { icon, confirmBox, srcBadge } from '../ui/components.js';
import { db } from '../core/db.js';
import { runAI } from './shared.js';
import { addCard } from '../srs/srs.js';

// 14 · QUOTATIONS & APHORISMS and 15 · PERSONAL COLLECTIONS — both stored in the `notes` store.
const STATUS = { authentic: ['Doğrulanmış (kaynaklı)', 'Verified (sourced)', 'a'], disputed: ['Atıf tartışmalı', 'Disputed attribution', 'warn'], paraphrase: ['Parafraz', 'Paraphrase', 'c'], unverified: ['Doğrulanmadı', 'Unverified', 'd'] };

export async function renderQuotes(el, params) {
  if (params[0] === 'explore') return explore(el);
  const quotes = (await db.byIndex('notes', 'kind', 'quote')).sort((a, b) => (a.author || '').localeCompare(b.author || ''));
  el.innerHTML = String(html`
    <div class="hero row between"><div><h1>${L('Alıntılar ve Vecizeler', 'Quotations & Aphorisms')}</h1><p class="lede">${L('Kendi alıntı kütüphanen. Her alıntı “doğrulanmış / tartışmalı / parafraz / doğrulanmadı” olarak işaretlenir; Günün alıntısı yalnızca doğrulanmışlardan seçilir.', 'Your own quotation library. Each quote is marked verified / disputed / paraphrase / unverified; the quote of the day comes only from verified ones.')}</p></div>
      <div class="row"><a class="btn" href="#/quotes/explore">${icon('spark')}${L('Alıntı kaşifi', 'Quote explorer')}</a><button class="btn primary" id="add">${icon('plus')}${L('Ekle', 'Add')}</button></div></div>
    <div id="form"></div>
    <div class="stack">${quotes.length ? quotes.map((q) => html`<div class="card"><p class="quote">${q.text}</p>${q.original ? html`<p class="small muted serif"><em>${q.original}</em></p>` : ''}
      <div class="row between" style="margin-top:8px"><div class="small">— ${q.author || '?'}${q.source ? html`, <span class="muted">${q.source}</span>` : ''}</div><div class="row"><span class="badge ${STATUS[q.status || 'unverified'][2]}">${L(...STATUS[q.status || 'unverified'].slice(0, 2))}</span><button class="icon-btn" data-card="${q.id}" title="${L('Ezber kartı', 'Memorisation card')}">${icon('bookmark')}</button><button class="icon-btn" data-del="${q.id}">${icon('trash')}</button></div></div>
      ${q.note ? html`<p class="small ink2" style="margin-top:6px">${q.note}</p>` : ''}</div>`) : html`<div class="empty"><h3>${L('Henüz alıntı yok', 'No quotations yet')}</h3><p>${L('Okuduğun kitaplardan, sayfa numarasıyla ekle; böylece her alıntı izlenebilir olur.', 'Add them from books you read, with a page number, so every quote is traceable.')}</p></div>`}</div>`);
  $('#add', el).onclick = () => form($('#form', el));
  el.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => { if (await confirmBox(L('Silinsin mi?', 'Delete?'))) { await db.del('notes', b.dataset.del); renderQuotes(el, []); } }));
  el.querySelectorAll('[data-card]').forEach((b) => (b.onclick = async () => { const q = quotes.find((x) => x.id === b.dataset.card); const words = q.text.split(/\s+/); const cut = Math.max(3, Math.floor(words.length / 2)); await addCard({ kind: 'custom', ref: 'quote:' + q.id, front: words.slice(0, cut).join(' ') + ' …', back: q.text + '\n— ' + (q.author || ''), deck: L('Alıntılar', 'Quotations') }); toast(L('Ezber kartı eklendi.', 'Memorisation card added.'), 'ok'); }));
}

function form(box) {
  box.innerHTML = String(html`<div class="card stack" style="margin-bottom:14px">
    <label class="field"><span>${L('Alıntı (çeviri ya da özgün)', 'Quotation (translation or original)')}</span><textarea class="input" id="t"></textarea></label>
    <label class="field"><span>${L('Özgün dildeki metin (doğrulanmışsa)', 'Original-language text (if verified)')}</span><input class="input" id="o"></label>
    <div class="grid g2"><label class="field"><span>${L('Yazar', 'Author')}</span><input class="input" id="a"></label><label class="field"><span>${L('Kaynak (eser, sayfa)', 'Source (work, page)')}</span><input class="input" id="s"></label></div>
    <label class="field"><span>${L('Durum', 'Status')}</span><select class="input" id="st">${Object.entries(STATUS).map(([k, v]) => html`<option value="${k}" ${k === 'unverified' ? 'selected' : ''}>${L(v[0], v[1])}</option>`)}</select></label>
    <label class="field"><span>${L('Not / yorum', 'Note / interpretation')}</span><textarea class="input" id="n" style="min-height:60px"></textarea></label>
    <button class="btn primary" id="save">${L('Kaydet', 'Save')}</button></div>`);
  $('#save', box).onclick = async () => {
    const q = { id: uid('q'), kind: 'quote', text: $('#t', box).value.trim(), original: $('#o', box).value.trim(), author: $('#a', box).value.trim(), source: $('#s', box).value.trim(), status: $('#st', box).value, note: $('#n', box).value.trim(), at: new Date().toISOString() };
    if (!q.text) return;
    if (q.status === 'authentic' && !q.source) { toast(L('“Doğrulanmış” için kaynak (eser ve mümkünse sayfa) gerekli.', '“Verified” requires a source (work and ideally page).'), 'bad'); return; }
    await db.put('notes', q); location.hash = '#/quotes'; dispatchEvent(new HashChangeEvent('hashchange'));
  };
}

function explore(el) {
  el.innerHTML = String(html`<a class="btn ghost small" href="#/quotes">${icon('back')}${L('Alıntılar', 'Quotations')}</a>
    <div class="hero"><h1>${L('Alıntı kaşifi', 'Quote explorer')}</h1><div class="notice warn">${L('AI’ın önerdiği alıntılar “doğrulanmadı” olarak gelir. Bir alıntıyı doğrulanmış yapmak için kendin bir birincil kaynakta (eser ve sayfa) kontrol etmelisin. Yanlış atfedilmiş sözler çok yaygındır.', 'Quotations suggested by the AI arrive as “unverified”. To mark one verified, check it yourself in a primary source (work and page). Misattributed quotes are very common.')}</div></div>
    <div class="card row"><input class="input" id="q" style="flex:1" placeholder="${L('Tema, yazar ya da dönem (örn. “Montaigne, dostluk”)', 'Theme, author or period (e.g. “Montaigne on friendship”)')}"><button class="btn primary" id="go">${L('Keşfet', 'Explore')}</button></div>
    <div class="card" id="o" style="margin-top:12px;display:none"></div>`);
  $('#go', el).onclick = () => { const v = $('#q', el).value.trim(); if (!v) return; const o = $('#o', el); o.style.display = ''; runAI(o, { system: 'You are VERBUM\'s quotation scholar. Misattribution is common; be rigorous.', prompt: `Suggest up to 6 quotations for: "${v}". For each: the text, the author, the work and (if you know it) the section — and an explicit attribution confidence: HIGH (well-documented in a named work), MEDIUM, or LOW/DISPUTED (commonly attributed but unverified). If original language is not English or Turkish, give the original only if you are confident of the exact wording. Add a short interpretation and key vocabulary. Never present a LOW-confidence item as authentic.` }); };
}

export async function renderCollections(el, params = {}) {
  const tab = params[0] === 'phrases' ? 'phrases' : 'notebook';
  globalThis.verbumSetActions?.({});
  const tabs = html`<div class="tabs" role="tablist" style="margin-bottom:var(--s-5)"><a role="tab" href="#/collections" class="${tab === 'notebook' ? 'on' : ''}" style="text-decoration:none">${L('Defter', 'Notebook')}</a><a role="tab" href="#/collections/phrases" class="${tab === 'phrases' ? 'on' : ''}" style="text-decoration:none">${L('İfade defteri', 'Phrasebook')}</a></div>`;
  if (tab === 'notebook') return notebook(el, tabs);
  return phrases(el, tabs);
}

async function notebook(el, tabs) {
  const { listNotes, saveNote } = await import('../core/notebook.js');
  const notes = await listNotes();
  el.innerHTML = String(html`<div class="hero"><div class="eyebrow">${L('Bilgi', 'Knowledge')}</div><h1>${L('Koleksiyonlar', 'Collections')}</h1><p class="lede">${L('Defterin: AI cevaplarından, stüdyodan, atlastan ve kitaplardan kaydettiklerin. Her yerden Ctrl+N ile not ekleyebilirsin.', 'Your notebook: what you saved from AI answers, the studio, the atlas and books. Add a note from anywhere with Ctrl+N.')}</p></div>
    ${tabs}
    <div class="row" style="gap:8px;margin-bottom:var(--s-4)"><div class="search-field" style="flex:1">${icon('search')}<input class="input" id="nq" data-search placeholder="${L('Notlarda ara…', 'Search notes…')}"></div><button class="btn primary" id="newN">${icon('plus')}${L('Yeni not', 'New note')} <kbd class="hide-m">Ctrl N</kbd></button></div>
    <div class="stack" id="nl"></div>`);
  const draw = () => {
    const q = $('#nq', el).value.trim().toLocaleLowerCase();
    const list = notes.filter((n) => !q || (n.title + ' ' + n.text + ' ' + n.source).toLocaleLowerCase().includes(q));
    $('#nl', el).innerHTML = list.length ? String(html`${list.map((n) => html`<article class="card"><div class="row between" style="align-items:flex-start"><div class="grow"><h3 style="margin:0">${n.title || L('Not', 'Note')}</h3><div class="tiny muted">${n.source ? n.source + ' · ' : ''}${new Date(n.at).toLocaleString()}${(n.tags || []).length ? ' · ' + n.tags.join(', ') : ''}</div></div>
      <div class="row" style="gap:2px">${n.route ? html`<a class="icon-btn" href="${n.route}" title="${L('Kaynağa git', 'Go to source')}" aria-label="${L('Kaynağa git', 'Go to source')}">${icon('arrow')}</a>` : ''}<button class="icon-btn" data-copy="${n.id}" aria-label="${L('Kopyala', 'Copy')}">${icon('copy')}</button><button class="icon-btn" data-del="${n.id}" aria-label="${L('Sil', 'Delete')}">${icon('trash')}</button></div></div>
      <div class="ai-out small" style="margin-top:8px;white-space:normal">${raw(md(n.text))}</div></article>`)}`) : String(html`<div class="empty"><h3>${L('Defter boş', 'The notebook is empty')}</h3><p>${L('AI panelindeki “Deftere”, stüdyodaki “Deftere gönder” ya da Ctrl+N ile not ekle.', 'Use “To notebook” in the AI panel, “Send to notebook” in the studio, or Ctrl+N.')}</p></div>`);
    el.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => { if (!(await confirmBox(L('Not silinsin mi?', 'Delete this note?')))) return; await db.del('notes', b.dataset.del); notes.splice(notes.findIndex((x) => x.id === b.dataset.del), 1); draw(); }));
    el.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = async () => { try { await navigator.clipboard.writeText(notes.find((x) => x.id === b.dataset.copy).text); toast(L('Kopyalandı.', 'Copied.'), 'ok', 1300); } catch { toast(L('Pano erişimi yok.', 'Clipboard not available.'), 'bad'); } }));
  };
  $('#nq', el).oninput = draw;
  $('#newN', el).onclick = () => import('../ui/shortcuts.js').then((m) => m.newNote());
  const refresh = async () => { if (!el.isConnected) { document.removeEventListener('verbum:notes-changed', refresh); return; } notes.splice(0, notes.length, ...(await listNotes())); draw(); };
  document.addEventListener('verbum:notes-changed', refresh);
  draw();
}

async function phrases(el, tabs) {
  const items = (await db.byIndex('notes', 'kind', 'phrase')).sort((a, b) => b.at.localeCompare(a.at));
  const tags = [...new Set(items.flatMap((i) => i.tags || []))];
  el.innerHTML = String(html`
    <div class="hero"><h1>${L('Kişisel Koleksiyonlar', 'Personal Collections')}</h1><p class="lede">${L('Kişisel ifade defterin: sevdiğin cümleler, ifadeler, argümanlar ve konuşma teknikleri.', 'Your personal phrasebook: favourite sentences, expressions, arguments and conversational techniques.')}</p></div>
    ${tabs}
    <div class="card stack"><textarea class="input" id="t" placeholder="${L('Cümle, ifade ya da argüman…', 'A sentence, expression or argument…')}" style="min-height:70px"></textarea>
      <div class="grid g2"><input class="input" id="ctx" placeholder="${L('Bağlam / nerede kullanılır', 'Context / where to use it')}"><input class="input" id="tg" placeholder="${L('Etiketler (virgülle)', 'Tags (comma separated)')}"></div>
      <div class="row"><select class="input" id="ty" style="width:auto"><option value="sentence">${L('Cümle', 'Sentence')}</option><option value="expression">${L('İfade', 'Expression')}</option><option value="argument">${L('Argüman', 'Argument')}</option><option value="technique">${L('Konuşma tekniği', 'Conversational technique')}</option></select><button class="btn primary" id="save">${icon('plus')}${L('Kaydet', 'Save')}</button><button class="btn" id="aiTag">${icon('spark')}${L('Kullanım önerisi', 'Usage suggestions')}</button></div><div id="aiOut"></div></div>
    <div class="row" style="margin:14px 0"><span class="chip click on" data-tag="">${L('Tümü', 'All')}</span>${tags.map((t) => html`<span class="chip click" data-tag="${t}">${t}</span>`)}</div>
    <div class="stack" id="list"></div>`);
  const draw = (tag) => { $('#list', el).innerHTML = String(html`${items.filter((i) => !tag || (i.tags || []).includes(tag)).map((i) => html`<div class="card"><div class="row between"><span class="caps">${i.type}</span><button class="icon-btn" data-del="${i.id}">${icon('trash')}</button></div><p class="serif" style="font-size:1.1rem;margin:6px 0">${i.text}</p>${i.context ? html`<div class="small muted">${i.context}</div>` : ''}<div class="row" style="margin-top:6px">${(i.tags || []).map((t) => html`<span class="chip">${t}</span>`)}</div></div>`) || html`<div class="empty"><p>${L('Henüz kayıt yok.', 'Nothing saved yet.')}</p></div>`}`);
    el.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => { await db.del('notes', b.dataset.del); phrases(el, tabs); })); };
  el.querySelectorAll('[data-tag]').forEach((c) => (c.onclick = () => { el.querySelectorAll('[data-tag]').forEach((x) => x.classList.toggle('on', x === c)); draw(c.dataset.tag); }));
  draw('');
  $('#save', el).onclick = async () => { const t = $('#t', el).value.trim(); if (!t) return; await db.put('notes', { id: uid('ph'), kind: 'phrase', type: $('#ty', el).value, text: t, context: $('#ctx', el).value.trim(), tags: $('#tg', el).value.split(',').map((s) => s.trim()).filter(Boolean), at: new Date().toISOString() }); phrases(el, tabs); };
  $('#aiTag', el).onclick = () => { const t = $('#t', el).value.trim(); if (t) runAI($('#aiOut', el), { system: 'You are VERBUM\'s Literary Editor.', prompt: `For this phrase: "${t}" — suggest 3 situations where it fits naturally, one where it would sound wrong, and 2 variations (formal/informal). Label variations as your own.`, maxTokens: 500 }); };
}
