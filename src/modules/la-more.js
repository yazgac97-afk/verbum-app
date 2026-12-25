// Language academies — advanced content, practice arena, adaptive placement, AI professors, review,
// notebook, progress and academy settings.
import { html, raw, $, $$, md, shuffle, pick, fmtDate } from '../core/util.js';
import { L, state, toast, setSetting } from '../core/state.js';
import { icon, spinner, progressBar, emptyState } from '../ui/components.js';
import { db, kvGet, kvSet } from '../core/db.js';
import { ai, aiJSON, aiReady, AIError } from '../ai/client.js';
import { configureAI, chainView, timelineView } from './shared.js';
import { lookup, summarize } from '../lexicon/lookup.js';
import { saveNote, listNotes } from '../core/notebook.js';
import { learnState, STATE_LABEL } from '../srs/srs.js';
import { getProfile, saveProfile, wordStates, recordMistake, mistakes, recurring, MISTAKE_CATS } from '../academies/profile.js';
import { langName, langEn, LEVELS, DECK_SUBS, deckName, VOICE } from '../academies/registry.js';
import { pack } from '../academies/packs.js';
import { conjugate, TENSES, PERSONS, VERBS, withPronoun } from '../academies/conj.js';
import { sayOnce, toDeck, provenance, check, parseGap, voiceInfo, voiceTag, laCtx } from '../academies/kit.js';
import { voicesFor, ttsEngine } from '../core/speech.js';

const lvlIdx = (l) => Math.max(0, LEVELS.indexOf(l));
const explainLang = (prof) => ({ tr: 'Turkish', en: 'English', target: 'the target language', both: 'Turkish, with key terms also in the target language' }[prof.explain] || 'Turkish');
const catName = (c) => L(...(MISTAKE_CATS.find((x) => x[0] === c) || [c, c, c]).slice(1));

// ─────────────────────────── Idioms & expressions ───────────────────────────
export async function idioms(el, params, { lang, P, prof }) {
  if (params[0] === 'quiz') return idiomQuiz(el, lang, P, prof);
  laCtx({ text: P.idioms.map((d) => `${d.x} — ${d.tr} [${d.reg}]`).join('\n') });
  el.innerHTML = String(html`<div class="row between" style="margin-bottom:10px"><p class="small muted">${provenance('editorial')} ${L('Kayıt (register) etiketi kullanım ortamını gösterir.', 'The register label shows where an expression fits.')}</p><a class="btn sm primary" href="#/la/${lang}/idioms/quiz">${icon('goal')}${L('Kendini sına', 'Test yourself')}</a></div>
    <div class="card">${P.idioms.map((d, k) => html`<div class="list-row" style="align-items:flex-start"><button class="icon-btn" data-say="${k}" aria-label="${L('Sesli oku', 'Read aloud')}">${icon('speaker')}</button><div class="grow"><b lang="${lang}">${d.x}</b> <span class="badge c">${d.reg}</span><div class="small">${d.tr}</div>${d.lit && d.lit !== '—' ? html`<div class="tiny muted">${L('Kelimesi kelimesine', 'Literally')}: ${d.lit}</div>` : ''}<div class="small" style="margin-top:4px"><em lang="${lang}">${d.ex}</em> — <span class="muted">${d.exTr}</span></div></div><button class="icon-btn" data-card="${k}" aria-label="${L('Karta ekle', 'Add card')}">${icon('plus')}</button></div>`)}</div>`);
  $$('[data-say]', el).forEach((b) => (b.onclick = () => sayOnce(P.idioms[b.dataset.say].x, lang, { region: prof.region })));
  $$('[data-card]', el).forEach((b) => (b.onclick = () => { const d = P.idioms[b.dataset.card]; toDeck({ lang, sub: 'expr', front: d.x, back: `${d.tr}\n${d.ex}`, ref: `la:${lang}:i:${d.x}` }); }));
}
function idiomQuiz(el, lang, P, prof) {
  let right = 0, n = 0;
  const step = () => {
    const d = pick(P.idioms), opts = shuffle([d, ...shuffle(P.idioms.filter((x) => x !== d)).slice(0, 3)]);
    laCtx({ exercise: `What does the expression “${d.x}” mean? Options: ${opts.map((o) => o.tr).join(' / ')}` });
    el.innerHTML = String(html`<a class="btn ghost sm" href="#/la/${lang}/idioms">${icon('back')}${L('Deyimler', 'Idioms')}</a><div class="card" style="margin-top:8px"><div class="small muted">${right}/${n}</div><p class="la-q" lang="${lang}">${d.x}</p><div class="options">${opts.map((o, k) => html`<button class="option" data-k="${k}"><span class="key">${k + 1}</span>${o.tr}</button>`)}</div><div id="fb"></div></div>`);
    $$('[data-k]', el).forEach((b) => (b.onclick = () => {
      const ok = opts[b.dataset.k] === d; n++; if (ok) right++; else recordMistake(lang, 'vocab', d.x, opts[b.dataset.k].tr);
      $$('[data-k]', el).forEach((x) => { x.disabled = true; x.classList.add(opts[x.dataset.k] === d ? 'right' : x === b ? 'wrong' : 'dim'); });
      $('#fb', el).innerHTML = String(html`<div class="feedback ${ok ? 'ok' : ''}"><p class="small"><em lang="${lang}">${d.ex}</em> — ${d.exTr}</p><button class="btn sm primary" id="nx">${L('Sonraki', 'Next')}</button></div>`);
      $('#nx', el).onclick = step;
    }));
  };
  step();
}

