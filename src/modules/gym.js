import { html, $, shuffle, pick, uid } from '../core/util.js';
import { L, state, setContext, toast } from '../core/state.js';
import { icon, progressBar } from '../ui/components.js';
import { db } from '../core/db.js';
import { summarize } from '../lexicon/lookup.js';
import { langName, LANGS } from '../lexicon/langcodes.js';
import { LOWNDES } from '../data/masterclass-lowndes.js';
import { YES } from '../data/masterclass-yes.js';
import { DEVICES } from '../data/curriculum.js';
import { learnState, addCard } from '../srs/srs.js';
import { setActions } from '../ui/shortcuts.js';

// PRACTICE GYM — focused player (spec §10). Questions are generated from sourced data only (your
// looked-up words, cards and the book techniques); every answer comes with its source.
export const GAMES = [
  ['definition', 'Tanımdan kelime', 'Definition → word'], ['synonym', 'Eş anlamlı seçimi', 'Synonym selection'], ['origin', 'Köken tahmini', 'Word-origin guessing'],
  ['lowndes', 'Lowndes tekniğini tanı', 'Recognise the Lowndes technique'], ['yes', 'Yes! ilkesini tanı', 'Recognise the Yes! principle'], ['device', 'Söz sanatını tanı', 'Identify the rhetorical device'],
  ['cards', 'Kartlarından hatırlama', 'Recall from your cards'],
];
export const MODES = [['mixed', 'Karışık · sınırsız', 'Mixed · unlimited'], ['timed', 'Zamanlı · 90 sn', 'Timed · 90 s'], ['weak', 'Zayıf nokta antrenmanı', 'Weakness training'], ['mastery', 'Ustalık testi · 15 soru', 'Mastery test · 15 questions']];

async function buildPool() {
  const lex = (await db.all('lex')).map((e) => ({ e, s: summarize(e) })).filter((x) => x.s.defs.length);
  const cards = await db.all('cards');
  return { lex, cards };
}

