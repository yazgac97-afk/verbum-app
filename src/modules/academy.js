import { html, raw, $, shuffle } from '../core/util.js';
import { L, state, toast } from '../core/state.js';
import { icon, spinner, progressBar, srcBadge } from '../ui/components.js';
import { COURSES, listFor, TR_LISTS } from '../data/wordlists.js';
import { lookup, summarize } from '../lexicon/lookup.js';
import { entryView, bindEntry, runAI, saveWord } from './shared.js';
import { dailyPlan } from './today.js';
import { db } from '../core/db.js';
import { lower } from '../core/turkish.js';

// 04 · VOCABULARY ACADEMY — courses, lesson flow (source entry → context → recall → card), set quiz,
// and the historical-language academy with Modern ⇄ Historical Turkish tools.
export async function render(el, params) {
  if (params[0] === 'daily') return dailySet(el);
  if (params[0] === 'course') return course(el, params[1]);
  if (params[0] === 'historical') return historical(el);
  const cards = await db.all('cards');
  const known = new Set(cards.filter((c) => c.kind === 'word').map((c) => c.front.toLowerCase()));
  el.innerHTML = String(html`
    <div class="hero"><h1>${L('Kelime Akademisi', 'Vocabulary Academy')}</h1>
    <p class="lede">${L('Amaç nadir kelime biriktirmek değil, doğru kelimeyi doğru yerde kullanmak. Her ders: kaynaklı tanım → bağlam → hatırlama → kart.', 'The goal is not hoarding rare words but using the right word in the right place. Every lesson: sourced definition → context → recall → card.')}</p></div>
    <div class="grid g2">
      <a class="card feature hover" href="#/academy/daily" style="text-decoration:none;color:inherit"><div class="caps">${L('Günlük', 'Daily')}</div><h2 style="margin-top:6px">${L('Günün 10+10 kelimesi', 'Today’s 10+10 words')}</h2><p class="ink2">${L('Her gün 10 Türkçe + 10 İngilizce yeni kelime; bildiğin kelimeler atlanır.', '10 new Turkish + 10 new English words a day; words you already know are skipped.')}</p></a>
      <a class="card feature hover" href="#/academy/historical" style="text-decoration:none;color:inherit"><div class="caps">${L('Tarihî dil', 'Historical language')}</div><h2 style="margin-top:6px">${L('Osmanlı Türkçesi Akademisi', 'Ottoman Turkish Academy')}</h2><p class="ink2">${L('Osmanlı dönemi kelimeleri, Arapça–Farsça etkiler ve Modern ⇄ Tarihî Türkçe dönüştürücüler.', 'Ottoman-era vocabulary, Arabic–Persian influence and Modern ⇄ Historical Turkish converters.')}</p></a>
    </div>
    <div class="section-title"><h2>${L('Kurslar', 'Courses')}</h2></div>
    <div class="grid gauto">${COURSES.map((c) => { const l = listFor(c); const k = l.words.filter((w) => known.has(w.toLowerCase())).length; return html`
      <a class="card hover" href="#/academy/course/${c.id}" style="text-decoration:none;color:inherit"><div class="row between"><span class="chip">${c.lang === 'tr' ? 'Türkçe' : 'English'}</span><span class="tiny muted">${k}/${l.words.length}</span></div>
      <h3 style="margin-top:10px">${L(l.tr, l.en)}</h3><div class="small muted clamp2">${l.words.slice(0, 6).join(' · ')}…</div><div style="margin-top:10px">${raw(String(progressBar(k / l.words.length)))}</div></a>`; })}</div>
    <p class="tiny muted" style="margin-top:14px">${L('Kurs listeleri yalnızca kelime içerir; anlam ve köken her zaman kaynaktan çekilir. Kitaplarından gelen kurslar (Word Power Made Easy, Etymologicon…) bir sonraki aşamada eklenecek.', 'Course lists contain words only; meanings and origins are always fetched from sources. Courses from your books (Word Power Made Easy, Etymologicon…) are added in the next stage.')}</p>`);
}

