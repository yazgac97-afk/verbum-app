import { html, $, esc, debounce, uid } from '../core/util.js';
import { L, state, setContext, toast, setSetting } from '../core/state.js';
import { canSpeak, voicesFor } from '../core/speech.js';
import { icon, spinner, srcBadge } from '../ui/components.js';
import { lookup, summarize, audioUrl } from '../lexicon/lookup.js';
import { db } from '../core/db.js';
import { runAI, saveWord, speak, chainView, anatomyView, uiLang } from './shared.js';
import { foldKey, tokenize } from '../core/turkish.js';
import { langName } from '../lexicon/langcodes.js';
import { learnState, STATE_LABEL, addCard } from '../srs/srs.js';
import { TR_LISTS, EN_LISTS } from '../data/wordlists.js';
import { fuzzy } from '../ui/palette.js';
import { setActions } from '../ui/shortcuts.js';

// LEXICON — signature entry (spec §5): large headword, pronunciation, language, POS, audio, save,
// mastery, concise primary definition, then expandable sections. Smart search with suggestions,
// recents, fuzzy matching, reverse look-up over cached definitions, multilingual results and
// keyboard navigation. Every fact shown comes from a cited dictionary source; AI sections are
// labelled as AI and run only on request.

let wordIndex = null;
async function index() {
  const lex = await db.all('lex');
  const base = new Map();
  Object.entries(TR_LISTS).forEach(([k, v]) => v.words.forEach((w) => base.set('tr:' + w, { w, lang: 'tr', kind: 'list' })));
  Object.entries(EN_LISTS).forEach(([k, v]) => v.words.forEach((w) => base.set('en:' + w, { w, lang: 'en', kind: 'list' })));
  lex.forEach((e) => base.set(e.lang + ':' + e.word, { w: e.word, lang: e.lang, kind: 'cached', at: e.fetchedAt, defs: summarize(e).defs.slice(0, 6).map((d) => d.def).join(' ') }));
  wordIndex = [...base.values()];
  return wordIndex;
}

export async function render(el, params) {
  if (params[0] === '@compare') return compareView(el, params[1] || '', params[2] || (state.settings.lang === 'tr' ? 'tr' : 'en'));
  const word = params[0] || '';
  const lang = params[1] || (state.settings.lang === 'tr' ? 'tr' : 'en');
  await index();
  el.innerHTML = String(html`
    <div class="${word ? '' : 'hero'}" style="${word ? 'margin-bottom:var(--s-6)' : ''}">${word ? '' : html`<div class="eyebrow">${L('Bilgi', 'Knowledge')}</div><h1>${L('Sözlük', 'Lexicon')}</h1><p class="lede">${L('Türkçe, İngilizce ve Fransızca: anlam, telaffuz, örnek ve köken — her bilgi kaynağıyla.', 'Turkish, English and French: meaning, pronunciation, examples and origin — every item with its source.')}</p>`}</div>
    <form id="lexForm" role="search" style="position:relative;margin-bottom:var(--s-8)">
      <div class="search-field xl">${icon('search')}<input class="input" id="q" data-search placeholder="${L('Bir kelime yaz ya da bir anlamı tarif et…', 'Type a word or describe a meaning…')}" value="${word}" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="sugg" aria-autocomplete="list">
        <div class="trail"><div class="seg" role="radiogroup" aria-label="${L('Dil', 'Language')}">${[['tr', 'TR'], ['en', 'EN'], ['fr', 'FR']].map(([v, t]) => html`<button type="button" data-l="${v}" class="${lang === v ? 'on' : ''}" aria-checked="${lang === v}" role="radio">${t}</button>`)}</div><kbd class="hide-m">Ctrl F</kbd></div></div>
      <div class="suggest" id="sugg" role="listbox" hidden></div>
    </form>
    <div id="result"></div>`);
  let curLang = lang;
  const q = $('#q', el), sugg = $('#sugg', el);
  el.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => { curLang = b.dataset.l; el.querySelectorAll('[data-l]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); if (word && b.dataset.l !== lang) location.hash = `#/lexicon/${encodeURIComponent(word)}/${curLang}`; }));
  let items = [], active = -1;
  const go = (w, l) => { sugg.hidden = true; location.hash = `#/lexicon/${encodeURIComponent(w)}/${l}`; };
  const drawSugg = () => {
    const v = q.value.trim();
    const groups = [];
    if (!v) {
      const rec = wordIndex.filter((x) => x.kind === 'cached').sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 6);
      if (rec.length) groups.push([L('Son bakılanlar', 'Recent'), rec]);
    } else {
      const ranked = wordIndex.map((x) => ({ x, sc: fuzzy(v, x.w) })).filter((r) => r.sc > 0).sort((a, b) => b.sc - a.sc || (a.x.lang === curLang ? -1 : 1)).slice(0, 8).map((r) => r.x);
      if (ranked.length) groups.push([L('Kelimeler', 'Words'), ranked]);
      const toks = tokenize(v, curLang);
      if (toks.length >= 2) {
        const rev = wordIndex.filter((x) => x.defs).map((x) => ({ x, n: toks.filter((t) => foldKey(x.defs).includes(foldKey(t))).length })).filter((r) => r.n >= Math.min(2, toks.length)).sort((a, b) => b.n - a.n).slice(0, 5).map((r) => ({ ...r.x, rev: true }));
        if (rev.length) groups.push([L('Anlamı eşleşenler (ters sözlük)', 'Meaning matches (reverse dictionary)'), rev]);
      }
    }
    items = groups.flatMap((g) => g[1]);
    if (v) items.push({ w: v, lang: curLang, kind: 'exact' });
    active = Math.min(active, items.length - 1);
    let i = 0;
    sugg.innerHTML = String(html`${groups.map(([n, arr]) => html`<div class="eyebrow" style="padding:8px 10px 4px">${n}</div>${arr.map((x) => { const k = i++; return html`<div class="sitem ${k === active ? 'active' : ''}" role="option" data-k="${k}"><span class="w">${x.w}</span>${x.rev ? html`<span class="tiny muted clamp2" style="max-width:50%">${x.defs.slice(0, 80)}</span>` : ''}<span class="k">${x.lang.toUpperCase()}${x.kind === 'cached' ? ' · ' + L('önbellekte', 'cached') : ''}</span></div>`; })}`)}
      ${v ? html`<div class="sitem ${i === active ? 'active' : ''}" data-k="${i}">${icon('search')}<span>${L('Kaynaklarda ara:', 'Search sources for:')} <strong>${v}</strong></span><span class="k">${curLang.toUpperCase()} · Enter</span></div>
        <a class="sitem" href="#/atlas/tools" style="text-decoration:none;color:inherit">${icon('spark')}<span class="small">${L('Anlamdan kelime bul (AI ters sözlük)', 'Find a word from a meaning (AI reverse dictionary)')}</span></a>` : ''}`);
    sugg.hidden = !items.length && !v;
    q.setAttribute('aria-expanded', String(!sugg.hidden));
  };
  q.addEventListener('focus', drawSugg);
  q.addEventListener('input', debounce(() => { active = -1; drawSugg(); }, 60));
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(items.length - 1, active + 1); drawSugg(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(-1, active - 1); drawSugg(); }
    else if (e.key === 'Escape') { sugg.hidden = true; q.blur(); }
  });
  sugg.addEventListener('mousedown', (e) => { const it = e.target.closest('[data-k]'); if (it) { e.preventDefault(); const x = items[Number(it.dataset.k)]; go(x.w, x.lang); } });
  q.addEventListener('blur', () => setTimeout(() => { sugg.hidden = true; q.setAttribute('aria-expanded', 'false'); }, 150));
  $('#lexForm', el).onsubmit = (e) => { e.preventDefault(); const x = active >= 0 ? items[active] : null; const v = q.value.trim(); if (x) go(x.w, x.lang); else if (v) go(v, curLang); };

  if (!word) { setContext({ label: L('Sözlük', 'Lexicon') }); return landing(el); }
  globalThis.verbumCrumb?.(word);
  const res = $('#result', el);
  res.innerHTML = String(html`<div class="entry-head"><div class="headword">${word}</div>${spinner(L('Kaynaklara soruluyor…', 'Querying sources…'))}</div><span class="skeleton" style="display:block;height:120px"></span>`);
  const entry = await lookup(word, lang);
  const sum = summarize(entry);
  if (!res.isConnected) return;
  const card = (await db.all('cards')).find((c) => c.ref === `word:${lang}:${word}` && c.kind === 'word');
  setContext({ label: L('Sözlük', 'Lexicon') + ' · ' + word, word, lang, def: sum?.defs?.[0]?.def || '', title: word });
  res.innerHTML = String(entry.found ? signature(entry, sum, card) : notFound(entry, word, lang));
  wire(res, entry, sum, word, lang);
}

