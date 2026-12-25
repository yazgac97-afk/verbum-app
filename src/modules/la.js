// LANGUAGE ACADEMIES — #/la/<lang>/<section>/<item>. One engine for English, French, Italian and
// Spanish; content comes from the embedded language packs, live Wiktionary lookups, the conjugation
// engine and (optionally) the user's own AI provider. Turkish stays the default explanation language.
import { html, raw, $, $$, md, shuffle, todayKey, esc } from '../core/util.js';
import { L, state, toast, setContext } from '../core/state.js';
import { icon, spinner, progressBar, emptyState } from '../ui/components.js';
import { db, kvGet, kvSet } from '../core/db.js';
import { lookup, summarize, wiktCategory } from '../lexicon/lookup.js';
import { entryView, bindEntry } from './shared.js';
import { learnState } from '../srs/srs.js';
import { academy, academyName, SECTIONS, SECTION, LEVELS, langName, LANG_ACADEMIES } from '../academies/registry.js';
import { getProfile, saveProfile, wordStates, setWordState, senseKey, recordMistake, recordAttempt, mistakes, recurring, MISTAKE_CATS } from '../academies/profile.js';
import { langPack, freqList, pack } from '../academies/packs.js';
import { conjugate, TENSES, PERSONS, VERBS, VERB_COMPARE, withPronoun } from '../academies/conj.js';
import { check, parseGap, player, sayOnce, toDeck, provenance, wiktLink, ipaFor, stopAll, diffWords, diffHtml, voiceInfo, laBase, laCtx } from '../academies/kit.js';
import * as S from './la-skills.js';
import * as X from './la-more.js';
import * as AIX from './la-ai.js';
import * as T from './la-today.js';

export const ctx = { lang: 'fr', prof: null, P: null };
const lvlIdx = (l) => Math.max(0, LEVELS.indexOf(l));

export async function render(el, params) {
  const lang = LANG_ACADEMIES.includes(params[0]) ? params[0] : null;
  if (!lang) { location.hash = '#/la/' + (LANG_ACADEMIES.includes(state.settings.academy) ? state.settings.academy : 'fr'); return; }
  if (state.settings.academy !== lang) { const { setSetting } = await import('../core/state.js'); await setSetting('academy', lang, { silent: true }); document.dispatchEvent(new CustomEvent('verbum:academy', { detail: { id: lang } })); }
  const sec = SECTION[params[1]] ? params[1] : ['settings', 'mistaketest', 'session'].includes(params[1]) ? params[1] : 'home';
  const P = langPack(lang), prof = await getProfile(lang);
  Object.assign(ctx, { lang, prof, P });
  const a = academy(lang);
  document.documentElement.style.setProperty('--academy', a.accent);
  if (!P) {
    el.innerHTML = String(html`${head(a, sec, prof, academyName(a))}<div class="notice warn">${L('Bu akademinin içerik paketi kapalı ya da yüklenemedi. Dil Paketi Merkezi’nden açabilirsin; ilerlemen silinmedi.', 'This academy’s content pack is switched off or could not be loaded. Re-enable it in the Language Pack Center; your progress was not deleted.')} <a href="#/poly/packs">${L('Dil Paketi Merkezi', 'Language Pack Center')}</a></div>`);
    return;
  }
  const name = sec === 'session' ? L('Zamanın kadar çalış', 'Study for the time you have') : sec === 'settings' ? L('Akademi ayarları', 'Academy settings') : sec === 'mistaketest' ? L('Hatalarımdan test', 'Test from my mistakes') : L(SECTION[sec].tr, SECTION[sec].en);
  globalThis.verbumCrumb?.(`${a.code} · ${name}`);
  laBase({ label: `${academyName(a)} · ${name}`, lang, level: prof.level, explain: prof.explain, region: lang === 'es' ? prof.region : undefined, academy: a.id, section: sec, minutes: prof.daily.minutes });
  const body = document.createElement('div');
  el.innerHTML = String(head(a, sec, prof, name));
  $('#laSections', el)?.addEventListener('click', (e) => { if (e.target.closest('a')) e.currentTarget.open = false; });
  el.appendChild(body);
  const fn = { home: T.home, session: T.session, discover, dict, words, grammar, conj, sentences, listen: S.listen, pron: S.pron, speak: S.speak, translate: S.translate, reading: S.reading, idioms: X.idioms, etym: X.etym, culture: X.culture, pro: X.pro, rhetoric: X.rhetoric, practice: X.practice, placement: X.placement, professor: X.professor, review: X.review, notebook: X.notebook, progress: X.progress, settings: X.settings, mistaketest: AIX.mistaketest }[sec];
  await fn(body, Object.values(params).slice(2), ctx);
}

// Header: the page's own title first, then the academy. Wide screens keep the section chips; on
// phones and the folded screen a "Tüm bölümler" selector replaces the hidden horizontal scroll.
function head(a, sec, prof, name) {
  const lv = T.levelLabel(prof);
  const all = SECTIONS.flatMap((g) => g.items);
  return html`<div class="la-head" style="--academy:${a.accent}">
    <div class="row" style="gap:10px;align-items:center"><span class="ac-code" aria-hidden="true">${a.code}</span>
      <div class="grow"><div class="eyebrow">${academyName(a)}</div><h1 class="la-title">${name}</h1></div>
      <a class="chip la-lvl" href="#/la/${a.id}/settings" title="${L('Çalışma düzeyi, günlük hedef, açıklama dili', 'Study level, daily target, explanation language')}">${icon('sliders')}<span>${lv.level}</span><span class="muted">· ${lv.src}</span></a></div>
    <nav class="pill-tabs la-nav" aria-label="${L('Akademi bölümleri', 'Academy sections')}">${all.map(([id, ic, tr, en]) => html`<a class="chip ${sec === id ? 'on' : ''}" href="#/la/${a.id}/${id}" ${sec === id ? raw('aria-current="page"') : ''}>${icon(ic)}${L(tr, en)}</a>`)}</nav>
    <details class="la-sections" id="laSections"><summary class="btn sm"><span>${icon('grid')}${L('Tüm bölümler', 'All sections')}</span>${icon('chevdown')}</summary>
      <div class="la-sec-pop" role="list">${SECTIONS.map((g) => html`<div class="eyebrow">${L(...g.group)}</div>${g.items.map(([id, ic, tr, en]) => html`<a role="listitem" class="la-sec-link ${sec === id ? 'on' : ''}" href="#/la/${a.id}/${id}" ${sec === id ? raw('aria-current="page"') : ''}>${icon(ic)}${L(tr, en)}</a>`)}`)}</div></details>
  </div>`;
}
export const back = (lang, sec, label) => html`<a class="btn ghost sm" href="#/la/${lang}/${sec}">${icon('back')}${label}</a>`;

