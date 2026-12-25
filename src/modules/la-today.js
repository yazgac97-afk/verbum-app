// LANGUAGE ACADEMY · TODAY (#/la/<lang>/home) and TIMED SESSION (#/la/<lang>/session/<minutes>)
// The first view answers one question: what should I do now? One primary action with an honest,
// scoped time estimate (cards only), then what comes next. "Zamanım kadar çalış" builds a session
// for 5 / 10 / 15 / 30 minutes: due cards → a structure I missed before → the same structure in a new
// context → my own sentence → the updated plan. The step (and the card within it) is saved after every
// action, so going offline, folding/unfolding the phone or reopening the app resumes at the same step.
import { html, $, $$, shuffle, todayKey } from '../core/util.js';
import { L, state, toast } from '../core/state.js';
import { icon, progressBar } from '../ui/components.js';
import { db, kvGet, kvSet } from '../core/db.js';
import { grade, previewLabels, undoLastGrade, canUndoGrade } from '../srs/srs.js';
import { LEVELS, langName, SECTIONS } from '../academies/registry.js';
import { wordStates, setWordState, senseKey, mistakes, recordMistake, recurring, MISTAKE_CATS, saveProfile } from '../academies/profile.js';
import { check, sayOnce, toDeck, laCtx } from '../academies/kit.js';
import { setActions } from '../ui/shortcuts.js';
import { ai, aiReady, AIError } from '../ai/client.js';

const lvlIdx = (l) => Math.max(0, LEVELS.indexOf(l));
const DEFAULT_CARD_S = 8, WORD_S = 25;
const catName = (c) => L(...(MISTAKE_CATS.find((x) => x[0] === c) || [c, c, c]).slice(1));
const fmtMin = (s) => (s < 60 ? L('1 dk’dan az', 'under 1 min') : L(`yaklaşık ${Math.round(s / 60)} dk`, `about ${Math.round(s / 60)} min`));

/** Seconds per card: the learner's own median once there are ≥20 timed reviews in this language, else 8 s. */
const csCache = new Map(); // lang → { at, v } — the median changes slowly; reading every review on each visit is costly
export async function cardSeconds(lang, cards) {
  const hit = csCache.get(lang); if (hit && Date.now() - hit.at < 10 * 60000) return hit.v;
  const v = await cardSecondsFresh(lang, cards); csCache.set(lang, { at: Date.now(), v }); return v;
}
async function cardSecondsFresh(lang, cards) {
  const ids = new Set(cards.filter((c) => c.lang === lang).map((c) => c.id));
  const ms = (await db.lastN('revlog', 600)).filter((r) => ids.has(r.card) && r.ms > 500 && r.ms < 120000).map((r) => r.ms).sort((a, b) => a - b);
  if (ms.length < 20) return { s: DEFAULT_CARD_S, personal: false };
  return { s: Math.max(3, Math.round(ms[Math.floor(ms.length / 2)] / 1000)), personal: true };
}
export function levelLabel(prof) {
  const src = prof.levelSource === 'placement' ? L('Sınav tahmini', 'Test estimate') : prof.levelSource === 'manual' ? L('Sen seçtin', 'Your choice') : L('Ölçülmedi', 'Not measured');
  return { level: prof.level, src, measured: prof.levelSource !== 'default' };
}
export function lessonFit(lessonLvl, prof) {
  const d = lvlIdx(lessonLvl) - lvlIdx(prof.level);
  return d > 0 ? L('İleri çalışma', 'Stretch') : d < 0 ? L('Pekiştirme', 'Consolidation') : L('Düzeyinde', 'At your level');
}
const sessKey = (lang) => `la:${lang}:session`;
export async function activeSession(lang) {
  const s = await kvGet(sessKey(lang), null);
  return s && s.date === todayKey() && s.i < s.steps.length ? s : null;
}