function notFound(entry, word, lang) {
  const net = entry.errors.some((e) => e.kind === 'network');
  return html`<div class="entry-head"><div class="headword">${word}</div><div class="entry-meta"><span>${langName(lang, uiLang())}</span></div></div>
    <div class="notice ${net ? 'warn' : ''}">${icon(net ? 'wifi' : 'search')}<div>${net ? L('Sözlük kaynaklarına şu an ulaşılamadı (çevrimdışı ya da kaynak erişime kapalı). Hiçbir anlam uydurulmadı; bağlantı gelince tekrar dene.', 'The dictionary sources could not be reached (offline or blocked). Nothing was made up — try again when connected.') : L('Bu kelime kaynak sözlüklerde bulunamadı. Yazımı kontrol et ya da başka bir dil seç.', 'This word was not found in the source dictionaries. Check the spelling or choose another language.')}
      ${entry.errors.map((e) => html`<div class="tiny muted">${e.src}: ${e.kind}</div>`)}
      <div class="row" style="margin-top:10px;gap:8px">${net ? html`<button class="btn sm" id="retry">${icon('refresh')}${L('Tekrar dene', 'Retry')}</button>` : ''}<button class="btn sm ghost" id="askAI">${icon('spark')}${L('AI’a sor (doğrulanmamış)', 'Ask AI (unverified)')}</button></div></div></div><div id="aiOut" style="margin-top:12px"></div>`;
}

const TOC = () => [['meanings', L('Anlamlar', 'Meanings')], ['examples', L('Örnekler', 'Examples')], ['synonyms', L('Eş anlamlılar', 'Synonyms')], ['constellation', L('Takımyıldız', 'Constellation')], ['collocations', L('Eşdizimler', 'Collocations')], ['usage', L('Kullanım', 'Usage')], ['register', L('Kayıt', 'Register')], ['family', L('Aile', 'Family')], ['etymology', L('Köken', 'Etymology')], ['historical', L('Tarih', 'History')], ['ai', 'AI'], ['practice', L('Pratik', 'Practice')], ['notes', L('Notlar', 'Notes')]];
const CONTEXTS = () => [['everyday', L('Gündelik konuşma', 'Everyday conversation')], ['professional', L('Profesyonel', 'Professional')], ['diplomatic', L('Diplomatik', 'Diplomatic')], ['literary', L('Edebî', 'Literary')], ['academic', L('Akademik', 'Academic')], ['financial', L('Finansal', 'Financial')], ['philosophical', L('Felsefi', 'Philosophical')]];