export function genQuestion(type, pool, weak) {
  const { lex, cards } = pool;
  const ui = state.settings.lang;
  if (type === 'definition' && lex.length >= 4) {
    const t = pick(lex); const same = lex.filter((x) => x.e.lang === t.e.lang && x !== t);
    if (same.length < 3) return null;
    const src = t.s.defs[0].src === 'tdk' ? 'TDK' : 'Wiktionary';
    return { type, prompt: t.s.defs[0].def, sub: src + ' · ' + langName(t.e.lang, ui), answer: t.e.word, options: shuffle([t.e.word, ...shuffle(same).slice(0, 3).map((x) => x.e.word)]),
      explain: L(`${src}, “${t.e.word}” için bu tanımı verir.`, `${src} gives this definition for “${t.e.word}”.`), link: `#/lexicon/${encodeURIComponent(t.e.word)}/${t.e.lang}`, card: { kind: 'word', lang: t.e.lang, ref: `word:${t.e.lang}:${t.e.word}`, front: t.e.word, back: t.s.defs[0].def, deck: t.e.lang === 'tr' ? 'Türkçe' : 'English' } };
  }
  if (type === 'synonym') {
    const withSyn = lex.filter((x) => x.s.synonyms.length);
    if (!withSyn.length || lex.length < 5) return null;
    const t = pick(withSyn); const syn = pick(t.s.synonyms);
    const distract = shuffle(lex.filter((x) => x !== t && x.e.lang === t.e.lang && !t.s.synonyms.includes(x.e.word))).slice(0, 3).map((x) => x.e.word);
    if (distract.length < 3) return null;
    return { type, prompt: L(`“${t.e.word}” kelimesinin eş anlamlısı hangisi?`, `Which is a synonym of “${t.e.word}”?`), sub: 'Wiktionary', answer: syn, options: shuffle([syn, ...distract]),
      explain: L(`Wiktionary, “${syn}” kelimesini “${t.e.word}” için eş anlamlılar arasında listeler.`, `Wiktionary lists “${syn}” among the synonyms of “${t.e.word}”.`), link: `#/lexicon/${encodeURIComponent(t.e.word)}/${t.e.lang}` };
  }
  if (type === 'origin') {
    const withO = lex.filter((x) => x.s.origins.length && LANGS[x.s.origins[0]]);
    if (!withO.length) return null;
    const t = pick(withO); const ans = langName(t.s.origins[0], ui);
    const others = shuffle(['fr', 'la', 'ar', 'fa', 'grc', 'it', 'enm', 'ota', 'fro', 'gem-pro', 'el', 'de'].filter((c) => langName(c, ui) !== ans)).slice(0, 3).map((c) => langName(c, ui));
    return { type, prompt: L(`Kaynağa göre “${t.e.word}” hangi dilden geliyor (ilk adım)?`, `Per the source, “${t.e.word}” comes (first step) from which language?`), sub: 'Wiktionary', answer: ans, options: shuffle([ans, ...others]),
      explain: (t.s.etymology?.text || '').slice(0, 260), link: `#/atlas/${encodeURIComponent(t.e.word)}/${t.e.lang}` };
  }
  if (type === 'lowndes') {
    const src = weak?.lowndes?.length ? weak.lowndes : LOWNDES; const t = pick(src);
    return { type, prompt: L(t.tr, t.en), sub: 'Lowndes · p. ' + t.page, answer: `#${t.n} ${t.name}`, options: shuffle([t, ...shuffle(LOWNDES.filter((x) => x !== t)).slice(0, 3)]).map((x) => `#${x.n} ${x.name}`),
      explain: L(`Lowndes, How to Talk to Anyone — Teknik #${t.n}, s. ${t.page}.`, `Lowndes, How to Talk to Anyone — Technique #${t.n}, p. ${t.page}.`), link: '#/masterclass/lowndes/' + t.n, card: { kind: 'technique', ref: 'tech:' + t.id, deck: 'Lowndes', front: `Lowndes #${t.n} — ${t.name}`, back: `${L(t.tr, t.en)}\n— ${t.ref.label}`, extra: { book: 'lowndes', n: t.n } } };
  }
  if (type === 'yes') {
    const t = pick(YES);
    return { type, prompt: L(t.findingTr, t.findingEn), sub: 'Yes!', answer: t.title, options: shuffle([t, ...shuffle(YES.filter((x) => x !== t)).slice(0, 3)]).map((x) => x.title),
      explain: L(`Yes! — Bölüm ${t.n}. Uygulama: ${t.useTr}`, `Yes! — Chapter ${t.n}. Use: ${t.useEn}`), link: '#/masterclass/yes/' + t.n, card: { kind: 'principle', ref: 'tech:' + t.id, deck: 'Yes!', front: `Yes! ${t.n} — ${t.title}`, back: `${L(t.useTr, t.useEn)}\n${L(t.findingTr, t.findingEn)}\n— ${t.ref.label}`, extra: { book: 'yes', n: t.n } } };
  }
  if (type === 'device') {
    const t = pick(DEVICES);
    return { type, prompt: L(t.tr, t.en), sub: L('genel retorik', 'general rhetoric'), answer: t.name, options: shuffle([t, ...shuffle(DEVICES.filter((x) => x !== t)).slice(0, 3)]).map((x) => x.name),
      explain: `${t.name} · ${t.trName}`, link: '#/rhetoric/device/' + t.id, card: { kind: 'rhetoric', ref: 'device:' + t.id, front: `${t.name} (${t.trName})`, back: L(t.tr, t.en), deck: L('Retorik', 'Rhetoric') } };
  }
  if (type === 'cards') {
    const src = weak?.cards?.length ? weak.cards : cards;
    const usable = src.filter((c) => c.back); if (usable.length < 4) return null;
    const t = pick(usable); const others = shuffle(cards.filter((c) => c !== t && c.back && c.kind === t.kind)).slice(0, 3);
    if (others.length < 3) return null;
    return { type, prompt: t.back.split('\n')[0].slice(0, 320), sub: t.deck, answer: t.front, options: shuffle([t.front, ...others.map((o) => o.front)]), explain: L('Kendi kartın.', 'Your own card.'), link: '#/review' };
  }
  return null;
}