// ─────────────────────────── Today ───────────────────────────
export async function home(el, _p, { lang, prof, P }) {
  const [states, cards, gdone, mis, sess, skipPl] = await Promise.all([wordStates(lang), db.all('cards'), kvGet(`la:${lang}:gdone`, []), mistakes(lang), activeSession(lang), kvGet(`la:${lang}:placementSkipped`, false)]);
  const today = todayKey();
  const learnedToday = [...states.values()].filter((s) => s.countedOn === today).length;
  const mine = cards.filter((c) => c.lang === lang && !c.suspended);
  const due = mine.filter((c) => new Date(c.fsrs.due) <= new Date()).length;
  const target = prof.daily.target, paused = prof.daily.paused, newLeft = paused ? 0 : Math.max(0, target - learnedToday);
  const nextLesson = P.grammar.find((g) => !gdone.includes(g.id) && lvlIdx(g.lvl) <= lvlIdx(prof.level) + 1) || P.grammar.find((g) => !gdone.includes(g.id));
  const dlg = P.dialogues.filter((d) => lvlIdx(d.lvl) <= lvlIdx(prof.level) + 1).slice(-1)[0] || P.dialogues[0];
  const rec = recurring(mis).filter((r) => r.recurring);
  const cs = await cardSeconds(lang, cards);
  const week = Array.from({ length: 7 }, (_, d) => { const end = new Date(); end.setHours(23, 59, 59, 999); end.setDate(end.getDate() + d); const start = new Date(end); start.setHours(0, 0, 0, 0); return mine.filter((c) => { const t = new Date(c.fsrs.due); return d === 0 ? t <= end : t >= start && t <= end; }).length; });
  const lv = levelLabel(prof);
  const tried = new Set((await db.byIndex('sessions', 'kind', 'attempt')).filter((x) => x.lang === lang).map((x) => String(x.item).split(':')[0]));
  const fresh = !mine.length && !gdone.length && !learnedToday && !tried.size;
  const unfinished = nextLesson && tried.has(nextLesson.id) && !gdone.includes(nextLesson.id);
  const name = langName(lang);
  // One primary action.
  let hero;
  if (sess) hero = { h: L('Kaldığın yerden devam et', 'Continue where you left off'), sub: L(`${sess.minutes} dakikalık oturum · adım ${sess.i + 1}/${sess.steps.length}: ${stepTitle(sess.steps[sess.i])}`, `${sess.minutes}-minute session · step ${sess.i + 1}/${sess.steps.length}: ${stepTitle(sess.steps[sess.i])}`), href: `#/la/${lang}/session/${sess.minutes}`, btn: L('Devam et', 'Continue') };
  else if (unfinished && !due) hero = { h: L('Dersi tamamla', 'Finish the lesson'), sub: `${nextLesson.t} · ${L('alıştırmaların en az %60’ı doğru olunca tamamlanır', 'complete when at least 60% of the exercises are right')}`, href: `#/la/${lang}/grammar/${nextLesson.id}`, btn: L('Derse dön', 'Back to the lesson') };
  else if (fresh && nextLesson) hero = { h: L('İlk dersine başla', 'Start your first lesson'), sub: `${nextLesson.t} · ${nextLesson.lvl} · ${lessonFit(nextLesson.lvl, prof)}`, href: `#/la/${lang}/grammar/${nextLesson.id}`, btn: L('Derse başla', 'Start the lesson') };
  else if (due) hero = { h: L(`${due} kartın hazır`, `${due} cards ready`), sub: L(`Tahmini süre: ${fmtMin(due * cs.s)}`, `Estimated time: ${fmtMin(due * cs.s)}`), scope: cs.personal ? L('yalnızca kartlar · senin ortalama hızınla', 'cards only · at your usual pace') : L(`yalnızca kartlar · kart başına ~${cs.s} sn varsayımıyla`, `cards only · assuming ~${cs.s} s per card`), href: `#/review/lang/${lang}`, btn: L('Tekrara başla', 'Start reviewing') };
  else if (newLeft) hero = { h: L(`${newLeft} yeni kelime seni bekliyor`, `${newLeft} new words waiting`), sub: L(`Tahmini süre: ${fmtMin(newLeft * WORD_S)}`, `Estimated time: ${fmtMin(newLeft * WORD_S)}`), scope: L(`yalnızca yeni kelimeler · kelime başına ~${WORD_S} sn varsayımıyla`, `new words only · assuming ~${WORD_S} s per word`), href: `#/la/${lang}/words`, btn: L('Kelimelere başla', 'Start words') };
  else hero = { h: L('Bugünlük tamam', 'Done for today'), sub: L(`Bugün ${learnedToday} yeni kelime; bekleyen tekrar yok.`, `${learnedToday} new words today; no reviews due.`), href: `#/la/${lang}/session/5`, btn: L('İstersen 5 dk ek çalışma', 'Optional 5-minute extra'), done: true };
  laCtx({ text: `${name} today. Level ${lv.level} (${lv.src}). Due cards ${due}; new words ${learnedToday}/${target}${paused ? ' (paused)' : ''}. Next lesson: ${nextLesson ? nextLesson.t + ' (' + nextLesson.lvl + ')' : 'none'}. Recurring mistakes: ${rec.map((r) => r.cat).join(', ') || 'none'}. Reviews next 7 days: ${week.join(', ')}.` });
  el.innerHTML = String(html`
    <section class="today-hero ${hero.done ? 'done' : ''}" aria-labelledby="thH">
      <div class="eyebrow">${name} · ${L('Bugün', 'Today')}</div>
      <h2 id="thH">${hero.h}</h2>
      <p class="th-sub">${hero.sub}</p>
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center">
        <a class="btn primary lg" id="thGo" href="${hero.href}">${icon(hero.done ? 'plus' : 'play')}${hero.btn}</a>
        ${hero.scope ? html`<span class="tiny muted">${hero.scope}</span>` : ''}</div>
      <div class="th-time" role="group" aria-label="${L('Zamanın kadar çalış', 'Study for the time you have')}"><span class="small">${L('Zamanın kadar çalış', 'Study for the time you have')}:</span>
        ${[5, 10, 15, 30].map((m) => html`<a class="chip" href="#/la/${lang}/session/${m}">${m} ${L('dk', 'min')}</a>`)}</div>
      <div class="th-next"><div class="eyebrow">${L('Sıradaki işler', 'Up next')}</div><ol class="la-plan">
        ${due && !sess && !(due && hero.href.startsWith('#/review')) ? html`<li><a href="#/review/lang/${lang}">${L(`${due} tekrar kartı`, `${due} review cards`)}</a></li>` : ''}
        ${paused ? html`<li class="muted">${L('Yeni kelimeler duraklatıldı (tekrarlar devam eder).', 'New words paused (reviews continue).')}</li>` : newLeft && !hero.href.endsWith('/words') ? html`<li><a href="#/la/${lang}/words">${L(`${newLeft} yeni kelime`, `${newLeft} new words`)}</a></li>` : ''}
        ${nextLesson && !hero.href.includes('/grammar/') ? html`<li><a href="#/la/${lang}/grammar/${nextLesson.id}">${L('Kısa ders', 'Short lesson')}: ${nextLesson.t} <span class="muted">(${nextLesson.lvl} · ${lessonFit(nextLesson.lvl, prof)})</span></a></li>` : ''}
        ${dlg ? html`<li><a href="#/la/${lang}/listen/${dlg.id}">${L('Dinleme', 'Listening')}: ${dlg.t}</a></li>` : ''}
        ${rec[0] ? html`<li><a href="#/la/${lang}/practice/${rec[0].cat}">${L('Zayıf nokta', 'Weak spot')}: ${catName(rec[0].cat)}</a></li>` : ''}
      </ol></div>
      <div class="th-level small"><span>${L('Çalışma düzeyin', 'Your study level')} <b>${lv.level}</b> · ${lv.src}</span>
        ${!lv.measured && !skipPl ? html` · <a href="#/la/${lang}/placement">${L('Kısa seviye sınavı (isteğe bağlı)', 'Short placement test (optional)')}</a> · <button class="linkish" id="skipPl">${L('Atla', 'Skip')}</button>` : ''}
        · <a href="#/la/${lang}/settings">${L('Değiştir', 'Change')}</a></div>
    </section>
    <div class="kpis">
      <a class="kpi" href="#/la/${lang}/words"><div class="l">${L('Bugünkü yeni kelime', 'New words today')}</div><div class="v">${paused ? L('Duraklatıldı', 'Paused') : `${learnedToday}/${target}`}</div>${paused ? '' : progressBar(target ? learnedToday / target : 0)}</a>
      <a class="kpi" href="#/review/lang/${lang}"><div class="l">${L('Bekleyen tekrar', 'Reviews due')}</div><div class="v">${due}</div></a>
      <div class="kpi"><div class="l">${L('Kart süresi (yalnızca kartlar)', 'Card time (cards only)')}</div><div class="v">${due ? fmtMin(due * cs.s) : '—'}</div></div>
      <a class="kpi" href="#/la/${lang}/grammar"><div class="l">${L('Dil bilgisi dersleri', 'Grammar lessons')}</div><div class="v">${gdone.length}/${P.grammar.length}</div></a>
    </div>
    <div class="card"><div class="eyebrow">${L('Önümüzdeki 7 günün tekrar yükü', 'Review load, next 7 days')}</div>
      <div class="bars la-bars" role="img" aria-label="${L('Günlere göre tekrar sayısı', 'Reviews per day')}: ${week.join(', ')}">${week.map((n, i) => html`<div class="la-bar"><span style="height:${Math.round((n / Math.max(1, ...week)) * 100)}%"></span><em>${n}</em><small>${i === 0 ? L('bugün', 'today') : '+' + i}</small></div>`)}</div>
      <p class="tiny muted">${L('Yalnız bu dilin kartları; gerçek FSRS planından hesaplanır.', 'This language’s cards only; computed from the actual FSRS schedule.')}</p></div>
    <h2 class="section-title">${L('Bölümler', 'Sections')}</h2>
    ${SECTIONS.map((g) => html`<div class="eyebrow" style="margin-top:var(--s-4)">${L(...g.group)}</div><div class="grid gauto-s">${g.items.map(([id, ic, tr, en]) => html`<a class="card hover la-tile" href="#/la/${lang}/${id}">${icon(ic)}<b>${L(tr, en)}</b></a>`)}</div>`)}`);
  $('#skipPl', el)?.addEventListener('click', async () => { await kvSet(`la:${lang}:placementSkipped`, true); home(el, _p, { lang, prof, P }); });
}