function signature(entry, sum, card) {
  const lang = entry.lang;
  const title = entry.wikt?.title || entry.word;
  const first = sum.defs[0];
  const byPos = {};
  sum.defs.forEach((d) => { const k = (d.src === 'tdk' ? 'TDK' : 'Wiktionary') + '|' + (d.pos || ''); (byPos[k] = byPos[k] || []).push(d); });
  const ls = card ? learnState(card) : null;
  const ety = sum.etymology;
  const family = [...new Set([...(sum.derived || []), ...(sum.related || [])])];
  const histEx = sum.examples.filter((e) => e.author);
  const acc = (id, label, count, body, open = false) => html`<details class="acc" data-acc="${id}" ${open ? 'open' : ''}><summary>${label}${count != null ? html` <span class="count">${count}</span>` : ''}</summary><div class="acc-body">${body}</div></details>`;
  const chips = (arr) => html`<div class="chips">${arr.slice(0, 24).map((w) => html`<a class="chip" href="#/lexicon/${encodeURIComponent(w)}/${lang}">${w}</a>`)}</div>`;
  const aiBox = (id, btn) => html`<p class="small muted">${L('Bu bölüm yapay zekâ ile, sözlük verisine dayanarak üretilir ve doğrulanmamış olarak işaretlenir.', 'This section is generated by AI from the dictionary data and marked as unverified.')}</p><button class="btn sm" data-ai="${id}">${icon('spark')}${btn}</button><div class="ai-slot" id="ai-${id}" style="margin-top:10px"></div>`;
  return html`<div class="lex-layout"><article>
    <header class="entry-head" id="sec-top">
      <div class="headword xl">${title}</div>
      <div class="entry-meta">
        ${first?.pos ? html`<span class="pos">${first.pos}</span>` : ''}
        ${sum.ipa.slice(0, 2).map((p) => html`<span class="ipa">${p.ipa}${p.accent ? html` <span class="tiny">(${p.accent})</span>` : ''}</span>`)}
        ${entry.tdk?.entries?.[0]?.telaffuz ? html`<span class="ipa">${entry.tdk.entries[0].telaffuz}</span>` : ''}
        <span>${langName(lang, uiLang())}</span>
        ${ls ? html`<span class="badge ${ls === 'MASTERED' ? 'ok' : ls === 'NEEDS_REINFORCEMENT' ? 'warn' : 'plain'}">${L(...STATE_LABEL[ls])}</span>` : ''}
      </div>
      <div class="btn-row" style="margin-top:var(--s-4)">
        <button class="btn sm ${card ? '' : 'primary'}" data-act="save" ${card ? 'disabled' : ''}>${icon(card ? 'check' : 'bookmark')}${card ? L('Kartlarında', 'In your cards') : L('Kartlara ekle', 'Add to cards')} <kbd class="hide-m">Ctrl S</kbd></button>
        ${lang === 'tr' ? html`<a class="btn sm" href="#/akici/kelime/${encodeURIComponent(title)}" data-act="speakword">${icon('mic')}${L('Konuşmada kullan', 'Use it in speech')}</a>` : ''}
        <a class="btn sm" href="#/lexicon/@compare/${encodeURIComponent([title, ...sum.synonyms.slice(0, 2)].join('|'))}/${lang}">${icon('scale')}${L('Karşılaştır', 'Compare')}</a>
        <button class="btn sm ghost" data-act="ask">${icon('spark')}${L('Mentor’a sor', 'Ask the Mentor')}</button>
      </div>
      <div class="pron" role="group" aria-label="${L('Telaffuz', 'Pronunciation')}">
        ${sum.audio[0] ? html`<button class="btn sm" data-act="audio" data-src="${audioUrl(sum.audio[0].file)}">${icon('mic')}<span>${L('İnsan sesi', 'Human recording')}</span></button><span class="tiny muted">Wikimedia Commons${sum.audio[0].accent ? ' · ' + sum.audio[0].accent : ''}</span><span class="sep-dot"></span>` : ''}
        ${canSpeak() ? html`<button class="btn sm ghost" data-act="speak" aria-label="${L('Sentez sesle oku', 'Read with synthetic voice')}">${icon('speaker')}<span>${L('Dinle', 'Listen')}</span></button><button class="btn sm ghost" data-act="slow">${icon('clock')}<span>${L('Yavaş', 'Slow')}</span></button>${voicesFor(lang).length > 1 ? html`<select class="input" data-act="voice" aria-label="${L('Ses', 'Voice')}">${voicesFor(lang).map((v) => html`<option ${v.name === ((lang === 'en' ? state.settings.voice?.ttsEn : state.settings.voice?.ttsTr) || '') ? 'selected' : ''}>${v.name}</option>`)}</select>` : ''}<span class="tiny muted">${L('cihazın sentez sesi', 'device synthetic voice')}</span>`
          : html`<span class="tiny muted">${sum.audio[0] ? '' : L('Bu cihazda sesli okuma yok ve kaynakta kayıtlı telaffuz bulunmuyor.', 'No text-to-speech on this device and no recorded pronunciation in the sources.')}</span>`}
      </div>
    </header>
    ${first ? html`<p class="primary-def">${first.def}</p><div class="tiny muted" style="margin-bottom:var(--s-5)">${srcBadge('DICT')} ${first.src === 'tdk' ? 'TDK' : 'Wiktionary'}</div>` : ''}
    <nav class="entry-toc" aria-label="${L('Bölümler', 'Sections')}">${TOC().map(([id, t]) => html`<a href="#" data-toc="${id}">${t}</a>`)}</nav>
    <div class="acc-group first">${L('Anlam ve örnekler', 'Meaning & examples')}</div>
    ${acc('meanings', L('Anlamlar', 'Meanings'), sum.defs.length, html`${Object.entries(byPos).map(([k, defs]) => { const [src, pos] = k.split('|'); return html`<div class="pos" style="margin-top:6px"><em class="serif" style="color:var(--accent)">${pos || L('anlamlar', 'senses')}</em> <span class="tiny muted">· ${src}</span></div><ol class="serif" style="margin:6px 0 12px;padding-left:22px;line-height:1.6">${defs.slice(0, 15).map((d) => html`<li>${d.def}</li>`)}</ol>`; })}`, true)}
    ${acc('examples', L('Örnekler', 'Examples'), sum.examples.length || null, html`${sum.examples.length ? html`<ul class="stack" style="padding-left:18px">${sum.examples.slice(0, 10).map((e) => html`<li class="serif-ed"><em>${e.text}</em>${e.author ? html` <span class="tiny muted">— ${e.author}</span>` : ''}${e.translation ? html`<div class="tiny muted">${e.translation}</div>` : ''}</li>`)}</ul><div class="tiny muted" style="margin-top:6px">${srcBadge('DICT')}</div>` : html`<p class="small muted">${L('Kaynakta örnek cümle yok.', 'The sources give no example sentence.')}</p>`}
      <div class="ctx-ex"><span class="small ink2">${L('Bağlama göre AI örnekleri', 'AI examples by context')}</span>
        <select class="input" id="exCtx" aria-label="${L('Bağlam', 'Context')}">${CONTEXTS().map(([k, t]) => html`<option value="${k}">${t}</option>`)}</select>
        <button class="btn sm" data-ai="context">${icon('spark')}${L('Üret', 'Generate')}</button></div>
      <div class="ai-slot" id="ai-context" style="margin-top:8px"></div>`)}
    ${sum.synonyms.length ? acc('synonyms', L('Eş anlamlılar', 'Synonyms'), sum.synonyms.length, chips(sum.synonyms)) : ''}
    ${sum.antonyms.length ? acc('antonyms', L('Zıt anlamlılar', 'Antonyms'), sum.antonyms.length, chips(sum.antonyms)) : ''}
    ${acc('collocations', L('Eşdizimler ve doğal kullanım', 'Collocations & natural usage'), null, aiBox('usage', L('Eşdizimleri ve yaygın hataları göster', 'Show collocations and common mistakes')))}
    <div class="acc-group">${L('Kullanım ve üslup', 'Usage & register')}</div>
    ${acc('usage', L('Kullanım farkları', 'Usage differences'), null, aiBox('precision', L('Yakın eş anlamlılarla karşılaştır', 'Compare with near-synonyms')))}
    ${acc('register', L('Kayıt (üslup düzeyi)', 'Register'), null, aiBox('register', L('Kayıt pusulasını oluştur', 'Build the register compass')))}
    ${family.length ? acc('family', L('Kelime ailesi', 'Word family'), family.length, chips(family)) : ''}
    ${sum.synonyms.length + sum.antonyms.length + family.length >= 2 ? acc('constellation', L('Anlam takımyıldızı', 'Semantic constellation'), null, constellationView(title, sum, family, lang)) : ''}
    <div class="acc-group">${L('Köken ve tarih', 'Origin & history')}</div>
    ${acc('etymology', L('Köken', 'Etymology'), null, ety ? html`${anatomyView(ety.parts)}${chainView(title, lang, ety)}<p class="serif" style="margin-top:12px">${ety.text}</p><div class="row between" style="margin-top:10px"><span class="tiny muted">${srcBadge('DICT')} Wiktionary · CC BY-SA 4.0</span><a class="btn sm" href="#/atlas/${encodeURIComponent(entry.word)}/${lang}">${icon('tree')}${L('Atlas’ta aç', 'Open in Atlas')}</a></div>` : html`<p class="small muted">${sum.tdkOrigin ? L('TDK kökeni: ', 'TDK origin: ') + sum.tdkOrigin + '. ' : ''}${L('Kaynakta ayrıntılı köken kaydı yok. Köken asla uydurulmaz.', 'The source has no detailed etymology record. Origins are never invented.')}</p>`, !!ety)}
    ${sum.ota.length || sum.tdkOrigin || histEx.length ? acc('historical', L('Tarihî bilgiler', 'Historical notes'), null, html`${sum.ota.length ? html`<p>${L('Osmanlıca yazım', 'Ottoman spelling')}: <span class="arabic">${sum.ota.join(' · ')}</span> <span class="tiny muted">(Wiktionary)</span></p>` : ''}${sum.tdkOrigin ? html`<p>${L('Köken dili (TDK)', 'Source language (TDK)')}: ${sum.tdkOrigin}</p>` : ''}${histEx.length ? html`<div class="eyebrow" style="margin:10px 0 6px">${L('Yazarlardan örnekler (TDK)', 'Examples from authors (TDK)')}</div><ul class="stack" style="padding-left:18px">${histEx.slice(0, 6).map((e) => html`<li class="serif"><em>${e.text}</em> <span class="tiny muted">— ${e.author}</span></li>`)}</ul>` : ''}`) : ''}
    <div class="acc-group">${L('Öğrenme', 'Learning')}</div>
    ${acc('ai', L('AI açıklaması', 'AI explanation'), null, aiBox('explain', L('Kelimeyi bir öğretmen gibi açıkla', 'Explain the word like a teacher')))}
    ${acc('practice', L('Pratik', 'Practice'), null, html`<p class="small ink2">${L('Tanımı oku, kelimeyi zihninde canlandır, sonra göster.', 'Read the definition, recall the word, then reveal.')}</p>
      <div class="card" style="margin-top:8px"><p class="serif" id="pq">${sum.defs[Math.min(1, sum.defs.length - 1)]?.def || first?.def || ''}</p><button class="btn sm" id="reveal">${L('Göster', 'Reveal')}</button><span id="ans" class="headword" style="margin-left:12px" hidden>${title}</span></div>
      <div class="btn-row" style="margin-top:10px">${!card ? html`<button class="btn sm primary" data-act="save2">${icon('bookmark')}${L('Kartlara ekle', 'Add to cards')}</button>` : ''}<button class="btn sm" data-ai="sentence">${icon('quill')}${L('Bu kelimeyle cümle kur, AI değerlendirsin', 'Write a sentence; AI evaluates it')}</button></div>
      <div id="ai-sentence-in" hidden style="margin-top:10px"><textarea class="input" id="mySent" rows="2" placeholder="${L('Cümleni yaz…', 'Write your sentence…')}"></textarea><button class="btn sm primary" id="evalSent" style="margin-top:6px">${L('Değerlendir', 'Evaluate')} <kbd>Ctrl Enter</kbd></button></div><div class="ai-slot" id="ai-sentence" style="margin-top:10px"></div>`)}
    ${acc('notes', L('Kişisel notlar', 'Personal notes'), null, html`<div id="wordNotes" class="stack" style="gap:8px"></div><textarea class="input" id="wnote" rows="2" placeholder="${L('Bu kelimeyle ilgili notun…', 'Your note about this word…')}"></textarea><div class="row" style="margin-top:6px"><button class="btn sm" id="wnoteSave">${icon('note')}${L('Notu kaydet', 'Save note')}</button><span class="tiny muted">${L('Deftere bu kelimeye bağlı olarak kaydedilir.', 'Saved to the notebook, linked to this word.')}</span></div>`)}
    <div class="srcline" style="margin-top:var(--s-6)">${entry.sources.map((s) => html`<a href="${s.url}" target="_blank" rel="noopener">${s.name}</a> <span class="tiny">(${s.licence})</span> · `)}${L('alındı', 'fetched')} ${new Date(entry.fetchedAt).toLocaleDateString()}</div>
  </article>
  <aside class="lex-aside stack">
    <nav class="card toc-card" aria-label="${L('Bölümler', 'Sections')}"><div class="eyebrow">${L('Bölümler', 'Sections')}</div><div class="toc-list">${TOC().map(([id, t]) => html`<a href="#" data-toc="${id}">${t}</a>`)}</div></nav>
    <div class="card"><div class="eyebrow">${L('Hızlı bakış', 'At a glance')}</div>
      <div class="small" style="margin-top:8px;line-height:1.8">${sum.defs.length} ${L('anlam', 'senses')} · ${sum.examples.length} ${L('örnek', 'examples')}<br>${sum.synonyms.length} ${L('eş anlamlı', 'synonyms')} · ${family.length} ${L('aile', 'family')}<br>${ety ? L('Köken zinciri var', 'Has an etymology chain') : L('Köken kaydı yok', 'No etymology record')}</div></div>
    ${ety && ety.steps.length ? html`<a class="card hover" href="#/atlas/${encodeURIComponent(entry.word)}/${lang}"><div class="eyebrow">${L('Köken yolu', 'Origin path')}</div><div class="small" style="margin-top:8px">${[langName(lang, uiLang()), ...ety.steps.map((x) => langName(x.lang, uiLang()))].join(' ← ')}</div></a>` : ''}
    ${sum.synonyms.length ? html`<div class="card"><div class="eyebrow">${L('Yakın kelimeler', 'Nearby words')}</div><div style="margin-top:8px">${chips(sum.synonyms.slice(0, 8))}</div></div>` : ''}
  </aside></div>`;
}

