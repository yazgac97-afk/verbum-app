import { html, raw, $, esc } from '../core/util.js';
import { foldKey } from '../core/turkish.js';
import { setActions } from '../ui/shortcuts.js';
import { L, toast, state, setContext } from '../core/state.js';
import { icon, srcBadge, spinner, progressBar } from '../ui/components.js';
import { LOWNDES, LOWNDES_PARTS, LOWNDES_BOOK } from '../data/masterclass-lowndes.js';
import { YES, YES_FAMILIES, YES_BOOK } from '../data/masterclass-yes.js';
import { findPassage, listBooks } from '../books/library.js';
import { addCard, learnState, STATE_LABEL } from '../srs/srs.js';
import { db, kvGet, kvSet } from '../core/db.js';
import { runAI } from './shared.js';
import { roleplay, MODES } from './roleplay.js';

// 10 · LOWNDES × YES! MASTERCLASS — two source-grounded academies + a combined application lab.
// Connections between the books are Verbum's synthesis (B) and only use extracted techniques.
const LAB = [
  { id: 'contact', tr: 'Önemli bir profesyonelle tanışmak', en: 'Meeting an important professional contact', who: { tr: 'Tanınmış bir yatırım bankası yöneticisi; nazik, zamanı kısıtlı.', en: 'A well-known investment banker; courteous, short on time.' }, L: [1, 2, 5, 24, 25, 55, 76], Y: [29, 22] },
  { id: 'room', tr: 'Kimseyi tanımadığın bir odaya girmek', en: 'Entering a room where nobody knows you', who: { tr: 'Bir resepsiyonda üç kişilik sıkı bir grup.', en: 'A tight group of three at a reception.' }, L: [72, 73, 74, 12, 14, 71, 9], Y: [29] },
  { id: 'rapport', tr: 'İş toplantısında yakınlık kurmak', en: 'Establishing rapport in a business meeting', who: { tr: 'Temkinli, ölçülü konuşan bir CFO.', en: 'A cautious, measured CFO.' }, L: [10, 44, 45, 47, 49, 19], Y: [31, 29] },
  { id: 'difficult', tr: 'Zor bir konuşmaya başlamak', en: 'Beginning a difficult conversation', who: { tr: 'Gergin, savunmacı bir iş ortağı.', en: 'A tense, defensive business partner.' }, L: [10, 34, 86, 87], Y: [28, 44] },
  { id: 'proposal', tr: 'İkna edici bir profesyonel teklif sunmak', en: 'Making a persuasive professional proposal', who: { tr: 'Rakamlara bakan, şüpheci bir yatırım komitesi üyesi.', en: 'A numbers-driven, sceptical investment committee member.' }, L: [80, 46, 28], Y: [35, 27, 26, 16, 7] },
  { id: 'simple', tr: 'Karmaşık bir fikri sade anlatmak', en: 'Presenting a complex idea simply', who: { tr: 'Zeki ama alan dışı bir yönetim kurulu üyesi.', en: 'A smart board member from outside the field.' }, L: [46, 11, 8], Y: [37, 36, 38] },
  { id: 'sceptic', tr: 'Şüpheciliği karşılamak', en: 'Handling scepticism', who: { tr: '“Bunu daha önce de duydum” diyen deneyimli bir müşteri.', en: 'A veteran client who has “heard it all before”.' }, L: [7, 8, 86], Y: [26, 27, 22, 24] },
  { id: 'disagree', tr: 'Anlaşmazlığa cevap vermek', en: 'Responding to disagreement', who: { tr: 'Toplantıda sana açıkça itiraz eden kıdemli bir meslektaş.', en: 'A senior colleague openly disagreeing in a meeting.' }, L: [86, 87, 89, 35], Y: [24, 28] },
  { id: 'negotiate', tr: 'Güveni zedelemeden pazarlık', en: 'Negotiating without damaging trust', who: { tr: 'Sıcak ama sert pazarlık yapan bir tedarikçi.', en: 'A warm but tough supplier.' }, L: [81, 82, 85, 80], Y: [34, 39, 44, 47, 9] },
  { id: 'questions', tr: 'Düşünceli takip soruları sormak', en: 'Asking thoughtful follow-up questions', who: { tr: 'Kısa cevaplar veren, ilk başta mesafeli bir uzman.', en: 'An expert who gives short answers at first.' }, L: [18, 20, 19, 75], Y: [16] },
  { id: 'silence', tr: 'Sohbetteki sessizliği yönetmek', en: 'Handling conversational silence', who: { tr: 'Utangaç ama nazik bir davetli.', en: 'A shy but kind guest.' }, L: [20, 21, 18, 23], Y: [] },
  { id: 'senior', tr: 'Kıdemli profesyonellerle güvenle konuşmak', en: 'Speaking confidently to senior professionals', who: { tr: 'Sektörün duayeni, keskin bir CEO.', en: 'A sharp, legendary CEO.' }, L: [4, 32, 30, 36, 92, 91], Y: [22] },
  { id: 'engaging', tr: 'Sohbeti canlı tutmak', en: 'Maintaining an engaging conversation', who: { tr: 'Yemekte yanına oturan, kendi işinden çok bahseden biri.', en: 'A dinner neighbour who talks mostly about their work.' }, L: [19, 18, 28, 27, 50, 22], Y: [31] },
  { id: 'ending', tr: 'Sohbeti zarafetle bitirmek', en: 'Ending a conversation gracefully', who: { tr: 'Konuşmayı uzatmaya meyilli, sevimli biri.', en: 'A likeable person who tends to keep talking.' }, L: [55, 50, 76, 37], Y: [] },
  { id: 'longterm', tr: 'Uzun vadeli profesyonel ilişki kurmak', en: 'Building long-term professional relationships', who: { tr: 'Bir yıl önce tanıştığın, artık önemli bir pozisyondaki bir kontak.', en: 'A contact you met a year ago, now in an important role.' }, L: [75, 76, 52, 51, 90, 59, 56], Y: [13, 12, 19] },
];