export async function render(el, params) {
  if (params[0] === 'play') return play(el, params[1] || 'mixed', params[2] || 'all');
  setContext({ label: L('Pratik Salonu', 'Practice Gym') });
  const pool = await buildPool();
  const last = (await db.byIndex('sessions', 'kind', 'gym')).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  el.innerHTML = String(html`
    <div class="hero"><div class="eyebrow">${L('Uygula', 'Practise')}</div><h1>${L('Pratik Salonu', 'Practice Gym')}</h1><p class="lede">${L('Sorular senin baktığın kelimelerden, kartlarından ve kitap tekniklerinden her seferinde yeniden üretilir. Her cevabın kaynağı gösterilir.', 'Questions are generated afresh from your looked-up words, your cards and the book techniques. Every answer shows its source.')}</p></div>
    <div class="grid g4 keep2">${MODES.map(([id, tr, en], i) => html`<a class="card hover" href="#/gym/play/${id}/all"><div class="eyebrow">${L('Mod', 'Mode')} ${i + 1}</div><h3 style="margin-top:6px">${L(tr, en)}</h3><div class="tiny muted" style="margin-top:6px">${icon('play')} ${L('Başlat', 'Start')}</div></a>`)}</div>
    <div class="section-title"><h2>${L('Oyun türleri', 'Game types')}</h2></div>
    <div class="grid gauto">${GAMES.map(([id, tr, en]) => { const ok = !!genQuestion(id, pool); return ok ? html`<a class="card hover" href="#/gym/play/mixed/${id}"><h3>${L(tr, en)}</h3><div class="small muted">${L('Hazır', 'Ready')}</div></a>` : html`<div class="card" aria-disabled="true" style="opacity:.6"><h3>${L(tr, en)}</h3><div class="small muted">${L('Daha fazla veri gerekiyor — Sözlük ve Akademi’de kelime aç.', 'Needs more data — open words in the Lexicon and Academy.')}</div><a class="btn sm" style="margin-top:8px" href="#/academy">${L('Akademi', 'Academy')}</a></div>`; })}
      <a class="card hover" href="#/eloquence"><h3>${L('Cümle inceltme stüdyosu', 'Sentence refinement studio')}</h3><div class="small muted">${L('Belagat Stüdyosu', 'Eloquence Studio')}</div></a>
      <a class="card hover" href="#/mentor/examiner"><h3>${L('AI sınavı', 'AI examination')}</h3><div class="small muted">${L('Kayıt, deyim, çeviri, doğaçlama', 'Register, idiom, translation, improvisation')}</div></a></div>
    ${last.length ? html`<div class="section-title"><h2>${L('Son oturumlar', 'Recent sessions')}</h2></div><div class="stack">${last.map((s) => html`<div class="list-row small"><span class="grow">${L(...(MODES.find((m) => m[0] === s.mode) || ['', s.mode, s.mode]).slice(1))}${s.game !== 'all' ? ' · ' + L(...(GAMES.find((g) => g[0] === s.game) || ['', s.game, s.game]).slice(1)) : ''}</span><span>${s.score}/${s.n}</span><span class="tiny muted">${new Date(s.at).toLocaleString()}</span></div>`)}</div>` : ''}`);
}