// v0.8 — Semantic constellation (master brief signature feature): meaning neighbours from the
// dictionary entry itself. Explicitly NOT etymology — semantic closeness says nothing about shared origin.
function constellationView(title, sum, family, lang) {
  const groups = [['syn', sum.synonyms.slice(0, 8), L('eş anlam', 'synonym')], ['ant', sum.antonyms.slice(0, 5), L('zıt', 'antonym')], ['fam', family.slice(0, 7), L('aile', 'family')]];
  const nodes = []; const W = 560, H = 360, cx = W / 2, cy = H / 2;
  const total = groups.reduce((a, g) => a + g[1].length, 0) || 1; let k = 0;
  groups.forEach(([g, arr]) => arr.forEach((w) => { const a = (2 * Math.PI * k++) / total - Math.PI / 2; const r = g === 'ant' ? 150 : g === 'fam' ? 125 : 105; nodes.push({ g, w, x: cx + r * Math.cos(a) * 1.45, y: cy + r * Math.sin(a) * 0.95 }); }));
  const col = { syn: 'var(--accent)', ant: '#3f6fa0', fam: 'var(--ink-3, #888)' };
  return html`<p class="small ink2" style="margin-top:0">${L('Sözlük kaydındaki anlam komşuları. Bu bir anlam haritasıdır, köken haritası değil: yakın anlam ortak köken demek değildir.', 'Meaning neighbours from the dictionary entry. This is a map of meaning, not of origin: closeness in meaning does not imply shared etymology.')}</p>
    <svg class="constel" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L('Anlam takımyıldızı', 'Semantic constellation')}: ${title}">
      ${nodes.map((n) => html`<line x1="${cx}" y1="${cy}" x2="${n.x}" y2="${n.y}" stroke="${col[n.g]}" stroke-opacity=".35" stroke-width="1.2" stroke-dasharray="${n.g === 'ant' ? '4 4' : 'none'}"/>`)}
      <circle cx="${cx}" cy="${cy}" r="34" fill="var(--surface, #fff)"/><circle cx="${cx}" cy="${cy}" r="34" fill="var(--accent)" fill-opacity=".14" stroke="var(--accent)"/><text x="${cx}" y="${cy + 5}" text-anchor="middle" class="cn-c">${title}</text>
      ${nodes.map((n) => html`<a href="#/lexicon/${encodeURIComponent(n.w)}/${lang}" data-cw="${n.w}"><circle cx="${n.x}" cy="${n.y}" r="5" fill="${col[n.g]}"/><text x="${n.x}" y="${n.y - 9}" text-anchor="middle" class="cn-t">${n.w}</text></a>`)}
    </svg>
    <div class="row tiny muted" style="gap:14px;flex-wrap:wrap"><span><span class="cn-k" style="background:var(--accent)"></span>${L('eş anlamlı', 'synonym')}</span><span><span class="cn-k" style="background:#3f6fa0"></span>${L('zıt anlamlı (kesik çizgi)', 'antonym (dashed)')}</span><span><span class="cn-k" style="background:var(--ink-3, #888)"></span>${L('kelime ailesi', 'word family')}</span><span>★ ${L('kartlarında', 'in your cards')}</span><span>${L('Kaynak', 'Source')}: Wiktionary</span></div>
    <a class="btn sm" style="margin-top:8px" href="#/connections/${encodeURIComponent(title)}/${lang}">${icon('layers')}${L('Bilgi bağlantılarını aç', 'Open knowledge connections')}</a>`;
}