// ── Unified technique model (92 Lowndes techniques + 50 Yes! principles) ──
const TECH = [
  ...LOWNDES.map((t) => ({ key: 'L' + t.n, id: t.id, book: 'lowndes', n: t.n, name: t.name, ref: t.ref.label, sub: 'p. ' + t.page, group: 'P' + t.part, summary: () => L(t.tr, t.en), src: t })),
  ...YES.map((c) => ({ key: 'Y' + c.n, id: c.id, book: 'yes', n: c.n, name: c.title, ref: c.ref.label, sub: L('Bölüm ', 'Ch. ') + c.n, group: c.family, summary: () => L(c.useTr, c.useEn), src: c })),
];
const techBy = (key) => TECH.find((t) => t.key === key);
// Related principles = techniques that Verbum's lab pairs in the same real-life scenario (synthesis, B).
function related(key) {
  const scen = LAB.filter((s) => s.L.map((n) => 'L' + n).concat(s.Y.map((n) => 'Y' + n)).includes(key));
  const cnt = {};
  scen.forEach((s) => s.L.map((n) => 'L' + n).concat(s.Y.map((n) => 'Y' + n)).forEach((k) => { if (k !== key) cnt[k] = (cnt[k] || 0) + 1; }));
  return { scen, rel: Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ t: techBy(k), n })).filter((x) => x.t) };
}
async function masteryMap() {
  const cards = await db.all('cards');
  const m = {};
  cards.forEach((c) => { if (String(c.ref).startsWith('tech:')) m[c.ref.slice(5)] = learnState(c); });
  return m;
}
// Bookmarks are stored as technique keys (L12, Y7) in kv.
const getMarks = async () => new Set(await kvGet('mc:bookmarks', []));
async function toggleMark(key) { const m = await getMarks(); m.has(key) ? m.delete(key) : m.add(key); await kvSet('mc:bookmarks', [...m]); return m.has(key); }
const isPhone = () => matchMedia('(max-width: 599px)').matches;
const stateBadge = (st) => (st ? html`<span class="badge ${st === 'MASTERED' ? 'ok' : st === 'NEEDS_REINFORCEMENT' ? 'warn' : 'plain'}">${L(...STATE_LABEL[st])}</span>` : '');

export async function render(el, params) {
  if (params[0] === 'library') return techLibrary(el, params[1] || '');
  if (params[0] === 'lowndes') return params[1] && /^\d+$/.test(params[1]) ? lesson(el, 'L' + Number(params[1])) : pathView(el, 'lowndes', params[1]);
  if (params[0] === 'yes') return params[1] && /^\d+$/.test(params[1]) ? lesson(el, 'Y' + Number(params[1])) : pathView(el, 'yes', params[1]);
  if (params[0] === 'lab') return params[1] ? labScenario(el, params[1]) : lab(el);
  setContext({ label: 'Masterclass' });
  const books = await listBooks();
  const hasL = books.some((b) => b.tag === 'lowndes'), hasY = books.some((b) => b.tag === 'yes');
  const mm = await masteryMap();
  const ses = (await db.byIndex('sessions', 'kind', 'conversation')).filter((x) => String(x.scenario).startsWith('lab-'));
  const prog = (book) => { const list = TECH.filter((t) => t.book === book); return { all: list.length, inCards: list.filter((t) => mm[t.id]).length, mastered: list.filter((t) => mm[t.id] === 'MASTERED').length }; };
  const pl = prog('lowndes'), py = prog('yes');
  const nextUp = TECH.find((t) => !mm[t.id]) || TECH.find((t) => mm[t.id] !== 'MASTERED');
  const partProg = (p) => { const list = LOWNDES.filter((t) => t.part === p.n); return { d: list.filter((t) => mm[t.id] === 'MASTERED').length, c: list.filter((t) => mm[t.id]).length, n: list.length }; };
  el.innerHTML = String(html`
    <div class="mc-hero"><div><div class="eyebrow">${L('İmza modülü', 'Signature module')}</div><h1 style="margin:6px 0">Masterclass</h1><p class="lede">${L('Kitap bilgisini konuşma becerisine dönüştür: Leil Lowndes’un 92 iletişim tekniği, Yes!’in 50 ikna ilkesi ve ikisini birleştiren 15 gerçek hayat senaryosu.', 'Turn book knowledge into conversational skill: Leil Lowndes’s 92 communication techniques, the 50 persuasion principles of Yes!, and 15 real-life scenarios that combine them.')}</p></div>
      <div class="card"><div class="eyebrow">${L('Sıradaki ders', 'Up next')}</div>${nextUp ? html`<a class="brief-item" href="#/masterclass/${nextUp.book}/${nextUp.n}"><div class="tiny muted">${nextUp.book === 'lowndes' ? 'Lowndes' : 'Yes!'} · ${nextUp.sub}</div><h3 style="margin:2px 0">${nextUp.book === 'lowndes' ? '#' + nextUp.n + ' ' : ''}${nextUp.name}</h3><p class="small ink2 clamp2" style="margin:0">${nextUp.summary()}</p></a>` : ''}
        <div class="grid g2" style="margin-top:10px;gap:10px"><div><div class="small">Lowndes · ${pl.mastered}/${pl.all}</div>${progressBar(pl.mastered / pl.all)}<div class="tiny muted" style="margin-top:4px">${pl.inCards} ${L('kartta', 'in cards')}</div></div><div><div class="small">Yes! · ${py.mastered}/${py.all}</div>${progressBar(py.mastered / py.all)}<div class="tiny muted" style="margin-top:4px">${py.inCards} ${L('kartta', 'in cards')}</div></div></div></div></div>

    <div class="row between" style="margin-bottom:var(--s-4)"><h2 style="margin:0">${L('Öğrenme yolları', 'Learning paths')}</h2><a class="btn" href="#/masterclass/library">${icon('layers')}${L('Birleşik teknik kütüphanesi', 'Unified technique library')} · ${TECH.length}</a></div>
    <div class="grid g3">
      <div class="card"><div class="eyebrow">A · Lowndes</div><h3 style="margin:6px 0 2px">${L('İletişim yolu', 'Communication path')}</h3><p class="tiny muted">${LOWNDES_BOOK.author} · <em>${LOWNDES_BOOK.title}</em></p>
        <div class="path" style="margin-top:8px">${LOWNDES_PARTS.map((p) => { const pp = partProg(p); return html`<a href="#/masterclass/lowndes/part-${p.n}"><span class="node ${pp.d === pp.n ? 'done' : pp.c ? 'part' : ''}">${p.n}</span><span class="small clamp2">${L(p.tr, p.en)}</span><span class="tiny muted">${pp.d}/${pp.n}</span></a>`; })}</div></div>
      <div class="card"><div class="eyebrow">B · Yes!</div><h3 style="margin:6px 0 2px">${L('İkna yolu', 'Persuasion path')}</h3><p class="tiny muted">Goldstein, Martin & Cialdini · <em>Yes!</em></p>
        <div class="path" style="margin-top:8px">${Object.entries(YES_FAMILIES).map(([k, [tr, en]], i) => { const list = YES.filter((c) => c.family === k); if (!list.length) return ''; const d = list.filter((c) => mm[c.id] === 'MASTERED').length, c2 = list.filter((c) => mm[c.id]).length; return html`<a href="#/masterclass/yes/fam-${k}"><span class="node ${d === list.length ? 'done' : c2 ? 'part' : ''}">${i + 1}</span><span class="small clamp2">${L(tr, en)}</span><span class="tiny muted">${d}/${list.length}</span></a>`; })}</div></div>
      <div class="card"><div class="eyebrow">C · ${L('Uygulama', 'Application')}</div><h3 style="margin:6px 0 2px">${L('Senaryo yolu', 'Scenario path')}</h3><p class="tiny muted">${L('İki kitabı gerçek durumlarda birleştir', 'Combine both books in real situations')}</p>
        <div class="path" style="margin-top:8px">${LAB.map((sc, i) => { const done = ses.some((x) => x.scenario === 'lab-' + sc.id); return html`<a href="#/masterclass/lab/${sc.id}"><span class="node ${done ? 'done' : ''}">${i + 1}</span><span class="small clamp2">${L(sc.tr, sc.en)}</span><span class="tiny muted">${sc.L.length + sc.Y.length}</span></a>`; })}</div></div>
    </div>
    <div class="notice" style="margin-top:var(--s-6)">${icon('book')}<div>${L('Teknik adları ve numaraları kitaptaki gibidir; sayfa (Lowndes) ve bölüm (Yes!) referanslıdır. Özetler Verbum’un kendi cümleleridir; kitaptan uzun metin aktarılmaz. Senaryo–teknik eşleşmeleri Verbum’un sentezidir.', 'Technique names and numbers are as printed, with page (Lowndes) and chapter (Yes!) references. Summaries are Verbum’s own words; no long passages are reproduced. Scenario–technique pairings are Verbum’s synthesis.')}
      ${!hasL || !hasY ? html`<div style="margin-top:6px">${L('Pasajları uygulama içinde görmek için kendi kopyanı Kütüphane’ye ekle:', 'To see passages in-app, add your own copy to the Library:')} ${!hasL ? 'How to Talk to Anyone' : ''}${!hasL && !hasY ? ', ' : ''}${!hasY ? 'Yes!' : ''} → <a href="#/library">${L('Kütüphane', 'Library')}</a></div>` : ''}</div></div>`);
}