// ─────────────────────────── Etymology ───────────────────────────
export async function etym(el, params, { lang }) {
  const q = params[0] || '';
  const poly = pack('poly');
  const fams = (poly?.etym || []).filter((f) => f.words.some((w) => w[0] === lang));
  el.innerHTML = String(html`<form class="search-field" id="ef">${icon('search')}<input class="input" id="eq" lang="${lang}" value="${q}" aria-label="${L('Kelimenin kökeni', 'Word origin')}" placeholder="${L('Kökenini merak ettiğin kelime…', 'A word whose origin you want…')}" autocapitalize="none"><button class="btn primary sm">${L('Köken', 'Origin')}</button></form><div id="eo" style="margin:12px 0"></div>
    <h2 class="section-title">${L('Latince kök aileleri', 'Latin root families')}</h2><p class="small muted">${provenance('editorial')} ${L('Yalnız yerleşik Latince etimolojiler; her biri Wiktionary’den doğrulanabilir.', 'Only well-established Latin etyma; each can be verified on Wiktionary.')}</p>
    <div class="grid g2">${fams.map((f) => html`<div class="card"><div class="eyebrow">Lat. ${f.root} — ${f.meaning}</div>${f.words.map(([l, w, tr]) => html`<div class="small ${l === lang ? '' : 'muted'}"><span class="badge plain">${l.toUpperCase()}</span> <span lang="${l}">${w}</span> · ${tr}</div>`)}</div>`)}</div>`);
  $('#ef', el).onsubmit = (e) => { e.preventDefault(); const v = $('#eq', el).value.trim(); if (v) location.hash = `#/la/${lang}/etym/${encodeURIComponent(v)}`; };
  laCtx(q ? { word: q } : { text: fams.map((f) => `Lat. ${f.root} (${f.meaning}): ` + f.words.map((w) => w[1]).join(', ')).join('\n') });
  if (!q) return;
  const out = $('#eo', el); out.innerHTML = String(spinner());
  const entry = await lookup(q, lang); const sum = summarize(entry);
  if (!sum || !sum.etymology) { out.innerHTML = String(html`<p class="muted small">${entry?.found ? L('Wiktionary girişinde bu dil için etimoloji bölümü yok.', 'The Wiktionary entry has no etymology section for this language.') : L('Kelime bulunamadı ya da Wiktionary’ye ulaşılamadı.', 'Word not found or Wiktionary unreachable.')}</p>`); return; }
  out.innerHTML = String(html`<div class="card">${provenance('verified')} <span class="tiny muted">Wiktionary (CC BY-SA 4.0)</span>${chainView(q, lang, sum.etymology)}${timelineView(sum.etymology)}<p class="small" style="margin-top:8px">${sum.etymology.text || ''}</p></div>`);
}

// ─────────────────────────── Literature & culture ───────────────────────────
export async function culture(el, params, { lang, P }) {
  laCtx({ text: P.culture.map((c) => `${c.t}: ${c.body}`).join('\n') });
  el.innerHTML = String(html`<p class="small muted">${L('Alıntılar yalnız telif süresi dolmuş eserlerden ve eser/bölüm belirtilerek verilir. Telifli eserler için Verbum yalnız bilgi verir.', 'Quotations come only from public-domain works with their work/section cited. For copyrighted works Verbum gives information only.')}</p>
    <div class="grid g2">${P.culture.map((c) => html`<article class="card"><h3>${c.t}</h3><div class="small prose">${raw(md(c.body))}</div><div class="row" style="gap:6px;margin-top:6px">${provenance('editorial')}</div></article>`)}</div>`);
}

// ─────────────────────────── Professional language ───────────────────────────
export async function pro(el, params, { lang, P, prof }) {
  const cats = [...new Set(P.pro.map((p) => p.cat))];
  const cat = params[0] || '';
  const list = P.pro.filter((p) => !cat || p.cat === cat);
  laCtx({ text: list.map((p) => `${p.x} — ${p.tr} [${p.cat}]`).join('\n') });
  el.innerHTML = String(html`<div class="chips" style="margin-bottom:10px">${['', ...cats].map((c) => html`<a class="chip ${c === cat ? 'on' : ''}" href="#/la/${lang}/pro/${c}">${c || L('Tümü', 'All')}</a>`)}<a class="chip" href="#/pro">${icon('folder')}${L('Profesyonel Dil Akademisi', 'Professional Language Academy')}</a></div>
    <div class="card">${list.map((p, k) => html`<div class="list-row" style="align-items:flex-start"><button class="icon-btn" data-say="${P.pro.indexOf(p)}" aria-label="${L('Sesli oku', 'Read aloud')}">${icon('speaker')}</button><div class="grow"><b lang="${lang}">${p.x}</b> <span class="badge c">${p.cat}</span><div class="small">${p.tr}</div><div class="small muted"><em lang="${lang}">${p.ex}</em></div></div><button class="icon-btn" data-card="${P.pro.indexOf(p)}" aria-label="${L('Karta ekle', 'Add card')}">${icon('plus')}</button></div>`)}</div>`);
  $$('[data-say]', el).forEach((b) => (b.onclick = () => sayOnce(P.pro[b.dataset.say].ex, lang, { region: prof.region })));
  $$('[data-card]', el).forEach((b) => (b.onclick = () => { const p = P.pro[b.dataset.card]; toDeck({ lang, sub: 'expr', front: p.x, back: `${p.tr}\n${p.ex}`, ref: `la:${lang}:p:${p.x}` }); }));
}

// ─────────────────────────── Rhetoric ───────────────────────────
export async function rhetoric(el, params, { lang, P }) {
  laCtx({ text: P.rhetoric.map((r) => `${r.t}: ${r.body}`).join('\n') });
  el.innerHTML = String(html`<div class="grid g2">${P.rhetoric.map((r) => html`<article class="card"><h3>${r.t}</h3><div class="small prose">${raw(md(r.body))}</div></article>`)}</div>
    <p class="small muted" style="margin-top:10px">${L('“Örnek (Verbum)” işaretli cümleler Verbum’un kendi örnekleridir, alıntı değildir.', 'Sentences marked “Örnek (Verbum)” are Verbum’s own examples, not quotations.')} <a href="#/rhetoric">${L('Genel Retorik modülü', 'General Rhetoric module')}</a></p>`);
}