function wire(res, entry, sum, word, lang) {
  // Mark constellation stars that are already in the user's cards.
  if (res.querySelector('.constel')) db.all('cards').then((cs) => { const have = new Set(cs.map((c) => String(c.front || '').toLocaleLowerCase())); res.querySelectorAll('.constel [data-cw]').forEach((a) => { if (have.has(a.dataset.cw.toLocaleLowerCase())) { const t = a.querySelector('text'); t.textContent = '★ ' + t.textContent; t.classList.add('cn-have'); } }); }).catch(() => {});
  res.querySelector('#retry')?.addEventListener('click', async () => { await lookup(word, lang, { force: true }); globalThis.verbumRefresh(); });
  res.querySelector('[data-act="speak"]')?.addEventListener('click', () => speak(entry.word, lang));
  res.querySelector('[data-act="slow"]')?.addEventListener('click', () => speak(entry.word, lang, { rate: 0.6 }));
  res.querySelector('[data-act="voice"]')?.addEventListener('change', (e) => setSetting('voice.' + (lang === 'en' ? 'ttsEn' : 'ttsTr'), e.target.value, { silent: true }));
  // Section navigator: hides links to sections this entry does not have; opens + scrolls to a section.
  res.querySelectorAll('[data-toc]').forEach((a) => {
    const d = res.querySelector(`details[data-acc="${a.dataset.toc}"]`);
    if (!d) { a.remove(); return; }
    a.onclick = (e) => { e.preventDefault(); d.open = true; d.scrollIntoView({ behavior: state.settings.motion === 'off' ? 'auto' : 'smooth', block: 'start' }); d.querySelector('summary')?.focus({ preventScroll: true }); };
  });
  const drawNotes = async () => {
    const box = $('#wordNotes', res); if (!box) return;
    const ns = (await db.byIndex('notes', 'kind', 'note')).filter((n) => n.ref === `word:${lang}:${word}`).sort((a, b) => b.at.localeCompare(a.at));
    box.innerHTML = String(html`${ns.map((n) => html`<div class="note-mini"><div class="small">${n.text}</div><div class="tiny muted">${new Date(n.at).toLocaleDateString()}</div></div>`)}`);
  };
  drawNotes();
  res.querySelector('#wnoteSave')?.addEventListener('click', async () => {
    const t = $('#wnote', res).value.trim(); if (!t) return;
    await db.put('notes', { id: uid('nt'), kind: 'note', title: word, text: t, source: L('Sözlük', 'Lexicon'), route: location.hash, ref: `word:${lang}:${word}`, tags: [lang], at: new Date().toISOString() });
    $('#wnote', res).value = ''; toast(L('Not kaydedildi.', 'Note saved.'), 'ok', 1500); drawNotes(); document.dispatchEvent(new Event('verbum:notes-changed'));
  });
  res.querySelector('[data-act="audio"]')?.addEventListener('click', (e) => { new Audio(e.currentTarget.dataset.src).play().catch(() => toast(L('Ses dosyası oynatılamadı.', 'Could not play the audio file.'))); });
  const save = async () => { if (!entry.found) return; await saveWord(entry.word, lang, sum); globalThis.verbumRefresh(); };
  res.querySelector('[data-act="save"]')?.addEventListener('click', save);
  res.querySelector('[data-act="save2"]')?.addEventListener('click', save);
  res.querySelector('[data-act="ask"]')?.addEventListener('click', () => globalThis.verbumAsk?.(L(`“${word}” kelimesini açıkla: anlam incelikleri, kayıt ve doğal kullanım.`, `Explain “${word}”: shades of meaning, register and natural usage.`)));
  res.querySelector('#reveal')?.addEventListener('click', (e) => { $('#ans', res).hidden = false; e.currentTarget.hidden = true; });
  const srcText = entry.found ? `SOURCE DATA (from ${entry.sources.map((s) => s.name).join(', ')}):\nDefinitions: ${sum.defs.slice(0, 8).map((d) => d.def).join(' | ')}\nEtymology text: ${sum.etymology?.text || 'n/a'}\nSynonyms: ${sum.synonyms.slice(0, 10).join(', ')}` : 'No dictionary source data was available.';
  const tasks = {
    register: `Word: "${word}" (${lang}). Build a REGISTER COMPASS: how natural it sounds in (1) informal conversation, (2) professional conversation, (3) academic writing, (4) literary writing, (5) diplomatic communication. For each: a 1–5 fit score, one-line reason, and one short example sentence you write (label examples as your own). Say plainly if the word sounds affected, old-fashioned or technical. Use a table.`,
    precision: `Word: "${word}" (${lang}). PRECISION ENGINE: compare it with its 3–5 closest near-synonyms. For each, explain exactly when it is the more accurate choice, with a minimal-pair example. Finish with a one-line rule of thumb.`,
    usage: `Word: "${word}" (${lang}). Give collocations, idiomatic uses, common mistakes (spelling, grammar, false friends), and 3 natural example sentences in different contexts. Mark which examples are your own.`,
    context: () => `Word: "${word}" (${lang}). Write 3 short, natural example sentences that use it in this context: ${($('#exCtx', res)?.selectedOptions[0]?.textContent) || 'everyday'}. Write them in ${lang === 'tr' ? 'Turkish' : lang === 'fr' ? 'French' : 'English'}. They are YOUR OWN examples: never attribute them to an author or a real publication. If the word does not suit this context, say so plainly and show the more fitting alternative instead. After each sentence add a one-line note on why it fits.`,
    explain: `Word: "${word}" (${lang}). Explain it like a great teacher in 120–180 words: core idea, the image behind it (only from the source etymology if present), when an eloquent speaker would choose it, and one memory hint. Never invent origins.`,
  };
  res.querySelectorAll('[data-ai]').forEach((b) => (b.onclick = () => {
    if (b.dataset.ai === 'sentence') { $('#ai-sentence-in', res).hidden = false; $('#mySent', res).focus(); return; }
    const t = tasks[b.dataset.ai];
    runAI($('#ai-' + b.dataset.ai, res), { system: 'You are VERBUM\'s Lexicographer: precise, elegant, honest about uncertainty.', prompt: (typeof t === 'function' ? t() : t) + '\n\n' + srcText, feature: 'lexicon' });
  }));
  const evalSent = () => { const v = $('#mySent', res)?.value.trim(); if (!v) return; import('./academy.js').then((m) => m.recordUsage(word, lang, 'lexicon')); runAI($('#ai-sentence', res), { system: 'You are VERBUM\'s Literary Editor and examiner.', prompt: `The learner wrote this sentence using "${word}" (${lang}): "${v}". Judge: is the word used correctly and naturally? Register fit? Give a score /10, one improved version, and one sentence on why. ${srcText}`, feature: 'lexicon' }); };
  res.querySelector('#evalSent')?.addEventListener('click', evalSent);
  res.querySelector('#askAI')?.addEventListener('click', () => runAI($('#aiOut', res), { system: 'You are VERBUM\'s Lexicographer.', prompt: `The dictionaries had no entry for "${word}" (${lang}). If you know this word, explain it briefly, say clearly that this is not from a dictionary source, and flag uncertainty. If it may be a misspelling, suggest likely intended words. Never invent an etymology.`, feature: 'lexicon' }));
  setActions({ save, submit: evalSent, repeat: () => speak(entry.word, lang) });
}