// ─────────────────────────── Infinite vocabulary ───────────────────────────
const CATS = { en: ['English nouns', 'English verbs', 'English adjectives', 'en:Finance', 'en:Economics', 'en:Law', 'en:Rhetoric'], fr: ['French nouns', 'French verbs', 'French adjectives', 'fr:Finance', 'fr:Economics', 'fr:Law', 'fr:Literature'], it: ['Italian nouns', 'Italian verbs', 'Italian adjectives', 'it:Finance', 'it:Economics', 'it:Law', 'it:Literature'], es: ['Spanish nouns', 'Spanish verbs', 'Spanish adjectives', 'es:Finance', 'es:Economics', 'es:Law', 'es:Literature'] };
async function discover(el, params, { lang, P }) {
  const tab = params[0] || 'curated';
  const states = await wordStates(lang);
  const stOf = (w) => states.get(senseKey(lang, w, 0))?.state || '';
  const tabs = html`<div class="seg" style="margin-bottom:var(--s-4)">${[['curated', L('Seçilmiş', 'Curated')], ['freq', L('Sıklık bantları', 'Frequency bands')], ['wikt', L('Wiktionary kategorileri', 'Wiktionary categories')]].map(([id, t]) => html`<a class="seg-a ${tab === id ? 'on' : ''}" ${tab === id ? raw('aria-current="true"') : ''} href="#/la/${lang}/discover/${id}">${t}</a>`)}</div>`;
  const badge = (w) => { const s = stOf(w); return s ? html`<span class="badge ${s === 'known' ? 'a' : 'b'}">${s === 'known' ? L('biliyorum', 'known') : L('öğreniyorum', 'learning')}</span>` : ''; };
  if (tab === 'curated') {
    let lvl = params[1] || '', tag = params[2] || '';
    const tags = [...new Set(P.vocab.flatMap((v) => v.tags))].sort();
    const list = P.vocab.filter((v) => (!lvl || v.lvl === lvl) && (!tag || v.tags.includes(tag)));
    laCtx({ text: list.slice(0, 80).map((v) => `${v.f} — ${v.tr} (${v.lvl})`).join('\n') });
    el.innerHTML = String(html`${tabs}<p class="small muted">${provenance('editorial')} ${L('Türkçe anlamlar Verbum editoryal içeriğidir; her kelimenin Wiktionary bağlantısı vardır.', 'Turkish meanings are Verbum editorial content; every word links to Wiktionary.')}</p>
      <div class="chips" style="margin:8px 0">${['', ...LEVELS].map((l) => html`<a class="chip ${lvl === l ? 'on' : ''}" href="#/la/${lang}/discover/curated/${l}/${tag}">${l || L('Tüm seviyeler', 'All levels')}</a>`)}</div>
      <div class="chips" style="margin-bottom:12px">${['', ...tags].map((t) => html`<a class="chip ${tag === t ? 'on' : ''}" href="#/la/${lang}/discover/curated/${lvl}/${t}">${t || L('Tüm konular', 'All topics')}</a>`)}</div>
      <div class="card">${list.length ? list.map((v) => html`<a class="word-row" href="#/la/${lang}/dict/${encodeURIComponent(v.l)}"><span class="w" lang="${lang}">${v.f}</span><span class="tag">${v.lvl} ${badge(v.l)}</span><span class="d">${v.tr}</span></a>`) : html`<p class="muted">${L('Bu filtrede kelime yok.', 'No words for this filter.')}</p>`}</div>`);
    return;
  }
  if (tab === 'freq') {
    const words = freqList(lang), band = Number(params[1] || 0), size = 100, fp = pack('freq-' + lang);
    const slice = words.slice(band * size, band * size + size);
    const bands = Math.ceil(words.length / size);
    laCtx({ text: `Frequency band ${band * size + 1}–${band * size + slice.length}: ${slice.join(', ')}` });
    el.innerHTML = String(html`${tabs}<p class="small muted">${provenance('freq')} ${fp ? html`${fp.source} · ${fp.licence} · <a href="${fp.url}" target="_blank" rel="noopener">${L('kaynak', 'source')}</a>. ${L(fp.note || '', fp.note || '')}` : ''}</p>
      <p class="small">${L('Sıklık listesi yalnız kelime biçimlerini verir; anlam, cinsiyet ve örnekler kelimeye dokununca Wiktionary’den canlı gelir. Listede çekimli biçimler ve özel adlar da bulunabilir.', 'The frequency list gives word forms only; meaning, gender and examples are fetched live from Wiktionary when you tap a word. Inflected forms and proper names can appear in the list.')}</p>
      <div class="row" style="gap:8px;align-items:center;margin:10px 0"><button class="btn sm" id="prevB" ${band <= 0 ? 'disabled' : ''}>${icon('chevleft')}${L('Önceki', 'Previous')}</button>
        <label class="field" style="margin:0"><span class="sr-only">${L('Bant', 'Band')}</span><select class="input sm" id="bandSel" aria-label="${L('Sıklık bandı', 'Frequency band')}">${Array.from({ length: bands }, (_, b) => html`<option value="${b}" ${b === band ? 'selected' : ''}>${b * size + 1}–${Math.min(words.length, b * size + size)}</option>`)}</select></label>
        <button class="btn sm" id="nextB" ${band >= bands - 1 ? 'disabled' : ''}>${L('Sonraki', 'Next')}${icon('chevron')}</button><span class="grow"></span><span class="tiny muted">${L('Bilinen', 'Known')}: ${slice.filter((w) => stOf(w) === 'known').length}/${slice.length}</span></div>
      <div class="freq-grid">${slice.map((w, k) => html`<a class="freq-w ${stOf(w)}" href="#/la/${lang}/dict/${encodeURIComponent(w)}" lang="${lang}"><small>${band * size + k + 1}</small>${w}</a>`)}</div>`);
    const goB = (b) => (location.hash = `#/la/${lang}/discover/freq/${b}`);
    $('#prevB', el).onclick = () => goB(band - 1); $('#nextB', el).onclick = () => goB(band + 1); $('#bandSel', el).onchange = (e) => goB(e.target.value);
    return;
  }
  // Wiktionary categories — open-ended, real dictionary entries only.
  const cat = params[1] || CATS[lang][0];
  el.innerHTML = String(html`${tabs}<p class="small muted">${provenance('verified')} ${L('Wiktionary kategorilerinden canlı liste (CC BY-SA 4.0). İnternet bağlantısı gerekir; “Daha fazla” ile sınırsız ilerleyebilirsin.', 'Live list from Wiktionary categories (CC BY-SA 4.0). Needs a connection; “Load more” continues without limit.')}</p>
    <div class="chips" style="margin:8px 0">${CATS[lang].map((c) => html`<a class="chip ${c === cat ? 'on' : ''}" href="#/la/${lang}/discover/wikt/${encodeURIComponent(c)}">${c}</a>`)}</div>
    <div id="wl" class="freq-grid"></div><div class="row" style="margin-top:12px"><button class="btn" id="more">${L('Daha fazla', 'Load more')}</button><span id="wst" class="small muted"></span></div>`);
  let next = '';
  const load = async () => {
    $('#wst', el).innerHTML = String(spinner());
    try {
      const r = await wiktCategory(cat, next);
      next = r.next;
      $('#wl', el).insertAdjacentHTML('beforeend', String(html`${r.words.map((w) => html`<a class="freq-w ${stOf(w)}" href="#/la/${lang}/dict/${encodeURIComponent(w)}" lang="${lang}">${w}</a>`)}`));
      $('#wst', el).textContent = r.words.length ? '' : L('Bu kategoride sayfa bulunamadı.', 'No pages found in this category.');
      $('#more', el).disabled = !next;
    } catch (e) { $('#wst', el).textContent = L('Wiktionary’ye ulaşılamadı: ', 'Could not reach Wiktionary: ') + e.message; }
  };
  $('#more', el).onclick = load;
  load();
}