async function pathView(el, book, anchor) {
  const mm = await masteryMap();
  globalThis.verbumCrumb?.(book === 'lowndes' ? 'Lowndes' : 'Yes!');
  setContext({ label: 'Masterclass · ' + (book === 'lowndes' ? 'Lowndes' : 'Yes!') });
  const item = (t) => html`<a class="card hover" href="#/masterclass/${book}/${t.n}"><div class="row between"><span class="tech-num">${t.n}</span>${stateBadge(mm[t.id])}</div><h4 style="margin-top:6px">${t.name}</h4><div class="tiny muted">${t.sub}</div><p class="small ink2 clamp2" style="margin:6px 0 0">${t.summary()}</p></a>`;
  const list = TECH.filter((t) => t.book === book);
  const groups = book === 'lowndes'
    ? LOWNDES_PARTS.map((p) => ({ id: 'part-' + p.n, title: `${L('Bölüm', 'Part')} ${p.n} · ${L(p.tr, p.en)}`, range: `#${p.from}–${p.to}`, items: list.filter((t) => t.group === 'P' + p.n) }))
    : Object.entries(YES_FAMILIES).map(([k, [tr, en]]) => ({ id: 'fam-' + k, title: L(tr, en), range: '', items: list.filter((t) => t.group === k) })).filter((g) => g.items.length);
  const firstOpen = Math.max(0, groups.findIndex((g) => g.items.some((t) => mm[t.id] !== 'MASTERED')));
  el.innerHTML = String(html`<a class="btn ghost small" href="#/masterclass">${icon('back')}Masterclass</a>
    <div class="hero" style="margin-top:var(--s-4)"><div class="eyebrow">${book === 'lowndes' ? L('A · İletişim yolu', 'A · Communication path') : L('B · İkna yolu', 'B · Persuasion path')}</div>
      <h1>${book === 'lowndes' ? L('Lowndes İletişim Akademisi', 'Lowndes Communication Academy') : L('Yes! İkna Akademisi', 'Yes! Persuasion Academy')}</h1>
      <p class="muted">${book === 'lowndes' ? html`${LOWNDES_BOOK.author}, <em>${LOWNDES_BOOK.title}: ${LOWNDES_BOOK.subtitle}</em>` : html`${YES_BOOK.authors}, <em>${YES_BOOK.title} ${YES_BOOK.subtitle}</em> (${YES_BOOK.publisher}, ${YES_BOOK.year})`}</p>
      <div class="row" style="gap:8px"><button class="btn" id="allCards">${icon('bookmark')}${book === 'lowndes' ? L('92 tekniğin hepsini kartlara ekle', 'Add all 92 techniques to cards') : L('50 ilkenin hepsini kartlara ekle', 'Add all 50 principles to cards')}</button><a class="btn ghost" href="#/gym/play/mixed/${book}">${icon('dumbbell')}${L('Bu yolu sına', 'Test this path')}</a></div>
      ${book === 'yes' ? html`<p class="tiny muted">${L('Aile gruplaması Verbum’un sınıflandırmasıdır (kitapta böyle bir gruplama yok).', 'The family grouping is Verbum’s classification (the book does not group chapters this way).')}</p>` : ''}</div>
    <div class="row" style="gap:6px;margin-bottom:var(--s-4)"><button class="btn sm ghost" id="openAll">${icon('chevdown')}${L('Tümünü aç', 'Expand all')}</button><button class="btn sm ghost" id="closeAll">${icon('chevron')}${L('Tümünü kapat', 'Collapse all')}</button></div>
    ${groups.map((g, gi) => { const done = g.items.filter((t) => mm[t.id] === 'MASTERED').length, inCards = g.items.filter((t) => mm[t.id]).length; const open = !isPhone() || g.id === anchor || (!anchor && gi === firstOpen); return html`<details class="mc-part" id="${g.id}" data-g="${gi}" ${open ? 'open' : ''}><summary><span class="mc-part-t"><strong>${g.title}</strong><span class="tiny muted">${g.range}</span></span><span class="mc-part-p"><span class="tiny muted">${inCards}/${g.items.length} ${L('kartta', 'in cards')} · ${done} ${L('ustalaşıldı', 'mastered')}</span>${progressBar(g.items.length ? done / g.items.length : 0)}</span></summary><div class="grid gauto mc-part-body"></div></details>`; })}`);
  // Parts render their cards only when opened (≈140 cards would otherwise build up front).
  const fill = (d) => { const body = d.querySelector('.mc-part-body'); if (d.open && !body.childElementCount) body.innerHTML = String(html`${groups[Number(d.dataset.g)].items.map(item)}`); };
  el.querySelectorAll('.mc-part').forEach((d) => { fill(d); d.addEventListener('toggle', () => fill(d)); });
  $('#openAll', el).onclick = () => el.querySelectorAll('.mc-part').forEach((d) => (d.open = true));
  $('#closeAll', el).onclick = () => el.querySelectorAll('.mc-part').forEach((d) => (d.open = false));
  $('#allCards', el).onclick = async () => { let n = 0; for (const t of list) { const r = await addCard(book === 'lowndes' ? techCard(t.src) : yesCard(t.src)); if (!r.duplicate) n++; } toast(L(`${n} kart eklendi.`, `${n} cards added.`), 'ok'); document.dispatchEvent(new Event('verbum:cards-changed')); };
  if (anchor) setTimeout(() => el.querySelector('#' + CSS.escape(anchor))?.scrollIntoView(), 60);
}

