// AI practice built from the learner's own records: a 10-question test generated from the mistake
// notebook (#/la/<lang>/mistaketest). Nothing is sent until the learner presses the button; only the
// mistake entries themselves (category, item, what was written) are sent — no notes, books or keys.
import { html, $, $$, shuffle, esc } from '../core/util.js';
import { L, state, toast } from '../core/state.js';
import { icon, spinner } from '../ui/components.js';
import { db, kvGet, kvSet } from '../core/db.js';
import { aiJSON, aiReady, AIError } from '../ai/client.js';
import { configureAI } from './shared.js';
import { mistakes, recordMistake, MISTAKE_CATS } from '../academies/profile.js';
import { langName, langEn } from '../academies/registry.js';
import { toDeck, laCtx } from '../academies/kit.js';

const catName = (c) => L(...(MISTAKE_CATS.find((x) => x[0] === c) || [c, c, c]).slice(1));
const CAT_IDS = MISTAKE_CATS.map((c) => c[0]);
const explainLang = (prof) => ({ tr: 'Turkish', en: 'English', target: 'the target language', both: 'Turkish, with key terms also in the target language' }[prof.explain] || 'Turkish');

// Source set: the most recent distinct mistakes (by item) from the last 60 days.
export function mistakeSource(list, max = 40) {
  const since = Date.now() - 60 * 864e5, seen = new Set(), out = [];
  for (const m of [...list].sort((a, b) => String(b.at).localeCompare(String(a.at)))) {
    if (new Date(m.at).getTime() < since) continue;
    const key = m.cat + '|' + String(m.item).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key); out.push(m);
    if (out.length >= max) break;
  }
  return out;
}

// Accept only well-formed questions: 2–4 distinct options, exactly one correct option that is among them.
export function validQuestions(raw, max = 10) {
  const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.questions) ? raw.questions : [];
  const out = [];
  for (const q of arr) {
    if (!q || typeof q.q !== 'string' || !q.q.trim() || !Array.isArray(q.options)) continue;
    const opts = q.options.map((o) => String(o).trim()).filter(Boolean);
    if (opts.length < 2 || opts.length > 4 || new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) continue;
    const a = String(q.a ?? '').trim();
    if (!opts.includes(a)) continue;
    // Extra validation: a real gap or question, short options, and the answer not given away in the stem.
    const stem = q.q.trim();
    if (!/_{2,}|\?|…/.test(stem) || opts.some((o) => o.length > 120)) continue;
    if (stem.toLowerCase().replace(/_{2,}/g, ' ').includes(' ' + a.toLowerCase() + ' ') && a.length > 3) continue;
    if (out.some((x) => x.q.toLowerCase() === stem.toLowerCase())) continue;
    out.push({ q: q.q.trim().slice(0, 400), options: opts, a, why: String(q.why || '').slice(0, 600), cat: CAT_IDS.includes(q.cat) ? q.cat : 'vocab' });
    if (out.length >= max) break;
  }
  return out;
}
/** Test length from the evidence: 10 questions with enough distinct mistakes, a short test otherwise. */
export const testSize = (distinct) => Math.max(3, Math.min(10, distinct * 2));