// ─────────────────────────── Dictionary ───────────────────────────
async function dict(el, params, { lang, P, prof }) {
  const q = params[0] || '';
  el.innerHTML = String(html`<form class="search-field" id="df" role="search" style="margin-bottom:var(--s-4)">${icon('search')}<input class="input" id="dq" lang="${lang}" value="${q}" placeholder="${L(`${langName(lang)} kelime ara…`, `Search ${langName(lang)}…`)}" aria-label="${L('Kelime ara', 'Search word')}" autocomplete="off" autocapitalize="none"><button class="btn primary sm">${L('Ara', 'Search')}</button></form><div id="dout"></div>`);
  $('#df', el).onsubmit = (e) => { e.preventDefault(); const v = $('#dq', el).value.trim(); if (v) location.hash = `#/la/${lang}/dict/${encodeURIComponent(v)}`; };
  if (!q) { $('#dout', el).innerHTML = String(html`<p class="muted small">${L('Bir kelime yaz ya da Sınırsız Kelime’den seç. Sonuçlar Wiktionary’den kaynaklı gelir ve çevrimdışı kullanım için cihazda saklanır.', 'Type a word or pick one from Infinite Vocabulary. Results come from Wiktionary with attribution and are kept on the device for offline use.')}</p>`); return; }
  const out = $('#dout', el);
  laCtx({ word: q });
  const local = P.vocab.find((v) => v.l.toLocaleLowerCase(lang) === q.toLocaleLowerCase(lang) || v.f.toLocaleLowerCase(lang) === q.toLocaleLowerCase(lang));
  out.innerHTML = String(html`${local ? localCard(local, lang, prof) : ''}<div id="wk">${spinner(L('Wiktionary’ye bakılıyor…', 'Checking Wiktionary…'))}</div>`);
  if (local) bindLocal(out, local, lang, prof);
  const entry = await lookup(q, lang);
  const sum = summarize(entry);
  const wk = $('#wk', out);
  if (!wk) return;
  wk.innerHTML = String(html`${sum && (sum.gender || sum.plural) ? html`<div class="chips" style="margin:8px 0">${sum.gender ? html`<span class="chip">${L('Cinsiyet', 'Gender')}: ${genderLabel(sum.gender)}</span>` : ''}${sum.plural ? html`<span class="chip">${L('Çoğul', 'Plural')}: ${sum.plural}</span>` : ''}</div>` : ''}${entryView(entry, sum)}
    ${entry?.found ? html`<div class="row" style="gap:8px;margin-top:10px"><button class="btn sm" id="wLearn">${icon('plus')}${L('Öğreniyorum — karta ekle', 'Learning — add card')}</button><button class="btn sm" id="wKnown">${icon('check')}${L('Biliyorum', 'I know it')}</button></div>` : ''}`);
  wk.insertAdjacentHTML('beforeend', String(html`<div class="row carry" style="gap:6px;flex-wrap:wrap;margin-top:10px"><span class="tiny muted" style="align-self:center">${L('Bu kelimeyle', 'With this word')}:</span><a class="chip" href="#/la/${lang}/sentences/word/${encodeURIComponent(q)}">${icon('rows')}${L('Cümle Laboratuvarı', 'Sentence Lab')}</a><a class="chip" href="#/la/${lang}/discover">${icon('compass')}${L('Sınırsız Kelime', 'Infinite Vocabulary')}</a><a class="chip" href="#/la/${lang}/words">${icon('cap')}${L('Kelime Akademisi', 'Vocabulary Academy')}</a></div>`));
  bindEntry(wk, entry, sum);
  const def = sum?.defs?.find((d) => d.src === 'wiktionary')?.def || '';
  laCtx({ word: q, def: local?.tr || def });
  $('#wLearn', wk)?.addEventListener('click', async () => { await setWordState(lang, q, 0, { state: 'learning', src: 'wiktionary' }); await toDeck({ lang, sub: 'vocab', front: q, back: def, ref: `la:${lang}:${q}`, extra: { src: 'wiktionary', gender: sum.gender || '' } }); });
  $('#wKnown', wk)?.addEventListener('click', async () => { await setWordState(lang, q, 0, { state: 'known', src: 'wiktionary' }); toast(L('Bilinen olarak işaretlendi.', 'Marked as known.'), 'ok'); });
}
// Sentence Lab for one word carried over from the dictionary or the vocabulary academy: the pack's sentences
// that contain it, then the learner's own sentence (kept on the device; AI check only on request).
async function wordLab(el, word, { lang, P }) {
  const w = word.toLocaleLowerCase(lang);
  const has = (t) => new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'iu').test(t);
  const plain = (t) => String(t || '').replace(/\{([^|}]+)\|[^}]*\}/g, '$1'); // gap templates → the full sentence
  const found = [...P.sentences.map((x) => ({ t: plain(x.t || x.s), tr: x.tr })).filter((x) => has(x.t)), ...P.vocab.filter((v) => v.ex && has(v.ex)).map((v) => ({ t: v.ex, tr: v.exTr }))].slice(0, 8);
  laCtx({ word, text: found.map((x) => x.t || x.s).join('\n') });
  const mine = (await db.byIndex('sessions', 'kind', 'production')).filter((x) => x.lang === lang && x.word === word);
  el.innerHTML = String(html`${back(lang, 'sentences', L('Cümle Laboratuvarı', 'Sentence Lab'))}
    <h2 lang="${lang}">${word}</h2><p class="small"><a href="#/la/${lang}/dict/${encodeURIComponent(word)}">${icon('book')}${L('Sözlükte aç', 'Open in dictionary')}</a></p>
    <div class="card"><div class="eyebrow">${L('Paketteki örnekler', 'Examples in the pack')}</div>${found.length ? found.map((x) => html`<div class="list-row"><div class="grow"><div lang="${lang}">${x.t || x.s}</div>${x.tr ? html`<div class="small muted">${x.tr}</div>` : ''}</div><button class="icon-btn" data-say="${x.t || x.s}" aria-label="${L('Sesli oku', 'Read aloud')}">${icon('speaker')}</button></div>`) : html`<p class="small muted">${L('Bu kelime akademi paketindeki örnek cümlelerde geçmiyor. Kendi cümleni yazabilir ya da AI şeridinden örnek isteyebilirsin.', 'This word does not appear in the pack’s example sentences. Write your own, or ask the AI strip for examples.')}</p>`}</div>
    <div class="card" style="margin-top:10px"><label class="field"><span>${L('Kendi cümlen', 'Your own sentence')}</span><textarea class="input" id="wlT" rows="2" lang="${lang}"></textarea></label><div class="row" style="gap:6px;margin-top:6px"><button class="btn primary sm" id="wlS">${L('Kaydet', 'Save')}</button><span class="tiny muted" id="wlM"></span></div>
      ${mine.length ? html`<ul class="small" style="margin:8px 0 0;padding-left:1.1em">${mine.slice(-5).map((x) => html`<li lang="${lang}">${x.text}</li>`)}</ul>` : ''}</div>`);
  $$('[data-say]', el).forEach((b) => (b.onclick = () => sayOnce(b.dataset.say, lang)));
  $('#wlS', el).onclick = async () => { const t = $('#wlT', el).value.trim(); if (!t) return; await db.put('sessions', { id: 'prod_' + Date.now().toString(36), kind: 'production', lang, word, text: t, at: new Date().toISOString() }); $('#wlM', el).textContent = has(t) ? L('Kaydedildi.', 'Saved.') : L('Kaydedildi; ama cümlede “' + word + '” geçmiyor.', 'Saved — but “' + word + '” is not in it.'); wordLab(el, word, { lang, P }); };
}
export const genderLabel = (g) => ({ m: L('eril', 'masculine'), f: L('dişil', 'feminine'), mf: L('eril/dişil', 'masc./fem.') }[g] || g);
function localCard(v, lang, prof) {
  return html`<div class="card la-word" style="margin-bottom:var(--s-4)">
    <div class="row between"><div><div class="headword" lang="${lang}">${v.f}</div><div class="small ink2">${v.ipa ? html`<span class="ipa">/${ipaFor(v.ipa, lang, prof.region)}/</span>` : ''} ${v.pos} ${v.g ? '· ' + genderLabel(v.g) : ''} ${v.pl ? html`· ${L('çoğul', 'pl.')} <span lang="${lang}">${v.pl}</span>` : ''} · ${v.lvl}</div></div>
      <button class="icon-btn" data-say aria-label="${L('Sesli oku', 'Read aloud')}">${icon('speaker')}</button></div>
    <p class="def">${v.tr}</p>
    ${v.ex ? html`<p class="small"><em lang="${lang}">${v.ex}</em><br><span class="muted">${v.exTr}</span></p>` : ''}
    <div class="row" style="gap:6px;flex-wrap:wrap">${provenance('editorial')}<a class="chip" href="${wiktLink(v.l, lang)}" target="_blank" rel="noopener">${icon('external')}Wiktionary</a></div></div>`;
}
function bindLocal(root, v, lang, prof) { root.querySelector('[data-say]')?.addEventListener('click', () => sayOnce(v.f, lang, { region: prof.region })); }