async function techLibrary(el, filter) {
  const mm = await masteryMap();
  let marks = await getMarks(), sort = sessionStorage.getItem('vmcsort') || 'book', shown = 36;
  setContext({ label: L('Teknik kütüphanesi', 'Technique library') });
  globalThis.verbumCrumb?.(L('Teknik kütüphanesi', 'Technique library'));
  const FILTERS = [['', L('Tümü', 'All')], ['lowndes', 'Lowndes'], ['yes', 'Yes!'], ['cards', L('Kartta', 'In cards')], ['mastered', L('Ustalaşılan', 'Mastered')], ['weak', L('Pekiştirme', 'Reinforce')], ['new', L('Başlanmamış', 'Not started')], ['marked', L('Yer imli', 'Bookmarked')]];
  const SORTS = [['book', L('Kitap sırası', 'Book order')], ['name', L('Ada göre (A–Z)', 'By name (A–Z)')], ['state', L('Önce pekiştirilecekler', 'Needs work first')]];
  const RANK = { NEEDS_REINFORCEMENT: 0, LEARNING: 1, NEW: 2, REVIEWING: 3, MASTERED: 4 };
  el.innerHTML = String(html`<a class="btn ghost small" href="#/masterclass">${icon('back')}Masterclass</a>
    <div class="hero" style="margin-top:var(--s-4)"><h1>${L('Birleşik teknik kütüphanesi', 'Unified technique library')}</h1><p class="lede">${L('92 iletişim tekniği ve 50 ikna ilkesi tek yerde; ustalık durumuna göre filtrele.', '92 communication techniques and 50 persuasion principles in one place; filter by mastery.')}</p></div>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:var(--s-5)"><div class="search-field" style="flex:1;min-width:220px">${icon('search')}<input class="input" id="tq" data-search placeholder="${L('Teknik ara…', 'Search techniques…')}"></div>
      <select class="input" id="tsort" aria-label="${L('Sıralama', 'Sort')}" style="width:auto">${SORTS.map(([k, t]) => html`<option value="${k}" ${sort === k ? 'selected' : ''}>${t}</option>`)}</select>
      <div class="chips">${FILTERS.map(([k, t]) => html`<button class="chip ${filter === k ? 'on' : ''}" data-f="${k}" aria-pressed="${filter === k}">${t}</button>`)}</div></div>
    <div class="tiny muted" id="tcount" style="margin-bottom:8px"></div>
    <div class="grid gauto" id="tl"></div><div id="tmore" style="text-align:center;margin-top:var(--s-4)"></div>`);
  let f = filter;
  const draw = () => {
    const q = foldKey($('#tq', el).value.trim());
    const list = TECH.filter((t) => (!f || (f === 'lowndes' || f === 'yes' ? t.book === f : f === 'cards' ? mm[t.id] : f === 'mastered' ? mm[t.id] === 'MASTERED' : f === 'weak' ? mm[t.id] === 'NEEDS_REINFORCEMENT' : f === 'marked' ? marks.has(t.key) : !mm[t.id])) && (!q || foldKey(t.name + ' ' + t.summary()).includes(q)));
    if (sort === 'name') { const k = (x) => x.name.replace(/^[^\p{L}\p{N}]+/u, ''); list.sort((a, b) => k(a).localeCompare(k(b), state.settings.lang === 'tr' ? 'tr' : 'en', { sensitivity: 'base' })); }
    else if (sort === 'state') list.sort((a, b) => (RANK[mm[a.id]] ?? 2) - (RANK[mm[b.id]] ?? 2));
    $('#tcount', el).textContent = L(`${list.length} sonuç`, `${list.length} results`);
    const vis = list.slice(0, shown);
    $('#tl', el).innerHTML = list.length ? String(html`${vis.map((t) => html`<div class="card hover tech-card"><a class="tech-link" href="#/masterclass/${t.book}/${t.n}"><div class="row between"><span class="eyebrow">${t.book === 'lowndes' ? 'Lowndes #' + t.n : 'Yes! ' + t.n}</span>${stateBadge(mm[t.id])}</div><h4 style="margin-top:6px">${t.name}</h4><p class="small ink2 clamp2" style="margin:4px 0 0">${t.summary()}</p></a><button class="icon-btn sm mark ${marks.has(t.key) ? 'on' : ''}" data-mark="${t.key}" aria-pressed="${marks.has(t.key)}" aria-label="${L('Yer imi', 'Bookmark')}: ${t.name}" title="${L('Yer imi', 'Bookmark')}">${icon('bookmark')}</button></div>`)}`) : String(html`<div class="empty" style="grid-column:1/-1"><p>${f === 'marked' ? L('Henüz yer imi yok. Bir kartın köşesindeki işarete dokun.', 'No bookmarks yet. Tap the marker on a card.') : L('Bu filtreyle eşleşen teknik yok.', 'No technique matches this filter.')}</p></div>`);
    $('#tmore', el).innerHTML = list.length > shown ? String(html`<button class="btn" id="tmoreBtn">${L(`Daha fazla göster (${list.length - shown})`, `Show more (${list.length - shown})`)}</button>`) : '';
    $('#tmoreBtn', el) && ($('#tmoreBtn', el).onclick = () => { shown += 48; draw(); });
    el.querySelectorAll('[data-mark]').forEach((b) => (b.onclick = async () => { const on = await toggleMark(b.dataset.mark); marks = await getMarks(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); if (f === 'marked') draw(); }));
  };
  $('#tq', el).oninput = () => { shown = 36; draw(); };
  $('#tsort', el).onchange = (e) => { sort = e.target.value; sessionStorage.setItem('vmcsort', sort); draw(); };
  el.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { f = b.dataset.f; shown = 36; el.querySelectorAll('[data-f]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); }));
  draw();
}

// Relationship visualisation: technique ↔ scenarios ↔ related techniques (Verbum's synthesis).
function relGraph(t) {
  const { scen, rel } = related(t.key);
  if (!scen.length) return html`<p class="small muted">${L('Bu teknik henüz bir laboratuvar senaryosunda eşleştirilmedi.', 'This technique is not yet paired in a lab scenario.')}</p>`;
  const W = 640, H = 380, cx = W / 2, cy = H / 2;
  const S = scen.slice(0, 5), R = rel.slice(0, 8);
  const sp = S.map((s, i) => ({ s, x: cx + (i - (S.length - 1) / 2) * 118, y: cy - 110 }));
  const rp = R.map((r, i) => { const a = Math.PI * (0.12 + 0.76 * (R.length === 1 ? 0.5 : i / (R.length - 1))); return { r, x: cx - Math.cos(a) * 270, y: cy + 40 + Math.sin(a) * 120 }; });
  const ln = (x1, y1, x2, y2, hl) => `<path class="ln ${hl ? 'hl' : ''}" d="M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}"/>`;
  const keysOf = (s) => s.L.map((n) => 'L' + n).concat(s.Y.map((n) => 'Y' + n));
  const svg = `<svg class="relgraph" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(L('İlişki grafiği', 'Relationship graph'))}">
    ${sp.map((p) => ln(cx, cy, p.x, p.y, true)).join('')}
    ${rp.map((q) => sp.filter((p) => keysOf(p.s).includes(q.r.t.key)).map((p) => ln(p.x, p.y, q.x, q.y, false)).join('')).join('')}
    <g class="on"><circle class="dot" cx="${cx}" cy="${cy}" r="9"/><text x="${cx}" y="${cy + 26}" text-anchor="middle">${esc(t.name.length > 30 ? t.name.slice(0, 29) + '…' : t.name)}</text></g>
    ${sp.map((p) => `<a href="#/masterclass/lab/${p.s.id}"><g><rect class="hit" x="${p.x - 58}" y="${p.y - 30}" width="116" height="60"/><rect x="${p.x - 54}" y="${p.y - 15}" width="108" height="30" rx="15" style="fill:var(--surface-2);stroke:var(--accent-line)"/><text x="${p.x}" y="${p.y + 4}" text-anchor="middle">${esc(L(p.s.tr, p.s.en).slice(0, 18) + (L(p.s.tr, p.s.en).length > 18 ? '…' : ''))}</text></g></a>`).join('')}
    ${rp.map((q) => `<a href="#/masterclass/${q.r.t.book}/${q.r.t.n}"><g><rect class="hit" x="${q.x - 50}" y="${q.y - 22}" width="100" height="60"/><circle class="dot" cx="${q.x}" cy="${q.y}" r="6"/><text x="${q.x}" y="${q.y + 20}" text-anchor="middle">${esc((q.r.t.book === 'lowndes' ? '#' + q.r.t.n + ' ' : 'Y' + q.r.t.n + ' ') + (q.r.t.name.length > 22 ? q.r.t.name.slice(0, 21) + '…' : q.r.t.name))}</text></g></a>`).join('')}
  </svg>`;
  const why = (k) => scen.filter((s) => keysOf(s).includes(k)).map((s) => L(s.tr, s.en));
  const listView = html`<ul class="rel-list">${rel.slice(0, 12).map((x) => html`<li><a href="#/masterclass/${x.t.book}/${x.t.n}"><strong>${x.t.book === 'lowndes' ? '#' + x.t.n : 'Yes! ' + x.t.n}</strong> ${x.t.name}</a><div class="tiny muted">${L('Birlikte geçtiği senaryolar', 'Paired in scenarios')}: ${why(x.t.key).join(' · ')}</div></li>`)}</ul>`;
  return html`<div class="seg rel-mode" role="radiogroup" aria-label="${L('Görünüm', 'View')}" style="margin-bottom:10px"><button role="radio" data-rm="list">${icon('rows')}${L('Liste', 'List')}</button><button role="radio" data-rm="graph">${icon('tree')}${L('Grafik', 'Graph')}</button></div>
    <div class="rel-graph">${raw(svg)}</div><div class="rel-listbox">${listView}</div>`;
}

async function lesson(el, key) {
  const t = techBy(key); if (!t) return pathView(el, key[0] === 'L' ? 'lowndes' : 'yes');
  const isL = t.book === 'lowndes', src = t.src;
  const list = TECH.filter((x) => x.book === t.book), i = list.indexOf(t), prev = list[i - 1], next = list[i + 1];
  const card = (await db.all('cards')).find((c) => c.ref === 'tech:' + t.id);
  const st = card ? learnState(card) : null;
  const part = isL ? LOWNDES_PARTS.find((p) => p.n === src.part) : null;
  globalThis.verbumCrumb?.((isL ? '#' + t.n + ' ' : '') + t.name);
  const ground = isL ? `Technique: Lowndes #${t.n} "${t.name}" (p. ${src.page}). Verbum's summary of the book: ${src.en}` : `Yes! chapter ${t.n}: "${t.name}". Finding as reported by the book: ${src.findingEn} Application: ${src.useEn} ${src.caveatEn ? 'Book-stated limit: ' + src.caveatEn : ''}`;
  setContext({ label: 'Masterclass · ' + t.name, lesson: (isL ? 'Lowndes #' + t.n + ' ' : 'Yes! ' + t.n + ' ') + t.name, lessonText: ground, title: t.name });
  const SECTIONS = [['technique', L('Teknik', 'Technique')], ['purpose', L('Amaç', 'Purpose')], ['mechanism', L('Mekanizma', 'Mechanism')], ['example', L('Örnek', 'Example')], ['when', L('Ne zaman uygun', 'When appropriate')], ['limits', L('Sınırlar', 'Limitations')], ['practice', L('Pratik', 'Practice')], ['related', L('İlişkili ilkeler', 'Related principles')]];
  const aiBtn = (k, label) => html`<button class="btn sm" data-ai="${k}">${icon('spark')}${label}</button><div class="ai-slot" id="ai-${k}" style="margin-top:10px"></div>`;
  el.innerHTML = String(html`<div class="row between"><a class="btn ghost small" href="#/masterclass/${t.book}">${icon('back')}${isL ? 'Lowndes' : 'Yes!'}</a><div class="row" style="gap:6px">${prev ? html`<a class="btn small" href="#/masterclass/${t.book}/${prev.n}">← ${prev.n}</a>` : ''}${next ? html`<a class="btn small" href="#/masterclass/${t.book}/${next.n}">${next.n} →</a>` : ''}</div></div>
    <div class="hero" style="margin:var(--s-5) 0 var(--s-8)"><div class="eyebrow">${isL ? html`${L('Bölüm', 'Part')} ${part.n} · ${L(part.tr, part.en)}` : L(...YES_FAMILIES[src.family])}</div>
      <div class="row" style="align-items:baseline;gap:14px;margin-top:6px"><span class="tech-num">${isL ? '#' : ''}${t.n}</span><h1 style="margin:0">${t.name}</h1></div>
      <div class="row" style="gap:8px;margin-top:8px"><span class="small muted">${t.ref}</span>${stateBadge(st)}<button class="icon-btn sm mark" id="lessonMark" aria-pressed="false" aria-label="${L('Yer imi', 'Bookmark')}" title="${L('Yer imi', 'Bookmark')}">${icon('bookmark')}</button></div></div>
    <div class="lesson"><nav class="lesson-toc" aria-label="${L('Ders bölümleri', 'Lesson sections')}">${SECTIONS.map(([k, n], j) => html`<a href="#ls-${k}" data-toc="${k}" class="${j === 0 ? 'on' : ''}">${n}</a>`)}<a href="#ls-source">${L('Kitabındaki pasaj', 'Passage in your book')}</a></nav>
    <div>
      <section id="ls-technique"><div class="eyebrow">${L('Teknik', 'Technique')} ${srcBadge('B', L('Kitaptan özet, Verbum’un kelimeleriyle', 'Summary of the book in Verbum’s words'))}</div><p class="def">${isL ? L(src.tr, src.en) : L(src.useTr, src.useEn)}</p><p class="small muted">${isL ? L(src.en, src.tr) : L(src.useEn, src.useTr)}</p></section>
      <section id="ls-purpose"><div class="eyebrow">${L('Amaç', 'Purpose')}</div>${isL ? html`<p class="small ink2">${L('Kitap bu tekniği şu bölümün parçası olarak sunar: ', 'The book presents this technique as part of: ')}<strong>${L(part.tr, part.en)}</strong>.</p>${aiBtn('purpose', L('Amacını ve hangi sorunu çözdüğünü açıkla', 'Explain its purpose and the problem it solves'))}` : html`<p class="small ink2">${L('Verbum bu ilkeyi şu aile altında sınıflandırır: ', 'Verbum classifies this principle under: ')}<strong>${L(...YES_FAMILIES[src.family])}</strong> <span class="tiny muted">${L('(Verbum sınıflandırması, kitapta yok)', '(Verbum’s classification, not in the book)')}</span>.</p>${aiBtn('purpose', L('Amacını ve hangi sorunu çözdüğünü açıkla', 'Explain its purpose and the problem it solves'))}`}</section>
      <section id="ls-mechanism"><div class="eyebrow">${L('Mekanizma', 'Mechanism')}</div>${!isL ? html`<div class="small muted" style="margin-bottom:6px">${L('Kitabın aktardığı bulgu', 'Evidence as presented by the book')} ${srcBadge('A', L('Rakamlar kitapta yazdığı gibi; anlatım Verbum’un', 'Figures as printed; wording is Verbum’s'))}</div><p class="serif">${L(src.findingTr, src.findingEn)}</p>` : ''}${aiBtn('mech', L('Psikolojik mekanizmayı açıkla (AI, ayrı etiketli)', 'Explain the psychological mechanism (AI, labelled)'))}</section>
      <section id="ls-example"><div class="eyebrow">${L('Örnek', 'Example')}</div><p class="small muted">${L('Kitabın kendi örneği aşağıdaki pasajda (kendi kopyanda). Ek örnekler AI tarafından üretilir ve öyle etiketlenir.', 'The book’s own example is in the passage below (your copy). Extra examples are AI-generated and labelled.')}</p>${aiBtn('examples', L('Gerçekçi örnekler (TR iş / sosyal / online)', 'Realistic examples (TR business / social / online)'))}</section>
      <section id="ls-when"><div class="eyebrow">${L('Ne zaman uygun', 'When appropriate')}</div>${aiBtn('when', L('Uygun ve uygunsuz bağlamlar', 'Appropriate and inappropriate contexts'))}</section>
      <section id="ls-limits"><div class="eyebrow">${L('Sınırlar', 'Limitations')}</div>${!isL && src.caveatTr ? html`<div class="small muted" style="margin-bottom:6px">${L('Kitabın belirttiği sınır', 'Limit stated by the book')} ${srcBadge('A')}</div><p class="serif">${L(src.caveatTr, src.caveatEn)}</p>` : ''}${aiBtn('limits', L('Riskler, etik ve sık hatalar', 'Risks, ethics and common mistakes'))}</section>
      <section id="ls-practice"><div class="eyebrow">${L('Pratik', 'Practice')}</div>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn ${card ? '' : 'primary'}" id="card" ${card ? 'disabled' : ''}>${icon(card ? 'check' : 'bookmark')}${card ? L('Kartlarında', 'In your cards') : L('Kart yap', 'Make a card')}</button><button class="btn" data-ai="assign">${L('Haftalık uygulama görevi', 'Weekly practice assignment')}</button><button class="btn" data-ai="assess">${L('Ustalık testi', 'Mastery assessment')}</button><button class="btn primary" id="rp">${icon('chat')}${L('Sürükleyici senaryo', 'Immersive scenario')}</button></div>
        <div class="ai-slot" id="ai-assign" style="margin-top:10px"></div><div class="ai-slot" id="ai-assess" style="margin-top:10px"></div><div id="rpBox" style="margin-top:12px"></div></section>
      <section id="ls-related"><div class="eyebrow">${L('İlişkili ilkeler', 'Related principles')} ${srcBadge('B', L('Verbum’un senaryo eşleştirmelerinden', 'From Verbum’s scenario pairings'))}</div>${relGraph(t)}</section>
      <section id="ls-source"><div class="eyebrow">${L('Kitabındaki pasaj', 'Passage in your book')}</div><div id="pass"></div></section>
    </div></div>`);
  passageBox($('#pass', el), t.book, t.n);
  const relMode = (m) => { const g = el.querySelector('.rel-graph'), lb = el.querySelector('.rel-listbox'); if (!g) return; g.hidden = m !== 'graph'; lb.hidden = m !== 'list'; el.querySelectorAll('[data-rm]').forEach((b) => { b.classList.toggle('on', b.dataset.rm === m); b.setAttribute('aria-checked', String(b.dataset.rm === m)); }); };
  el.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => relMode(b.dataset.rm)));
  relMode(isPhone() ? 'list' : 'graph');
  const markBtn = $('#lessonMark', el); const marksNow = await getMarks();
  if (markBtn) { const set = (on) => { markBtn.classList.toggle('on', on); markBtn.setAttribute('aria-pressed', String(on)); }; set(marksNow.has(t.key)); markBtn.onclick = async () => set(await toggleMark(t.key)); }
  $('#card', el).onclick = async () => { await addCard(isL ? techCard(src) : yesCard(src)); toast(L('Kart eklendi.', 'Card added.'), 'ok'); document.dispatchEvent(new Event('verbum:cards-changed')); globalThis.verbumRefresh(); };
  const sys = isL ? 'You are VERBUM\'s communication coach. The user studies Leil Lowndes, How to Talk to Anyone. Base everything on the GROUND summary. Clearly label anything beyond it as your own reasoning, and never attribute new claims, studies or quotes to Lowndes. Where a technique could feel manipulative or culturally off (including in Turkey), say so.'
    : 'You are VERBUM\'s Persuasion Coach. The user studies Yes! by Goldstein, Martin & Cialdini. GROUND is what the book says. Anything beyond GROUND must be clearly separated under a heading like "Kitabın dışında / Beyond the book", with honest notes on replication or context-dependence where you know of it, and uncertainty where you do not. Never invent studies or numbers.';
  const tasks = {
    purpose: 'In 80–120 words: what this technique is for, which conversational problem it solves, and what success looks like. Label as your synthesis of GROUND.',
    mech: 'Explain the psychological mechanism that plausibly makes it work (label as your reasoning; separate from what the book says).',
    examples: 'Give 3 realistic examples (one Turkish business setting, one social setting, one phone/online) of applying it well, and one of overdoing it. Label as your own.',
    when: 'List when it is appropriate and when it is not (culture, hierarchy, relationship stage, medium), as two short lists.',
    limits: 'Discuss limitations, ethical risks (when it becomes manipulation), and the 5 most common mistakes with fixes.',
    assign: 'Design a one-week real-life practice assignment with a daily micro-task and a reflection question.',
    assess: 'Write a 5-question mastery assessment: 3 scenario judgments (which response best applies the technique, with options) and 2 open questions. Answer key at the end.',
  };
  el.querySelectorAll('[data-ai]').forEach((b) => (b.onclick = () => runAI($('#ai-' + b.dataset.ai, el), { system: sys, prompt: `GROUND: ${ground}\n\n${tasks[b.dataset.ai]}`, feature: 'masterclass' })));
  $('#rp', el).onclick = () => {
    const sc = isL ? { id: 'tech-' + t.n, tr: t.name, en: t.name, bgTr: `“${t.name}” tekniğini doğal biçimde uygulayabileceğin bir durum: bir iş etkinliğinde yeni biriyle sohbet.`, bgEn: `A situation where you can naturally apply “${t.name}”: talking with someone new at a business event.`, goalTr: `#${t.n} ${t.name} tekniğini fark ettirmeden uygulamak.`, goalEn: `Apply technique #${t.n} ${t.name} without it being noticeable.`, who: { tr: 'Bir finans konferansında tanıştığın, meraklı ama mesafeli bir yönetici.', en: 'A curious but guarded executive at a finance conference.' }, level: 2 }
      : { id: 'yes-' + t.n, tr: t.name, en: t.name, bgTr: 'Bir müşteriye ya da meslektaşa bir öneri sunuyorsun; bu bölümdeki ilkeyi uygulama fırsatın var.', bgEn: 'You are pitching a proposal to a client or colleague and can apply this chapter’s principle.', goalTr: src.useTr, goalEn: src.useEn, who: { tr: 'Kararsız ama açık fikirli bir karar verici.', en: 'An undecided but open-minded decision-maker.' }, level: 2 };
    immersive(el, sc, { grounding: ground, back: `#/masterclass/${t.book}/${t.n}` });
  };
  const toc = el.querySelectorAll('[data-toc]');
  const io = new IntersectionObserver((ents) => ents.forEach((e) => { if (e.isIntersecting) toc.forEach((a) => a.classList.toggle('on', a.dataset.toc === e.target.id.slice(3))); }), { rootMargin: '-30% 0px -60% 0px' });
  el.querySelectorAll('.lesson section').forEach((s) => io.observe(s));
  el.querySelectorAll('.lesson-toc a').forEach((a) => (a.onclick = (e) => { e.preventDefault(); el.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: state.settings.motion === 'off' ? 'auto' : 'smooth' }); }));
  setActions({ next: () => next && (location.hash = `#/masterclass/${t.book}/${next.n}`), save: () => !card && $('#card', el).click() });
}