async function landing(el) {
  const cached = (await db.all('lex')).sort((a, b) => new Date(b.fetchedAt) - new Date(a.fetchedAt));
  const cards = (await db.all('cards')).filter((c) => c.kind === 'word');
  $('#result', el).innerHTML = String(html`<div class="grid g2">
    <div><div class="eyebrow" style="margin-bottom:10px">${L('Son bakılanlar', 'Recently looked up')}</div>
      ${cached.length ? html`<div class="stack">${cached.slice(0, 12).map((c) => { const s = summarize(c); return html`<a class="list-row" href="#/lexicon/${encodeURIComponent(c.word)}/${c.lang}"><span class="serif" style="font-size:var(--t-md);min-width:120px">${c.word}</span><span class="grow small muted clamp2">${s.defs[0]?.def || ''}</span><span class="tiny muted">${c.lang.toUpperCase()}</span></a>`; })}</div>` : html`<p class="small muted">${L('Henüz yok. Yukarıdan bir kelime ara.', 'None yet. Search for a word above.')}</p>`}</div>
    <div class="stack">
      <div class="card"><div class="eyebrow">${L('Nasıl çalışır', 'How it works')}</div><p class="small ink2" style="margin-top:8px">${L('Türkçe kelimelerde TDK ve Wiktionary; İngilizce ve Fransızcada Wiktionary sorgulanır. Sonuçlar kaynağı, lisansı ve tarihiyle cihazına kaydedilir; çevrimdışı da çalışırsın. Birden fazla kelimeyle bir anlam tarif edersen önbellekteki tanımlarda ters arama yapılır.', 'Turkish words query TDK and Wiktionary; English and French query Wiktionary. Results are stored with source, licence and date, so you can study offline. Describe a meaning in several words to reverse-search cached definitions.')}</p></div>
      <div class="card"><div class="eyebrow">${L('Kartlarındaki kelimeler', 'Words in your cards')} · ${cards.length}</div><div class="chips" style="margin-top:8px">${cards.slice(0, 20).map((c) => html`<a class="chip" href="#/lexicon/${encodeURIComponent(c.front)}/${c.lang}">${c.front}</a>`)}</div></div>
    </div></div>`);
}