// ─────────────────────────── Vocabulary learning screen ───────────────────────────
// Persistent actions: I know it · I'm learning it · Show again · Next word · Make card · Favourite.
// Only "learning"/"known" decisions count towards the daily target; browsing with "Next" never
// enrols a word in FSRS.
async function words(el, params, { lang, P, prof }) {
  const states = await wordStates(lang);
  const lvl = prof.level, mode = params[0] || 'new';
  const has = (w) => states.has(senseKey(lang, w, 0));
  let queue;
  if (mode === 'fav') queue = P.vocab.filter((v) => states.get(senseKey(lang, v.l, 0))?.fav);
  else if (mode === 'learning') queue = P.vocab.filter((v) => states.get(senseKey(lang, v.l, 0))?.state === 'learning');
  else {
    const fit = (v) => lvlIdx(v.lvl) <= lvlIdx(lvl);
    queue = [...P.vocab.filter((v) => fit(v) && !has(v.l)), ...P.vocab.filter((v) => !fit(v) && !has(v.l))];
    // After the curated words: frequency-list words (meaning fetched live from Wiktionary).
    const curated = new Set(P.vocab.map((v) => v.l.toLocaleLowerCase(lang)));
    const fq = freqList(lang).filter((w) => w.length > 2 && !curated.has(w) && !has(w)).slice(0, 400).map((w) => ({ f: w, l: w, freq: true }));
    queue = queue.concat(fq);
  }
  const today = todayKey();
  let count = [...states.values()].filter((s) => s.countedOn === today).length;
  let i = 0;
  const target = prof.daily.target;
  const drawTop = () => html`<div class="row between" style="align-items:center;margin-bottom:10px;gap:10px;flex-wrap:wrap">
      <div class="seg">${[['new', L('Yeni', 'New')], ['learning', L('Öğrendiklerim', 'Learning')], ['fav', L('Favoriler', 'Favourites')]].map(([m, t]) => html`<a href="#/la/${lang}/words/${m}" class="seg-a ${mode === m ? 'on' : ''}" ${mode === m ? raw('aria-current="true"') : ''}>${t}</a>`)}</div>
      <div class="small" id="tgt">${prof.daily.paused ? L('Yeni kelimeler duraklatıldı', 'New words paused') : L(`Günlük hedef: ${count}/${target}`, `Daily target: ${count}/${target}`)}</div></div>`;
  const draw = async () => {
    stopAll();
    const v = queue[i];
    if (!v) { el.innerHTML = String(html`${drawTop()}${emptyState(L('Bu listede kelime kalmadı', 'No more words in this list'), L('Sınırsız Kelime bölümünden sıklık bantlarına ve Wiktionary kategorilerine geçebilirsin.', 'Continue with frequency bands and Wiktionary categories in Infinite Vocabulary.'), html`<a class="btn primary" href="#/la/${lang}/discover/freq">${L('Sıklık bantları', 'Frequency bands')}</a>`)}`); return; }
    const st = states.get(senseKey(lang, v.l, 0)) || {};
    laCtx({ word: v.f, def: v.tr || '' });
    el.innerHTML = String(html`${drawTop()}
      ${count >= target && !prof.daily.paused && mode === 'new' ? html`<div class="notice ok" style="margin-bottom:10px">${icon('ok')}<div class="grow">${L('Bugünkü hedefe ulaştın. Devam edebilirsin; fazladan kelimeler yarının tekrar yükünü artırır.', 'You reached today’s target. You can continue; extra words add to tomorrow’s review load.')}</div></div>` : ''}
      <article class="card la-word la-learn" aria-live="polite">
        <div class="row between" style="align-items:flex-start"><div class="grow"><div class="headword xl" lang="${lang}">${v.f}</div>
          <div class="small ink2" id="meta">${v.ipa ? html`<span class="ipa">/${ipaFor(v.ipa, lang, prof.region)}/</span> · ` : ''}${v.pos || ''} ${v.g ? '· ' + genderLabel(v.g) : ''} ${v.pl ? html`· ${L('çoğul', 'pl.')} <span lang="${lang}">${v.pl}</span>` : ''} ${v.lvl ? '· ' + v.lvl : ''}</div></div>
          <button class="icon-btn" id="say" aria-label="${L('Sesli oku', 'Read aloud')}">${icon('speaker')}</button></div>
        <div id="meaning">${v.freq ? spinner(L('Anlam Wiktionary’den getiriliyor…', 'Fetching meaning from Wiktionary…')) : html`<p class="def">${v.tr}</p>${v.ex ? html`<p class="small"><em lang="${lang}">${v.ex}</em> <button class="icon-btn sm" id="sayEx" aria-label="${L('Örneği oku', 'Read example')}">${icon('speaker')}</button><br><span class="muted">${v.exTr}</span></p>` : ''}`}</div>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${v.freq ? provenance('freq') : provenance('editorial')}<a class="chip" href="${wiktLink(v.l, lang)}" target="_blank" rel="noopener">${icon('external')}Wiktionary</a>${st.state ? html`<span class="badge b">${st.state}</span>` : ''}${st.fav ? html`<span class="badge">★</span>` : ''}</div>
      </article>
      <div class="la-actions" role="group" aria-label="${L('Kelime eylemleri', 'Word actions')}">
        <button class="btn" data-act="known">${icon('check')}${L('Biliyorum', 'I know it')}</button>
        <button class="btn primary" data-act="learning">${icon('brain')}${L('Öğreniyorum', 'Learning')}</button>
        <button class="btn" data-act="again">${icon('repeat')}${L('Tekrar göster', 'Show again')}</button>
        <button class="btn" data-act="next">${L('Sonraki kelime', 'Next word')}${icon('chevron')}</button>
        <button class="btn ghost" data-act="card">${icon('plus')}${L('Kart oluştur', 'Make card')}</button>
        <button class="btn ghost ${st.fav ? 'on' : ''}" data-act="fav" aria-pressed="${!!st.fav}">${icon('star')}${st.fav ? L('Favoride', 'Favourite') : L('Favoriye ekle', 'Favourite')}</button>
      </div>
      <p class="tiny muted" style="margin-top:8px">${L('“Sonraki kelime” yalnız göz atar; kelime tekrara eklenmez ve hedefe sayılmaz. “Öğreniyorum” FSRS kartı oluşturur.', '“Next word” only browses: the word is not enrolled in reviews and does not count towards the target. “Learning” creates an FSRS card.')} ${i + 1}/${queue.length}</p>`);
    let meaning = v.tr || '';
    if (v.freq) {
      const entry = await lookup(v.l, lang).catch(() => null); const sum = summarize(entry);
      const box = $('#meaning', el); if (!box) return;
      if (sum && sum.defs.length) {
        meaning = sum.defs.slice(0, 3).map((d) => d.def).join(' · ');
        laCtx({ word: v.f, def: meaning });
        box.innerHTML = String(html`<ol class="def-list small">${sum.defs.slice(0, 4).map((d) => html`<li><span class="muted">${d.pos}</span> ${d.def}</li>`)}</ol><p class="tiny muted">${L('Tanımlar Wiktionary’den (İngilizce) — Türkçe karşılık için Sözlük ekranında AI’ya sorabilirsin.', 'Definitions from Wiktionary (English) — for a Turkish gloss ask the AI from the Dictionary screen.')}</p>`);
        const m = $('#meta', el); if (m && (sum.gender || sum.ipa?.[0])) m.textContent = [sum.ipa?.[0]?.ipa, sum.gender && genderLabel(sum.gender), sum.plural && (L('çoğul ', 'pl. ') + sum.plural)].filter(Boolean).join(' · ');
      } else box.innerHTML = String(html`<p class="small muted">${entry && !entry.found ? L('Wiktionary’de bu dil için giriş bulunamadı (çekimli biçim ya da özel ad olabilir).', 'No Wiktionary entry for this language (it may be an inflected form or a name).') : L('Wiktionary’ye ulaşılamadı; çevrimdışı olabilirsin.', 'Could not reach Wiktionary; you may be offline.')}</p>`);
    }
    $('#say', el).onclick = () => sayOnce(v.f, lang, { region: prof.region });
    $('#sayEx', el)?.addEventListener('click', () => sayOnce(v.ex, lang, { region: prof.region }));
    $$('[data-act]', el).forEach((b) => (b.onclick = async () => {
      const act = b.dataset.act; b.disabled = true;
      try {
        if (act === 'known' || act === 'learning') {
          const first = !st.countedOn;
          const ns = await setWordState(lang, v.l, 0, { state: act, src: v.freq ? 'freq' : 'editorial', ...(first ? { countedOn: today } : {}) });
          states.set(ns.id, ns);
          if (first) count++;
          if (act === 'learning') await toDeck({ lang, sub: 'vocab', front: v.f, back: meaning, ref: `la:${lang}:${v.l}`, extra: { example: v.ex || '', exTr: v.exTr || '', ipa: v.ipa || '', src: v.freq ? 'wiktionary' : 'editorial' } });
          i++; draw();
        } else if (act === 'again') { queue.splice(Math.min(queue.length, i + 4), 0, v); i++; draw(); }
        else if (act === 'next') { i++; draw(); }
        else if (act === 'card') { await toDeck({ lang, sub: 'vocab', front: v.f, back: meaning, ref: `la:${lang}:${v.l}`, extra: { example: v.ex || '', src: v.freq ? 'wiktionary' : 'editorial' } }); b.disabled = false; }
        else if (act === 'fav') { const ns = await setWordState(lang, v.l, 0, { fav: !st.fav }); states.set(ns.id, ns); draw(); }
      } catch (e) { toast(L('Kaydedilemedi: ', 'Could not save: ') + e.message, 'bad'); b.disabled = false; }
    }));
  };
  draw();
}