async function play(el, mode, game, replay = null) {
  const pool = await buildPool();
  let weak = null;
  if (mode === 'weak') {
    const hard = pool.cards.filter((c) => c.fsrs.lapses > 0 || learnState(c) === 'NEEDS_REINFORCEMENT').sort((a, b) => b.fsrs.lapses - a.fsrs.lapses);
    weak = { cards: hard, lowndes: LOWNDES.filter((t) => hard.some((c) => c.ref === 'tech:' + t.id)) };
  }
  const types = game === 'all' ? GAMES.map((g) => g[0]) : [game];
  const total = replay ? replay.length : mode === 'mastery' ? 15 : Infinity;
  const DUR = 90000;
  const modeName = L(...(MODES.find((m) => m[0] === mode) || MODES[0]).slice(1));
  let n = 0, score = 0, skipped = 0, q = null, sel = -1, answered = false, paused = false, started = false;
  let qStart = 0, pausedAt = 0, remaining = mode === 'timed' ? DUR : null, tick = null, hintUsed = false;
  const results = [];
  globalThis.verbumCrumb?.(modeName);

  const stopTimer = () => { clearInterval(tick); tick = null; };
  const runTimer = () => {
    stopTimer(); if (remaining == null) return;
    let last = Date.now();
    tick = setInterval(() => { if (!el.isConnected) return stopTimer(); if (paused) { last = Date.now(); return; } remaining -= Date.now() - last; last = Date.now(); const t = $('#tl', el); if (t) { const s = Math.max(0, Math.ceil(remaining / 1000)); t.textContent = s + 's'; t.classList.toggle('low', s <= 10); } if (remaining <= 0) finish(); }, 200);
  };
  const nextQ = () => {
    if (n >= total || (remaining != null && remaining <= 0)) return finish();
    q = null;
    if (replay) q = { ...replay[n], options: shuffle(replay[n].options) };
    else for (let tries = 0; tries < 30 && !q; tries++) q = genQuestion(pick(types), pool, weak);
    if (!q) return noData();
    sel = -1; answered = false; hintUsed = false; q.hidden = new Set(); qStart = Date.now();
    draw();
  };
  const header = () => html`<div class="player-top">
      <a class="icon-btn" href="#/gym" aria-label="${L('Salondan çık', 'Exit')}" title="Esc">${icon('x')}</a>
      ${total !== Infinity ? progressBar(n / total) : html`<div class="progress" style="opacity:0"></div>`}
      <span class="small muted nowrap">${score}/${n}${skipped ? ' · ' + skipped + ' ' + L('atlandı', 'skipped') : ''}</span>
      ${remaining != null ? html`<span class="timer" id="tl">${Math.ceil(remaining / 1000)}s</span>` : ''}</div>`;
  const draw = () => {
    const ok = answered && q.options[sel] === q.answer;
    const ms = answered ? q.ms : 0;
    const acc = n ? Math.round(100 * score / n) : 0;
    el.innerHTML = String(html`<div class="player">${header()}
      <div class="eyebrow">${L(...(GAMES.find((g) => g[0] === q.type) || ['', '', '']).slice(1))} · <span style="text-transform:none;letter-spacing:0">${q.sub}</span></div>
      <div class="q" style="${paused ? 'filter:blur(8px);user-select:none' : ''}">${q.prompt}</div>
      <div class="options" role="listbox" aria-label="${L('Seçenekler', 'Options')}">${q.options.map((o, i) => html`<button class="option ${sel === i && !answered ? 'sel' : ''} ${answered && o === q.answer ? 'right' : ''} ${answered && sel === i && o !== q.answer ? 'wrong' : ''} ${q.hidden.has(i) || (answered && o !== q.answer && sel !== i) ? 'dim' : ''}" data-i="${i}" ${answered || paused || q.hidden.has(i) ? 'disabled' : ''} role="option" aria-selected="${sel === i}"><span class="key">${i + 1}</span><span>${o}</span></button>`)}</div>
      ${answered ? html`<div class="feedback ${ok ? 'ok' : 'bad'}" role="status"><div class="verdict">${q.skipped ? L('Atlandı', 'Skipped') : ok ? L('Doğru', 'Correct') : L('Yanlış', 'Not quite')}</div>
        <div class="grid g2" style="gap:6px 16px;margin:8px 0" >
          <div class="small"><span class="muted">${L('Doğru cevap', 'Correct answer')}:</span> <strong>${q.answer}</strong></div>
          <div class="small"><span class="muted">${L('Senin cevabın', 'Your answer')}:</span> ${sel >= 0 ? q.options[sel] : '—'}</div>
          <div class="small"><span class="muted">${L('Doğruluk', 'Accuracy')}:</span> ${acc}% (${score}/${n})</div>
          <div class="small"><span class="muted">${L('Yanıt süresi', 'Response time')}:</span> ${(ms / 1000).toFixed(1)} s${hintUsed ? ' · ' + L('ipucuyla', 'with hint') : ''}</div></div>
        ${q.explain ? html`<p class="small ink2" style="margin:6px 0">${q.explain}</p>` : ''}
        <div class="small" style="margin-top:6px"><span class="muted">${L('Öneri', 'Recommendation')}:</span> ${ok ? (ms > 12000 ? L('Doğru ama yavaş — kartlara ekleyip akıcılaştır.', 'Correct but slow — add it to your cards to build fluency.') : L('İyi. Bir sonrakine geç.', 'Good. Move on.')) : L('Kaynağı aç ve kartlara ekle; yarın tekrar gelecek.', 'Open the source and add it to your cards; it will come back tomorrow.')}</div>
        <div class="btn-row" style="margin-top:10px">${q.link ? html`<a class="btn sm" href="${q.link}" target="_self">${icon('book')}${L('Kaynağı aç', 'Open source')}</a>` : ''}${q.card ? html`<button class="btn sm" id="addCard">${icon('bookmark')}${L('Kartlara ekle', 'Add to cards')}</button>` : ''}</div></div>` : ''}
      <div class="player-controls">
        <div class="row" style="gap:6px"><button class="btn ghost sm" id="pause" ${answered ? 'disabled' : ''}>${icon(paused ? 'play' : 'pause')}${paused ? L('Devam', 'Resume') : L('Duraklat', 'Pause')} <kbd class="hide-m">Space</kbd></button><button class="btn ghost sm" id="restart">${icon('refresh')}${L('Yeniden başlat', 'Restart')}</button></div>
        <div class="row" style="gap:6px">
          ${!answered ? html`<button class="btn ghost sm" id="hint" ${hintUsed || paused ? 'disabled' : ''}>${icon('bulb')}${L('İpucu', 'Hint')} <kbd class="hide-m">H</kbd></button><button class="btn ghost sm" id="skip" ${paused ? 'disabled' : ''}>${icon('skip')}${L('Atla', 'Skip')}</button><button class="btn primary" id="submit" ${sel < 0 || paused ? 'disabled' : ''}>${L('Gönder', 'Submit')} <kbd class="hide-m">Enter</kbd></button>`
            : html`<button class="btn sm" id="review">${L('Bitir ve incele', 'Finish & review')}</button><button class="btn primary" id="next">${L('Sonraki', 'Next')} <kbd class="hide-m">${(state.settings.shortcuts.next || 'n').toUpperCase()}</kbd></button>`}</div></div></div>`);
    el.querySelectorAll('.option').forEach((b) => (b.onclick = () => choose(Number(b.dataset.i))));
    $('#pause', el).onclick = togglePause;
    $('#restart', el).onclick = () => play(el, mode, game, replay);
    $('#hint', el) && ($('#hint', el).onclick = hint);
    $('#skip', el) && ($('#skip', el).onclick = skip);
    $('#submit', el) && ($('#submit', el).onclick = submit);
    $('#next', el) && ($('#next', el).onclick = nextQ);
    $('#review', el) && ($('#review', el).onclick = finish);
    $('#addCard', el) && ($('#addCard', el).onclick = async (e) => { const r = await addCard(q.card); e.currentTarget.disabled = true; toast(r.duplicate ? L('Zaten kartlarında.', 'Already in your cards.') : L('Kartlara eklendi.', 'Added to your cards.'), 'ok', 1600); document.dispatchEvent(new Event('verbum:cards-changed')); });
    setContext({ label: L('Pratik Salonu', 'Practice Gym'), exercise: q.prompt, answer: answered ? q.answer : undefined });
  };
  const choose = (i) => { if (answered || paused || q.hidden.has(i) || i < 0 || i >= q.options.length) return; sel = i; if (mode === 'mastery' || mode === 'timed') return submit(); draw(); el.querySelector('#submit')?.focus(); };
  const submit = () => {
    if (answered || paused || sel < 0) return;
    q.ms = Date.now() - qStart; answered = true; n++;
    const ok = q.options[sel] === q.answer; if (ok) score++;
    results.push({ q, ok, ms: q.ms, picked: q.options[sel] });
    if (mode === 'mastery' || mode === 'timed') return nextQ();
    draw(); el.querySelector('#next')?.focus();
  };
  const skip = () => { if (answered) return; q.ms = Date.now() - qStart; q.skipped = true; answered = true; n++; skipped++; results.push({ q, ok: false, ms: q.ms, picked: null, skipped: true }); if (mode === 'mastery' || mode === 'timed') return nextQ(); draw(); };
  const hint = () => { if (hintUsed || answered) return; const wrong = q.options.map((o, i) => i).filter((i) => q.options[i] !== q.answer && !q.hidden.has(i)); shuffle(wrong).slice(0, Math.max(1, wrong.length - 1)).forEach((i) => q.hidden.add(i)); hintUsed = true; if (q.hidden.has(sel)) sel = -1; draw(); };
  const togglePause = () => { if (answered || !started) return; paused = !paused; if (paused) pausedAt = Date.now(); else qStart += Date.now() - pausedAt; draw(); };
  const noData = () => { stopTimer(); document.body.classList.remove('focus-mode'); el.innerHTML = String(html`<div class="empty"><h3>${L('Yeterli veri yok', 'Not enough data yet')}</h3><p>${L('Bu oyun için daha fazla kelimeye bakman ya da kart eklemen gerekiyor.', 'Look up more words or add cards to play this game.')}</p><a class="btn primary" href="#/academy">${L('Akademi', 'Academy')}</a></div>`); };

  const finish = async () => {
    stopTimer(); document.body.classList.remove('focus-mode');
    if (n) await db.put('sessions', { id: uid('ses'), kind: 'gym', mode, game, at: new Date().toISOString(), score, n, skipped });
    const wrong = results.filter((r) => !r.ok);
    const avg = results.length ? results.reduce((a, r) => a + r.ms, 0) / results.length / 1000 : 0;
    el.innerHTML = String(html`<div class="player"><div class="hero" style="text-align:center"><div class="eyebrow">${modeName}</div><h1>${score} / ${n}</h1>
      <p class="lede" style="margin:0 auto">${n ? Math.round(100 * score / n) : 0}% · ${L('ort. yanıt', 'avg response')} ${avg.toFixed(1)} s${mode === 'mastery' ? ' · ' + (score / Math.max(1, n) >= 0.8 ? L('Ustalık eşiği geçildi.', 'Mastery threshold passed.') : L('Ustalık eşiği %80.', 'Mastery threshold is 80%.')) : ''}</p></div>
      ${wrong.length ? html`<div class="eyebrow" style="margin-bottom:8px">${L('İncele', 'Review')} · ${wrong.length}</div><div class="stack">${wrong.map((r) => html`<div class="list-row" style="align-items:flex-start"><div class="grow"><div class="small clamp2">${r.q.prompt}</div><div class="small"><strong style="color:var(--ok)">${r.q.answer}</strong>${r.picked ? html` · <span style="color:var(--bad);text-decoration:line-through">${r.picked}</span>` : html` · <span class="muted">${L('atlandı', 'skipped')}</span>`}</div></div>${r.q.link ? html`<a class="btn sm ghost" href="${r.q.link}">${L('Kaynak', 'Source')}</a>` : ''}</div>`)}</div>` : n ? html`<div class="notice ok">${L('Hiç hata yok.', 'No mistakes.')}</div>` : ''}
      <div class="btn-row" style="justify-content:center;margin-top:var(--s-6);flex-wrap:wrap"><a class="btn" href="#/gym">${L('Salon', 'Gym')}</a>
        ${wrong.length ? html`<button class="btn" id="replayWrong">${icon('repeat')}${L('Hataları tekrar oyna', 'Replay mistakes')}</button>` : ''}
        ${results.length ? html`<button class="btn" id="replaySame">${icon('history')}${L('Aynı seti tekrar', 'Replay same set')}</button>` : ''}
        <button class="btn primary" id="again">${icon('play')}${L('Yeni tur', 'New round')}</button></div></div>`);
    const strip = (r) => ({ ...r.q, hidden: undefined, skipped: false, ms: 0 });
    $('#again', el).onclick = () => play(el, mode, game);
    $('#replayWrong', el) && ($('#replayWrong', el).onclick = () => play(el, 'mixed', game, wrong.map(strip)));
    $('#replaySame', el) && ($('#replaySame', el).onclick = () => play(el, 'mixed', game, results.map(strip)));
    setActions({ next: () => $('#again', el).click(), repeat: () => ($('#replayWrong', el) || $('#replaySame', el))?.click() });
  };

  const start = () => { started = true; document.body.classList.add('focus-mode'); runTimer(); nextQ(); };
  setActions({
    toggle: () => (started ? togglePause() : start()),
    pick: (k) => choose(k - 1),
    submit: () => (answered ? nextQ() : submit()),
    next: () => { if (answered) nextQ(); },
    repeat: () => play(el, mode, game, replay),
    hint: () => hint(),
    back: () => { if (started && !paused && !answered) togglePause(); else location.hash = '#/gym'; },
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && started && !e.target.closest('a')) { e.preventDefault(); answered ? nextQ() : submit(); } });
  // Ready screen — Start with the button or Space.
  el.innerHTML = String(html`<div class="player" style="text-align:center;padding-top:8vh"><div class="eyebrow">${L('Pratik Salonu', 'Practice Gym')}</div><h1 style="margin:8px 0">${modeName}</h1>
    <p class="lede" style="margin:0 auto var(--s-6)">${game === 'all' ? L('Tüm oyun türleri karışık.', 'All game types, mixed.') : L(...GAMES.find((g) => g[0] === game).slice(1))}${replay ? ' · ' + L(`${replay.length} soru tekrar`, `${replay.length} questions replay`) : ''}</p>
    <button class="btn primary lg" id="start">${icon('play')}${L('Başla', 'Start')} <kbd>Space</kbd></button>
    <div class="tiny muted" style="margin-top:var(--s-6)">${L('Klavye: 1–4 seç · Enter gönder · H ipucu · Space duraklat · N sonraki · Esc çık', 'Keys: 1–4 pick · Enter submit · H hint · Space pause · N next · Esc exit')}</div></div>`);
  $('#start', el).onclick = start;
  $('#start', el).focus();
}