// ─────────────────────────── Infinite practice arena ───────────────────────────
// Mixed, endless drills built from the pack, the conjugation engine and your own cards. A focus
// category (e.g. from Mistake Intelligence) narrows the mix.
export async function practice(el, params, { lang, P, prof }) {
  const focus = params[0] || '';
  const lvl = lvlIdx(prof.level);
  const cards = (await db.all('cards')).filter((c) => c.lang === lang && c.kind === 'word' && c.back);
  // Items at or just above the learner's level; the whole pool if that leaves too few (e.g. English starts at B1).
  const near = (list) => { const f = list.filter((x) => lvlIdx(x.lvl) <= lvl + 1); return f.length >= 4 ? f : list; };
  const V = near(P.vocab), SEN = near(P.sentences);
  const gens = {
    meaning: () => { const v = pick(V); const o = shuffle([v, ...shuffle(P.vocab.filter((x) => x !== v)).slice(0, 3)]); return { cat: 'vocab', q: v.f, opts: o.map((x) => x.tr), a: v.tr, say: v.f, note: v.ex }; },
    reverse: () => { const v = pick(V); return { cat: 'vocab', q: v.tr, type: [v.f, v.l], a: v.f, say: v.f, note: L('Tanımlıkla birlikte ya da tanımlıksız yazabilirsin.', 'With or without the article.') }; },
    gap: () => { const s = pick(SEN); const g = parseGap(s.s); return { cat: g.cat, q: g.before + '____' + g.after, sub: s.tr, opts: shuffle([g.answer, ...g.distract]), a: g.answer, say: g.full }; },
    idiom: () => { const d = pick(P.idioms); const o = shuffle([d, ...shuffle(P.idioms.filter((x) => x !== d)).slice(0, 3)]); return { cat: 'vocab', q: d.x, opts: o.map((x) => x.tr), a: d.tr, say: d.x }; },
    conj: () => {
      if (!VERBS[lang]) return gens.meaning();
      const [inf] = pick(VERBS[lang]); const c = conjugate(lang, inf); const tl = TENSES[lang].slice(0, [1, 3, 6, 10, 14, 14][lvl]); const t = pick(tl); const p = Math.floor(Math.random() * 6); const f = c.tenses[t[0]]?.[p];
      if (!f) return gens.meaning();
      return { cat: 'conj', q: `${inf} → ${PERSONS[lang][p]} (${t[2]})`, type: [f, withPronoun(lang, p, f, t[0])], a: withPronoun(lang, p, f, t[0]), say: withPronoun(lang, p, f, t[0]) };
    },
    mycards: () => { if (cards.length < 4) return gens.meaning(); const c = pick(cards); const o = shuffle([c, ...shuffle(cards.filter((x) => x !== c)).slice(0, 3)]); return { cat: 'vocab', q: c.front, opts: o.map((x) => String(x.back).slice(0, 120)), a: String(c.back).slice(0, 120), say: c.front }; },
  };
  const forCat = { conj: ['conj'], spelling: ['conj', 'reverse'], vocab: ['meaning', 'reverse', 'idiom'], prep: ['gap'], article: ['gap', 'reverse'], agreement: ['gap'], tense: ['gap', 'conj'], mood: ['gap', 'conj'], order: ['gap'], falsefriend: ['meaning'] };
  const mix = focus && forCat[focus] ? forCat[focus] : ['meaning', 'reverse', 'gap', 'idiom', 'conj', 'mycards'];
  let right = 0, n = 0, streak = 0;
  const step = () => {
    const kind = pick(mix); const q = gens[kind]();
    laCtx({ exercise: `${q.q}${q.sub ? ' (' + q.sub + ')' : ''}${q.opts ? ' — options: ' + q.opts.join(' / ') : ''}` });
    el.innerHTML = String(html`<div class="row between" style="margin-bottom:8px"><div class="chips">${focus ? html`<span class="chip on">${L('Odak', 'Focus')}: ${catName(focus)}</span><a class="chip" href="#/la/${lang}/practice">${L('Karışık', 'Mixed')}</a>` : html`<span class="chip on">${L('Karışık sınırsız pratik', 'Mixed infinite practice')}</span>`}</div><span class="small muted">${right}/${n} · ${L('seri', 'streak')} ${streak}</span></div>
      <div class="card"><div class="eyebrow">${kind}</div><p class="la-q" lang="${kind === 'reverse' ? 'tr' : lang}">${q.q}</p>${q.sub ? html`<p class="small muted">${q.sub}</p>` : ''}
        ${q.opts ? html`<div class="options">${q.opts.map((o, k) => html`<button class="option" data-k="${k}"><span class="key">${k + 1}</span><span>${o}</span></button>`)}</div>` : html`<form id="pf" class="row" style="gap:8px"><input class="input grow" id="pa" lang="${lang}" autocomplete="off" autocapitalize="none" aria-label="${L('Cevap', 'Answer')}"><button class="btn primary">${L('Kontrol et', 'Check')}</button></form>`}<div id="fb"></div></div>`);
    const fin = (ok, accentOnly, given) => {
      laCtx({ exercise: `${q.q} — my answer: ${given}`, answer: q.a });
      n++; if (ok) { right++; streak++; } else { streak = 0; recordMistake(lang, accentOnly ? 'spelling' : { prep: 'prep', article: 'article', conj: 'conj', aux: 'conj', agree: 'agreement', tense: 'tense', mood: 'mood' }[q.cat] || q.cat || 'vocab', q.q, `${given} → ${q.a}`); }
      $('#fb', el).innerHTML = String(html`<div class="feedback ${ok ? 'ok' : ''}"><div class="verdict">${ok ? L('Doğru', 'Correct') : accentOnly ? L('Aksan hatası', 'Accent error') + ': ' + q.a : L('Doğrusu', 'Answer') + ': ' + q.a}</div>${q.note ? html`<p class="small muted">${q.note}</p>` : ''}<div class="row" style="gap:6px"><button class="btn sm" id="sy">${icon('speaker')}</button><button class="btn sm primary" id="nx">${L('Sonraki', 'Next')}${icon('chevron')}</button></div></div>`);
      $('#sy', el).onclick = () => sayOnce(q.say, lang, { region: prof.region }); $('#nx', el).onclick = step; $('#nx', el).focus();
    };
    if (q.opts) $$('[data-k]', el).forEach((b) => (b.onclick = () => { const v = q.opts[b.dataset.k]; $$('[data-k]', el).forEach((x) => { x.disabled = true; x.classList.add(q.opts[x.dataset.k] === q.a ? 'right' : x === b ? 'wrong' : 'dim'); }); fin(v === q.a, false, v); }));
    else { $('#pa', el).focus(); $('#pf', el).onsubmit = (e) => { e.preventDefault(); const v = $('#pa', el).value; const r = check(v, q.type, lang); $('#pa', el).disabled = true; fin(r.ok, r.accentOnly, v); }; }
  };
  step();
}

