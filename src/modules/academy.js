import { html, raw, $, shuffle } from '../core/util.js';
import { L, state, toast, setContext } from '../core/state.js';
import { icon, spinner, progressBar, srcBadge } from '../ui/components.js';
import { COURSES, listFor, TR_LISTS } from '../data/wordlists.js';
import { lookup, summarize } from '../lexicon/lookup.js';
import { entryView, bindEntry, runAI, saveWord, anatomyView } from './shared.js';
import { dailyPlan } from './today.js';
import { db, kvGet, kvSet } from '../core/db.js';
import { lower } from '../core/turkish.js';
import { langName } from '../lexicon/langcodes.js';
import { learnState, STATE_LABEL } from '../srs/srs.js';

// Course descriptions (Verbum's own editorial copy) and the category each list belongs to. The lists are
// not graded by difficulty, so the filter is by category, not by level.
const COURSE_INFO = {
  edebi: [['Şiir ve edebiyatın imge dili: duygu, doğa, zaman.', 'The imagery of poetry and literature: feeling, nature, time.'], 'literary'],
  dusunce: [['Kavramları kesin ifade etmek için düşünce ve felsefe terimleri.', 'Terms for stating ideas precisely in thought and philosophy.'], 'intellectual'],
  diplomatik: [['Resmî yazışma ve ölçülü konuşmanın kelimeleri.', 'Words of formal correspondence and measured speech.'], 'professional'],
  karakter: [['İnsan karakterini ve iç dünyayı ince ayrımlarla anlatmak.', 'Describing character and inner life with fine distinctions.'], 'literary'],
  sohbet: [['Zarif ve doğal sohbet ifadeleri.', 'Elegant, natural conversational expressions.'], 'conversation'],
  bati: [['Batılılaşma döneminin salon ve gündelik hayat kelimeleri.', 'Salon and daily-life words of the Westernisation era.'], 'historical'],
  osmanli: [['Osmanlı dönemi kelimeleri: idari, edebî ve saray dili.', 'Ottoman-era words: administrative, literary and courtly.'], 'historical'],
  precision: [['Daha kesin fiiller: genel fiilin yerine tam olanı.', 'Precise verbs: the exact one instead of the generic.'], 'professional'],
  intellectual: [['Tartışma ve yazıda kullanılan entelektüel İngilizce.', 'Intellectual English for debate and writing.'], 'intellectual'],
  literary: [['Edebî İngilizcenin seçkin kelimeleri.', 'Choice words of literary English.'], 'literary'],
  diplomatic: [['Diplomatik ve kurumsal İngilizce.', 'Diplomatic and institutional English.'], 'professional'],
  psychology: [['İnsan doğasını ve davranışı anlatan kelimeler.', 'Words for human nature and behaviour.'], 'intellectual'],
  finance: [['Ekonomi ve finans dilinin temel terimleri.', 'Core terms of economics and finance.'], 'professional'],
  rhetoric: [['Retoriğin teknik terimleri.', 'The technical vocabulary of rhetoric.'], 'intellectual'],
  fransiz: [['Gündelik Türkçeye Fransızcadan geçtiği bilinen kelimeler; her kelimenin kökeni kaynaktan denetlenir.', 'Everyday Turkish words known as French loans; each origin is checked against the source.'], 'historical'],
  academic: [['Makale, rapor ve akademik tartışmanın temel kelimeleri.', 'Core vocabulary of papers, reports and academic debate.'], 'intellectual'],
};
const CATS = () => [['all', L('Tümü', 'All')], ['literary', L('Edebî', 'Literary')], ['professional', L('Profesyonel', 'Professional')], ['intellectual', L('Entelektüel', 'Intellectual')], ['conversation', L('Sohbet', 'Conversation')], ['historical', L('Tarihî', 'Historical')]];
let catFilter = 'all';