async function dailySet(el) {
  const p = await dailyPlan();
  const words = [...p.newTr.map((x) => ({ ...x, lang: 'tr' })), ...p.newEn.map((x) => ({ ...x, lang: 'en' }))];
  lesson(el, words, L('Günün 10+10 kelimesi', 'Today’s 10+10 words'));
}
async function course(el, id) {
  const c = COURSES.find((x) => x.id === id);
  if (!c) { el.innerHTML = '<div class="notice">?</div>'; return; }
  const l = listFor(c);
  const cards = await db.all('cards');
  const known = new Set(cards.filter((x) => x.kind === 'word').map((x) => x.front.toLowerCase()));
  const todo = l.words.filter((w) => !known.has(w.toLowerCase()));
  el.innerHTML = String(html`<a class="btn ghost small" href="#/academy">${icon('back')}${L('Akademi', 'Academy')}</a>
    <div class="hero"><h1>${L(l.tr, l.en)}</h1>${l.note ? html`<div class="notice">${L(l.note.tr, l.note.en)}</div>` : ''}</div>
    <div class="row" style="margin-bottom:14px"><button class="btn primary" id="start">${L('Sıradaki 8 kelimeyle ders başlat', 'Start a lesson with the next 8 words')}</button><span class="muted small">${todo.length} ${L('kelime kaldı', 'words left')}</span></div>
    <div class="card"><div class="row">${l.words.map((w) => html`<a class="chip click ${known.has(w.toLowerCase()) ? 'on' : ''}" href="#/lexicon/${encodeURIComponent(w)}/${c.lang}">${w}</a>`)}</div></div>`);
  $('#start', el).onclick = () => lesson(el, todo.slice(0, 8).map((w) => ({ word: w, lang: c.lang })), L(l.tr, l.en));
}