// ─────────────────────────── Adaptive placement ───────────────────────────
// Starts at A2, moves up after a right answer and down after a wrong one, 14 questions. The result is
// a provisional estimate, not a certified CEFR level.
export async function placement(el, params, { lang, P, prof }) {
  const bank = {};
  P.placement.forEach((q) => (bank[q.lvl] ||= []).push(q));
  // grammar-lesson questions with options extend the bank at each lesson's level
  P.grammar.forEach((g) => g.q.filter((q) => q.o).forEach((q) => (bank[g.lvl] ||= []).push({ lvl: g.lvl, q: q.q, o: q.o, a: q.a })));
  const levels = LEVELS.filter((l) => bank[l]?.length);
  if (params[0] !== 'run') {
    el.innerHTML = String(html`<div class="card"><h2>${L('Uyarlanabilir seviye sınavı', 'Adaptive placement test')}</h2>
      <p>${L('14 soru. Doğru cevaptan sonra sorular zorlaşır, yanlıştan sonra kolaylaşır. Sonuç geçici bir tahmindir; resmî bir CEFR belgesi değildir ve istediğin zaman ayarlardan değiştirebilirsin.', '14 questions. After a right answer questions get harder, after a wrong one easier. The result is a provisional estimate — not an official CEFR certificate — and you can change it any time in settings.')}</p>
      <p class="small muted">${L('Soru bankası', 'Question bank')}: ${levels.map((l) => `${l} (${bank[l].length})`).join(' · ')}</p>
      ${prof.placement ? html`<p class="small">${L('Son sonuç', 'Last result')}: <b>${prof.placement.level}</b> · ${fmtDate(prof.placement.at, state.settings.lang)}</p>` : ''}
      <a class="btn primary" href="#/la/${lang}/placement/run">${L('Başla', 'Start')}</a></div>`);
    return;
  }
  let li = Math.min(1, levels.length - 1), k = 0; const used = new Set(), log = [];
  const step = () => {
    if (k >= 14) return finish();
    const lv = levels[li], pool = bank[lv].filter((q) => !used.has(q)); const q = pool.length ? pick(pool) : pick(bank[lv]); used.add(q);
    const opts = shuffle(q.o.slice());
    el.innerHTML = String(html`<div class="card"><div class="row between"><span class="eyebrow">${k + 1}/14</span>${progressBar(k / 14)}</div><p class="la-q" lang="${lang}">${q.q}</p><div class="options">${opts.map((o, n) => html`<button class="option" data-o="${o}"><span class="key">${n + 1}</span><span lang="${lang}">${o}</span></button>`)}</div><button class="btn ghost sm" id="idk" style="margin-top:8px">${L('Bilmiyorum', 'I don’t know')}</button></div>`);
    const ans = (ok) => { log.push({ lvl: lv, ok }); li = ok ? Math.min(levels.length - 1, li + 1) : Math.max(0, li - 1); k++; step(); };
    $$('[data-o]', el).forEach((b) => (b.onclick = () => ans(b.dataset.o === q.a)));
    $('#idk', el).onclick = () => ans(false);
  };
  const finish = async () => {
    // highest level answered correctly at least twice with ≥ 60 % accuracy at that level
    const by = {}; log.forEach((x) => { (by[x.lvl] ||= { n: 0, ok: 0 }); by[x.lvl].n++; if (x.ok) by[x.lvl].ok++; });
    let est = levels[0];
    for (const l of levels) if (by[l] && by[l].ok >= 2 && by[l].ok / by[l].n >= 0.6) est = l;
    const p = await saveProfile(lang, { level: est, levelSource: 'placement', placement: { level: est, at: new Date().toISOString(), detail: by } });
    el.innerHTML = String(html`<div class="card"><div class="eyebrow">${L('Geçici tahmin', 'Provisional estimate')}</div><h2>${est}</h2>
      <table class="md-table"><thead><tr><th>${L('Seviye', 'Level')}</th><th>${L('Doğru', 'Correct')}</th></tr></thead><tbody>${levels.filter((l) => by[l]).map((l) => html`<tr><td>${l}</td><td>${by[l].ok}/${by[l].n}</td></tr>`)}</tbody></table>
      <p class="small muted">${L('Bu tahmin kısa bir sınava dayanır; dinleme ve konuşma ölçülmedi. Seviyen öğrendikçe ayarlardan değiştirilebilir.', 'This estimate is based on a short test; listening and speaking were not measured. You can change your level in settings as you progress.')}</p>
      <div class="row" style="gap:8px"><a class="btn primary" href="#/la/${lang}/home">${L('Akademiye dön', 'Back to the academy')}</a><a class="btn" href="#/la/${lang}/settings">${L('Seviyeyi ayarla', 'Adjust level')}</a></div></div>`);
    void p;
  };
  step();
}