// ─────────────────────────── Grammar ───────────────────────────
async function grammar(el, params, { lang, P, prof }) {
  const done = await kvGet(`la:${lang}:gdone`, []);
  const id = params[0];
  if (id === 'ai') return X.lessonGen(el, params.slice(1), ctx);
  const aiLessons = await kvGet(`la:${lang}:ailessons`, []);
  if (id && id.startsWith('ai-')) { const g0 = aiLessons.find((x) => x.id === id); if (g0) return lessonView(el, g0, lang, prof, done, null, true); }
  if (!id) {
    el.innerHTML = String(html`<div class="row between" style="gap:8px;flex-wrap:wrap"><p class="small muted">${provenance('editorial')} ${L('Açıklamalar Türkçe; örnekler sesli dinlenebilir. Her dersin sonunda alıştırma vardır.', 'Explanations in Turkish; examples can be played aloud. Every lesson ends with exercises.')}</p><a class="btn sm" href="#/la/${lang}/grammar/ai">${icon('spark')}${L('Uyarlanabilir ders üret (AI)', 'Generate an adaptive lesson (AI)')}</a></div>
      ${aiLessons.length ? html`<h2 class="section-title">${L('AI ile üretilmiş derslerin', 'Your AI-generated lessons')}</h2><div class="card">${aiLessons.map((g) => html`<a class="list-row" href="#/la/${lang}/grammar/${g.id}"><span class="grow"><b lang="${lang}">${g.t}</b><div class="small muted">${g.tt || ''}</div></span>${provenance('ai')}<span class="badge">${g.lvl}</span></a>`)}</div>` : ''}
      ${LEVELS.filter((l) => P.grammar.some((g) => g.lvl === l)).map((l) => html`<h2 class="section-title">${l}</h2><div class="card">${P.grammar.filter((g) => g.lvl === l).map((g) => html`<a class="list-row" href="#/la/${lang}/grammar/${g.id}"><span class="grow"><b lang="${lang}">${g.t}</b><div class="small muted">${g.tt}</div></span>${done.includes(g.id) ? html`<span class="badge a">${icon('check')}${L('tamam', 'done')}</span>` : html`<span class="tiny muted">${g.q.length} ${L('soru', 'questions')}</span>`}</a>`)}</div>`)}`);
    return;
  }
  const g = P.grammar.find((x) => x.id === id);
  if (!g) { el.innerHTML = String(html`${back(lang, 'grammar', L('Dil bilgisi', 'Grammar'))}<p>${L('Ders bulunamadı.', 'Lesson not found.')}</p>`); return; }
  const idx = P.grammar.indexOf(g);
  return lessonView(el, g, lang, prof, done, P.grammar[idx + 1], false);
}
function lessonView(el, g, lang, prof, done, nxt, isAI) {
  laCtx({ lesson: `${g.t} — ${g.tt} (${g.lvl})`, lessonText: `${g.body}\nExamples: ${g.ex.map(([a, b]) => a + ' = ' + b).join(' | ')}` });
  const lv = T.levelLabel(prof);
  el.innerHTML = String(html`${back(lang, 'grammar', L('Dil bilgisi', 'Grammar'))}
    <article class="la-lesson"><div class="eyebrow">${L('Ders', 'Lesson')} ${g.lvl} · ${T.lessonFit(g.lvl, prof)} · <span class="muted">${L('Çalışma düzeyin', 'Your study level')} ${lv.level} (${lv.src})</span></div><h2 lang="${lang}">${g.t}</h2><p class="small muted">${g.tt}</p>${isAI ? html`<p>${provenance('ai')} <span class="tiny muted">${L('Bu ders yapay zekâ ile üretildi ve yapısı doğrulandı; içerik editoryal olarak kontrol edilmedi.', 'This lesson was generated by AI and its structure validated; the content was not editorially reviewed.')}</span></p>` : ''}
      <nav class="lesson-steps" aria-label="${L('Ders adımları', 'Lesson steps')}"><a href="#ls-learn" data-jump="ls-learn">1 · ${L('Öğren', 'Learn')}</a><a href="#ls-try" data-jump="ls-try">2 · ${L('Dene', 'Try')}</a><a href="#ls-own" data-jump="ls-own">3 · ${L('Kendi cümleni kur', 'Build your own sentence')}</a></nav>
      <section id="ls-learn"><h3>1 · ${L('Öğren', 'Learn')}</h3><div class="prose">${raw(md(g.body))}</div>
      <h4>${L('Örnekler', 'Examples')}</h4><div class="card">${g.ex.map(([a, b], k) => html`<div class="list-row"><button class="icon-btn" data-ex="${k}" aria-label="${L('Sesli oku', 'Read aloud')}">${icon('speaker')}</button><div class="grow"><div lang="${lang}">${a}</div><div class="small muted">${b}</div></div><button class="icon-btn" data-card="${k}" aria-label="${L('Karta ekle', 'Add card')}" title="${L('Karta ekle', 'Add card')}">${icon('plus')}</button></div>`)}</div></section>
      <section id="ls-try"><h3>2 · ${L('Dene', 'Try')}</h3><p class="tiny muted">${L('Ders, alıştırmaların en az %60’ı doğru olunca tamamlanır; yalnızca açmak saymaz.', 'The lesson is complete when at least 60% of the exercises are right; opening it does not count.')}</p><div id="quiz"></div></section>
      <section id="ls-own"><h3>3 · ${L('Kendi cümleni kur', 'Build your own sentence')}</h3>
        <p class="small">${L('Bu yapıyla kendi hayatından bir cümle yaz.', 'Write a sentence about your own life with this structure.')}</p>
        <textarea class="input" id="own" rows="2" lang="${lang}" aria-label="${L('Cümlen', 'Your sentence')}"></textarea>
        <div class="row" style="gap:8px;margin-top:6px;flex-wrap:wrap"><button class="btn sm primary" id="ownSave">${icon('check')}${L('Kaydet', 'Save')}</button><span class="tiny muted" id="ownMsg"></span></div>
        <div id="ownList"></div></section>
      <div class="row" style="gap:8px;margin-top:var(--s-5);flex-wrap:wrap">
        <a class="btn primary" href="#/la/${lang}/professor/lesson/${g.id}">${icon('goal')}${L('Bu dersi çalış (AI)', 'Study this lesson (AI)')}</a>
        <a class="btn" href="#/la/${lang}/speak">${icon('chat')}${L('Serbest konuş', 'Free conversation')}</a>
        <a class="btn ghost" href="#/la/${lang}/professor/grammar/${g.id}">${icon('spark')}${L('Profesöre sor', 'Ask the professor')}</a>${nxt ? html`<a class="btn" href="#/la/${lang}/grammar/${nxt.id}">${L('Sonraki ders', 'Next lesson')}: ${nxt.t}${icon('chevron')}</a>` : ''}</div>
    </article>`);
  $$('[data-jump]', el).forEach((a) => (a.onclick = (e) => { e.preventDefault(); $('#' + a.dataset.jump, el)?.scrollIntoView({ block: 'start' }); }));
  $$('[data-ex]', el).forEach((b) => (b.onclick = () => sayOnce(g.ex[b.dataset.ex][0], lang, { region: prof.region })));
  $$('[data-card]', el).forEach((b) => (b.onclick = () => { const [a, t] = g.ex[b.dataset.card]; toDeck({ lang, sub: 'grammar', front: a, back: `${t}\n— ${g.t}`, ref: `la:${lang}:g:${g.id}:${b.dataset.card}` }); }));
  const drawOwn = async () => { const mine = (await db.byIndex('sessions', 'kind', 'production')).filter((x) => x.lang === lang && x.lesson === g.id).slice(-3); $('#ownList', el).innerHTML = mine.length ? String(html`<ul class="small" style="margin:6px 0 0;padding-left:1.1em">${mine.map((x) => html`<li lang="${lang}">${x.text}</li>`)}</ul>`) : ''; };
  $('#ownSave', el).onclick = async () => { const t = $('#own', el).value.trim(); if (!t) { $('#own', el).focus(); return; } await db.put('sessions', { id: 'prod_' + Date.now().toString(36), kind: 'production', lang, lesson: g.id, text: t, at: new Date().toISOString() }); $('#own', el).value = ''; $('#ownMsg', el).textContent = L('Kaydedildi. “Bu dersi çalış” ile AI’ya kontrol ettirebilirsin.', 'Saved. Use “Study this lesson” to have the AI check it.'); drawOwn(); };
  drawOwn();
  quiz($('#quiz', el), g.q, lang, { cat: 'grammar', item: g.id, onDone: async (score) => {
    if (!isAI && score >= 0.6 && !done.includes(g.id)) { done.push(g.id); await kvSet(`la:${lang}:gdone`, done); toast(L('Ders tamamlandı olarak işaretlendi.', 'Lesson marked as completed.'), 'ok'); }
  } });
}

// Generic quiz: multiple-choice when options exist, typed answers otherwise (accent-aware).
// A wrong answer shows the right one, why, and what the learner's choice would actually mean; when the item
// has a `retry`, “Bir daha dene” tests the same rule in a new context, then the learner may write their own
// sentence. First error, assisted and independent success are recorded separately.
export function quiz(host, qs, lang, { cat = 'grammar', item = '', onDone } = {}) {
  let k = 0, right = 0; const tally = { firstWrong: 0, assisted: 0, independent: 0 };
  let assisted = false;
  const onAssist = () => { assisted = true; };
  document.addEventListener('verbum:assisted', onAssist);
  addEventListener('hashchange', () => document.removeEventListener('verbum:assisted', onAssist), { once: true });
  const ask = (q, { label = '', onAnswer }) => {
    const opts = q.o ? shuffle(q.o.slice()) : null;
    assisted = false;
    exerciseCtx(`${q.q}${q.o ? ' — options: ' + q.o.join(' / ') : ''}`);
    host.innerHTML = String(html`<div class="card"><div class="tiny muted">${label || `${k + 1}/${qs.length}`}</div><p class="la-q" lang="${lang}">${q.q}</p>
      ${opts ? html`<div class="options">${opts.map((o, n) => html`<button class="option" data-oi="${n}"><span class="key">${n + 1}</span><span lang="${lang}">${o}</span></button>`)}</div>`
        : html`<form id="qf" class="row" style="gap:8px"><input class="input grow" id="qa" lang="${lang}" autocomplete="off" autocapitalize="none" aria-label="${L('Cevabın', 'Your answer')}"><button class="btn primary">${L('Kontrol et', 'Check')}</button></form>`}
      <div id="fb" aria-live="polite"></div></div>`);
    // Options are evaluated by their id (index), never by comparing rendered text.
    if (opts) $$('[data-oi]', host).forEach((b) => (b.onclick = () => { const pickd = opts[Number(b.dataset.oi)], ok = pickd === q.a; $$('[data-oi]', host).forEach((x) => { x.disabled = true; x.classList.add(opts[Number(x.dataset.oi)] === q.a ? 'right' : x === b ? 'wrong' : 'dim'); }); onAnswer(ok, false, pickd); }));
    else $('#qf', host).onsubmit = (e) => { e.preventDefault(); const v = $('#qa', host).value; if (!v.trim()) return; const r = check(v, q.a, lang); $('#qa', host).disabled = true; onAnswer(r.ok, r.accentOnly, v); };
  };
  const next = () => { k++; step(); };
  const ownSentence = (q) => {
    $('#fb', host).insertAdjacentHTML('beforeend', String(html`<div class="own-mini" style="margin-top:10px"><label class="field"><span>${L('Şimdi kendi cümleni kur (aynı kural)', 'Now build your own sentence (same rule)')}</span><textarea class="input" id="ownQ" rows="2" lang="${lang}"></textarea></label><div class="row" style="gap:6px"><button class="btn sm primary" id="ownQs">${L('Kaydet ve devam', 'Save and continue')}</button><button class="btn sm ghost" id="ownQk">${L('Atla', 'Skip')}</button></div></div>`));
    $('#ownQ', host).focus({ preventScroll: true });
    $('#ownQs', host).onclick = async () => { const t = $('#ownQ', host).value.trim(); if (t) await db.put('sessions', { id: 'prod_' + Date.now().toString(36), kind: 'production', lang, lesson: item, text: t, rule: q.retry?.q || q.q, at: new Date().toISOString() }); next(); };
    $('#ownQk', host).onclick = next;
  };
  const step = () => {
    if (k >= qs.length) {
      document.removeEventListener('verbum:assisted', onAssist);
      host.innerHTML = String(html`<div class="feedback ${right / qs.length >= 0.6 ? 'ok' : ''}"><div class="verdict">${right}/${qs.length}</div>
        <ul class="tiny" style="margin:6px 0;padding-left:1.1em"><li>${L('İlk denemede hata', 'Wrong on first try')}: ${tally.firstWrong}</li><li>${L('Yeniden denemede yardımla doğru', 'Right on retry, with help')}: ${tally.assisted}</li><li>${L('Yeniden denemede kendi başına doğru', 'Right on retry, on your own')}: ${tally.independent}</li></ul>
        <p class="small">${right / qs.length >= 0.6 ? L('İyi iş.', 'Well done.') : L('Bir kez daha denemek yararlı olur; yanlışların Hata Analizi’ne kaydedildi.', 'Worth another try; your mistakes were logged in Mistake Intelligence.')}</p><button class="btn sm" id="again">${icon('refresh')}${L('Yeniden', 'Again')}</button></div>`);
      $('#again', host).onclick = () => { k = 0; right = 0; Object.keys(tally).forEach((x) => (tally[x] = 0)); step(); }; onDone?.(right / qs.length); return;
    }
    const q = qs[k];
    ask(q, { onAnswer: async (ok, accentOnly, given) => {
      const helped = assisted;
      if (ok) right++;
      else { tally.firstWrong++; await recordMistake(lang, accentOnly ? 'spelling' : q.cat || cat, item + ':' + k, `${given} → ${[].concat(q.a)[0]}`); }
      await recordAttempt(lang, item + ':' + k, { first: ok ? (helped ? 'assisted' : 'right') : 'wrong' });
      exerciseCtx(`${q.q} — my answer: ${given}`, [].concat(q.a)[0]);
      const meant = !ok && q.wn && q.wn[given];
      $('#fb', host).innerHTML = String(html`<div class="feedback ${ok ? 'ok' : 'bad'}"><div class="verdict">${ok ? html`${icon('check')} ${L('Doğru', 'Correct')}` : accentOnly ? html`${icon('warn')} ${L('Neredeyse — aksan/işaret hatası', 'Almost — accent/diacritic error')}` : html`${icon('x')} ${L('Doğru cevap', 'Correct answer')}: <span lang="${lang}">${[].concat(q.a)[0]}</span>`}</div>
        ${q.w ? html`<p class="small">${q.w}</p>` : ''}${meant ? html`<p class="small"><b>${L('Senin seçimin', 'Your choice')}:</b> ${meant}</p>` : ''}
        <div class="row" style="gap:8px;flex-wrap:wrap">${!ok && q.retry ? html`<button class="btn sm primary" id="retry">${icon('repeat')}${L('Bir daha dene', 'Try again')}</button><button class="btn sm ghost" id="nx">${L('Geç', 'Skip')}</button>` : html`<button class="btn sm primary" id="nx">${L('Devam', 'Continue')}${icon('chevron')}</button>`}</div></div>`);
      $('#nx', host).onclick = next;
      ($('#retry', host) || $('#nx', host)).focus({ preventScroll: true });
      // Optional: move on by itself after a correct answer (Settings → Appearance).
      if (ok && state.settings.practice?.autoAdvance) { const at = k; setTimeout(() => { if (k === at && host.isConnected && $('#nx', host)) next(); }, 1400); }
      $('#retry', host)?.addEventListener('click', () => {
        ask(q.retry, { label: L('Bir daha dene · yeni bağlam', 'Try again · new context'), onAnswer: async (ok2, acc2, given2) => {
          const how = ok2 ? (assisted ? 'assisted' : 'independent') : 'wrong';
          if (how === 'assisted') tally.assisted++; else if (how === 'independent') tally.independent++;
          await recordAttempt(lang, item + ':' + k, { first: 'wrong', retry: how });
          exerciseCtx(`${q.retry.q} — my answer: ${given2}`, q.retry.a);
          $('#fb', host).innerHTML = String(html`<div class="feedback ${ok2 ? 'ok' : 'bad'}"><div class="verdict">${ok2 ? html`${icon('check')} ${how === 'assisted' ? L('Doğru (yardımla)', 'Correct (with help)') : L('Doğru — kendi başına', 'Correct — on your own')}` : html`${icon('x')} ${L('Doğrusu', 'Correct answer')}: <span lang="${lang}">${q.retry.a}</span>`}</div>${q.retry.w ? html`<p class="small">${q.retry.w}</p>` : ''}</div>`);
          ownSentence(q);
        } });
      });
    } });
  };
  step();
}