// Near-synonym comparison (2–4 words). Source facts come from the dictionaries; the dimension-by-dimension
// analysis is AI-generated, labelled as such and grounded in the fetched definitions.
async function compareView(el, list, lang) {
  setContext({ label: L('Kelime karşılaştırma', 'Word comparison') });
  globalThis.verbumCrumb?.(L('Karşılaştır', 'Compare'));
  let words = list.split('|').map((w) => w.trim()).filter(Boolean).slice(0, 4);
  while (words.length < 2) words.push('');
  el.innerHTML = String(html`<a class="btn ghost sm" href="#/lexicon">${icon('back')}${L('Sözlük', 'Lexicon')}</a>
    <div class="hero"><h1>${L('Yakın anlamlıları karşılaştır', 'Compare near-synonyms')}</h1><p class="lede">${L('İki ila dört kelime: kaynak tanımları yan yana, ardından isteğe bağlı AI analizi (anlam, çağrışım, resmiyet, bağlam, yoğunluk, eşdizim, yaygın hata, örnek).', 'Two to four words: source definitions side by side, then an optional AI analysis (meaning, connotation, formality, context, intensity, collocations, typical mistakes, examples).')}</p></div>
    <form id="cmpForm" class="cmp-form">${[0, 1, 2, 3].map((i) => html`<input class="input" name="w" value="${words[i] || ''}" placeholder="${L('Kelime', 'Word')} ${i + 1}${i > 1 ? ' ' + L('(isteğe bağlı)', '(optional)') : ''}" autocomplete="off" spellcheck="false" data-no-draft>`)}
      <div class="seg" role="radiogroup" aria-label="${L('Dil', 'Language')}">${[['tr', 'TR'], ['en', 'EN'], ['fr', 'FR']].map(([v, t]) => html`<button type="button" data-cl="${v}" class="${lang === v ? 'on' : ''}" role="radio" aria-checked="${lang === v}">${t}</button>`)}</div>
      <button class="btn primary" type="submit">${icon('scale')}${L('Karşılaştır', 'Compare')}</button></form>
    <div id="cmpOut"></div>`);
  let curLang = lang;
  el.querySelectorAll('[data-cl]').forEach((b) => (b.onclick = () => { curLang = b.dataset.cl; el.querySelectorAll('[data-cl]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); }));
  $('#cmpForm', el).onsubmit = (e) => { e.preventDefault(); const ws = [...el.querySelectorAll('input[name="w"]')].map((i) => i.value.trim()).filter(Boolean); if (ws.length < 2) { toast(L('En az iki kelime gir.', 'Enter at least two words.'), 'warn'); return; } location.hash = `#/lexicon/@compare/${encodeURIComponent(ws.join('|'))}/${curLang}`; };
  words = words.filter(Boolean);
  if (words.length < 2) return;
  const out = $('#cmpOut', el);
  out.innerHTML = String(spinner(L('Kaynaklara soruluyor…', 'Querying sources…')));
  const entries = await Promise.all(words.map((w) => lookup(w, lang).then((e) => ({ w, e, s: summarize(e) }))));
  if (!out.isConnected) return;
  out.innerHTML = String(html`<div class="cmp-grid" style="--n:${entries.length}">${entries.map(({ w, e, s }) => html`<section class="card">
      <a class="headword" href="#/lexicon/${encodeURIComponent(w)}/${lang}" style="font-size:var(--t-2xl)">${e.wikt?.title || w}</a>
      <div class="entry-meta">${s.defs[0]?.pos ? html`<span class="pos">${s.defs[0].pos}</span>` : ''}${s.ipa[0] ? html`<span class="ipa">${s.ipa[0].ipa}</span>` : ''}</div>
      ${e.found ? html`<ol class="def-list" style="margin-top:8px">${s.defs.slice(0, 3).map((d) => html`<li>${d.def}</li>`)}</ol><div class="tiny muted">${srcBadge('DICT')} ${e.sources.map((x) => x.name).join(', ')}</div>`
        : html`<div class="notice warn" style="margin-top:8px">${icon('wifi')}<div>${L('Bu kelime için kaynak verisi alınamadı; karşılaştırmada “kaynaksız” olarak işaretlenecek.', 'No source data for this word; it will be marked “unsourced” in the comparison.')}</div></div>`}
    </section>`)}</div>
    <div class="card" style="margin-top:var(--gap)"><div class="row between"><h3 style="margin:0">${L('Boyut boyut analiz', 'Dimension-by-dimension analysis')}</h3>${srcBadge('AI')}</div>
      <p class="small muted" style="margin:6px 0 10px">${L('Yapay zekâ, yukarıdaki kaynak tanımlarına dayanarak karşılaştırır; örnek cümleler onun kendi örnekleridir.', 'The AI compares using the source definitions above; example sentences are its own.')}</p>
      <button class="btn" id="cmpAI">${icon('spark')}${L('Analizi üret', 'Generate the analysis')}</button><div class="ai-slot" id="cmpAIout" style="margin-top:10px"></div></div>`);
  const srcText = entries.map(({ w, e, s }) => `"${w}": ${e.found ? s.defs.slice(0, 4).map((d) => d.def).join(' | ') : 'NO SOURCE DATA'}`).join('\n');
  $('#cmpAI', out).onclick = () => runAI($('#cmpAIout', out), { system: 'You are VERBUM\'s Lexicographer: precise, honest about uncertainty.', feature: 'lexicon',
    prompt: `Compare these ${lang === 'tr' ? 'Turkish' : lang === 'fr' ? 'French' : 'English'} words: ${words.join(', ')}. Answer in ${state.settings.lang === 'tr' ? 'Turkish' : 'English'}.\nGive ONE markdown table with a column per word and these rows: Meaning, Connotation, Formality, Natural context, Intensity, Typical collocations, Typical mistakes. Then one short example sentence per word (your own; do not attribute to anyone) and a one-line rule of thumb. If a word has NO SOURCE DATA, say your notes on it are unsourced.\n\nSOURCE DEFINITIONS:\n${srcText}` });
}