// Immersive scenario mode: chrome hidden, the conversation fills the screen.
function immersive(el, sc, { grounding, strategy = '', modeId = 'professional', back, onDone }) {
  document.body.classList.add('focus-mode');
  el.innerHTML = String(html`<div class="immersive"><div class="scene-head"><div><div class="eyebrow">${L('Sürükleyici senaryo', 'Immersive scenario')}</div><h2 style="margin:4px 0">${L(sc.tr, sc.en)}</h2><p class="small ink2" style="margin:0">${L(sc.who.tr, sc.who.en)}</p></div><button class="btn ghost sm" id="exitImm">${icon('x')}${L('Çık', 'Exit')} <kbd>Esc</kbd></button></div><div id="rpBox"></div></div>`);
  roleplay($('#rpBox', el), { scenario: sc, modeId, strategy, grounding, onDone });
  // The scenario lives on the lesson's own route, so leaving it re-renders that route.
  const exit = () => { document.body.classList.remove('focus-mode'); if (location.hash === back) globalThis.verbumRefresh(); else location.hash = back; };
  $('#exitImm', el).onclick = exit;
  setActions({ back: exit });
  setTimeout(() => $('#msg', el)?.focus(), 60);
}

const techCard = (t) => ({ kind: 'technique', ref: 'tech:' + t.id, deck: 'Lowndes', front: `Lowndes #${t.n} — ${t.name}`, back: `${L(t.tr, t.en)}\n— ${t.ref.label}`, extra: { book: 'lowndes', n: t.n } });
const yesCard = (c) => ({ kind: 'principle', ref: 'tech:' + c.id, deck: 'Yes!', front: `Yes! ${c.n} — ${c.title}`, back: `${L(c.useTr, c.useEn)}\n${L(c.findingTr, c.findingEn)}\n— ${c.ref.label}`, extra: { book: 'yes', n: c.n } });