// ─────────────────────────── Timed session ───────────────────────────
function stepTitle(s) {
  return { cards: L('Kısa kart tekrarı', 'Short card review'), weak: L('Daha önce kaçırdığın yapı', 'A structure you missed before'), newctx: L('Aynı yapı, yeni bağlam', 'Same structure, new context'),
    words: L('Yeni kelimeler', 'New words'), link: s?.label || L('Etkinlik', 'Activity'), sentence: L('Kendi cümlen', 'Your own sentence'), plan: L('Güncellenen plan', 'Updated plan') }[s?.type] || '';
}
function findQ(P, item) {
  const [gid, k] = String(item || '').split(':'); const g = P.grammar.find((x) => x.id === gid);
  return g && g.q[Number(k)] ? { g, k: Number(k) } : null;
}
async function buildSession(lang, minutes, prof, P) {
  const cards = (await db.all('cards')).filter((c) => c.lang === lang && !c.suspended);
  const cs = await cardSeconds(lang, cards);
  const capCards = { 5: 8, 10: 15, 15: 25, 30: 40 }[minutes] || 8;
  const budget = minutes * 60 * (minutes <= 5 ? 0.45 : 0.4);
  const due = cards.filter((c) => new Date(c.fsrs.due) <= new Date()).sort((a, b) => new Date(a.fsrs.due) - new Date(b.fsrs.due));
  const nCards = Math.min(due.length, capCards, Math.max(1, Math.floor(budget / cs.s)));
  const steps = [];
  if (nCards) steps.push({ type: 'cards', ids: due.slice(0, nCards).map((c) => c.id), j: 0 });
  // A structure I missed: the most recent grammar-quiz mistake that maps to a lesson question; otherwise the next lesson.
  const gdone = await kvGet(`la:${lang}:gdone`, []);
  const mis = (await mistakes(lang)).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const hit = mis.map((m) => ({ m, f: findQ(P, m.item) })).find((x) => x.f);
  const lesson = hit?.f.g || P.grammar.find((g) => !gdone.includes(g.id) && lvlIdx(g.lvl) <= lvlIdx(prof.level) + 1) || P.grammar[0];
  if (lesson) {
    const k1 = hit ? hit.f.k : 0;
    steps.push({ type: 'weak', lesson: lesson.id, k: k1, before: hit ? hit.m.detail : '' });
    const others = lesson.q.map((_, i) => i).filter((i) => i !== k1);
    if (others.length) steps.push({ type: 'newctx', lesson: lesson.id, k: others[Math.floor(Math.random() * others.length)] });
  }
  if (minutes >= 10) {
    const states = await wordStates(lang);
    const fresh = P.vocab.filter((v) => lvlIdx(v.lvl) <= lvlIdx(prof.level) && !states.has(senseKey(lang, v.l, 0))).slice(0, minutes >= 30 ? 8 : minutes >= 15 ? 5 : 3);
    if (fresh.length && !prof.daily.paused) steps.push({ type: 'words', words: fresh.map((v) => v.l), j: 0 });
  }
  if (minutes >= 15) {
    const dlg = P.dialogues.filter((d) => lvlIdx(d.lvl) <= lvlIdx(prof.level) + 1).slice(-1)[0];
    if (dlg) steps.push({ type: 'link', label: L('Dinleme', 'Listening') + ': ' + dlg.t, href: `#/la/${lang}/listen/${dlg.id}` });
  }
  if (minutes >= 30 && lesson) steps.push({ type: 'link', label: L('Ders', 'Lesson') + ': ' + lesson.t, href: `#/la/${lang}/grammar/${lesson.id}` });
  if (lesson) steps.push({ type: 'sentence', lesson: lesson.id });
  steps.push({ type: 'plan' });
  return { date: todayKey(), minutes, i: 0, steps, log: [], started: new Date().toISOString() };
}