// Lesson flow
async function lesson(el, words, title) {
  if (!words.length) { el.innerHTML = String(html`<div class="empty"><h3>${L('Bu setteki tüm kelimeler kartlarında', 'Every word in this set is already in your cards')}</h3><a class="btn primary" href="#/review">${L('Tekrara git', 'Go to review')}</a></div>`); return; }
  let i = 0;
  const learned = [];
  const step = async () => {
    if (i >= words.length) return quiz(el, learned, title);
    const w = words[i];
    el.innerHTML = String(html`<div class="row between"><a class="btn ghost small" href="#/academy">${icon('back')}${L('Akademi', 'Academy')}</a><span class="muted small">${title} · ${i + 1}/${words.length}</span></div>
      <div style="margin:10px 0 16px">${raw(String(progressBar(i / words.length)))}</div>
      <div class="card" id="ent">${spinner(L('Kaynaktan yükleniyor…', 'Loading from source…'))}</div>
      <div class="grid g2" style="margin-top:14px">
        <div class="card"><div class="caps">${L('Bağlam (AI)', 'Context (AI)')}</div><p class="small ink2" style="margin-top:6px">${L('Doğal kullanım, kayıt ve iki örnek cümle.', 'Natural usage, register and two example sentences.')}</p><button class="btn small" id="ctx">${icon('spark')}${L('Açıkla', 'Explain')}</button><div id="ctxOut" style="margin-top:10px"></div></div>
        <div class="card"><div class="caps">${L('Kendi cümlen', 'Your own sentence')}</div><textarea class="input" id="own" placeholder="${L('Bu kelimeyle bir cümle yaz…', 'Write a sentence with this word…')}" style="min-height:70px;margin-top:8px"></textarea><button class="btn small" id="chk" style="margin-top:8px">${L('Değerlendir', 'Check')}</button><div id="chkOut" style="margin-top:10px"></div></div>
      </div>
      <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn" id="skip">${L('Biliyorum, atla', 'I know it, skip')}</button><button class="btn primary" id="next">${L('Kartlara ekle ve devam', 'Add to cards & continue')} ${icon('arrow')}</button></div>`);
    const entry = await lookup(w.word, w.lang);
    const sum = summarize(entry);
    $('#ent', el).innerHTML = entryView(entry, sum, { compact: true });
    bindEntry($('#ent', el), entry, sum);
    const src = entry.found ? `Source definitions: ${sum.defs.slice(0, 5).map((d) => d.def).join(' | ')}` : 'No source data available.';
    $('#ctx', el).onclick = () => runAI($('#ctxOut', el), { system: 'You are VERBUM\'s vocabulary tutor.', prompt: `Word "${w.word}" (${w.lang}). In 120 words max: how natural/formal it sounds today, typical contexts, and 2 short example sentences (label as your own). ${src}`, maxTokens: 500 });
    $('#chk', el).onclick = () => { const s = $('#own', el).value.trim(); if (!s) return; runAI($('#chkOut', el), { system: 'You are VERBUM\'s Language Examiner: kind but exact.', prompt: `The learner used "${w.word}" (${w.lang}) in: "${s}". Is the usage correct and natural? Give a verdict (correct / awkward / wrong), a one-line reason, and a corrected or improved version if needed. ${src}`, maxTokens: 400 }); };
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

function historical(el) {
  const words = TR_LISTS.osmanli.words;
  el.innerHTML = String(html`<a class="btn ghost small" href="#/academy">${icon('back')}${L('Akademi', 'Academy')}</a>
    <div class="hero"><h1>${L('Osmanlı Türkçesi Akademisi', 'Ottoman Turkish Academy')}</h1><p class="lede">${L('Tarihî kelime dağarcığı; Arapça ve Farsça etkiler; idari, edebî ve saray dili. Özgün yazım yalnızca kaynakta varsa gösterilir.', 'Historical vocabulary; Arabic and Persian influence; administrative, literary and courtly language. Original script is shown only when the source has it.')}</p></div>
    <div class="tabs"><button data-t="m2h" class="on">${L('Modern → Tarihî ifade', 'Modern → Historical expression')}</button><button data-t="h2m">${L('Tarihî → Modern Türkçe', 'Historical → Modern Turkish')}</button><button data-t="words">${L('Kelime listesi', 'Word list')}</button></div>
    <div id="pane"></div>`);
  const pane = $('#pane', el);
  const conv = (mode) => {
    pane.innerHTML = String(html`<div class="card"><textarea class="input" id="in" placeholder="${mode === 'm2h' ? L('Örn: Toplantıya katılamayacağımı saygıyla bildiririm.', 'E.g. I respectfully inform you that I cannot attend the meeting.') : L('Örn: Maruzatımı arz eder, emr ü ferman hazret-i men lehü’l-emrindir.', 'Paste a historical Turkish passage…')}"></textarea><button class="btn primary" id="go" style="margin-top:10px">${L('Dönüştür', 'Convert')}</button></div><div class="card" id="o" style="margin-top:12px;display:none"></div>`);
    $('#go', pane).onclick = () => { const v = $('#in', pane).value.trim(); if (!v) return; const o = $('#o', pane); o.style.display = ''; runAI(o, {
      system: 'You are VERBUM\'s Ottoman Turkish specialist. Never fabricate historical expressions. Mark every archaic or unusual form explicitly and say how it would sound today (affected, ceremonial, humorous, natural). If unsure whether an expression was actually used, say so.',
      prompt: mode === 'm2h' ? `Propose historically appropriate late-Ottoman alternatives for this modern Turkish text (2 variants: moderately elevated / fully Ottoman). For each, a word-by-word gloss of the archaic terms and a note on register. Text: "${v}"` : `Render this historical Turkish text in clear modern Turkish. Then list each archaic word or construction with its modern meaning and a note on its origin ONLY if you are confident (label confidence). Text: "${v}"`,
    }); };
  };
  el.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { el.querySelectorAll('[data-t]').forEach((x) => x.classList.toggle('on', x === b)); b.dataset.t === 'words' ? (pane.innerHTML = String(html`<div class="row" style="margin-bottom:12px"><button class="btn primary" id="st">${L('8 kelimelik ders başlat', 'Start an 8-word lesson')}</button></div><div class="card"><div class="row">${words.map((w) => html`<a class="chip click" href="#/lexicon/${encodeURIComponent(w)}/tr">${w}</a>`)}</div></div>`), $('#st', pane).onclick = async () => { const cards = await db.all('cards'); const known = new Set(cards.map((c) => lower(c.front, 'tr'))); lesson(el, words.filter((w) => !known.has(lower(w, 'tr'))).slice(0, 8).map((w) => ({ word: w, lang: 'tr' })), L('Osmanlı dönemi kelimeleri', 'Ottoman-era vocabulary')); }) : conv(b.dataset.t); }));
  conv('m2h');
}