// ─────────────────────────── Conjugation studio ───────────────────────────
// Editorial usage notes for the tense pairs learners most often confuse (standard grammar, no examples invented
// beyond textbook sentences).
const CMP_NOTE = {
  es: { 'preterito+imperfecto': 'İndefinido bitmiş, sınırları belli bir olayı anlatır (<i>Ayer tuve una reunión.</i> — Dün bir toplantım oldu). İmperfecto süreci, alışkanlığı ya da arka planı anlatır (<i>De niño tenía un perro.</i> — Çocukken bir köpeğim vardı). Türkçedeki “-di” / “-iyordu, -erdi” ayrımına benzer.', 'perfecto+preterito': 'Perfecto compuesto, içinde bulunulan zaman dilimine bağlı geçmişi (<i>Hoy he comido</i>), indefinido kapanmış zamanı (<i>Ayer comí</i>) anlatır; Latin Amerika’da indefinido daha yaygındır.' },
  fr: { 'passe_compose+imparfait': 'Passé composé tamamlanmış olayı (<i>J’ai eu un accident.</i>), imparfait süreç, alışkanlık ve betimlemeyi (<i>J’avais un chien.</i>) anlatır.' },
  it: { 'passato_prossimo+imperfetto': 'Passato prossimo tamamlanmış olayı (<i>Ho avuto un incidente.</i>), imperfetto süreç, alışkanlık ve betimlemeyi (<i>Avevo un cane.</i>) anlatır.' },
};
async function conj(el, params, { lang, prof }) {
  const mode = params[0] || 'table';
  const verbs = VERBS[lang] || [];
  const tabs = html`<div class="seg" style="margin-bottom:var(--s-4)">${[['table', L('Tablo', 'Table')], ['drill', L('Alıştırma', 'Drill')], ['compare', L('Karşılaştır', 'Compare')]].map(([m, t]) => html`<a href="#/la/${lang}/conj/${m}" class="seg-a ${mode === m ? 'on' : ''}" ${mode === m ? raw('aria-current="true"') : ''}>${t}</a>`)}</div>`;
  if (lang === 'en') {
    el.innerHTML = String(html`${tabs}<div class="notice">${L('İngilizcede çekim tabloları yerine zaman/görünüş seçimi önemlidir. Bu bölüm yazı odaklı İngilizce dil bilgisi derslerine yönlendirir.', 'In English, tense/aspect choice matters more than conjugation tables. This section links to the writing-focused grammar lessons.')}</div><div class="card" style="margin-top:10px">${ctx.P.grammar.filter((g) => ['perfect', 'conditionals', 'agreement', 'modals', 'reported'].includes(g.id)).map((g) => html`<a class="list-row" href="#/la/en/grammar/${g.id}"><span class="grow"><b>${g.t}</b><div class="small muted">${g.tt}</div></span>${icon('chevron')}</a>`)}</div>`);
    return;
  }
  if (mode === 'compare') return conjCompare(el, tabs, params[1]);
  if (mode === 'drill') return conjDrill(el, tabs, lang, prof);
  const inf = (params[1] || verbs[0][0]).trim();
  const c = conjugate(lang, inf);
  const meaning = c?.tr || verbs.find((v) => v[0] === inf)?.[1] || '';
  const showVos = lang === 'es' && prof.region !== 'es-ES';
  // Focus one tense, or compare two side by side (e.g. tuve / tenía).
  const sel = String(params[2] || '').split('+').filter((id) => c?.tenses[id]);
  const T2 = TENSES[lang];
  const tname = (id) => T2.find((x) => x[0] === id) || [id, '', id, ''];
  if (c) laCtx({ word: c.inf, text: `${c.inf} (${meaning}); auxiliary ${c.aux}; participle ${c.pp}. ` + TENSES[lang].filter(([id]) => c.tenses[id]).slice(0, 6).map(([id, , native]) => `${native}: ${c.tenses[id].filter(Boolean).join(', ')}`).join('; ') });
  el.innerHTML = String(html`${tabs}
    <form class="search-field" id="cf" style="margin-bottom:10px">${icon('search')}<input class="input" id="cq" list="vlist" lang="${lang}" value="${inf}" aria-label="${L('Mastar', 'Infinitive')}" autocomplete="off" autocapitalize="none"><datalist id="vlist">${verbs.map(([v, t]) => html`<option value="${v}">${t}</option>`)}</datalist><button class="btn primary sm">${L('Çek', 'Conjugate')}</button></form>
    ${!c ? html`<div class="notice warn">${L('Bu mastar tanınamadı. Mastar biçimini yaz (ör. parler, finire, hablar).', 'This infinitive was not recognised. Type the infinitive form (e.g. parler, finire, hablar).')}</div>` : html`
    <div class="card"><div class="row between" style="align-items:center"><div><div class="headword" lang="${lang}">${c.inf}</div><div class="small ink2">${meaning ? meaning + ' · ' : ''}${lang === 'fr' ? c.group + L('. grup', ' group') : c.group || ''}${c.irregular ? ' · ' + L('düzensiz', 'irregular') : ''}${c.reflexive ? ' · ' + L('dönüşlü', 'reflexive') : ''} · ${L('yardımcı', 'auxiliary')}: <b lang="${lang}">${c.aux}</b> · ${L('ortaç', 'participle')}: <b lang="${lang}">${c.pp}</b>${c.ger ? html` · gerundio: <b lang="${lang}">${c.ger}</b>` : ''}${c.ppr ? html` · ${L('şimdiki ortaç', 'present participle')}: <b lang="${lang}">${c.ppr}</b>` : ''}</div></div>
      <button class="btn sm" id="cCard">${icon('plus')}${L('Karta ekle', 'Add card')}</button></div>
      ${!c.verified ? html`<p class="tiny muted"><span class="badge plain">${L('Kurala göre türetildi', 'Derived by rule')}</span> ${L('Bu fiil bağımsız veritabanıyla doğrulanmadı; biçimler çekim kurallarından üretildi. Şüphede Wiktionary ile karşılaştır.', 'This verb was not checked against the independent database; forms are generated by the conjugation rules. When in doubt, compare with Wiktionary.')}</p>` : ''}
      ${c.verified ? html`<p class="tiny muted">${provenance('verified', 'verbecc')} ${L('Bu fiilin tüm biçimleri test sırasında bağımsız bir çekim veritabanıyla (verbecc) karşılaştırıldı.', 'All forms of this verb were checked against an independent conjugation database (verbecc) during testing.')}</p>` : html`<p class="tiny muted">${provenance('editorial')} ${L('Düzenli kurallarla üretildi; listede olmayan düzensiz bir fiilse Wiktionary’den kontrol et.', 'Generated with the regular rules; if this is an unlisted irregular verb, check Wiktionary.')} <a href="${wiktLink(c.inf, lang)}" target="_blank" rel="noopener">Wiktionary</a></p>`}</div>
    <div class="card conj-tools"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:end">
      <label class="field" style="margin:0"><span>${L('Odakla', 'Focus')}</span><select class="input sm" id="cFocus"><option value="">${L('Tüm zamanlar', 'All tenses')}</option>${T2.filter(([id]) => c.tenses[id]).map(([id, , n]) => html`<option value="${id}" ${sel.length === 1 && sel[0] === id ? 'selected' : ''}>${n}</option>`)}</select></label>
      <label class="field" style="margin:0"><span>${L('Karşılaştır', 'Compare')}</span><span class="row" style="gap:4px"><select class="input sm" id="cA">${T2.filter(([id]) => c.tenses[id]).map(([id, , n]) => html`<option value="${id}" ${(sel[0] || (lang === 'es' ? 'preterito' : lang === 'fr' ? 'passe_compose' : 'passato_prossimo')) === id ? 'selected' : ''}>${n}</option>`)}</select><select class="input sm" id="cB">${T2.filter(([id]) => c.tenses[id]).map(([id, , n]) => html`<option value="${id}" ${(sel[1] || (lang === 'es' ? 'imperfecto' : lang === 'fr' ? 'imparfait' : 'imperfetto')) === id ? 'selected' : ''}>${n}</option>`)}</select><button class="btn sm" id="cCmp">${icon('grid')}${L('Yan yana', 'Side by side')}</button></span></label></div></div>
    ${sel.length === 2 ? html`<section class="card conj-cmp"><h4 lang="${lang}">${tname(sel[0])[2]} <span class="muted">↔</span> ${tname(sel[1])[2]}</h4>
      <table class="conj-tbl"><thead><tr><th></th><th lang="${lang}">${tname(sel[0])[2]}</th><th lang="${lang}">${tname(sel[1])[2]}</th></tr></thead><tbody>${PERSONS[lang].map((pp, i) => c.tenses[sel[0]][i] || c.tenses[sel[1]][i] ? html`<tr><td class="muted small">${pp}</td><td lang="${lang}">${c.tenses[sel[0]][i] || '—'}</td><td lang="${lang}">${c.tenses[sel[1]][i] || '—'}</td></tr>` : '')}</tbody></table>
      ${CMP_NOTE[lang]?.[sel.join('+')] || CMP_NOTE[lang]?.[[...sel].reverse().join('+')] ? html`<p class="small" style="margin-top:8px">${provenance('editorial')} ${raw(CMP_NOTE[lang][sel.join('+')] || CMP_NOTE[lang][[...sel].reverse().join('+')])}</p>` : html`<p class="tiny muted">${L('Bu ikili için editoryal kullanım notu yok; farkı AI şeridinden “Düzensizlikleri açıkla” ya da “Sor” ile isteyebilirsin.', 'No editorial usage note for this pair; ask the AI strip for the difference.')}</p>`}
      <a class="btn ghost sm" href="#/la/${lang}/conj/table/${encodeURIComponent(c.inf)}">${L('Tüm zamanlara dön', 'Back to all tenses')}</a></section>` : ''}
    <div class="conj-grid ${sel.length === 1 ? 'focus' : ''}" ${sel.length === 2 ? 'hidden' : ''}>${TENSES[lang].filter(([id]) => c.tenses[id] && (sel.length !== 1 || sel[0] === id)).map(([id, mood, native, tr]) => html`<section class="card conj-t"><div class="eyebrow" lang="${lang}">${mood}</div><h4 lang="${lang}">${native} <span class="muted small">· ${tr}</span></h4>
      <table class="conj-tbl"><tbody>${c.tenses[id].map((f, i) => f ? html`<tr><td lang="${lang}">${withPronoun(lang, i, f, id)}</td><td><button class="icon-btn sm" data-say="${withPronoun(lang, i, f, id)}" aria-label="${L('Sesli oku', 'Read aloud')}">${icon('speaker')}</button></td></tr>` : '')}</tbody></table></section>`)}
      ${showVos && c.tenses.vos ? html`<section class="card conj-t"><div class="eyebrow">voseo</div><h4>vos <span class="muted small">· ${L('Rioplatense ve diğerleri', 'Rioplatense and others')}</span></h4><table class="conj-tbl"><tbody><tr><td lang="es">vos ${c.tenses.vos}</td><td class="tiny muted">presente</td></tr>${c.tenses.vos_imperativo ? html`<tr><td lang="es">¡${c.tenses.vos_imperativo}!</td><td class="tiny muted">imperativo</td></tr>` : ''}</tbody></table></section>` : ''}
    </div>`}`);
  $('#cf', el).onsubmit = (e) => { e.preventDefault(); const v = $('#cq', el).value.trim(); if (v) location.hash = `#/la/${lang}/conj/table/${encodeURIComponent(v)}`; };
  $('#cFocus', el)?.addEventListener('change', (e) => { location.hash = `#/la/${lang}/conj/table/${encodeURIComponent(c.inf)}${e.target.value ? '/' + e.target.value : ''}`; });
  $('#cCmp', el)?.addEventListener('click', () => { const a = $('#cA', el).value, b = $('#cB', el).value; if (a === b) { toast(L('İki farklı zaman seç.', 'Pick two different tenses.'), 'warn'); return; } location.hash = `#/la/${lang}/conj/table/${encodeURIComponent(c.inf)}/${a}+${b}`; });
  $$('[data-say]', el).forEach((b) => (b.onclick = () => sayOnce(b.dataset.say, lang, { region: prof.region })));
  $('#cCard', el)?.addEventListener('click', () => { const main = TENSES[lang][0][0]; toDeck({ lang, sub: 'conj', front: `${c.inf} — ${TENSES[lang][0][2]}`, back: c.tenses[main].map((f, i) => withPronoun(lang, i, f, main)).join('\n'), ref: `la:${lang}:conj:${c.inf}:${main}` }); });
}
function conjDrill(el, tabs, lang, prof) {
  const verbs = VERBS[lang];
  const lvl = lvlIdx(prof.level);
  // tenses unlocked by level (A1: present; A2: + past/future; B1: + conditional/subjunctive; B2+: all)
  const allowed = TENSES[lang].filter((t, k) => k < [1, 4, 7, 99, 99, 99][lvl] || lvl >= 3).map((t) => t[0]);
  let right = 0, total = 0;
  const next = () => {
    let c, tid, p, form;
    for (let g = 0; g < 30; g++) {
      const [inf] = verbs[Math.floor(Math.random() * verbs.length)];
      c = conjugate(lang, inf); tid = allowed[Math.floor(Math.random() * allowed.length)];
      if (!c?.tenses[tid]) continue; p = Math.floor(Math.random() * 6); form = c.tenses[tid][p]; if (form) break;
    }
    const t = TENSES[lang].find((x) => x[0] === tid);
    laCtx({ word: c.inf, exercise: `Conjugate ${c.inf} for "${PERSONS[lang][p]}" in ${t[2]}` });
    el.innerHTML = String(html`${tabs}<div class="card"><div class="row between"><span class="eyebrow" lang="${lang}">${t[1]} · ${t[2]}</span><span class="small muted">${right}/${total}</span></div>
      <p class="la-q"><b lang="${lang}">${c.inf}</b> <span class="muted">(${verbs.find((v) => v[0] === c.inf)?.[1] || ''})</span> → <span lang="${lang}">${PERSONS[lang][p]}</span> …</p>
      <form id="df" class="row" style="gap:8px"><input class="input grow" id="da" lang="${lang}" autocomplete="off" autocapitalize="none" aria-label="${L('Çekimli biçim', 'Conjugated form')}"><button class="btn primary">${L('Kontrol et', 'Check')}</button></form><div id="fb"></div>
      <p class="tiny muted">${L('Seviyene göre açık zamanlar', 'Tenses unlocked for your level')}: ${allowed.map((a) => TENSES[lang].find((x) => x[0] === a)[2]).join(', ')}</p></div>`);
    $('#da', el).focus();
    $('#df', el).onsubmit = (e) => {
      e.preventDefault(); const v = $('#da', el).value.trim(); if (!v) return;
      const accepted = [form, withPronoun(lang, p, form, tid)];
      laCtx({ word: c.inf, exercise: `Conjugate ${c.inf} for "${PERSONS[lang][p]}" in ${t[2]} — my answer: ${v}`, answer: withPronoun(lang, p, form, tid) });
      const r = check(v, accepted, lang); total++; if (r.ok) right++; else recordMistake(lang, r.accentOnly ? 'spelling' : 'conj', `${c.inf}:${tid}:${p}`, `${v} → ${form}`);
      $('#fb', el).innerHTML = String(html`<div class="feedback ${r.ok ? 'ok' : ''}"><div class="verdict">${r.ok ? L('Doğru', 'Correct') : r.accentOnly ? L('Aksan hatası', 'Accent error') : L('Doğrusu', 'Correct form')}: <span lang="${lang}">${withPronoun(lang, p, form, tid)}</span></div><div class="row" style="gap:6px"><button class="btn sm" id="sy">${icon('speaker')}</button><button class="btn sm primary" id="nx">${L('Sonraki', 'Next')}${icon('chevron')}</button></div></div>`);
      $('#sy', el).onclick = () => sayOnce(withPronoun(lang, p, form, tid), lang, { region: prof.region });
      $('#nx', el).onclick = next; $('#nx', el).focus();
    };
  };
  next();
}
function conjCompare(el, tabs, rowId) {
  const rows = VERB_COMPARE;
  const r = rows.find((x) => x[0] === rowId) || rows[0];
  const tense = { fr: 'present', it: 'presente', es: 'presente' }, past = { fr: 'passe_compose', it: 'passato_prossimo', es: 'perfecto' };
  const col = (lang, inf0) => { const inf = String(inf0).split(' / ')[0]; const c = conjugate(lang, inf); if (!c) return html`<td class="muted">—</td>`; return html`<td><div class="headword sm" lang="${lang}">${inf0}</div><div class="small" lang="${lang}">${c.tenses[tense[lang]].map((f, i) => withPronoun(lang, i, f, tense[lang])).join(' · ')}</div><div class="tiny muted" lang="${lang}">${withPronoun(lang, 2, c.tenses[past[lang]]?.[2] || '', past[lang])}</div></td>`; };
  el.innerHTML = String(html`${tabs}<p class="small muted">${L('Aynı anlamdaki fiil üç Romans dilde: şimdiki zaman ve bileşik geçmiş (3. tekil). Yardımcı fiil farkına dikkat: İspanyolca her zaman haber kullanır.', 'The same verb in three Romance languages: present tense and compound past (3rd singular). Note the auxiliary: Spanish always uses haber.')}</p>
    <div class="chips" style="margin-bottom:10px">${rows.map((x) => html`<a class="chip ${x === r ? 'on' : ''}" href="#/la/${ctx.lang}/conj/compare/${encodeURIComponent(x[0])}">${x[0]}</a>`)}</div>
    <div class="md-table-wrap"><table class="md-table cmp-conj"><thead><tr><th>Français</th><th>Italiano</th><th>Español</th></tr></thead><tbody><tr>${col('fr', r[1])}${col('it', r[2])}${col('es', r[3])}</tr></tbody></table></div>`);
}

