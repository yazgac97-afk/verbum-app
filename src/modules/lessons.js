import { html, raw, $, $$, md } from '../core/util.js';
import { L, setContext, toast } from '../core/state.js';
import { icon, progressBar } from '../ui/components.js';
import { kvGet, kvSet } from '../core/db.js';
import { TRACKS, LESSON_INDEX, lessonCount } from '../data/lessons.js';
import { setActions } from '../ui/shortcuts.js';

// 12 · DERSLER — in-depth lessons (intuition, concept, worked examples, mistakes, memory hook, self-check).
// Progress lives on this device (kv 'lessons:done' → { 'track.lesson': { at, score, of } }).
const done = async () => (await kvGet('lessons:done', {})) || {};
const T = (p) => L(p[0], p[1]);

export async function render(el, params) {
  const [tid, lid] = [params[0], params[1]];
  if (tid && lid && LESSON_INDEX[tid + '.' + lid]) return lessonView(el, LESSON_INDEX[tid + '.' + lid]);
  const track = TRACKS.find((t) => t.id === tid);
  if (track) return trackView(el, track);
  return home(el);
}

async function home(el) {
  setContext({ label: L('Dersler', 'Lessons') });
  const d = await done();
  const total = lessonCount(), n = Object.keys(d).filter((k) => LESSON_INDEX[k]).length;
  const next = TRACKS.flatMap((t) => t.lessons.map((l) => [t, l])).find(([t, l]) => !d[t.id + '.' + l.id]);
  el.innerHTML = String(html`<div class="hero"><div class="eyebrow">VERBUM · ${L('DERSLER', 'LESSONS')}</div><h1>${L('Dersler', 'Lessons')}</h1>
      <p class="lede">${L('Her ders aynı yolu izler: sezgi, kavram, çözümlü örnekler, sık hatalar, hafıza ipucu ve gerekçeli “kendini dene” soruları. Takıldığın yerde AI ile derinleşebilir, dersten AI egzersizi başlatabilirsin.', 'Every lesson follows the same path: intuition, concept, worked examples, common mistakes, a memory hook and self-check questions with explanations. Go deeper with the AI where you get stuck, or start an AI drill from the lesson.')}</p></div>
    <div class="card" style="margin-bottom:var(--gap)"><div class="row between" style="flex-wrap:wrap;gap:10px"><div><b>${n}/${total}</b> <span class="muted small">${L('ders tamamlandı', 'lessons completed')}</span>${progressBar(total ? n / total : 0)}</div>
      ${next ? html`<a class="btn primary" href="#/lessons/${next[0].id}/${next[1].id}" id="lsNext">${icon('play')}${L('Sıradaki ders', 'Next lesson')}: ${T(next[1].t)}</a>` : html`<span class="badge ok">${L('Bütün dersler tamam', 'All lessons done')}</span>`}</div></div>
    <div class="hub-grid">${TRACKS.map((t) => { const k = t.lessons.filter((l) => d[t.id + '.' + l.id]).length; return html`<div class="hub-card" data-track="${t.id}"><span class="hc-ic">${icon(t.icon)}</span><h3><a class="hc-link" href="#/lessons/${t.id}">${T(t.t)}</a></h3><p>${T(t.d)}</p><div class="hc-meta"><span>${t.lessons.length} ${L('ders', 'lessons')}</span><span>≈ ${t.lessons.reduce((a, l) => a + l.mins, 0)} ${L('dk', 'min')}</span><span>${L('Tamam', 'Done')}: <b>${k}/${t.lessons.length}</b></span></div></div>`; })}</div>`);
}

async function trackView(el, t) {
  setContext({ label: L('Dersler', 'Lessons') + ' · ' + T(t.t), text: T(t.d) });
  globalThis.verbumCrumb?.(T(t.t));
  const d = await done();
  el.innerHTML = String(html`<div class="hero"><a class="btn ghost sm" href="#/lessons">${icon('back')}${L('Bütün parkurlar', 'All tracks')}</a><h1 style="margin-top:8px">${T(t.t)}</h1><p class="lede">${T(t.d)}</p></div>
    <div class="stack" style="gap:8px">${t.lessons.map((l, i) => { const r = d[t.id + '.' + l.id]; return html`<a class="card hover row" href="#/lessons/${t.id}/${l.id}" style="gap:14px;text-decoration:none;color:inherit" data-lesson="${l.id}">
      <span class="tech-num" style="display:grid;place-items:center;min-width:32px">${i + 1}</span><span class="grow"><b>${T(l.t)}</b><span class="small muted" style="display:block">${T(l.sez).slice(0, 120)}…</span></span>
      <span class="tiny muted" style="white-space:nowrap">≈ ${l.mins} ${L('dk', 'min')}</span>${r ? html`<span class="badge ok">✓ ${r.score}/${r.of}</span>` : ''}</a>`; })}</div>`);
}