async function passageBox(box, tag, n) {
  box.innerHTML = String(spinner());
  const r = await findPassage(tag, 'tech', n);
  if (!r) { box.innerHTML = String(html`<p class="small muted">${L('Kitabın kendi kopyan Kütüphane’de değil. Eklediğinde pasaj burada, sayfa numarasıyla görünür.', 'Your copy of the book is not in the Library. Once added, the passage appears here with its page number.')} <a href="#/library">${L('Kitap ekle', 'Add book')}</a></p>`); return; }
  if (!r.chunks.length) { box.innerHTML = String(html`<p class="small muted">${L('Pasaj kopyanda otomatik bulunamadı.', 'The passage could not be located automatically in your copy.')}</p>`); return; }
  box.innerHTML = String(html`<div class="tiny muted">${r.book.title}${r.chunks[0].page != null ? ' · p. ' + r.chunks[0].page : ''} · ${L('senin kopyan, yalnızca bu cihazda', 'your copy, on this device only')}</div><div class="src-panel" style="margin-top:6px">${r.chunks.map((c) => c.text).join('\n\n')}</div>`);
}

function lab(el) {
  el.innerHTML = String(html`<a class="btn ghost small" href="#/masterclass">${icon('back')}Lowndes × Yes!</a>
    <div class="hero"><h1>${L('Birleşik Uygulama Laboratuvarı', 'Combined Application Lab')}</h1><p class="lede">${L('Her senaryo için kitaplardan ilgili teknikler önerilir; stratejini seçersin, karakter senin sözlerine göre tepki verir, sonra hangi teknikleri gerçekten uyguladığın değerlendirilir.', 'Each scenario suggests relevant techniques from the books; you choose a strategy, the character reacts to your words, then the evaluation shows which techniques you actually applied.')}</p>
    <p class="tiny muted">${L('Senaryo–teknik eşleştirmeleri Verbum’un sentezidir (B) ve yalnızca kitaplardan çıkarılan teknikleri kullanır.', 'Scenario–technique pairings are Verbum’s synthesis (B) and use only techniques extracted from the books.')}</p></div>
    <div class="grid gauto">${LAB.map((s, i) => html`<a class="card hover" href="#/masterclass/lab/${s.id}" style="text-decoration:none;color:inherit"><div class="caps">${i + 1}</div><h3 style="margin-top:4px">${L(s.tr, s.en)}</h3><div class="tiny muted">${s.L.length} Lowndes · ${s.Y.length} Yes!</div></a>`)}</div>`);
}