export async function session(el, params, { lang, prof, P }) {
  const minutes = [5, 10, 15, 30].includes(Number(params[0])) ? Number(params[0]) : 5;
  let s = await activeSession(lang);
  if (!s || s.minutes !== minutes) s = await buildSession(lang, minutes, prof, P);
  const save = () => kvSet(sessKey(lang), s);
  await save();
  const next = async (logEntry) => { if (logEntry) s.log.push(logEntry); s.i++; await save(); draw(); };
  const draw = async () => {
    const st = s.steps[s.i];
    const head = html`<div class="sess-head"><a class="btn ghost sm" href="#/la/${lang}/home">${icon('back')}${L('Bugün', 'Today')}</a>
      <span class="eyebrow">${L(`${minutes} dakikalık oturum`, `${minutes}-minute session`)}</span>
      <ol class="sess-steps" aria-label="${L('Adımlar', 'Steps')}">${s.steps.map((x, k) => html`<li class="${k < s.i ? 'done' : k === s.i ? 'on' : ''}" ${k === s.i ? 'aria-current="step"' : ''} title="${stepTitle(x)}"><span class="sr-only">${stepTitle(x)}</span></li>`)}</ol>
      <span class="tiny muted">${s.i + 1}/${s.steps.length} · ${stepTitle(st)}</span></div>`;
    el.innerHTML = String(html`${head}<div id="sessBody"></div>`);
    const body = $('#sessBody', el);
    if (st.type === 'cards') return cardsStep(body, st);
    if (st.type === 'weak' || st.type === 'newctx') return questionStep(body, st);
    if (st.type === 'words') return wordsStep(body, st);
    if (st.type === 'link') return linkStep(body, st);
    if (st.type === 'sentence') return sentenceStep(body, st);
    return planStep(body);
  };
  // Cards: front → "Show answer" (or tap the card / Space) → four grades with the real FSRS preview.
  const cardsStep = async (body, st) => {
    const all = new Map((await db.all('cards')).map((c) => [c.id, c]));
    const ids = st.ids.filter((id) => all.has(id));
    if (st.j >= ids.length) return next({ type: 'cards', n: ids.length });
    const c = all.get(ids[st.j]); let shown = false; const t0 = Date.now();
    laCtx({ word: c.front, def: undefined, exercise: undefined, answer: undefined });
    const render = () => {
      const pAt = new Date(); const pv = previewLabels(c, pAt, state.settings.lang);
      body.innerHTML = String(html`<div class="sess-card card ${shown ? 'back' : ''}" id="sCard" role="button" tabindex="0" aria-label="${shown ? '' : L('Cevabı göster', 'Show answer')}">
          <div class="row between"><span class="badge">${langName(c.lang)}</span><span class="tiny muted">${st.j + 1}/${ids.length}</span></div>
          <div class="sess-front serif" lang="${c.lang}">${c.front}</div>
          ${shown ? html`<div class="sess-back">${c.back}</div>` : ''}</div>
        ${shown ? html`<div class="grade-row" role="group" aria-label="${L('Ne kadar iyi hatırladın?', 'How well did you recall?')}">
            ${[[1, L('Tekrar', 'Again')], [2, L('Zor', 'Hard')], [3, L('İyi', 'Good')], [4, L('Kolay', 'Easy')]].map(([r, t]) => html`<button class="btn grade g${r}" data-g="${r}"><b>${t}</b><span class="tiny">${pv[r]}</span><kbd>${r}</kbd></button>`)}</div>`
          : html`<button class="btn primary lg block" id="sShow">${L('Cevabı göster', 'Show answer')}</button>`}
        ${canUndoGrade() && st.j > 0 ? html`<button class="btn ghost sm" id="sUndo">${icon('undo')}${L('Son notu geri al', 'Undo last grade')}</button>` : ''}`);
      const flip = () => { if (!shown) { shown = true; render(); } };
      $('#sShow', body)?.addEventListener('click', flip);
      $('#sCard', body).addEventListener('click', flip);
      $('#sCard', body).addEventListener('keydown', (e) => { if (e.key === 'Enter') flip(); });
      $$('[data-g]', body).forEach((b) => (b.onclick = async () => {
        $$('[data-g]', body).forEach((x) => (x.disabled = true));
        await grade(c, Number(b.dataset.g), { ms: Date.now() - t0, mode: 'free', now: Date.now() - pAt.getTime() < 10 * 60000 ? pAt : undefined });
        st.j++; await save(); cardsStep(body, st);
      }));
      $('#sUndo', body)?.addEventListener('click', async () => { if (await undoLastGrade()) { st.j = Math.max(0, st.j - 1); await save(); cardsStep(body, st); } });
      setActions({ toggle: flip, pick: (n) => { if (shown && n >= 1 && n <= 4) $(`[data-g="${n}"]`, body)?.click(); }, undo: () => $('#sUndo', body)?.click() });
    };
    render();
  };
  // One question from a lesson. Mistakes are recorded once per session step (reopening does not double-count).
  const questionStep = (body, st) => {
    const g = P.grammar.find((x) => x.id === st.lesson), q = g?.q[st.k];
    if (!q) return next(null);
    const opts = q.o ? shuffle(q.o.slice()) : null;
    laCtx({ lesson: `${g.t} (${g.lvl})`, exercise: `${q.q}${q.o ? ' — options: ' + q.o.join(' / ') : ''}`, answer: undefined });
    body.innerHTML = String(html`<div class="card">
      ${st.type === 'weak' ? html`<div class="eyebrow">${L('Daha önce burada takıldın', 'You missed this before')}</div>${st.before ? html`<p class="small muted">${L('Önceki cevabın', 'Your earlier answer')}: <span lang="${lang}">${st.before}</span></p>` : html`<p class="small muted">${L('Kayıtlı bir hatan yok; sıradaki dersten bir soru.', 'No recorded mistake; a question from your next lesson.')}</p>`}`
        : html`<div class="eyebrow">${L('Aynı yapı, yeni bağlam', 'Same structure, new context')}</div>`}
      <p class="small"><a href="#/la/${lang}/grammar/${g.id}">${g.t}</a> · ${g.lvl}</p>
      <p class="la-q" lang="${lang}">${q.q}</p>
      ${opts ? html`<div class="options">${opts.map((o, n) => html`<button class="option" data-o="${o}"><span class="key">${n + 1}</span><span lang="${lang}">${o}</span></button>`)}</div>`
        : html`<form id="qf" class="row" style="gap:8px"><input class="input grow" id="qa" lang="${lang}" autocomplete="off" autocapitalize="none" aria-label="${L('Cevabın', 'Your answer')}"><button class="btn primary">${L('Kontrol et', 'Check')}</button></form>`}
      <div id="fb" aria-live="polite"></div></div>`);
    const finish = async (ok, accentOnly, given) => {
      const key = `${st.type}:${g.id}:${st.k}`;
      // Recorded once per session step, even if the step is reopened after a reload or a fold.
      s.recorded = s.recorded || [];
      if (!ok && !s.recorded.includes(key)) { s.recorded.push(key); await save(); await recordMistake(lang, accentOnly ? 'spelling' : q.cat || 'grammar', `${g.id}:${st.k}`, `${given} → ${[].concat(q.a)[0]}`); }
      st.answered = { ok, given }; await save();
      laCtx({ lesson: `${g.t} (${g.lvl})`, exercise: `${q.q} — my answer: ${given}`, answer: [].concat(q.a)[0] });
      $('#fb', body).innerHTML = String(html`<div class="feedback ${ok ? 'ok' : 'bad'}"><div class="verdict">${ok ? html`${icon('check')} ${L('Doğru', 'Correct')}` : accentOnly ? html`${icon('warn')} ${L('Neredeyse: aksan/işaret hatası', 'Almost: accent/diacritic error')}` : html`${icon('x')} ${L('Doğrusu', 'Correct answer')}: <span lang="${lang}">${[].concat(q.a)[0]}</span>`}</div>${q.w ? html`<p class="small">${q.w}</p>` : ''}
        <button class="btn primary sm" id="nx">${L('Devam', 'Continue')}${icon('chevron')}</button></div>`);
      $('#nx', body).onclick = () => next({ type: st.type, key, ok, given });
      $('#nx', body).focus({ preventScroll: true });
    };
    if (st.answered) { // reopened after answering: show the same result, record nothing new
      $$('[data-o]', body).forEach((x) => { x.disabled = true; x.classList.add(x.dataset.o === q.a ? 'right' : x.dataset.o === st.answered.given ? 'wrong' : 'dim'); });
      if ($('#qa', body)) { $('#qa', body).value = st.answered.given; $('#qa', body).disabled = true; }
      return finish(st.answered.ok, false, st.answered.given);
    }
    if (opts) $$('[data-o]', body).forEach((b) => (b.onclick = () => { const ok = b.dataset.o === q.a; $$('[data-o]', body).forEach((x) => { x.disabled = true; x.classList.add(x.dataset.o === q.a ? 'right' : x === b ? 'wrong' : 'dim'); }); finish(ok, false, b.dataset.o); }));
    else $('#qf', body).onsubmit = (e) => { e.preventDefault(); const v = $('#qa', body).value; if (!v.trim()) return; const r = check(v, q.a, lang); $('#qa', body).disabled = true; finish(r.ok, r.accentOnly, v); };
  };
  const wordsStep = async (body, st) => {
    const v = P.vocab.find((x) => x.l === st.words[st.j]);
    if (!v) return next({ type: 'words', n: st.j });
    laCtx({ word: v.f, def: v.tr });
    body.innerHTML = String(html`<div class="card la-word"><div class="row between"><div class="headword xl" lang="${lang}">${v.f}</div><button class="icon-btn" id="say" aria-label="${L('Sesli oku', 'Read aloud')}">${icon('speaker')}</button></div>
        <p class="def">${v.tr}</p>${v.ex ? html`<p class="small"><em lang="${lang}">${v.ex}</em></p>` : ''}<div class="tiny muted">${st.j + 1}/${st.words.length}</div></div>
      <div class="la-actions"><button class="btn primary" data-w="learning">${icon('brain')}${L('Öğreniyorum', 'Learning')}</button><button class="btn" data-w="known">${icon('check')}${L('Biliyorum', 'I know it')}</button><button class="btn ghost" data-w="skip">${L('Atla', 'Skip')}</button></div>`);
    $('#say', body).onclick = () => sayOnce(v.f, lang, { region: prof.region });
    $$('[data-w]', body).forEach((b) => (b.onclick = async () => {
      $$('[data-w]', body).forEach((x) => (x.disabled = true));
      if (b.dataset.w !== 'skip') {
        await setWordState(lang, v.l, 0, { state: b.dataset.w, src: 'editorial', countedOn: todayKey() });
        if (b.dataset.w === 'learning') await toDeck({ lang, sub: 'vocab', front: v.f, back: v.tr, ref: `la:${lang}:${v.l}`, extra: { example: v.ex || '', exTr: v.exTr || '', src: 'editorial' }, quiet: true });
      }
      st.j++; await save();
      if (st.j >= st.words.length) next({ type: 'words', n: st.words.length }); else wordsStep(body, st);
    }));
  };
  const linkStep = (body, st) => {
    body.innerHTML = String(html`<div class="card"><p>${st.label}</p><div class="row" style="gap:8px;flex-wrap:wrap"><a class="btn primary" href="${st.href}">${icon('play')}${L('Aç', 'Open')}</a><button class="btn" id="lDone">${icon('check')}${L('Bitirdim', 'Done')}</button><button class="btn ghost" id="lSkip">${L('Bu sefer atla', 'Skip this time')}</button></div>
      <p class="tiny muted">${L('Açtığın etkinlikten bu sayfaya döndüğünde oturum aynı adımda bekler.', 'When you come back from the activity, the session waits at this step.')}</p></div>`);
    $('#lDone', body).onclick = () => next({ type: 'link', done: true });
    $('#lSkip', body).onclick = () => next({ type: 'link', done: false });
  };
  const sentenceStep = async (body, st) => {
    const g = P.grammar.find((x) => x.id === st.lesson);
    const ready = await aiReady();
    laCtx({ lesson: `${g.t} (${g.lvl})`, exercise: undefined, answer: undefined });
    body.innerHTML = String(html`<div class="card"><div class="eyebrow">${L('Kendi cümlen', 'Your own sentence')}</div>
      <p>${L('Bu yapıyla, kendi hayatından bir cümle kur', 'Write one sentence about your own life with this structure')}: <b lang="${lang}">${g.t}</b></p>
      <p class="small muted">${L('Örnek', 'Example')}: <span lang="${lang}">${g.ex[0]?.[0] || ''}</span> — ${g.ex[0]?.[1] || ''}</p>
      <textarea class="input" id="own" rows="3" lang="${lang}" aria-label="${L('Cümlen', 'Your sentence')}">${st.draft || ''}</textarea>
      <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn primary" id="ownSave">${icon('check')}${L('Kaydet ve devam', 'Save and continue')}</button>
        ${ready ? html`<button class="btn" id="ownAI">${icon('spark')}${L('Önce AI kontrol etsin', 'Let the AI check first')}</button>` : ''}<button class="btn ghost" id="ownSkip">${L('Atla', 'Skip')}</button></div>
      <div id="ownFb" class="prose" aria-live="polite" style="margin-top:10px"></div>
      <p class="tiny muted">${L('Cümlen cihazda “Kendi cümlelerim” olarak saklanır; yalnızca AI kontrolünü istersen gönderilir.', 'Your sentence is kept on this device under “My sentences”; it is sent only if you ask for the AI check.')}</p></div>`);
    const ta = $('#own', body);
    ta.addEventListener('input', () => { st.draft = ta.value; save(); });
    $('#ownSkip', body).onclick = () => next({ type: 'sentence', skipped: true });
    $('#ownSave', body).onclick = async () => {
      const t = ta.value.trim(); if (!t) { ta.focus(); return; }
      await db.put('sessions', { id: 'prod_' + Date.now().toString(36), kind: 'production', lang, lesson: g.id, text: t, at: new Date().toISOString() });
      next({ type: 'sentence', text: t });
    };
    $('#ownAI', body)?.addEventListener('click', async (e) => {
      const t = ta.value.trim(); if (!t) { ta.focus(); return; }
      const b = e.currentTarget; b.disabled = true; const out = $('#ownFb', body);
      try {
        await ai({ feature: 'la-own-sentence', maxTokens: 500,
          system: `You are a patient ${langName(lang, 'en')} teacher for a Turkish speaker (level ${prof.level}). Reply in ${state.settings.lang === 'en' ? 'English' : 'Turkish'}. Check ONE learner sentence for the target structure "${g.t}". Give: 1) correct or not, 2) the corrected sentence if needed, 3) one-sentence reason. Accept any valid natural sentence; do not rewrite style that is already correct.`,
          prompt: t, onText: (x) => { out.textContent = x; } });
      } catch (err) { out.textContent = err instanceof AIError ? err.message : String(err.message || err); }
      b.disabled = false;
    });
  };
  const planStep = async (body) => {
    const cards = (await db.all('cards')).filter((c) => c.lang === lang && !c.suspended);
    const dueNow = cards.filter((c) => new Date(c.fsrs.due) <= new Date()).length;
    const states = await wordStates(lang), today = todayKey();
    const newToday = [...states.values()].filter((x) => x.countedOn === today).length;
    const nc = s.log.filter((x) => x.type === 'cards').reduce((n, x) => n + (x.n || 0), 0);
    const qs = s.log.filter((x) => x.type === 'weak' || x.type === 'newctx');
    const own = s.log.find((x) => x.type === 'sentence' && x.text);
    body.innerHTML = String(html`<div class="card"><div class="eyebrow">${L('Oturum bitti', 'Session complete')}</div><h2 style="margin:4px 0 10px">${L('Güncellenen plan', 'Updated plan')}</h2>
      <ul class="sess-sum"><li>${L(`${nc} kart tekrar edildi`, `${nc} cards reviewed`)}</li>
        <li>${L(`${qs.filter((x) => x.ok).length}/${qs.length} yapı sorusu doğru`, `${qs.filter((x) => x.ok).length}/${qs.length} structure questions right`)}</li>
        ${own ? html`<li>${L('Kendi cümlen kaydedildi', 'Your sentence was saved')}: <em lang="${lang}">${own.text}</em></li>` : ''}</ul>
      <div class="eyebrow" style="margin-top:12px">${L('Kalanlar', 'What’s left')}</div>
      <ul class="sess-sum"><li>${L(`${dueNow} kart hâlâ bekliyor`, `${dueNow} cards still due`)}</li><li>${L(`Bugünkü yeni kelime: ${newToday}/${prof.daily.target}`, `New words today: ${newToday}/${prof.daily.target}`)}</li></ul>
      <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn primary" id="pDone">${icon('check')}${L('Bitir', 'Finish')}</button><button class="btn" id="pMore">${L('5 dk daha', '5 more minutes')}</button></div></div>`);
    $('#pDone', body).onclick = async () => { s.i = s.steps.length; s.finished = new Date().toISOString(); await save(); location.hash = `#/la/${lang}/home`; };
    $('#pMore', body).onclick = async () => { s = await buildSession(lang, 5, prof, P); await save(); location.hash === `#/la/${lang}/session/5` ? draw() : (location.hash = `#/la/${lang}/session/5`); };
  };
  draw();
}

export const skipPlacement = (lang) => kvSet(`la:${lang}:placementSkipped`, true);
export { saveProfile };
