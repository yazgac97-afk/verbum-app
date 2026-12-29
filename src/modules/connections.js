import { html, $ } from '../core/util.js';
import { L, state, setContext } from '../core/state.js';
import { icon, srcBadge } from '../ui/components.js';
import { db } from '../core/db.js';
import { foldKey } from '../core/turkish.js';
import { search, citeLabel } from '../books/library.js';
import { TRACKS } from '../data/lessons.js';
import { LOWNDES } from '../data/masterclass-lowndes.js';
import { YES } from '../data/masterclass-yes.js';
import { DEVICES } from '../data/curriculum.js';
import { ZARIF } from '../data/zarif.js';

// v0.8 — Knowledge connections (master brief signature feature): one word or topic, every place it
// appears in YOUR Verbum — cards, notes, quotations, highlights, books, lessons, techniques.
// Matching is plain text (accent-folded), so it never claims a semantic or etymological link.
const T = (p) => (Array.isArray(p) ? L(p[0], p[1]) : String(p || ''));
const strip = (s) => String(s || '').replace(/\*\*?|__|`/g, '');

function snippet(text, q, n = 150) {
  const t = strip(text).replace(/\s+/g, ' '); const f = foldKey(t); const i = f.indexOf(q);
  if (i < 0) return t.slice(0, n) + (t.length > n ? '…' : '');
  const a = Math.max(0, i - 60); return (a ? '…' : '') + t.slice(a, a + n) + (a + n < t.length ? '…' : '');
}

export async function collect(term) {
  const q = foldKey(term);
  if (q.length < 2) return null;
  const has = (...xs) => xs.some((x) => foldKey(strip(T(x))).includes(q));
  const [cards, notes, lex] = await Promise.all([db.all('cards'), db.all('notes'), db.all('lex')]);
  const out = {
    lex: lex.filter((e) => e.found && foldKey(e.word) === q).map((e) => ({ title: e.word, sub: e.lang.toUpperCase(), href: `#/lexicon/${encodeURIComponent(e.word)}/${e.lang}` })),
    cards: cards.filter((c) => has(c.front, c.back)).slice(0, 30).map((c) => ({ title: c.front, sub: c.deck || '', text: snippet(c.back, q), href: '#/review' })),
    notes: notes.filter((n) => n.kind === 'note' && has(n.title, n.text)).slice(0, 20).map((n) => ({ title: n.title || L('Not', 'Note'), sub: n.source || '', text: snippet(n.text, q), href: '#/collections' })),
    quotes: notes.filter((n) => n.kind === 'quote' && has(n.text, n.author)).slice(0, 20).map((n) => ({ title: n.author || L('Alıntı', 'Quote'), sub: n.status || '', text: snippet(n.text, q), href: '#/quotes' })),
    highlights: notes.filter((n) => n.kind === 'highlight' && has(n.text, n.note)).slice(0, 20).map((n) => ({ title: L('Vurgu', 'Highlight'), sub: n.page != null ? 's. ' + n.page : '', text: snippet(n.text, q), href: `#/library/book/${n.book}` })),
    lessons: TRACKS.flatMap((t) => t.lessons.filter((l) => has(l.t, l.sez, l.kav, l.ex)).map((l) => ({ title: T(l.t), sub: T(t.t), text: snippet(T(l.kav) + ' ' + T(l.ex), q), href: `#/lessons/${t.id}/${l.id}` }))),
    techniques: [
      ...LOWNDES.filter((x) => has(x.name, [x.tr, x.en])).map((x) => ({ title: `#${x.n} ${x.name}`, sub: 'Lowndes · p. ' + x.page, text: snippet(L(x.tr, x.en), q), href: '#/masterclass/lowndes/' + x.n })),
      ...YES.filter((x) => has(x.title, [x.findingTr, x.findingEn], [x.useTr, x.useEn])).map((x) => ({ title: `${x.n}. ${x.title}`, sub: 'Yes!', text: snippet(L(x.findingTr, x.findingEn), q), href: '#/masterclass/yes/' + x.n })),
      ...DEVICES.filter((x) => has(x.name, x.trName, [x.tr, x.en])).map((x) => ({ title: `${x.name} · ${x.trName}`, sub: L('Retorik', 'Rhetoric'), text: L(x.tr, x.en), href: '#/rhetoric/device/' + x.id })),
      ...ZARIF.filter((z) => has(z.plain, z.en, ...z.alts.map((a) => a.w))).map((z) => ({ title: z.plain, sub: L('Zarif Türkçe', 'Refined Turkish'), text: z.alts.map((a) => a.w).join(' · '), href: `#/zarif/k/${z.id}` })),
    ].slice(0, 30),
    books: [],
  };
  try { out.books = (await search(term, { k: 6 })).map((h) => ({ title: citeLabel(h), sub: '', text: snippet(h.chunk.text, q, 200), href: `#/library/book/${h.chunk.book}` })); } catch { out.books = []; }
  return out;
}

const GROUPS = () => [
  ['lex', L('Sözlük kaydı', 'Lexicon entry'), 'book', 'DICT'], ['cards', L('Kartların', 'Your cards'), 'layers', 'MINE'], ['notes', L('Notların', 'Your notes'), 'quill', 'MINE'],
  ['quotes', L('Alıntıların', 'Your quotations'), 'quote', 'MINE'], ['highlights', L('Kitap vurguların', 'Your book highlights'), 'bookmark', 'MINE'],
  ['books', L('Kitaplarında geçtiği yerler', 'Where it appears in your books'), 'book', 'BOOK'], ['lessons', L('Dersler', 'Lessons'), 'cap', 'A'], ['techniques', L('Teknikler ve kavramlar', 'Techniques & concepts'), 'goal', 'A'],
];