function labScenario(el, id) {
  const s = LAB.find((x) => x.id === id); if (!s) return lab(el);
  const techs = [...s.L.map((n) => ({ key: 'L' + n, label: `Lowndes #${n} — ${LOWNDES[n - 1].name}`, text: L(LOWNDES[n - 1].tr, LOWNDES[n - 1].en), ground: `Lowndes #${n} "${LOWNDES[n - 1].name}" (p. ${LOWNDES[n - 1].page}): ${LOWNDES[n - 1].en}` })),
    ...s.Y.map((n) => ({ key: 'Y' + n, label: `Yes! ${n} — ${YES[n - 1].title}`, text: L(YES[n - 1].useTr, YES[n - 1].useEn), ground: `Yes! ch. ${n} "${YES[n - 1].title}": ${YES[n - 1].useEn}` }))];
  el.innerHTML = String(html`<a class="btn ghost small" href="#/masterclass/lab">${icon('back')}${L('Laboratuvar', 'Lab')}</a>
    <div class="hero"><h1>${L(s.tr, s.en)}</h1></div>
    <div class="step done"><span class="n">1</span><div><strong>${L('Durum ve hedef', 'Situation & objective')}</strong><p class="small ink2" style="margin:4px 0 0">${L('Karşındaki:', 'Interlocutor:')} ${L(s.who.tr, s.who.en)}</p></div></div>
    <div class="step done"><span class="n">2</span><div style="flex:1"><strong>${L('Kaynaklı teknikler — kullanmak istediklerini seç (adım 3)', 'Source-grounded techniques — pick the ones you will use (step 3)')}</strong>
      <div class="stack" style="margin-top:8px">${techs.map((t) => html`<label class="list-row" style="cursor:pointer"><input type="checkbox" data-k="${t.key}"><div class="grow"><div class="small"><strong>${t.label}</strong></div><div class="small ink2">${t.text}</div></div><a class="btn ghost small" href="#/masterclass/${t.key[0] === 'L' ? 'lowndes' : 'yes'}/${t.key.slice(1)}" target="_self">${L('Aç', 'Open')}</a></label>`)}</div></div></div>
    <div class="step"><span class="n">4</span><div style="flex:1"><strong>${L('Mod seç ve konuşmayı başlat (adım 4–5)', 'Choose a mode and start (steps 4–5)')}</strong>
      <div class="row" style="margin-top:8px"><select class="input" id="mode" style="width:auto">${MODES.map((m) => html`<option value="${m[0]}" ${m[0] === 'professional' ? 'selected' : ''}>${L(m[1], m[2])}</option>`)}<option value="full">${L('Tam senaryo simülasyonu', 'Full scenario simulation')}</option></select><button class="btn primary" id="go">${icon('chat')}${L('Başlat', 'Start')}</button></div>
      <p class="tiny muted" style="margin-top:6px">${L('Adım 6–10: konuşma bitince açıklık, uygunluk, dinleme ve ikna değerlendirilir; uyguladığın teknikler kaynaklarıyla gösterilir, alternatifler ve takip alıştırması önerilir, seçtiğin teknikler tekrar planına eklenir.', 'Steps 6–10: after the conversation you get scores for clarity, appropriateness, listening and persuasion; applied techniques are shown with sources, alternatives and a follow-up exercise are suggested, and your chosen techniques are scheduled for review.')}</p></div></div>
    <div id="rpBox" style="margin-top:14px"></div>`);
  $('#go', el).onclick = () => {
    const picked = [...el.querySelectorAll('[data-k]')].filter((x) => x.checked).map((x) => techs.find((t) => t.key === x.dataset.k));
    const modeId = $('#mode', el).value === 'full' ? 'improv' : $('#mode', el).value;
    const sc = { id: 'lab-' + s.id, tr: s.tr, en: s.en, bgTr: s.tr + '. ' + s.who.tr, bgEn: s.en + '. ' + s.who.en, goalTr: s.tr, goalEn: s.en, who: s.who, level: 3 };
    immersive(el, sc, { modeId, back: '#/masterclass/lab/' + s.id, strategy: picked.map((p) => p.label).join('; '), grounding: techs.map((t) => t.ground).join('\n'), onDone: async () => {
      for (const p of picked) { const n = Number(p.key.slice(1)); await addCard(p.key[0] === 'L' ? techCard(LOWNDES[n - 1]) : yesCard(YES[n - 1])); }
      if (picked.length) { toast(L('Seçtiğin teknikler tekrar planına eklendi.', 'Your chosen techniques were scheduled for review.'), 'ok'); document.dispatchEvent(new Event('verbum:cards-changed')); }
    } });
  };
}