export async function mistaketest(el, _p, { lang, prof }) {
  const list = await mistakes(lang), src = mistakeSource(list), N = testSize(src.length);
  const saved = await kvGet(`la:${lang}:mtest`, null);
  const ready = await aiReady();
  laCtx({ text: `Mistake notebook (${src.length} recent distinct mistakes): ${src.slice(0, 15).map((m) => `${m.cat}: ${m.item}${m.detail ? ' → ' + m.detail : ''}`).join(' | ')}` });
  const intro = () => {
    el.innerHTML = String(html`<div class="card">
      <div class="eyebrow">${L('Hata defterinden AI test', 'AI test from your mistakes')}</div>
      <h2 style="margin:4px 0 8px">${L(`Sana özel ${N} soru`, `${N} questions made for you`)}</h2>
      <p class="small">${L(`Hata defterinde ${list.length} kayıt var; son 60 günde ${src.length} farklı nokta.`, `Your notebook has ${list.length} entries; ${src.length} distinct points in the last 60 days.`)}${N < 10 ? ' ' + L('Kayıt az olduğu için kısa bir test hazırlanır.', 'With few entries, a short test is prepared.') : ''}</p>
      <p class="small ink2">${L(`Son 60 günde ${langName(lang)} akademisinde yaptığın hatalardan (${src.length} farklı kayıt) aynı noktaları yoklayan yeni sorular üretilir. Yanlış cevapların yine hata defterine yazılır.`, `New questions are generated that probe the same points as your ${langName(lang)} mistakes from the last 60 days (${src.length} distinct entries). Wrong answers are recorded in the mistake notebook again.`)}</p>
      <p class="tiny muted">${L('AI’ya yalnızca hata kayıtların gider (kategori, öğe, yazdığın). Notların, kitapların ve anahtarın gönderilmez.', 'Only your mistake entries are sent to the AI (category, item, what you wrote). Your notes, books and key are not sent.')}</p>
      ${src.length ? html`<div class="chips" style="margin:10px 0">${Object.entries(src.reduce((o, m) => ((o[m.cat] = (o[m.cat] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1]).map(([c, n]) => html`<span class="chip">${catName(c)} · ${n}</span>`)}</div>` : ''}
      ${saved?.qs?.length ? html`<p style="margin:8px 0"><button class="btn" id="mtAgain">${icon('undo')}${L('Son testi yeniden çöz', 'Retake the last test')} <span class="tiny muted">(${saved.qs.length} · ${L('çevrimdışı da çalışır', 'works offline too')})</span></button></p>` : ''}
      ${src.length < 1 ? html`<div class="notice">${L('Test için en az 3 farklı hata kaydı gerekir. Alıştırma, dikte, çeviri ve testlerde yaptığın hatalar buraya otomatik yazılır.', 'At least 3 distinct mistake entries are needed. Mistakes from practice, dictation, translation and quizzes are recorded here automatically.')} <a href="#/la/${lang}/practice">${L('Pratiğe git', 'Go to practice')}</a></div>`
        : !ready ? configureAI()
        : html`<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary" id="mtGen">${icon('spark')}${L('Testi oluştur', 'Create the test')}</button>
          </div>`}
      <div id="mtOut" style="margin-top:12px"></div></div>`);
    $('#mtGen', el)?.addEventListener('click', generate);
    $('#mtAgain', el)?.addEventListener('click', () => play(saved.qs));
  };
  const generate = async () => {
    const b = $('#mtGen', el); b.disabled = true;
    $('#mtOut', el).innerHTML = String(html`<div class="row small muted" style="gap:8px">${spinner()}${L('Sorular hazırlanıyor…', 'Preparing questions…')}</div>`);
    try {
      const j = await aiJSON({
        feature: 'la-mistaketest', maxTokens: 2600,
        system: `You are a ${langEn(lang)} teacher for a Turkish-speaking adult at CEFR ${prof.level}. Write NEW practice questions that target the same weaknesses as the learner's mistakes — do not copy the mistake items verbatim. Use only standard, uncontroversial ${langEn(lang)}; never invent words. Explanations in ${explainLang(prof)}, short. Each question has exactly one correct option; distractors must be clearly wrong for a teacher.`,
        prompt: `Learner's recent mistakes (category: item → what they wrote):\n${src.map((m) => `- ${m.cat}: ${m.item}${m.detail ? ' → ' + m.detail : ''}`).join('\n')}\n\nReturn JSON: {"questions": [{"q": "question or gap sentence (use ___ for the gap)", "options": ["...", "...", "...", "..."], "a": "the correct option, copied exactly", "why": "one or two sentence explanation", "cat": "one of: ${CAT_IDS.join(', ')}"}]} with exactly ${N + 2} questions.`,
      });
      const qs = validQuestions(j, N);
      if (qs.length < Math.min(5, N)) { $('#mtOut', el).innerHTML = String(html`<div class="notice bad">${L(`AI yalnızca ${qs.length} geçerli soru döndürdü. Tekrar deneyebilirsin; hiçbir şey kaydedilmedi.`, `The AI returned only ${qs.length} valid questions. You can try again; nothing was saved.`)}</div>`); b.disabled = false; return; }
      await kvSet(`la:${lang}:mtest`, { at: new Date().toISOString(), qs, src: 'ai' });
      play(qs);
    } catch (e) { $('#mtOut', el).innerHTML = String(html`<div class="notice bad">${e instanceof AIError ? e.message : String(e.message || e)}</div>`); b.disabled = false; }
  };
  const play = (qs) => {
    let i = 0, right = 0; const wrong = [];
    const show = () => {
      if (i >= qs.length) return finish();
      const q = qs[i], opts = shuffle(q.options.slice());
      laCtx({ exercise: `${q.q}\nOptions: ${opts.join(' / ')}`, answer: undefined });
      el.innerHTML = String(html`<div class="card" id="mtQuiz"><div class="row between"><span class="eyebrow">${i + 1}/${qs.length} · ${catName(q.cat)}</span><span class="tiny muted">${L('AI üretimi', 'AI-generated')} · ${right} ✓</span></div>
        <p class="lead" lang="${lang}" style="margin:10px 0 12px">${q.q}</p>
        <div class="options">${opts.map((o, k) => html`<button class="option" data-o="${o}"><span class="key">${k + 1}</span><span lang="${lang}">${o}</span></button>`)}</div>
        <div id="mtFb"></div></div>`);
      $$('[data-o]', el).forEach((btn) => (btn.onclick = async () => {
        $$('[data-o]', el).forEach((x) => { x.disabled = true; if (x.dataset.o === q.a) x.classList.add('right'); });
        const ok = btn.dataset.o === q.a;
        let recorded = false;
        if (ok) right++; else { btn.classList.add('wrong'); wrong.push({ ...q, given: btn.dataset.o }); recorded = await recordMistake(lang, q.cat, q.q, `${btn.dataset.o} → ${q.a}`); }
        laCtx({ exercise: `${q.q}\nOptions: ${opts.join(' / ')}\nLearner chose: ${btn.dataset.o}`, answer: q.a });
        $('#mtFb', el).innerHTML = String(html`<div class="feedback ${ok ? 'ok' : 'bad'}" style="margin-top:12px"><b>${ok ? L('Doğru.', 'Correct.') : L('Doğrusu: ', 'Correct answer: ') + q.a}</b>${q.why ? html`<p class="small" style="margin:6px 0 0">${q.why}</p>` : ''}</div>
          <div class="row" style="gap:8px;margin-top:10px;align-items:center;flex-wrap:wrap"><button class="btn primary" id="nx">${i + 1 < qs.length ? L('Sonraki', 'Next') : L('Sonucu gör', 'See result')} <kbd>N</kbd></button><button class="linkish tiny" id="mtFlag">${icon('warn')}${L('Soruda sorun var', 'Something is wrong with this question')}</button></div>`);
        // A reported question is dropped from the saved test, does not count, and its mistake entry is removed.
        $('#mtFlag', el).onclick = async (ev) => {
          q.flagged = true;
          if (ok) right--; else { wrong.pop(); if (recorded) { const m = (await mistakes(lang)).filter((x) => x.item === q.q.slice(0, 200)).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0]; if (m) await db.del('sessions', m.id); } }
          const sv = await kvGet(`la:${lang}:mtest`, null); if (sv?.qs) { sv.qs = sv.qs.filter((x) => x.q !== q.q); await kvSet(`la:${lang}:mtest`, sv); }
          ev.currentTarget.replaceWith(Object.assign(document.createElement('span'), { className: 'tiny muted', textContent: L('Bildirildi: bu soru sayılmayacak ve testten çıkarıldı.', 'Reported: this question will not count and was removed from the test.') }));
        };
        $('#nx', el).onclick = () => { i++; show(); };
        $('#nx', el).focus({ preventScroll: true });
      }));
    };
    const finish = () => {
      const counted = qs.filter((x) => !x.flagged).length;
      laCtx({ text: `Mistake test finished: ${right}/${counted}. Wrong: ${wrong.map((w) => `${w.q} (chose ${w.given}, correct ${w.a})`).join(' | ') || 'none'}` });
      el.innerHTML = String(html`<div class="card"><div class="eyebrow">${L('Sonuç', 'Result')}</div><h2 style="margin:4px 0">${right} / ${counted}</h2>
        ${wrong.length ? html`<div style="margin-top:10px">${wrong.map((w) => html`<div class="list-row"><span class="badge c">${catName(w.cat)}</span><span class="grow small" lang="${lang}">${w.q} — <b>${w.a}</b> <span class="muted">(${w.given})</span></span></div>`)}</div>` : html`<p class="small">${L('Hepsi doğru.', 'All correct.')}</p>`}
        <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">
          ${wrong.length ? html`<button class="btn" id="mtDeck">${icon('plus')}${L('Yanlışları karta ekle', 'Add the wrong ones as cards')}</button>` : ''}
          <button class="btn" id="mtRe">${icon('undo')}${L('Aynı testi tekrar çöz', 'Retake this test')}</button>
          ${ready ? html`<button class="btn primary" id="mtNew">${icon('spark')}${L('Yeni test', 'New test')}</button>` : ''}</div></div>`);
      $('#mtDeck', el)?.addEventListener('click', async (e) => { e.target.closest('button').disabled = true; for (const w of wrong) await toDeck({ lang, sub: 'grammar', front: w.q, back: `${w.a}${w.why ? '\n\n' + w.why : ''}`, extra: { src: 'mistaketest' } }); });
      $('#mtRe', el).onclick = () => play(qs);
      $('#mtNew', el)?.addEventListener('click', () => { intro(); generate(); });
    };
    show();
  };
  intro();
}