// Active vocabulary ladder — transparent rules, computed only from data recorded on this device:
//   Encountered  : looked up in the dictionary or saved as a card
//   Recognised   : at least one successful (Hard/Good/Easy) review
//   Recalled     : at least one successful review in the production direction (definition → word)
//   Used         : you wrote a sentence with it and asked for an evaluation
//   Multi-context: used in sentences on two or more different occasions
// The ladder needs the whole review log; cache it against the record counts so repeat visits
// don't rescan tens of thousands of reviews.
let ladderMemo = null;
export async function vocabLadder() {
  const sig = (await Promise.all(['cards', 'revlog', 'lex', 'sessions'].map((s) => db.count(s)))).join(':');
  if (ladderMemo?.sig === sig) return ladderMemo.counts;
  const counts = await computeLadder();
  ladderMemo = { sig, counts };
  return counts;
}
async function computeLadder() {
  await backfillRecall();
  const [cards, lex, uses] = await Promise.all([db.all('cards'), db.all('lex'), db.byIndex('sessions', 'kind', 'usage')]);
  const words = new Map();
  const key = (w, l) => (l || 'tr') + ':' + lower(w, l || 'tr');
  lex.forEach((e) => words.set(key(e.word, e.lang), { lvl: 1 }));
  cards.filter((c) => c.kind === 'word').forEach((c) => { const k = key(c.front, c.lang); const w = words.get(k) || { lvl: 1 }; if (c.recall?.ok) w.lvl = Math.max(w.lvl, c.recall.prod ? 3 : 2); words.set(k, w); });
  const useCount = new Map(); uses.forEach((u) => useCount.set(key(u.word, u.lang), (useCount.get(key(u.word, u.lang)) || 0) + 1));
  useCount.forEach((n, k) => { const w = words.get(k) || { lvl: 1 }; w.lvl = Math.max(w.lvl, n >= 2 ? 5 : 4); words.set(k, w); });
  const counts = [0, 0, 0, 0, 0]; words.forEach((w) => { for (let i = 0; i < w.lvl; i++) counts[i]++; });
  return counts; // counts[i] = words at level ≥ i+1
}
// One-time, additive migration: derive card.recall from the existing review log (v0.3 data).
// FSRS fields and the review log are not touched.
export async function backfillRecall() {
  if (await kvGet('migr:recall-v1', false)) return;
  const [cards, rev] = await Promise.all([db.all('cards'), db.all('revlog')]);
  const byCard = new Map(cards.filter((c) => c.kind === 'word').map((c) => [c.id, c])), changed = new Set();
  rev.forEach((r) => { const c = byCard.get(r.card); if (!c || r.rating < 2) return; const prod = r.dir === 'production'; if (!c.recall?.ok || (prod && !c.recall.prod)) { c.recall = { ok: 1, ...(c.recall?.prod || prod ? { prod: 1 } : {}) }; changed.add(c); } });
  await db.putAtomic([...[...changed].map((c) => ['cards', c]), ['kv', { k: 'migr:recall-v1', v: { at: new Date().toISOString(), cards: changed.size } }]]);
}
export async function recordUsage(word, lang, context = '') {
  await db.put('sessions', { id: 'use_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: 'usage', word, lang, context, at: new Date().toISOString() });
}
const LADDER = () => [[L('Karşılaşılan', 'Encountered'), L('Sözlükte bakıldı ya da karta eklendi', 'Looked up or saved as a card')], [L('Tanınan', 'Recognised'), L('En az bir başarılı tekrar', 'At least one successful review')], [L('Hatırlanan', 'Recalled'), L('Tanımdan kelimeyi bulduğun başarılı tekrar', 'A successful definition → word review')], [L('Kullanılan', 'Used'), L('Bir cümlede kullanıp değerlendirttin', 'You wrote a sentence and had it evaluated')], [L('Çok bağlamlı', 'Multi-context'), L('En az iki ayrı cümlede kullanıldı', 'Used in at least two separate sentences')]];

// 04 · VOCABULARY ACADEMY — courses, lesson flow (source entry → context → recall → card), set quiz,
// and the historical-language academy with Modern ⇄ Historical Turkish tools.
export async function render(el, params) {
  if (params[0] === 'daily') return dailySet(el, params[1]);
  if (params[0] === 'course') return course(el, params[1]);
  if (params[0] === 'historical') return historical(el);
  const cards = await db.all('cards');
  const wc = cards.filter((c) => c.kind === 'word');
  const known = new Set(wc.map((c) => c.front.toLowerCase()));
  const ladderP = vocabLadder();
  const drawCourses = () => html`${COURSES.filter((c) => catFilter === 'all' || COURSE_INFO[c.list]?.[1] === catFilter).map((c) => { const l = listFor(c); const k = l.words.filter((w) => known.has(w.toLowerCase())).length; return html`
      <a class="card hover course-card" href="#/academy/course/${c.id}"><div class="row between"><span class="chip">${c.lang === 'tr' ? 'Türkçe' : 'English'}</span><span class="tiny muted">${k}/${l.words.length}</span></div>
      <h3 style="margin-top:10px">${L(l.tr, l.en)}</h3><div class="small ink2 clamp2">${COURSE_INFO[c.list] ? L(...COURSE_INFO[c.list][0]) : ''}</div><div style="margin-top:10px">${raw(String(progressBar(k / l.words.length)))}</div></a>`; })}`;
  el.innerHTML = String(html`
    <div class="hero"><h1>${L('Kelime Akademisi', 'Vocabulary Academy')}</h1>
    <p class="lede">${L('Amaç nadir kelime biriktirmek değil, doğru kelimeyi doğru yerde kullanmak. Her ders: kaynaklı tanım → bağlam → yakın kelimeler → kendi cümlen → hatırlama → kart.', 'The goal is not hoarding rare words but using the right word in the right place. Every lesson: sourced definition → context → near words → your sentence → recall → card.')}</p></div>
    <div class="grid g2">
      <a class="card feature hover" href="#/academy/daily"><div class="caps">${L('Günlük', 'Daily')}</div><h2 style="margin-top:6px">${L('Günün 10+10 kelimesi', 'Today’s 10+10 words')}</h2><p class="ink2">${L('Her gün 10 Türkçe + 10 İngilizce yeni kelime; bildiğin kelimeler atlanır.', '10 new Turkish + 10 new English words a day; words you already know are skipped.')}</p></a>
      <a class="card feature hover" href="#/academy/historical"><div class="caps">${L('Tarihî dil', 'Historical language')}</div><h2 style="margin-top:6px">${L('Osmanlı Türkçesi Akademisi', 'Ottoman Turkish Academy')}</h2><p class="ink2">${L('Osmanlı dönemi kelimeleri, Modern ⇄ Tarihî dönüştürücüler ve alıştırmalar.', 'Ottoman-era vocabulary, Modern ⇄ Historical converters and exercises.')}</p></a>
    </div>
    <div class="section-title"><h2>${L('Aktif kelime dağarcığın', 'Your active vocabulary')}</h2></div>
    <div class="ladder">${LADDER().map(([n, d], i) => html`<div class="ladder-step"><div class="v" data-lv="${i}">…</div><div class="n">${n}</div><div class="d">${d}</div></div>`)}</div>
    <details class="acc" style="border:0"><summary class="small">${L('Bu basamaklar nasıl hesaplanıyor?', 'How are these levels calculated?')}</summary><div class="acc-body small ink2">${L('Yalnızca bu cihazdaki kayıtlarından: sözlük önbelleği, kartlar, tekrar geçmişi ve değerlendirdiğin cümleler. Bir kelimeyi bir kez görmek onu “bildiğin” anlamına gelmez; her basamak bir öncekinin üstündedir. Üretim yönlü tekrarlar v0.4 ile kaydedilmeye başladı, bu yüzden eski tekrarlar “Tanınan” olarak sayılır.', 'Only from records on this device: dictionary cache, cards, review history and sentences you had evaluated. Seeing a word once does not mean you know it; each level sits on top of the previous. Production-direction reviews are recorded from v0.4, so earlier reviews count as “Recognised”.')}</div></details>
    <div class="section-title"><h2>${L('Kurslar', 'Courses')}</h2><div class="pill-tabs" role="radiogroup">${CATS().map(([k, t]) => html`<button class="chip ${catFilter === k ? 'on' : ''}" data-cat="${k}" role="radio" aria-checked="${catFilter === k}">${t}</button>`)}</div></div>
    <div class="grid gauto" id="courses">${drawCourses()}</div>
    <p class="tiny muted" style="margin-top:14px">${L('Kurs listeleri yalnızca kelime içerir; anlam ve köken her zaman kaynaktan çekilir. Listeler zorluk düzeyine göre derecelendirilmemiştir; filtre konu kategorisine göredir.', 'Course lists contain words only; meanings and origins are always fetched from sources. The lists are not graded by difficulty; the filter is by subject category.')}</p>`);
  ladderP.then((c) => el.querySelectorAll('[data-lv]').forEach((x) => (x.textContent = c[Number(x.dataset.lv)]))).catch(() => {});
  el.querySelectorAll('[data-cat]').forEach((b) => (b.onclick = () => { catFilter = b.dataset.cat; el.querySelectorAll('[data-cat]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); $('#courses', el).innerHTML = String(drawCourses()); }));
}

// Today's 10+10 can be split: Turkish 10, English 10, or five at a time. Words already taken into cards today
// are left out, so a part can be finished later without repeating the first half.
async function dailySet(el, part) {
  const p = await dailyPlan();
  const cards = await db.all('cards');
  const have = new Set(cards.filter((c) => c.kind === 'word').map((c) => (c.lang || 'tr') + ':' + String(c.front).toLocaleLowerCase('tr-TR')));
  const left = (xs, lang) => xs.map((x) => ({ ...x, lang })).filter((x) => !have.has(lang + ':' + String(x.word || x.w || x.front || '').toLocaleLowerCase('tr-TR')));
  // Today's set is fixed the first time it is opened, so finishing one part does not pull in new words.
  let set = await kvGet('daily:set:' + p.key, null);
  if (!set) { set = { tr: p.newTr, en: p.newEn }; await kvSet('daily:set:' + p.key, set); }
  const tr = left(set.tr, 'tr'), en = left(set.en, 'en');
  const all = [...tr, ...en];
  if (part === 'tr') return lesson(el, tr, L('Günün Türkçe kelimeleri', 'Today’s Turkish words'));
  if (part === 'en') return lesson(el, en, L('Günün İngilizce kelimeleri', 'Today’s English words'));
  if (part === 'five') return lesson(el, [...tr.slice(0, 5), ...en.slice(0, 5)].filter(Boolean), L('5 + 5 kelime', '5 + 5 words'));
  if (part === 'all') return lesson(el, all, L('Günün 10+10 kelimesi', 'Today’s 10+10 words'));
  globalThis.verbumCrumb?.(L('Günün kelimeleri', 'Today’s words'));
  el.innerHTML = String(html`<a class="btn ghost small" href="#/academy">${icon('back')}${L('Akademi', 'Academy')}</a>
    <div class="hero"><h1>${L('Günün 10+10 kelimesi', 'Today’s 10+10 words')}</h1><p class="lede">${L(`Kalan: ${tr.length} Türkçe, ${en.length} İngilizce. İstersen bölerek çalış; yarım kalan kısım burada bekler.`, `Left: ${tr.length} Turkish, ${en.length} English. Split it if you like; the unfinished part waits here.`)}</p></div>
    ${all.length ? html`<div class="grid g2">
      <a class="card hover" href="#/academy/daily/five"><b>${L('5 + 5', '5 + 5')}</b><div class="small muted">${L('Yaklaşık 8 dk', 'About 8 min')}</div></a>
      <a class="card hover ${tr.length ? '' : 'disabled'}" href="#/academy/daily/tr"><b>${L(`Yalnız Türkçe (${tr.length})`, `Turkish only (${tr.length})`)}</b><div class="small muted">${L('Kelime aşamaları: tanı → anlamını hatırla → kendi cümlende kullan', 'Stages: recognise → recall the meaning → use it in a sentence')}</div></a>
      <a class="card hover ${en.length ? '' : 'disabled'}" href="#/academy/daily/en"><b>${L(`Yalnız İngilizce (${en.length})`, `English only (${en.length})`)}</b></a>
      <a class="card hover" href="#/academy/daily/all"><b>${L(`Hepsi (${all.length})`, `All (${all.length})`)}</b><div class="small muted">${L(`Yaklaşık ${Math.round(all.length * 1.5)} dk`, `About ${Math.round(all.length * 1.5)} min`)}</div></a></div>`
    : html`<div class="notice ok">${icon('ok')}<div>${L('Bugünün kelimelerinin hepsi kartlarında. Tekrarla pekiştir.', 'All of today’s words are in your cards. Consolidate through review.')} <a href="#/review">${L('Tekrar', 'Review')}</a></div></div>`}`);
}
async function course(el, id) {
  const c = COURSES.find((x) => x.id === id);
  if (!c) { el.innerHTML = String(html`<div class="notice">${L('Kurs bulunamadı.', 'Course not found.')}</div>`); return; }
  const l = listFor(c);
  globalThis.verbumCrumb?.(L(l.tr, l.en));
  const cards = await db.all('cards');
  const byWord = new Map(cards.filter((x) => x.kind === 'word').map((x) => [x.front.toLowerCase(), x]));
  const inCards = l.words.filter((w) => byWord.has(w.toLowerCase()));
  const st = (w) => learnState(byWord.get(w.toLowerCase()));
  const mastered = inCards.filter((w) => st(w) === 'MASTERED').length;
  const reviewing = inCards.length - mastered;
  const todo = l.words.filter((w) => !byWord.has(w.toLowerCase()));
  let size = Number(sessionStorage.getItem('vlesson') || 8);
  el.innerHTML = String(html`<a class="btn ghost small" href="#/academy">${icon('back')}${L('Akademi', 'Academy')}</a>
    <div class="hero"><div class="caps">${c.lang === 'tr' ? 'Türkçe' : 'English'} · ${COURSE_INFO[c.list] ? CATS().find((x) => x[0] === COURSE_INFO[c.list][1])?.[1] : ''}</div><h1>${L(l.tr, l.en)}</h1><p class="lede">${COURSE_INFO[c.list] ? L(...COURSE_INFO[c.list][0]) : ''}</p>${l.note ? html`<div class="notice" style="margin-top:10px">${L(l.note.tr, l.note.en)}</div>` : ''}</div>
    <div class="kpis"><div class="kpi"><div class="v">${l.words.length}</div><div class="l">${L('kelime', 'words')}</div></div><div class="kpi"><div class="v">${reviewing}</div><div class="l">${L('tekrarda', 'in review')}</div></div><div class="kpi"><div class="v">${mastered}</div><div class="l">${L('ustalaşılan', 'mastered')}</div></div><div class="kpi"><div class="v">${todo.length}</div><div class="l">${L('kalan', 'remaining')}</div>${raw(String(progressBar(inCards.length / l.words.length)))}</div></div>
    <div class="panel-card"><header><h3>${L('Sıradaki ders', 'Next lesson')}</h3></header><div class="body">
      ${todo.length ? html`<div class="row" style="gap:10px"><div class="seg" role="radiogroup" aria-label="${L('Ders uzunluğu', 'Lesson length')}">${[4, 8, 12].map((n) => html`<button data-size="${n}" class="${size === n ? 'on' : ''}" role="radio" aria-checked="${size === n}">${n} ${L('kelime', 'words')}</button>`)}</div>
        <button class="btn primary" id="start">${icon('play')}<span>${L('Derse başla', 'Start lesson')}</span></button><span class="small muted">≈ ${Math.round(size * 1.5)} ${L('dk', 'min')}</span></div>
        <div class="chips" style="margin-top:12px" id="nextWords">${todo.slice(0, size).map((w) => html`<a class="chip" href="#/lexicon/${encodeURIComponent(w)}/${c.lang}">${w}</a>`)}</div>`
      : html`<p class="small" style="margin:0">${L('Bu kurstaki bütün kelimeler kartlarında. Tekrarla pekiştirmeye devam et.', 'Every word in this course is in your cards. Keep consolidating through review.')}</p><a class="btn" href="#/review" style="margin-top:10px">${icon('repeat')}${L('Tekrara git', 'Go to review')}</a>`}
    </div></div>
    ${l.checkOrigin ? html`<div class="panel-card" id="ocPanel"><header><h3>${L('Kökeni kaynaktan denetle', 'Check origins against the source')}</h3></header><div class="body">
      <p class="small ink2" style="margin-top:0">${L('Her kelime Wiktionary/TDK’de açılır; kaynağın verdiği ilk köken dili yazılır. Uymayanlar işaretlenir. Sonuçlar cihazda önbelleğe alınır.', 'Each word is opened in Wiktionary/TDK and the first origin language the source gives is shown. Mismatches are flagged. Results are cached on the device.')}</p>
      <button class="btn" id="ocRun">${icon('search')}${L('Denetimi başlat', 'Run the check')}</button><div id="ocOut" style="margin-top:10px"></div></div></div>` : ''}
    <details class="acc"><summary>${L('Tüm kelimeler', 'All words')} <span class="count">${l.words.length}</span></summary><div class="acc-body"><div class="chips">${l.words.map((w) => { const k = byWord.has(w.toLowerCase()) ? st(w) : ''; return html`<a class="chip ${k ? 'on' : ''}" href="#/lexicon/${encodeURIComponent(w)}/${c.lang}" title="${k ? L(...STATE_LABEL[k]) : L('Henüz çalışılmadı', 'Not studied yet')}">${w}${k === 'MASTERED' ? ' ✓' : ''}</a>`; })}</div></div></details>`);
  el.querySelectorAll('[data-size]').forEach((b) => (b.onclick = () => { size = Number(b.dataset.size); sessionStorage.setItem('vlesson', String(size)); el.querySelectorAll('[data-size]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); $('#nextWords', el).innerHTML = String(html`${todo.slice(0, size).map((w) => html`<a class="chip" href="#/lexicon/${encodeURIComponent(w)}/${c.lang}">${w}</a>`)}`); }));
  $('#ocRun', el)?.addEventListener('click', async (e) => {
    const btn = e.currentTarget; btn.disabled = true; const out = $('#ocOut', el);
    const res = []; let k = 0;
    const draw = () => { const ok = res.filter((r) => r.st === 'ok').length, bad = res.filter((r) => r.st === 'diff'), none = res.filter((r) => r.st === 'none').length;
      out.innerHTML = String(html`<div class="small">${res.length}/${l.words.length} · <span style="color:var(--ok)">✓ ${ok}</span> · <span style="color:var(--warn)">⚠ ${bad.length}</span> · — ${none}</div>
        ${bad.length ? html`<div class="notice warn" style="margin-top:8px">${icon('warn')}<div class="small"><b>${L('Kaynak farklı köken veriyor', 'The source gives another origin')}:</b> ${bad.map((r) => html`<a href="#/lexicon/${encodeURIComponent(r.w)}/${c.lang}">${r.w}</a> (${r.o})`).reduce((a, x, i) => html`${a}${i ? ', ' : ''}${x}`, '')}</div></div>` : ''}
        <div class="chips" style="margin-top:8px">${res.map((r) => html`<a class="chip ${r.st === 'ok' ? 'on' : ''}" href="#/lexicon/${encodeURIComponent(r.w)}/${c.lang}" title="${r.src}">${r.st === 'ok' ? '✓' : r.st === 'diff' ? '⚠' : '—'} ${r.w}${r.o ? ' · ' + r.o : ''}</a>`)}</div>
        ${none ? html`<p class="tiny muted">${L('“—”: kaynakta köken bulunamadı ya da kaynağa ulaşılamadı; köken iddia edilmez.', '“—”: no origin in the source or the source was unreachable; no origin is claimed.')}</p>` : ''}`); };
    const one = async (w) => {
      let st = 'none', o = '', src = '';
      try { const e = await lookup(w, c.lang); if (e?.found) { const sm = summarize(e); const first = sm.origins[0]; if (first) { o = langName(first, state.settings.lang); src = 'Wiktionary'; st = first === l.checkOrigin || first === 'frm' || first === 'fro' ? 'ok' : 'diff'; } else if (sm.tdkOrigin) { o = sm.tdkOrigin; src = 'TDK'; st = /^fr/i.test(sm.tdkOrigin) ? 'ok' : 'diff'; } } } catch {}
      res.push({ w, st, o, src });
    };
    const worker = async () => { while (k < l.words.length) { const w = l.words[k++]; await one(w); if (el.isConnected) draw(); } };
    await Promise.all([worker(), worker(), worker()]);
    btn.disabled = false; btn.textContent = L('Yeniden denetle', 'Check again');
  });
  $('#start', el)?.addEventListener('click', () => lesson(el, todo.slice(0, size).map((w) => ({ word: w, lang: c.lang })), L(l.tr, l.en)));
}

// Lesson flow
async function lesson(el, words, title) {
  if (!words.length) { el.innerHTML = String(html`<div class="empty"><h3>${L('Bu setteki tüm kelimeler kartlarında', 'Every word in this set is already in your cards')}</h3><a class="btn primary" href="#/review">${L('Tekrara git', 'Go to review')}</a></div>`); return; }
  let i = 0;
  const learned = [];
  const step = async () => {
    if (i >= words.length) return quiz(el, learned, title);
    const w = words[i];
    setContext({ label: L('Kelime Akademisi', 'Vocabulary Academy') + ' · ' + title, word: w.word || w.w || w.front || String(w), lang: w.lang || 'tr' });
    el.innerHTML = String(html`<div class="row between"><a class="btn ghost small" href="#/academy">${icon('back')}${L('Akademi', 'Academy')}</a><span class="muted small">${title} · ${i + 1}/${words.length}</span></div>
      <div style="margin:10px 0 16px">${raw(String(progressBar(i / words.length)))}</div>
      <div class="card" id="ent">${spinner(L('Kaynaktan yükleniyor…', 'Loading from source…'))}</div>
      <div class="grid g2" style="margin-top:14px">
        <div class="card"><div class="caps">${L('Bağlam (AI)', 'Context (AI)')}</div><p class="small ink2" style="margin-top:6px">${L('Doğal kullanım, kayıt ve iki örnek cümle.', 'Natural usage, register and two example sentences.')}</p><button class="btn small" id="ctx">${icon('spark')}${L('Açıkla', 'Explain')}</button><div id="ctxOut" style="margin-top:10px"></div></div>
        <div class="card"><div class="caps">${L('Kendi cümlen', 'Your own sentence')}</div><textarea class="input" id="own" data-no-draft placeholder="${L('Bu kelimeyle bir cümle yaz…', 'Write a sentence with this word…')}" style="min-height:70px;margin-top:8px"></textarea><button class="btn small" id="chk" style="margin-top:8px">${L('Değerlendir', 'Check')}</button><div id="chkOut" style="margin-top:10px"></div></div>
      </div>
      <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn" id="skip">${L('Biliyorum, atla', 'I know it, skip')}</button><button class="btn primary" id="next">${L('Kartlara ekle ve devam', 'Add to cards & continue')} ${icon('arrow')}</button></div>`);
    const entry = await lookup(w.word, w.lang);
    const sum = summarize(entry);
    $('#ent', el).innerHTML = entryView(entry, sum, { compact: true });
    bindEntry($('#ent', el), entry, sum);
    if (sum.synonyms.length) $('#ent', el).insertAdjacentHTML('beforeend', String(html`<div class="near-words"><span class="small ink2">${L('Yakın kelimeler (kaynak)', 'Near words (source)')}:</span> ${sum.synonyms.slice(0, 6).map((x) => html`<a class="chip" href="#/lexicon/${encodeURIComponent(x)}/${w.lang}" target="_blank">${x}</a>`)} <a class="btn ghost sm" href="#/lexicon/@compare/${encodeURIComponent([w.word, ...sum.synonyms.slice(0, 2)].join('|'))}/${w.lang}">${icon('scale')}${L('Farkları karşılaştır', 'Compare the differences')}</a></div>`));
    const src = entry.found ? `Source definitions: ${sum.defs.slice(0, 5).map((d) => d.def).join(' | ')}` : 'No source data available.';
    $('#ctx', el).onclick = () => runAI($('#ctxOut', el), { system: 'You are VERBUM\'s vocabulary tutor.', prompt: `Word "${w.word}" (${w.lang}). In 120 words max: how natural/formal it sounds today, typical contexts, and 2 short example sentences (label as your own). ${src}`, maxTokens: 500 });
    $('#chk', el).onclick = () => { const s = $('#own', el).value.trim(); if (!s) return; recordUsage(w.word, w.lang, 'academy'); runAI($('#chkOut', el), { system: 'You are VERBUM\'s Language Examiner: kind but exact.', prompt: `The learner used "${w.word}" (${w.lang}) in: "${s}". Is the usage correct and natural? Give a verdict (correct / awkward / wrong), a one-line reason, and a corrected or improved version if needed. ${src}`, maxTokens: 400 }); };
    $('#skip', el).onclick = () => { i++; step(); };
    $('#next', el).onclick = async () => { if (entry.found) { await saveWord(w.word, w.lang, sum); learned.push({ ...w, sum }); } else toast(L('Kaynak verisi olmadan kart oluşturulmadı.', 'No card created without source data.')); i++; step(); };
  };
  step();
}

function quiz(el, learned, title) {
  const pool = learned.filter((x) => x.sum?.defs?.length);
  if (pool.length < 2) { el.innerHTML = String(html`<div class="empty"><h3>${L('Ders tamamlandı', 'Lesson complete')}</h3><p>${L('Kelimeler kartlarına eklendi; tekrar zamanı gelince karşına çıkacaklar.', 'The words are in your cards and will come back when due.')}</p><a class="btn primary" href="#/today">${L('Bugün’e dön', 'Back to Today')}</a></div>`); return; }
  const qs = shuffle(pool).map((x) => ({ x, opts: shuffle([x, ...shuffle(pool.filter((y) => y !== x && y.lang === x.lang)).slice(0, 3)]) }));
  let qi = 0, score = 0;
  const show = () => {
    if (qi >= qs.length) { el.innerHTML = String(html`<div class="empty"><h3>${L('Ders tamamlandı', 'Lesson complete')} · ${score}/${qs.length}</h3><p>${L('Kelimeler FSRS tekrar planına eklendi.', 'The words are now scheduled with FSRS.')}</p><div class="row" style="justify-content:center"><a class="btn" href="#/academy">${L('Akademi', 'Academy')}</a><a class="btn primary" href="#/review">${L('Tekrara git', 'Go to review')}</a></div></div>`); return; }
    const { x, opts } = qs[qi];
    el.innerHTML = String(html`<div class="caps">${title} · ${L('Hatırlama testi', 'Recall test')} ${qi + 1}/${qs.length}</div>
      <div class="card" style="margin-top:12px"><p class="def">${x.sum.defs[0].def}</p><div class="tiny muted">${x.sum.defs[0].src === 'tdk' ? 'TDK' : 'Wiktionary'}</div>
      <div class="options" style="margin-top:14px">${opts.map((o, k) => html`<button class="option" data-k="${k}">${o.word}</button>`)}</div></div>`);
    el.querySelectorAll('.option').forEach((b) => (b.onclick = () => {
      const ok = opts[b.dataset.k] === x;
      if (ok) score++;
      el.querySelectorAll('.option').forEach((o) => { o.disabled = true; if (opts[o.dataset.k] === x) o.classList.add('right'); });
      if (!ok) b.classList.add('wrong');
      setTimeout(() => { qi++; show(); }, 900);
    }));
  };
  show();
}

// Ottoman exercises. Matching uses ONLY dictionary definitions (TDK / Wiktionary); the interpretation
// exercise uses an AI-written sentence that is labelled as a reconstruction, never as a quotation.
async function exercises(pane, words) {
  pane.innerHTML = String(html`<div class="grid g2">
    <div class="card"><div class="caps">${L('Eşleştir', 'Match')}</div><h3 style="margin-top:6px">${L('Tarihî kelime ↔ bugünkü anlamı', 'Historical word ↔ modern meaning')}</h3><p class="small ink2">${L('Tanımlar sözlük kaynağından gelir.', 'Definitions come from the dictionary sources.')}</p><button class="btn" id="exMatch">${icon('play')}${L('Başlat', 'Start')}</button></div>
    <div class="card"><div class="caps">${L('Yorumla', 'Interpret')}</div><h3 style="margin-top:6px">${L('Cümleyi bugünkü Türkçeye aktar', 'Rewrite the sentence in modern Turkish')}</h3><p class="small ink2">${L('Cümleyi yapay zekâ üretir: üslup denemesidir, tarihî alıntı değildir.', 'The sentence is written by AI: a stylistic exercise, not a historical quotation.')}</p><button class="btn" id="exInterp">${icon('spark')}${L('Cümle üret', 'Generate a sentence')}</button></div>
    <div class="card"><div class="caps">${L('Kök ve ekler', 'Root & affixes')}</div><h3 style="margin-top:6px">${L('Kelimenin yapısını incele', 'Inspect a word’s structure')}</h3><p class="small ink2">${L('Yalnızca kaynakta kayıtlı yapı gösterilir.', 'Only structure recorded in the source is shown.')}</p><button class="btn" id="exRoot">${icon('tree')}${L('Rastgele kelime', 'Random word')}</button></div>
  </div><div id="exOut" style="margin-top:14px"></div>`);
  const out = $('#exOut', pane);
  $('#exMatch', pane).onclick = async () => {
    out.innerHTML = String(spinner(L('Kaynaklardan tanımlar alınıyor…', 'Fetching definitions from sources…')));
    const pick = shuffle(words.slice()).slice(0, 7);
    const got = [];
    for (const w of pick) { if (got.length >= 4) break; const e = await lookup(w, 'tr'); const sm = summarize(e); if (e.found && sm.defs[0]) got.push({ w, def: sm.defs[0].def, src: sm.defs[0].src === 'tdk' ? 'TDK' : 'Wiktionary' }); }
    if (!out.isConnected) return;
    if (got.length < 3) { out.innerHTML = String(html`<div class="notice warn">${icon('wifi')}<div>${L('Yeterli kaynak tanımı alınamadı (çevrimdışı olabilirsin). Tanım uydurulmadı; bağlantı gelince tekrar dene.', 'Not enough source definitions could be fetched (you may be offline). Nothing was made up; try again when connected.')}</div></div>`); return; }
    const defs = shuffle(got.slice()); let sel = null, done = 0;
    out.innerHTML = String(html`<div class="card"><p class="small ink2">${L('Önce bir kelime, sonra anlamını seç.', 'Pick a word, then its meaning.')}</p><div class="match"><div class="stack">${got.map((g, i) => html`<button class="option" data-mw="${i}">${g.w}</button>`)}</div><div class="stack">${defs.map((g) => html`<button class="option" data-md="${got.indexOf(g)}"><span class="small">${g.def}</span></button>`)}</div></div><div class="tiny muted" style="margin-top:8px">${srcBadge('DICT')} ${[...new Set(got.map((g) => g.src))].join(', ')}</div></div>`);
    out.querySelectorAll('[data-mw]').forEach((b) => (b.onclick = () => { if (b.disabled) return; sel = b.dataset.mw; out.querySelectorAll('[data-mw]').forEach((x) => x.classList.toggle('sel', x === b)); }));
    out.querySelectorAll('[data-md]').forEach((b) => (b.onclick = () => {
      if (sel == null || b.disabled) return;
      const ok = b.dataset.md === sel; const wb = out.querySelector(`[data-mw="${sel}"]`);
      if (ok) { b.classList.add('right'); wb.classList.add('right'); b.disabled = wb.disabled = true; wb.classList.remove('sel'); sel = null; if (++done === got.length) out.querySelector('.card').insertAdjacentHTML('beforeend', String(html`<div class="notice ok" style="margin-top:10px">${icon('ok')}<div>${L('Hepsi doğru eşleşti.', 'All matched correctly.')}</div></div>`)); }
      else { b.classList.add('wrong'); setTimeout(() => b.classList.remove('wrong'), 700); }
    }));
  };
  $('#exInterp', pane).onclick = async () => {
    out.innerHTML = String(html`<div class="card"><div class="notice warn" style="margin-bottom:10px">${icon('info')}<div>${L('Bu cümle yapay zekâ tarafından üretilen bir üslup denemesidir; gerçek bir tarihî metinden alıntı değildir.', 'This sentence is an AI-written stylistic exercise; it is not quoted from a real historical text.')}</div></div><div id="ot"></div>
      <textarea class="input" id="otMine" rows="2" placeholder="${L('Bugünkü Türkçeyle yaz…', 'Write it in modern Turkish…')}" style="margin-top:10px"></textarea><button class="btn primary" id="otChk" style="margin-top:8px">${L('Değerlendir', 'Evaluate')}</button><div id="otRes" style="margin-top:10px"></div></div>`);
    const v = shuffle(words.slice()).slice(0, 2);
    const txt = await runAI($('#ot', out), { system: 'You write short late-Ottoman-style Turkish sentences for learners. Output ONLY the sentence in Latin transliteration, nothing else.', prompt: `One sentence (max 18 words) in late-Ottoman register using the words: ${v.join(', ')}.`, maxTokens: 120 });
    $('#otChk', out).onclick = () => { const mine = $('#otMine', out).value.trim(); if (!mine) return; runAI($('#otRes', out), { system: 'You are VERBUM\'s Ottoman Turkish specialist: kind but exact; flag uncertainty.', prompt: `Ottoman-style sentence (AI-written exercise): "${txt || ''}"\nLearner's modern Turkish rendering: "${mine}"\nIs it faithful? Give a verdict, list any missed meaning, and a model modern rendering. Gloss each archaic word.`, maxTokens: 500 }); };
  };
  $('#exRoot', pane).onclick = async () => {
    out.innerHTML = String(spinner());
    for (const w of shuffle(words.slice()).slice(0, 6)) {
      const e = await lookup(w, 'tr'); const sm = summarize(e);
      if (!out.isConnected) return;
      if (e.found && sm.etymology && sm.etymology.parts?.length) { out.innerHTML = String(html`<div class="card"><a class="headword" href="#/lexicon/${encodeURIComponent(w)}/tr" style="font-size:var(--t-2xl)">${w}</a>${raw(String(anatomyView(sm.etymology.parts)))}<p class="small ink2" style="margin-top:10px">${sm.etymology.text}</p><div class="tiny muted">${srcBadge('DICT')} Wiktionary</div></div>`); return; }
    }
    out.innerHTML = String(html`<div class="notice">${icon('info')}<div>${L('Denenen kelimelerin hiçbirinde kaynakta kayıtlı bir kök–ek yapısı bulunamadı (ya da çevrimdışısın). Yapı tahmin edilmedi; yeniden dene.', 'None of the words tried has a recorded root–affix structure in the source (or you are offline). No structure was guessed; try again.')}</div></div>`);
  };
}

function historical(el) {
  const words = TR_LISTS.osmanli.words;
  globalThis.verbumCrumb?.(L('Osmanlı Türkçesi', 'Ottoman Turkish'));
  el.innerHTML = String(html`<a class="btn ghost small" href="#/academy">${icon('back')}${L('Akademi', 'Academy')}</a>
    <div class="hero"><h1>${L('Osmanlı Türkçesi Akademisi', 'Ottoman Turkish Academy')}</h1><p class="lede">${L('Tarihî kelime dağarcığı; Arapça ve Farsça etkiler; idari, edebî ve saray dili. Özgün yazım yalnızca kaynakta varsa gösterilir.', 'Historical vocabulary; Arabic and Persian influence; administrative, literary and courtly language. Original script is shown only when the source has it.')}</p></div>
    <div class="tabs"><button data-t="m2h" class="on">${L('Modern → Tarihî ifade', 'Modern → Historical expression')}</button><button data-t="h2m">${L('Tarihî → Modern Türkçe', 'Historical → Modern Turkish')}</button><button data-t="words">${L('Kelime listesi', 'Word list')}</button><button data-t="ex">${L('Alıştırmalar', 'Exercises')}</button></div>
    <div id="pane"></div>`);
  const pane = $('#pane', el);
  const conv = (mode) => {
    pane.innerHTML = String(html`<div class="card"><textarea class="input" id="in" placeholder="${mode === 'm2h' ? L('Örn: Toplantıya katılamayacağımı saygıyla bildiririm.', 'E.g. I respectfully inform you that I cannot attend the meeting.') : L('Örn: Maruzatımı arz eder, emr ü ferman hazret-i men lehü’l-emrindir.', 'Paste a historical Turkish passage…')}"></textarea><button class="btn primary" id="go" style="margin-top:10px">${L('Dönüştür', 'Convert')}</button></div><div class="card" id="o" style="margin-top:12px;display:none"></div>`);
    $('#go', pane).onclick = () => { const v = $('#in', pane).value.trim(); if (!v) return; const o = $('#o', pane); o.style.display = ''; o.insertAdjacentHTML('beforebegin', ''); runAI(o, {
      system: 'You are VERBUM\'s Ottoman Turkish specialist. Never fabricate historical expressions. Mark every archaic or unusual form explicitly and say how it would sound today (affected, ceremonial, humorous, natural). If unsure whether an expression was actually used, say so. Ottoman spelling often leaves short vowels unwritten, so a written form can have several readings: whenever a word or construction is ambiguous, list the plausible readings under a line starting with "Belirsizlik:" and say which one you chose and why. Never present a reconstruction as an attested quotation.',
      prompt: mode === 'm2h' ? `Propose historically appropriate late-Ottoman alternatives for this modern Turkish text (2 variants: moderately elevated / fully Ottoman). For each variant give PARALLEL VIEWS: (1) Latin transliteration, (2) Arabic-script Ottoman spelling — and state clearly that both are your stylistic reconstruction, not an attested historical quotation. Then a word-by-word gloss of the archaic terms and a note on register and on how it would sound today. Text: "${v}"` : `Render this historical Turkish text in clear modern Turkish. Then list each archaic word or construction with its modern meaning and a note on its origin ONLY if you are confident (label confidence). Text: "${v}"`,
    }); };
  };
  el.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { el.querySelectorAll('[data-t]').forEach((x) => x.classList.toggle('on', x === b)); if (b.dataset.t === 'ex') return exercises(pane, words); b.dataset.t === 'words' ? (pane.innerHTML = String(html`<div class="row" style="margin-bottom:12px"><button class="btn primary" id="st">${L('8 kelimelik ders başlat', 'Start an 8-word lesson')}</button></div><div class="card"><div class="row">${words.map((w) => html`<a class="chip click" href="#/lexicon/${encodeURIComponent(w)}/tr">${w}</a>`)}</div></div>`), $('#st', pane).onclick = async () => { const cards = await db.all('cards'); const known = new Set(cards.map((c) => lower(c.front, 'tr'))); lesson(el, words.filter((w) => !known.has(lower(w, 'tr'))).slice(0, 8).map((w) => ({ word: w, lang: 'tr' })), L('Osmanlı dönemi kelimeleri', 'Ottoman-era vocabulary')); }) : conv(b.dataset.t); }));
  conv('m2h');
}