// ─────────────────────────── AI language professors ───────────────────────────
const PROFS = {
  grammar: [L('Dil bilgisi profesörü', 'Grammar professor'), 'grammar and usage, with clear rules, exceptions and contrastive notes for Turkish speakers'],
  translation: [L('Çeviri hocası', 'Translation tutor'), 'translation between Turkish and the target language, accepting valid alternatives and explaining register'],
  writing: [L('Yazı ve üslup hocası', 'Writing & style tutor'), 'writing: precision, concision, register, structure, and natural phrasing'],
  etymology: [L('Etimoloji profesörü', 'Etymology professor'), 'word origins and historical linguistics. Only state etymologies you are confident are established; otherwise say you are unsure and point to Wiktionary/standard etymological dictionaries'],
  lesson: [L('Bu dersi çalış', 'Study this lesson'), 'a focused drill on ONE target structure (lesson mode, not free conversation)'],
  culture: [L('Edebiyat ve kültür hocası', 'Literature & culture tutor'), 'literature, history and culture. Never invent quotations; quote only public-domain texts you are certain of, with work and section, and otherwise paraphrase'],
};
const PERSONA = { en: 'an English-language professor focused on precise professional and academic WRITING', fr: 'a professeur de français (langue et littérature) who knows French phonetics, the subjonctif, registers (soutenu/courant/familier) and the Académie française norm', it: 'un professore di lingua italiana who knows Tuscan-based standard Italian, regional variation, the congiuntivo and the Italian literary tradition', es: 'un catedrático de lengua española who knows Peninsular and Latin American norms (RAE/ASALE), voseo, ser/estar and por/para' };
export async function professor(el, params, { lang, P, prof }) {
  const mode = PROFS[params[0]] ? params[0] : 'grammar';
  if (mode === 'lesson' && !params[1]) { location.hash = `#/la/${lang}/grammar`; return; }
  const topic = params[1] ? P.grammar.find((g) => g.id === params[1]) : null;
  const rec = recurring(await mistakes(lang)).filter((r) => r.recurring).map((r) => catName(r.cat));
  const key = `vprof:${lang}:${mode}`;
  let msgs = []; try { msgs = JSON.parse(sessionStorage.getItem(key) || '[]'); } catch {}
  const system = `You are ${PERSONA[lang]}, teaching a Turkish-speaking adult (CEFR ${prof.level}). Specialism now: ${PROFS[mode][1]}.
Explain in ${explainLang(prof)}; give examples in ${langEn(lang)} with translations. ${lang === 'es' ? `Learner's regional preference: ${prof.region}. Mention regional differences where relevant.` : ''}
Be concrete: rules, minimal examples, typical Turkish-speaker errors, and one short exercise at the end when useful.
${topic ? `Current lesson: ${topic.t} (${topic.lvl}).` : ''} ${rec.length ? `The learner's recurring weak areas: ${rec.join(', ')}.` : ''}
${mode === 'lesson' && topic ? `LESSON MODE — practise ONLY this target structure: "${topic.t}" (${topic.tt}). Rule summary: ${String(topic.body).slice(0, 600)}
Each turn: ask ONE short question in ${langEn(lang)} that the learner can only answer well by using the structure — a tiny situation plus a question (for the French subjunctive, for example: "Ton collègue est en retard. Que faut-il qu'il fasse ?"). Do not answer it yourself.
After the learner answers: 1) say whether it is correct and give the corrected sentence if needed; 2) give the reason in one line in ${explainLang(prof)}; 3) "Bir daha dene:" followed by a NEW, similar question. Accept every grammatical, natural answer. Never drift into free conversation; if the learner goes off-topic, briefly steer back to the structure.` : ''}`;
  el.innerHTML = String(html`<div class="chips" style="margin-bottom:10px">${Object.entries(PROFS).map(([id, [t]]) => html`<a class="chip ${id === mode ? 'on' : ''}" href="#/la/${lang}/professor/${id}">${t}</a>`)}<a class="chip" href="#/poly/professor">${L('Polyglot profesörü', 'Polyglot professor')}</a></div>
    ${topic ? html`<div class="chips" style="margin-bottom:8px"><span class="chip">${L('Bağlam', 'Context')}: ${topic.t}</span></div>` : ''}
    ${(await aiReady()) ? '' : configureAI()}
    <div class="chat-shell"><div class="chat" id="chat" aria-live="polite"></div>
      <form class="composer" id="pf"><textarea class="input" id="pi" rows="2" aria-label="${L('Sorun', 'Your question')}" placeholder="${topic ? L(`“${topic.t}” hakkında sor…`, `Ask about “${topic.t}”…`) : L('Sorunu yaz…', 'Ask your question…')}"></textarea>
      <div class="row" style="gap:6px"><button class="btn primary" id="ps">${icon('send')}${L('Sor', 'Ask')}</button><button class="btn ghost" type="button" id="pstop" hidden>${icon('stop')}${L('Durdur', 'Stop')}</button><button class="btn ghost" type="button" id="pclear">${L('Yeni konuşma', 'New conversation')}</button><button class="btn ghost" type="button" id="psave">${icon('note')}${L('Deftere kaydet', 'Save to notebook')}</button></div></form></div>`);
  const chat = $('#chat', el); let ctl = null;
  const route = location.hash;
  // A reply that arrives after the learner has left must not land in another lesson.
  addEventListener('hashchange', () => ctl?.abort(), { once: true });
  if (mode === 'lesson' && topic) {
    const intro = document.createElement('div'); intro.className = 'notice small'; intro.style.marginBottom = '8px';
    intro.innerHTML = String(html`${icon('goal')}<div class="grow">${L('Ders modu: yalnız', 'Lesson mode: only')} <b lang="${lang}">${topic.t}</b>. ${L('Her cevaptan sonra düzeltme, kısa gerekçe ve yeni bir deneme gelir.', 'After each answer: a correction, a short reason and a new try.')} <a href="#/la/${lang}/speak">${L('Serbest konuşmak istersen burası', 'For free conversation, go here')}</a></div>${msgs.length ? '' : html`<button class="btn primary sm" id="pfirst">${icon('play')}${L('İlk soruyu getir', 'Get the first question')}</button>`}`);
    chat.before(intro);
  }
  const bubble = (m) => { const d = document.createElement('div'); d.className = 'msg ' + (m.role === 'user' ? 'me' : 'ai'); d.innerHTML = m.role === 'user' ? String(html`<p>${m.content}</p>`) : md(m.content); chat.appendChild(d); chat.scrollTop = chat.scrollHeight; return d; };
  msgs.forEach(bubble);
  $('#pf', el).onsubmit = async (e) => {
    e.preventDefault(); const v = $('#pi', el).value.trim(); if (!v || ctl) return;
    if (!(await aiReady())) { toast(L('Önce yapay zekâyı yapılandır.', 'Configure AI first.'), 'warn'); return; }
    $('#pi', el).value = ''; msgs.push({ role: 'user', content: v }); bubble(msgs.at(-1));
    const out = bubble({ role: 'assistant', content: '' }); out.innerHTML = String(spinner(L('Düşünüyor…', 'Thinking…')));
    ctl = new AbortController(); $('#pstop', el).hidden = false;
    try {
      const text = await ai({ system, messages: msgs.slice(-12), signal: ctl.signal, feature: 'la-professor', onText: (t) => { if (location.hash === route) out.innerHTML = md(t); } });
      if (location.hash !== route) return;
      out.innerHTML = md(text); msgs.push({ role: 'assistant', content: text });
      try { sessionStorage.setItem(key, JSON.stringify(msgs.slice(-20))); } catch {}
    } catch (err) { out.innerHTML = String(html`<div class="notice bad">${err instanceof AIError ? err.message : String(err.message || err)}</div>`); msgs.pop(); }
    finally { ctl = null; $('#pstop', el).hidden = true; }
  };
  $('#pstop', el).onclick = () => ctl?.abort();
  $('#pfirst', el)?.addEventListener('click', (e) => { e.currentTarget.remove(); $('#pi', el).value = L('Hazırım, ilk soruyu sor.', 'I am ready — ask the first question.'); $('#pf', el).requestSubmit(); });
  $('#pclear', el).onclick = () => { msgs = []; sessionStorage.removeItem(key); chat.innerHTML = ''; };
  $('#psave', el).onclick = async () => { if (!msgs.length) return; await saveNote({ title: `${langName(lang)} · ${PROFS[mode][0]}`, text: msgs.map((m) => (m.role === 'user' ? '❓ ' : '') + m.content).join('\n\n'), source: 'Verbum AI', tags: [lang, 'professor'] }); toast(L('Dil defterine kaydedildi.', 'Saved to the language notebook.'), 'ok'); };
}

// ─────────────────────────── FSRS review (per language / deck) ───────────────────────────
export async function review(el, _p, { lang }) {
  const cards = (await db.all('cards')).filter((c) => c.lang === lang);
  const now = new Date();
  const by = {};
  cards.forEach((c) => { const s = c.extra?.sub || (c.kind === 'word' ? 'vocab' : 'personal'); (by[s] ||= { n: 0, due: 0, deck: c.deck }); by[s].n++; if (!c.suspended && new Date(c.fsrs.due) <= now) by[s].due++; });
  const due = Object.values(by).reduce((a, b) => a + b.due, 0);
  laCtx({ text: `${langName(lang)} cards: ${cards.length}, due now ${due}. Decks: ` + Object.entries(by).map(([s, v]) => `${s} ${v.n} (${v.due} due)`).join(', ') });
  el.innerHTML = String(html`<div class="kpis"><div class="kpi"><div class="l">${L('Bu dilin kartları', 'Cards in this language')}</div><div class="v">${cards.length}</div></div><div class="kpi"><div class="l">${L('Şimdi bekleyen', 'Due now')}</div><div class="v">${due}</div></div></div>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px"><a class="btn primary" href="#/review/lang/${lang}">${icon('repeat')}${L(`${langName(lang)} tekrarını başlat`, `Review ${langName(lang)}`)}</a><a class="btn" href="#/review">${L('Tüm dilleri tekrar et', 'Review all languages')}</a><a class="btn ghost" href="#/review/browse">${L('Kart tarayıcı', 'Card browser')}</a></div>
    <div class="card">${DECK_SUBS.filter(([s]) => by[s]).map(([s]) => html`<div class="list-row"><span class="grow"><b>${deckName(lang, s)}</b><div class="small muted">${by[s].n} ${L('kart', 'cards')}</div></span><span class="badge ${by[s].due ? 'b' : 'plain'}">${by[s].due} ${L('bekliyor', 'due')}</span><a class="btn sm" href="#/review/deck/${encodeURIComponent(deckName(lang, s))}">${L('Tekrar', 'Review')}</a></div>`)}${!cards.length ? html`<p class="muted">${L('Bu dilde henüz kart yok. Kelime Akademisi’nde “Öğreniyorum”a basınca kart oluşur.', 'No cards in this language yet. “Learning” in the Vocabulary Academy creates cards.')}</p>` : ''}</div>`);
}

// ─────────────────────────── Language notebook ───────────────────────────
export async function notebook(el, _p, { lang, P }) {
  const [notes, states, mis] = await Promise.all([listNotes(), wordStates(lang), mistakes(lang)]);
  const mine = notes.filter((n) => (n.tags || []).includes(lang));
  const favs = [...states.values()].filter((s) => s.fav);
  laCtx({ text: `Notes: ${mine.slice(0, 10).map((n) => (n.title || '') + ': ' + String(n.text).slice(0, 200)).join(' | ')}\nFavourite words: ${favs.map((f) => f.lemma).join(', ')}\nRecent mistakes: ${mis.slice(-15).map((m) => m.cat + ': ' + (m.detail || m.item)).join(' | ')}` });
  el.innerHTML = String(html`<div class="grid g2">
    <div class="card"><div class="eyebrow">${L('Yeni not', 'New note')}</div><form id="nf" class="stack"><input class="input" id="nt" placeholder="${L('Başlık', 'Title')}" aria-label="${L('Başlık', 'Title')}"><textarea class="input" id="nb" rows="4" lang="${lang}" aria-label="${L('Not', 'Note')}" placeholder="${L('Kural, örnek, kendi cümlen…', 'A rule, an example, your own sentence…')}"></textarea><button class="btn primary sm">${L('Kaydet', 'Save')}</button></form></div>
    <div class="card"><div class="eyebrow">${L('Favori kelimeler', 'Favourite words')}</div>${favs.length ? html`<div class="chips">${favs.map((f) => html`<a class="chip" lang="${lang}" href="#/la/${lang}/dict/${encodeURIComponent(f.lemma)}">${f.lemma}</a>`)}</div>` : html`<p class="small muted">${L('Kelime ekranında ★ ile favori ekle.', 'Add favourites with ★ on the word screen.')}</p>`}</div></div>
    <h2 class="section-title">${L('Notların', 'Your notes')} (${mine.length})</h2><div class="card">${mine.length ? mine.map((n) => html`<details class="list-row" style="display:block"><summary><b>${n.title || L('Adsız not', 'Untitled')}</b> <span class="tiny muted">${fmtDate(n.at, state.settings.lang)}</span></summary><div class="small prose" style="white-space:pre-wrap" lang="${lang}">${n.text}</div></details>`) : html`<p class="muted small">${L('Henüz not yok. Profesör ve konuşma ekranlarından da deftere kaydedebilirsin.', 'No notes yet. You can also save from the professor and conversation screens.')}</p>`}</div>
    <div class="row between" style="align-items:baseline"><h2 class="section-title">${L('Son hataların', 'Recent mistakes')}</h2>${mis.length ? html`<a class="btn sm" href="#/la/${lang}/mistaketest">${icon('spark')}${L('Hatalarımdan AI test', 'AI test from my mistakes')}</a>` : ''}</div><div class="card">${mis.slice(-15).reverse().map((m) => html`<div class="list-row"><span class="badge c">${catName(m.cat)}</span><span class="grow small" lang="${lang}">${m.detail || m.item}</span><span class="tiny muted">${fmtDate(m.at, state.settings.lang)}</span></div>`)}${!mis.length ? html`<p class="small muted">${L('Kayıtlı hata yok.', 'No mistakes recorded.')}</p>` : ''}</div>`);
  $('#nf', el).onsubmit = async (e) => { e.preventDefault(); const text = $('#nb', el).value.trim(); if (!text) return; await saveNote({ title: $('#nt', el).value.trim() || langName(lang), text, source: 'Verbum ' + langName(lang), tags: [lang] }); toast(L('Kaydedildi.', 'Saved.'), 'ok'); globalThis.verbumRefresh(); };
}

// ─────────────────────────── Progress & mistake intelligence ───────────────────────────
export async function progress(el, _p, { lang, P, prof }) {
  const [cards, revlog, states, mis, gdone] = await Promise.all([db.all('cards'), db.all('revlog'), wordStates(lang), mistakes(lang), kvGet(`la:${lang}:gdone`, [])]);
  const mine = cards.filter((c) => c.lang === lang), ids = new Set(mine.map((c) => c.id));
  const revs = revlog.filter((r) => ids.has(r.card));
  const since = Date.now() - 30 * 864e5, recent = revs.filter((r) => new Date(r.at).getTime() >= since);
  const ok = recent.filter((r) => r.rating >= 3).length;
  const ws = [...states.values()];
  const ls = {}; mine.forEach((c) => { const s = learnState(c); ls[s] = (ls[s] || 0) + 1; });
  const rec = recurring(mis);
  laCtx({ text: `Level ${prof.level} (${prof.levelSource}). Known words ${ws.filter((s) => s.state === 'known').length}, learning ${ws.filter((s) => s.state === 'learning').length}. Reviews in 30 days: ${recent.length}, recall ${recent.length ? Math.round((ok / recent.length) * 100) : 0}% (meaningful only from 20 reviews). Card states: ${JSON.stringify(ls)}. Grammar lessons ${gdone.length}/${P.grammar.length}. Mistake categories (30 days): ${rec.map((r) => `${r.cat} ${r.n} on ${r.days} days${r.recurring ? ' RECURRING' : ''}`).join('; ') || 'none'}.` });
  const days = Array.from({ length: 14 }, (_, d) => { const day = new Date(Date.now() - (13 - d) * 864e5).toISOString().slice(0, 10); return revs.filter((r) => r.at.slice(0, 10) === day).length; });
  el.innerHTML = String(html`<div class="kpis">
      <div class="kpi"><div class="l">${L('Bilinen kelime (beyan)', 'Known words (self-reported)')}</div><div class="v">${ws.filter((s) => s.state === 'known').length}</div></div>
      <div class="kpi"><div class="l">${L('Öğrenilen (kartlı)', 'Learning (with cards)')}</div><div class="v">${ws.filter((s) => s.state === 'learning').length}</div></div>
      <div class="kpi"><div class="l">${L('30 günde tekrar', 'Reviews, 30 days')}</div><div class="v">${recent.length}</div></div>
      <div class="kpi"><div class="l">${L('30 gün hatırlama', 'Recall, 30 days')}</div><div class="v">${recent.length >= 20 ? Math.round((ok / recent.length) * 100) + '%' : '—'}</div></div></div>
    ${recent.length < 20 ? html`<p class="tiny muted">${L('Hatırlama oranı en az 20 tekrardan sonra gösterilir; daha azıyla anlamlı değildir.', 'Recall rate is shown after at least 20 reviews; fewer would not be meaningful.')}</p>` : ''}
    <div class="grid g2"><div class="card"><div class="eyebrow">${L('Kart durumları', 'Card states')}</div>${Object.keys(STATE_LABEL).map((s) => html`<div class="list-row"><span class="grow">${L(...STATE_LABEL[s])}</span><b>${ls[s] || 0}</b></div>`)}</div>
      <div class="card"><div class="eyebrow">${L('Son 14 gün tekrar', 'Reviews, last 14 days')}</div><div class="bars la-bars" role="img" aria-label="${days.join(', ')}">${days.map((n) => html`<div class="la-bar"><span style="height:${Math.round((n / Math.max(1, ...days)) * 100)}%"></span><em>${n || ''}</em></div>`)}</div>
        <p class="small" style="margin-top:8px">${L('Seviye', 'Level')}: <b>${prof.level}</b> (${prof.levelSource === 'placement' ? L('sınav tahmini', 'test estimate') : prof.levelSource === 'manual' ? L('kendi seçimin', 'your choice') : L('varsayılan', 'default')}) · ${L('Dil bilgisi', 'Grammar')}: ${gdone.length}/${P.grammar.length}</p></div></div>
    <div class="row between" style="align-items:baseline"><h2 class="section-title">${L('Hata analizi', 'Mistake intelligence')}</h2>${mis.length ? html`<a class="btn sm" href="#/la/${lang}/mistaketest">${icon('spark')}${L('Hatalarımdan AI test', 'AI test from my mistakes')}</a>` : ''}</div>
    <p class="small muted">${L('Tek bir hata zayıflık sayılmaz. Bir kategori ancak 30 gün içinde en az 2 farklı günde 3 veya daha fazla hata olunca “tekrarlayan” olarak işaretlenir.', 'A single mistake is not a weakness. A category is flagged as “recurring” only with 3+ mistakes on at least 2 different days within 30 days.')}</p>
    <div class="card">${rec.length ? rec.map((r) => html`<div class="list-row"><span class="grow"><b>${catName(r.cat)}</b><div class="tiny muted">${r.n} ${L('hata', 'mistakes')} · ${r.days} ${L('gün', 'days')}</div></span>${r.recurring ? html`<span class="badge warn">${L('tekrarlayan', 'recurring')}</span><a class="btn sm" href="#/la/${lang}/practice/${r.cat}">${L('Çalış', 'Practise')}</a>` : html`<span class="badge plain">${L('tekil', 'isolated')}</span>`}</div>`) : html`<p class="small muted">${L('Son 30 günde kayıtlı hata yok.', 'No mistakes recorded in the last 30 days.')}</p>`}</div>`);
}

// ─────────────────────────── Academy settings ───────────────────────────
export async function settings(el, _p, { lang, prof }) {
  const vs = ttsEngine() === 'web' ? voicesFor(voiceTag(lang, prof.region)) : [];
  const cur = (state.settings.voice?.byLang || {})[lang] || '';
  const exName = { tr: 'Türkçe', target: langName(lang), both: L('Türkçe + hedef dil terimleri', 'Turkish + target-language terms'), en: 'English' }[prof.explain] || 'Türkçe';
  el.innerHTML = String(html`<div class="card" style="max-width:640px;margin-bottom:12px"><div class="eyebrow">${L('Bu akademide diller', 'Languages in this academy')}</div>
    <dl class="lang-dl">
      <dt>${L('Çalışılan dil', 'Study language')}</dt><dd><b>${langName(lang)}</b></dd>
      <dt>${L('Arayüz dili', 'Interface language')}</dt><dd>${state.settings.lang === 'en' ? 'English' : 'Türkçe'} <span class="tiny muted">· ${L('üst çubuktaki TR/EN; çalışılan dili değiştirmez', 'TR/EN in the top bar; does not change the study language')}</span></dd>
      <dt>${L('Açıklama dili', 'Explanation language')}</dt><dd>${exName}</dd>
      <dt>${L('Karşılık (kaynak) dili', 'Source (translation) language')}</dt><dd>Türkçe</dd>
      <dt>${L('Seslendirme', 'Speech')}</dt><dd>${voiceTag(lang, prof.region)}${cur ? ' · ' + cur : ' · ' + L('otomatik ses', 'automatic voice')}</dd>
    </dl></div>
  <div class="card stack" style="max-width:640px">
    <label class="field"><span>${L('Çalışma düzeyi', 'Study level')}</span><select class="input" id="lv">${LEVELS.map((l) => html`<option ${prof.level === l ? 'selected' : ''}>${l}</option>`)}</select><span class="field-help">${prof.levelSource === 'placement' ? L('Şu anki değer seviye sınavından geldi.', 'The current value came from the placement test.') : ''}</span></label>
    <label class="field"><span>${L('Günlük yeni kelime hedefi', 'Daily new-word target')}</span><input class="input" id="dt" type="number" min="0" max="60" value="${prof.daily.target}"><span class="field-help">${L('Her yeni kelime ilk haftalarda birkaç tekrar getirir; hedefi tekrar yüküne göre ayarla.', 'Each new word brings several reviews in the first weeks; set the target with your review load in mind.')}</span></label>
    <label class="lswitch"><input type="checkbox" id="dp" ${prof.daily.paused ? 'checked' : ''}><span>${L('Yeni kelimeleri duraklat (tekrarlar sürer)', 'Pause new words (reviews continue)')}</span></label>
    <label class="field"><span>${L('Açıklama dili', 'Explanation language')}</span><select class="input" id="ex">${[['tr', 'Türkçe'], ['target', langName(lang)], ['both', L('Türkçe + hedef dil terimleri', 'Turkish + target-language terms')], ['en', 'English']].map(([v, t]) => html`<option value="${v}" ${prof.explain === v ? 'selected' : ''}>${t}</option>`)}</select><span class="field-help">${L('AI profesör ve konuşma ekranlarında kullanılır. Arayüz dili bundan bağımsızdır.', 'Used by the AI professor and conversation screens. The interface language is independent of this.')}</span></label>
    ${lang === 'es' ? html`<label class="field"><span>${L('İspanyolca bölge tercihi', 'Spanish regional preference')}</span><select class="input" id="rg">${[['es-ES', L('İspanya (vosotros, distinción)', 'Spain (vosotros, distinción)')], ['es-419', L('Latin Amerika (ustedes, seseo, voseo tabloları)', 'Latin America (ustedes, seseo, voseo tables)')], ['mixed', L('Karışık / nötr', 'Mixed / neutral')]].map(([v, t]) => html`<option value="${v}" ${prof.region === v ? 'selected' : ''}>${t}</option>`)}</select></label>` : ''}
    <label class="field"><span>${L('Ses', 'Voice')}</span>${vs.length ? html`<select class="input" id="vc"><option value="">${L('Otomatik', 'Automatic')}</option>${vs.map((v) => html`<option ${cur === v.name ? 'selected' : ''}>${v.name}</option>`)}</select>` : html`<p class="small muted">${voiceInfo(lang, prof.region).text}</p>`}<span class="field-help">${L('Tüm sesler cihazın sentetik sesleridir.', 'All voices are the device’s synthetic voices.')}</span></label>
    <div class="row" style="gap:8px"><button class="btn primary" id="sv">${L('Kaydet', 'Save')}</button><a class="btn ghost" href="#/la/${lang}/placement">${L('Seviye sınavı', 'Placement test')}</a></div></div>`);
  $('#sv', el).onclick = async () => {
    const level = $('#lv', el).value;
    await saveProfile(lang, { level, levelSource: level !== prof.level ? 'manual' : prof.levelSource, daily: { ...prof.daily, target: Math.max(0, Math.min(60, Number($('#dt', el).value) || 0)), paused: $('#dp', el).checked }, explain: $('#ex', el).value, ...(lang === 'es' ? { region: $('#rg', el).value } : {}) });
    if ($('#vc', el)) await setSetting('voice.byLang', { ...(state.settings.voice?.byLang || {}), [lang]: $('#vc', el).value }, { silent: true });
    toast(L('Akademi ayarları kaydedildi.', 'Academy settings saved.'), 'ok');
  };
}

// ─────────────────────────── Adaptive lesson generator (AI) ───────────────────────────
// The AI must return a lesson in Verbum's lesson schema; it is validated before it is shown or saved,
// saved lessons work offline, and they stay labelled as AI-generated.
export function validLesson(j) {
  if (!j || typeof j !== 'object') return 'not an object';
  if (!j.title || typeof j.title !== 'string') return 'title';
  if (!j.explanation || String(j.explanation).length < 120) return 'explanation';
  if (!Array.isArray(j.examples) || j.examples.length < 2 || !j.examples.every((e) => Array.isArray(e) && e.length === 2 && e[0] && e[1])) return 'examples';
  if (!Array.isArray(j.questions) || j.questions.length < 3) return 'questions';
  for (const q of j.questions) { if (!q.q || !q.a) return 'question'; if (q.options && !q.options.includes(q.a)) return 'answer not in options'; }
  return '';
}
export async function lessonGen(el, _p, { lang, P, prof }) {
  const rec = recurring(await mistakes(lang)).filter((r) => r.recurring);
  const ready = await aiReady();
  el.innerHTML = String(html`<a class="btn ghost sm" href="#/la/${lang}/grammar">${icon('back')}${L('Dil bilgisi', 'Grammar')}</a>
    <div class="card stack" style="max-width:720px;margin-top:8px"><h2>${L('Uyarlanabilir ders üretici', 'Adaptive lesson generator')}</h2>
      <p class="small">${L('Seviyene ve tekrarlayan hatalarına göre kısa bir ders üretir: açıklama, örnekler ve alıştırmalar. Ders doğrulanır, kaydedilir ve çevrimdışı da açılır.', 'Generates a short lesson for your level and recurring mistakes: explanation, examples and exercises. The lesson is validated, saved and also opens offline.')}</p>
      ${ready ? '' : configureAI(true)}
      <label class="field"><span>${L('Konu', 'Topic')}</span><input class="input" id="lt" placeholder="${L('ör. edatlar, geçmiş zaman, kibar istekler…', 'e.g. prepositions, past tense, polite requests…')}" value="${rec[0] ? catName(rec[0].cat) : ''}"></label>
      ${rec.length ? html`<div class="chips">${rec.map((r) => html`<button class="chip" data-t="${catName(r.cat)}">${catName(r.cat)} · ${r.n}</button>`)}</div>` : ''}
      <label class="field"><span>${L('Seviye', 'Level')}</span><select class="input" id="ll">${LEVELS.map((l) => html`<option ${l === prof.level ? 'selected' : ''}>${l}</option>`)}</select></label>
      <button class="btn primary" id="gen" ${ready ? '' : 'disabled'}>${icon('spark')}${L('Ders üret', 'Generate lesson')}</button><div id="go"></div></div>`);
  $$('[data-t]', el).forEach((b) => (b.onclick = () => ($('#lt', el).value = b.dataset.t)));
  $('#gen', el).onclick = async () => {
    const topic = $('#lt', el).value.trim(); if (!topic) { toast(L('Bir konu yaz.', 'Enter a topic.'), 'warn'); return; }
    const lvl = $('#ll', el).value, out = $('#go', el); $('#gen', el).disabled = true; out.innerHTML = String(spinner(L('Ders hazırlanıyor…', 'Preparing the lesson…')));
    try {
      const j = await aiJSON({ feature: 'la-lessongen', maxTokens: 1800, system: `You are ${PERSONA[lang]}. Write a short grammar/usage lesson for a Turkish-speaking adult at CEFR ${lvl}. Explanation in ${explainLang(prof)} (Markdown allowed), examples in ${langEn(lang)} with Turkish translations. Use only standard, uncontroversial grammar. Do not include quotations.`, prompt: `Topic: ${topic}\nReturn JSON: {"title": "lesson title in ${langEn(lang)}", "subtitle": "Turkish subtitle", "explanation": "...", "examples": [["${langEn(lang)} sentence", "Turkish translation"], ...4-6], "questions": [{"q": "gap sentence or question", "options": ["..", "..", ".."], "a": "correct option", "why": "short Turkish explanation"}, ...4-6]}` });
      const bad = validLesson(j);
      if (bad) { out.innerHTML = String(html`<div class="notice bad">${L('AI geçerli bir ders yapısı döndürmedi (', 'The AI did not return a valid lesson structure (')}${bad}). ${L('Tekrar deneyebilirsin; hiçbir şey kaydedilmedi.', 'You can try again; nothing was saved.')}</div>`); $('#gen', el).disabled = false; return; }
      const lesson = { id: 'ai-' + Date.now().toString(36), lvl, t: j.title, tt: j.subtitle || topic, body: String(j.explanation), ex: j.examples.slice(0, 8), q: j.questions.slice(0, 8).map((q) => ({ q: q.q, ...(q.options ? { o: q.options } : {}), a: q.a, w: q.why || '' })), at: new Date().toISOString(), src: 'ai' };
      const list = await kvGet(`la:${lang}:ailessons`, []); list.unshift(lesson); await kvSet(`la:${lang}:ailessons`, list.slice(0, 50));
      location.hash = `#/la/${lang}/grammar/${lesson.id}`;
    } catch (e) { out.innerHTML = String(html`<div class="notice bad">${e instanceof AIError ? e.message : String(e.message || e)}</div>`); $('#gen', el).disabled = false; }
  };
}