async function lessonView(el, { track: t, lesson: l, i }) {
  const key = t.id + '.' + l.id, d = await done();
  const prev = t.lessons[i - 1], next = t.lessons[i + 1];
  setContext({ label: L('Ders', 'Lesson') + ' · ' + T(l.t), lesson: T(l.t), text: `${T(l.sez)}\n${T(l.kav)}` });
  globalThis.verbumCrumb?.(T(l.t));
  const secs = [['sez', L('Sezgi', 'Intuition'), 'bulb'], ['kav', L('Kavram', 'Concept'), 'layers'], ['ex', L('Çözümlü örnekler', 'Worked examples'), 'quill'], ['err', L('Sık hatalar', 'Common mistakes'), 'warn'], ['hook', L('Hafıza ipucu', 'Memory hook'), 'spark'], ['quiz', L('Kendini dene', 'Self-check'), 'goal']];
  el.innerHTML = String(html`<div class="hero" style="max-width:none"><a class="btn ghost sm" href="#/lessons/${t.id}">${icon('back')}${T(t.t)}</a>
      <div class="eyebrow" style="margin-top:10px">${L('Ders', 'Lesson')} ${i + 1}/${t.lessons.length} · ≈ ${l.mins} ${L('dk', 'min')}${d[key] ? html` · <span class="badge ok">✓ ${d[key].score}/${d[key].of}</span>` : ''}</div>
      <h1>${T(l.t)}</h1></div>
    <div class="lesson ls-lesson">
      <nav class="lesson-toc" aria-label="${L('Ders bölümleri', 'Lesson sections')}">${secs.map(([id, lab]) => html`<a href="#ls-${id}" data-toc="${id}">${lab}</a>`)}</nav>
      <div>
        <section id="ls-sez"><div class="eyebrow">${icon('bulb')}${secs[0][1]}</div><div class="prose ls-lead">${raw(md(T(l.sez)))}</div></section>
        <section id="ls-kav"><div class="eyebrow">${icon('layers')}${secs[1][1]}</div><div class="prose">${raw(md(T(l.kav)))}</div></section>
        <section id="ls-ex"><div class="eyebrow">${icon('quill')}${secs[2][1]}</div><div class="card prose">${raw(md(T(l.ex)))}</div></section>
        <section id="ls-err"><div class="eyebrow">${icon('warn')}${secs[3][1]}</div><ul class="ls-errs">${l.err.map((e) => html`<li>${T(e)}</li>`)}</ul></section>
        <section id="ls-hook"><div class="eyebrow">${icon('spark')}${secs[4][1]}</div><div class="ls-hook">${raw(md(T(l.hook)))}</div></section>
        <section id="ls-quiz"><div class="eyebrow">${icon('goal')}${secs[5][1]}</div>
          <div class="stack" style="gap:var(--gap)" id="lsQuiz">${l.quiz.map((q, qi) => html`<div class="card ls-q" data-q="${qi}"><div class="ls-qt"><b>${qi + 1}.</b> ${raw(md(T(q.q)))}</div>
            <div class="stack" style="gap:6px;margin-top:8px">${q.o.map((o, oi) => html`<button class="option" data-qi="${qi}" data-oi="${oi}"><span class="key">${String.fromCharCode(65 + oi)}</span><span>${raw(md(T(o)))}</span></button>`)}</div>
            <div class="ls-why small" hidden></div></div>`)}</div>
          <div class="ls-score" id="lsScore" hidden></div></section>
        <section class="ls-more"><div class="row" style="gap:8px;flex-wrap:wrap">
          <button class="btn" id="lsDeep">${icon('spark')}${L('AI ile derinleş', 'Go deeper with AI')}</button>
          ${l.go ? html`<a class="btn primary" href="${l.go[0]}" id="lsGo">${icon('mic')}${T(l.go[1])}</a>` : ''}
          ${l.drill ? html`<a class="btn" href="#/drills/lesson/${key}" id="lsDrill">${icon('bolt')}${L('Bu dersten AI egzersizi', 'AI drill from this lesson')}</a>` : ''}
          <span class="grow"></span>
          ${prev ? html`<a class="btn ghost" href="#/lessons/${t.id}/${prev.id}">${icon('back')}${L('Önceki', 'Previous')}</a>` : ''}
          ${next ? html`<a class="btn primary" href="#/lessons/${t.id}/${next.id}" id="lsNextL">${L('Sonraki ders', 'Next lesson')} →</a>` : html`<a class="btn primary" href="#/lessons">${L('Parkur bitti', 'Track finished')} ✓</a>`}
        </div></section>
      </div></div>`);
  const answers = {};
  $$('.ls-q .option', el).forEach((b) => (b.onclick = async () => {
    const qi = +b.dataset.qi, oi = +b.dataset.oi, q = l.quiz[qi];
    if (answers[qi] != null) return;
    answers[qi] = oi;
    const box = b.closest('.ls-q');
    $$('.option', box).forEach((x) => { x.disabled = true; const k = +x.dataset.oi; if (k === q.a) x.classList.add('right'); else if (k === oi) x.classList.add('wrong'); else x.classList.add('dim'); });
    const why = $('.ls-why', box); why.hidden = false;
    why.innerHTML = String(html`<b>${oi === q.a ? L('Doğru.', 'Correct.') : L('Doğrusu', 'Answer') + ': ' + T(q.o[q.a])}</b> ${raw(md(T(q.why)))}<button class="btn ghost sm ls-ask" data-ask="${qi}">${icon('chat')}${L('Neden? Koça sor', 'Why? Ask the coach')}</button>`);
    $('.ls-ask', why).onclick = () => globalThis.verbumChat?.({ quote: `${T(q.q)}\n${L('Seçeneklerim', 'Options')}: ${q.o.map(T).join(' / ')}\n${L('Benim cevabım', 'My answer')}: ${T(q.o[oi])}\n${L('Doğru cevap', 'Correct answer')}: ${T(q.o[q.a])}`, label: T(l.t) });
    if (Object.keys(answers).length === l.quiz.length) {
      const score = l.quiz.filter((x, k) => answers[k] === x.a).length;
      const all = await done(); all[key] = { at: new Date().toISOString(), score, of: l.quiz.length }; await kvSet('lessons:done', all);
      const sc = $('#lsScore', el); sc.hidden = false;
      sc.innerHTML = String(html`<div class="notice ${score === l.quiz.length ? 'ok' : ''}"><div class="grow"><b>${score}/${l.quiz.length}</b> ${score === l.quiz.length ? L('— ders tamamlandı.', '— lesson complete.') : L('— ders kaydedildi. Yanlış olanların gerekçesini bir kez daha oku.', '— lesson saved. Reread the explanations for the ones you missed.')}</div>
        <button class="btn sm" id="lsRetry">${icon('refresh')}${L('Tekrar çöz', 'Retry')}</button></div>`);
      $('#lsRetry', el).onclick = () => lessonView(el, { track: t, lesson: l, i });
      toast(L('Ders kaydedildi.', 'Lesson saved.'), 'ok', 1400);
    }
  }));
  $('#lsDeep', el).onclick = () => globalThis.verbumAsk?.(L(`“${T(l.t)}” dersini benim için derinleştir: konuyu bir adım ileri taşı, iki yeni çözümlü örnek ver (kendi örneklerin olduğunu belirt), sonra bir quiz bloğuyla beni sına.`, `Take the lesson “${T(l.t)}” deeper for me: move one step further, give two new worked examples (mark them as your own), then test me with one quiz block.`), { label: L('Dersi derinleştir', 'Deepen the lesson') });
  // Sticky section highlight
  const toc = $$('[data-toc]', el);
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) toc.forEach((a) => a.classList.toggle('on', 'ls-' + a.dataset.toc === e.target.id)); }), { rootMargin: '-30% 0px -60% 0px' }) : null;
  if (io) $$('section[id^="ls-"]', el).forEach((s) => io.observe(s));
  setActions({ next: () => { if (next) location.hash = `#/lessons/${t.id}/${next.id}`; } });
}