export async function render(el, params) {
  const term = decodeURIComponent(params[0] || '');
  const lang = params[1] || state.settings.lang;
  setContext({ label: L('Bilgi bağlantıları', 'Knowledge connections'), title: term || undefined });
  el.innerHTML = String(html`<div class="hero"><div class="eyebrow">${L('Keşfet', 'Explore')}</div><h1>${L('Bilgi bağlantıları', 'Knowledge connections')}</h1>
      <p class="lede">${L('Bir kelime ya da konu yaz; Verbum’daki kartların, notların, alıntıların, kitapların, derslerin ve tekniklerin içinde nerede geçtiğini tek sayfada gör.', 'Type a word or topic and see, on one page, where it appears across your cards, notes, quotations, books, lessons and techniques.')}</p></div>
    <form class="row" id="cxF" style="gap:8px;margin-bottom:var(--s-3)"><input class="input" id="cxQ" value="${term}" placeholder="${L('örn. ikna, empati, müstehzi…', 'e.g. persuasion, rapport, sanguine…')}" aria-label="${L('Kelime ya da konu', 'Word or topic')}" style="flex:1"><button class="btn primary">${icon('search')}${L('Bağla', 'Connect')}</button></form>
    <p class="tiny muted" style="margin:0 0 var(--s-5)">${L('Eşleşme metin üzerinden yapılır (aksan ve büyük/küçük harf duyarsız). Bir bağlantı anlam ya da köken ilişkisi iddiası değildir; yalnızca “burada geçiyor” demektir.', 'Matching is on text (accent- and case-insensitive). A connection is not a claim of semantic or etymological relation — only “it appears here”.')}</p>
    <div id="cxOut"></div>`);
  const f = $('#cxF', el), inp = $('#cxQ', el);
  f.onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim(); if (v) location.hash = `#/connections/${encodeURIComponent(v)}/${lang}`; };
  if (!term) { inp.focus(); $('#cxOut', el).innerHTML = String(html`<div class="empty"><p class="muted">${L('Başlamak için bir kelime yaz.', 'Type a word to begin.')}</p></div>`); return; }
  globalThis.verbumCrumb?.(term);
  const out = $('#cxOut', el);
  out.innerHTML = String(html`<div class="notice"><span class="spinner"></span> ${L('Bağlantılar aranıyor…', 'Finding connections…')}</div>`);
  const r = await collect(term);
  if (!el.isConnected) return;
  const total = r ? Object.values(r).reduce((a, x) => a + x.length, 0) : 0;
  const groups = GROUPS().filter(([k]) => r && r[k].length);
  out.innerHTML = String(html`
    <div class="cx-sum card"><div class="row" style="gap:14px;flex-wrap:wrap;align-items:baseline"><span class="serif" style="font-size:1.5rem">${term}</span><span class="small muted">${total} ${L('bağlantı', 'connections')} · ${groups.length} ${L('alan', 'areas')}</span>
      <span class="grow"></span><a class="btn sm" href="#/lexicon/${encodeURIComponent(term)}/${lang}">${icon('book')}${L('Sözlükte aç', 'Open in Lexicon')}</a><button class="btn sm ghost" id="cxAsk">${icon('spark')}${L('Koçla bağlantı kur', 'Connect with the coach')}</button></div>
      ${groups.length ? html`<div class="chips" style="margin-top:10px">${groups.map(([k, t]) => html`<a class="chip" href="#" data-jump="${k}">${t} · ${r[k].length}</a>`)}</div>` : ''}</div>
    ${groups.length ? groups.map(([k, t, ic, badge]) => html`<section class="cx-group" id="cx-${k}"><div class="section-title"><h2>${icon(ic)} ${t}</h2>${srcBadge(badge)}</div>
      <div class="grid gauto">${r[k].map((it) => html`<a class="card hover cx-item" href="${it.href}"><div class="row between" style="gap:8px"><b>${it.title}</b>${it.sub ? html`<span class="tiny muted">${it.sub}</span>` : ''}</div>${it.text ? html`<div class="small ink2" style="margin-top:6px">${it.text}</div>` : ''}</a>`)}</div></section>`)
      : html`<div class="empty"><h3>${L('Henüz bağlantı yok', 'No connections yet')}</h3><p class="muted">${L('Bu kelime kartlarında, notlarında, kitaplarında ya da derslerde geçmiyor. Sözlükte açıp kartlara ekleyebilirsin.', 'This word does not appear in your cards, notes, books or lessons yet. Open it in the Lexicon and add it to your cards.')}</p></div>`}`);
  out.querySelectorAll('[data-jump]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); $('#cx-' + a.dataset.jump, out)?.scrollIntoView({ behavior: state.settings.motion === 'off' ? 'auto' : 'smooth', block: 'start' }); }));
  $('#cxAsk', out).onclick = () => globalThis.verbumChat?.({ label: L('Bilgi bağlantıları', 'Knowledge connections') + ': ' + term,
    quote: L(`“${term}” kelimesinin/konusunun Verbum’daki izleri: ${groups.map(([k, t]) => `${t}: ${r[k].slice(0, 4).map((x) => x.title).join('; ')}`).join(' | ')}. Bunları birbirine bağlayan bir özet ve bir alıştırma öner.`, `Traces of “${term}” in my Verbum: ${groups.map(([k, t]) => `${t}: ${r[k].slice(0, 4).map((x) => x.title).join('; ')}`).join(' | ')}. Suggest a summary that ties them together and one exercise.`) });
}