// ─────────────────────────── Sentence lab ───────────────────────────
async function sentences(el, params, { lang, P, prof }) {
  const mode = params[0] || 'gap';
  if (mode === 'word' && params[1]) return wordLab(el, decodeURIComponent(params[1]), { lang, P, prof });
  const lvl = lvlIdx(prof.level);
  const pool = P.sentences.filter((s) => lvlIdx(s.lvl) <= lvl + 1);
  const items = shuffle((pool.length >= 6 ? pool : P.sentences).slice());
  let k = 0, right = 0;
  const tabs = html`<div class="seg" style="margin-bottom:var(--s-4)">${[['gap', L('Boşluk doldur', 'Fill the gap')], ['type', L('Yazarak', 'Type it')], ['order', L('Sırala', 'Reorder')]].map(([m, t]) => html`<a href="#/la/${lang}/sentences/${m}" class="seg-a ${mode === m ? 'on' : ''}" ${mode === m ? raw('aria-current="true"') : ''}>${t}</a>`)}</div>`;
  const step = () => {
    const s = items[k % items.length], g = parseGap(s.s);
    if (!g) { k++; return step(); }
    laCtx({ exercise: `${g.before}____${g.after} (${s.tr}) [${g.cat}]` });
    const top = html`${tabs}<div class="row between"><span class="eyebrow">${s.lvl} · ${g.cat}</span><span class="small muted">${right}/${k}</span></div>`;
    const done = (ok, accentOnly, given) => {
      if (ok) right++; else recordMistake(lang, accentOnly ? 'spelling' : catMap(g.cat), s.s, `${given} → ${g.answer}`);
      laCtx({ exercise: `${g.before}____${g.after} (${s.tr}) — my answer: ${given}`, answer: g.full });
      k++;
      $('#fb', el).innerHTML = String(html`<div class="feedback ${ok ? 'ok' : ''}"><div class="verdict">${ok ? L('Doğru', 'Correct') : accentOnly ? L('Aksan hatası', 'Accent error') : L('Doğrusu', 'Correct')}</div><p lang="${lang}">${g.full}</p><p class="small muted">${s.tr}</p><div class="row" style="gap:6px"><button class="btn sm" id="sy">${icon('speaker')}</button><button class="btn sm ghost" id="mk">${icon('plus')}${L('Karta ekle', 'Add card')}</button><button class="btn sm primary" id="nx">${L('Sonraki', 'Next')}${icon('chevron')}</button></div></div>`);
      $('#sy', el).onclick = () => sayOnce(g.full, lang, { region: prof.region });
      $('#mk', el).onclick = () => toDeck({ lang, sub: 'grammar', front: `${g.before}___${g.after}`, back: `${g.full}\n${s.tr}`, ref: `la:${lang}:s:${s.s}` });
      $('#nx', el).onclick = step; $('#nx', el).focus();
    };
    if (mode === 'order') {
      const words = g.full.split(/\s+/); let picked = [];
      const pool2 = shuffle(words.map((w, n) => ({ w, n })));
      const drawO = () => {
        el.innerHTML = String(html`${top}<div class="card"><p class="small muted">${s.tr}</p><p class="la-built" lang="${lang}" aria-live="polite">${picked.map((p) => p.w).join(' ') || html`<span class="muted">${L('Kelimelere sırayla dokun', 'Tap the words in order')}</span>`}</p>
          <div class="chips">${pool2.map((p, n) => html`<button class="chip" data-p="${n}" ${picked.includes(p) ? 'disabled' : ''} lang="${lang}">${p.w}</button>`)}</div>
          <div class="row" style="gap:6px;margin-top:10px"><button class="btn sm" id="undo">${icon('undo')}${L('Geri al', 'Undo')}</button><button class="btn sm primary" id="chk" ${picked.length === words.length ? '' : 'disabled'}>${L('Kontrol et', 'Check')}</button></div><div id="fb"></div></div>`);
        $$('[data-p]', el).forEach((b) => (b.onclick = () => { picked.push(pool2[b.dataset.p]); drawO(); }));
        $('#undo', el).onclick = () => { picked.pop(); drawO(); };
        $('#chk', el).onclick = () => { const built = picked.map((p) => p.w).join(' '); done(check(built, g.full, lang).ok, false, built); };
      };
      return drawO();
    }
    const opts = shuffle([g.answer, ...g.distract]);
    el.innerHTML = String(html`${top}<div class="card"><p class="la-q" lang="${lang}">${g.before}<span class="gap">____</span>${g.after}</p><p class="small muted">${s.tr}</p>
      ${mode === 'gap' ? html`<div class="options">${opts.map((o, n) => html`<button class="option" data-o="${o}"><span class="key">${n + 1}</span><span lang="${lang}">${o}</span></button>`)}</div>`
        : html`<form id="sf" class="row" style="gap:8px"><input class="input grow" id="sa" lang="${lang}" autocomplete="off" autocapitalize="none" aria-label="${L('Boşluğa gelecek kelime', 'Word for the gap')}"><button class="btn primary">${L('Kontrol et', 'Check')}</button></form>`}<div id="fb"></div></div>`);
    if (mode === 'gap') $$('[data-o]', el).forEach((b) => (b.onclick = () => { $$('[data-o]', el).forEach((x) => { x.disabled = true; x.classList.add(x.dataset.o === g.answer ? 'right' : x === b ? 'wrong' : 'dim'); }); done(b.dataset.o === g.answer, false, b.dataset.o); }));
    else { $('#sa', el).focus(); $('#sf', el).onsubmit = (e) => { e.preventDefault(); const v = $('#sa', el).value; const r = check(v, g.answer, lang); $('#sa', el).disabled = true; done(r.ok, r.accentOnly, v); }; }
  };
  step();
}
// The current exercise keeps the screen's other context (e.g. the lesson it belongs to).
export function exerciseCtx(exercise, answer) { setContext({ ...(state.context || {}), exercise, answer }); }
export const catMap = (c) => ({ prep: 'prep', article: 'article', conj: 'conj', aux: 'conj', agree: 'agreement', tense: 'tense', mood: 'mood', pron: 'vocab', imper: 'mood', passive: 'tense', conn: 'vocab', serestar: 'vocab', gustar: 'agreement', porpara: 'prep', refl: 'conj', periph: 'tense', punct: 'order', relative: 'order', cond: 'mood', order: 'order', inversion: 'order', hedging: 'register', connector: 'vocab', reported: 'tense' }[c] || 'vocab');

export { diffWords, diffHtml, voiceInfo, player, esc };
